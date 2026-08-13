package app.webkatrain;

import android.util.Base64;
import android.util.Log;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.tensorflow.lite.Interpreter;
import org.tensorflow.lite.Tensor;
import org.tensorflow.lite.nnapi.NnApiDelegate;

import java.io.IOException;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.FloatBuffer;
import java.util.Arrays;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/**
 * Capacitor bridge to LiteRT (TensorFlow Lite) on-device inference with the
 * Android NNAPI delegate, so the neural-network forward pass can run on the
 * NPU (Qualcomm Hexagon / MediaTek APU / etc.) while the WebView keeps doing
 * the MCTS search in JS.
 *
 * The .tflite models are produced offline by scripts/ (ONNX -> tflite) with
 * fixed 19x19 inputs: spatial [1,19,19,22] float32 (NHWC) + global [1,19].
 * Inputs may be quantized int8 (full-integer) or float32; the bridge converts
 * between the JS float32 wire format and the model's native dtype.
 */
@CapacitorPlugin(name = "KataGoNpu")
public class KataGoNpuPlugin extends Plugin {

    private static final String TAG = "KataGoNpu";

    private volatile Interpreter interpreter;
    private volatile NnApiDelegate delegate;

    private int spatialInputIdx = -1;
    private int globalInputIdx = -1;
    private int[] outputIdx = new int[5]; // policy, policyPass, value, scoreValue, ownership
    private boolean[] outputInt8 = new boolean[5];
    private int boardSize = 19;
    private int policyChannels = 1;
    private String modelName = null;
    private boolean rawMode = false; // single-input probe models (op-conformance tests)

    // LiteRT's Interpreter and its input/output buffers are reused by the
    // worker, so keep them across evalBatch calls and serialize access.
    private final Object evalLock = new Object();
    private Interpreter cachedBufferInterpreter;
    private ByteBuffer cachedSpatialBuffer;
    private ByteBuffer cachedGlobalBuffer;
    private Object[] cachedInputs;
    private Object[] cachedOutputBuffers;
    private Map<Integer, Object> cachedOutputMap;
    private float[] cachedSpatialSample;
    private float[] cachedGlobalSample;

    @PluginMethod
    public void isSupported(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("supported", isLoaded());
        ret.put("delegate", delegate != null ? "nnapi" : "none");
        ret.put("model", modelName != null ? modelName : JSObject.NULL);
        call.resolve(ret);
    }

    @PluginMethod
    public void loadModel(PluginCall call) {
        String assetPath = call.getString("modelAsset");
        if (assetPath == null || assetPath.isEmpty()) {
            call.reject("modelAsset required");
            return;
        }
        Integer boardSizeArg = call.getInt("boardSize");
        Integer policyChannelsArg = call.getInt("policyChannels");
        Integer numThreadsArg = call.getInt("numThreads");
        Boolean useNnApiArg = call.getBoolean("useNnApi");
        boolean useNnApi = useNnApiArg == null || useNnApiArg;

        try {
            unloadLocked();
            byte[] modelBytes = readAsset(assetPath);
            if (modelBytes == null) {
                call.reject("Failed to read model asset: " + assetPath);
                return;
            }

            Interpreter.Options options = new Interpreter.Options();
            if (useNnApi) {
                // LiteRT 2.17 enables XNNPACK (CPU) by default, which grabs the
                // whole graph before NNAPI gets a chance — disable it so the
                // NNAPI delegate (NPU/GPU) can take over.
                options.setUseXNNPACK(false);
                NnApiDelegate.Options nnOptions = new NnApiDelegate.Options();
                nnOptions.setUseNnapiCpu(true); // fall back to NNAPI CPU when the NPU path is unavailable
                nnOptions.setAllowFp16(true);
                delegate = new NnApiDelegate(nnOptions);
                options.addDelegate(delegate);
            } else {
                delegate = null;
            }
            if (numThreadsArg != null && numThreadsArg > 0) {
                options.setNumThreads(numThreadsArg);
            }
            // LiteRT requires a DIRECT ByteBuffer in native byte order (a heap
            // ByteBuffer.wrap() throws "Model ByteBuffer should be either a
            // MappedByteBuffer ... or a direct ByteBuffer ...").
            ByteBuffer modelBuffer = ByteBuffer.allocateDirect(modelBytes.length).order(ByteOrder.nativeOrder());
            modelBuffer.put(modelBytes);
            modelBuffer.rewind();
            try {
                interpreter = new Interpreter(modelBuffer, options);
            } catch (Throwable t) {
                // NNAPI rejected the graph (e.g. MediaTek BAD_DATA on unsupported
                // int8 ops). Drop the delegate and retry with the plain CPU
                // interpreter so the model still works (just slower).
                Log.w(TAG, "NNAPI delegate rejected model, falling back to CPU", t);
                unloadLocked();
                delegate = null;
                Interpreter.Options cpuOptions = new Interpreter.Options();
                if (numThreadsArg != null && numThreadsArg > 0) {
                    cpuOptions.setNumThreads(numThreadsArg);
                }
                ByteBuffer cpuBuffer = ByteBuffer.allocateDirect(modelBytes.length).order(ByteOrder.nativeOrder());
                cpuBuffer.put(modelBytes);
                cpuBuffer.rewind();
                interpreter = new Interpreter(cpuBuffer, cpuOptions);
            }

            // Map inputs by name ('spatial'/'global'); fall back to shape.
            int nIn = interpreter.getInputTensorCount();
            spatialInputIdx = -1;
            globalInputIdx = -1;
            for (int i = 0; i < nIn; i++) {
                Tensor t = interpreter.getInputTensor(i);
                String name = t.name().toLowerCase(Locale.ROOT);
                if (name.contains("spatial")) spatialInputIdx = i;
                else if (name.contains("global")) globalInputIdx = i;
            }
            if (spatialInputIdx < 0 || globalInputIdx < 0) {
                // fallback: largest flat-size input is spatial
                int largest = -1;
                for (int i = 0; i < nIn; i++) {
                    int flat = tensorFlatSize(interpreter.getInputTensor(i));
                    if (flat > largest) {
                        largest = flat;
                        spatialInputIdx = i;
                    }
                }
                globalInputIdx = spatialInputIdx == 0 ? 1 : 0;
            }
            if (interpreter.getInputTensorCount() <= spatialInputIdx
                    || interpreter.getInputTensorCount() <= globalInputIdx) {
                // Single-input probe models (op-conformance tests): enter raw
                // mode — fill whatever inputs exist, return all outputs as-is.
                rawMode = true;
            }

            // Map outputs: policy/policyPass/value/scoreValue/ownership.
            // Pass 1: match by name (works for ONNX -> tflite models that keep names).
            // Pass 2: fall back to shape (onnx2tf may rename outputs to transpose_out_* etc.).
            Arrays.fill(outputIdx, -1);
            int nOut = interpreter.getOutputTensorCount();
            for (int i = 0; i < nOut; i++) {
                Tensor t = interpreter.getOutputTensor(i);
                String name = t.name().toLowerCase(Locale.ROOT);
                int[] shape = t.shape();
                // policyPass is [N, policyChannels] (1 for v8-, 2 for v14+ models),
                // so only constrain the rank, not the channel count.
                if (name.contains("pass") && shape.length == 2) outputIdx[1] = i;
                else if (name.contains("value") && shape.length == 2 && shape[1] == 3) outputIdx[2] = i;
                else if (name.contains("score") && shape.length == 2) outputIdx[3] = i; // may be 4..6 channels (v13+)
                else if (name.contains("policy") && shape.length == 4) outputIdx[0] = i;
                else if (name.contains("ownership") && shape.length == 4) outputIdx[4] = i;
            }
            // Pass 2: shape-based fallback for 2D outputs. Quantized models
            // rename outputs to PartitionedCall:N (no semantic names), so match
            // by channel count: pass=[N,1..2], value=[N,3], score=[N,4..6].
            for (int i = 0; i < nOut; i++) {
                int[] shape = interpreter.getOutputTensor(i).shape();
                if (shape.length == 2) {
                    if (shape[1] <= 2 && outputIdx[1] < 0) outputIdx[1] = i;
                    else if (shape[1] == 3 && outputIdx[2] < 0) outputIdx[2] = i;
                    else if (shape[1] >= 4 && outputIdx[3] < 0) outputIdx[3] = i;
                }
            }
            // 4D outputs: policy has >1 channels (v14+ models), ownership has 1
            // channel. The declared output order (PartitionedCall:N) is NOT
            // policy-first, so do not assume order for distinguishable shapes.
            for (int i = 0; i < nOut; i++) {
                int[] shape = interpreter.getOutputTensor(i).shape();
                if (shape.length == 4) {
                    if (shape[3] > 1 && outputIdx[0] < 0) outputIdx[0] = i;
                    else if (shape[3] == 1 && outputIdx[4] < 0) outputIdx[4] = i;
                }
            }
            // Sequential fallback only for models whose policy is also
            // [N,19,19,1] (v8-): first 4D = policy, second = ownership.
            if (outputIdx[0] < 0 || outputIdx[4] < 0) {
                int spatialFirst = -1, spatialSecond = -1;
                for (int i = 0; i < nOut; i++) {
                    if (interpreter.getOutputTensor(i).shape().length == 4) {
                        if (spatialFirst < 0) spatialFirst = i;
                        else if (spatialSecond < 0) spatialSecond = i;
                    }
                }
                if (outputIdx[0] < 0 && spatialFirst >= 0) outputIdx[0] = spatialFirst;
                if (outputIdx[4] < 0 && spatialSecond >= 0) outputIdx[4] = spatialSecond;
            }
            if (!rawMode) {
                for (int k = 0; k < 5; k++) {
                    if (outputIdx[k] < 0) {
                        throw new IllegalStateException("Output " + k + " not matched");
                    }
                    outputInt8[k] = interpreter.getOutputTensor(outputIdx[k]).dataType() == org.tensorflow.lite.DataType.INT8;
                }
            }

            if (boardSizeArg != null) boardSize = boardSizeArg;
            if (policyChannelsArg != null) policyChannels = policyChannelsArg;
            modelName = assetPath;

            JSObject ret = new JSObject();
            ret.put("loaded", true);
            ret.put("model", assetPath);
            JSObject inputsInfo = new JSObject();
            if (rawMode) {
                for (int i = 0; i < interpreter.getInputTensorCount(); i++) {
                    inputsInfo.put("in" + i, interpreter.getInputTensor(i).shape());
                }
            } else {
                inputsInfo
                        .put("spatial", interpreter.getInputTensor(spatialInputIdx).shape())
                        .put("global", interpreter.getInputTensor(globalInputIdx).shape());
            }
            ret.put("inputs", inputsInfo);
            call.resolve(ret);
        } catch (Throwable t) {
            Log.e(TAG, "loadModel failed", t);
            unloadLocked();
            call.reject("loadModel: " + t.getMessage());
        }
    }

    /**
     * Run the network forward pass for a batch of positions.
     * Args: spatial (base64 float32 [N,19,19,22] NHWC), global (base64 float32 [N,19]).
     * Returns the 5 outputs as base64 float32 arrays (same layout as the app's
     * TF.js forward(): policy [N,19,19,1], policyPass [N,1], value [N,3],
     * scoreValue [N,4], ownership [N,19,19,1]).
     */
    @PluginMethod
    public void evalBatch(PluginCall call) {
        final String spatialB64 = call.getString("spatial");
        final String globalB64 = call.getString("global");
        if (spatialB64 == null || globalB64 == null) {
            call.reject("spatial and global base64 required");
            return;
        }
        if (interpreter == null) {
            call.reject("model not loaded");
            return;
        }
        // Snapshot the interpreter so a concurrent loadModel/unloadModel cannot
        // close it mid-inference (the worker batches eval calls while a new
        // model may be loading).
        final Interpreter itp = interpreter;
        final boolean raw = rawMode;
        new Thread(() -> {
            try {
                JSObject result = raw ? evalRaw(itp, spatialB64, globalB64) : evalBatchInternal(itp, spatialB64, globalB64);
                getBridge().getActivity().runOnUiThread(() -> call.resolve(result));
            } catch (Throwable t) {
                Log.e(TAG, "evalBatch failed", t);
                getBridge().getActivity().runOnUiThread(() -> call.reject("evalBatch: " + t.getMessage()));
            }
        }, "katago-npu-eval").start();
    }

    @PluginMethod
    public void unloadModel(PluginCall call) {
        unloadLocked();
        call.resolve(new JSObject().put("unloaded", true));
    }

    /**
     * Raw-mode forward pass for single-input probe models (op-conformance
     * tests): fill every model input from the incoming float arrays (in
     * input order), run one inference, and return every output tensor as a
     * float32 base64 array.
     */
    private JSObject evalRaw(Interpreter itp, String spatialB64, String globalB64) throws IOException {
        byte[] spatialBytes = Base64.decode(spatialB64, Base64.DEFAULT);
        byte[] globalBytes = Base64.decode(globalB64, Base64.DEFAULT);
        FloatBuffer spatialF = ByteBuffer.wrap(spatialBytes).order(ByteOrder.LITTLE_ENDIAN).asFloatBuffer();
        FloatBuffer globalF = ByteBuffer.wrap(globalBytes).order(ByteOrder.LITTLE_ENDIAN).asFloatBuffer();

        int nIn = itp.getInputTensorCount();
        int nOut = itp.getOutputTensorCount();
        Object[] inputs = new Object[nIn];
        for (int i = 0; i < nIn; i++) {
            Tensor t = itp.getInputTensor(i);
            int flat = tensorFlatSize(t);
            float[] src = new float[Math.max(flat, 19 * 19 * 22)];
            int got = 0;
            if (i == spatialInputIdx) {
                spatialF.rewind();
                got = Math.min(spatialF.remaining(), src.length);
                spatialF.get(src, 0, got);
            } else {
                globalF.rewind();
                got = Math.min(globalF.remaining(), src.length);
                globalF.get(src, 0, got);
            }
            float[] trimmed = new float[flat];
            System.arraycopy(src, 0, trimmed, 0, Math.min(flat, got));
            boolean int8 = t.dataType() == org.tensorflow.lite.DataType.INT8;
            if (int8) {
                inputs[i] = toInputBuffer(trimmed, t, true,
                        new float[]{t.quantizationParams().getScale()},
                        new int[]{t.quantizationParams().getZeroPoint()});
            } else {
                inputs[i] = toInputBuffer(trimmed, t, false, null, null);
            }
        }
        Object[] outBufs = allocateOutputs(itp);
        java.util.Map<Integer, Object> outMap = new java.util.HashMap<>();
        for (int i = 0; i < outBufs.length; i++) outMap.put(i, outBufs[i]);
        itp.runForMultipleInputsOutputs(inputs, outMap);

        com.getcapacitor.JSArray outArr = new com.getcapacitor.JSArray();
        for (int i = 0; i < nOut; i++) {
            Tensor t = itp.getOutputTensor(i);
            int flat = tensorFlatSize(t);
            float[] vals = new float[flat];
            ByteBuffer buf = (ByteBuffer) outMap.get(i);
            buf.rewind();
            if (t.dataType() == org.tensorflow.lite.DataType.INT8) {
                float sc = t.quantizationParams().getScale();
                int z = t.quantizationParams().getZeroPoint();
                for (int j = 0; j < flat; j++) vals[j] = (buf.get() - z) * sc;
            } else {
                for (int j = 0; j < flat; j++) vals[j] = buf.getFloat();
            }
            outArr.put(encodeFloats(vals));
        }
        return new JSObject().put("outputs", outArr).put("outputCount", nOut);
    }

    private JSObject evalBatchInternal(Interpreter itp, String spatialB64, String globalB64) throws IOException {
        synchronized (evalLock) {
            if (interpreter != itp) {
                throw new IllegalStateException("model changed during eval");
            }
            return evalBatchInternalLocked(itp, spatialB64, globalB64);
        }
    }

    private JSObject evalBatchInternalLocked(Interpreter itp, String spatialB64, String globalB64) throws IOException {
        byte[] spatialBytes = Base64.decode(spatialB64, Base64.DEFAULT);
        byte[] globalBytes = Base64.decode(globalB64, Base64.DEFAULT);

        FloatBuffer spatialF = ByteBuffer.wrap(spatialBytes).order(ByteOrder.LITTLE_ENDIAN).asFloatBuffer();
        FloatBuffer globalF = ByteBuffer.wrap(globalBytes).order(ByteOrder.LITTLE_ENDIAN).asFloatBuffer();

        int batch = globalF.remaining() / 19; // global is [N,19]
        int spatialPer = 19 * 19 * 22;
        if (spatialF.remaining() != batch * spatialPer) {
            throw new IllegalArgumentException("spatial/global batch mismatch");
        }

        float[] allPolicy = new float[batch * boardSize * boardSize * policyChannels];
        float[] allPass = new float[batch * policyChannels];
        float[] allValue = new float[batch * 3];
        float[] allScore = new float[batch * 4];
        float[] allOwn = new float[batch * boardSize * boardSize];

        Tensor sIn = itp.getInputTensor(spatialInputIdx);
        Tensor gIn = itp.getInputTensor(globalInputIdx);
        boolean spatialInt8 = sIn.dataType() == org.tensorflow.lite.DataType.INT8;
        boolean globalInt8 = gIn.dataType() == org.tensorflow.lite.DataType.INT8;
        float[] sScale = spatialInt8 ? new float[]{sIn.quantizationParams().getScale()} : null;
        int[] sZp = spatialInt8 ? new int[]{sIn.quantizationParams().getZeroPoint()} : null;
        float[] gScale = globalInt8 ? new float[]{gIn.quantizationParams().getScale()} : null;
        int[] gZp = globalInt8 ? new int[]{gIn.quantizationParams().getZeroPoint()} : null;

        ensureEvalBuffers(itp, sIn, gIn);
        float[] sample = cachedSpatialSample;
        float[] gsample = cachedGlobalSample;

        for (int n = 0; n < batch; n++) {
            spatialF.position(n * spatialPer);
            spatialF.get(sample, 0, spatialPer);
            globalF.position(n * 19);
            globalF.get(gsample, 0, 19);

            fillInputBuffer(cachedSpatialBuffer, sample, sIn, spatialInt8, sScale, sZp);
            fillInputBuffer(cachedGlobalBuffer, gsample, gIn, globalInt8, gScale, gZp);

            cachedInputs[spatialInputIdx] = cachedSpatialBuffer;
            cachedInputs[globalInputIdx] = cachedGlobalBuffer;
            rewindOutputBuffers();
            itp.runForMultipleInputsOutputs(cachedInputs, cachedOutputMap);

            readOutput(itp, cachedOutputMap, allPolicy, n * boardSize * boardSize * policyChannels, 0, boardSize * boardSize * policyChannels);
            readOutput(itp, cachedOutputMap, allPass, n * policyChannels, 1, policyChannels);
            readOutput(itp, cachedOutputMap, allValue, n * 3, 2, 3);
            readOutput(itp, cachedOutputMap, allScore, n * 4, 3, 4);
            readOutput(itp, cachedOutputMap, allOwn, n * boardSize * boardSize, 4, boardSize * boardSize);
        }

        return new JSObject()
                .put("policy", encodeFloats(allPolicy))
                .put("policyPass", encodeFloats(allPass))
                .put("value", encodeFloats(allValue))
                .put("scoreValue", encodeFloats(allScore))
                .put("ownership", encodeFloats(allOwn));
    }

    private void ensureEvalBuffers(Interpreter itp, Tensor spatialTensor, Tensor globalTensor) {
        if (cachedBufferInterpreter == itp) return;

        cachedBufferInterpreter = itp;
        cachedSpatialBuffer = ByteBuffer.allocateDirect(tensorByteSize(spatialTensor)).order(ByteOrder.nativeOrder());
        cachedGlobalBuffer = ByteBuffer.allocateDirect(tensorByteSize(globalTensor)).order(ByteOrder.nativeOrder());
        cachedInputs = new Object[itp.getInputTensorCount()];
        cachedOutputBuffers = allocateOutputs(itp);
        cachedOutputMap = new HashMap<>();
        for (int i = 0; i < cachedOutputBuffers.length; i++) cachedOutputMap.put(i, cachedOutputBuffers[i]);
        cachedSpatialSample = new float[tensorFlatSize(spatialTensor)];
        cachedGlobalSample = new float[tensorFlatSize(globalTensor)];
    }

    private ByteBuffer toInputBuffer(float[] sample, Tensor t, boolean int8, float[] scale, int[] zp) {
        int flat = tensorFlatSize(t);
        ByteBuffer buf = ByteBuffer.allocateDirect(flat * (int8 ? 1 : 4)).order(ByteOrder.nativeOrder());
        fillInputBuffer(buf, sample, t, int8, scale, zp);
        return buf;
    }

    private void fillInputBuffer(ByteBuffer buf, float[] sample, Tensor t, boolean int8, float[] scale, int[] zp) {
        int flat = tensorFlatSize(t);
        buf.clear();
        if (int8) {
            float sc = scale[0];
            int z = zp[0];
            for (int i = 0; i < flat; i++) {
                int q = Math.round(sample[i] / sc) + z;
                if (q < -128) q = -128;
                if (q > 127) q = 127;
                buf.put((byte) q);
            }
        } else {
            for (int i = 0; i < flat; i++) buf.putFloat(sample[i]);
        }
        buf.rewind();
    }

    private Object[] allocateOutputs(Interpreter itp) {
        int nOut = itp.getOutputTensorCount();
        Object[] out = new Object[nOut];
        for (int i = 0; i < nOut; i++) {
            Tensor t = itp.getOutputTensor(i);
            int flat = tensorFlatSize(t);
            if (t.dataType() == org.tensorflow.lite.DataType.INT8) {
                out[i] = ByteBuffer.allocateDirect(flat).order(ByteOrder.nativeOrder());
            } else {
                out[i] = ByteBuffer.allocateDirect(flat * 4).order(ByteOrder.nativeOrder());
            }
        }
        return out;
    }

    private void rewindOutputBuffers() {
        for (Object output : cachedOutputBuffers) {
            ((ByteBuffer) output).rewind();
        }
    }

    private void readOutput(Interpreter itp, Map<Integer, Object> outMap, float[] dst, int dstOff, int outIdx, int count) {
        Tensor t = itp.getOutputTensor(outputIdx[outIdx]);
        int flat = tensorFlatSize(t);
        if (count > flat) count = flat;
        ByteBuffer buf = (ByteBuffer) outMap.get(outputIdx[outIdx]);
        buf.rewind();
        if (outputInt8[outIdx]) {
            float sc = t.quantizationParams().getScale();
            int z = t.quantizationParams().getZeroPoint();
            for (int i = 0; i < count; i++) dst[dstOff + i] = (buf.get() - z) * sc;
        } else {
            for (int i = 0; i < count; i++) dst[dstOff + i] = buf.getFloat();
        }
    }

    private void unloadLocked() {
        synchronized (evalLock) {
            cachedBufferInterpreter = null;
            cachedSpatialBuffer = null;
            cachedGlobalBuffer = null;
            cachedInputs = null;
            cachedOutputBuffers = null;
            cachedOutputMap = null;
            cachedSpatialSample = null;
            cachedGlobalSample = null;
            if (interpreter != null) {
                try {
                    interpreter.close();
                } catch (Throwable ignored) {
                }
                interpreter = null;
            }
            if (delegate != null) {
                try {
                    delegate.close();
                } catch (Throwable ignored) {
                }
                delegate = null;
            }
            modelName = null;
            rawMode = false;
        }
    }

    private static int tensorFlatSize(Tensor t) {
        int flat = 1;
        for (int d : t.shape()) flat *= d;
        return flat;
    }

    private static int tensorByteSize(Tensor t) {
        return tensorFlatSize(t) * (t.dataType() == org.tensorflow.lite.DataType.INT8 ? 1 : 4);
    }

    private static String encodeFloats(float[] values) {
        ByteBuffer buf = ByteBuffer.allocateDirect(values.length * 4).order(ByteOrder.LITTLE_ENDIAN);
        buf.asFloatBuffer().put(values);
        byte[] bytes = new byte[values.length * 4];
        buf.rewind();
        buf.get(bytes);
        return Base64.encodeToString(bytes, Base64.NO_WRAP);
    }

    private byte[] readAsset(String path) {
        try (InputStream is = getContext().getAssets().open(path)) {
            java.io.ByteArrayOutputStream baos = new java.io.ByteArrayOutputStream();
            byte[] chunk = new byte[16384];
            int n;
            while ((n = is.read(chunk)) > 0) baos.write(chunk, 0, n);
            return baos.toByteArray();
        } catch (IOException e) {
            Log.e(TAG, "readAsset failed: " + path, e);
            return null;
        }
    }

    private boolean isLoaded() {
        return interpreter != null;
    }
}
