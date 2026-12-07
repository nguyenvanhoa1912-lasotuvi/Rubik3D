// Vẽ hình minh họa trường hợp (SVG) từ trạng thái mô hình — đảm bảo hình luôn khớp với công thức.
import { CubeModel, invertAlg } from './cube-model.js';

export const HEX = {
  W: '#f4f6f8', Y: '#ffd21f', G: '#00a651', B: '#1a5fd8',
  R: '#d71f30', O: '#ff7a12', X: '#3b414d',
};

export function caseModel(n, alg, setup) {
  const m = new CubeModel(n);
  m.apply(setup != null ? setup : invertAlg(alg));
  return m;
}

// Nhìn từ trên xuống: mặt U + hàng trên cùng của 4 mặt bên (chuẩn OLL/PLL)
export function topSVG(model, maskType, size = 96) {
  const n = model.n;
  const mask = CubeModel.mask(maskType, model);
  const col = model.colors(mask);
  const cell = 10, strip = 4, gap = 1.2;
  const total = n * cell + 2 * (strip + gap);
  const o = strip + gap;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${size}" height="${size}">`;
  const rect = (x, y, w, h, c) =>
    `<rect x="${(x + 0.4).toFixed(2)}" y="${(y + 0.4).toFixed(2)}" width="${(w - 0.8).toFixed(2)}" height="${(h - 0.8).toFixed(2)}" rx="1.2" fill="${HEX[c]}"/>`;
  s += `<rect x="${o - 0.6}" y="${o - 0.6}" width="${n * cell + 1.2}" height="${n * cell + 1.2}" rx="1.5" fill="#0b0d12"/>`;
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++) s += rect(o + c * cell, o + r * cell, cell, cell, col.U[r * n + c]);
  for (let c = 0; c < n; c++) {
    s += rect(o + c * cell, o + n * cell + gap, cell, strip, col.F[c]);
    s += rect(o + c * cell, 0, cell, strip, col.B[n - 1 - c]);
  }
  for (let r = 0; r < n; r++) {
    s += rect(0, o + r * cell, strip, cell, col.L[r]);
    s += rect(o + n * cell + gap, o + r * cell, strip, cell, col.R[n - 1 - r]);
  }
  return s + '</svg>';
}

// Hình chiếu isometric thấy 3 mặt U, F, R
export function isoSVG(model, maskType, size = 96) {
  const n = model.n;
  const mask = CubeModel.mask(maskType, model);
  const col = model.colors(mask);
  const P = (x, y, z) => [(x - z) * 0.866, (x + z) * 0.5 - y];
  const ext = n + 0.2;
  const W = ext * 0.866 * 2 + 1, H = ext * 2 + 1;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-W / 2} ${-H / 2 - 0.2} ${W} ${H + 0.4}" width="${size}" height="${size}">`;
  // nền thân khối
  const hh = n / 2;
  const bg = [P(-hh, hh, -hh), P(hh, hh, -hh), P(hh, -hh, -hh), P(hh, -hh, hh), P(-hh, -hh, hh), P(-hh, hh, hh)];
  s += `<polygon points="${bg.map((p) => p.map((v) => v.toFixed(3)).join(',')).join(' ')}" fill="#0b0d12"/>`;
  const k = 0.5; // toạ độ nhân đôi → đơn vị
  const g = 0.86;
  const face = (f, nrm, tA, tB) => {
    for (let r = 0; r < n; r++)
      for (let c = 0; c < n; c++) {
        const fp = model.faceletPos(f, r, c);
        const ctr = fp.p.map((v, i) => (v + nrm[i]) * k);
        const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => {
          const q = ctr.map((v, i) => v + (tA[i] * a + tB[i] * b) * k * g);
          return P(q[0], q[1], q[2]);
        });
        s += `<polygon points="${pts.map((p) => p.map((v) => v.toFixed(3)).join(',')).join(' ')}" fill="${HEX[col[f][r * n + c]]}" stroke="#0b0d12" stroke-width="0.04" stroke-linejoin="round"/>`;
      }
  };
  face('U', [0, 1, 0], [1, 0, 0], [0, 0, 1]);
  face('F', [0, 0, 1], [1, 0, 0], [0, 1, 0]);
  face('R', [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  return s + '</svg>';
}

export function caseSVG(item, size) {
  const n = item.n || 3;
  const model = caseModel(n, item.alg, item.setup);
  return item.view === 'top' ? topSVG(model, item.mask, size) : isoSVG(model, item.mask, size);
}
