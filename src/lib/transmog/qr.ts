/**
 * A QR code as one SVG path, for the saved image: scanning it opens the
 * outfit's link, where the 3D view is one tap away. Pure, so it is tested.
 */
import QRCode from "qrcode";

export function qrSvg(text: string, ink = "#000", paper = "#fff"): { svg: string; size: number } {
  const { modules } = QRCode.create(text, { errorCorrectionLevel: "M" });
  const n = modules.size;
  const quiet = 4;
  let d = "";
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) if (modules.get(y, x)) d += `M${x + quiet} ${y + quiet}h1v1h-1z`;
  }
  const size = n + quiet * 2;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="${paper}"/><path d="${d}" fill="${ink}"/></svg>`;
  return { svg, size };
}

export function qrDataUrl(text: string): string {
  return `data:image/svg+xml;base64,${Buffer.from(qrSvg(text).svg).toString("base64")}`;
}
