// QR code encoder for the VFD receipt verification link. Web draws it with the `qrcode` package
// (QRCode.toDataURL: error correction level M, smallest version, best mask, 4-module margin);
// mobile has no QR dependency, so this encodes the same symbol in byte mode (ISO/IEC 18004,
// structured after Project Nayuki's MIT-licensed QR Code generator) and renders it as SVG.

export type QrMatrix = { size: number; modules: boolean[][] };

// Error correction level M (format bits 00), indexed by version 1..40.
const ECC_CODEWORDS_PER_BLOCK = [
  -1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28,
  28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28,
];
const NUM_ECC_BLOCKS = [
  -1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25,
  26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49,
];
const FORMAT_LEVEL_BITS = 0;

const PENALTY_N1 = 3;
const PENALTY_N2 = 3;
const PENALTY_N3 = 40;
const PENALTY_N4 = 10;

const getBit = (value: number, index: number) => ((value >>> index) & 1) !== 0;

// Modules left for data and error correction once the function patterns are drawn.
function rawDataModules(version: number) {
  let result = (16 * version + 128) * version + 64;
  if (version >= 2) {
    const alignmentCount = Math.floor(version / 7) + 2;
    result -= (25 * alignmentCount - 10) * alignmentCount - 55;
    if (version >= 7) result -= 36;
  }
  return result;
}

const dataCodewords = (version: number) =>
  Math.floor(rawDataModules(version) / 8) -
  ECC_CODEWORDS_PER_BLOCK[version] * NUM_ECC_BLOCKS[version];

function utf8Bytes(text: string) {
  const bytes: number[] = [];
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0;
    if (code < 0x80) bytes.push(code);
    else if (code < 0x800) bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    else if (code < 0x10000)
      bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    else
      bytes.push(
        0xf0 | (code >> 18),
        0x80 | ((code >> 12) & 0x3f),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f)
      );
  }
  return bytes;
}

// ---------- Reed-Solomon over GF(2^8), modulus x^8 + x^4 + x^3 + x^2 + 1 ----------

function gfMultiply(x: number, y: number) {
  let z = 0;
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d);
    z ^= ((y >>> i) & 1) * x;
  }
  return z;
}

function reedSolomonDivisor(degree: number) {
  const result = new Array<number>(degree).fill(0);
  result[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < degree; j++) {
      result[j] = gfMultiply(result[j], root);
      if (j + 1 < degree) result[j] ^= result[j + 1];
    }
    root = gfMultiply(root, 0x02);
  }
  return result;
}

function reedSolomonRemainder(data: number[], divisor: number[]) {
  const result = new Array<number>(divisor.length).fill(0);
  for (const byte of data) {
    const factor = byte ^ (result.shift() as number);
    result.push(0);
    divisor.forEach((coefficient, i) => {
      result[i] ^= gfMultiply(coefficient, factor);
    });
  }
  return result;
}

// Splits the data codewords into blocks, appends each block's error correction and
// interleaves the blocks into the final codeword sequence.
function addEccAndInterleave(data: number[], version: number) {
  const blockCount = NUM_ECC_BLOCKS[version];
  const blockEccLength = ECC_CODEWORDS_PER_BLOCK[version];
  const rawCodewords = Math.floor(rawDataModules(version) / 8);
  const shortBlockCount = blockCount - (rawCodewords % blockCount);
  const shortBlockLength = Math.floor(rawCodewords / blockCount);
  const divisor = reedSolomonDivisor(blockEccLength);

  const blocks: number[][] = [];
  for (let i = 0, k = 0; i < blockCount; i++) {
    const length = shortBlockLength - blockEccLength + (i < shortBlockCount ? 0 : 1);
    const blockData = data.slice(k, k + length);
    k += length;
    const block = [...blockData];
    // Short blocks get a placeholder so every block has the same length while interleaving.
    if (i < shortBlockCount) block.push(0);
    blocks.push([...block, ...reedSolomonRemainder(blockData, divisor)]);
  }

  const result: number[] = [];
  for (let i = 0; i < blocks[0].length; i++) {
    blocks.forEach((block, j) => {
      if (i !== shortBlockLength - blockEccLength || j >= shortBlockCount) result.push(block[i]);
    });
  }
  return result;
}

function alignmentPositions(version: number, size: number) {
  if (version === 1) return [];
  const count = Math.floor(version / 7) + 2;
  const step = Math.floor((version * 8 + count * 3 + 5) / (count * 4 - 4)) * 2;
  const result = [6];
  for (let position = size - 7; result.length < count; position -= step) {
    result.splice(1, 0, position);
  }
  return result;
}

function maskInverts(mask: number, x: number, y: number) {
  switch (mask) {
    case 0:
      return (x + y) % 2 === 0;
    case 1:
      return y % 2 === 0;
    case 2:
      return x % 3 === 0;
    case 3:
      return (x + y) % 3 === 0;
    case 4:
      return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
    case 5:
      return ((x * y) % 2) + ((x * y) % 3) === 0;
    case 6:
      return (((x * y) % 2) + ((x * y) % 3)) % 2 === 0;
    default:
      return (((x + y) % 2) + ((x * y) % 3)) % 2 === 0;
  }
}

class QrBuilder {
  readonly size: number;
  readonly modules: boolean[][];
  private readonly version: number;
  private readonly isFunction: boolean[][];

  constructor(version: number) {
    this.version = version;
    this.size = version * 4 + 17;
    this.modules = Array.from({ length: this.size }, () =>
      new Array<boolean>(this.size).fill(false)
    );
    this.isFunction = Array.from({ length: this.size }, () =>
      new Array<boolean>(this.size).fill(false)
    );
  }

  private setFunctionModule(x: number, y: number, dark: boolean) {
    this.modules[y][x] = dark;
    this.isFunction[y][x] = true;
  }

  drawFunctionPatterns() {
    const { size } = this;
    for (let i = 0; i < size; i++) {
      this.setFunctionModule(6, i, i % 2 === 0);
      this.setFunctionModule(i, 6, i % 2 === 0);
    }
    this.drawFinderPattern(3, 3);
    this.drawFinderPattern(size - 4, 3);
    this.drawFinderPattern(3, size - 4);

    const positions = alignmentPositions(this.version, size);
    const last = positions.length - 1;
    positions.forEach((x, i) =>
      positions.forEach((y, j) => {
        const finderCorner =
          (i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0);
        if (!finderCorner) this.drawAlignmentPattern(x, y);
      })
    );

    this.drawFormatBits(0);
    this.drawVersion();
  }

  private drawFinderPattern(x: number, y: number) {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const distance = Math.max(Math.abs(dx), Math.abs(dy));
        const xx = x + dx;
        const yy = y + dy;
        if (xx >= 0 && xx < this.size && yy >= 0 && yy < this.size) {
          this.setFunctionModule(xx, yy, distance !== 2 && distance !== 4);
        }
      }
    }
  }

  private drawAlignmentPattern(x: number, y: number) {
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        this.setFunctionModule(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
      }
    }
  }

  drawFormatBits(mask: number) {
    const data = (FORMAT_LEVEL_BITS << 3) | mask;
    let remainder = data;
    for (let i = 0; i < 10; i++) remainder = (remainder << 1) ^ ((remainder >>> 9) * 0x537);
    const bits = ((data << 10) | remainder) ^ 0x5412;
    const { size } = this;

    for (let i = 0; i <= 5; i++) this.setFunctionModule(8, i, getBit(bits, i));
    this.setFunctionModule(8, 7, getBit(bits, 6));
    this.setFunctionModule(8, 8, getBit(bits, 7));
    this.setFunctionModule(7, 8, getBit(bits, 8));
    for (let i = 9; i < 15; i++) this.setFunctionModule(14 - i, 8, getBit(bits, i));

    for (let i = 0; i < 8; i++) this.setFunctionModule(size - 1 - i, 8, getBit(bits, i));
    for (let i = 8; i < 15; i++) this.setFunctionModule(8, size - 15 + i, getBit(bits, i));
    this.setFunctionModule(8, size - 8, true);
  }

  private drawVersion() {
    if (this.version < 7) return;
    let remainder = this.version;
    for (let i = 0; i < 12; i++) remainder = (remainder << 1) ^ ((remainder >>> 11) * 0x1f25);
    const bits = (this.version << 12) | remainder;
    for (let i = 0; i < 18; i++) {
      const dark = getBit(bits, i);
      const a = this.size - 11 + (i % 3);
      const b = Math.floor(i / 3);
      this.setFunctionModule(a, b, dark);
      this.setFunctionModule(b, a, dark);
    }
  }

  // The zigzag scan: column pairs from the right edge, alternating upward and downward.
  drawCodewords(codewords: number[]) {
    const { size } = this;
    let bitIndex = 0;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vertical = 0; vertical < size; vertical++) {
        for (let j = 0; j < 2; j++) {
          const x = right - j;
          const upward = ((right + 1) & 2) === 0;
          const y = upward ? size - 1 - vertical : vertical;
          if (!this.isFunction[y][x] && bitIndex < codewords.length * 8) {
            this.modules[y][x] = getBit(codewords[bitIndex >>> 3], 7 - (bitIndex & 7));
            bitIndex++;
          }
        }
      }
    }
  }

  applyMask(mask: number) {
    for (let y = 0; y < this.size; y++) {
      for (let x = 0; x < this.size; x++) {
        if (!this.isFunction[y][x] && maskInverts(mask, x, y)) {
          this.modules[y][x] = !this.modules[y][x];
        }
      }
    }
  }

  penaltyScore() {
    const { size, modules } = this;
    let result = 0;

    const scanLines = (read: (line: number, position: number) => boolean) => {
      for (let line = 0; line < size; line++) {
        let runColor = false;
        let runLength = 0;
        const history = [0, 0, 0, 0, 0, 0, 0];
        for (let position = 0; position < size; position++) {
          if (read(line, position) === runColor) {
            runLength++;
            if (runLength === 5) result += PENALTY_N1;
            else if (runLength > 5) result++;
          } else {
            this.addRunHistory(runLength, history);
            if (!runColor) result += this.countFinderPatterns(history) * PENALTY_N3;
            runColor = read(line, position);
            runLength = 1;
          }
        }
        result += this.terminateRunHistory(runColor, runLength, history) * PENALTY_N3;
      }
    };
    scanLines((y, x) => modules[y][x]);
    scanLines((x, y) => modules[y][x]);

    for (let y = 0; y < size - 1; y++) {
      for (let x = 0; x < size - 1; x++) {
        const color = modules[y][x];
        if (
          color === modules[y][x + 1] &&
          color === modules[y + 1][x] &&
          color === modules[y + 1][x + 1]
        ) {
          result += PENALTY_N2;
        }
      }
    }

    const dark = modules.reduce((count, row) => count + row.filter(Boolean).length, 0);
    const total = size * size;
    const k = Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1;
    result += k * PENALTY_N4;
    return result;
  }

  private countFinderPatterns(history: number[]) {
    const n = history[1];
    const core =
      n > 0 && history[2] === n && history[3] === n * 3 && history[4] === n && history[5] === n;
    return (
      (core && history[0] >= n * 4 && history[6] >= n ? 1 : 0) +
      (core && history[6] >= n * 4 && history[0] >= n ? 1 : 0)
    );
  }

  private terminateRunHistory(runColor: boolean, runLength: number, history: number[]) {
    let length = runLength;
    if (runColor) {
      this.addRunHistory(length, history);
      length = 0;
    }
    length += this.size;
    this.addRunHistory(length, history);
    return this.countFinderPatterns(history);
  }

  private addRunHistory(runLength: number, history: number[]) {
    history.pop();
    history.unshift(history[0] === 0 ? runLength + this.size : runLength);
  }
}

// `mask` is only for checking the encoder against a reference; normally the best one is chosen.
export function encodeQr(text: string, mask?: number): QrMatrix {
  const data = utf8Bytes(text);

  let version = 1;
  const countBits = (v: number) => (v < 10 ? 8 : 16);
  while (4 + countBits(version) + data.length * 8 > dataCodewords(version) * 8) {
    version++;
    if (version > 40) throw new RangeError('Text too long for a QR code');
  }

  // Byte-mode segment, terminator, bit padding and 0xEC/0x11 pad codewords.
  const capacity = dataCodewords(version) * 8;
  const bits: number[] = [];
  const append = (value: number, length: number) => {
    for (let i = length - 1; i >= 0; i--) bits.push((value >>> i) & 1);
  };
  append(0b0100, 4);
  append(data.length, countBits(version));
  data.forEach((byte) => append(byte, 8));
  append(0, Math.min(4, capacity - bits.length));
  append(0, (8 - (bits.length % 8)) % 8);
  for (let pad = 0xec; bits.length < capacity; pad ^= 0xec ^ 0x11) append(pad, 8);

  const codewords: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    codewords.push(bits.slice(i, i + 8).reduce((byte, bit) => (byte << 1) | bit, 0));
  }

  const builder = new QrBuilder(version);
  builder.drawFunctionPatterns();
  builder.drawCodewords(addEccAndInterleave(codewords, version));

  let chosenMask = mask ?? 0;
  if (mask === undefined) {
    let lowestPenalty = Infinity;
    for (let candidate = 0; candidate < 8; candidate++) {
      builder.applyMask(candidate);
      builder.drawFormatBits(candidate);
      const penalty = builder.penaltyScore();
      if (penalty < lowestPenalty) {
        lowestPenalty = penalty;
        chosenMask = candidate;
      }
      builder.applyMask(candidate);
    }
  }
  builder.applyMask(chosenMask);
  builder.drawFormatBits(chosenMask);

  return { size: builder.size, modules: builder.modules };
}

// Web's QRCode.toDataURL leaves a 4-module light margin around the symbol.
export const QR_MARGIN = 4;

// One SVG path for all dark modules (horizontal runs merged), offset by the margin.
export function qrPath(matrix: QrMatrix, margin = QR_MARGIN) {
  let path = '';
  matrix.modules.forEach((row, y) => {
    let x = 0;
    while (x < matrix.size) {
      if (!row[x]) {
        x++;
        continue;
      }
      const start = x;
      while (x < matrix.size && row[x]) x++;
      path += `M${start + margin},${y + margin}h${x - start}v1h-${x - start}z`;
    }
  });
  return path;
}

// Standalone <svg> markup for the HTML documents (on-screen WebView and expo-print PDF).
export function qrSvgMarkup(text: string, sizeInPx: number) {
  const matrix = encodeQr(text);
  const extent = matrix.size + QR_MARGIN * 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${sizeInPx}" height="${sizeInPx}" viewBox="0 0 ${extent} ${extent}" shape-rendering="crispEdges"><rect width="${extent}" height="${extent}" fill="#FFFFFF"/><path d="${qrPath(matrix)}" fill="#000000"/></svg>`;
}
