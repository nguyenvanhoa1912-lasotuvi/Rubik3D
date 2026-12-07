// Web Worker chạy bộ giải Kociemba hai pha (thư viện cubejs, MIT) để không làm đứng giao diện.
importScripts('lib/cube.js', 'lib/solve.js');

let ready = false;
function init() {
  if (!ready) { Cube.initSolver(); ready = true; }
}

function parity(perm) {
  let p = 0;
  const a = perm.slice();
  for (let i = 0; i < a.length; i++)
    while (a[i] !== i) { const j = a[i]; [a[i], a[j]] = [a[j], a[i]]; p ^= 1; }
  return p;
}

function validate(facelets) {
  if (!/^[URFDLB]{54}$/.test(facelets)) return 'Màu chưa hợp lệ (thiếu hoặc tâm trùng màu).';
  for (const f of 'URFDLB') if (facelets.split(f).length - 1 !== 9) return 'Mỗi màu phải có đúng 9 ô.';
  const c = Cube.fromString(facelets);
  if (c.asString() !== facelets) return 'Có mảnh góc/cạnh mang tổ hợp màu không tồn tại — kiểm tra lại các ô vừa tô.';
  const cp = c.cp, ep = c.ep;
  const okPerm = (a, n) => a.length === n && new Set(a).size === n && a.every((v) => v >= 0 && v < n);
  if (!okPerm(cp, 8)) return 'Có góc không tồn tại trên khối thật — kiểm tra lại màu các ô góc.';
  if (!okPerm(ep, 12)) return 'Có cạnh không tồn tại trên khối thật — kiểm tra lại màu các ô cạnh.';
  if (c.co.reduce((s, v) => s + v, 0) % 3 !== 0) return 'Một góc bị xoay sai (khối đã bị tháo lắp?).';
  if (c.eo.reduce((s, v) => s + v, 0) % 2 !== 0) return 'Một cạnh bị lật sai (khối đã bị tháo lắp?).';
  if (parity(cp) !== parity(ep)) return 'Hai mảnh bị tráo đổi — trạng thái này không giải được.';
  return null;
}

onmessage = (e) => {
  const { id, type, facelets } = e.data;
  try {
    if (type === 'init') { init(); postMessage({ id, type: 'ready' }); return; }
    if (type === 'scramble') {
      // Mã xáo "random-state" chuẩn WCA: tạo trạng thái ngẫu nhiên đều, giải nó, đảo ngược lời giải
      init();
      let sol = '';
      while (!sol.trim()) sol = Cube.random().solve();
      const scr = sol.trim().split(/\s+/).reverse().map((t) => (t.endsWith("'") ? t.slice(0, -1) : t.endsWith('2') ? t : t + "'")).join(' ');
      postMessage({ id, scramble: scr });
      return;
    }
    if (type === 'validate') { postMessage({ id, error: validate(facelets) }); return; }
    if (type === 'solve') {
      const err = validate(facelets);
      if (err) { postMessage({ id, error: err }); return; }
      const wasReady = ready;
      init();
      if (!wasReady) postMessage({ id: -1, type: 'ready' });
      const sol = Cube.fromString(facelets).solve();
      postMessage({ id, solution: sol });
    }
  } catch (ex) {
    postMessage({ id, error: 'Lỗi bộ giải: ' + (ex && ex.message ? ex.message : ex) });
  }
};
