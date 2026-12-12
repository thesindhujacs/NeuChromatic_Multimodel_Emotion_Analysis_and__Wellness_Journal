// Downscales + compresses a canvas. Returns "" if the canvas is blank.
export function compressCanvas(canvas, maxWidth = 560, quality = 0.7) {
  const scale = Math.min(1, maxWidth / canvas.width);
  const w = Math.round(canvas.width * scale);
  const h = Math.round(canvas.height * scale);

  const off = document.createElement("canvas");
  off.width = w;
  off.height = h;
  const ctx = off.getContext("2d");
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(canvas, 0, 0, w, h);

  const data = ctx.getImageData(0, 0, w, h).data;
  let ink = 0;
  for (let i = 0; i < data.length; i += 16) {
    if (data[i] < 245 || data[i + 1] < 245 || data[i + 2] < 245) ink++;
  }
  if (ink < 5) return "";

  return off.toDataURL("image/jpeg", quality);
}

// Fraction of sampled pixels that are not near-white (how much of the canvas was drawn on).
export function inkCoverage(canvas) {
  const ctx = canvas.getContext("2d");
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  let ink = 0, total = 0;
  for (let i = 0; i < data.length; i += 16) {
    total++;
    if (data[i] < 245 || data[i + 1] < 245 || data[i + 2] < 245) ink++;
  }
  return total ? ink / total : 0;
}