#!/usr/bin/env node
/**
 * Generate PTQ calibration data for onnx2tf from the bundled pro-game SGFs.
 *
 * Replays each game with the same fastBoard rules used by the engine, samples
 * positions from move 8 onward, and computes KataGo V7 input features with the
 * exact logic of worker.ts (fillInputsV7FastForPosition: liberties, area,
 * ko, ladder planes). Outputs two .npy files matching the ONNX inputs:
 *   - out-onnx/calib_spatial.npy  [N, 22, 19, 19] float32 (NCHW)
 *   - out-onnx/calib_global.npy   [N, 19]         float32
 *
 * Usage: node scripts/gen-calibration-data.mjs [outDir] [maxSamples]
 */

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { buildSync } from 'esbuild';

const require = createRequire(import.meta.url);
const __dirname = dirname(fileURLToPath(import.meta.url));

// ---------------------------------------------------------------------------
// Bundle fastBoard + featuresV7Fast (+ its dependency on utils/gameLogic) via
// an in-memory entry point, exactly like the browser bundles them.
// ---------------------------------------------------------------------------
async function loadEngine() {
  const result = buildSync({
    stdin: {
      contents: "export * from './fastBoard';\nexport * from './featuresV7Fast';",
      resolveDir: resolve(__dirname, '../src/engine/katago'),
      sourcefile: 'engine-entry.ts',
    },
    bundle: true,
    format: 'esm',
    platform: 'node',
    target: 'node20',
    write: false,
    logLevel: 'silent',
  });
  const tmpPath = resolve(__dirname, `../node_modules/.cache/katago-engine-${process.pid}.mjs`);
  writeFileSync(tmpPath, result.outputFiles[0].text);
  return import(pathToFileURL(tmpPath).href);
}

// ---------------------------------------------------------------------------
// Minimal .npy (v1.0) writer.
// ---------------------------------------------------------------------------
function writeNpy(filePath, arr, shape) {
  // numpy's header is a Python dict literal, not JSON.
  const shapeLiteral = `(${shape.join(', ')}${shape.length === 1 ? ',' : ''})`;
  const header = `{'descr': '<f4', 'fortran_order': False, 'shape': ${shapeLiteral}, }`;
  const prefixLen = 10; // magic(6) + version(2) + header-len(2)
  let hlen = header.length + 1;
  const rem = (prefixLen + hlen) % 64;
  if (rem !== 0) hlen += 64 - rem;
  const head = new TextEncoder().encode(header.padEnd(hlen - 1, ' ') + '\n');
  const magic = new Uint8Array([0x93, 0x4e, 0x55, 0x4d, 0x50, 0x59]);
  const ver = new Uint8Array([1, 0]);
  const lenBuf = new Uint8Array(2);
  new DataView(lenBuf.buffer).setUint16(0, hlen, true);
  const data = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength);
  writeFileSync(filePath, Buffer.concat([magic, ver, lenBuf, head, data]));
}

// ---------------------------------------------------------------------------
// SGF parsing (only the linear B/W move sequence is needed).
// ---------------------------------------------------------------------------
function parseMoves(sgfText) {
  const moves = [];
  const re = /;([BW])\[([a-zA-Z]{1,2})\]/g;
  let m;
  while ((m = re.exec(sgfText)) !== null) {
    const color = m[1] === 'B' ? 'black' : 'white';
    const coord = m[2].toLowerCase();
    if (coord === 'tt' || coord.length !== 2) {
      moves.push({ move: 361, player: color }); // pass
      continue;
    }
    const x = coord.charCodeAt(0) - 97;
    const y = coord.charCodeAt(1) - 97;
    if (x < 0 || x > 18 || y < 0 || y > 18) continue;
    moves.push({ move: y * 19 + x, player: color });
  }
  return moves;
}

// ---------------------------------------------------------------------------
// Feature computation mirroring worker.ts fillInputsV7FastForPosition.
// ---------------------------------------------------------------------------
function countHistoryTurnsIncluded(recentMoves, currentPlayer, conservativePassAndIsRoot) {
  const lastMove = recentMoves.length > 0 ? recentMoves[recentMoves.length - 1] : null;
  const passWouldEndGame = lastMove?.move === 361;
  if (conservativePassAndIsRoot && passWouldEndGame) return 0;

  const pla = currentPlayer;
  const opp = pla === 'black' ? 'white' : 'black';
  const expectedPlayers = [opp, pla, opp, pla, opp];
  let included = 0;
  for (let i = 0; i < 5; i++) {
    const m = recentMoves[recentMoves.length - 1 - i];
    if (!m) break;
    if (m.player !== expectedPlayers[i]) break;
    included++;
  }
  return included;
}

function buildFeatureFn(engine) {
  const {
    BOARD_AREA,
    setBoardSize,
    playMove,
    computeLibertyMapInto,
    computeAreaMapV7KataGoInto,
    computeLadderFeaturesV7KataGoInto,
    computeLadderedStonesV7KataGoInto,
    fillInputsV7Fast,
  } = engine;

  const stonesScratch = new Uint8Array(BOARD_AREA);
  const prevStonesScratch = new Uint8Array(BOARD_AREA);
  const prevPrevStonesScratch = new Uint8Array(BOARD_AREA);
  const koSimStonesScratch = new Uint8Array(BOARD_AREA);
  const libertyMapScratch = new Uint8Array(BOARD_AREA);
  const areaMapScratch = new Uint8Array(BOARD_AREA);
  const ladderedStonesScratch = new Uint8Array(BOARD_AREA);
  const ladderWorkingMovesScratch = new Uint8Array(BOARD_AREA);
  const prevLadderedStonesScratch = new Uint8Array(BOARD_AREA);
  const prevPrevLadderedStonesScratch = new Uint8Array(BOARD_AREA);

  return function fillForPosition(args) {
    const { board, previousBoard, previousPreviousBoard, currentPlayer, moveHistory, komi, rules, outSpatial, outGlobal } = args;
    stonesScratch.set(board);
    prevStonesScratch.set(previousBoard ?? board);
    prevPrevStonesScratch.set(previousPreviousBoard ?? prevStonesScratch);

    // Ko point of the current position (from the simulated replay we already
    // know it; recompute from previous stones like worker.ts does).
    let koPoint = -1;
    const lastMove = moveHistory.length > 0 ? moveHistory[moveHistory.length - 1] : null;
    if (previousBoard && lastMove && lastMove.move >= 0 && lastMove.move < BOARD_AREA) {
      koSimStonesScratch.set(previousBoard);
      const sim = { stones: koSimStonesScratch, koPoint: -1 };
      const stack = [];
      try {
        playMove(sim, lastMove.move, lastMove.player === 'black' ? 1 : 2, stack);
        koPoint = sim.koPoint;
      } catch {
        koPoint = -1;
      }
    }

    const numTurnsOfHistoryIncluded = countHistoryTurnsIncluded(moveHistory, currentPlayer, false);
    const prevLadderStones = numTurnsOfHistoryIncluded < 1 ? stonesScratch : prevStonesScratch;
    const prevPrevLadderStones = numTurnsOfHistoryIncluded < 2 ? prevLadderStones : prevPrevStonesScratch;

    computeLibertyMapInto(stonesScratch, libertyMapScratch);
    if (rules === 'chinese') computeAreaMapV7KataGoInto(stonesScratch, areaMapScratch);

    computeLadderFeaturesV7KataGoInto({
      stones: stonesScratch,
      koPoint,
      currentPlayer: currentPlayer === 'black' ? 1 : 2,
      outLadderedStones: ladderedStonesScratch,
      outLadderWorkingMoves: ladderWorkingMovesScratch,
    });
    computeLadderedStonesV7KataGoInto({ stones: prevLadderStones, koPoint, outLadderedStones: prevLadderedStonesScratch });
    computeLadderedStonesV7KataGoInto({ stones: prevPrevLadderStones, koPoint, outLadderedStones: prevPrevLadderedStonesScratch });

    fillInputsV7Fast({
      stones: stonesScratch,
      koPoint,
      currentPlayer,
      recentMoves: moveHistory,
      komi,
      rules,
      libertyMap: libertyMapScratch,
      areaMap: rules === 'chinese' ? areaMapScratch : undefined,
      ladderedStones: ladderedStonesScratch,
      prevLadderedStones: prevLadderedStonesScratch,
      prevPrevLadderedStones: prevPrevLadderedStonesScratch,
      ladderWorkingMoves: ladderWorkingMovesScratch,
      outSpatial,
      outGlobal,
    });
  };
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
async function main() {
  const outDir = resolve(process.argv[2] ?? 'out-onnx');
  const maxSamples = Number(process.argv[3] ?? 600);

  const engine = await loadEngine();
  const { BOARD_AREA, BLACK, WHITE, setBoardSize, playMove } = engine;
  setBoardSize(19);
  const fillForPosition = buildFeatureFn(engine);

  const sgfDir = resolve(__dirname, '../src/data/sgf');
  const files = readdirSync(sgfDir).filter((f) => f.endsWith('.sgf'));

  const spatial = new Float32Array(maxSamples * 22 * 19 * 19);
  const global = new Float32Array(maxSamples * 19);
  const outSpatial = new Float32Array(19 * 19 * 22);
  const outGlobal = new Float32Array(19);

  let count = 0;
  for (const file of files) {
    const moves = parseMoves(readFileSync(join(sgfDir, file), 'utf8'));
    if (moves.length < 20) continue;

    const pos = { stones: new Uint8Array(BOARD_AREA), koPoint: -1 };
    const history = []; // { move, player, stones: Uint8Array } snapshots
    for (let i = 0; i < moves.length; i++) {
      const m = moves[i];
      const color = m.player === 'black' ? BLACK : WHITE;
      if (m.move >= 0 && m.move < BOARD_AREA) {
        const stack = [];
        try {
          playMove(pos, m.move, color, stack);
        } catch {
          continue; // illegal replay move (shouldn't happen for pro games); skip
        }
      }
      history.push({ move: m.move, player: m.player, stones: pos.stones.slice(), koPoint: pos.koPoint });

      // Sample from move 8 onward (skip the repetitive opening), every move so
      // both black and white to-move positions appear in the calibration set.
      if (i >= 8 && count < maxSamples) {
        const prev = history[history.length - 2];
        const prevPrev = history[history.length - 3];
        const recentMoves = history.map((h) => ({ move: h.move, player: h.player }));
        // Inject an occasional pass into recentMoves so the calibration
        // statistics cover the pass-history planes (global[0..4]=1.0) that
        // occur in real analysis (pass does not change the stones, so the
        // board/ko features stay consistent).
        if (count % 8 === 0) {
          recentMoves.push({ move: 361, player: m.player === 'black' ? 'white' : 'black' });
        }
        fillForPosition({
          board: pos.stones,
          previousBoard: prev?.stones,
          previousPreviousBoard: prevPrev?.stones,
          currentPlayer: m.player,
          moveHistory: recentMoves,
          komi: 7.5,
          rules: process.env.CALIB_RULES ?? 'japanese',
          outSpatial,
          outGlobal,
        });
        spatial.set(outSpatial, count * 19 * 19 * 22);
        global.set(outGlobal, count * 19);
        count++;
      }
    }
    if (count >= maxSamples) break;
  }

  if (count < 100) {
    console.error(`Only ${count} samples generated — need at least 100 for stable PTQ.`);
    process.exit(1);
  }

  // onnx2tf (flatbuffer_direct) resizes the tflite input to the calibration npy
  // shape directly, so the npy must match the tflite input layout: NHWC [N,19,19,22]
  // (fillInputsV7Fast already emits NHWC, no transpose needed).
  mkdirSync(outDir, { recursive: true });
  writeNpy(join(outDir, 'calib_spatial.npy'), spatial.subarray(0, count * 19 * 19 * 22), [count, 19, 19, 22]);
  writeNpy(join(outDir, 'calib_global.npy'), global.subarray(0, count * 19), [count, 19]);

  console.log(`Generated ${count} calibration samples from ${files.length} SGFs`);
  console.log(`  ${join(outDir, 'calib_spatial.npy')} [${count},19,19,22] (NHWC)`);
  console.log(`  ${join(outDir, 'calib_global.npy')}  [${count},19]`);
}

await main();
