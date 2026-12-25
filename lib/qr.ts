// Pure TypeScript ISO/IEC 18004 QR Code encoder (Byte mode, ECC level M, Versions 1–10).
// Runs entirely in the browser/server with zero external dependencies or network requests.

type VersionSpec = {
  version: number;
  size: number;
  dataBytes: number;
  eccPerBlock: number;
  blocks: readonly number[]; // data codeword count per block
  align: readonly number[];
};

const VERSIONS: readonly VersionSpec[] = [
  { version: 1, size: 21, dataBytes: 16, eccPerBlock: 10, blocks: [16], align: [] },
  { version: 2, size: 25, dataBytes: 28, eccPerBlock: 16, blocks: [28], align: [6, 18] },
  { version: 3, size: 29, dataBytes: 44, eccPerBlock: 26, blocks: [44], align: [6, 22] },
  { version: 4, size: 33, dataBytes: 64, eccPerBlock: 18, blocks: [32, 32], align: [6, 26] },
  { version: 5, size: 37, dataBytes: 86, eccPerBlock: 24, blocks: [43, 43], align: [6, 30] },
  { version: 6, size: 41, dataBytes: 108, eccPerBlock: 16, blocks: [27, 27, 27, 27], align: [6, 34] },
  { version: 7, size: 45, dataBytes: 124, eccPerBlock: 18, blocks: [31, 31, 31, 31], align: [6, 22, 38] },
  { version: 8, size: 49, dataBytes: 154, eccPerBlock: 22, blocks: [38, 38, 39, 39], align: [6, 24, 42] },
  { version: 9, size: 53, dataBytes: 182, eccPerBlock: 22, blocks: [36, 36, 36, 37, 37], align: [6, 26, 46] },
  { version: 10, size: 57, dataBytes: 216, eccPerBlock: 26, blocks: [43, 43, 43, 43, 44], align: [6, 28, 50] },
];

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_EXP[i + 255] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
})();

function gfMul(a: number, b: number) {
  return a === 0 || b === 0 ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGenerator(degree: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsRemainder(data: Uint8Array, eccLen: number): Uint8Array {
  const gen = rsGenerator(eccLen);
  const rem = new Uint8Array(eccLen);
  for (const byte of data) {
    const factor = byte ^ rem[0];
    rem.copyWithin(0, 1);
    rem[eccLen - 1] = 0;
    for (let j = 0; j < eccLen; j++) {
      rem[j] ^= gfMul(gen[j + 1], factor);
    }
  }
  return rem;
}

function formatBits(mask: number): number {
  // ECC Level M = 0b00
  const data = mask;
  let rem = data << 10;
  for (let i = 4; i >= 0; i--) {
    if ((rem >> (i + 10)) & 1) rem ^= 0x537 << i;
  }
  return ((data << 10) | rem) ^ 0x5412;
}

function versionBits(version: number): number {
  let rem = version << 12;
  for (let i = 5; i >= 0; i--) {
    if ((rem >> (i + 12)) & 1) rem ^= 0x1f25 << i;
  }
  return (version << 12) | rem;
}

function buildCodewords(bytes: Uint8Array, spec: VersionSpec): number[] {
  const countBits = spec.version <= 9 ? 8 : 16;
  const bits: number[] = [];
  const push = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };
  push(0b0100, 4); // Byte mode
  push(bytes.length, countBits);
  for (const b of bytes) push(b, 8);

  const totalDataBits = spec.dataBytes * 8;
  const terminator = Math.min(4, totalDataBits - bits.length);
  for (let i = 0; i < terminator; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const data: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i + j];
    data.push(byte);
  }
  const pad = [0xec, 0x11];
  for (let i = 0; data.length < spec.dataBytes; i++) data.push(pad[i & 1]);

  const dataBlocks: Uint8Array[] = [];
  const eccBlocks: Uint8Array[] = [];
  let offset = 0;
  for (const len of spec.blocks) {
    const slice = Uint8Array.from(data.slice(offset, offset + len));
    offset += len;
    dataBlocks.push(slice);
    eccBlocks.push(rsRemainder(slice, spec.eccPerBlock));
  }

  const out: number[] = [];
  const maxData = Math.max(...spec.blocks);
  for (let i = 0; i < maxData; i++) {
    for (const blk of dataBlocks) if (i < blk.length) out.push(blk[i]);
  }
  for (let i = 0; i < spec.eccPerBlock; i++) {
    for (const blk of eccBlocks) out.push(blk[i]);
  }
  return out;
}

function penalty(modules: boolean[], size: number): number {
  let score = 0;
  const at = (r: number, c: number) => modules[r * size + c];

  // N1: 5+ consecutive same-color modules in row/col
  for (let i = 0; i < size; i++) {
    let runR = 1;
    let runC = 1;
    for (let j = 1; j < size; j++) {
      if (at(i, j) === at(i, j - 1)) runR++;
      else {
        if (runR >= 5) score += 3 + (runR - 5);
        runR = 1;
      }
      if (at(j, i) === at(j - 1, i)) runC++;
      else {
        if (runC >= 5) score += 3 + (runC - 5);
        runC = 1;
      }
    }
    if (runR >= 5) score += 3 + (runR - 5);
    if (runC >= 5) score += 3 + (runC - 5);
  }

  // N2: 2x2 same-color blocks
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const v = at(r, c);
      if (v === at(r, c + 1) && v === at(r + 1, c) && v === at(r + 1, c + 1)) score += 3;
    }
  }

  // N3: finder-like pattern 10111010000 or 00001011101
  const matchP = (vals: boolean[]) => {
    for (let i = 0; i <= vals.length - 11; i++) {
      const a =
        vals[i] && !vals[i + 1] && vals[i + 2] && vals[i + 3] && vals[i + 4] &&
        !vals[i + 5] && vals[i + 6] && !vals[i + 7] && !vals[i + 8] && !vals[i + 9] && !vals[i + 10];
      const b =
        !vals[i] && !vals[i + 1] && !vals[i + 2] && !vals[i + 3] && vals[i + 4] &&
        !vals[i + 5] && vals[i + 6] && vals[i + 7] && vals[i + 8] && !vals[i + 9] && vals[i + 10];
      if (a || b) score += 40;
    }
  };
  const line = new Array<boolean>(size);
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) line[c] = at(r, c);
    matchP(line);
  }
  for (let c = 0; c < size; c++) {
    for (let r = 0; r < size; r++) line[r] = at(r, c);
    matchP(line);
  }

  // N4: dark module balance around 50%
  let dark = 0;
  for (const m of modules) if (m) dark++;
  const pct = (dark * 100) / (size * size);
  const k = Math.floor(Math.abs(pct - 50) / 5);
  score += k * 10;
  return score;
}

function maskBit(mask: number, r: number, c: number): boolean {
  switch (mask) {
    case 0: return (r + c) % 2 === 0;
    case 1: return r % 2 === 0;
    case 2: return c % 3 === 0;
    case 3: return (r + c) % 3 === 0;
    case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    default: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
  }
}

export function encodeQr(text: string): { size: number; modules: boolean[] } {
  const bytes = new TextEncoder().encode(text);
  const spec = VERSIONS.find(v => bytes.length <= v.dataBytes - (v.version <= 9 ? 2 : 3));
  if (!spec) throw new RangeError("QR payload too long");

  const { size, version, align } = spec;
  const base = new Array<boolean>(size * size).fill(false);
  const reserved = new Array<boolean>(size * size).fill(false);
  const set = (r: number, c: number, dark: boolean) => {
    base[r * size + c] = dark;
    reserved[r * size + c] = true;
  };

  // Finder patterns + separators
  const placeFinder = (row: number, col: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = row + dr;
        const c = col + dc;
        if (r < 0 || r >= size || c < 0 || c >= size) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const border = inOuter && (dr === 0 || dr === 6 || dc === 0 || dc === 6);
        const core = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        set(r, c, border || core);
      }
    }
  };
  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }

  // Alignment patterns
  for (const r0 of align) {
    for (const c0 of align) {
      if (reserved[r0 * size + c0]) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
          set(r0 + dr, c0 + dc, dark);
        }
      }
    }
  }

  // Dark module
  set(size - 8, 8, true);

  // Reserve format info areas
  for (let i = 0; i < 9; i++) {
    if (i !== 6) {
      reserved[8 * size + i] = true;
      reserved[i * size + 8] = true;
    }
  }
  for (let i = 0; i < 8; i++) {
    reserved[8 * size + (size - 1 - i)] = true;
    if (i < 7) reserved[(size - 1 - i) * size + 8] = true;
  }

  // Version info (v7+)
  if (version >= 7) {
    const bits = versionBits(version);
    for (let i = 0; i < 18; i++) {
      const dark = ((bits >> i) & 1) === 1;
      const a = Math.floor(i / 3);
      const b = i % 3;
      set(size - 11 + b, a, dark);
      set(a, size - 11 + b, dark);
    }
  }

  // Place data + ECC bits in standard upward/downward zigzag columns
  const codewords = buildCodewords(bytes, spec);
  let bitIdx = 0;
  const totalBits = codewords.length * 8;
  let upward = true;
  for (let col = size - 1; col >= 1; col -= 2) {
    if (col === 6) col--;
    for (let step = 0; step < size; step++) {
      const r = upward ? size - 1 - step : step;
      for (let dx = 0; dx < 2; dx++) {
        const c = col - dx;
        if (reserved[r * size + c]) continue;
        if (bitIdx < totalBits) {
          const cw = codewords[bitIdx >> 3];
          base[r * size + c] = ((cw >> (7 - (bitIdx & 7))) & 1) === 1;
          bitIdx++;
        }
      }
    }
    upward = !upward;
  }

  // Evaluate all 8 masks and keep lowest penalty
  let bestModules = base;
  let bestScore = Infinity;
  for (let mask = 0; mask < 8; mask++) {
    const trial = base.slice();
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (!reserved[r * size + c] && maskBit(mask, r, c)) {
          trial[r * size + c] = !trial[r * size + c];
        }
      }
    }
    const fmt = formatBits(mask);
    for (let i = 0; i < 15; i++) {
      const dark = ((fmt >> i) & 1) === 1;
      // Vertical top-left / bottom-left
      if (i < 6) trial[i * size + 8] = dark;
      else if (i < 8) trial[(i + 1) * size + 8] = dark;
      else trial[(size - 15 + i) * size + 8] = dark;
      // Horizontal top-right / top-left
      if (i < 8) trial[8 * size + (size - 1 - i)] = dark;
      else if (i < 9) trial[8 * size + (15 - i)] = dark;
      else trial[8 * size + (14 - i)] = dark;
    }
    const s = penalty(trial, size);
    if (s < bestScore) {
      bestScore = s;
      bestModules = trial;
    }
  }

  return { size, modules: bestModules };
}
