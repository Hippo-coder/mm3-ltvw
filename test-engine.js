var E = require('./cube-engine.js');

var pass = 0, fail = 0;
function ok(name, cond) {
  if (cond) { pass++; }
  else { fail++; console.log('FAIL: ' + name); }
}

// order of an algorithm on an NxN cube
function order(N, alg, cap) {
  cap = cap || 2000;
  var s = E.makeSolved(N);
  for (var k = 1; k <= cap; k++) {
    E.applyAlg(s, alg);
    if (E.isSolved(s)) return k;
  }
  return -1;
}

// ---- single face moves have order 4 (3x3) ----
['U', 'D', 'L', 'R', 'F', 'B'].forEach(function (m) {
  ok(m + ' order 4', order(3, m) === 4);
});

// ---- adjacent face pairs have order 105 (classic invariant) ----
[['R','U'],['F','U'],['F','R'],['L','U'],['B','U'],['D','R'],
 ['L','F'],['R','B'],['D','F'],['U','L']].forEach(function (p) {
  var o = order(3, p[0] + ' ' + p[1]);
  ok(p.join('') + ' order 105', o === 105);
});

// ---- sexy move (R U R' U') has order 6 ----
ok('sexy move order 6', order(3, "R U R' U'") === 6);

// ---- move then inverse = solved (random sequences) ----
function randomAlg(N, len) {
  var faces = ['U','D','L','R','F','B'];
  var mods = ['', "'", '2'];
  var out = [];
  for (var i = 0; i < len; i++) {
    var f = faces[Math.floor(Math.random() * faces.length)];
    var m = mods[Math.floor(Math.random() * mods.length)];
    // sometimes wide moves on bigger cubes
    if (N > 3 && Math.random() < 0.4) {
      var w = 2 + Math.floor(Math.random() * (Math.floor(N / 2)));
      f = (w === 2 ? f.toLowerCase() : (w + f + 'w'));
    }
    out.push(f + m);
  }
  return out.join(' ');
}

[3, 5, 9].forEach(function (N) {
  for (var t = 0; t < 50; t++) {
    var alg = randomAlg(N, 30);
    var s = E.makeSolved(N);
    E.applyAlg(s, alg);
    var solvedNow = E.isSolved(s);
    E.applyAlg(s, E.invertAlg(alg));
    ok('N=' + N + ' scramble+inverse solved', E.isSolved(s));
    ok('N=' + N + ' scramble actually scrambled', !solvedNow || alg.trim() === '');
  }
});

// ---- conjugation identities (rotation . move . rotation' == relabelled move) ----
function applied(N, alg) { var s = E.makeSolved(N); E.applyAlg(s, alg); return E.serialize(s); }
function conj(N, rot, move, rotInv) {
  return applied(N, rot + ' ' + move + ' ' + rotInv);
}
[3, 9].forEach(function (N) {
  // verified standard rotation->face mappings
  ok('N=' + N + " x U x' == F", conj(N, 'x', 'U', "x'") === applied(N, 'F'));
  ok('N=' + N + " x F x' == D", conj(N, 'x', 'F', "x'") === applied(N, 'D'));
  ok('N=' + N + " y R y' == B", conj(N, 'y', 'R', "y'") === applied(N, 'B'));
  ok('N=' + N + " y F y' == R", conj(N, 'y', 'F', "y'") === applied(N, 'R'));
  ok('N=' + N + " z U z' == L", conj(N, 'z', 'U', "z'") === applied(N, 'L'));
  ok('N=' + N + " z F z' == F", conj(N, 'z', 'F', "z'") === applied(N, 'F'));
  ok('N=' + N + ' x4 solved', E.isSolved((function(){var s=E.makeSolved(N);E.applyAlg(s,'x x x x');return s;})()));
  ok('N=' + N + ' y4 solved', E.isSolved((function(){var s=E.makeSolved(N);E.applyAlg(s,'y y y y');return s;})()));
  ok('N=' + N + ' z4 solved', E.isSolved((function(){var s=E.makeSolved(N);E.applyAlg(s,'z z z z');return s;})()));
});

// ---- 9x9 inner slice sanity ----
ok('9x9 3R order 4', order(9, '3R') === 4);
ok('9x9 5R order 4', order(9, '5R') === 4);
ok('9x9 3Rw order 4', order(9, '3Rw') === 4);

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
