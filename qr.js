/**
 * Pure JavaScript ISO/IEC 18004 QR Code Model 2 Encoder
 * Supports Versions 1-40, Error Correction Levels L/M/Q/H,
 * Numeric, Alphanumeric, and UTF-8 Byte modes, plus SVG & Canvas rendering.
 */

(function (root) {
  'use strict';

  const EC_LEVELS = {
  L: { name: 'L', formatBits: 0b01, label: 'Low (7%)' },
  M: { name: 'M', formatBits: 0b00, label: 'Medium (15%)' },
  Q: { name: 'Q', formatBits: 0b11, label: 'Quartile (25%)' },
  H: { name: 'H', formatBits: 0b10, label: 'High (30%)' },
};

const ALPHANUMERIC_CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';

// Alignment pattern center coordinates per version (1-40)
const ALIGNMENT_POSITIONS = [
  [], // 1
  [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], // 2-6
  [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50], [6, 30, 54], [6, 32, 58], [6, 34, 62], // 7-13
  [6, 26, 46, 66], [6, 26, 48, 70], [6, 26, 50, 74], [6, 30, 54, 78], [6, 30, 56, 82], [6, 30, 58, 86], [6, 34, 62, 90], // 14-20
  [6, 28, 50, 72, 94], [6, 26, 50, 74, 98], [6, 30, 54, 78, 102], [6, 28, 54, 80, 106], [6, 32, 58, 84, 110], [6, 30, 58, 86, 114], [6, 34, 62, 90, 118], // 21-27
  [6, 26, 50, 74, 98, 122], [6, 30, 54, 78, 102, 126], [6, 26, 52, 78, 104, 130], [6, 30, 56, 82, 108, 134], [6, 34, 60, 86, 112, 138], [6, 30, 58, 86, 114, 142], [6, 34, 62, 90, 118, 146], // 28-34
  [6, 30, 54, 78, 102, 126, 150], [6, 24, 50, 76, 102, 128, 154], [6, 28, 54, 80, 106, 132, 158], [6, 32, 58, 84, 110, 136, 162], [6, 26, 54, 82, 110, 138, 166], [6, 30, 58, 86, 114, 142, 170], // 35-40
];

// [ecCodewordsPerBlock, group1Blocks, group1DataCodewords, group2Blocks, group2DataCodewords]
// Indexed by [version - 1][L=0, M=1, Q=2, H=3]
const RS_BLOCK_TABLE = [
  // v1
  [[7, 1, 19, 0, 0], [10, 1, 16, 0, 0], [13, 1, 13, 0, 0], [17, 1, 9, 0, 0]],
  // v2
  [[10, 1, 34, 0, 0], [16, 1, 28, 0, 0], [22, 1, 22, 0, 0], [28, 1, 16, 0, 0]],
  // v3
  [[15, 1, 55, 0, 0], [26, 1, 44, 0, 0], [18, 2, 17, 0, 0], [22, 2, 13, 0, 0]],
  // v4
  [[20, 1, 80, 0, 0], [18, 2, 32, 0, 0], [26, 2, 24, 0, 0], [16, 4, 9, 0, 0]],
  // v5
  [[26, 1, 108, 0, 0], [24, 2, 43, 0, 0], [18, 2, 15, 2, 16], [22, 2, 11, 2, 12]],
  // v6
  [[18, 2, 68, 0, 0], [16, 4, 27, 0, 0], [24, 4, 19, 0, 0], [28, 4, 15, 0, 0]],
  // v7
  [[20, 2, 78, 0, 0], [18, 4, 31, 0, 0], [18, 2, 14, 4, 15], [26, 4, 13, 1, 14]],
  // v8
  [[24, 2, 97, 0, 0], [22, 2, 38, 2, 39], [22, 4, 18, 2, 19], [26, 4, 14, 2, 15]],
  // v9
  [[30, 2, 116, 0, 0], [22, 3, 36, 2, 37], [20, 4, 16, 4, 17], [24, 4, 12, 4, 13]],
  // v10
  [[18, 2, 68, 2, 69], [26, 4, 43, 1, 44], [24, 6, 19, 2, 20], [28, 6, 15, 2, 16]],
  // v11
  [[20, 4, 81, 0, 0], [30, 1, 50, 4, 51], [28, 4, 22, 4, 23], [24, 3, 12, 8, 13]],
  // v12
  [[24, 2, 92, 2, 93], [22, 6, 36, 2, 37], [26, 4, 20, 6, 21], [28, 7, 14, 4, 15]],
  // v13
  [[26, 4, 107, 0, 0], [22, 8, 37, 1, 38], [24, 8, 20, 4, 21], [22, 12, 11, 4, 12]],
  // v14
  [[30, 3, 115, 1, 116], [24, 4, 40, 5, 41], [20, 11, 16, 5, 17], [24, 11, 12, 5, 13]],
  // v15
  [[22, 5, 87, 1, 88], [24, 5, 41, 5, 42], [30, 5, 24, 7, 25], [24, 11, 12, 7, 13]],
  // v16
  [[24, 5, 98, 1, 99], [28, 7, 45, 3, 46], [24, 15, 19, 2, 20], [30, 3, 15, 13, 16]],
  // v17
  [[28, 1, 107, 5, 108], [28, 10, 46, 1, 47], [28, 1, 22, 15, 23], [28, 2, 14, 17, 15]],
  // v18
  [[30, 5, 120, 1, 121], [26, 9, 43, 4, 44], [28, 17, 22, 1, 23], [28, 2, 14, 19, 15]],
  // v19
  [[28, 3, 113, 4, 114], [26, 3, 44, 11, 45], [26, 17, 21, 4, 22], [26, 9, 13, 16, 14]],
  // v20
  [[28, 3, 107, 5, 108], [26, 3, 41, 13, 42], [30, 15, 24, 5, 25], [28, 15, 15, 10, 16]],
  // v21
  [[28, 4, 116, 4, 117], [26, 17, 42, 0, 0], [28, 17, 22, 6, 23], [30, 19, 16, 6, 17]],
  // v22
  [[28, 2, 111, 7, 112], [28, 17, 46, 0, 0], [30, 7, 24, 16, 25], [24, 34, 13, 0, 0]],
  // v23
  [[30, 4, 121, 5, 122], [28, 4, 47, 14, 48], [30, 11, 24, 14, 25], [30, 16, 15, 14, 16]],
  // v24
  [[30, 6, 117, 4, 118], [28, 6, 45, 14, 46], [30, 11, 24, 16, 25], [30, 30, 16, 2, 17]],
  // v25
  [[26, 8, 106, 4, 107], [28, 8, 47, 13, 48], [30, 7, 24, 22, 25], [30, 22, 15, 13, 16]],
  // v26
  [[28, 10, 114, 2, 115], [28, 19, 46, 4, 47], [28, 28, 22, 6, 23], [30, 33, 16, 4, 17]],
  // v27
  [[30, 8, 122, 4, 123], [28, 22, 45, 3, 46], [30, 8, 23, 26, 24], [30, 12, 15, 28, 16]],
  // v28
  [[30, 3, 117, 10, 118], [28, 3, 45, 23, 46], [30, 4, 24, 31, 25], [30, 11, 15, 31, 16]],
  // v29
  [[30, 7, 116, 7, 117], [28, 21, 45, 7, 46], [30, 1, 23, 37, 24], [30, 19, 15, 26, 16]],
  // v30
  [[30, 5, 115, 10, 116], [28, 19, 47, 10, 48], [30, 15, 24, 25, 25], [30, 23, 15, 25, 16]],
  // v31
  [[30, 13, 115, 3, 116], [28, 2, 46, 29, 47], [30, 42, 24, 1, 25], [30, 23, 15, 28, 16]],
  // v32
  [[30, 17, 115, 0, 0], [28, 10, 46, 23, 47], [30, 10, 24, 35, 25], [30, 19, 15, 35, 16]],
  // v33
  [[30, 17, 115, 1, 116], [28, 14, 46, 21, 47], [30, 29, 24, 19, 25], [30, 11, 15, 46, 16]],
  // v34
  [[30, 13, 115, 6, 116], [28, 14, 46, 23, 47], [30, 44, 24, 7, 25], [30, 59, 16, 1, 17]],
  // v35
  [[30, 12, 121, 7, 122], [28, 12, 47, 26, 48], [30, 39, 24, 14, 25], [30, 22, 15, 41, 16]],
  // v36
  [[30, 6, 121, 14, 122], [28, 6, 47, 34, 48], [30, 46, 24, 10, 25], [30, 2, 15, 64, 16]],
  // v37
  [[30, 17, 122, 4, 123], [28, 29, 46, 14, 47], [30, 49, 24, 10, 25], [30, 24, 15, 46, 16]],
  // v38
  [[30, 4, 122, 18, 123], [28, 13, 46, 32, 47], [30, 48, 24, 14, 25], [30, 42, 15, 32, 16]],
  // v39
  [[30, 20, 117, 4, 118], [28, 40, 47, 7, 48], [30, 43, 24, 22, 25], [30, 10, 15, 67, 16]],
  // v40
  [[30, 19, 118, 6, 119], [28, 18, 47, 31, 48], [30, 34, 24, 34, 25], [30, 20, 15, 61, 16]],
];

const EC_INDEX = { L: 0, M: 1, Q: 2, H: 3 };

// GF(256) lookup tables for primitive polynomial 0x11d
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
  GF_EXP[510] = GF_EXP[0];
  GF_EXP[511] = GF_EXP[1];
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

const rsGenCache = new Map();
function getRSGeneratorPoly(degree) {
  if (rsGenCache.has(degree)) return rsGenCache.get(degree);
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array(poly.length + 1).fill(0);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  rsGenCache.set(degree, poly);
  return poly;
}

function computeRSRemainder(data, ecCount) {
  const gen = getRSGeneratorPoly(ecCount);
  const res = new Uint8Array(data.length + ecCount);
  res.set(data, 0);
  for (let i = 0; i < data.length; i++) {
    const coef = res[i];
    if (coef !== 0) {
      for (let j = 1; j < gen.length; j++) {
        res[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return res.slice(data.length);
}

class BitBuffer {
  constructor() {
    this.bits = [];
  }
  put(value, length) {
    for (let i = length - 1; i >= 0; i--) {
      this.bits.push((value >>> i) & 1);
    }
  }
  get length() {
    return this.bits.length;
  }
  toBytes() {
    const bytes = new Uint8Array(Math.ceil(this.bits.length / 8));
    for (let i = 0; i < this.bits.length; i++) {
      if (this.bits[i]) {
        bytes[i >>> 3] |= 1 << (7 - (i & 7));
      }
    }
    return bytes;
  }
}

function detectMode(text) {
  if (/^[0-9]+$/.test(text)) return 'NUMERIC';
  let isAlpha = true;
  for (let i = 0; i < text.length; i++) {
    if (ALPHANUMERIC_CHARS.indexOf(text[i]) === -1) {
      isAlpha = false;
      break;
    }
  }
  return isAlpha ? 'ALPHANUMERIC' : 'BYTE';
}

function getCharCountBits(mode, version) {
  if (version <= 9) {
    return mode === 'NUMERIC' ? 10 : mode === 'ALPHANUMERIC' ? 9 : 8;
  }
  if (version <= 26) {
    return mode === 'NUMERIC' ? 12 : mode === 'ALPHANUMERIC' ? 11 : 16;
  }
  return mode === 'NUMERIC' ? 14 : mode === 'ALPHANUMERIC' ? 13 : 16;
}

function getPayloadBitLength(mode, charLen, version) {
  const ccBits = getCharCountBits(mode, version);
  let dataBits = 0;
  if (mode === 'NUMERIC') {
    dataBits = Math.floor(charLen / 3) * 10 + (charLen % 3 === 2 ? 7 : charLen % 3 === 1 ? 4 : 0);
  } else if (mode === 'ALPHANUMERIC') {
    dataBits = Math.floor(charLen / 2) * 11 + (charLen % 2 === 1 ? 6 : 0);
  } else {
    dataBits = charLen * 8;
  }
  return 4 + ccBits + dataBits;
}

function encodePayloadBits(mode, text, utf8Bytes, version, totalDataCodewords) {
  const buf = new BitBuffer();
  const charCount = mode === 'BYTE' ? utf8Bytes.length : text.length;
  const ccBits = getCharCountBits(mode, version);

  if (mode === 'NUMERIC') {
    buf.put(0b0001, 4);
    buf.put(charCount, ccBits);
    for (let i = 0; i < text.length; i += 3) {
      const chunk = text.slice(i, i + 3);
      const val = parseInt(chunk, 10);
      const bits = chunk.length === 3 ? 10 : chunk.length === 2 ? 7 : 4;
      buf.put(val, bits);
    }
  } else if (mode === 'ALPHANUMERIC') {
    buf.put(0b0010, 4);
    buf.put(charCount, ccBits);
    for (let i = 0; i < text.length; i += 2) {
      if (i + 1 < text.length) {
        const a = ALPHANUMERIC_CHARS.indexOf(text[i]);
        const b = ALPHANUMERIC_CHARS.indexOf(text[i + 1]);
        buf.put(a * 45 + b, 11);
      } else {
        buf.put(ALPHANUMERIC_CHARS.indexOf(text[i]), 6);
      }
    }
  } else {
    buf.put(0b0100, 4);
    buf.put(charCount, ccBits);
    for (let i = 0; i < utf8Bytes.length; i++) {
      buf.put(utf8Bytes[i], 8);
    }
  }

  const capacityBits = totalDataCodewords * 8;
  const terminatorLen = Math.min(4, capacityBits - buf.length);
  if (terminatorLen > 0) buf.put(0, terminatorLen);

  while (buf.length % 8 !== 0) {
    buf.put(0, 1);
  }

  const bytes = Array.from(buf.toBytes());
  let padToggle = 0;
  while (bytes.length < totalDataCodewords) {
    bytes.push(padToggle === 0 ? 0xec : 0x11);
    padToggle ^= 1;
  }
  return new Uint8Array(bytes);
}

function interleaveBlocks(dataBytes, rsSpec) {
  const [ecPerBlock, g1Count, g1DataLen, g2Count, g2DataLen] = rsSpec;
  const blocks = [];
  let offset = 0;

  for (let i = 0; i < g1Count; i++) {
    const data = dataBytes.slice(offset, offset + g1DataLen);
    offset += g1DataLen;
    blocks.push({ data, ec: computeRSRemainder(data, ecPerBlock) });
  }
  for (let i = 0; i < g2Count; i++) {
    const data = dataBytes.slice(offset, offset + g2DataLen);
    offset += g2DataLen;
    blocks.push({ data, ec: computeRSRemainder(data, ecPerBlock) });
  }

  const maxDataLen = Math.max(g1DataLen, g2DataLen);
  const result = [];

  for (let col = 0; col < maxDataLen; col++) {
    for (let b = 0; b < blocks.length; b++) {
      if (col < blocks[b].data.length) {
        result.push(blocks[b].data[col]);
      }
    }
  }
  for (let col = 0; col < ecPerBlock; col++) {
    for (let b = 0; b < blocks.length; b++) {
      result.push(blocks[b].ec[col]);
    }
  }

  const bits = [];
  for (let i = 0; i < result.length; i++) {
    const byte = result[i];
    for (let b = 7; b >= 0; b--) {
      bits.push((byte >>> b) & 1);
    }
  }
  return bits;
}

function getFormatInfoBits(ecLevel, maskPattern) {
  const data = (EC_LEVELS[ecLevel].formatBits << 3) | maskPattern;
  let rem = data << 10;
  const poly = 0b10100110111;
  for (let i = 14; i >= 10; i--) {
    if ((rem >>> i) & 1) {
      rem ^= poly << (i - 10);
    }
  }
  return ((data << 10) | rem) ^ 0b101010000010010;
}

function getVersionInfoBits(version) {
  let rem = version << 12;
  const poly = 0b1111100100101;
  for (let i = 17; i >= 12; i--) {
    if ((rem >>> i) & 1) {
      rem ^= poly << (i - 12);
    }
  }
  return (version << 12) | rem;
}

function createFunctionMatrix(version) {
  const size = 17 + version * 4;
  // modules: 0 or 1; isFunc: true if reserved/function module
  const modules = Array.from({ length: size }, () => new Uint8Array(size));
  const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

  const setFunc = (r, c, dark) => {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      modules[r][c] = dark ? 1 : 0;
      isFunc[r][c] = 1;
    }
  };

  const drawFinder = (top, left) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = top + dr;
        const c = left + dc;
        if (r < 0 || r >= size || c < 0 || c >= size) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const inBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const inCenter = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setFunc(r, c, inOuter && (inBorder || inCenter));
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    const dark = i % 2 === 0;
    setFunc(6, i, dark);
    setFunc(i, 6, dark);
  }

  // Alignment patterns
  const alignCoords = ALIGNMENT_POSITIONS[version - 1];
  for (let i = 0; i < alignCoords.length; i++) {
    for (let j = 0; j < alignCoords.length; j++) {
      const rCenter = alignCoords[i];
      const cCenter = alignCoords[j];
      // Skip if overlapping any of the three finder regions (8x8 corners)
      if (
        (rCenter <= 8 && cCenter <= 8) ||
        (rCenter <= 8 && cCenter >= size - 9) ||
        (rCenter >= size - 9 && cCenter <= 8)
      ) {
        continue;
      }
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
          setFunc(rCenter + dr, cCenter + dc, dark);
        }
      }
    }
  }

  // Dark module
  setFunc(4 * version + 9, 8, true);

  // Reserve format info slots
  for (let i = 0; i < 9; i++) {
    if (i !== 6) {
      setFunc(8, i, false);
      setFunc(i, 8, false);
    }
  }
  for (let i = 0; i < 8; i++) {
    setFunc(8, size - 1 - i, false);
    if (i < 7) {
      setFunc(size - 1 - i, 8, false);
    }
  }

  // Version info for versions >= 7
  if (version >= 7) {
    const vBits = getVersionInfoBits(version);
    for (let i = 0; i < 18; i++) {
      const bit = Boolean((vBits >>> i) & 1);
      const a = Math.floor(i / 3);
      const b = size - 11 + (i % 3);
      setFunc(a, b, bit);
      setFunc(b, a, bit);
    }
  }

  return { size, modules, isFunc };
}

function applyFormatInfo(modules, size, ecLevel, maskPattern) {
  const bits = getFormatInfoBits(ecLevel, maskPattern);
  // Top-left horizontal & vertical
  for (let i = 0; i < 15; i++) {
    const bit = (bits >>> i) & 1;
    // Vertical along col 8 (bottom-left to top-left) and col 8 top-left
    if (i < 6) {
      modules[i][8] = bit;
    } else if (i < 8) {
      modules[i + 1][8] = bit;
    } else {
      modules[size - 15 + i][8] = bit;
    }

    // Horizontal along row 8
    if (i < 8) {
      modules[8][size - 1 - i] = bit;
    } else if (i < 9) {
      modules[8][15 - i] = bit;
    } else {
      modules[8][14 - i] = bit;
    }
  }
}

const MASK_FNS = [
  (r, c) => (r + c) % 2 === 0,
  (r, _c) => r % 2 === 0,
  (_r, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
  (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
  (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
];

function placeDataBits(modules, isFunc, size, dataBits, maskPattern) {
  const maskFn = MASK_FNS[maskPattern];
  let bitIdx = 0;
  let upward = true;

  for (let rightCol = size - 1; rightCol >= 1; rightCol -= 2) {
    if (rightCol === 6) rightCol = 5;
    for (let step = 0; step < size; step++) {
      const r = upward ? size - 1 - step : step;
      for (let dc = 0; dc < 2; dc++) {
        const c = rightCol - dc;
        if (!isFunc[r][c]) {
          let bit = bitIdx < dataBits.length ? dataBits[bitIdx] : 0;
          bitIdx++;
          if (maskFn(r, c)) bit ^= 1;
          modules[r][c] = bit;
        }
      }
    }
    upward = !upward;
  }
}

function evaluatePenalty(modules, size) {
  let penalty = 0;

  // Rule 1: 5+ consecutive same-color modules in rows/cols
  for (let r = 0; r < size; r++) {
    let runColor = modules[r][0];
    let runLen = 1;
    for (let c = 1; c < size; c++) {
      if (modules[r][c] === runColor) {
        runLen++;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runColor = modules[r][c];
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }
  for (let c = 0; c < size; c++) {
    let runColor = modules[0][c];
    let runLen = 1;
    for (let r = 1; r < size; r++) {
      if (modules[r][c] === runColor) {
        runLen++;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runColor = modules[r][c];
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }

  // Rule 2: 2x2 blocks of same color
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const v = modules[r][c];
      if (v === modules[r][c + 1] && v === modules[r + 1][c] && v === modules[r + 1][c + 1]) {
        penalty += 3;
      }
    }
  }

  // Rule 3: 1:1:3:1:1 finder-like patterns (1011101 with 0000 before or after)
  const checkPattern = (line) => {
    let count = 0;
    for (let i = 0; i <= line.length - 11; i++) {
      // 00001011101 or 10111010000
      if (
        line[i] === 0 && line[i + 1] === 0 && line[i + 2] === 0 && line[i + 3] === 0 &&
        line[i + 4] === 1 && line[i + 5] === 0 && line[i + 6] === 1 && line[i + 7] === 1 &&
        line[i + 8] === 1 && line[i + 9] === 0 && line[i + 10] === 1
      ) {
        count += 40;
      }
      if (
        line[i] === 1 && line[i + 1] === 0 && line[i + 2] === 1 && line[i + 3] === 1 &&
        line[i + 4] === 1 && line[i + 5] === 0 && line[i + 6] === 1 && line[i + 7] === 0 &&
        line[i + 8] === 0 && line[i + 9] === 0 && line[i + 10] === 0
      ) {
        count += 40;
      }
    }
    return count;
  };

  const colBuf = new Uint8Array(size);
  for (let i = 0; i < size; i++) {
    penalty += checkPattern(modules[i]);
    for (let r = 0; r < size; r++) colBuf[r] = modules[r][i];
    penalty += checkPattern(colBuf);
  }

  // Rule 4: Dark/light ratio balance
  let darkCount = 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (modules[r][c]) darkCount++;
    }
  }
  const total = size * size;
  const percent = (darkCount * 100) / total;
  const prev5 = Math.floor(Math.abs(percent - 50) / 5);
  penalty += prev5 * 10;

  return penalty;
}

/**
 * Generates a QR Code matrix and metadata for the given text and error correction level.
 */
function generateQR(text, ecLevel = 'M') {
  if (!EC_LEVELS[ecLevel]) {
    throw new Error(`Invalid EC level: ${ecLevel}`);
  }
  const utf8Bytes = new TextEncoder().encode(text);
  const mode = detectMode(text);
  const charLen = mode === 'BYTE' ? utf8Bytes.length : text.length;
  const ecIdx = EC_INDEX[ecLevel];

  let chosenVersion = -1;
  let totalDataCodewords = 0;

  for (let v = 1; v <= 40; v++) {
    const spec = RS_BLOCK_TABLE[v - 1][ecIdx];
    const dataCapBytes = spec[1] * spec[2] + spec[3] * spec[4];
    const neededBits = getPayloadBitLength(mode, charLen, v);
    if (neededBits <= dataCapBytes * 8) {
      chosenVersion = v;
      totalDataCodewords = dataCapBytes;
      break;
    }
  }

  if (chosenVersion === -1) {
    throw new Error('Payload exceeds maximum QR Code capacity (Version 40).');
  }

  const rsSpec = RS_BLOCK_TABLE[chosenVersion - 1][ecIdx];
  const dataBytes = encodePayloadBits(mode, text, utf8Bytes, chosenVersion, totalDataCodewords);
  const finalBits = interleaveBlocks(dataBytes, rsSpec);

  const { size, modules: baseModules, isFunc } = createFunctionMatrix(chosenVersion);

  let bestMask = 0;
  let bestPenalty = Infinity;
  let bestModules = null;

  for (let mask = 0; mask < 8; mask++) {
    const candidate = baseModules.map((row) => new Uint8Array(row));
    placeDataBits(candidate, isFunc, size, finalBits, mask);
    applyFormatInfo(candidate, size, ecLevel, mask);
    const penalty = evaluatePenalty(candidate, size);
    if (penalty < bestPenalty) {
      bestPenalty = penalty;
      bestMask = mask;
      bestModules = candidate;
    }
  }

  return {
    version: chosenVersion,
    size,
    ecLevel,
    mode,
    mask: bestMask,
    byteLength: utf8Bytes.length,
    modules: bestModules,
  };
}

function isFinderModule(r, c, size) {
  const inTopLeft = r < 7 && c < 7;
  const inTopRight = r < 7 && c >= size - 7;
  const inBottomLeft = r >= size - 7 && c < 7;
  return inTopLeft || inTopRight || inBottomLeft;
}

function getFinderOrigins(size) {
  return [
    [0, 0],
    [0, size - 7],
    [size - 7, 0],
  ];
}

function drawRoundedRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function svgRoundedRect(x, y, w, h, r, fill, extra = '') {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" ry="${r}" fill="${fill}"${extra}/>`;
}

/**
 * Renders the QR matrix to an HTML5 Canvas with customizable styling and optional center logo.
 */
function renderQRToCanvas(canvas, qr, options = {}) {
  const {
    pixelSize = 1024,
    margin = 4,
    fgColor = '#0f172a',
    bgColor = '#ffffff',
    moduleStyle = 'square', // 'square' | 'rounded' | 'dots'
    eyeStyle = 'square', // 'square' | 'rounded' | 'circle'
    logoImage = null,
    logoScale = 0.22,
    snapToGrid = true,
  } = options;

  const { size, modules } = qr;
  const totalModules = size + margin * 2;
  const cell = snapToGrid
    ? Math.max(2, Math.ceil(pixelSize / totalModules))
    : pixelSize / totalModules;
  const renderWidth = snapToGrid ? cell * totalModules : pixelSize;

  canvas.width = renderWidth;
  canvas.height = renderWidth;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // Background
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, renderWidth, renderWidth);

  const logoZoneRadius = logoImage ? (size * logoScale) / 2 + 0.6 : 0;
  const centerMod = size / 2;

  ctx.fillStyle = fgColor;

  // Draw data & non-finder modules
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (!modules[r][c]) continue;
      if (isFinderModule(r, c, size)) continue;

      if (logoImage) {
        const dx = c + 0.5 - centerMod;
        const dy = r + 0.5 - centerMod;
        if (Math.abs(dx) < logoZoneRadius && Math.abs(dy) < logoZoneRadius) {
          continue;
        }
      }

      const x = (c + margin) * cell;
      const y = (r + margin) * cell;

      if (moduleStyle === 'dots') {
        ctx.beginPath();
        ctx.arc(x + cell / 2, y + cell / 2, cell * 0.43, 0, Math.PI * 2);
        ctx.fill();
      } else if (moduleStyle === 'rounded') {
        drawRoundedRectPath(ctx, x + cell * 0.04, y + cell * 0.04, cell * 0.92, cell * 0.92, cell * 0.28);
        ctx.fill();
      } else {
        const x0 = Math.round(x);
        const y0 = Math.round(y);
        const x1 = Math.round(x + cell);
        const y1 = Math.round(y + cell);
        ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
      }
    }
  }

  // Draw the three 7x7 finder eyes cleanly
  for (const [top, left] of getFinderOrigins(size)) {
    const x = (left + margin) * cell;
    const y = (top + margin) * cell;
    const outer = 7 * cell;
    const innerBg = 5 * cell;
    const core = 3 * cell;

    if (eyeStyle === 'circle') {
      ctx.fillStyle = fgColor;
      ctx.beginPath();
      ctx.arc(x + outer / 2, y + outer / 2, outer / 2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = bgColor;
      ctx.beginPath();
      ctx.arc(x + outer / 2, y + outer / 2, innerBg / 2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = fgColor;
      ctx.beginPath();
      ctx.arc(x + outer / 2, y + outer / 2, core / 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (eyeStyle === 'rounded') {
      ctx.fillStyle = fgColor;
      drawRoundedRectPath(ctx, x, y, outer, outer, cell * 1.6);
      ctx.fill();

      ctx.fillStyle = bgColor;
      drawRoundedRectPath(ctx, x + cell, y + cell, innerBg, innerBg, cell * 1.1);
      ctx.fill();

      ctx.fillStyle = fgColor;
      drawRoundedRectPath(ctx, x + 2 * cell, y + 2 * cell, core, core, cell * 0.75);
      ctx.fill();
    } else {
      const x0 = Math.round(x);
      const y0 = Math.round(y);
      const xOuter = Math.round(x + outer);
      const yOuter = Math.round(y + outer);
      const x1 = Math.round(x + cell);
      const y1 = Math.round(y + cell);
      const xInner = Math.round(x + cell + innerBg);
      const yInner = Math.round(y + cell + innerBg);
      const x2 = Math.round(x + 2 * cell);
      const y2 = Math.round(y + 2 * cell);
      const xCore = Math.round(x + 2 * cell + core);
      const yCore = Math.round(y + 2 * cell + core);

      ctx.fillStyle = fgColor;
      ctx.fillRect(x0, y0, xOuter - x0, yOuter - y0);

      ctx.fillStyle = bgColor;
      ctx.fillRect(x1, y1, xInner - x1, yInner - y1);

      ctx.fillStyle = fgColor;
      ctx.fillRect(x2, y2, xCore - x2, yCore - y2);
    }
  }

  // Optional center logo
  if (logoImage) {
    const logoBoxSize = size * cell * logoScale;
    const pad = Math.max(4, cell * 0.6);
    const totalBox = logoBoxSize + pad * 2;
    const bx = (renderWidth - totalBox) / 2;
    const by = (renderWidth - totalBox) / 2;

    ctx.fillStyle = bgColor;
    drawRoundedRectPath(ctx, bx, by, totalBox, totalBox, Math.min(24, totalBox * 0.2));
    ctx.fill();

    const ix = (renderWidth - logoBoxSize) / 2;
    const iy = (renderWidth - logoBoxSize) / 2;
    ctx.save();
    drawRoundedRectPath(ctx, ix, iy, logoBoxSize, logoBoxSize, Math.min(18, logoBoxSize * 0.16));
    ctx.clip();

    // Preserve aspect ratio within square logo box
    const iw = logoImage.naturalWidth || logoImage.width || logoBoxSize;
    const ih = logoImage.naturalHeight || logoImage.height || logoBoxSize;
    const ratio = Math.min(logoBoxSize / iw, logoBoxSize / ih);
    const dw = iw * ratio;
    const dh = ih * ratio;
    ctx.drawImage(logoImage, ix + (logoBoxSize - dw) / 2, iy + (logoBoxSize - dh) / 2, dw, dh);
    ctx.restore();
  }
}

/**
 * Generates a crisp standalone SVG string for the QR Code.
 */
function renderQRToSVG(qr, options = {}) {
  const {
    pixelSize = 512,
    margin = 4,
    fgColor = '#0f172a',
    bgColor = '#ffffff',
    moduleStyle = 'square',
    eyeStyle = 'square',
    logoDataUrl = null,
    logoScale = 0.22,
  } = options;

  const { size, modules } = qr;
  const total = size + margin * 2;
  const logoZoneRadius = logoDataUrl ? (size * logoScale) / 2 + 0.6 : 0;
  const centerMod = size / 2;

  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${pixelSize}" height="${pixelSize}" shape-rendering="${moduleStyle === 'square' && eyeStyle === 'square' ? 'crispEdges' : 'geometricPrecision'}">`,
    `<rect width="${total}" height="${total}" fill="${bgColor}"/>`,
  ];

  if (moduleStyle === 'square') {
    // Combine into a single crisp SVG path
    let d = '';
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (!modules[r][c] || isFinderModule(r, c, size)) continue;
        if (logoDataUrl) {
          const dx = c + 0.5 - centerMod;
          const dy = r + 0.5 - centerMod;
          if (Math.abs(dx) < logoZoneRadius && Math.abs(dy) < logoZoneRadius) continue;
        }
        d += `M${c + margin},${r + margin}h1v1h-1z`;
      }
    }
    if (d) parts.push(`<path d="${d}" fill="${fgColor}"/>`);
  } else {
    const shapes = [];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (!modules[r][c] || isFinderModule(r, c, size)) continue;
        if (logoDataUrl) {
          const dx = c + 0.5 - centerMod;
          const dy = r + 0.5 - centerMod;
          if (Math.abs(dx) < logoZoneRadius && Math.abs(dy) < logoZoneRadius) continue;
        }
        const x = c + margin;
        const y = r + margin;
        if (moduleStyle === 'dots') {
          shapes.push(`<circle cx="${(x + 0.5).toFixed(3)}" cy="${(y + 0.5).toFixed(3)}" r="0.43"/>`);
        } else {
          shapes.push(`<rect x="${(x + 0.04).toFixed(3)}" y="${(y + 0.04).toFixed(3)}" width="0.92" height="0.92" rx="0.28" ry="0.28"/>`);
        }
      }
    }
    if (shapes.length) {
      parts.push(`<g fill="${fgColor}">${shapes.join('')}</g>`);
    }
  }

  // Finder eyes
  for (const [top, left] of getFinderOrigins(size)) {
    const x = left + margin;
    const y = top + margin;
    if (eyeStyle === 'circle') {
      const cx = x + 3.5;
      const cy = y + 3.5;
      parts.push(`<circle cx="${cx}" cy="${cy}" r="3.5" fill="${fgColor}"/>`);
      parts.push(`<circle cx="${cx}" cy="${cy}" r="2.5" fill="${bgColor}"/>`);
      parts.push(`<circle cx="${cx}" cy="${cy}" r="1.5" fill="${fgColor}"/>`);
    } else if (eyeStyle === 'rounded') {
      parts.push(svgRoundedRect(x, y, 7, 7, 1.6, fgColor));
      parts.push(svgRoundedRect(x + 1, y + 1, 5, 5, 1.1, bgColor));
      parts.push(svgRoundedRect(x + 2, y + 2, 3, 3, 0.75, fgColor));
    } else {
      parts.push(`<rect x="${x}" y="${y}" width="7" height="7" fill="${fgColor}"/>`);
      parts.push(`<rect x="${x + 1}" y="${y + 1}" width="5" height="5" fill="${bgColor}"/>`);
      parts.push(`<rect x="${x + 2}" y="${y + 2}" width="3" height="3" fill="${fgColor}"/>`);
    }
  }

  if (logoDataUrl) {
    const logoUnits = size * logoScale;
    const padUnits = Math.max(0.4, 0.6);
    const totalUnits = logoUnits + padUnits * 2;
    const bx = (total - totalUnits) / 2;
    const ix = (total - logoUnits) / 2;
    parts.push(svgRoundedRect(bx.toFixed(3), bx.toFixed(3), totalUnits.toFixed(3), totalUnits.toFixed(3), (totalUnits * 0.2).toFixed(3), bgColor));
    parts.push(`<image href="${logoDataUrl}" x="${ix.toFixed(3)}" y="${ix.toFixed(3)}" width="${logoUnits.toFixed(3)}" height="${logoUnits.toFixed(3)}" preserveAspectRatio="xMidYMid meet"/>`);
  }

  parts.push('</svg>');
  return parts.join('');
}

  const api = { EC_LEVELS, generateQR, renderQRToCanvas, renderQRToSVG };
  root.QRStudio = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
