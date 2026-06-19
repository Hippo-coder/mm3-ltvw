/* ============================================================
   Cube9 — interactive N×N Rubik's Cube UI
   Depends on cube-engine.js (window.CubeEngine)

   The cube is rendered as a grid of "cubies" (small cubes) in CSS 3D.
   A face turn is animated by reparenting the cubies of that layer into a
   pivot group and rotating it 90°, then committing the logical move and
   recolouring — so the layer turns the way it would in real life.
   ============================================================ */
(function () {
  'use strict';
  var E = window.CubeEngine;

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
  var moves = [];
  var redo = [];
  var stickerEls = {};       // stickerEls[face][r][c] -> facelet element
  var cubieEls = [];         // all cubie elements
  var pivot = null;          // rotating layer group
  var depth = 1, mode = 'block';
  var rotX = -26, rotY = -36;
  var spinning = false, spinRAF = null;

  var FACES = ['U', 'D', 'F', 'B', 'L', 'R'];
  // facelet transforms within a cubie (unit = cubie size, set via CSS var)
  var SIDE_TF = {
    R: 'rotateY(90deg)', L: 'rotateY(-90deg)',
    U: 'rotateX(90deg)', D: 'rotateX(-90deg)',
    F: 'rotateY(0deg)',  B: 'rotateY(180deg)'
  };

  /* ---------- geometry ---------- */
  function cubeSizePx() {
    return cubeEl.getBoundingClientRect().width || sceneEl.getBoundingClientRect().width || 420;
  }

  // map a cubie (i,j,k) + side -> engine facelet [face][r][c]
  function faceCoord(side, i, j, k) {
    switch (side) {
      case 'U': return [k, i];
      case 'D': return [N - 1 - k, i];
      case 'F': return [N - 1 - j, i];
      case 'B': return [N - 1 - j, N - 1 - i];
      case 'R': return [N - 1 - j, N - 1 - k];
      case 'L': return [N - 1 - j, k];
    }
  }

  /* ---------- build the cube ---------- */
  function buildCube() {
    cubeEl.innerHTML = '';
    stickerEls = {}; cubieEls = [];
    FACES.forEach(function (f) {
      stickerEls[f] = [];
      for (var r = 0; r < N; r++) { stickerEls[f][r] = []; }
    });

    var S = cubeSizePx();
    var u = S / N;            // cubie size

    // black inner core (hides interior when a layer lifts)
    var coreSize = S - u * 0.7;
    [['U', 'rotateX(90deg)'], ['D', 'rotateX(-90deg)'], ['L', 'rotateY(-90deg)'],
     ['R', 'rotateY(90deg)'], ['F', ''], ['B', 'rotateY(180deg)']].forEach(function (p) {
      var cf = document.createElement('div');
      cf.className = 'core-face';
      cf.style.width = coreSize + 'px';
      cf.style.height = coreSize + 'px';
      cf.style.transform = 'translate(-50%,-50%) ' + p[1] + ' translateZ(' + (coreSize / 2) + 'px)';
      cubeEl.appendChild(cf);
    });

    var off = (N - 1) / 2;
    for (var i = 0; i < N; i++) {
      for (var j = 0; j < N; j++) {
        for (var k = 0; k < N; k++) {
          var surface = (i === 0 || i === N - 1 || j === 0 || j === N - 1 || k === 0 || k === N - 1);
          if (!surface) continue;
          var cubie = document.createElement('div');
          cubie.className = 'cubie';
          cubie.style.width = u + 'px';
          cubie.style.height = u + 'px';
          cubie.dataset.x = i; cubie.dataset.y = j; cubie.dataset.z = k;
          var tx = (i - off) * u, ty = -(j - off) * u, tz = (k - off) * u;
          cubie.dataset.tf = 'translate(-50%,-50%) translate3d(' + tx + 'px,' + ty + 'px,' + tz + 'px)';
          cubie.style.transform = cubie.dataset.tf;

          var sides = { R: i === N - 1, L: i === 0, U: j === N - 1, D: j === 0, F: k === N - 1, B: k === 0 };
          Object.keys(SIDE_TF).forEach(function (side) {
            var fl = document.createElement('div');
            fl.style.transform = SIDE_TF[side] + ' translateZ(' + (u / 2) + 'px)';
            if (sides[side]) {
              var rc = faceCoord(side, i, j, k);
              fl.className = 'facelet';
              stickerEls[side][rc[0]][rc[1]] = fl;
            } else {
              fl.className = 'facelet inner';
            }
            cubie.appendChild(fl);
          });
          cubeEl.appendChild(cubie);
          cubieEls.push(cubie);
        }
      }
    }
    pivot = document.createElement('div');
    pivot.className = 'pivot';
    cubeEl.appendChild(pivot);
    render();
  }

  // recompute sizes/positions without rebuilding the DOM (on resize)
  function resizeCube() {
    if (!cubieEls.length) return;
    var S = cubeSizePx(), u = S / N, off = (N - 1) / 2;
    var coreSize = S - u * 0.7;
    cubeEl.querySelectorAll('.core-face').forEach(function (cf) {
      var tf = cf.style.transform.replace(/translateZ\([^)]*\)/, 'translateZ(' + (coreSize / 2) + 'px)');
      cf.style.width = coreSize + 'px'; cf.style.height = coreSize + 'px'; cf.style.transform = tf;
    });
    cubieEls.forEach(function (cubie) {
      var i = +cubie.dataset.x, j = +cubie.dataset.y, k = +cubie.dataset.z;
      cubie.style.width = u + 'px'; cubie.style.height = u + 'px';
      var tf = 'translate(-50%,-50%) translate3d(' + ((i - off) * u) + 'px,' + (-(j - off) * u) + 'px,' + ((k - off) * u) + 'px)';
      cubie.dataset.tf = tf; cubie.style.transform = tf;
      cubie.querySelectorAll('.facelet').forEach(function (fl) {
        fl.style.transform = fl.style.transform.replace(/translateZ\([^)]*\)/, 'translateZ(' + (u / 2) + 'px)');
      });
    });
  }

  function render() {
    FACES.forEach(function (f) {
      var grid = state.faces[f];
      for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) {
        var el = stickerEls[f][r][c];
        if (el) el.className = 'facelet st-' + grid[r][c];
      }
    });
    updateStatus();
  }

  function updateStatus() {
    var solved = E.isSolved(state);
    statusEl.textContent = solved ? 'Solved' : 'Scrambled';
    statusEl.className = 'status ' + (solved ? 'solved' : 'scrambled');
    moveCountEl.textContent = moves.length + (moves.length === 1 ? ' move' : ' moves');
    $('undoBtn').disabled = moves.length === 0 || busy;
    $('redoBtn').disabled = redo.length === 0 || busy;
    $('solveBtn').disabled = solved || moves.length === 0 || busy;
  }

  function renderHistory() {
    historyEl.innerHTML = !moves.length ? '—' : moves.map(function (m, i) {
      return '<span class="mv' + (i === moves.length - 1 ? ' last' : '') + '">' + m + '</span>';
    }).join(' ');
    historyEl.scrollTop = historyEl.scrollHeight;
  }

  /* ---------- animation ---------- */
  // visual rotation: which 3D axis and angle for an engine move
  function visualFor(p) {
    var q = ((p.quarters % 4) + 4) % 4;
    var qs = q === 3 ? -1 : q;                 // -1, 0, 1, 2
    var rot = p.axis === 'x' ? 'rotateX' : p.axis === 'y' ? 'rotateY' : 'rotateZ';
    var ang = (p.axis === 'y' ? -90 : 90) * qs;
    return { rot: rot, ang: ang, q: q };
  }
  // cubie coordinate values (along the move axis) that are turning
  function movingCoords(p) {
    var set = {};
    p.depths.forEach(function (d) { set[N - 1 - d] = true; });
    return set;
  }

  function animateMove(p, dur) {
    return new Promise(function (resolve) {
      var v = visualFor(p);
      if (dur <= 0 || v.q === 0) { resolve(); return; }
      var axisKey = p.axis;
      var set = movingCoords(p);
      var moving = cubieEls.filter(function (el) { return set[el.dataset[axisKey]]; });
      moving.forEach(function (el) { pivot.appendChild(el); });

      pivot.style.transition = 'none';
      pivot.style.transform = '';
      void pivot.offsetWidth;                       // reflow
      pivot.style.transition = 'transform ' + dur + 'ms cubic-bezier(.45,.05,.25,1)';
      pivot.style.transform = v.rot + '(' + v.ang + 'deg)';

      var done = false;
      function finish() {
        if (done) return; done = true;
        pivot.style.transition = 'none';
        pivot.style.transform = '';
        while (pivot.firstChild) cubeEl.appendChild(pivot.firstChild);
        resolve();
      }
      pivot.addEventListener('transitionend', finish, { once: true });
      setTimeout(finish, dur + 90);
    });
  }

  /* ---------- move queue ---------- */
  var queue = [];
  var busy = false;
  var clearOnDrain = false;   // when a "solve" run finishes, reset history

  function enqueue(tokens, opts) {
    opts = opts || {};
    if (opts.clearRedo !== false) redo.length = 0;
    clearOnDrain = !!opts.clearOnDrain;
    tokens.forEach(function (t) { queue.push(t); });
    if (!busy) pump();
  }
  function pump() {
    if (!queue.length) {
      busy = false;
      if (clearOnDrain) { clearOnDrain = false; moves = []; redo = []; renderHistory(); }
      updateStatus();
      return;
    }
    busy = true; updateStatus();
    var tok = queue.shift();
    var p;
    try { p = E.parseToken(tok, N); } catch (e) { pump(); return; }
    var dur = parseInt(speedRange.value, 10);
    animateMove(p, dur).then(function () {
      E.applyMove(state, tok);
      moves.push(tok);
      render(); renderHistory();
      pump();
    });
  }
  function flushQueue() { queue.length = 0; }

  /* ---------- turn settings -> token ---------- */
  function tokenFor(face, mod) {
    var k = depth;
    if (mode === 'block') {
      if (k === 1) return face + mod;
      if (k === 2) return face + 'w' + mod;
      return k + face + 'w' + mod;
    }
    return k === 1 ? face + mod : k + face + mod;
  }
  function refreshMoveLabels() {
    document.querySelectorAll('.move-group[data-face]').forEach(function (g) {
      g.querySelector('.m-main').textContent = tokenFor(g.dataset.face, '');
    });
    var k = depth, txt;
    if (mode === 'block') txt = k === 1 ? 'Outer layer only — a normal face turn.' : 'Turns the outer ' + k + ' layers together (a wide turn).';
    else txt = k === 1 ? 'Outer layer only — a normal face turn.' : 'Turns only layer #' + k + ' (an inner slice).';
    modeHelp.textContent = txt;
  }

  /* ---------- controls ---------- */
  function doMove(tok) { enqueue([tok]); }

  // big-cube move buttons (depth/mode driven)
  function buildMoveButtons() {
    var grid = $('movesGrid'); grid.innerHTML = '';
    ['U', 'D', 'L', 'R', 'F', 'B'].forEach(function (face) {
      var g = document.createElement('div');
      g.className = 'move-group'; g.dataset.face = face;
      var main = btn('m-main', face, function () { doMove(tokenFor(face, '')); });
      var pr = btn('m-mod', "'", function () { doMove(tokenFor(face, "'")); });
      var db = btn('m-mod', '2', function () { doMove(tokenFor(face, '2')); });
      g.appendChild(main); g.appendChild(pr); g.appendChild(db);
      grid.appendChild(g);
    });
    refreshMoveLabels();
  }
  function btn(cls, txt, fn) {
    var b = document.createElement('button');
    b.className = cls; b.textContent = txt; b.addEventListener('click', fn); return b;
  }

  // main-area palette: explicit buttons for every standard move
  function buildPalette() {
    var faces = $('paletteFaces'); faces.innerHTML = '';
    [['U', 'Up'], ['D', 'Down'], ['L', 'Left'], ['R', 'Right'], ['F', 'Front'], ['B', 'Back']].forEach(function (f) {
      var col = document.createElement('div'); col.className = 'pcol';
      var lab = document.createElement('div'); lab.className = 'p-face'; lab.textContent = f[1];
      col.appendChild(lab);
      col.appendChild(btn('', f[0], function () { doMove(f[0]); }));
      col.appendChild(btn('mod', f[0] + "'", function () { doMove(f[0] + "'"); }));
      col.appendChild(btn('mod', f[0] + '2', function () { doMove(f[0] + '2'); }));
      faces.appendChild(col);
    });
    var rot = $('paletteRot'); rot.innerHTML = '';
    [['x', 'Rotate X'], ['y', 'Rotate Y'], ['z', 'Rotate Z']].forEach(function (r) {
      var col = document.createElement('div'); col.className = 'pcol';
      var lab = document.createElement('div'); lab.className = 'p-face'; lab.textContent = r[1];
      col.appendChild(lab);
      col.appendChild(btn('', r[0], function () { doMove(r[0]); }));
      col.appendChild(btn('mod', r[0] + "'", function () { doMove(r[0] + "'"); }));
      col.appendChild(btn('mod', r[0] + '2', function () { doMove(r[0] + '2'); }));
      rot.appendChild(col);
    });
  }

  /* ---------- algorithms / presets ---------- */
  function validAlg(str) {
    try {
      var t = E.parseAlg(str);
      t.forEach(function (x) { E.parseToken(x, N); });
      return t;
    } catch (e) { return null; }
  }
  function runAlg(str) {
    var t = validAlg(str);
    if (!t) { flashInput(); return; }
    enqueue(t);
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
    var wrap = $('presets'); wrap.innerHTML = '';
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
      wrap.appendChild(btn('', p.label, function () { runAlg(p.alg); }));
      wrap.lastChild.title = p.alg;
    });
  }

  function scramble() {
    var faces = ['U', 'D', 'L', 'R', 'F', 'B'];
    var axisOf = { U: 'y', D: 'y', L: 'x', R: 'x', F: 'z', B: 'z' };
    var mods = ['', "'", '2'];
    var count = Math.min(N * 4, 40);
    var tokens = []; var lastAxis = '';
    for (var i = 0; i < count; i++) {
      var face;
      do { face = faces[(Math.random() * 6) | 0]; } while (axisOf[face] === lastAxis);
      lastAxis = axisOf[face];
      var tok = face;
      if (N > 3) {
        var roll = Math.random();
        if (roll < 0.35) tok = (2 + ((Math.random() * (N - 2)) | 0)) + face;
        else if (roll < 0.6) { var w = 2 + ((Math.random() * (Math.floor(N / 2) - 1)) | 0); tok = (w === 2 ? face + 'w' : w + face + 'w'); }
      }
      tokens.push(tok + mods[(Math.random() * 3) | 0]);
    }
    enqueue(tokens);
  }

  function reset() {
    flushQueue();
    moves = []; redo = [];
    state = E.makeSolved(N);
    render(); renderHistory();
  }

  // auto-solve: play back the inverse of the moves that built this state
  function solve() {
    if (busy || E.isSolved(state) || !moves.length) return;
    var sol = E.parseAlg(E.invertAlg(moves.join(' ')));
    enqueue(sol, { clearOnDrain: true });
  }
  function undo() {
    if (busy || !moves.length) return;
    redo.push(moves.pop());
    state = E.makeSolved(N);
    if (moves.length) E.applyAlg(state, moves.join(' '));
    render(); renderHistory();
  }
  function redoMove() {
    if (busy || !redo.length) return;
    enqueue([redo.pop()], { clearRedo: false });
  }

  /* ---------- size ---------- */
  function setSize(n) {
    flushQueue();
    N = n; state = E.makeSolved(N); moves = []; redo = [];
    depth = 1; depthRange.max = N; depthRange.value = 1; depthOut.textContent = 1;
    $('dimLabel').textContent = N + '×' + N;
    buildCube(); buildMoveButtons(); buildPresets(); renderHistory();
  }

  /* ---------- view drag / spin ---------- */
  function applyView() { cubeEl.style.transform = 'rotateX(' + rotX + 'deg) rotateY(' + rotY + 'deg)'; }
  function startDrag(e) {
    stopSpin();
    var sx = e.clientX, sy = e.clientY, ox = rotX, oy = rotY;
    cubeEl.classList.add('dragging');
    function move(ev) { rotY = oy + (ev.clientX - sx) * 0.45; rotX = ox - (ev.clientY - sy) * 0.45; applyView(); }
    function up() { cubeEl.classList.remove('dragging'); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); }
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
  }
  function spinLoop() { rotY += 0.3; applyView(); spinRAF = requestAnimationFrame(spinLoop); }
  function startSpin() { if (!spinning) { spinning = true; $('spinBtn').textContent = '⏸ Spin'; spinLoop(); } }
  function stopSpin() { if (spinning) { spinning = false; $('spinBtn').textContent = '▶ Spin'; cancelAnimationFrame(spinRAF); } }

  /* ---------- solve guide ---------- */
  var SVGNS = 'http://www.w3.org/2000/svg';
  var COLORS = { U: '#f6f7fb', D: '#ffd400', F: '#00a651', B: '#0051ba', L: '#ff8500', R: '#d01f2c' };

  // a 3×3 net diagram with the squares an algorithm affects highlighted
  function netDiagram(alg) {
    var s = E.makeSolved(3);
    E.applyAlg(s, alg);
    // layout positions of each face in the net (col,row in face units)
    var pos = { U: [1, 0], L: [0, 1], F: [1, 1], R: [2, 1], B: [3, 1], D: [1, 2] };
    var cell = 16, gap = 2, faceSize = 3 * cell + 2 * gap, pad = 4;
    var W = pad * 2 + 4 * faceSize + 3 * gap * 3 + 3 * 6;
    var H = pad * 2 + 3 * faceSize + 2 * 18;
    var svg = document.createElementNS(SVGNS, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.setAttribute('role', 'img');

    Object.keys(pos).forEach(function (f) {
      var fx = pad + pos[f][0] * (faceSize + 6);
      var fy = pad + pos[f][1] * (faceSize + 6);
      for (var r = 0; r < 3; r++) for (var c = 0; c < 3; c++) {
        var changed = s.faces[f][r][c] !== f;  // solved colour of face f is f
        var rect = document.createElementNS(SVGNS, 'rect');
        rect.setAttribute('x', fx + c * (cell + gap));
        rect.setAttribute('y', fy + r * (cell + gap));
        rect.setAttribute('width', cell); rect.setAttribute('height', cell);
        rect.setAttribute('rx', 3);
        rect.setAttribute('fill', COLORS[s.faces[f][r][c]]);
        if (changed) { rect.setAttribute('stroke', '#fff'); rect.setAttribute('stroke-width', '2'); }
        else { rect.setAttribute('opacity', '0.32'); }
        svg.appendChild(rect);
      }
    });
    return svg;
  }

  // standard layer-by-layer method (Rubik's official guide + standard last-layer algs)
  var GUIDE = [
    {
      title: 'Layer 1 — White cross & corners', desc: 'Build the white face with its edges matched to the centres. Algorithms straight from the official guide.',
      steps: [
        { name: 'Flip a top edge into the daisy', alg: "R' U F'", note: 'White tile not on top? Put that edge on the RIGHT face, then run this.' },
        { name: 'Drop a cross edge into place', alg: "F2", note: 'Once the top edge colour matches its centre, turn the front face twice to send it down to the white cross.' },
        { name: 'Eject a stuck white corner', alg: "R' D' R", note: 'Corner is in the top layer but in the wrong spot — knock it down to the bottom.' },
        { name: 'Insert white corner (white on left)', alg: "D L D' L'", note: 'D moves it out of the way, L brings the slot down, D′ inserts it, L′ lifts it home.' },
        { name: 'Insert white corner (white on right)', alg: "D' R' D R", note: 'Mirror of the previous step when the white tile faces right.' }
      ]
    },
    {
      title: 'Layer 2 — Middle edges', desc: 'Flip the cube so white is on the bottom. Place the four middle-layer edges (no yellow on them).',
      steps: [
        { name: 'Edge goes to the LEFT', alg: "U' L' U L U F U' F'", note: 'Align the edge’s front colour with its centre, then send it left.' },
        { name: 'Edge goes to the RIGHT', alg: "U R U' R' U' F' U F", note: 'Same idea, mirrored, to send the edge into the right slot.' }
      ]
    },
    {
      title: 'Layer 3 — Yellow cross', desc: 'With yellow on top, make a yellow cross. Repeat until the cross appears (dot → L-shape → line → cross).',
      steps: [
        { name: 'Make the yellow cross', alg: "F R U R' U' F'", note: 'A dot needs it 3×, an L-shape (held top-left) 2×, a horizontal line once.' }
      ]
    },
    {
      title: 'Layer 3 — Orient yellow corners', desc: 'Get all yellow corners facing up. The "Sune" turns corners without breaking the cross.',
      steps: [
        { name: 'Sune (orient corners)', alg: "R U R' U R U2 R'", note: 'Keep one solved/partly-solved corner at back-right and repeat until the whole top is yellow.' }
      ]
    },
    {
      title: 'Layer 3 — Position corners', desc: 'Cycle the top corners into their correct spots (colours may still be off until the previous step is done).',
      steps: [
        { name: 'Cycle 3 corners', alg: "U R U' L' U R' U' L", note: 'Repeat until every corner is in a slot whose two side colours match.' }
      ]
    },
    {
      title: 'Layer 3 — Position edges (finish!)', desc: 'The last step — cycle the final edges to complete the cube.',
      steps: [
        { name: 'Cycle the last edges', alg: "R U' R U R U R U' R' U' R2", note: 'Hold a solved edge at the back and repeat; the other three rotate into place.' }
      ]
    }
  ];

  function buildGuide() {
    var wrap = $('stages'); wrap.innerHTML = '';
    GUIDE.forEach(function (stage, si) {
      var card = document.createElement('div'); card.className = 'stage-card';
      var h = document.createElement('h3');
      h.innerHTML = '<span class="num">' + (si + 1) + '</span>' + stage.title;
      card.appendChild(h);
      var d = document.createElement('p'); d.className = 'desc'; d.textContent = stage.desc; card.appendChild(d);

      stage.steps.forEach(function (step) {
        var s = document.createElement('div'); s.className = 'step';
        var head = document.createElement('div'); head.className = 'step-head';
        var nm = document.createElement('span'); nm.className = 'step-name'; nm.textContent = step.name;
        var run = document.createElement('button'); run.className = 'run-step'; run.textContent = '▶ Run on 3×3';
        run.addEventListener('click', function () { runStepDemo(step.alg); });
        head.appendChild(nm); head.appendChild(run); s.appendChild(head);

        var alg = document.createElement('div'); alg.className = 'alg'; alg.textContent = step.alg; s.appendChild(alg);
        if (step.note) { var n = document.createElement('p'); n.className = 'note'; n.textContent = step.note; s.appendChild(n); }

        var dia = document.createElement('div'); dia.className = 'diagram';
        dia.appendChild(netDiagram(step.alg));
        var lg = document.createElement('div'); lg.className = 'legend'; lg.textContent = 'Outlined squares = affected by this algorithm.';
        dia.appendChild(lg); s.appendChild(dia);
        card.appendChild(s);
      });
      wrap.appendChild(card);
    });
  }

  // run a guide algorithm on a fresh, solved 3×3 so the effect is clear
  function runStepDemo(alg) {
    if (N !== 3) { $('sizeSelect').value = '3'; setSize(3); }
    else reset();
    runAlg(alg);
    if (sceneEl.scrollIntoView) sceneEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  /* ---------- init ---------- */
  function init() {
    buildPalette();
    buildGuide();
    setSize(9);
    applyView();

    depthRange.addEventListener('input', function () {
      depth = parseInt(depthRange.value, 10); depthOut.textContent = depth; refreshMoveLabels();
    });
    document.querySelectorAll('.seg-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        document.querySelectorAll('.seg-btn').forEach(function (x) { x.classList.remove('active'); });
        b.classList.add('active'); mode = b.dataset.mode; refreshMoveLabels();
      });
    });
    $('sizeSelect').addEventListener('change', function () { setSize(parseInt(this.value, 10)); });

    $('runAlg').addEventListener('click', function () { runAlg($('algInput').value); });
    $('invAlg').addEventListener('click', function () {
      try { runAlg(E.invertAlg($('algInput').value)); } catch (e) { flashInput(); }
    });
    $('algInput').addEventListener('keydown', function (e) { if (e.key === 'Enter') runAlg(this.value); });

    $('scrambleBtn').addEventListener('click', scramble);
    $('solveBtn').addEventListener('click', solve);
    $('resetBtn').addEventListener('click', reset);
    $('undoBtn').addEventListener('click', undo);
    $('redoBtn').addEventListener('click', redoMove);

    sceneEl.addEventListener('pointerdown', startDrag);
    document.querySelector('[data-view="reset"]').addEventListener('click', function () { stopSpin(); rotX = -26; rotY = -36; applyView(); });
    $('spinBtn').addEventListener('click', function () { spinning ? stopSpin() : startSpin(); });

    window.addEventListener('keydown', function (e) {
      if (/input|select|textarea/i.test((e.target.tagName || ''))) return;
      var k = e.key.toUpperCase();
      if ('UDLRFB'.indexOf(k) >= 0) doMove(tokenFor(k, e.shiftKey ? "'" : ''));
      else if (k === 'X' || k === 'Y' || k === 'Z') doMove(k.toLowerCase() + (e.shiftKey ? "'" : ''));
    });

    if (window.ResizeObserver) { new ResizeObserver(resizeCube).observe(sceneEl); }
    window.addEventListener('resize', resizeCube);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
