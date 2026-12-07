// Hiển thị 3D khối Rubik bằng three.js: hoạt ảnh xoay tầng, vuốt để xoay, kéo nền để đổi góc nhìn.
import * as THREE from './three.module.min.js';
import { CubeModel } from './cube-model.js';

export const COLOR_HEX = {
  W: 0xf4f6f8, Y: 0xffd21f, G: 0x00a651, B: 0x1a5fd8,
  R: 0xd71f30, O: 0xff7a12, X: 0x3b414d,
};

function roundedRectShape(w, r) {
  const s = new THREE.Shape();
  const h = w / 2;
  s.moveTo(-h + r, -h);
  s.lineTo(h - r, -h); s.quadraticCurveTo(h, -h, h, -h + r);
  s.lineTo(h, h - r); s.quadraticCurveTo(h, h, h - r, h);
  s.lineTo(-h + r, h); s.quadraticCurveTo(-h, h, -h, h - r);
  s.lineTo(-h, -h + r); s.quadraticCurveTo(-h, -h, -h + r, -h);
  return s;
}

const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const AXES = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)];

export class CubeView {
  constructor(el) {
    this.el = el;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.domElement.style.touchAction = 'none';
    el.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(34, 1, 0.1, 200);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x2a3140, 1.9));
    const d1 = new THREE.DirectionalLight(0xffffff, 1.5); d1.position.set(5, 9, 7); this.scene.add(d1);
    const d2 = new THREE.DirectionalLight(0xb8c8ff, 0.5); d2.position.set(-7, -4, -5); this.scene.add(d2);

    this.root = new THREE.Group(); this.scene.add(this.root);
    this.pivot = new THREE.Group(); this.root.add(this.pivot);

    this.mats = {};
    for (const k in COLOR_HEX) this.mats[k] = new THREE.MeshStandardMaterial({ color: COLOR_HEX[k], roughness: 0.32, metalness: 0.02 });
    this.bodyMat = new THREE.MeshStandardMaterial({ color: 0x0d0f14, roughness: 0.55, metalness: 0.1 });
    this.bodyGeo = new THREE.BoxGeometry(0.98, 0.98, 0.98);
    this.stickerGeo = new THREE.ShapeGeometry(roundedRectShape(0.84, 0.12), 3);

    this.theta = 0.62; this.phi = 0.98;
    this.queue = []; this.anim = null;
    this.duration = 190;
    this.maskFn = null;
    this.interactive = true;
    this.onUserTurn = null;
    this.onMoveDone = null;
    this.dirty = true;
    this.raycaster = new THREE.Raycaster();

    this._bindPointer();
    this._ro = new ResizeObserver(() => this.resize());
    this._ro.observe(el);
    this.resize();
    const loop = (t) => {
      this._tick(t);
      if (this.dirty) { this.renderer.render(this.scene, this.camera); this.dirty = false; }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  setModel(model, maskType) {
    this.finishAll();
    this.model = model;
    this.setMask(maskType);
    if (!this.slots || this.builtN !== model.n) this._build(model.n);
    this.sync();
    this.resize();
  }

  setMask(maskType) {
    this.maskType = maskType || null;
    this.maskFn = this.model ? CubeModel.mask(maskType, this.model) : null;
    if (this.slots) this.sync();
  }

  _build(n) {
    for (const s of this.slots || []) this.root.remove(s.group);
    this.slots = [];
    this.pickables = [];
    this.builtN = n;
    const m = n - 1;
    const tmp = new CubeModel(n);
    for (const c of tmp.cubies) {
      const g = new THREE.Group();
      g.position.set(c.home[0] / 2, c.home[1] / 2, c.home[2] / 2);
      const body = new THREE.Mesh(this.bodyGeo, this.bodyMat);
      g.add(body);
      const slot = { group: g, home: c.home.slice(), stickers: {} };
      body.userData.slot = slot;
      this.pickables.push(body);
      for (const st of c.s) {
        const mesh = new THREE.Mesh(this.stickerGeo, this.mats.X);
        const nv = new THREE.Vector3(...st.n);
        mesh.position.copy(nv.clone().multiplyScalar(0.492));
        mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), nv);
        mesh.userData.slot = slot;
        g.add(mesh);
        slot.stickers[st.n.join(',')] = mesh;
        this.pickables.push(mesh);
      }
      this.root.add(g);
      this.slots.push(slot);
    }
    void m;
    this.dirty = true;
  }

  sync() {
    if (!this.model || !this.slots) return;
    const byPos = new Map();
    for (const c of this.model.cubies) byPos.set(c.p.join(','), c);
    for (const slot of this.slots) {
      const c = byPos.get(slot.home.join(','));
      if (!c) continue;
      for (const st of c.s) {
        const mesh = slot.stickers[st.n.join(',')];
        if (!mesh) continue;
        const col = this.maskFn ? this.maskFn(c, st, this.model) : st.c;
        mesh.material = this.mats[col] || this.mats.X;
      }
    }
    this.dirty = true;
  }

  // ---- Hoạt ảnh ----
  enqueue(spec, opts = {}) {
    return new Promise((resolve) => {
      this.queue.push({ spec, resolve, duration: opts.duration ?? this.duration, user: !!opts.user });
    });
  }
  enqueueAll(specs, opts) {
    let p = Promise.resolve();
    for (const s of specs) p = this.enqueue(s, opts);
    return p;
  }
  get busy() { return !!this.anim || this.queue.length > 0; }

  applyInstant(specs) {
    this.finishAll();
    for (const s of specs) this.model.applySpec(s);
    this.sync();
  }

  // hoàn tất ngay mọi hoạt ảnh đang chờ
  finishAll() {
    if (this.anim) this._endAnim();
    while (this.queue.length) {
      const it = this.queue.shift();
      this.model && this.model.applySpec(it.spec);
      it.resolve();
      this.onMoveDone && this.onMoveDone(it.spec, it.user);
    }
    this.sync();
  }

  clearQueue() {
    const q = this.queue; this.queue = [];
    q.forEach((it) => it.resolve('cancelled'));
  }

  _startNext(now) {
    const it = this.queue.shift();
    if (!it) return;
    const { spec } = it;
    if (!it.duration || it.duration <= 0) {
      this.model.applySpec(spec); this.sync(); it.resolve();
      this.onMoveDone && this.onMoveDone(spec, it.user);
      return this._startNext(now);
    }
    const moving = this.slots.filter((s) => spec.layers.includes(s.home[spec.axis]));
    this.pivot.rotation.set(0, 0, 0);
    this.pivot.updateMatrixWorld();
    for (const s of moving) this.pivot.attach(s.group);
    const dur = it.duration * (Math.abs(spec.quarters) === 2 ? 1.45 : 1);
    this.anim = { it, moving, start: now, dur, target: (spec.quarters * Math.PI) / 2 };
  }

  _endAnim() {
    const { it, moving } = this.anim;
    this.anim = null;
    this.model.applySpec(it.spec);
    for (const s of moving) {
      this.root.attach(s.group);
      s.group.position.set(s.home[0] / 2, s.home[1] / 2, s.home[2] / 2);
      s.group.rotation.set(0, 0, 0);
    }
    this.pivot.rotation.set(0, 0, 0);
    this.sync();
    it.resolve();
    this.onMoveDone && this.onMoveDone(it.spec, it.user);
  }

  _tick(now) {
    if (!this.anim && this.queue.length) this._startNext(now);
    if (this.anim) {
      const a = this.anim;
      const t = Math.min(1, (now - a.start) / a.dur);
      const ax = a.it.spec.axis;
      this.pivot.rotation.set(0, 0, 0);
      this.pivot.setRotationFromAxisAngle(AXES[ax], a.target * ease(t));
      this.dirty = true;
      if (t >= 1) {
        this._endAnim();
        if (this.queue.length) this._startNext(now);
      }
    }
  }

  // ---- Camera ----
  resize() {
    const w = this.el.clientWidth || 1, h = this.el.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.camera.aspect = w / h;
    const n = this.builtN || 3;
    const radius = n * 0.5 * Math.sqrt(3) * 1.04;
    const v = THREE.MathUtils.degToRad(this.camera.fov);
    const hf = 2 * Math.atan(Math.tan(v / 2) * this.camera.aspect);
    const f = Math.min(v, hf);
    this.dist = (radius / Math.sin(f / 2)) * 1.06;
    this.camera.updateProjectionMatrix();
    this._placeCamera();
  }

  _placeCamera() {
    const { theta, phi, dist } = this;
    this.camera.position.set(dist * Math.sin(phi) * Math.sin(theta), dist * Math.cos(phi), dist * Math.sin(phi) * Math.cos(theta));
    this.camera.lookAt(0, 0, 0);
    this.dirty = true;
  }

  resetView() { this.theta = 0.62; this.phi = 0.98; this._placeCamera(); }

  // ---- Cảm ứng ----
  _bindPointer() {
    const el = this.renderer.domElement;
    let st = null;
    const ndc = (e) => {
      const r = el.getBoundingClientRect();
      return new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    };
    el.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary) return;
      el.setPointerCapture(e.pointerId);
      st = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, mode: 'orbit' };
      if (this.interactive && this.slots) {
        this.raycaster.setFromCamera(ndc(e), this.camera);
        const hits = this.raycaster.intersectObjects(this.pickables, false);
        if (hits.length) {
          const h = hits[0];
          const nrm = h.face.normal.clone().transformDirection(h.object.matrixWorld);
          const ax = [Math.abs(nrm.x), Math.abs(nrm.y), Math.abs(nrm.z)];
          const na = ax.indexOf(Math.max(...ax));
          const sign = Math.sign([nrm.x, nrm.y, nrm.z][na]);
          const slot = h.object.userData.slot;
          // chỉ chấp nhận khi chạm đúng mặt ngoài của khối
          const m = this.builtN - 1;
          if (slot.home[na] === sign * m) st = { ...st, mode: 'turn', point: h.point.clone(), na, sign, slot };
        }
      }
    });
    el.addEventListener('pointermove', (e) => {
      if (!st || !e.isPrimary) return;
      if (st.mode === 'orbit') {
        const dx = e.clientX - st.lx, dy = e.clientY - st.ly;
        this.theta -= dx * 0.0085;
        this.phi = Math.min(Math.PI - 0.12, Math.max(0.12, this.phi - dy * 0.0085));
        this._placeCamera();
      } else if (st.mode === 'turn') {
        const dx = e.clientX - st.x, dy = e.clientY - st.y;
        if (Math.hypot(dx, dy) > 14) {
          this._decideTurn(st, dx, dy);
          st.mode = 'done';
        }
      }
      st.lx = e.clientX; st.ly = e.clientY;
    });
    const end = () => { st = null; };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  }

  _toScreen(v) {
    const p = v.clone().project(this.camera);
    const r = this.renderer.domElement.getBoundingClientRect();
    return new THREE.Vector2(((p.x + 1) / 2) * r.width, ((1 - p.y) / 2) * r.height);
  }

  _decideTurn(st, dx, dy) {
    const drag = new THREE.Vector2(dx, dy).normalize();
    const p0 = this._toScreen(st.point);
    let best = null;
    for (let a = 0; a < 3; a++) {
      if (a === st.na) continue;
      const t = AXES[a].clone();
      const p1 = this._toScreen(st.point.clone().add(t.clone().multiplyScalar(0.6)));
      const sv = p1.sub(p0);
      const len = sv.length();
      if (len < 1e-3) continue;
      const score = drag.dot(sv.divideScalar(len));
      if (!best || Math.abs(score) > Math.abs(best.score)) best = { a, score };
    }
    if (!best) return;
    const n = AXES[st.na].clone().multiplyScalar(st.sign);
    const t = AXES[best.a].clone().multiplyScalar(Math.sign(best.score));
    const w = new THREE.Vector3().crossVectors(n, t);
    const wa = [Math.abs(w.x), Math.abs(w.y), Math.abs(w.z)];
    const axis = wa.indexOf(Math.max(...wa));
    const q = Math.sign([w.x, w.y, w.z][axis]);
    const layer = st.slot.home[axis];
    const spec = { axis, layers: [layer], quarters: q };
    if (this.onUserTurn) this.onUserTurn(spec);
  }
}
