/**
 * Builds a coverage mask of the "3AI" logo and samples it into a voxel grid.
 *
 * Primary source is /logo.png (dark letters on a white rounded square): dark,
 * opaque pixels are treated as "ink". If the image fails to load, or yields an
 * implausible mask, we fall back to rendering the text "3AI" on a canvas.
 */

export interface LogoMask {
  /** Ink coverage 0..1 per pixel, cropped to the ink bounding box. */
  data: Float32Array;
  width: number;
  height: number;
}

/** Voxel centers in normalized logo space: x in [-0.5, 0.5], y in [-h/2w, h/2w] (y up). */
export interface LogoVoxels {
  points: Float32Array; // xy pairs
  count: number;
  cols: number;
  rows: number;
}

function cropMask(cov: Float32Array, w: number, h: number): LogoMask | null {
  let minX = w, minY = h, maxX = -1, maxY = -1;
  let total = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const c = cov[y * w + x];
      if (c > 0.5) {
        total++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return null;
  const cw = maxX - minX + 1;
  const ch = maxY - minY + 1;
  const fill = total / (cw * ch);
  // A sane logo: a reasonably sized, not-solid, not-empty block of ink.
  if (cw < 24 || ch < 12 || fill < 0.12 || fill > 0.85) return null;
  const data = new Float32Array(cw * ch);
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) data[y * cw + x] = cov[(y + minY) * w + x + minX];
  }
  return { data, width: cw, height: ch };
}

function maskFromCanvas(ctx: CanvasRenderingContext2D, w: number, h: number, invertAlpha: boolean): LogoMask | null {
  const { data } = ctx.getImageData(0, 0, w, h);
  const cov = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2], a = data[i * 4 + 3] / 255;
    if (invertAlpha) {
      // Text fallback: ink is whatever was painted.
      cov[i] = a;
    } else {
      // Logo: ink = dark and opaque. Grey ribbon shading (~0.3-0.5 lum) counts as ink.
      const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
      cov[i] = a * Math.min(1, Math.max(0, (0.72 - lum) / 0.25));
    }
  }
  return cropMask(cov, w, h);
}

function loadImageMask(src: string): Promise<LogoMask | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      try {
        const w = Math.min(512, img.naturalWidth || 256);
        const h = Math.round(w * ((img.naturalHeight || 256) / (img.naturalWidth || 256)));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) return resolve(null);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(maskFromCanvas(ctx, w, h, false));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export function textMask(text = "3AI"): LogoMask | null {
  const w = 600, h = 240;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.direction = "ltr";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#000";
  ctx.font = "900 190px 'Arial Black', Arial, Helvetica, sans-serif";
  ctx.fillText(text, w / 2, h / 2 + 8);
  return maskFromCanvas(ctx, w, h, true);
}

export async function loadLogoMask(src = "/logo.png"): Promise<LogoMask | null> {
  const fromImage = await loadImageMask(src);
  return fromImage ?? textMask();
}

/** Area-average the mask into a cols-wide grid and keep cells that are mostly ink. */
export function sampleVoxels(mask: LogoMask, cols: number): LogoVoxels {
  const rows = Math.max(1, Math.round((cols * mask.height) / mask.width));
  const cellW = mask.width / cols;
  const cellH = mask.height / rows;
  const pts: number[] = [];
  for (let r = 0; r < rows; r++) {
    const y0 = Math.floor(r * cellH), y1 = Math.max(y0 + 1, Math.floor((r + 1) * cellH));
    for (let c = 0; c < cols; c++) {
      const x0 = Math.floor(c * cellW), x1 = Math.max(x0 + 1, Math.floor((c + 1) * cellW));
      let sum = 0, n = 0;
      for (let y = y0; y < y1 && y < mask.height; y++) {
        for (let x = x0; x < x1 && x < mask.width; x++) {
          sum += mask.data[y * mask.width + x];
          n++;
        }
      }
      if (n && sum / n > 0.45) {
        pts.push((c + 0.5) / cols - 0.5, (rows / 2 - (r + 0.5)) / cols);
      }
    }
  }
  return { points: new Float32Array(pts), count: pts.length / 2, cols, rows };
}

/** Pick the densest sampling that respects the voxel budget and column bounds. */
export function fitVoxels(mask: LogoMask, maxVoxels: number, minCols: number, maxCols: number): LogoVoxels | null {
  let best: LogoVoxels | null = null;
  for (let cols = Math.max(minCols, 4); cols <= maxCols; cols += 2) {
    const v = sampleVoxels(mask, cols);
    if (v.count > maxVoxels) break;
    best = v;
  }
  return best && best.count >= 20 ? best : null;
}
