// Quét màu khối Rubik thật bằng camera: lấy mẫu 9 ô mỗi mặt, phân loại trong không gian CIELAB
// theo màu tâm của chính khối (tự thích nghi ánh sáng), rồi cân bằng đúng 9 ô cho mỗi màu.

export const SCAN_ORDER = [
  { face: 'U', color: 'Y', name: 'VÀNG', hold: 'Mặt VÀNG hướng vào camera, mặt XANH LÁ quay xuống dưới' },
  { face: 'F', color: 'G', name: 'XANH LÁ', hold: 'Mặt XANH LÁ hướng vào camera, mặt VÀNG ở trên' },
  { face: 'R', color: 'O', name: 'CAM', hold: 'Xoay khối sang trái: mặt CAM hướng vào camera, VÀNG vẫn ở trên' },
  { face: 'B', color: 'B', name: 'XANH DƯƠNG', hold: 'Xoay tiếp sang trái: mặt XANH DƯƠNG hướng vào camera, VÀNG ở trên' },
  { face: 'L', color: 'R', name: 'ĐỎ', hold: 'Xoay tiếp sang trái: mặt ĐỎ hướng vào camera, VÀNG ở trên' },
  { face: 'D', color: 'W', name: 'TRẮNG', hold: 'Mặt TRẮNG hướng vào camera, mặt XANH LÁ quay lên trên' },
];

// Màu tham chiếu mặc định (chỉ dùng để xem trước trực tiếp)
const REF_RGB = { W: [235, 235, 230], Y: [235, 215, 40], G: [20, 160, 80], B: [20, 80, 200], R: [200, 30, 45], O: [250, 120, 20] };

export function rgb2lab([r, g, b]) {
  const f = (c) => { c /= 255; return c > 0.04045 ? Math.pow((c + 0.055) / 1.055, 2.4) : c / 12.92; };
  const R = f(r), G = f(g), B = f(b);
  let x = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047;
  let y = R * 0.2126 + G * 0.7152 + B * 0.0722;
  let z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
  const h = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  x = h(x); y = h(y); z = h(z);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
// khoảng cách: giảm trọng số độ sáng (ánh sáng thay đổi), nhấn mạnh sắc độ
export function dist(a, b) {
  const dL = (a[0] - b[0]) * 0.45, da = a[1] - b[1], db = a[2] - b[2];
  return dL * dL + da * da + db * db;
}
const REF_LAB = Object.fromEntries(Object.entries(REF_RGB).map(([k, v]) => [k, rgb2lab(v)]));
export function guess(lab) {
  let best = null, bd = Infinity;
  for (const k in REF_LAB) { const d = dist(lab, REF_LAB[k]); if (d < bd) { bd = d; best = k; } }
  return best;
}

// faces: {U:[9 lab], R:[...], ...} → {U:[9 mã màu], ...}; tâm cố định, mỗi màu đúng 9 ô.
export function classifyFaces(faces) {
  let refs = SCAN_ORDER.map((s) => ({ c: s.color, lab: faces[s.face][4] }));
  let out = assign(faces, refs);
  // tinh chỉnh kiểu k-means: tâm mỗi màu = trung bình các ô đã gán, gán lại (cân bằng 9/màu)
  for (let it = 0; it < 4; it++) {
    refs = SCAN_ORDER.map((s) => {
      const pts = [];
      for (const t of SCAN_ORDER) out[t.face].forEach((c, i) => c === s.color && pts.push(faces[t.face][i]));
      return { c: s.color, lab: [0, 1, 2].map((k) => pts.reduce((a, p) => a + p[k], 0) / pts.length) };
    });
    out = assign(faces, refs);
  }
  return out;
}
function assign(faces, refs) {
  const out = {};
  const cap = {};
  const pairs = [];
  for (const s of SCAN_ORDER) {
    out[s.face] = new Array(9).fill(null);
    out[s.face][4] = s.color;
    cap[s.color] = 1;
  }
  for (const s of SCAN_ORDER)
    for (let i = 0; i < 9; i++) {
      if (i === 4) continue;
      const ds = refs.map((r) => dist(faces[s.face][i], r.lab));
      const sorted = ds.slice().sort((a, b) => a - b);
      refs.forEach((r, k) => pairs.push({ f: s.face, i, c: r.c, d: ds[k], margin: ds[k] - sorted[0] }));
    }
  // gán theo độ chắc chắn: cặp gần nhất trước, giới hạn 9 ô/màu
  pairs.sort((a, b) => a.margin - b.margin || a.d - b.d);
  for (const p of pairs) {
    if (out[p.f][p.i] || cap[p.c] >= 9) continue;
    out[p.f][p.i] = p.c; cap[p.c]++;
  }
  return out;
}

// Lấy trung bình màu 9 ô từ 1 nguồn hình (video/ảnh) — vùng vuông giữa, lưới chiếm `frac` cạnh ngắn
export function sampleGrid(ctx, w, h, frac = 0.72) {
  const side = Math.min(w, h) * frac;
  const x0 = (w - side) / 2, y0 = (h - side) / 2, cell = side / 3, r = Math.max(2, cell * 0.18);
  const res = [];
  for (let row = 0; row < 3; row++)
    for (let col = 0; col < 3; col++) {
      const cx = x0 + (col + 0.5) * cell, cy = y0 + (row + 0.5) * cell;
      const d = ctx.getImageData(Math.round(cx - r), Math.round(cy - r), Math.round(2 * r), Math.round(2 * r)).data;
      // trung vị từng kênh để loại điểm lóa
      const R = [], G = [], B = [];
      for (let k = 0; k < d.length; k += 4) { R.push(d[k]); G.push(d[k + 1]); B.push(d[k + 2]); }
      const med = (a) => { a.sort((x, y) => x - y); return a[a.length >> 1]; };
      res.push([med(R), med(G), med(B)]);
    }
  return res;
}
