importScripts('lib/cube.js', 'lib/solve.js');
let ready = false;
function init() { if (!ready) { Cube.initSolver(); ready = true; } }

// 反復的に最大手数を下げながら探索し、見つかるたびに途中結果を通知する
function solveLoop(facelets, timeLimitMs) {
  init();
  const cube = Cube.fromString(facelets);
  const t0 = Date.now();
  Cube.deadline = t0 + timeLimitMs;
  let best = null, maxDepth = 24;
  let finished = false;
  try {
    while (maxDepth >= 0) {
      const sol = cube.solve(maxDepth);
      if (sol === null) { finished = true; break; }   // この手数以下の解は(2フェーズ探索の範囲で)存在しない
      best = sol;
      const len = sol === '' ? 0 : sol.split(' ').length;
      self.postMessage({ cmd: 'progress', solution: sol, length: len, elapsed: Date.now() - t0 });
      if (len <= 17) { finished = true; break; }   // 17手以下はほぼ最短なので打ち切り
      if (len === 0) { finished = true; break; }
      maxDepth = len - 1;
    }
  } catch (e) {
    if (e !== 'timeout') throw e;
  }
  Cube.deadline = 0;
  self.postMessage({ cmd: 'done', solution: best, finished, elapsed: Date.now() - t0 });
}

self.onmessage = (ev) => {
  const a = ev.data;
  if (a.cmd === 'init') { init(); self.postMessage({ cmd: 'ready' }); }
  else if (a.cmd === 'solve') {
    try { solveLoop(a.facelets, a.timeLimit || 30000); }
    catch (e) { self.postMessage({ cmd: 'error', message: String(e && e.message || e) }); }
  }
};
