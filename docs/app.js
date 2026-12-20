'use strict';
// ---------- 定数 ----------
const FACES = ['U', 'R', 'F', 'D', 'L', 'B'];            // facelet文字列の面順
const FACE_NAME = { U: '上', R: '右', F: '前', D: '下', L: '左', B: '奥' };
const COLORS = {                                          // 標準配色
  U: { css: '#f4f4f4', lab: [96, 0, 0] },
  R: { css: '#d62828', lab: [46, 68, 50] },
  F: { css: '#1faa59', lab: [62, -60, 40] },
  D: { css: '#f7d51d', lab: [86, -5, 82] },
  L: { css: '#ff8a1f', lab: [66, 40, 72] },
  B: { css: '#1f5fd6', lab: [42, 20, -68] },
};
const NET_POS = { U: [0, 1], L: [1, 0], F: [1, 1], R: [1, 2], B: [1, 3], D: [2, 1] };
const $ = (id) => document.getElementById(id);

// ---------- 状態 ----------
let state = solvedState();            // 54文字配列
let brush = 'U';
function solvedState() { return FACES.flatMap((f) => Array(9).fill(f)); }

// ---------- 展開図の描画 ----------
function renderNet(el, st, opts = {}) {
  el.innerHTML = '';
  for (const f of FACES) {
    const [r, c] = NET_POS[f];
    const face = document.createElement('div');
    face.className = 'face';
    face.style.gridRow = r + 1; face.style.gridColumn = c + 1;
    const fi = FACES.indexOf(f);
    for (let k = 0; k < 9; k++) {
      const i = fi * 9 + k;
      const b = document.createElement('button');
      b.className = 'st' + (k === 4 ? ' center' : '') + (opts.bad && opts.bad.has(i) ? ' bad' : '');
      b.style.background = COLORS[st[i]].css;
      b.setAttribute('aria-label', `${FACE_NAME[f]}面 ${k + 1}`);
      if (opts.editable) b.onclick = () => paint(i);
      face.appendChild(b);
    }
    el.appendChild(face);
  }
}

// 色を塗る。中心は6面で常に別色にするため、同じ色の別の中心があれば色を入れ替える
function paint(i) {
  if (i % 9 === 4) {
    const j = [4, 13, 22, 31, 40, 49].find((c) => c !== i && state[c] === brush);
    if (j !== undefined) state[j] = state[i];
  }
  state[i] = brush;
  update();
}
// 画面上の色 → ソルバー用の面記号(その色を中心に持つ面)
function toFaceString(st) {
  const map = {};
  FACES.forEach((f, fi) => { map[st[fi * 9 + 4]] = f; });
  return st.map((c) => map[c]).join('');
}
function faceColors(st) { return Object.fromEntries(FACES.map((f, fi) => [f, COLORS[st[fi * 9 + 4]].css])); }

function renderPalette() {
  const p = $('palette');
  p.innerHTML = '';
  for (const f of FACES) {
    const b = document.createElement('button');
    b.className = 'sw'; b.style.background = COLORS[f].css;
    b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', f === brush);
    b.setAttribute('aria-label', FACE_NAME[f] + 'の色');
    b.onclick = () => { brush = f; renderPalette(); };
    p.appendChild(b);
  }
}

// ---------- 検証 ----------
function validate(st) {
  const counts = {}; FACES.forEach((f) => (counts[f] = 0));
  st.forEach((c) => counts[c]++);
  const wrong = FACES.filter((f) => counts[f] !== 9);
  if (wrong.length) {
    return { ok: false, msg: '各色はちょうど9マスずつ必要です: ' + wrong.map((f) => `${FACE_NAME[f]}色=${counts[f]}個`).join(' / ') };
  }
  const s = toFaceString(st);
  let cube;
  try { cube = Cube.fromString(s); } catch (e) { return { ok: false, msg: '盤面を解釈できません' }; }
  const isPerm = (a, n) => new Set(a).size === n;
  if (!isPerm(cube.cp, 8) || !isPerm(cube.ep, 12) || cube.asString() !== s) {
    return { ok: false, msg: '存在しないパーツの組み合わせがあります（同じコーナー/エッジが重複、または色の誤り）。色を見直してください。' };
  }
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  const parity = (p) => { let n = 0; for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) if (p[i] > p[j]) n++; return n & 1; };
  if (sum(cube.co) % 3 !== 0) return { ok: false, msg: 'コーナーが1つだけ捻れています（実機では起こり得ない配置）。色の入力を見直してください。' };
  if (sum(cube.eo) % 2 !== 0) return { ok: false, msg: 'エッジが1つだけ反転しています（実機では起こり得ない配置）。色の入力を見直してください。' };
  if (parity(cube.cp) !== parity(cube.ep)) return { ok: false, msg: 'コーナーとエッジの入れ替わりの偶奇が合いません（2つだけ入れ替わった状態）。色の入力を見直してください。' };
  return { ok: true, cube };
}

function setStatus(msg, cls) { const s = $('status'); s.textContent = msg; s.className = 'status ' + (cls || ''); }

let inCube = null, backSide = false;
function refreshInput() {
  renderNet($('net'), state, { editable: true });
  if (!inCube) {
    inCube = new Cube3D($('inputCube'), Object.fromEntries(FACES.map((f) => [f, COLORS[f].css])));
    inCube.onTap = (i) => paint(i);
  }
  inCube.setFacelets(state.join(''));
}
function update() {
  refreshInput();
  const v = validate(state);
  if (v.ok) setStatus(isSolved(state) ? '✔ すでに揃っています' : '✔ 有効な盤面です。「解法を計算」を押してください。', 'ok');
  else setStatus('⚠ ' + v.msg, 'err');
  $('btnSolve').disabled = !v.ok || isSolved(state);
  clearResult();
}
const isSolved = (st) => toFaceString(st) === solvedState().join('');

// ---------- ソルバー(Web Worker) ----------
let worker = null, best = null;
function startWorker() {
  if (worker) worker.terminate();
  worker = new Worker('worker.js');
  return worker;
}
function solve() {
  const v = validate(state);
  if (!v.ok) return;
  const limit = +$('timeLimit').value;
  const w = startWorker();
  best = null;
  $('btnSolve').disabled = true; $('btnStop').hidden = false;
  $('result').hidden = false;
  $('resLen').textContent = '計算中…'; $('resNote').textContent = '';
  $('moves').innerHTML = '';
  const t0 = performance.now();
  const left = () => Math.max(0, Math.ceil((limit - (performance.now() - t0)) / 1000));
  const tick = setInterval(() => {
    $('resNote').textContent = (best ? '解が出ています。さらに短い解を探索中… ' : '計算中… ') + `残り約${left()}秒（途中で止めてもOK）`;
  }, 500);
  const finish = () => { clearInterval(tick); $('btnSolve').disabled = false; $('btnStop').hidden = true; };
  w.onmessage = (ev) => {
    const m = ev.data;
    if (m.cmd === 'progress') {
      best = m.solution; showSolution(best, `さらに短い解を探索中… 残り約${left()}秒（途中で止めてもOK）`);
    } else if (m.cmd === 'done') {
      finish();
      if (m.solution === null) { $('resLen').textContent = '解が見つかりませんでした'; return; }
      showSolution(m.solution, m.finished
        ? `探索完了（十分短い解です）・${(m.elapsed / 1000).toFixed(1)}秒`
        : `探索を終了（この時間内で最短の解）。上限を延ばすと更に短くなる可能性があります`);
    } else if (m.cmd === 'error') {
      finish(); $('resLen').textContent = 'エラー: ' + m.message;
    }
  };
  w.onerror = (e) => { finish(); $('resLen').textContent = 'エラー: ' + e.message; };
  w.postMessage({ cmd: 'solve', facelets: toFaceString(state), timeLimit: limit });
}
function stopSolve() {
  if (worker) { worker.terminate(); worker = null; }
  $('btnSolve').disabled = false; $('btnStop').hidden = true;
  if (best) showSolution(best, '探索を中断（これまでで最短の解）');
  else $('resLen').textContent = '中断しました';
}

// ---------- 解法表示・3Dステップ再生 ----------
let moves = [], step = 0, stepStates = [], cube3d = null, busy = false, playing = false, playToken = 0;
const FACE_JP = { U: '上の面', D: '下の面', L: '左の面', R: '右の面', F: '手前の面', B: '奥の面' };
const FACE_FROM = { U: '真上', D: '真下', L: '左側', R: '右側', F: '手前', B: '奥' };
function describe(m) {
  const t = m[1] === '2' ? '180°（半回転）' : m[1] === "'" ? '反時計回りに90°' : '時計回りに90°';
  const cw = m[1] === "'" || m[1] === '2' ? '' : '';
  return `${FACE_JP[m[0]]}を${FACE_FROM[m[0]]}から見て${t}回す${cw}`;
}
function showSolution(sol, note) {
  moves = sol ? sol.split(' ') : [];
  stopPlay();
  step = 0;
  const fs = toFaceString(state);
  stepStates = [fs];
  const c = Cube.fromString(fs);
  for (const m of moves) { c.move(m); stepStates.push(c.asString()); }
  $('resLen').textContent = moves.length ? `${moves.length} 手` : '手数 0（揃っています）';
  $('resNote').textContent = note || '';
  const box = $('moves'); box.innerHTML = '';
  moves.forEach((m, i) => {
    const b = document.createElement('button'); b.className = 'mv'; b.textContent = m;
    b.onclick = () => jump(i + 1);
    box.appendChild(b);
  });
  if (!cube3d) cube3d = new Cube3D($('cube3d'), faceColors(state));
  cube3d.colors = faceColors(state);
  cube3d.cancel(); busy = false;
  cube3d.setFacelets(stepStates[0]);
  updateInfo();
}
function updateInfo() {
  [...$('moves').children].forEach((b, i) => { b.classList.toggle('done', i < step - 1); b.classList.toggle('cur', i === step - 1); });
  $('stepInfo').textContent = `${step} / ${moves.length} 手`;
  $('btnFirst').disabled = $('btnPrev').disabled = step === 0;
  $('btnNext').disabled = $('btnLast').disabled = step >= moves.length;
  $('btnPlay').disabled = !moves.length;
  const m = step > 0 ? moves[step - 1] : null;
  $('bigMove').textContent = m || (moves.length ? 'スタート' : '–');
  $('moveHelp').textContent = m ? describe(m) : (moves.length ? '▶ で1手ずつ、または自動再生で確認できます' : '');
}
const speed = () => +$('speed').value;
const inv = (m) => (m[1] === "'" ? m[0] : m[1] === '2' ? m : m[0] + "'");
async function go(dir) {            // 1手だけアニメーション付きで進める/戻す
  if (busy) return false;
  if (dir > 0 && step >= moves.length) return false;
  if (dir < 0 && step <= 0) return false;
  busy = true;
  const m = dir > 0 ? moves[step] : inv(moves[step - 1]);
  step += dir; updateInfo();
  if (dir < 0) { $('bigMove').textContent = moves[step] ? moves[step] : 'スタート'; }
  if (dir < 0) $('moveHelp').textContent = `${moves[step]}を元に戻す: ${describe(m)}`;
  await cube3d.move(m, speed());
  busy = false; return true;
}
function jump(k) {
  stopPlay(); cube3d.cancel(); busy = false;
  step = k; cube3d.setFacelets(stepStates[step]); updateInfo();
}
function stopPlay() { playing = false; playToken++; const b = $('btnPlay'); if (b) b.textContent = '▶ 自動再生'; }
async function play() {
  if (playing) { stopPlay(); return; }
  if (step >= moves.length) jump(0);
  playing = true; const tok = ++playToken; $('btnPlay').textContent = '⏸ 一時停止';
  while (playing && tok === playToken && step < moves.length) {
    await go(1); await new Promise((r) => setTimeout(r, 250));
  }
  if (tok === playToken) stopPlay();
}
function clearResult() { stopPlay(); if (cube3d) cube3d.cancel(); busy = false; if (worker) { worker.terminate(); worker = null; } $('btnStop').hidden = true; $('result').hidden = true; best = null; }

// ---------- 写真入力 ----------
const photo = { face: 'U', img: null, rot: 0, gx: 60, gy: 60, size: 240, samples: {} };
const cv = $('photoCanvas'), cx = cv.getContext('2d', { willReadFrequently: true });

function rgb2lab(r, g, b) {
  const f = (v) => { v /= 255; return v > 0.04045 ? Math.pow((v + 0.055) / 1.055, 2.4) : v / 12.92; };
  const R = f(r), G = f(g), B = f(b);
  let x = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047, y = 0.2126 * R + 0.7152 * G + 0.0722 * B, z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883;
  const h = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  x = h(x); y = h(y); z = h(z);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
function drawPhoto() {
  cx.fillStyle = '#000'; cx.fillRect(0, 0, 360, 360);
  if (photo.img) {
    const im = photo.img, rot = photo.rot % 4;
    const w = rot % 2 ? im.height : im.width, h = rot % 2 ? im.width : im.height;
    const sc = Math.min(360 / w, 360 / h);
    cx.save();
    cx.translate(180, 180); cx.rotate(rot * Math.PI / 2); cx.scale(sc, sc);
    cx.drawImage(im, -im.width / 2, -im.height / 2);
    cx.restore();
  }
  const { gx, gy, size } = photo, cell = size / 3;
  cx.lineWidth = 2; cx.strokeStyle = '#fff'; cx.shadowColor = '#000'; cx.shadowBlur = 3;
  cx.strokeRect(gx, gy, size, size);
  for (let i = 1; i < 3; i++) {
    cx.beginPath(); cx.moveTo(gx + cell * i, gy); cx.lineTo(gx + cell * i, gy + size);
    cx.moveTo(gx, gy + cell * i); cx.lineTo(gx + size, gy + cell * i); cx.stroke();
  }
  cx.shadowBlur = 0;
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    cx.strokeStyle = '#ff0'; cx.lineWidth = 1;
    const p = cell * 0.18; cx.strokeRect(gx + c * cell + cell / 2 - p, gy + r * cell + cell / 2 - p, p * 2, p * 2);
  }
}
function clampGrid() {
  photo.gx = Math.max(0, Math.min(360 - photo.size, photo.gx));
  photo.gy = Math.max(0, Math.min(360 - photo.size, photo.gy));
}
function sampleGrid() {
  // 画像だけを描いた状態でサンプリングするため、枠なしで再描画
  const saved = { ...photo }; photo.size = 0; drawPhoto(); Object.assign(photo, saved);
  const cell = photo.size / 3, out = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    const x0 = Math.round(photo.gx + c * cell + cell / 2), y0 = Math.round(photo.gy + r * cell + cell / 2);
    const half = Math.max(2, Math.round(cell * 0.18));
    const d = cx.getImageData(x0 - half, y0 - half, half * 2, half * 2).data;
    const n = d.length / 4, rs = [], gs = [], bs = [];
    for (let i = 0; i < n; i++) { rs.push(d[i * 4]); gs.push(d[i * 4 + 1]); bs.push(d[i * 4 + 2]); }
    const med = (a) => a.sort((x, y) => x - y)[a.length >> 1];
    out.push(rgb2lab(med(rs), med(gs), med(bs)));
  }
  drawPhoto();
  return out;
}
function classifyAll() {
  // 基準色: 読み取り済みの面は中心の実測色（色名は既定色への最近傍で決定）、未読み取りの色は既定値
  const dist = (a, b) => Math.hypot((a[0] - b[0]) * 0.6, a[1] - b[1], a[2] - b[2]);
  const nearestDefault = (lab) => FACES.reduce((best, g) => (dist(lab, COLORS[g].lab) < dist(lab, COLORS[best].lab) ? g : best), 'U');
  const ref = {}, centerKey = {};
  for (const f of FACES) {
    if (!photo.samples[f]) continue;
    // 色名の重複を避けつつ最近傍を割り当てる
    const lab = photo.samples[f][4];
    const k = FACES.filter((g) => !Object.values(centerKey).includes(g)).reduce((b, g) => (dist(lab, COLORS[g].lab) < dist(lab, COLORS[b].lab) ? g : b), FACES.find((g) => !Object.values(centerKey).includes(g)));
    centerKey[f] = k; ref[k] = lab;
  }
  for (const g of FACES) if (!ref[g]) ref[g] = COLORS[g].lab;
  for (const f of FACES) {
    const s = photo.samples[f]; if (!s) continue;
    const fi = FACES.indexOf(f);
    for (let k = 0; k < 9; k++) {
      if (k === 4) { state[fi * 9 + 4] = centerKey[f]; continue; }
      let bestK = centerKey[f], bd = 1e9;
      for (const g of FACES) { const d = dist(s[k], ref[g]); if (d < bd) { bd = d; bestK = g; } }
      state[fi * 9 + k] = bestK;
    }
  }
}
function renderTabs() {
  const t = $('faceTabs'); t.innerHTML = '';
  for (const f of FACES) {
    const b = document.createElement('button');
    b.className = 'tab' + (photo.face === f ? ' sel' : '') + (photo.samples[f] ? ' got' : '');
    b.style.background = COLORS[f].css; b.textContent = FACE_NAME[f];
    b.onclick = () => { photo.face = f; renderTabs(); $('photoMsg').textContent = ''; };
    t.appendChild(b);
  }
}
function loadFile(file) {
  const url = URL.createObjectURL(file), im = new Image();
  im.onload = () => { photo.img = im; photo.rot = 0; drawPhoto(); URL.revokeObjectURL(url); };
  im.src = url;
}
function initPhoto() {
  $('btnPhoto').onclick = () => { $('photoModal').hidden = false; renderTabs(); drawPhoto(); };
  $('photoClose').onclick = () => { $('photoModal').hidden = true; update(); };
  $('photoFile').onchange = (e) => { if (e.target.files[0]) loadFile(e.target.files[0]); e.target.value = ''; };
  $('photoRotate').onclick = () => { photo.rot++; drawPhoto(); };
  $('gridSize').oninput = (e) => {
    const cxm = photo.gx + photo.size / 2, cym = photo.gy + photo.size / 2;
    photo.size = +e.target.value; photo.gx = cxm - photo.size / 2; photo.gy = cym - photo.size / 2; clampGrid(); drawPhoto();
  };
  let drag = null;
  const pos = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * 360 / r.width, (e.clientY - r.top) * 360 / r.height]; };
  cv.onpointerdown = (e) => { const [x, y] = pos(e); drag = [x - photo.gx, y - photo.gy]; cv.setPointerCapture(e.pointerId); };
  cv.onpointermove = (e) => { if (!drag) return; const [x, y] = pos(e); photo.gx = x - drag[0]; photo.gy = y - drag[1]; clampGrid(); drawPhoto(); };
  cv.onpointerup = cv.onpointercancel = () => { drag = null; };
  $('photoApply').onclick = () => {
    if (!photo.img) { $('photoMsg').textContent = '先に写真を選択してください'; return; }
    photo.samples[photo.face] = sampleGrid();
    classifyAll();
    const n = Object.keys(photo.samples).length;
    $('photoMsg').textContent = `${FACE_NAME[photo.face]}面を読み取りました（${n}/6面）。` + (n < 6 ? '次の面を選んでください。' : '全面完了。閉じて色を確認してください。');
    const next = FACES.find((f) => !photo.samples[f]);
    if (next) photo.face = next;
    renderTabs();
    refreshInput();
  };
  drawPhoto();
}

// ---------- ランダム盤面 ----------
function randomState() {
  const c = new Cube();
  const fs = ['U', 'R', 'F', 'D', 'L', 'B'], mods = ['', "'", '2'];
  let last = '', out = [];
  while (out.length < 30) {
    const f = fs[Math.floor(Math.random() * 6)]; if (f === last) continue;
    last = f; out.push(f + mods[Math.floor(Math.random() * 3)]);
  }
  c.move(out.join(' '));
  return c.asString().split('');
}

// ---------- 初期化 ----------
$('btnReset').onclick = () => { state = solvedState(); photo.samples = {}; update(); };
$('btnScramble').onclick = () => { state = randomState(); update(); };
$('btnSolve').onclick = solve;
$('btnStop').onclick = stopSolve;
$('btnFirst').onclick = () => jump(0);
$('btnPrev').onclick = () => { stopPlay(); go(-1); };
$('btnNext').onclick = () => { stopPlay(); go(1); };
$('btnLast').onclick = () => jump(moves.length);
$('btnPlay').onclick = play;
$('btnView').onclick = () => cube3d && cube3d.resetView();
function setTab(is3d) {
  $('input3d').hidden = !is3d; $('net').hidden = is3d;
  $('tab3d').classList.toggle('on', is3d); $('tabNet').classList.toggle('on', !is3d);
}
$('tab3d').onclick = () => setTab(true); $('tabNet').onclick = () => setTab(false);
$('inView').onclick = () => { backSide = !backSide; inCube.setView(backSide ? 26 : -26, backSide ? 142 : -38); };
renderPalette(); initPhoto(); update();
