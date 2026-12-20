'use strict';
// 3Dキューブ: 純粋なモデル(CubeModel) と CSS 3D 描画(Cube3D)
// 座標系は CSS と同じ: x=右, y=下, z=手前。 U=y-1, D=y+1, F=z+1, B=z-1, R=x+1, L=x-1
(function (root) {
  const FACES = ['U', 'R', 'F', 'D', 'L', 'B'];
  const NORMAL = { U: [0, -1, 0], D: [0, 1, 0], R: [1, 0, 0], L: [-1, 0, 0], F: [0, 0, 1], B: [0, 0, -1] };
  const SIGN = 1; // 時計回り(外から見て)に対応する回転の向き
  const I3 = () => [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const mulMV = (m, v) => [0, 1, 2].map((i) => m[i][0] * v[0] + m[i][1] * v[1] + m[i][2] * v[2]);
  const mulMM = (a, b) => [0, 1, 2].map((i) => [0, 1, 2].map((j) => a[i][0] * b[0][j] + a[i][1] * b[1][j] + a[i][2] * b[2][j]));
  const eq = (a, b) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
  function rotMat(n, theta) {
    const c = Math.cos(theta), s = Math.sin(theta), [x, y, z] = n, t = 1 - c;
    return [[t * x * x + c, t * x * y - s * z, t * x * z + s * y],
            [t * x * y + s * z, t * y * y + c, t * y * z - s * x],
            [t * x * z - s * y, t * y * z + s * x, t * z * z + c]];
  }
  // facelet文字列の index → 初期位置と法線 (Kociemba順 U R F D L B, 各面 左上から行優先)
  function stickerOf(idx) {
    const f = FACES[Math.floor(idx / 9)], k = idx % 9, r = Math.floor(k / 3), c = k % 3;
    switch (f) {
      case 'U': return { p: [c - 1, -1, r - 1], n: NORMAL.U };
      case 'R': return { p: [1, r - 1, 1 - c], n: NORMAL.R };
      case 'F': return { p: [c - 1, r - 1, 1], n: NORMAL.F };
      case 'D': return { p: [c - 1, 1, 1 - r], n: NORMAL.D };
      case 'L': return { p: [-1, r - 1, c - 1], n: NORMAL.L };
      default:  return { p: [1 - c, r - 1, -1], n: NORMAL.B };
    }
  }
  function parseMove(m) {
    return { face: m[0], q: m[1] === '2' ? 2 : m[1] === "'" ? -1 : 1 };
  }

  class CubeModel {
    constructor() {
      this.cubies = [];
      for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++)
        this.cubies.push({ p: [x, y, z], R: I3(), col: {} }); // col: 初期ローカル法線キー → 色
    }
    cubieAt(p) { return this.cubies.find((c) => eq(c.p, p)); }
    setFacelets(str) {
      this.cubies.forEach((c) => { c.p = c.p0 = c.p0 || c.p.slice(); c.p = c.p0.slice(); c.R = I3(); c.col = {}; });
      for (let i = 0; i < 54; i++) {
        const { p, n } = stickerOf(i);
        this.cubieAt(p).col[n.join(',')] = str[i];
      }
    }
    layer(face) { const n = NORMAL[face]; return this.cubies.filter((c) => c.p[0] * n[0] + c.p[1] * n[1] + c.p[2] * n[2] === 1); }
    rotation(face, q, frac = 1) { return rotMat(NORMAL[face], SIGN * q * frac * Math.PI / 2); }
    apply(move) {
      const { face, q } = parseMove(move), A = this.rotation(face, q).map((r) => r.map(Math.round));
      this.layer(face).forEach((c) => { c.p = mulMV(A, c.p); c.R = mulMM(A, c.R); });
    }
    asFacelets() {
      let out = '';
      for (let i = 0; i < 54; i++) {
        const { p, n } = stickerOf(i), c = this.cubieAt(p);
        let color = '?';
        for (const key in c.col) { const l = key.split(',').map(Number); if (eq(mulMV(c.R, l), n)) color = c.col[key]; }
        out += color;
      }
      return out;
    }
  }

  // ---------- DOM 描画 ----------
  const S = 56; // 1キュービーの一辺(px)
  const LOCAL_FACE_TF = {
    '0,0,1': 'translateZ(S)', '0,0,-1': 'rotateY(180deg) translateZ(S)',
    '1,0,0': 'rotateY(90deg) translateZ(S)', '-1,0,0': 'rotateY(-90deg) translateZ(S)',
    '0,-1,0': 'rotateX(90deg) translateZ(S)', '0,1,0': 'rotateX(-90deg) translateZ(S)',
  };
  const JP = { U: '上', D: '下', F: '前', B: '後', L: '左', R: '右' };
  class Cube3D {
    constructor(host, colors) {
      this.colors = colors; this.model = new CubeModel(); this.busy = false;
      this.rx = -26; this.ry = -38;
      host.innerHTML = '';
      this.scene = document.createElement('div'); this.scene.className = 'c3-scene';
      this.world = document.createElement('div'); this.world.className = 'c3-world';
      this.scene.appendChild(this.world); host.appendChild(this.scene);
      this.els = this.model.cubies.map((c) => {
        const el = document.createElement('div'); el.className = 'c3-cubie';
        c.faces = {};
        for (const key in LOCAL_FACE_TF) {
          const f = document.createElement('div'); f.className = 'c3-face';
          f.style.transform = LOCAL_FACE_TF[key].replace('S', S / 2 + 'px');
          const st = document.createElement('div'); st.className = 'c3-st'; f.appendChild(st);
          el.appendChild(f); c.faces[key] = st;
        }
        this.world.appendChild(el); return el;
      });
      this.setFacelets('UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB');
      this.bindDrag();
      this.applyView();
    }
    applyView() { this.world.style.transform = `rotateX(${this.rx}deg) rotateY(${this.ry}deg)`; }
    setView(rx, ry) { this.rx = rx; this.ry = ry; this.applyView(); }
    resetView() { this.rx = -26; this.ry = -38; this.applyView(); }
    bindDrag() {
      let d = null;
      this.scene.addEventListener('pointerdown', (e) => { d = [e.clientX, e.clientY]; this.scene.setPointerCapture(e.pointerId); });
      this.scene.addEventListener('pointermove', (e) => {
        if (!d) return;
        this.ry += (e.clientX - d[0]) * 0.6; this.rx = Math.max(-90, Math.min(90, this.rx - (e.clientY - d[1]) * 0.6));
        d = [e.clientX, e.clientY]; this.applyView();
      });
      let start = null, startTarget = null;
      this.scene.addEventListener('pointerdown', (e) => { start = [e.clientX, e.clientY]; startTarget = e.target; });
      this.scene.addEventListener('pointerup', (e) => {
        if (!start || !this.onTap) return;
        if (Math.hypot(e.clientX - start[0], e.clientY - start[1]) < 6) {
          let st = startTarget && startTarget.closest && startTarget.closest('.c3-st');
          if (!st || st.dataset.idx === undefined) st = (document.elementsFromPoint(e.clientX, e.clientY).find((n) => n.classList && n.classList.contains('c3-st') && n.dataset.idx !== undefined)) || null;
          if (st && st.dataset.idx !== undefined) this.onTap(+st.dataset.idx);
        }
        start = null;
      });
      const up = () => { d = null; };
      this.scene.addEventListener('pointerup', up); this.scene.addEventListener('pointercancel', up);
    }
    setFacelets(str) {
      this.model.setFacelets(str);
      this.model.cubies.forEach((c) => {
        for (const key in c.faces) {
          const col = c.col[key], st = c.faces[key];
          st.style.background = col ? this.colors[col] : 'transparent';
          st.textContent = '';
          st.className = 'c3-st' + (col ? '' : ' inner');
        }
      });
      // 中心キューブに面の名前を表示
      for (let i = 0; i < 54; i++) {
        const { p, n } = stickerOf(i);
        this.model.cubieAt(p).faces[n.join(',')].dataset.idx = i;
      }
      FACES.forEach((f) => {
        const n = NORMAL[f], c = this.model.cubieAt(n);
        const st = c.faces[n.join(',')]; st.textContent = JP[f];
      });
      this.render();
    }
    render(layer, A) {
      this.model.cubies.forEach((c, i) => {
        let R = c.R, p = c.p.map((v) => v * S);
        if (layer && layer.includes(c)) { R = mulMM(A, R); p = mulMV(A, p); }
        this.els[i].style.transform = `matrix3d(${R[0][0]},${R[1][0]},${R[2][0]},0,${R[0][1]},${R[1][1]},${R[2][1]},0,${R[0][2]},${R[1][2]},${R[2][2]},0,${p[0]},${p[1]},${p[2]},1)`;
      });
    }
    // アニメーション付きで1手回す。 返り値: Promise
    move(m, ms = 500) {
      const { face, q } = parseMove(m), layer = this.model.layer(face);
      return new Promise((resolve) => {
        if (ms <= 0) { this.model.apply(m); this.render(); return resolve(); }
        const t0 = performance.now();
        const frame = (now) => {
          const t = Math.min(1, (now - t0) / (ms * (Math.abs(q) === 2 ? 1.5 : 1)));
          const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
          this.render(layer, this.model.rotation(face, q, e));
          if (t < 1) this._raf = requestAnimationFrame(frame);
          else { this.model.apply(m); this.render(); resolve(); }
        };
        this._raf = requestAnimationFrame(frame);
      });
    }
    cancel() { if (this._raf) cancelAnimationFrame(this._raf); }
  }
  root.CubeModel = CubeModel; root.Cube3D = Cube3D;
  if (typeof module !== 'undefined') module.exports = { CubeModel };
})(typeof window !== 'undefined' ? window : globalThis);
