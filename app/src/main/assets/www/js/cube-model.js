// Mô hình logic khối Rubik N×N (không phụ thuộc DOM) — dùng chung cho 3D, hình minh họa và kiểm thử.
// Toạ độ "nhân đôi": mỗi cubie có toạ độ trong {-(N-1), -(N-3), ..., N-1}.
// Trục: x = phải (R), y = trên (U), z = trước (F).

export const FACES = ['U', 'R', 'F', 'D', 'L', 'B'];
export const NORMALS = {
  U: [0, 1, 0], R: [1, 0, 0], F: [0, 0, 1],
  D: [0, -1, 0], L: [-1, 0, 0], B: [0, 0, -1],
};
// Quy ước màu: Vàng trên, Trắng dưới, Xanh lá trước (chuẩn CFOP "trắng dưới").
export const DEFAULT_SCHEME = { U: 'Y', D: 'W', F: 'G', B: 'B', R: 'O', L: 'R' };

const FACE_DEF = { R: [0, 1], L: [0, -1], U: [1, 1], D: [1, -1], F: [2, 1], B: [2, -1] };

export function rot(v, axis, q) {
  let [x, y, z] = v;
  q = ((q % 4) + 4) % 4;
  for (let i = 0; i < q; i++) {
    if (axis === 0) [y, z] = [-z, y];
    else if (axis === 1) [x, z] = [z, -x];
    else [x, y] = [-y, x];
  }
  return [x, y, z];
}

const MOVE_RE = /^(\d*)([URFDLBurfdlbMESxyz])(w?)(\d*)('?)$/;

export function tokenize(str) {
  return String(str || '')
    .replace(/[’`´]/g, "'")
    .replace(/[()\[\]{}]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

export function parseMove(t) {
  t = t.replace(/[’`´]/g, "'");
  const m = MOVE_RE.exec(t);
  if (!m) throw new Error('Ký hiệu không hợp lệ: ' + t);
  const [, pre, f, w, num, pr] = m;
  let q = num ? parseInt(num, 10) : 1;
  if (pr) q = -q;
  return { f, w: !!w, pre: pre ? parseInt(pre, 10) : 0, q, t };
}

// Chuyển 1 nước đi thành spec {axis, layers[], quarters} (quarters dương = +90° quanh trục dương).
export function moveSpec(mv, n) {
  if (typeof mv === 'string') mv = parseMove(mv);
  const m = n - 1;
  const all = [];
  for (let i = 0; i < n; i++) all.push(-m + 2 * i);
  let axis, layers, cw;
  const f = mv.f;
  if ('xyz'.includes(f)) {
    axis = 'xyz'.indexOf(f); layers = all; cw = -1;
  } else if ('MES'.includes(f)) {
    axis = { M: 0, E: 1, S: 2 }[f];
    layers = all.filter((v) => Math.abs(v) !== m);
    cw = f === 'S' ? -1 : 1;
  } else {
    const lower = f !== f.toUpperCase();
    const [ax, side] = FACE_DEF[f.toUpperCase()];
    axis = ax; cw = -side;
    if (mv.pre && !mv.w && !lower) {
      layers = [side * (m - 2 * (mv.pre - 1))];
    } else {
      let depth = mv.w || lower ? 2 : 1;
      if (mv.pre && mv.w) depth = mv.pre;
      layers = [];
      for (let d = 0; d < Math.min(depth, n); d++) layers.push(side * (m - 2 * d));
    }
  }
  return { axis, layers, quarters: mv.q * cw, label: mv.t };
}

export function invertSpec(s) {
  return { axis: s.axis, layers: s.layers.slice(), quarters: -s.quarters, label: invertToken(s.label) };
}

export function invertToken(t) {
  if (!t) return t;
  if (t.endsWith("'")) return t.slice(0, -1);
  if (/2$/.test(t)) return t; // nửa vòng: nghịch đảo là chính nó
  return t + "'";
}

export function invertAlg(str) {
  return tokenize(str).reverse().map(invertToken).join(' ');
}

// Đặt tên ký hiệu cho 1 spec (dùng khi người chơi vuốt tay).
export function specLabel(s, n) {
  const m = n - 1;
  const L = s.layers.slice().sort((a, b) => a - b);
  const suffix = (count) => {
    count = ((count % 4) + 4) % 4;
    return count === 1 ? '' : count === 2 ? '2' : "'";
  };
  const AX = [['R', 'L'], ['U', 'D'], ['F', 'B']];
  if (L.length === n) return 'xyz'[s.axis] + suffix(-s.quarters);
  if (L.length === 1) {
    const v = L[0];
    if (Math.abs(v) === m) {
      const side = v > 0 ? 1 : -1;
      return AX[s.axis][side > 0 ? 0 : 1] + suffix(s.quarters * -side);
    }
    if (n === 3 && v === 0) {
      const name = 'MES'[s.axis];
      const cw = name === 'S' ? -1 : 1;
      return name + suffix(s.quarters * cw);
    }
    const side = v > 0 ? 1 : -1;
    const depth = (m - Math.abs(v)) / 2 + 1;
    return depth + AX[s.axis][side > 0 ? 0 : 1] + suffix(s.quarters * -side);
  }
  // nhiều tầng liền kề từ mặt ngoài: Rw, 3Rw...
  const side = L[L.length - 1] === m ? 1 : L[0] === -m ? -1 : 0;
  if (side) {
    const face = AX[s.axis][side > 0 ? 0 : 1];
    const depth = L.length;
    return (depth > 2 ? depth : '') + face + 'w' + suffix(s.quarters * -side);
  }
  if (n === 4 && L.length === 2 && L[0] === -1 && L[1] === 1) {
    const name = 'MES'[s.axis];
    const cw = name === 'S' ? -1 : 1;
    return name + suffix(s.quarters * cw);
  }
  return '?';
}

export class CubeModel {
  constructor(n = 3, scheme = DEFAULT_SCHEME) {
    this.n = n;
    this.scheme = { ...scheme };
    this.reset();
  }
  get max() { return this.n - 1; }

  reset() {
    const n = this.n, m = n - 1;
    this.cubies = [];
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++)
        for (let k = 0; k < n; k++) {
          const p = [-m + 2 * i, -m + 2 * j, -m + 2 * k];
          if (n > 1 && Math.max(Math.abs(p[0]), Math.abs(p[1]), Math.abs(p[2])) !== m) continue;
          const s = [];
          for (const f of FACES) {
            const nv = NORMALS[f];
            const ax = nv.findIndex((a) => a !== 0);
            if (p[ax] === nv[ax] * m) s.push({ n: nv.slice(), c: this.scheme[f], home: f });
          }
          this.cubies.push({ home: p.slice(), p, s });
        }
    return this;
  }

  clone() {
    const c = new CubeModel(this.n, this.scheme);
    c.cubies = this.cubies.map((q) => ({
      home: q.home.slice(), p: q.p.slice(),
      s: q.s.map((st) => ({ n: st.n.slice(), c: st.c, home: st.home })),
    }));
    return c;
  }

  copyFrom(o) {
    this.n = o.n; this.scheme = { ...o.scheme };
    this.cubies = o.clone().cubies;
    return this;
  }

  applySpec(s) {
    const q = s.quarters;
    if (!q) return this;
    for (const c of this.cubies) {
      if (!s.layers.includes(c.p[s.axis])) continue;
      c.p = rot(c.p, s.axis, q);
      for (const st of c.s) st.n = rot(st.n, s.axis, q);
    }
    return this;
  }

  apply(alg) {
    for (const t of tokenize(alg)) this.applySpec(moveSpec(t, this.n));
    return this;
  }

  specs(alg) { return tokenize(alg).map((t) => moveSpec(t, this.n)); }

  faceletPos(face, r, c) {
    const m = this.max, v = (i) => -m + 2 * i;
    switch (face) {
      case 'U': return { p: [v(c), m, v(r)], n: [0, 1, 0] };
      case 'R': return { p: [m, -v(r), -v(c)], n: [1, 0, 0] };
      case 'F': return { p: [v(c), -v(r), m], n: [0, 0, 1] };
      case 'D': return { p: [v(c), -m, -v(r)], n: [0, -1, 0] };
      case 'L': return { p: [-m, -v(r), v(c)], n: [-1, 0, 0] };
      case 'B': return { p: [-v(c), -v(r), -m], n: [0, 0, -1] };
    }
    return null;
  }

  stickerMap() {
    const map = new Map();
    for (const c of this.cubies)
      for (const st of c.s) map.set(c.p.join(',') + '|' + st.n.join(','), { cubie: c, st });
    return map;
  }

  // Trả về {U:[...], R:[...], ...} mỗi mặt N*N mã màu theo thứ tự hàng → cột.
  colors(mask) {
    const map = this.stickerMap();
    const out = {};
    for (const f of FACES) {
      const arr = [];
      for (let r = 0; r < this.n; r++)
        for (let c = 0; c < this.n; c++) {
          const fp = this.faceletPos(f, r, c);
          const e = map.get(fp.p.join(',') + '|' + fp.n.join(','));
          arr.push(e ? (mask ? mask(e.cubie, e.st, this) : e.st.c) : 'X');
        }
      out[f] = arr;
    }
    return out;
  }

  setColors(colors) {
    const map = this.stickerMap();
    for (const f of FACES)
      for (let r = 0; r < this.n; r++)
        for (let c = 0; c < this.n; c++) {
          const fp = this.faceletPos(f, r, c);
          const e = map.get(fp.p.join(',') + '|' + fp.n.join(','));
          if (e) e.st.c = colors[f][r * this.n + c];
        }
    return this;
  }

  isSolved() {
    const col = this.colors();
    return FACES.every((f) => col[f].every((x) => x === col[f][0]));
  }

  isSolvedUpToAUF() {
    if (this.isSolved()) return true;
    for (const t of ['U', 'U2', "U'"]) {
      const c = this.clone().apply(t);
      if (c.isSolved()) return true;
    }
    return false;
  }

  // Chuỗi facelet cho bộ giải Kociemba (chỉ 3×3) — thứ tự URFDLB.
  toFaceletString() {
    if (this.n !== 3) throw new Error('Chỉ hỗ trợ 3×3');
    const col = this.colors();
    const letter = {};
    for (const f of FACES) letter[col[f][4]] = f;
    return FACES.map((f) => col[f].map((c) => letter[c] || '?').join('')).join('');
  }

  // Mặt nạ hiển thị (làm xám các sticker không liên quan)
  static mask(type, model) {
    if (!type || type === 'none') return null;
    const m = model.max;
    const Ucol = model.scheme.U;
    if (type === 'oll')
      return (cubie, st) => (cubie.p[1] === m && st.c !== Ucol ? 'X' : st.c);
    if (type === 'f2l') {
      const keep = [[m, -m, m].join(','), [m, 0, m].join(',')];
      return (cubie, st) => (cubie.p[1] === m && !keep.includes(cubie.home.join(',')) ? 'X' : st.c);
    }
    if (type === 'cross') {
      return (cubie, st) => {
        const h = cubie.home;
        const isDEdge = h[1] === -m && (Math.abs(h[0]) + Math.abs(h[2]) === m) && model.n === 3;
        const isCenter = Math.abs(h[0]) + Math.abs(h[1]) + Math.abs(h[2]) === m;
        return isDEdge || isCenter ? st.c : 'X';
      };
    }
    if (type === 'firstlayer') {
      return (cubie, st) => (cubie.home[1] === -m || Math.abs(cubie.home[0]) + Math.abs(cubie.home[1]) + Math.abs(cubie.home[2]) === m ? st.c : 'X');
    }
    if (type === 'f2lonly') {
      return (cubie, st) => (cubie.home[1] !== m ? st.c : 'X');
    }
    return null;
  }
}

// Trộn ngẫu nhiên (không lặp cùng trục liên tiếp)
export function randomScramble(n, len) {
  const faces = n === 2 ? ['R', 'U', 'F'] : ['R', 'L', 'U', 'D', 'F', 'B'];
  const axisOf = { R: 0, L: 0, U: 1, D: 1, F: 2, B: 2 };
  const mods = ['', "'", '2'];
  len = len || (n === 2 ? 11 : n === 3 ? 22 : 40);
  const out = [];
  let lastAxis = -1, lastFaces = [];
  while (out.length < len) {
    let f = faces[(Math.random() * faces.length) | 0];
    const ax = axisOf[f];
    if (ax === lastAxis && lastFaces.includes(f)) continue;
    if (ax !== lastAxis) lastFaces = [];
    lastAxis = ax; lastFaces.push(f);
    let tok = f;
    if (n >= 4 && Math.random() < 0.35) tok = f + 'w';
    out.push(tok + mods[(Math.random() * 3) | 0]);
  }
  return out.join(' ');
}

// Rút gọn chuỗi nước (gộp các nước liên tiếp cùng tầng)
export function simplifySpecs(specs) {
  const out = [];
  for (const s of specs) {
    const last = out[out.length - 1];
    if (last && last.axis === s.axis && last.layers.join() === s.layers.join()) {
      const q = (((last.quarters + s.quarters) % 4) + 4) % 4;
      out.pop();
      if (q) out.push({ axis: s.axis, layers: s.layers, quarters: q === 3 ? -1 : q });
    } else out.push({ ...s });
  }
  return out;
}
