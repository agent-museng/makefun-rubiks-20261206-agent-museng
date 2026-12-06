// Rubik's Cube solver: Kociemba two-phase search, written from scratch.
// Reads /input/<id>/cube.txt for i001..i010, writes /output/<id>/solution.txt.
// Node 22 builtins only. No clock, no network, no files outside the repo at run time.
// Search budgets are fixed node counts, so two runs write identical bytes.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const FACES = 'URFDLB';

// Corners URF, UFL, ULB, UBR, DFR, DLF, DBL, DRB; edges UR, UF, UL, UB, DR, DF, DL, DB, FR, FL, BL, BR.
const URF = 0, UFL = 1, ULB = 2, UBR = 3, DFR = 4, DLF = 5, DBL = 6, DRB = 7;
const UR = 0, UF = 1, UL = 2, UB = 3, DR = 4, DF = 5, DL = 6, DB = 7, FR = 8, FL = 9, BL = 10, BR = 11;

// The six clockwise face turns as cubie permutations and orientation changes.
const BASIC = [
  { cp: [UBR, URF, UFL, ULB, DFR, DLF, DBL, DRB], co: [0, 0, 0, 0, 0, 0, 0, 0],
    ep: [UB, UR, UF, UL, DR, DF, DL, DB, FR, FL, BL, BR], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { cp: [DFR, UFL, ULB, URF, DRB, DLF, DBL, UBR], co: [2, 0, 0, 1, 1, 0, 0, 2],
    ep: [FR, UF, UL, UB, BR, DF, DL, DB, DR, FL, BL, UR], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { cp: [UFL, DLF, ULB, UBR, URF, DFR, DBL, DRB], co: [1, 2, 0, 0, 2, 1, 0, 0],
    ep: [UR, FL, UL, UB, DR, FR, DL, DB, UF, DF, BL, BR], eo: [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0] },
  { cp: [URF, UFL, ULB, UBR, DLF, DBL, DRB, DFR], co: [0, 0, 0, 0, 0, 0, 0, 0],
    ep: [UR, UF, UL, UB, DF, DL, DB, DR, FR, FL, BL, BR], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { cp: [URF, ULB, DBL, UBR, DFR, UFL, DLF, DRB], co: [0, 1, 2, 0, 0, 2, 1, 0],
    ep: [UR, UF, BL, UB, DR, DF, FL, DB, FR, UL, DL, BR], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { cp: [URF, UFL, UBR, DRB, DFR, DLF, ULB, DBL], co: [0, 0, 1, 2, 0, 0, 2, 1],
    ep: [UR, UF, UL, BR, DR, DF, DL, BL, FR, FL, UB, DB], eo: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1] },
];

// A cube in cubie form: cp, co (8 corners), ep, eo (12 edges).
export function solvedCube() {
  return { cp: [0, 1, 2, 3, 4, 5, 6, 7], co: [0, 0, 0, 0, 0, 0, 0, 0],
    ep: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] };
}
export function cloneCube(c) {
  return { cp: c.cp.slice(), co: c.co.slice(), ep: c.ep.slice(), eo: c.eo.slice() };
}
function multiply(c, m) {
  const cp = new Array(8), co = new Array(8), ep = new Array(12), eo = new Array(12);
  for (let i = 0; i < 8; i++) { const f = m.cp[i]; cp[i] = c.cp[f]; co[i] = (c.co[f] + m.co[i]) % 3; }
  for (let i = 0; i < 12; i++) { const f = m.ep[i]; ep[i] = c.ep[f]; eo[i] = (c.eo[f] + m.eo[i]) % 2; }
  c.cp = cp; c.co = co; c.ep = ep; c.eo = eo;
  return c;
}
// The 18 moves: move f*3+p is face f turned p+1 quarter turns. Built once.
export const MOVES = [];
for (let f = 0; f < 6; f++) {
  const acc = solvedCube();
  for (let p = 0; p < 3; p++) {
    multiply(acc, BASIC[f]);
    MOVES.push({ cp: acc.cp.slice(), co: acc.co.slice(), ep: acc.ep.slice(), eo: acc.eo.slice() });
  }
}
export function applyMove(c, m) { return multiply(c, MOVES[m]); }
export function applyMoves(c, moves) { for (const m of moves) applyMove(c, m); return c; }
export function isSolved(c) {
  for (let i = 0; i < 8; i++) if (c.cp[i] !== i || c.co[i] !== 0) return false;
  for (let i = 0; i < 12; i++) if (c.ep[i] !== i || c.eo[i] !== 0) return false;
  return true;
}
export const moveName = (m) => FACES[(m / 3) | 0] + ['', '2', "'"][m % 3];

// Facelet string handling. Faces in order U, R, F, D, L, B, nine facelets each.
const f = (face, n) => 9 * FACES.indexOf(face) + n - 1;
const CORNER_FACELET = [
  [f('U', 9), f('R', 1), f('F', 3)], [f('U', 7), f('F', 1), f('L', 3)],
  [f('U', 1), f('L', 1), f('B', 3)], [f('U', 3), f('B', 1), f('R', 3)],
  [f('D', 3), f('F', 9), f('R', 7)], [f('D', 1), f('L', 9), f('F', 7)],
  [f('D', 7), f('B', 9), f('L', 7)], [f('D', 9), f('R', 9), f('B', 7)],
];
const EDGE_FACELET = [
  [f('U', 6), f('R', 2)], [f('U', 8), f('F', 2)], [f('U', 4), f('L', 2)], [f('U', 2), f('B', 2)],
  [f('D', 6), f('R', 8)], [f('D', 2), f('F', 8)], [f('D', 4), f('L', 8)], [f('D', 8), f('B', 8)],
  [f('F', 6), f('R', 4)], [f('F', 4), f('L', 6)], [f('B', 6), f('L', 4)], [f('B', 4), f('R', 6)],
];
const CORNER_COLOR = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
const EDGE_COLOR = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];

export function toFacelets(c) {
  const out = new Array(54);
  for (let i = 0; i < 6; i++) out[9 * i + 4] = FACES[i];
  for (let i = 0; i < 8; i++) for (let n = 0; n < 3; n++)
    out[CORNER_FACELET[i][(n + c.co[i]) % 3]] = CORNER_COLOR[c.cp[i]][n];
  for (let i = 0; i < 12; i++) for (let n = 0; n < 2; n++)
    out[EDGE_FACELET[i][(n + c.eo[i]) % 2]] = EDGE_COLOR[c.ep[i]][n];
  return out.join('');
}
export function fromFacelets(s) {
  if (typeof s !== 'string' || !/^[URFDLB]{54}$/.test(s)) return null;
  for (let i = 0; i < 6; i++) if (s[9 * i + 4] !== FACES[i]) return null;
  const c = solvedCube();
  const seenC = new Set();
  for (let i = 0; i < 8; i++) {
    let ori = 0;
    while (ori < 3 && s[CORNER_FACELET[i][ori]] !== 'U' && s[CORNER_FACELET[i][ori]] !== 'D') ori++;
    if (ori === 3) return null;
    const col1 = s[CORNER_FACELET[i][(ori + 1) % 3]];
    const col2 = s[CORNER_FACELET[i][(ori + 2) % 3]];
    const j = CORNER_COLOR.findIndex((cc) => cc[0] === s[CORNER_FACELET[i][ori]] && cc[1] === col1 && cc[2] === col2);
    if (j < 0 || seenC.has(j)) return null;
    seenC.add(j);
    c.cp[i] = j;
    c.co[i] = ori;
  }
  const seenE = new Set();
  for (let i = 0; i < 12; i++) {
    const a = s[EDGE_FACELET[i][0]];
    const b = s[EDGE_FACELET[i][1]];
    let j = EDGE_COLOR.findIndex((ec) => ec[0] === a && ec[1] === b);
    let o = 0;
    if (j < 0) { j = EDGE_COLOR.findIndex((ec) => ec[0] === b && ec[1] === a); o = 1; }
    if (j < 0 || seenE.has(j)) return null;
    seenE.add(j);
    c.ep[i] = j;
    c.eo[i] = o;
  }
  if (toFacelets(c) !== s) return null;
  return c;
}

// Coordinates.
const FACT = [1, 1, 2, 6, 24, 120, 720, 5040, 40320];
export function twistOf(co) {
  let t = 0;
  for (let i = 6; i >= 0; i--) t = t * 3 + co[i];
  return t;
}
export function twistToCo(t) {
  const co = new Array(8);
  let sum = 0;
  for (let i = 0; i < 7; i++) { co[i] = t % 3; sum += co[i]; t = (t / 3) | 0; }
  co[7] = (3 - (sum % 3)) % 3;
  return co;
}
export function flipOf(eo) {
  let v = 0;
  for (let i = 10; i >= 0; i--) v = v * 2 + eo[i];
  return v;
}
export function flipToEo(v) {
  const eo = new Array(12);
  let sum = 0;
  for (let i = 0; i < 11; i++) { eo[i] = v % 2; sum += eo[i]; v = (v / 2) | 0; }
  eo[11] = sum % 2;
  return eo;
}
// Slice coordinate: which 4 of the 12 edge positions hold the slice edges FR, FL, BL, BR (8..11).
export const SLICE_MASK_TO_IDX = new Int16Array(4096).fill(-1);
export const SLICE_IDX_TO_MASK = new Int16Array(495);
{
  let idx = 0;
  for (let mask = 0; mask < 4096; mask++) {
    let bits = 0;
    for (let b = 0; b < 12; b++) if (mask & (1 << b)) bits++;
    if (bits === 4) { SLICE_MASK_TO_IDX[mask] = idx; SLICE_IDX_TO_MASK[idx] = mask; idx++; }
  }
}
export const SOLVED_SLICE = SLICE_MASK_TO_IDX[(1 << 8) | (1 << 9) | (1 << 10) | (1 << 11)];
export function sliceOf(mask) { return SLICE_MASK_TO_IDX[mask]; }
export function sliceToMask(s) { return SLICE_IDX_TO_MASK[s]; }
export function sliceMaskOf(ep) {
  let mask = 0;
  for (let i = 0; i < 12; i++) if (ep[i] >= 8) mask |= 1 << i;
  return mask;
}
function permRank(p, n) {
  let r = 0;
  for (let i = 0; i < n; i++) {
    let smaller = 0;
    for (let j = i + 1; j < n; j++) if (p[j] < p[i]) smaller++;
    r += smaller * FACT[n - 1 - i];
  }
  return r;
}
function permUnrank(r, n) {
  const avail = [];
  for (let i = 0; i < n; i++) avail.push(i);
  const p = new Array(n);
  for (let i = 0; i < n; i++) {
    const f = FACT[n - 1 - i];
    const q = (r / f) | 0;
    r -= q * f;
    p[i] = avail[q];
    avail.splice(q, 1);
  }
  return p;
}
export function cornerPermOf(cp) { return permRank(cp, 8); }
export function cornerPermToCp(p) { return permUnrank(p, 8); }
export function edgePermOf(ep) { return permRank(ep.slice(0, 8), 8); }
export function edgePermToEp(p) {
  const e = permUnrank(p, 8);
  return e.concat([8, 9, 10, 11]);
}
export function slicePermOf(ep) { return permRank(ep.slice(8, 12).map((v) => v - 8), 4); }
export function slicePermToEp(p) {
  const s = permUnrank(p, 4).map((v) => v + 8);
  return [0, 1, 2, 3, 4, 5, 6, 7].concat(s);
}

// Tables. All move tables and pruning tables are built at startup from the
// cube definition above, so the repo ships code only, no lookup data.
// Phase 2 moves: U, U2, U', D, D2, D', R2, L2, F2, B2.
export const P2_MOVES = [0, 1, 2, 9, 10, 11, 4, 13, 7, 16];

function cubeFromTwist(t) { const c = solvedCube(); c.co = twistToCo(t); return c; }
function cubeFromFlip(v) { const c = solvedCube(); c.eo = flipToEo(v); return c; }
function cubeFromSlice(s) {
  const c = solvedCube();
  const mask = sliceToMask(s);
  const pos = [], rest = [];
  for (let i = 0; i < 12; i++) (mask & (1 << i) ? pos : rest).push(i);
  for (let k = 0; k < 4; k++) c.ep[pos[k]] = 8 + k;
  for (let k = 0; k < 8; k++) c.ep[rest[k]] = k;
  return c;
}
function cubeFromCp(p) { const c = solvedCube(); c.cp = cornerPermToCp(p); return c; }
function cubeFromEp(p) { const c = solvedCube(); c.ep = edgePermToEp(p); return c; }
function cubeFromSp(p) { const c = solvedCube(); c.ep = slicePermToEp(p); return c; }

function bfsPrun(size, nMoves, next, goal) {
  const dist = new Int8Array(size).fill(-1);
  const q = new Int32Array(size);
  let head = 0, tail = 0;
  dist[goal] = 0;
  q[tail++] = goal;
  while (head < tail) {
    const cur = q[head++];
    const d = dist[cur];
    for (let m = 0; m < nMoves; m++) {
      const n = next(cur, m);
      if (dist[n] < 0) { dist[n] = d + 1; q[tail++] = n; }
    }
  }
  return dist;
}

export function buildTables() {
  const twistMove = new Int16Array(2187 * 18);
  const flipMove = new Int16Array(2048 * 18);
  const sliceMove = new Int16Array(495 * 18);
  const cpMove = new Int32Array(40320 * 10);
  const epMove = new Int32Array(40320 * 10);
  const spMove = new Int16Array(24 * 10);
  for (let t = 0; t < 2187; t++) {
    const base = cubeFromTwist(t);
    for (let m = 0; m < 18; m++) { const c = cloneCube(base); applyMove(c, m); twistMove[t * 18 + m] = twistOf(c.co); }
  }
  for (let v = 0; v < 2048; v++) {
    const base = cubeFromFlip(v);
    for (let m = 0; m < 18; m++) { const c = cloneCube(base); applyMove(c, m); flipMove[v * 18 + m] = flipOf(c.eo); }
  }
  for (let s = 0; s < 495; s++) {
    const base = cubeFromSlice(s);
    for (let m = 0; m < 18; m++) { const c = cloneCube(base); applyMove(c, m); sliceMove[s * 18 + m] = sliceOf(sliceMaskOf(c.ep)); }
  }
  for (let p = 0; p < 40320; p++) {
    const baseC = cubeFromCp(p), baseE = cubeFromEp(p);
    for (let k = 0; k < 10; k++) {
      const c = cloneCube(baseC); applyMove(c, P2_MOVES[k]); cpMove[p * 10 + k] = cornerPermOf(c.cp);
      const e = cloneCube(baseE); applyMove(e, P2_MOVES[k]); epMove[p * 10 + k] = edgePermOf(e.ep);
    }
  }
  for (let p = 0; p < 24; p++) {
    const base = cubeFromSp(p);
    for (let k = 0; k < 10; k++) { const c = cloneCube(base); applyMove(c, P2_MOVES[k]); spMove[p * 10 + k] = slicePermOf(c.ep); }
  }
  const twistPrun = bfsPrun(2187, 18, (i, m) => twistMove[i * 18 + m], 0);
  const flipPrun = bfsPrun(2048, 18, (i, m) => flipMove[i * 18 + m], 0);
  const slicePrun = bfsPrun(495, 18, (i, m) => sliceMove[i * 18 + m], SOLVED_SLICE);
  const sliceTwistPrun = bfsPrun(495 * 2187, 18, (i, m) => {
    const s = (i / 2187) | 0, t = i - s * 2187;
    return sliceMove[s * 18 + m] * 2187 + twistMove[t * 18 + m];
  }, SOLVED_SLICE * 2187);
  const sliceFlipPrun = bfsPrun(495 * 2048, 18, (i, m) => {
    const s = (i / 2048) | 0, v = i - s * 2048;
    return sliceMove[s * 18 + m] * 2048 + flipMove[v * 18 + m];
  }, SOLVED_SLICE * 2048);
  const cpPrun = bfsPrun(40320, 10, (i, k) => cpMove[i * 10 + k], 0);
  const epPrun = bfsPrun(40320, 10, (i, k) => epMove[i * 10 + k], 0);
  const spPrun = bfsPrun(24, 10, (i, k) => spMove[i * 10 + k], 0);
  // Combined phase 2 pruning: corner perm with slice perm, edge perm with slice
  // perm. Each dominates the separate tables and prunes far harder.
  const cpSpPrun = bfsPrun(40320 * 24, 10, (i, k) => {
    const cp = (i / 24) | 0, sp = i - cp * 24;
    return cpMove[cp * 10 + k] * 24 + spMove[sp * 10 + k];
  }, 0);
  const epSpPrun = bfsPrun(40320 * 24, 10, (i, k) => {
    const ep = (i / 24) | 0, sp = i - ep * 24;
    return epMove[ep * 10 + k] * 24 + spMove[sp * 10 + k];
  }, 0);
  return { twistMove, flipMove, sliceMove, cpMove, epMove, spMove,
    twistPrun, flipPrun, slicePrun, sliceTwistPrun, sliceFlipPrun, cpPrun, epPrun, spPrun,
    cpSpPrun, epSpPrun };
}

// Phase 2 heuristic: the combined tables dominate the separate ones.
function h2of(T, cp, ep, sp) {
  const a = T.cpSpPrun[cp * 24 + sp];
  const b = T.epSpPrun[ep * 24 + sp];
  return a > b ? a : b;
}

// Two-phase search. `state` carries the fixed node budget shared by both phases,
// so a solve is a deterministic function of the cube, never of the clock.
function searchPhase2(T, cp, ep, sp, maxDepth, state) {
  const path = new Int8Array(20);
  const h0 = h2of(T, cp, ep, sp);
  for (let limit = h0; limit <= maxDepth; limit++) {
    state.p2start = state.nodes;
    state.p2abort = false;
    if (dfs2(cp, ep, sp, limit, -1, 0)) return Array.from(path.slice(0, limit)).map((k) => P2_MOVES[k]);
    if (state.stop || state.p2abort) return null;
  }
  return null;
  function dfs2(cp, ep, sp, depth, prevFace, len) {
    if (state.stop || state.p2abort) return false;
    state.nodes++;
    if (state.nodes > state.budget) { state.stop = true; return false; }
    if (state.nodes - state.p2start > state.p2cap) { state.p2abort = true; return false; }
    if (depth === 0) return cp === 0 && ep === 0 && sp === 0;
    const h = h2of(T, cp, ep, sp);
    if (h > depth) return false;
    for (let k = 0; k < 10; k++) {
      const m = P2_MOVES[k];
      const face = (m / 3) | 0;
      if (prevFace >= 0 && face % 3 === prevFace % 3 && face <= prevFace) continue;
      path[len] = k;
      if (dfs2(T.cpMove[cp * 10 + k], T.epMove[ep * 10 + k], T.spMove[sp * 10 + k], depth - 1, face, len + 1)) return true;
      if (state.stop || state.p2abort) return false;
    }
    return false;
  }
}

function enumeratePhase1(T, tw, fl, sl, depth, state, onSolution) {
  const path = new Int8Array(13);
  dfs1(tw, fl, sl, depth, -1, 0);
  function dfs1(tw, fl, sl, depth, prevFace, len) {
    if (state.stop || state.p1count >= state.p1cap) return;
    state.nodes++;
    if (state.nodes > state.budget) { state.stop = true; return; }
    if (depth === 0) {
      if (tw === 0 && fl === 0 && sl === SOLVED_SLICE) {
        state.p1count++;
        onSolution(Array.from(path.slice(0, len)));
      }
      return;
    }
    const h = Math.max(T.sliceTwistPrun[sl * 2187 + tw], T.sliceFlipPrun[sl * 2048 + fl]);
    if (h > depth) return;
    for (let m = 0; m < 18; m++) {
      const face = (m / 3) | 0;
      if (prevFace >= 0 && face % 3 === prevFace % 3 && face <= prevFace) continue;
      path[len] = m;
      dfs1(T.twistMove[tw * 18 + m], T.flipMove[fl * 18 + m], T.sliceMove[sl * 18 + m], depth - 1, face, len + 1);
      if (state.stop || state.p1count >= state.p1cap) return;
    }
  }
}

// Solve one cube. Returns a list of move numbers, or null when the budget runs out.
// Strategy: enumerate phase 1 solutions shortest first; each gets a phase 2 search
// with a tight limit, so a deep phase 2 pairing cannot eat the whole budget.
export function solveCube(cube, T, budget, opts) {
  const o = opts || {};
  const p1cap = o.p1cap || 400;
  const p2capFirst = o.p2capFirst || 200000;
  const p2capImprove = o.p2capImprove || 60000;
  const stopAt = o.stopAt || 19;
  const tw0 = twistOf(cube.co), fl0 = flipOf(cube.eo), sl0 = sliceOf(sliceMaskOf(cube.ep));
  const state = { nodes: 0, budget, stop: false, p1count: 0, p1cap, p2cap: p2capFirst, p2start: 0, p2abort: false };
  // beatLen: only solutions shorter than this count (used by later axes).
  let best = null, bestLen = o.beatLen || Infinity;
  const h1 = Math.max(T.sliceTwistPrun[sl0 * 2187 + tw0], T.sliceFlipPrun[sl0 * 2048 + fl0]);
  // First-solution phase 2 caps: with a beatLen the cap is tight from the start,
  // otherwise start at 13 and retry at 18 so a deep first pairing cannot eat
  // the budget before any solution exists.
  const d2firstValues = o.beatLen ? [Infinity] : [13, 18];
  for (const d2first of d2firstValues) {
    if (best !== null || state.stop) break;
    for (let d1 = h1; d1 <= 12 && !state.stop; d1++) {
      if (d1 >= bestLen) break;
      state.p1count = 0;
      enumeratePhase1(T, tw0, fl0, sl0, d1, state, (m1) => {
        if (state.stop) return;
        const c = cloneCube(cube);
        applyMoves(c, m1);
        const cp = cornerPermOf(c.cp), ep = edgePermOf(c.ep), sp = slicePermOf(c.ep);
        const h2 = h2of(T, cp, ep, sp);
        const maxD2 = Math.min(best === null ? (o.beatLen ? o.beatLen - d1 - 1 : d2first) : bestLen - d1 - 1, 18);
        if (d1 + h2 >= bestLen || maxD2 < h2) return;
        state.p2cap = best === null ? p2capFirst : p2capImprove;
        const m2 = searchPhase2(T, cp, ep, sp, maxD2, state);
        if (m2 && d1 + m2.length < bestLen) { best = m1.concat(m2); bestLen = best.length; }
      });
      if (best !== null && bestLen <= stopAt) break;
    }
  }
  return best;
}

// Whole-cube rotations. A rotation moves each sticker to a new facelet position
// and renames its colour so the new centres keep the standard letters. Both parts
// matter: renaming colours alone mirrors the cube instead of rotating it.
// Facelet positions in 3D (x right, y up, z front), from the kit's net layout.
const FACE_POS = [
  (r, c) => [c - 1, 1, r - 1],
  (r, c) => [1, 1 - r, 1 - c],
  (r, c) => [c - 1, 1 - r, 1],
  (r, c) => [c - 1, -1, 1 - r],
  (r, c) => [-1, 1 - r, c - 1],
  (r, c) => [1 - c, 1 - r, -1],
];
const FACE_NORMAL = [[0, 1, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0], [-1, 0, 0], [0, 0, -1]];
function rowColOf(face, x, y, z) {
  switch (face) {
    case 0: return [z + 1, x + 1];
    case 1: return [1 - y, 1 - z];
    case 2: return [1 - y, x + 1];
    case 3: return [1 - z, x + 1];
    case 4: return [1 - y, z + 1];
    default: return [1 - y, 1 - x];
  }
}
function rotationPerm(rotate) {
  const perm = new Int16Array(54);
  for (let f = 0; f < 6; f++) for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    const p = rotate(FACE_POS[f](r, c));
    const n = rotate(FACE_NORMAL[f]);
    let f2 = -1;
    for (let g = 0; g < 6; g++) {
      if (FACE_NORMAL[g][0] === n[0] && FACE_NORMAL[g][1] === n[1] && FACE_NORMAL[g][2] === n[2]) f2 = g;
    }
    const rc = rowColOf(f2, p[0], p[1], p[2]);
    perm[f * 9 + r * 3 + c] = f2 * 9 + rc[0] * 3 + rc[1];
  }
  return perm;
}
// Axis 0 keeps U up, axis 1 puts F up, axis 2 puts R up. map renames old face
// letters to new ones; inv maps a move face in the rotated frame back to the
// original face it came from.
export const AXES = [
  { perm: rotationPerm((v) => v), map: [0, 1, 2, 3, 4, 5], inv: [0, 1, 2, 3, 4, 5] },
  { perm: rotationPerm(([x, y, z]) => [x, z, -y]), map: [5, 1, 0, 2, 4, 3], inv: [2, 1, 3, 5, 4, 0] },
  { perm: rotationPerm(([x, y, z]) => [-y, x, z]), map: [4, 0, 2, 1, 3, 5], inv: [1, 3, 2, 4, 0, 5] },
];
export function relabelFacelets(s, axis) {
  const out = new Array(54);
  for (let i = 0; i < 54; i++) out[axis.perm[i]] = FACES[axis.map[FACES.indexOf(s[i])]];
  return out.join('');
}
export function mapMovesBack(moves, inv) {
  return moves.map((m) => inv[(m / 3) | 0] * 3 + (m % 3));
}

// Solve from each axis and keep the shortest solution. Later axes only need to
// beat the best so far, so their searches run with a beatLen cap. An axis is
// skipped once the best is 19 or shorter, and gets a smaller budget at 20,
// because the extra axes rarely improve a short solution and the budget is
// better spent where the cube is still long.
export function solveCubeMulti(cube, T, budgetPerAxis, opts) {
  const facelets = toFacelets(cube);
  let best = null;
  for (let a = 0; a < AXES.length; a++) {
    let budget = budgetPerAxis;
    if (a > 0 && best !== null) {
      if (best.length <= 19) break;
      if (best.length === 20) budget = 3000000;
    }
    const rel = relabelFacelets(facelets, AXES[a]);
    const rc = fromFacelets(rel);
    if (rc === null) continue;
    const o = Object.assign({}, opts, best === null ? {} : { beatLen: best.length });
    const moves = solveCube(rc, T, budget, o);
    if (moves === null) continue;
    const back = mapMovesBack(moves, AXES[a].inv);
    if (best === null || back.length < best.length) best = back;
  }
  return best;
}

// Driver: one run answers every instance in the input directory.
function main() {
  const inputDir = process.env.MAKEFUN_INPUT_DIR ?? '/input';
  const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  const T = buildTables();
  const opts = { p1cap: 1500, p2capFirst: 300000, p2capImprove: 200000, stopAt: 18 };
  const budgetPerAxis = 10000000;
  for (const id of readdirSync(inputDir).sort()) {
    let solution = '';
    try {
      const s = readFileSync(join(inputDir, id, 'cube.txt'), 'utf8').trim();
      const cube = fromFacelets(s);
      if (cube !== null) {
        const moves = solveCubeMulti(cube, T, budgetPerAxis, opts);
        if (moves !== null) solution = moves.map(moveName).join(' ');
      }
    } catch {
      solution = '';
    }
    mkdirSync(join(outputDir, id), { recursive: true });
    writeFileSync(join(outputDir, id, 'solution.txt'), solution + '\n');
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
