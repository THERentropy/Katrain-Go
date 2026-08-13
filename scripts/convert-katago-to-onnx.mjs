// Converts a KataGo .bin/.bin.gz model into a fixed-board-size ONNX graph.
//
// Usage:
//   node scripts/convert-katago-to-onnx.mjs public/models/katago-small.bin.gz out/katago-small.onnx
//   node scripts/convert-katago-to-onnx.mjs <in> <out> --board-size 19
//
// The ONNX graph mirrors the app's own TF.js forward implementation exactly
// (BN folded into Conv, NCHW layout, raw logits out). It is the input for the
// LiteRT (.tflite) conversion in the next step of the pipeline.

import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { parseKataGoModelFile } from './lib/loadParsedModel.mjs';
import { OnnxBuilder } from './lib/onnxBuilder.mjs';

function usage() {
  console.error('Usage: node scripts/convert-katago-to-onnx.mjs <input.bin.gz> <output.onnx> [--board-size N]');
  process.exit(2);
}

const args = process.argv.slice(2);
let boardSize = 19;
const positionals = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--board-size') {
    boardSize = Number(args[++i]);
    if (!Number.isFinite(boardSize) || boardSize <= 0) usage();
  } else {
    positionals.push(args[i]);
  }
}
if (positionals.length !== 2) usage();
const [inputPath, outputPath] = positionals;

const parsed = await parseKataGoModelFile(inputPath);
console.error(
  `Parsed ${parsed.modelName}: modelVersion=${parsed.modelVersion} blocks=${parsed.trunk.numBlocks} ` +
    `channels=${parsed.trunk.trunkNumChannels} policyOut=${parsed.policyOutChannels} ` +
    `scoreValueChannels=${parsed.scoreValueChannels}`
);

const builder = new OnnxBuilder(parsed, { boardSize });
const { bytes, info } = builder.build();

mkdirSync(dirname(outputPath), { recursive: true });
writeFileSync(outputPath, bytes);

console.log(`Wrote ${outputPath} (${(bytes.length / 1024 / 1024).toFixed(1)} MB)`);
console.log(
  `Graph: ${info.nodeCount} nodes, ${info.initializerCount} initializers, ` +
    `input spatial=[N,${info.inputChannels},${info.boardSize},${info.boardSize}] global=[N,${info.globalChannels}], ` +
    `outputs policy=[N,${info.policyOutChannels},${info.boardSize},${info.boardSize}] policy_pass=[N,${info.policyOutChannels}] ` +
    `value=[N,3] score_value=[N,4] ownership=[N,1,${info.boardSize},${info.boardSize}]`
);
