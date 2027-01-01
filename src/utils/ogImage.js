const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");

const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const VALID_CODE_RE = /^\d{6}$/;

const CARD_X = 410;
const CARD_Y = 392;
const CARD_W = 660;
const CARD_H = 92;
const CARD_RADIUS = 18;

const TILE_W = 86;
const TILE_H = 70;
const TILE_RADIUS = 12;
const TILE_GAP = 12;
const MID_GAP = 38;

const GLYPH_STROKE = 7.0;
const GLYPH_W = 30;
const GLYPH_H = 44;

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

const DIGIT_STROKES = {
  0: [{ type: "rrect", x1: -14, y1: -21, x2: 14, y2: 21, r: 13 }],
  1: [
    { type: "line", x1: -9, y1: -14, x2: 2, y2: -21 },
    { type: "line", x1: 2, y1: -21, x2: 2, y2: 21 },
    { type: "line", x1: -10, y1: 21, x2: 14, y2: 21 }
  ],
  2: [
    { type: "arc", cx: 0, cy: -8, r: 13, a0: -Math.PI, a1: 0.35 },
    { type: "line", x1: 12.2, y1: -3.5, x2: -13, y2: 21 },
    { type: "line", x1: -13, y1: 21, x2: 13, y2: 21 }
  ],
  3: [
    { type: "arc", cx: 0, cy: -10.5, r: 11, a0: -Math.PI * 0.9, a1: Math.PI * 0.5 },
    { type: "arc", cx: 0, cy: 10.5, r: 11.5, a0: -Math.PI * 0.5, a1: Math.PI * 0.9 }
  ],
  4: [
    { type: "line", x1: 8, y1: -21, x2: -14, y2: 8 },
    { type: "line", x1: -14, y1: 8, x2: 15, y2: 8 },
    { type: "line", x1: 8, y1: -21, x2: 8, y2: 21 }
  ],
  5: [
    { type: "line", x1: 12, y1: -21, x2: -11, y2: -21 },
    { type: "line", x1: -11, y1: -21, x2: -12, y2: -2 },
    { type: "arc", cx: 0, cy: 8.5, r: 13, a0: -Math.PI * 0.78, a1: Math.PI * 0.88 }
  ],
  6: [
    { type: "line", x1: -12.5, y1: 8, x2: -12.5, y2: -6 },
    { type: "arc", cx: 1.5, cy: -6, r: 14, a0: Math.PI, a1: Math.PI * 1.72 },
    { type: "arc", cx: 0, cy: 8, r: 12.5, a0: 0, a1: Math.PI * 2 }
  ],
  7: [
    { type: "line", x1: -13, y1: -21, x2: 14, y2: -21 },
    { type: "line", x1: 14, y1: -21, x2: -4, y2: 21 }
  ],
  8: [
    { type: "arc", cx: 0, cy: -10.5, r: 10.5, a0: 0, a1: Math.PI * 2 },
    { type: "arc", cx: 0, cy: 10.2, r: 11.8, a0: 0, a1: Math.PI * 2 }
  ],
  9: [
    { type: "line", x1: 12.5, y1: -8, x2: 12.5, y2: 6 },
    { type: "arc", cx: -1.5, cy: 6, r: 14, a0: 0, a1: Math.PI * 0.72 },
    { type: "arc", cx: 0, cy: -8, r: 12.5, a0: 0, a1: Math.PI * 2 }
  ]
};

function crc32(buffer) {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i++) {
    crc = CRC_TABLE[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, "ascii");
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function paethPredictor(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) {
    return a;
  }
  if (pb <= pc) {
    return b;
  }
  return c;
}

function decodePng(buffer) {
  if (!buffer.subarray(0, 8).equals(PNG_SIGNATURE)) {
    throw new Error("Invalid PNG signature");
  }
  let pos = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  const idatChunks = [];

  while (pos < buffer.length) {
    const length = buffer.readUInt32BE(pos);
    const type = buffer.toString("ascii", pos + 4, pos + 8);
    const data = buffer.subarray(pos + 8, pos + 8 + length);
    if (type === "IHDR") {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
    } else if (type === "IDAT") {
      idatChunks.push(data);
    } else if (type === "IEND") {
      break;
    }
    pos += 12 + length;
  }

  if (bitDepth !== 8 || (colorType !== 2 && colorType !== 6)) {
    throw new Error(`Unsupported PNG format: bitDepth=${bitDepth}, colorType=${colorType}`);
  }

  const bpp = colorType === 6 ? 4 : 3;
  const stride = width * bpp;
  const inflated = zlib.inflateSync(Buffer.concat(idatChunks));
  const rgba = Buffer.alloc(width * height * 4);
  const prevRow = Buffer.alloc(stride);
  const curRow = Buffer.alloc(stride);
  let srcOffset = 0;

  for (let y = 0; y < height; y++) {
    const filterType = inflated[srcOffset++];
    for (let i = 0; i < stride; i++) {
      const raw = inflated[srcOffset++];
      const a = i >= bpp ? curRow[i - bpp] : 0;
      const b = prevRow[i];
      const c = i >= bpp ? prevRow[i - bpp] : 0;
      let val = raw;
      if (filterType === 1) {
        val = (raw + a) & 0xff;
      } else if (filterType === 2) {
        val = (raw + b) & 0xff;
      } else if (filterType === 3) {
        val = (raw + ((a + b) >> 1)) & 0xff;
      } else if (filterType === 4) {
        val = (raw + paethPredictor(a, b, c)) & 0xff;
      }
      curRow[i] = val;
    }
    for (let x = 0; x < width; x++) {
      const s = x * bpp;
      const d = (y * width + x) * 4;
      rgba[d] = curRow[s];
      rgba[d + 1] = curRow[s + 1];
      rgba[d + 2] = curRow[s + 2];
      rgba[d + 3] = bpp === 4 ? curRow[s + 3] : 255;
    }
    curRow.copy(prevRow);
  }

  return { width, height, rgba };
}

function encodePng(width, height, rgba) {
  const rowSize = width * 3 + 1;
  const raw = Buffer.alloc(height * rowSize);
  for (let y = 0; y < height; y++) {
    const dstRow = y * rowSize;
    raw[dstRow] = 0;
    for (let x = 0; x < width; x++) {
      const s = (y * width + x) * 4;
      const d = dstRow + 1 + x * 3;
      raw[d] = rgba[s];
      raw[d + 1] = rgba[s + 1];
      raw[d + 2] = rgba[s + 2];
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const compressed = zlib.deflateSync(raw, { level: 6 });
  return Buffer.concat([
    PNG_SIGNATURE,
    makeChunk("IHDR", ihdr),
    makeChunk("IDAT", compressed),
    makeChunk("IEND", Buffer.alloc(0))
  ]);
}

function blendPixel(rgba, width, height, x, y, r, g, b, alpha) {
  if (x < 0 || y < 0 || x >= width || y >= height || alpha <= 0) {
    return;
  }
  const a = alpha > 1 ? 1 : alpha;
  const inv = 1 - a;
  const i = (y * width + x) * 4;
  rgba[i] = Math.round(rgba[i] * inv + r * a);
  rgba[i + 1] = Math.round(rgba[i + 1] * inv + g * a);
  rgba[i + 2] = Math.round(rgba[i + 2] * inv + b * a);
  rgba[i + 3] = 255;
}

function signedDistRoundedRect(px, py, cx, cy, halfW, halfH, radius) {
  const qx = Math.abs(px - cx) - (halfW - radius);
  const qy = Math.abs(py - cy) - (halfH - radius);
  const outside = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
  const inside = Math.min(Math.max(qx, qy), 0);
  return outside + inside - radius;
}

function drawRoundedRect(
  rgba,
  width,
  height,
  x,
  y,
  w,
  h,
  radius,
  fillRgb,
  fillAlpha,
  borderRgb,
  borderWidth,
  borderAlpha
) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const halfW = w / 2;
  const halfH = h / 2;
  const x0 = Math.max(0, Math.floor(x - 2));
  const y0 = Math.max(0, Math.floor(y - 2));
  const x1 = Math.min(width - 1, Math.ceil(x + w + 2));
  const y1 = Math.min(height - 1, Math.ceil(y + h + 2));

  for (let py = y0; py <= y1; py++) {
    for (let px = x0; px <= x1; px++) {
      const dist = signedDistRoundedRect(px + 0.5, py + 0.5, cx, cy, halfW, halfH, radius);
      const fillCov = Math.max(0, Math.min(1, 0.5 - dist));
      if (fillCov > 0 && fillAlpha > 0) {
        blendPixel(rgba, width, height, px, py, fillRgb[0], fillRgb[1], fillRgb[2], fillCov * fillAlpha);
      }
      if (borderWidth > 0 && borderAlpha > 0) {
        const innerDist = dist + borderWidth;
        const borderCov = Math.max(0, Math.min(1, 0.5 - Math.abs(dist + borderWidth / 2) + borderWidth / 2));
        if (innerDist > -1 && borderCov > 0) {
          blendPixel(rgba, width, height, px, py, borderRgb[0], borderRgb[1], borderRgb[2], borderCov * borderAlpha);
        }
      }
    }
  }
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) {
    return Math.hypot(px - x1, py - y1);
  }
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function normalizeAngle(angle) {
  let a = angle;
  while (a < 0) {
    a += Math.PI * 2;
  }
  while (a >= Math.PI * 2) {
    a -= Math.PI * 2;
  }
  return a;
}

function distToArc(px, py, cx, cy, r, a0, a1) {
  const dx = px - cx;
  const dy = py - cy;
  const span = a1 - a0;
  if (span >= Math.PI * 2 - 1e-4) {
    return Math.abs(Math.hypot(dx, dy) - r);
  }
  const angle = Math.atan2(dy, dx);
  const rel = normalizeAngle(angle - a0);
  if (rel <= span) {
    return Math.abs(Math.hypot(dx, dy) - r);
  }
  const d0 = Math.hypot(px - (cx + Math.cos(a0) * r), py - (cy + Math.sin(a0) * r));
  const d1 = Math.hypot(px - (cx + Math.cos(a1) * r), py - (cy + Math.sin(a1) * r));
  return Math.min(d0, d1);
}

function distToDigit(px, py, strokes) {
  let best = Infinity;
  for (const stroke of strokes) {
    let d = Infinity;
    if (stroke.type === "line") {
      d = distToSegment(px, py, stroke.x1, stroke.y1, stroke.x2, stroke.y2);
    } else if (stroke.type === "arc") {
      d = distToArc(px, py, stroke.cx, stroke.cy, stroke.r, stroke.a0, stroke.a1);
    } else if (stroke.type === "rrect") {
      const cx = (stroke.x1 + stroke.x2) / 2;
      const cy = (stroke.y1 + stroke.y2) / 2;
      const hw = (stroke.x2 - stroke.x1) / 2;
      const hh = (stroke.y2 - stroke.y1) / 2;
      d = Math.abs(signedDistRoundedRect(px, py, cx, cy, hw, hh, stroke.r));
    }
    if (d < best) {
      best = d;
    }
  }
  return best;
}

function drawDigit(rgba, width, height, char, centerX, centerY, rgb) {
  const strokes = DIGIT_STROKES[char];
  if (!strokes) {
    return;
  }
  const halfStroke = GLYPH_STROKE / 2;
  const x0 = Math.max(0, Math.floor(centerX - GLYPH_W / 2 - GLYPH_STROKE - 2));
  const y0 = Math.max(0, Math.floor(centerY - GLYPH_H / 2 - GLYPH_STROKE - 2));
  const x1 = Math.min(width - 1, Math.ceil(centerX + GLYPH_W / 2 + GLYPH_STROKE + 2));
  const y1 = Math.min(height - 1, Math.ceil(centerY + GLYPH_H / 2 + GLYPH_STROKE + 2));

  for (let py = y0; py <= y1; py++) {
    for (let px = x0; px <= x1; px++) {
      const d = distToDigit(px + 0.5 - centerX, py + 0.5 - centerY, strokes) - halfStroke;
      const cov = Math.max(0, Math.min(1, 0.5 - d));
      if (cov > 0) {
        blendPixel(rgba, width, height, px, py, rgb[0], rgb[1], rgb[2], cov);
      }
    }
  }
}

function createOgImageGenerator(publicDir) {
  const cache = new Map();

  function getBaseImage(lang) {
    const key = lang === "en" ? "en" : "pl";
    if (!cache.has(key)) {
      const filename = key === "en" ? "og-image-en.png" : "og-image.png";
      const filePath = path.join(publicDir, filename);
      cache.set(key, decodePng(fs.readFileSync(filePath)));
    }
    return cache.get(key);
  }

  function renderInviteOgImage(code, lang = "pl") {
    if (typeof code !== "string" || !VALID_CODE_RE.test(code)) {
      return null;
    }
    const base = getBaseImage(lang);
    const rgba = Buffer.from(base.rgba);
    const { width, height } = base;

    drawRoundedRect(
      rgba,
      width,
      height,
      CARD_X,
      CARD_Y,
      CARD_W,
      CARD_H,
      CARD_RADIUS,
      [11, 31, 61],
      1,
      [59, 130, 246],
      2,
      0.55
    );

    const totalTilesW = TILE_W * 6 + TILE_GAP * 4 + MID_GAP;
    let cursorX = CARD_X + (CARD_W - totalTilesW) / 2;
    const tileY = CARD_Y + (CARD_H - TILE_H) / 2;

    for (let i = 0; i < 6; i++) {
      drawRoundedRect(
        rgba,
        width,
        height,
        cursorX,
        tileY,
        TILE_W,
        TILE_H,
        TILE_RADIUS,
        [20, 49, 92],
        1,
        [96, 165, 250],
        1.5,
        0.55
      );
      drawDigit(rgba, width, height, code[i], cursorX + TILE_W / 2, tileY + TILE_H / 2, [248, 250, 252]);
      cursorX += TILE_W;
      if (i === 2) {
        drawRoundedRect(
          rgba,
          width,
          height,
          cursorX + (MID_GAP - 16) / 2,
          tileY + (TILE_H - 6) / 2,
          16,
          6,
          3,
          [96, 165, 250],
          0.9,
          [0, 0, 0],
          0,
          0
        );
        cursorX += MID_GAP;
      } else {
        cursorX += TILE_GAP;
      }
    }

    return encodePng(width, height, rgba);
  }

  return { renderInviteOgImage };
}

module.exports = {
  VALID_CODE_RE,
  createOgImageGenerator,
  decodePng,
  encodePng
};
