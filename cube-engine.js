/* ============================================================
   NxN Rubik's Cube engine — pure state + move logic
   Works in the browser (window.CubeEngine) and in Node (module.exports)
   ============================================================

   Faces are stored as N x N arrays of color keys, indexed [row][col]
   in the natural orientation you'd see looking straight at each face
   (row 0 = top, col 0 = left).

   Standard color scheme:
     U = white   D = yellow   F = green
     B = blue    L = orange   R = red

   Moves are applied as quarter turns of a single layer about one of
   three axes:
     x axis : R / L   (depth 0 = rightmost layer)
     y axis : U / D   (depth 0 = top layer)
     z axis : F / B   (depth 0 = front layer)
   A whole-cube rotation is just every layer of an axis turned at once.
*/
(function (root) {
  'use strict';

  var FACES = ['U', 'D', 'F', 'B', 'L', 'R'];

  function makeSolved(N) {
    var faces = {};
    FACES.forEach(function (f) {
      var grid = [];
      for (var r = 0; r < N; r++) {
        var row = [];
        for (var c = 0; c < N; c++) row.push(f);
        grid.push(row);
      }
      faces[f] = grid;
    });
    return { N: N, faces: faces };
  }

  function clone(state) {
    var faces = {};
    FACES.forEach(function (f) {
      faces[f] = state.faces[f].map(function (row) { return row.slice(); });
    });
    return { N: state.N, faces: faces };
  }

  function isSolved(state) {
    return FACES.every(function (f) {
      var grid = state.faces[f];
      var first = grid[0][0];
      return grid.every(function (row) {
        return row.every(function (c) { return c === first; });
      });
    });
  }

  function serialize(state) {
    return FACES.map(function (f) {
      return state.faces[f].map(function (r) { return r.join(''); }).join('');
    }).join('|');
  }

  /* --- grid helpers --- */
  function getRow(grid, r) { return grid[r].slice(); }
  function setRow(grid, r, arr) { for (var c = 0; c < arr.length; c++) grid[r][c] = arr[c]; }
  function getCol(grid, c) {
    var out = [];
    for (var r = 0; r < grid.length; r++) out.push(grid[r][c]);
    return out;
  }
  function setCol(grid, c, arr) { for (var r = 0; r < arr.length; r++) grid[r][c] = arr[r]; }
  function rev(arr) { return arr.slice().reverse(); }

  function rotateFaceCW(grid) {
    var N = grid.length;
    var out = [];
    for (var r = 0; r < N; r++) {
      var row = [];
      for (var c = 0; c < N; c++) row.push(grid[N - 1 - c][r]);
      out.push(row);
    }
    for (var i = 0; i < N; i++) grid[i] = out[i];
  }
  function rotateFaceCCW(grid) {
    var N = grid.length;
    var out = [];
    for (var r = 0; r < N; r++) {
      var row = [];
      for (var c = 0; c < N; c++) row.push(grid[c][N - 1 - r]);
      out.push(row);
    }
    for (var i = 0; i < N; i++) grid[i] = out[i];
  }

  /* --- single clockwise quarter turns of one layer --- */

  // x axis, "R" direction (clockwise viewed from the right)
  function quarterX(state, depth) {
    var N = state.N, f = state.faces;
    var col = N - 1 - depth;   // column index on U, F, D
    var bcol = depth;          // mirrored column index on B
    var temp = getCol(f.U, col);
    setCol(f.U, col, getCol(f.F, col));
    setCol(f.F, col, getCol(f.D, col));
    setCol(f.D, col, rev(getCol(f.B, bcol)));
    setCol(f.B, bcol, rev(temp));
    if (depth === 0) rotateFaceCW(f.R);
    if (depth === N - 1) rotateFaceCCW(f.L);
  }

  // y axis, "U" direction (clockwise viewed from the top)
  function quarterY(state, depth) {
    var N = state.N, f = state.faces;
    var row = depth;
    var temp = getRow(f.F, row);
    setRow(f.F, row, getRow(f.R, row));
    setRow(f.R, row, getRow(f.B, row));
    setRow(f.B, row, getRow(f.L, row));
    setRow(f.L, row, temp);
    if (depth === 0) rotateFaceCW(f.U);
    if (depth === N - 1) rotateFaceCCW(f.D);
  }

  // z axis, "F" direction (clockwise viewed from the front)
  // Cycle of stickers (cw): U-strip -> R-strip -> D-strip -> L-strip -> U-strip
  function quarterZ(state, depth) {
    var N = state.N, f = state.faces;
    var uRow = N - 1 - depth, dRow = depth, rCol = depth, lCol = N - 1 - depth;
    var u = getRow(f.U, uRow);
    var r = getCol(f.R, rCol);
    var d = getRow(f.D, dRow);
    var l = getCol(f.L, lCol);
    setCol(f.R, rCol, u);        // R col  = U row   (same order)
    setRow(f.D, dRow, rev(r));   // D row  = reverse(R col)
    setCol(f.L, lCol, d);        // L col  = D row   (same order)
    setRow(f.U, uRow, rev(l));   // U row  = reverse(L col)
    if (depth === 0) rotateFaceCW(f.F);
    if (depth === N - 1) rotateFaceCCW(f.B);
  }

  var QUARTER = { x: quarterX, y: quarterY, z: quarterZ };

  // Turn the given layers (depths) of an axis, `quarters` clockwise quarter turns.
  function rotate(state, axis, depths, quarters) {
    var q = ((quarters % 4) + 4) % 4;
    var fn = QUARTER[axis];
    for (var i = 0; i < q; i++) {
      for (var d = 0; d < depths.length; d++) fn(state, depths[d]);
    }
  }

  /* --- notation parsing --- */
  // face -> axis, direction sign, and how a 1-based layer index maps to a depth
  var FACE_INFO = {
    R: { axis: 'x', sign: 1, depth: function (i, N) { return i - 1; } },
    L: { axis: 'x', sign: -1, depth: function (i, N) { return N - i; } },
    U: { axis: 'y', sign: 1, depth: function (i, N) { return i - 1; } },
    D: { axis: 'y', sign: -1, depth: function (i, N) { return N - i; } },
    F: { axis: 'z', sign: 1, depth: function (i, N) { return i - 1; } },
    B: { axis: 'z', sign: -1, depth: function (i, N) { return N - i; } }
  };
  var WIDE = { u: 'U', d: 'D', l: 'L', r: 'R', f: 'F', b: 'B' };

  // Parse one token like R, R', R2, Rw, 3Rw', 3R, r, x, y2, z'
  function parseToken(tok, N) {
    var m = /^(\d*)([UDLRFBudlrfbxyz])(w?)(['2]?)$/.exec(tok.trim());
    if (!m) throw new Error('Bad move: "' + tok + '"');
    var num = m[1] ? parseInt(m[1], 10) : 0;
    var letter = m[2];
    var wide = m[3] === 'w';
    var mod = m[4];
    var baseQuarter = mod === '\'' ? -1 : (mod === '2' ? 2 : 1);

    // whole-cube rotations
    if (letter === 'x' || letter === 'y' || letter === 'z') {
      var depthsAll = [];
      for (var d = 0; d < N; d++) depthsAll.push(d);
      return { axis: letter, depths: depthsAll, quarters: baseQuarter };
    }

    var face = letter;
    var lowerWide = false;
    if (WIDE[letter]) { face = WIDE[letter]; lowerWide = true; }
    var info = FACE_INFO[face];

    var layers = [];
    if (wide || lowerWide) {
      var width = wide ? (num || 2) : 2; // Rw=2, 3Rw=3, r=2
      for (var i = 1; i <= width; i++) layers.push(i);
    } else if (num >= 1) {
      layers.push(num);                  // single inner slice, e.g. 3R
    } else {
      layers.push(1);                    // outer face
    }

    var depths = layers.map(function (i) { return info.depth(i, N); });
    var quarters = info.sign * baseQuarter;
    return { axis: info.axis, depths: depths, quarters: quarters };
  }

  function parseAlg(alg) {
    return alg.trim().split(/\s+/).filter(function (t) { return t.length; });
  }

  function applyMove(state, tok) {
    var p = parseToken(tok, state.N);
    rotate(state, p.axis, p.depths, p.quarters);
    return state;
  }

  function applyAlg(state, alg) {
    parseAlg(alg).forEach(function (t) { applyMove(state, t); });
    return state;
  }

  // Invert an algorithm string ("R U2 F'" -> "F U2 R'")
  function invertAlg(alg) {
    return parseAlg(alg).map(function (t) {
      if (/2$/.test(t)) return t;
      if (/'$/.test(t)) return t.slice(0, -1);
      return t + '\'';
    }).reverse().join(' ');
  }

  var API = {
    FACES: FACES,
    makeSolved: makeSolved,
    clone: clone,
    isSolved: isSolved,
    serialize: serialize,
    rotate: rotate,
    parseToken: parseToken,
    parseAlg: parseAlg,
    applyMove: applyMove,
    applyAlg: applyAlg,
    invertAlg: invertAlg
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.CubeEngine = API;
})(typeof window !== 'undefined' ? window : globalThis);
