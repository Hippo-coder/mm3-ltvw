/* ============================================================
   Cube9 — interactive N×N Rubik's Cube UI
   Depends on cube-engine.js (window.CubeEngine)
   ============================================================ */
(function () {
  'use strict';
  var E = window.CubeEngine;

  /* ---------- DOM ---------- */
  var $ = function (id) { return document.getElementById(id); };
  var cubeEl = $('cube');
  var sceneEl = $('scene');
  var statusEl = $('status');
  var historyEl = $('history');
  var moveCountEl = $('moveCount');
  var depthRange = $('depthRange');
  var depthOut = $('depthOut');
  var modeHelp = $('modeHelp');
  var speedRange = $('speedRange');

  /* ---------- state ---------- */
  var N = 9;
  var state = E.makeSolved(N);
  var moves = [];           // tokens applied from a solved cube
  var redo = [];            // undone tokens
  var stickerEls = {};      // stickerEls[face][r][c] -> element
  var depth = 1;
  var mode = 'block';       // 'block' | 'slice'
  var rotX = -28, rotY = -38;
  var spinning = false, spinRAF = null;
  var queueId = 0;          // increments to cancel a running animation queue

  var FACE_ORDER = ['U', 'D', 'F', 'B', 'L', 'R'];
  var FACE_TRANSFORM = {
    F: 'rotateY(0deg)',
    B: 'rotateY(180deg)',
    R: 'rotateY(90deg)',
    L: 'rotateY(-90deg)',
    U: 'rotateX(90deg)',
    D: 'rotateX(-90deg)'
  };

  /* ---------- build the 3D cube ---------- */
  function buildCube() {
    cubeEl.innerHTML = '';
    stickerEls = {};
    FACE_ORDER.forEach(function (f) {
      var face = document.createElement('div');
      face.className = 'face face-' + f;
      face.style.gridTemplateColumns = 'repeat(' + N + ', 1fr)';
      face.style.gridTemplateRows = 'repeat(' + N + ', 1fr)';
      stickerEls[f] = [];
      for (var r = 0; r < N; r++) {
        stickerEls[f][r] = [];
        for (var c = 0; c < N; c++) {
          var st = document.createElement('div');
          st.className = 'sticker';
          face.appendChild(st);
          stickerEls[f][r][c] = st;
        }
      }
      cubeEl.appendChild(face);
    });
    sizeCube();
    render();
  }

  function sizeCube() {
    var size = cubeEl.getBoundingClientRect().width || sceneEl.getBoundingClientRect().width;
    var half = size / 2;
    FACE_ORDER.forEach(function (f) {
      var el = cubeEl.querySelector('.face-' + f);
      el.style.width = size + 'px';
      el.style.height = size + 'px';
      el.style.transform = 'translate(-50%, -50%) ' + FACE_TRANSFORM[f] + ' translateZ(' + half + 'px)';
    });
  }

  function render() {
    FACE_ORDER.forEach(function (f) {
      var grid = state.faces[f];
      for (var r = 0; r < N; r++) {
        for (var c = 0; c < N; c++) {
          stickerEls[f][r][c].className = 'sticker st-' + grid[r][c];
        }
      }
    });
    updateStatus();
  }

  function updateStatus() {
    var solved = E.isSolved(state);
    statusEl.textContent = solved ? 'Solved' : 'Scrambled';
    statusEl.className = 'status ' + (solved ? 'solved' : 'scrambled');
    moveCountEl.textContent = moves.length + (moves.length === 1 ? ' move' : ' moves');
    $('undoBtn').disabled = moves.length === 0;
    $('redoBtn').disabled = redo.length === 0;
  }

  function renderHistory() {
    if (!moves.length) { historyEl.textContent = '—'; return; }
    historyEl.innerHTML = moves.map(function (m, i) {
      return '<span class="mv' + (i === moves.length - 1 ? ' last' : '') + '">' + m + '</span>';
    }).join(' ');
    historyEl.scrollTop = historyEl.scrollHeight;
  }

  /* ---------- applying moves ---------- */
  // apply a single token to the live state, with a little "pop" on changed stickers
  function applyToken(tok, pop) {
    var before = pop ? snapshotColors() : null;
    E.applyMove(state, tok);
    if (pop) popChanged(before);
    render();
  }

  function snapshotColors() {
    var snap = {};
    FACE_ORDER.forEach(function (f) {
      snap[f] = state.faces[f].map(function (row) { return row.slice(); });
    });
    return snap;
  }
  function popChanged(before) {
    FACE_ORDER.forEach(function (f) {
      for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) {
        if (before[f][r][c] !== state.faces[f][r][c]) {
          var el = stickerEls[f][r][c];
          el.classList.add('pop');
          (function (e) { setTimeout(function () { e.classList.remove('pop'); }, 160); })(el);
        }
      }
    });
  }

  function rebuildState() {
    state = E.makeSolved(N);
    if (moves.length) E.applyAlg(state, moves.join(' '));
  }

  // push a list of tokens, animating one at a time (speed ms apart)
  function runTokens(tokens, opts) {
    opts = opts || {};
    queueId++;
    var myId = queueId;
    var speed = parseInt(speedRange.value, 10);
    redo.length = 0;
    var i = 0;
    function step() {
      if (myId !== queueId) return;            // cancelled by a newer action
      if (i >= tokens.length) { renderHistory(); return; }
      var tok = tokens[i++];
      moves.push(tok);
      applyToken(tok, true);
      renderHistory();
      if (speed <= 0) { step(); }
      else setTimeout(step, speed);
    }
    step();
  }

  /* ---------- turn-settings -> token ---------- */
  function tokenFor(face, mod) {
    var k = depth;
    if (mode === 'block') {
      if (k === 1) return face + mod;
      if (k === 2) return face + 'w' + mod;
      return k + face + 'w' + mod;
    }
    // single slice
    if (k === 1) return face + mod;
    return k + face + mod;
  }

  function refreshMoveLabels() {
    document.querySelectorAll('.move-group[data-face]').forEach(function (g) {
      g.querySelector('.m-main').textContent = tokenFor(g.dataset.face, '');
    });
    var k = depth;
    var txt;
    if (mode === 'block') {
      txt = k === 1 ? 'Outer layer only — a normal face turn.'
                    : 'Turns the outer ' + k + ' layers together (a wide turn).';
    } else {
      txt = k === 1 ? 'Outer layer only — a normal face turn.'
                    : 'Turns only layer #' + k + ' (an inner slice).';
    }
    modeHelp.textContent = txt;
  }

  /* ---------- build control buttons ---------- */
  function buildMoveButtons() {
    var grid = $('movesGrid');
    grid.innerHTML = '';
    ['U', 'D', 'L', 'R', 'F', 'B'].forEach(function (face) {
      grid.appendChild(makeGroup(face, true));
    });
    var rg = $('rotGrid');
    rg.innerHTML = '';
    ['x', 'y', 'z'].forEach(function (face) {
      rg.appendChild(makeGroup(face, false));
    });
    refreshMoveLabels();
  }

  function makeGroup(face, isFace) {
    var g = document.createElement('div');
    g.className = 'move-group';
    if (isFace) g.dataset.face = face;

    var main = document.createElement('button');
    main.className = 'm-main';
    main.textContent = face;
    main.addEventListener('click', function () { doMove(isFace ? tokenFor(face, '') : face); });

    var prime = document.createElement('button');
    prime.className = 'm-mod';
    prime.textContent = "'";
    prime.addEventListener('click', function () { doMove(isFace ? tokenFor(face, "'") : face + "'"); });

    var dbl = document.createElement('button');
    dbl.className = 'm-mod';
    dbl.textContent = '2';
    dbl.addEventListener('click', function () { doMove(isFace ? tokenFor(face, '2') : face + '2'); });

    g.appendChild(main); g.appendChild(prime); g.appendChild(dbl);
    return g;
  }

  // single user move (no inter-move delay)
  function doMove(tok) {
    queueId++;                 // cancel any running queue
    redo.length = 0;
    try {
      moves.push(tok);
      applyToken(tok, true);
      renderHistory();
    } catch (e) { /* ignore bad token */ }
  }

  /* ---------- algorithms / presets ---------- */
  function runAlg(str) {
    var tokens;
    try { tokens = E.parseAlg(str); } catch (e) { flashInput(); return; }
    // validate every token before applying
    try { tokens.forEach(function (t) { E.parseToken(t, N); }); }
    catch (e) { flashInput(); return; }
    runTokens(tokens, {});
  }

  function flashInput() {
    var inp = $('algInput');
    inp.style.borderColor = 'var(--danger)';
    setTimeout(function () { inp.style.borderColor = ''; }, 600);
  }

  function stripesAlg(face) {
    var t = [];
    for (var i = 1; i <= N; i += 2) t.push((i === 1 ? face : (i + face)) + '2');
    return t.join(' ');
  }

  function buildPresets() {
    var wrap = $('presets');
    wrap.innerHTML = '';
    var list = [
      { label: 'Stripes', alg: stripesAlg('R') },
      { label: 'Checker', alg: stripesAlg('R') + ' ' + stripesAlg('U') },
      { label: 'Sexy ×6', alg: Array(6).fill("R U R' U'").join(' ') },
      { label: 'Sune', alg: "R U R' U R U2 R'" }
    ];
    if (N === 3) {
      list.push({ label: 'Superflip', alg: "U R2 F B R B2 R U2 L B2 R U' D' R2 F R' L B2 U2 F2" });
      list.push({ label: 'Cube in cube', alg: "F L F U' R U F2 L2 U' L' B D' B' L2 U" });
    }
    list.forEach(function (p) {
      var b = document.createElement('button');
      b.textContent = p.label;
      b.title = p.alg;
      b.addEventListener('click', function () { runAlg(p.alg); });
      wrap.appendChild(b);
    });
  }

  function scramble() {
    var faces = ['U', 'D', 'L', 'R', 'F', 'B'];
    var axisOf = { U: 'y', D: 'y', L: 'x', R: 'x', F: 'z', B: 'z' };
    var mods = ['', "'", '2'];
    var count = Math.min(N * 5, 50);
    var tokens = [];
    var lastAxis = '';
    for (var i = 0; i < count; i++) {
      var face;
      do { face = faces[(Math.random() * 6) | 0]; } while (axisOf[face] === lastAxis);
      lastAxis = axisOf[face];
      var mod = mods[(Math.random() * 3) | 0];
      var tok = face;
      if (N > 3) {
        var roll = Math.random();
        if (roll < 0.35) {                       // inner single slice
          var s = 2 + ((Math.random() * (N - 2)) | 0);   // 2..N-1
          tok = s + face;
        } else if (roll < 0.6) {                 // wide block
          var w = 2 + ((Math.random() * (Math.floor(N / 2) - 1)) | 0);
          tok = (w === 2 ? face + 'w' : w + face + 'w');
        }
      }
      tokens.push(tok + mod);
    }
    runTokens(tokens, {});
  }

  function reset() {
    queueId++;
    moves = []; redo = [];
    state = E.makeSolved(N);
    render(); renderHistory();
  }

  function undo() {
    if (!moves.length) return;
    queueId++;
    redo.push(moves.pop());
    rebuildState();
    render(); renderHistory();
  }
  function redoMove() {
    if (!redo.length) return;
    queueId++;
    var tok = redo.pop();
    moves.push(tok);
    applyToken(tok, true);
    renderHistory();
  }

  /* ---------- size change ---------- */
  function setSize(n) {
    N = n;
    state = E.makeSolved(N);
    moves = []; redo = [];
    depth = 1;
    depthRange.max = N;
    depthRange.value = 1;
    depthOut.textContent = 1;
    $('dimLabel').textContent = N + '×' + N;
    buildCube();
    buildMoveButtons();
    buildPresets();
    renderHistory();
  }

  /* ---------- drag to rotate view ---------- */
  function applyView() {
    cubeEl.style.transform = 'rotateX(' + rotX + 'deg) rotateY(' + rotY + 'deg)';
  }
  function startDrag(e) {
    stopSpin();
    var startX = e.clientX, startY = e.clientY;
    var ox = rotX, oy = rotY;
    cubeEl.classList.add('dragging');
    function move(ev) {
      rotY = oy + (ev.clientX - startX) * 0.45;
      rotX = ox - (ev.clientY - startY) * 0.45;
      applyView();
    }
    function up() {
      cubeEl.classList.remove('dragging');
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    }
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  }
  function spinLoop() {
    rotY += 0.35;
    applyView();
    spinRAF = requestAnimationFrame(spinLoop);
  }
  function startSpin() { if (!spinning) { spinning = true; $('spinBtn').textContent = '⏸ Spin'; spinLoop(); } }
  function stopSpin() { if (spinning) { spinning = false; $('spinBtn').textContent = '▶ Spin'; cancelAnimationFrame(spinRAF); } }

  /* ---------- wire up ---------- */
  function init() {
    setSize(9);
    applyView();

    // turn settings
    depthRange.addEventListener('input', function () {
      depth = parseInt(depthRange.value, 10);
      depthOut.textContent = depth;
      refreshMoveLabels();
    });
    document.querySelectorAll('.seg-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        document.querySelectorAll('.seg-btn').forEach(function (x) { x.classList.remove('active'); });
        b.classList.add('active');
        mode = b.dataset.mode;
        refreshMoveLabels();
      });
    });

    // size
    $('sizeSelect').addEventListener('change', function () { setSize(parseInt(this.value, 10)); });

    // algorithms
    $('runAlg').addEventListener('click', function () { runAlg($('algInput').value); });
    $('invAlg').addEventListener('click', function () {
      try { runAlg(E.invertAlg($('algInput').value)); } catch (e) { flashInput(); }
    });
    $('algInput').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') runAlg(this.value);
    });

    // actions
    $('scrambleBtn').addEventListener('click', scramble);
    $('resetBtn').addEventListener('click', reset);
    $('undoBtn').addEventListener('click', undo);
    $('redoBtn').addEventListener('click', redoMove);

    // view
    sceneEl.addEventListener('pointerdown', startDrag);
    document.querySelector('[data-view="reset"]').addEventListener('click', function () {
      stopSpin(); rotX = -28; rotY = -38; applyView();
    });
    $('spinBtn').addEventListener('click', function () { spinning ? stopSpin() : startSpin(); });

    // keyboard shortcuts for the six faces (uppercase = cw, shift = prime)
    window.addEventListener('keydown', function (e) {
      if (/input|select|textarea/i.test((e.target.tagName || ''))) return;
      var k = e.key.toUpperCase();
      if ('UDLRFB'.indexOf(k) >= 0) { doMove(tokenFor(k, e.shiftKey ? "'" : '')); }
      else if (k === 'X' || k === 'Y' || k === 'Z') { doMove(k.toLowerCase() + (e.shiftKey ? "'" : '')); }
    });

    // keep face geometry correct on resize
    var ro = new ResizeObserver(sizeCube);
    ro.observe(sceneEl);
    window.addEventListener('resize', sizeCube);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
