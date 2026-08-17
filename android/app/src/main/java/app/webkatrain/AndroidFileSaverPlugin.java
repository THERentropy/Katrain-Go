package app.webkatrain;

import android.Manifest;
import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.ContentValues;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

@CapacitorPlugin(
    name = "AndroidFileSaver",
    permissions = {
        @Permission(alias = "storage", strings = { Manifest.permission.WRITE_EXTERNAL_STORAGE })
    }
)
public class AndroidFileSaverPlugin extends Plugin {

    private static final String DOWNLOAD_SUBDIRECTORY = "Katrain-Go";
    private static final String SGF_MIME_TYPE = "application/x-go-sgf";

    @PluginMethod
    public void saveText(PluginCall call) {
        String filename = call.getString("filename");
        String content = call.getString("content");
        if (filename == null || filename.trim().isEmpty()) {
            call.reject("filename is required");
            return;
        }
        if (content == null) {
            call.reject("content is required");
            return;
        }

        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q && getPermissionState("storage") != PermissionState.GRANTED) {
            requestPermissionForAlias("storage", call, "storagePermissionsCallback");
            return;
        }

        saveTextInternal(call, sanitizeFilename(filename), content);
    }

    @PermissionCallback
    private void storagePermissionsCallback(PluginCall call) {
        if (getPermissionState("storage") != PermissionState.GRANTED) {
            call.reject("Storage permission is required to save SGF files.");
            return;
        }

        String filename = call.getString("filename");
        String content = call.getString("content");
        if (filename == null || content == null) {
            call.reject("filename and content are required");
            return;
        }
        saveTextInternal(call, sanitizeFilename(filename), content);
    }

    private void saveTextInternal(PluginCall call, String filename, String content) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                saveWithMediaStore(call, filename, content);
            } else {
                saveWithLegacyStorage(call, filename, content);
            }
        } catch (Exception error) {
            call.reject("Failed to save SGF: " + error.getMessage(), error);
        }
    }

    private void saveWithMediaStore(PluginCall call, String filename, String content) throws IOException {
        ContentResolver resolver = getContext().getContentResolver();
        String relativePath = Environment.DIRECTORY_DOWNLOADS + "/" + DOWNLOAD_SUBDIRECTORY + "/";
        Uri uri = findExistingDownload(resolver, filename, relativePath);
        boolean inserted = false;

        ContentValues values = new ContentValues();
        values.put(MediaStore.Downloads.DISPLAY_NAME, filename);
        values.put(MediaStore.Downloads.MIME_TYPE, SGF_MIME_TYPE);
        values.put(MediaStore.Downloads.RELATIVE_PATH, relativePath);
        values.put(MediaStore.Downloads.IS_PENDING, 1);

        if (uri == null) {
            uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
            inserted = true;
        } else {
            resolver.update(uri, values, null, null);
        }

        if (uri == null) throw new IOException("MediaStore did not return a file URI");

        try (OutputStream output = resolver.openOutputStream(uri, "wt")) {
            if (output == null) throw new IOException("Unable to open the destination file");
            output.write(content.getBytes(StandardCharsets.UTF_8));
        } catch (Exception error) {
            if (inserted) resolver.delete(uri, null, null);
            throw error;
        }

        ContentValues ready = new ContentValues();
        ready.put(MediaStore.Downloads.IS_PENDING, 0);
        resolver.update(uri, ready, null, null);
        resolveSavedFile(call, "Download/" + DOWNLOAD_SUBDIRECTORY + "/" + filename, uri.toString());
    }

    private void saveWithLegacyStorage(PluginCall call, String filename, String content) throws IOException {
        File directory = new File(
            Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS),
            DOWNLOAD_SUBDIRECTORY
        );
        if (!directory.exists() && !directory.mkdirs()) {
            throw new IOException("Unable to create the Downloads/Katrain-Go directory");
        }

        File file = new File(directory, filename);
        try (FileOutputStream output = new FileOutputStream(file, false)) {
            output.write(content.getBytes(StandardCharsets.UTF_8));
        }
        resolveSavedFile(call, "Download/" + DOWNLOAD_SUBDIRECTORY + "/" + filename, file.toURI().toString());
    }

    private Uri findExistingDownload(ContentResolver resolver, String filename, String relativePath) {
        String selection = MediaStore.Downloads.DISPLAY_NAME + "=? AND " + MediaStore.Downloads.RELATIVE_PATH + "=?";
        String[] selectionArgs = { filename, relativePath };
        try (Cursor cursor = resolver.query(
            MediaStore.Downloads.EXTERNAL_CONTENT_URI,
            new String[] { MediaStore.Downloads._ID },
            selection,
            selectionArgs,
            null
        )) {
            if (cursor != null && cursor.moveToFirst()) {
                return ContentUris.withAppendedId(
                    MediaStore.Downloads.EXTERNAL_CONTENT_URI,
                    cursor.getLong(cursor.getColumnIndexOrThrow(MediaStore.Downloads._ID))
                );
            }
        }
        return null;
    }

    private void resolveSavedFile(PluginCall call, String path, String uri) {
        JSObject result = new JSObject();
        result.put("path", path);
        result.put("uri", uri);
        call.resolve(result);
    }

    private String sanitizeFilename(String input) {
        String filename = input.trim().replaceAll("[\\\\/:*?\"<>|]", "_");
        if (filename.isEmpty()) filename = "game.sgf";
        if (!filename.toLowerCase().endsWith(".sgf")) filename += ".sgf";
        return filename;
    }
}
