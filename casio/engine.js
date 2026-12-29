/* Casio fx-991CW / ClassWiz Flagship Scientific Calculator Engine (UMD, Zero Dependencies) */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CasioEngine = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ==================== Complex Arithmetic ====================
  function C(re, im) {
    return { re: Number(re) || 0, im: Number(im) || 0 };
  }
  function isC(x) { return x && typeof x === 'object' && 're' in x && 'im' in x; }
  function asC(x) { return isC(x) ? x : C(x, 0); }
  function cClean(z) {
    var re = Math.abs(z.re) < 1e-13 ? 0 : z.re;
    var im = Math.abs(z.im) < 1e-13 ? 0 : z.im;
    return C(re, im);
  }
  function cAdd(a, b) { return C(a.re + b.re, a.im + b.im); }
  function cSub(a, b) { return C(a.re - b.re, a.im - b.im); }
  function cMul(a, b) { return C(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re); }
  function cDiv(a, b) {
    var d = b.re * b.re + b.im * b.im;
    if (d === 0) throw new Error('数学错误：除以 0');
    return C((a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d);
  }
  function cAbs(a) { return Math.hypot(a.re, a.im); }
  function cArg(a) { return Math.atan2(a.im, a.re); }
  function cConj(a) { return C(a.re, -a.im); }
  function cExp(a) {
    var er = Math.exp(a.re);
    return C(er * Math.cos(a.im), er * Math.sin(a.im));
  }
  function cLn(a) {
    var r = cAbs(a);
    if (r === 0) throw new Error('数学错误：ln(0)');
    return C(Math.log(r), cArg(a));
  }
  function cSqrt(a) {
    var r = cAbs(a);
    if (r === 0) return C(0, 0);
    if (a.im === 0 && a.re >= 0) return C(Math.sqrt(a.re), 0);
    if (a.im === 0 && a.re < 0) return C(0, Math.sqrt(-a.re));
    var re = Math.sqrt((r + a.re) / 2);
    var im = (a.im >= 0 ? 1 : -1) * Math.sqrt((r - a.re) / 2);
    return C(re, im);
  }
  function cPow(a, b) {
    if (a.re === 0 && a.im === 0) {
      if (b.re === 0 && b.im === 0) return C(1, 0);
      if (b.re > 0 && b.im === 0) return C(0, 0);
      throw new Error('数学错误：0 的负/复数次幂');
    }
    if (a.im === 0 && b.im === 0 && Number.isInteger(b.re) && Math.abs(b.re) <= 1000) {
      return C(Math.pow(a.re, b.re), 0);
    }
    if (a.im === 0 && a.re > 0 && b.im === 0) {
      return C(Math.pow(a.re, b.re), 0);
    }
    // Odd real root of negative real number
    if (a.im === 0 && a.re < 0 && b.im === 0) {
      var inv = 1 / b.re;
      if (Number.isFinite(inv) && Math.abs(inv - Math.round(inv)) < 1e-9 && Math.abs(Math.round(inv)) % 2 === 1) {
        return C(-Math.pow(-a.re, b.re), 0);
      }
    }
    return cClean(cExp(cMul(b, cLn(a))));
  }
  function cSin(z) {
    if (z.im === 0) return C(Math.sin(z.re), 0);
    return C(Math.sin(z.re) * Math.cosh(z.im), Math.cos(z.re) * Math.sinh(z.im));
  }
  function cCos(z) {
    if (z.im === 0) return C(Math.cos(z.re), 0);
    return C(Math.cos(z.re) * Math.cosh(z.im), -Math.sin(z.re) * Math.sinh(z.im));
  }
  function cTan(z) { return cDiv(cSin(z), cCos(z)); }
  function cSinh(z) { return C(Math.sinh(z.re) * Math.cos(z.im), Math.cosh(z.re) * Math.sin(z.im)); }
  function cCosh(z) { return C(Math.cosh(z.re) * Math.cos(z.im), Math.sinh(z.re) * Math.sin(z.im)); }
  function cTanh(z) { return cDiv(cSinh(z), cCosh(z)); }
  function cAsin(z) {
    if (z.im === 0 && Math.abs(z.re) <= 1) return C(Math.asin(z.re), 0);
    // -i ln(iz + sqrt(1 - z^2))
    var t = cAdd(C(-z.im, z.re), cSqrt(cSub(C(1, 0), cMul(z, z))));
    var l = cLn(t);
    return C(l.im, -l.re);
  }
  function cAcos(z) {
    if (z.im === 0 && Math.abs(z.re) <= 1) return C(Math.acos(z.re), 0);
    return cSub(C(Math.PI / 2, 0), cAsin(z));
  }
  function cAtan(z) {
    if (z.im === 0) return C(Math.atan(z.re), 0);
    // (i/2) ln((i+z)/(i-z))
    var iz = C(0, 1);
    var l = cLn(cDiv(cAdd(iz, z), cSub(iz, z)));
    return C(-l.im / 2, l.re / 2);
  }
  function cAsinh(z) { return cLn(cAdd(z, cSqrt(cAdd(cMul(z, z), C(1, 0))))); }
  function cAcosh(z) { return cLn(cAdd(z, cMul(cSqrt(cAdd(z, C(1, 0))), cSqrt(cSub(z, C(1, 0)))))); }
  function cAtanh(z) { return cMul(C(0.5, 0), cLn(cDiv(cAdd(C(1, 0), z), cSub(C(1, 0), z)))); }

  // ==================== Gamma / Factorial / Combinatorics ====================
  var LANCZOS_C = [
    0.99999999999980993, 676.5203681218851, -1259.1392167224028,
    771.32342877765313, -176.61502916214059, 12.507343278686905,
    -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7,
  ];
  function gammaReal(z) {
    if (z < 0.5) return Math.PI / (Math.sin(Math.PI * z) * gammaReal(1 - z));
    z -= 1;
    var x = LANCZOS_C[0];
    for (var i = 1; i < 9; i++) x += LANCZOS_C[i] / (z + i);
    var t = z + 7.5;
    return Math.sqrt(2 * Math.PI) * Math.pow(t, z + 0.5) * Math.exp(-t) * x;
  }
  function factorial(n) {
    if (!Number.isFinite(n)) throw new Error('数学错误：阶乘参数无效');
    if (Number.isInteger(n) && n >= 0) {
      if (n > 170) throw new Error('超出范围：阶乘溢出');
      var res = 1;
      for (var i = 2; i <= n; i++) res *= i;
      return res;
    }
    if (Number.isInteger(n) && n < 0) throw new Error('数学错误：负整数无阶乘');
    return gammaReal(n + 1);
  }
  function nPr(n, r) {
    n = Math.round(n); r = Math.round(r);
    if (n < 0 || r < 0 || r > n) throw new Error('数学错误：nPr 参数范围');
    var res = 1;
    for (var i = 0; i < r; i++) res *= (n - i);
    return res;
  }
  function nCr(n, r) {
    n = Math.round(n); r = Math.round(r);
    if (n < 0 || r < 0 || r > n) throw new Error('数学错误：nCr 参数范围');
    r = Math.min(r, n - r);
    var res = 1;
    for (var i = 1; i <= r; i++) res = res * (n - r + i) / i;
    return Math.round(res);
  }
  function gcd(a, b) {
    a = Math.abs(Math.round(a)); b = Math.abs(Math.round(b));
    while (b) { var t = b; b = a % b; a = t; }
    return a;
  }
  function lcm(a, b) {
    a = Math.abs(Math.round(a)); b = Math.abs(Math.round(b));
    return (a === 0 || b === 0) ? 0 : Math.abs(a / gcd(a, b) * b);
  }

  // ==================== Angle Helpers ====================
  function toRad(val, mode) {
    if (mode === 'DEG') return val * Math.PI / 180;
    if (mode === 'GRAD') return val * Math.PI / 200;
    return val;
  }
  function fromRad(val, mode) {
    if (mode === 'DEG') return val * 180 / Math.PI;
    if (mode === 'GRAD') return val * 200 / Math.PI;
    return val;
  }

  // ==================== Expression Tokenizer & Recursive-Descent Parser ====================
  var FUNCS = {
    sin: 1, cos: 1, tan: 1, csc: 1, sec: 1, cot: 1,
    asin: 1, acos: 1, atan: 1, arcsin: 1, arccos: 1, arctan: 1,
    sinh: 1, cosh: 1, tanh: 1, asinh: 1, acosh: 1, atanh: 1,
    ln: 1, log: 1, log10: 1, log2: 1, logb: 2,
    sqrt: 1, cbrt: 1, nroot: 2, exp: 1, abs: 1, arg: 1, conj: 1,
    re: 1, im: 1, floor: 1, ceil: 1, round: 1, rnd: 2, fact: 1, gamma: 1,
    nPr: 2, nCr: 2, gcd: 2, lcm: 2, Pol: 2, Rec: 2, Ran: 0, RanInt: 2,
    min: -1, max: -1,
    // Calculus & discrete (receive raw AST nodes!)
    int: 3, diff: 2, sum: 3, prod: 3,
  };
  var FUNC_LOWER = {};
  Object.keys(FUNCS).forEach(function (k) { FUNC_LOWER[k.toLowerCase()] = k; });

  function tokenize(input) {
    var s = String(input || '')
      .replace(/×/g, '*')
      .replace(/÷/g, '/')
      .replace(/−|–|—/g, '-')
      .replace(/π/g, 'pi')
      .replace(/√/g, 'sqrt')
      .replace(/∛/g, 'cbrt')
      .replace(/∫/g, 'int')
      .replace(/∑|Σ/g, 'sum')
      .replace(/∏|Π/g, 'prod')
      .replace(/²/g, '^2')
      .replace(/³/g, '^3')
      .replace(/⁻¹/g, '^(-1)')
      .replace(/∠/g, '@')
      .replace(/（/g, '(')
      .replace(/）/g, ')')
      .replace(/，/g, ',')
      // Sexagesimal DMS literals: e.g. 30°15′30″, 30°15°30°, 30°15′, 12°30°
      .replace(/(\d+(?:\.\d+)?)\s*°\s*(\d+(?:\.\d+)?)\s*[′'°]\s*(\d+(?:\.\d+)?)\s*[″"°]?/g, function (_, d, m, sec) {
        return '(' + d + '+' + m + '/60+' + sec + '/3600)';
      })
      .replace(/(\d+(?:\.\d+)?)\s*°\s*(\d+(?:\.\d+)?)\s*[′'°]/g, function (_, d, m) {
        return '(' + d + '+' + m + '/60)';
      })
      .replace(/°/g, ' degop ')
      .replace(/ʳ/g, ' radop ')
      .replace(/ᵍ/g, ' gradop ');

    var tokens = [];
    var i = 0;
    while (i < s.length) {
      var ch = s[i];
      if (/\s/.test(ch)) { i++; continue; }
      // Number literal (with optional scientific notation e/E)
      if (/\d/.test(ch) || (ch === '.' && i + 1 < s.length && /\d/.test(s[i + 1]))) {
        var j = i;
        while (j < s.length && /[\d.]/.test(s[j])) j++;
        if (j < s.length && (s[j] === 'E' || (s[j] === 'e' && j + 1 < s.length && /[+-]?\d/.test(s.slice(j + 1, j + 3)))) && !/[A-Za-z]/.test(s[j + 1] || '')) {
          var k = j + 1;
          if (k < s.length && (s[k] === '+' || s[k] === '-')) k++;
          if (k < s.length && /\d/.test(s[k])) {
            while (k < s.length && /\d/.test(s[k])) k++;
            j = k;
          }
        }
        tokens.push({ t: 'num', v: parseFloat(s.slice(i, j)) });
        i = j;
        continue;
      }
      // Identifier (handle infix 5C2 / 5P3 / 5nCr2 / 5nPr3 cleanly)
      if (/[A-Za-z_]/.test(ch)) {
        var prevTok = tokens.length ? tokens[tokens.length - 1] : null;
        var canInfix = prevTok && (prevTok.t === 'num' || prevTok.t === 'rp' || prevTok.t === 'id');
        if (canInfix && (ch === 'C' || ch === 'P') && (i + 1 < s.length && /[\d(]/.test(s[i + 1]))) {
          tokens.push({ t: 'op', v: ch === 'C' ? 'nCr' : 'nPr' });
          i++;
          continue;
        }
        if (canInfix && (s.slice(i, i + 3) === 'nCr' || s.slice(i, i + 3) === 'nPr') && (i + 3 < s.length && /[\d(]/.test(s[i + 3]))) {
          tokens.push({ t: 'op', v: s.slice(i, i + 3) });
          i += 3;
          continue;
        }
        var j2 = i;
        while (j2 < s.length && /[A-Za-z0-9_]/.test(s[j2])) j2++;
        var name = s.slice(i, j2);
        if (name === 'degop') {
          tokens.push({ t: 'post', v: 'deg' });
        } else if (name === 'radop') {
          tokens.push({ t: 'post', v: 'rad' });
        } else if (name === 'gradop') {
          tokens.push({ t: 'post', v: 'grad' });
        } else if (name === 'nCr' || name === 'nPr' || name === 'C' || name === 'P') {
          if (canInfix) {
            tokens.push({ t: 'op', v: (name === 'C' || name === 'nCr') ? 'nCr' : 'nPr' });
          } else {
            tokens.push({ t: 'id', v: name });
          }
        } else {
          tokens.push({ t: 'id', v: name });
        }
        i = j2;
        continue;
      }
      if (ch === '(') { tokens.push({ t: 'lp', v: '(' }); i++; continue; }
      if (ch === ')') { tokens.push({ t: 'rp', v: ')' }); i++; continue; }
      if (ch === ',') { tokens.push({ t: 'comma', v: ',' }); i++; continue; }
      if (ch === '!' || ch === '%') { tokens.push({ t: 'post', v: ch }); i++; continue; }
      if ('+-*/^@'.indexOf(ch) !== -1) { tokens.push({ t: 'op', v: ch }); i++; continue; }
      throw new Error('语法错误：无法识别字符 "' + ch + '"');
    }

    // Insert implicit multiplication tokens
    var out = [];
    for (var idx = 0; idx < tokens.length; idx++) {
      var cur = tokens[idx];
      if (out.length) {
        var prev = out[out.length - 1];
        var prevEndsVal = (prev.t === 'num' || prev.t === 'rp' || prev.t === 'post' || (prev.t === 'id' && !FUNC_LOWER[prev.v.toLowerCase()]));
        var curStartsVal = (cur.t === 'num' || cur.t === 'lp' || cur.t === 'id');
        if (prevEndsVal && curStartsVal) {
          // Don't multiply before postfix-like identifiers that already became 'op'
          out.push({ t: 'op', v: '*' });
        }
      }
      out.push(cur);
    }
    return out;
  }

  function parseAST(tokens) {
    var pos = 0;
    function peek() { return tokens[pos] || null; }
    function eat() { return tokens[pos++]; }

    function parseAddSub() {
      var node = parseMulDiv();
      while (peek() && peek().t === 'op' && (peek().v === '+' || peek().v === '-')) {
        var op = eat().v;
        node = { type: 'bin', op: op, left: node, right: parseMulDiv() };
      }
      return node;
    }
    function parseMulDiv() {
      var node = parseComb();
      while (peek() && peek().t === 'op' && (peek().v === '*' || peek().v === '/')) {
        var op = eat().v;
        node = { type: 'bin', op: op, left: node, right: parseComb() };
      }
      return node;
    }
    function parseComb() {
      var node = parseUnary();
      while (peek() && peek().t === 'op' && (peek().v === 'nCr' || peek().v === 'nPr' || peek().v === '@')) {
        var op = eat().v;
        node = { type: 'bin', op: op, left: node, right: parseUnary() };
      }
      return node;
    }
    function parseUnary() {
      if (peek() && peek().t === 'op' && (peek().v === '+' || peek().v === '-')) {
        var op = eat().v;
        return { type: 'unary', op: op, arg: parseUnary() };
      }
      return parsePow();
    }
    function parsePow() {
      var base = parsePostfix();
      if (peek() && peek().t === 'op' && peek().v === '^') {
        eat();
        var exp = parseUnary();
        return { type: 'bin', op: '^', left: base, right: exp };
      }
      return base;
    }
    function parsePostfix() {
      var node = parsePrimary();
      while (peek() && peek().t === 'post') {
        var p = eat().v;
        node = { type: 'post', op: p, arg: node };
      }
      return node;
    }
    function parsePrimary() {
      var tk = peek();
      if (!tk) throw new Error('语法错误：表达式不完整');
      if (tk.t === 'num') { eat(); return { type: 'num', v: tk.v }; }
      if (tk.t === 'lp') {
        eat();
        var inner = parseAddSub();
        if (!peek() || peek().t !== 'rp') throw new Error('语法错误：缺少右括号 )');
        eat();
        return inner;
      }
      if (tk.t === 'id') {
        eat();
        var fn = FUNC_LOWER[tk.v.toLowerCase()];
        if (fn && peek() && peek().t === 'lp') {
          eat();
          var args = [];
          if (peek() && peek().t !== 'rp') {
            args.push(parseAddSub());
            while (peek() && peek().t === 'comma') {
              eat();
              args.push(parseAddSub());
            }
          }
          if (!peek() || peek().t !== 'rp') throw new Error('语法错误：函数 ' + fn + ' 缺少右括号 )');
          eat();
          return { type: 'call', name: fn, args: args };
        }
        return { type: 'id', name: tk.v };
      }
      throw new Error('语法错误：意外标记 "' + tk.v + '"');
    }

    var ast = parseAddSub();
    if (pos < tokens.length) throw new Error('语法错误：多余内容 "' + tokens[pos].v + '"');
    return ast;
  }

  // Numerical Integration (15-point Gauss-Kronrod adaptive quadrature)
  var GK_X = [0.9914553711208126, 0.9491079123427585, 0.8648644233597691, 0.7415311855993945, 0.5860872354376911, 0.4058451513773972, 0.2077849550078985, 0];
  var GK_W = [0.0229353220105292, 0.0630920926299785, 0.1047900103222502, 0.1406532597155259, 0.1690047266392679, 0.1903505780647854, 0.2044329400752989, 0.2094821410847278];
  var G7_W = [0.1294849661688697, 0.2797053914892766, 0.3818300505051189, 0.4179591836734694];

  function gk15(f, a, b) {
    var mid = (a + b) * 0.5, half = (b - a) * 0.5;
    var f0 = f(mid);
    var ik = GK_W[7] * f0;
    var ig = G7_W[3] * f0;
    for (var i = 0; i < 7; i++) {
      var fv = f(mid + half * GK_X[i]) + f(mid - half * GK_X[i]);
      ik += GK_W[i] * fv;
      if (i % 2 === 1) ig += G7_W[(i - 1) >> 1] * fv;
    }
    ik *= half; ig *= half;
    return { val: ik, err: Math.abs(ik - ig) };
  }
  function integrateReal(f, a, b) {
    if (a === b) return 0;
    var sign = 1;
    if (a > b) { var t = a; a = b; b = t; sign = -1; }
    function adapt(lo, hi, depth, tol) {
      var res = gk15(f, lo, hi);
      if (res.err <= tol || depth <= 0 || Math.abs(hi - lo) < 1e-12) return res.val;
      var m = (lo + hi) * 0.5;
      return adapt(lo, m, depth - 1, tol * 0.5) + adapt(m, hi, depth - 1, tol * 0.5);
    }
    return sign * adapt(a, b, 12, 1e-10);
  }

  function diffReal(f, x0) {
    var h = Math.max(1e-5, Math.abs(x0) * 1e-5);
    function d1(step) { return (f(x0 + step) - f(x0 - step)) / (2 * step); }
    var a1 = d1(h), a2 = d1(h * 0.5), a3 = d1(h * 0.25);
    var r1 = (4 * a2 - a1) / 3;
    var r2 = (4 * a3 - a2) / 3;
    return (16 * r2 - r1) / 15;
  }

  function evalAST(node, opts) {
    var angle = opts.angle || 'DEG';
    var vars = opts.vars || {};
    var complexMode = !!opts.complex;

    function needReal(z, label) {
      if (Math.abs(z.im) > 1e-10) throw new Error('数学错误：' + label + ' 仅支持实数');
      return z.re;
    }

    switch (node.type) {
      case 'num': return C(node.v, 0);
      case 'id': {
        var k = node.name;
        var kl = k.toLowerCase();
        if (kl === 'pi') return C(Math.PI, 0);
        if (kl === 'e' && !(k in vars)) return C(Math.E, 0);
        if (kl === 'i' && !(k in vars)) return C(0, 1);
        if (kl === 'ans') return asC(vars.Ans !== undefined ? vars.Ans : 0);
        if (kl === 'preans') return asC(vars.PreAns !== undefined ? vars.PreAns : 0);
        if (k in vars) return asC(vars[k]);
        if (k.toUpperCase() in vars) return asC(vars[k.toUpperCase()]);
        if (kl in vars) return asC(vars[kl]);
        throw new Error('变量未定义：' + k);
      }
      case 'unary': {
        var v = evalAST(node.arg, opts);
        return node.op === '-' ? C(-v.re, -v.im) : v;
      }
      case 'post': {
        var pv = evalAST(node.arg, opts);
        if (node.op === '!') return C(factorial(needReal(pv, '阶乘')), 0);
        if (node.op === '%') return C(pv.re / 100, pv.im / 100);
        if (node.op === 'deg') {
          var dv = needReal(pv, '角度');
          return C(angle === 'DEG' ? dv : (angle === 'RAD' ? dv * Math.PI / 180 : dv * 10 / 9), 0);
        }
        if (node.op === 'rad') {
          var rv = needReal(pv, '弧度');
          return C(angle === 'RAD' ? rv : (angle === 'DEG' ? rv * 180 / Math.PI : rv * 200 / Math.PI), 0);
        }
        if (node.op === 'grad') {
          var gv = needReal(pv, '梯度');
          return C(angle === 'GRAD' ? gv : (angle === 'DEG' ? gv * 0.9 : gv * Math.PI / 200), 0);
        }
        throw new Error('未知后缀运算符');
      }
      case 'bin': {
        var L = evalAST(node.left, opts);
        var R = evalAST(node.right, opts);
        if (node.op === '+') return cAdd(L, R);
        if (node.op === '-') return cSub(L, R);
        if (node.op === '*') return cMul(L, R);
        if (node.op === '/') return cDiv(L, R);
        if (node.op === '^') return cPow(L, R);
        if (node.op === 'nCr') return C(nCr(needReal(L, 'nCr'), needReal(R, 'nCr')), 0);
        if (node.op === 'nPr') return C(nPr(needReal(L, 'nPr'), needReal(R, 'nPr')), 0);
        if (node.op === '@') {
          var rad = toRad(needReal(R, '极坐标角'), angle);
          var mag = needReal(L, '极坐标模');
          return cClean(C(mag * Math.cos(rad), mag * Math.sin(rad)));
        }
        throw new Error('未知运算符：' + node.op);
      }
      case 'call': {
        var fn = node.name;
        var a = node.args;
        // Calculus & discrete operators bind `x`
        if (fn === 'int') {
          if (a.length !== 3) throw new Error('用法：int(表达式, 下限, 上限)');
          var lo = needReal(evalAST(a[1], opts), '积分下限');
          var hi = needReal(evalAST(a[2], opts), '积分上限');
          var bodyF = function (xv) {
            var subVars = Object.assign({}, vars, { x: xv, X: xv });
            return evalAST(a[0], Object.assign({}, opts, { vars: subVars })).re;
          };
          return C(integrateReal(bodyF, lo, hi), 0);
        }
        if (fn === 'diff') {
          if (a.length !== 2) throw new Error('用法：diff(表达式, x0)');
          var x0 = needReal(evalAST(a[1], opts), '求导点');
          var dF = function (xv) {
            var subVars = Object.assign({}, vars, { x: xv, X: xv });
            return evalAST(a[0], Object.assign({}, opts, { vars: subVars })).re;
          };
          return C(diffReal(dF, x0), 0);
        }
        if (fn === 'sum' || fn === 'prod') {
          if (a.length !== 3) throw new Error('用法：' + fn + '(表达式, 起点, 终点)');
          var sLo = Math.round(needReal(evalAST(a[1], opts), '起点'));
          var sHi = Math.round(needReal(evalAST(a[2], opts), '终点'));
          if (Math.abs(sHi - sLo) > 200000) throw new Error('超出范围：循环次数上限 200,000');
          var acc = C(fn === 'sum' ? 0 : 1, 0);
          for (var idx = sLo; idx <= sHi; idx++) {
            var subV = Object.assign({}, vars, { x: idx, X: idx });
            var term = evalAST(a[0], Object.assign({}, opts, { vars: subV }));
            acc = fn === 'sum' ? cAdd(acc, term) : cMul(acc, term);
          }
          return acc;
        }
        var ev = a.map(function (nd) { return evalAST(nd, opts); });
        switch (fn) {
          case 'sin': return cClean(cSin(ev[0].im === 0 ? C(toRad(ev[0].re, angle), 0) : ev[0]));
          case 'cos': return cClean(cCos(ev[0].im === 0 ? C(toRad(ev[0].re, angle), 0) : ev[0]));
          case 'tan': {
            if (ev[0].im === 0 && angle === 'DEG' && Math.abs(((ev[0].re % 180) + 180) % 180 - 90) < 1e-10) {
              throw new Error('数学错误：tan(90°) 未定义');
            }
            return cClean(cTan(ev[0].im === 0 ? C(toRad(ev[0].re, angle), 0) : ev[0]));
          }
          case 'csc': return cDiv(C(1, 0), cSin(ev[0].im === 0 ? C(toRad(ev[0].re, angle), 0) : ev[0]));
          case 'sec': return cDiv(C(1, 0), cCos(ev[0].im === 0 ? C(toRad(ev[0].re, angle), 0) : ev[0]));
          case 'cot': return cDiv(cCos(ev[0].im === 0 ? C(toRad(ev[0].re, angle), 0) : ev[0]), cSin(ev[0].im === 0 ? C(toRad(ev[0].re, angle), 0) : ev[0]));
          case 'asin': case 'arcsin': {
            var ar = cAsin(ev[0]);
            return ar.im === 0 ? cClean(C(fromRad(ar.re, angle), 0)) : ar;
          }
          case 'acos': case 'arccos': {
            var ac = cAcos(ev[0]);
            return ac.im === 0 ? cClean(C(fromRad(ac.re, angle), 0)) : ac;
          }
          case 'atan': case 'arctan': {
            var at = cAtan(ev[0]);
            return at.im === 0 ? cClean(C(fromRad(at.re, angle), 0)) : at;
          }
          case 'sinh': return cClean(cSinh(ev[0]));
          case 'cosh': return cClean(cCosh(ev[0]));
          case 'tanh': return cClean(cTanh(ev[0]));
          case 'asinh': return cClean(cAsinh(ev[0]));
          case 'acosh': return cClean(cAcosh(ev[0]));
          case 'atanh': return cClean(cAtanh(ev[0]));
          case 'ln': return cClean(cLn(ev[0]));
          case 'log': case 'log10': return cClean(cDiv(cLn(ev[0]), C(Math.LN10, 0)));
          case 'log2': return cClean(cDiv(cLn(ev[0]), C(Math.LN2, 0)));
          case 'logb': return cClean(cDiv(cLn(ev[1]), cLn(ev[0])));
          case 'sqrt': {
            if (!complexMode && ev[0].im === 0 && ev[0].re < 0) throw new Error('数学错误：实数模式负数开方（请切到复数模式）');
            return cClean(cSqrt(ev[0]));
          }
          case 'cbrt': {
            if (ev[0].im === 0) return C(Math.cbrt(ev[0].re), 0);
            return cClean(cPow(ev[0], C(1 / 3, 0)));
          }
          case 'nroot': {
            if (!complexMode && ev[0].im === 0 && ev[1].im === 0 && ev[1].re < 0) {
              var rn = Math.round(ev[0].re);
              if (Math.abs(ev[0].re - rn) < 1e-10 && Math.abs(rn) % 2 === 1) {
                return C(-Math.pow(-ev[1].re, 1 / rn), 0);
              }
            }
            return cClean(cPow(ev[1], cDiv(C(1, 0), ev[0])));
          }
          case 'exp': return cClean(cExp(ev[0]));
          case 'abs': return C(cAbs(ev[0]), 0);
          case 'arg': return C(fromRad(cArg(ev[0]), angle), 0);
          case 'conj': return cConj(ev[0]);
          case 're': return C(ev[0].re, 0);
          case 'im': return C(ev[0].im, 0);
          case 'floor': return C(Math.floor(needReal(ev[0], 'floor')), 0);
          case 'ceil': return C(Math.ceil(needReal(ev[0], 'ceil')), 0);
          case 'round': return C(Math.round(needReal(ev[0], 'round')), 0);
          case 'rnd': {
            var dec = Math.max(0, Math.min(12, Math.round(needReal(ev[1], 'rnd'))));
            var f10 = Math.pow(10, dec);
            return C(Math.round(needReal(ev[0], 'rnd') * f10) / f10, 0);
          }
          case 'fact': return C(factorial(needReal(ev[0], 'fact')), 0);
          case 'gamma': return C(gammaReal(needReal(ev[0], 'gamma')), 0);
          case 'nPr': return C(nPr(needReal(ev[0], 'nPr'), needReal(ev[1], 'nPr')), 0);
          case 'nCr': return C(nCr(needReal(ev[0], 'nCr'), needReal(ev[1], 'nCr')), 0);
          case 'gcd': return C(gcd(needReal(ev[0], 'gcd'), needReal(ev[1], 'gcd')), 0);
          case 'lcm': return C(lcm(needReal(ev[0], 'lcm'), needReal(ev[1], 'lcm')), 0);
          case 'Pol': {
            var px = needReal(ev[0], 'Pol'), py = needReal(ev[1], 'Pol');
            return C(Math.hypot(px, py), 0);
          }
          case 'Rec': {
            var rr = needReal(ev[0], 'Rec'), th = toRad(needReal(ev[1], 'Rec'), angle);
            return C(rr * Math.cos(th), 0);
          }
          case 'Ran': return C(Math.random(), 0);
          case 'RanInt': {
            var rLo = Math.ceil(needReal(ev[0], 'RanInt')), rHi = Math.floor(needReal(ev[1], 'RanInt'));
            return C(rLo + Math.floor(Math.random() * (rHi - rLo + 1)), 0);
          }
          case 'min': return C(Math.min.apply(null, ev.map(function (z) { return needReal(z, 'min'); })), 0);
          case 'max': return C(Math.max.apply(null, ev.map(function (z) { return needReal(z, 'max'); })), 0);
        }
        throw new Error('未知函数：' + fn);
      }
    }
  }

  function evalExpr(expr, opts) {
    opts = opts || {};
    var tokens = tokenize(expr);
    if (!tokens.length) return C(0, 0);
    var ast = parseAST(tokens);
    return cClean(evalAST(ast, opts));
  }

  // ==================== Exact Formatter (S⇔D, DMS, ENG, FACT) ====================
  function toFraction(x, maxDen) {
    maxDen = maxDen || 10000;
    if (!Number.isFinite(x)) return null;
    var sign = x < 0 ? -1 : 1;
    var ax = Math.abs(x);
    if (ax < 1e-12) return { n: 0, d: 1 };
    if (Math.abs(ax - Math.round(ax)) < 1e-10) return { n: sign * Math.round(ax), d: 1 };
    var h1 = 1, h2 = 0, k1 = 0, k2 = 1, b = ax;
    for (var i = 0; i < 32; i++) {
      var a = Math.floor(b);
      var h = a * h1 + h2;
      var k = a * k1 + k2;
      if (k > maxDen) break;
      h2 = h1; h1 = h; k2 = k1; k1 = k;
      if (Math.abs(ax - h / k) < 1e-10) {
        var g = gcd(h, k);
        return { n: sign * (h / g), d: k / g };
      }
      var rem = b - a;
      if (rem < 1e-12) break;
      b = 1 / rem;
    }
    return null;
  }

  var SURDS = [2, 3, 5, 6, 7, 10, 11, 13, 14, 15];
  function formatExactReal(x) {
    if (!Number.isFinite(x)) return null;
    if (Math.abs(x) < 1e-12) return '0';
    if (Math.abs(x) > 1e9 || Math.abs(x) < 1e-6) return null;
    // Plain integer / fraction
    var f = toFraction(x, 10000);
    if (f) return f.d === 1 ? String(f.n) : (f.n + '/' + f.d);
    // Multiple of π
    var fp = toFraction(x / Math.PI, 360);
    if (fp && fp.n !== 0) {
      var pNum = fp.n === 1 ? 'π' : (fp.n === -1 ? '-π' : (fp.n + 'π'));
      return fp.d === 1 ? pNum : (pNum + '/' + fp.d);
    }
    // Single surd p√k / q
    for (var i = 0; i < SURDS.length; i++) {
      var k = SURDS[i];
      var fk = toFraction(x / Math.sqrt(k), 240);
      if (fk && fk.n !== 0 && Math.abs(fk.n) <= 500) {
        var sNum = fk.n === 1 ? ('√' + k) : (fk.n === -1 ? ('-√' + k) : (fk.n + '√' + k));
        return fk.d === 1 ? sNum : (sNum + '/' + fk.d);
      }
    }
    return null;
  }

  function formatMixedReal(x) {
    if (!Number.isFinite(x)) return null;
    var f = toFraction(x, 10000);
    if (f && f.d > 1 && Math.abs(f.n) > f.d) {
      var neg = f.n < 0 ? '-' : '';
      var absN = Math.abs(f.n);
      var whole = Math.floor(absN / f.d);
      var rem = absN % f.d;
      return neg + whole + ' ' + rem + '/' + f.d;
    }
    return formatExactReal(x);
  }

  function formatWithNumFmt(x, numFmt) {
    if (!Number.isFinite(x)) return x > 0 ? '∞' : (x < 0 ? '-∞' : 'NaN');
    if (Math.abs(x) < 1e-12) x = 0;
    if (!numFmt || !numFmt.type || numFmt.type === 'NORM1') return formatDecimal(x, 10);
    if (numFmt.type === 'NORM2') {
      if (x === 0) return '0';
      var ax = Math.abs(x);
      if (ax >= 1e10 || ax < 1e-9) return x.toExponential(8).replace(/\.?0+e/, 'e');
      var sn = x.toFixed(9).replace(/(\.\d*?[1-9])0+$/, '$1').replace(/\.0+$/, '');
      return sn === '-0' ? '0' : sn;
    }
    if (numFmt.type === 'FIX') {
      var fd = Math.max(0, Math.min(9, numFmt.digits != null ? numFmt.digits : 2));
      var sf = x.toFixed(fd);
      return /^-0(\.0+)?$/.test(sf) ? sf.slice(1) : sf;
    }
    if (numFmt.type === 'SCI') {
      var sd = Math.max(1, Math.min(10, numFmt.digits != null ? numFmt.digits : 3));
      var se = x.toExponential(Math.max(0, sd - 1)).split('e');
      return se[0] + '×10^' + Number(se[1]);
    }
    return formatDecimal(x, 10);
  }

  function formatDecimal(x, digits) {
    digits = digits || 10;
    if (!Number.isFinite(x)) return x > 0 ? '∞' : (x < 0 ? '-∞' : 'NaN');
    if (Math.abs(x) < 1e-12) return '0';
    var ax = Math.abs(x);
    if (ax >= 1e10 || ax < 1e-5) return x.toExponential(Math.max(4, digits - 2)).replace(/\.?0+e/, 'e');
    var s = x.toPrecision(digits);
    if (s.indexOf('e') !== -1 || s.indexOf('E') !== -1) return s;
    return s.replace(/(\.\d*?[1-9])0+$/, '$1').replace(/\.0+$/, '');
  }

  function formatComplex(z, mode, polar, angleMode, numFmt, mixedFrac) {
    z = cClean(asC(z));
    var fmtNum = function (v) { return numFmt ? formatWithNumFmt(v, numFmt) : formatDecimal(v, 10); };
    var fmtEx = function (v) { return mixedFrac ? formatMixedReal(v) : formatExactReal(v); };
    if (polar && z.im !== 0) {
      var r = cAbs(z), th = fromRad(cArg(z), angleMode || 'DEG');
      return (numFmt ? formatWithNumFmt(r, numFmt) : formatDecimal(r, 8)) + '∠' + formatDecimal(th, 6) + (angleMode === 'DEG' ? '°' : '');
    }
    if (z.im === 0) {
      if (mode === 'exact') {
        var ex = fmtEx(z.re);
        if (ex) return ex;
      }
      return fmtNum(z.re);
    }
    var reStr = z.re === 0 ? '' : ((mode === 'exact' && fmtEx(z.re)) || (numFmt ? formatWithNumFmt(z.re, numFmt) : formatDecimal(z.re, 8)));
    var ai = Math.abs(z.im);
    var imBody = Math.abs(ai - 1) < 1e-12 ? '' : ((mode === 'exact' && fmtEx(ai)) || (numFmt ? formatWithNumFmt(ai, numFmt) : formatDecimal(ai, 8)));
    var sign = z.im > 0 ? (reStr ? ' + ' : '') : (reStr ? ' - ' : '-');
    return reStr + sign + imBody + 'i';
  }

  function polRec(kind, a, b, angleMode) {
    angleMode = angleMode || 'DEG';
    if (kind === 'Pol') return { r: Math.hypot(a, b), theta: fromRad(Math.atan2(b, a), angleMode) };
    if (kind === 'Rec') {
      var rad = toRad(b, angleMode);
      return { x: a * Math.cos(rad), y: a * Math.sin(rad) };
    }
    throw new Error('未知坐标变换：' + kind);
  }

  function extractVars(expr) {
    var out = [], seen = Object.create(null);
    try {
      var toks = tokenize(expr);
      for (var i = 0; i < toks.length; i++) {
        var tk = toks[i];
        if (tk.t !== 'id') continue;
        var kl = tk.v.toLowerCase();
        if (kl === 'pi' || kl === 'e' || kl === 'i' || kl === 'ans' || kl === 'preans') continue;
        if (FUNC_LOWER[kl]) continue;
        var next = toks[i + 1];
        if (next && next.t === 'lp' && FUNC_LOWER[kl]) continue;
        if (!seen[tk.v]) { seen[tk.v] = true; out.push(tk.v); }
      }
    } catch (_) {}
    return out;
  }

  function verifyExpr(lhs, op, rhs, opts) {
    opts = opts || {};
    var lv = evalExpr(lhs, opts);
    var rv = evalExpr(rhs, opts);
    if (Math.abs(lv.im) > 1e-9 || Math.abs(rv.im) > 1e-9) throw new Error('VERIFY 仅支持实数比较');
    var a = lv.re, b = rv.re, eps = 1e-9;
    var ok = false;
    if (op === '=' || op === '==') ok = Math.abs(a - b) <= eps * Math.max(1, Math.abs(a), Math.abs(b));
    else if (op === '≠' || op === '!=') ok = Math.abs(a - b) > eps * Math.max(1, Math.abs(a), Math.abs(b));
    else if (op === '>') ok = a - b > eps;
    else if (op === '<') ok = b - a > eps;
    else if (op === '≥' || op === '>=') ok = a - b >= -eps;
    else if (op === '≤' || op === '<=') ok = b - a >= -eps;
    else throw new Error('未知比较符：' + op);
    return { ok: ok, lhsVal: a, rhsVal: b };
  }

  function solveRatio(kind, a, b, cOrD) {
    if (kind === 'X:D') {
      if (Math.abs(b) < 1e-15) throw new Error('数学错误：B 不能为 0');
      return a * cOrD / b;
    }
    if (Math.abs(a) < 1e-15) throw new Error('数学错误：A 不能为 0');
    return b * cOrD / a;
  }

  function evalSheet(grid, opts) {
    opts = opts || {};
    var rows = grid.length;
    var cols = rows ? grid[0].length : 0;
    var memo = Object.create(null);
    var visiting = Object.create(null);
    var errors = Object.create(null);
    function colToIdx(cStr) {
      var idx = 0;
      for (var i = 0; i < cStr.length; i++) idx = idx * 26 + (cStr.toUpperCase().charCodeAt(i) - 64);
      return idx - 1;
    }
    function cellValsRange(aRef, bRef) {
      var ma = /^([A-Za-z]+)(\d+)$/.exec(aRef), mb = /^([A-Za-z]+)(\d+)$/.exec(bRef);
      if (!ma || !mb) throw new Error('无效单元格范围');
      var c1 = colToIdx(ma[1]), r1 = Number(ma[2]) - 1;
      var c2 = colToIdx(mb[1]), r2 = Number(mb[2]) - 1;
      var loR = Math.min(r1, r2), hiR = Math.max(r1, r2), loC = Math.min(c1, c2), hiC = Math.max(c1, c2);
      var list = [];
      for (var r = loR; r <= hiR; r++) {
        for (var c = loC; c <= hiC; c++) {
          if (r >= 0 && r < rows && c >= 0 && c < cols) {
            var v = evalCell(r, c);
            if (Number.isFinite(v)) list.push(v);
          }
        }
      }
      return list;
    }
    function evalCell(r, c) {
      var key = r + ',' + c;
      if (key in memo) return memo[key];
      if (visiting[key]) { errors[key] = '循环引用'; return NaN; }
      var raw = String((grid[r] && grid[r][c]) != null ? grid[r][c] : '').trim();
      if (!raw) { memo[key] = NaN; return NaN; }
      visiting[key] = true;
      try {
        var val;
        if (raw.charAt(0) === '=') {
          var expr = raw.slice(1).trim();
          expr = expr.replace(/\b(SUM|MEAN|AVG|MIN|MAX)\s*\(\s*([A-Za-z]+\d+)\s*:\s*([A-Za-z]+\d+)\s*\)/gi, function (_, fn, aRef, bRef) {
            var arr = cellValsRange(aRef, bRef);
            if (!arr.length) return '0';
            var fnU = fn.toUpperCase();
            if (fnU === 'SUM') return String(arr.reduce(function (p, q) { return p + q; }, 0));
            if (fnU === 'MEAN' || fnU === 'AVG') return String(arr.reduce(function (p, q) { return p + q; }, 0) / arr.length);
            if (fnU === 'MIN') return String(Math.min.apply(null, arr));
            return String(Math.max.apply(null, arr));
          });
          expr = expr.replace(/\b([A-Za-z]{1,2})(\d+)\b/g, function (m, colS, rowS) {
            var cc = colToIdx(colS), rr = Number(rowS) - 1;
            if (rr >= 0 && rr < rows && cc >= 0 && cc < cols) {
              var cv = evalCell(rr, cc);
              if (!Number.isFinite(cv)) return '0';
              return '(' + cv + ')';
            }
            return m;
          });
          val = evalExpr(expr, opts).re;
        } else {
          val = Number(raw);
          if (!Number.isFinite(val)) val = evalExpr(raw, opts).re;
        }
        memo[key] = val;
        return val;
      } catch (e) {
        errors[key] = e.message || 'ERR';
        memo[key] = NaN;
        return NaN;
      } finally {
        delete visiting[key];
      }
    }
    var values = [];
    for (var r = 0; r < rows; r++) {
      var row = [];
      for (var c = 0; c < cols; c++) row.push(evalCell(r, c));
      values.push(row);
    }
    return { values: values, errors: errors };
  }

  function formatDMS(deg) {
    if (!Number.isFinite(deg)) return '—';
    var neg = deg < 0;
    var a = Math.abs(deg);
    var d = Math.floor(a);
    var mf = (a - d) * 60;
    var m = Math.floor(mf);
    var s = (mf - m) * 60;
    if (Math.abs(s - 60) < 1e-6) { s = 0; m++; }
    if (m >= 60) { m = 0; d++; }
    return (neg ? '-' : '') + d + '° ' + m + '′ ' + (Math.round(s * 100) / 100) + '″';
  }

  function formatEng(x, shift) {
    if (!Number.isFinite(x) || x === 0) return '0 × 10⁰';
    var exp = Math.floor(Math.log10(Math.abs(x)) / 3) * 3 + (shift || 0) * 3;
    var mant = x / Math.pow(10, exp);
    return formatDecimal(mant, 8) + ' × 10^' + exp;
  }

  function primeFactorize(n) {
    var num = Math.round(Number(n));
    if (!Number.isFinite(num) || Math.abs(num) < 2 || Math.abs(num) > 1e12) return String(num);
    var neg = num < 0;
    num = Math.abs(num);
    var factors = [];
    for (var p = 2; p * p <= num; p += (p === 2 ? 1 : 2)) {
      if (num % p === 0) {
        var cnt = 0;
        while (num % p === 0) { num /= p; cnt++; }
        factors.push({ p: p, e: cnt });
      }
    }
    if (num > 1) factors.push({ p: num, e: 1 });
    var sup = function (k) {
      var map = '⁰¹²³⁴⁵⁶⁷⁸⁹';
      return String(k).split('').map(function (c) { return map[Number(c)]; }).join('');
    };
    return (neg ? '-' : '') + factors.map(function (f) { return f.e > 1 ? (f.p + sup(f.e)) : String(f.p); }).join(' × ');
  }

  // ==================== Solvers (SOLVE, Linear, Polynomial, Inequality) ====================
  function solveNumeric(lhsExpr, rhsExpr, x0, opts) {
    opts = opts || {};
    var f = function (x) {
      var v = Object.assign({}, opts.vars || {}, { x: x, X: x });
      var o = Object.assign({}, opts, { vars: v });
      return evalExpr(lhsExpr, o).re - evalExpr(rhsExpr || '0', o).re;
    };
    var x = Number.isFinite(x0) ? x0 : 1;
    for (var i = 0; i < 80; i++) {
      var fx = f(x);
      if (!Number.isFinite(fx)) { x += 0.37; continue; }
      if (Math.abs(fx) < 1e-11) return { ok: true, x: x, err: Math.abs(fx), iter: i };
      var df = diffReal(f, x);
      if (!Number.isFinite(df) || Math.abs(df) < 1e-12) { x += 0.5; continue; }
      var step = fx / df;
      if (Math.abs(step) > 100) step = Math.sign(step) * 100;
      x -= step;
    }
    var fe = Math.abs(f(x));
    return { ok: fe < 1e-6, x: x, err: fe, iter: 80 };
  }

  function solveLinearSystem(A, b) {
    var n = A.length;
    var M = A.map(function (row, i) { return row.slice().concat([b[i]]); });
    for (var col = 0; col < n; col++) {
      var piv = col;
      for (var r = col + 1; r < n; r++) {
        if (Math.abs(M[r][col]) > Math.abs(M[piv][col])) piv = r;
      }
      if (Math.abs(M[piv][col]) < 1e-11) {
        // Check consistency
        var inconsistent = false;
        for (var r2 = col; r2 < n; r2++) {
          var allZero = true;
          for (var c2 = col; c2 < n; c2++) if (Math.abs(M[r2][c2]) > 1e-10) allZero = false;
          if (allZero && Math.abs(M[r2][n]) > 1e-9) inconsistent = true;
        }
        return { status: inconsistent ? 'none' : 'infinite', x: null };
      }
      var tmp = M[col]; M[col] = M[piv]; M[piv] = tmp;
      var pv = M[col][col];
      for (var c = col; c <= n; c++) M[col][c] /= pv;
      for (var r3 = 0; r3 < n; r3++) {
        if (r3 === col) continue;
        var fac = M[r3][col];
        for (var c3 = col; c3 <= n; c3++) M[r3][c3] -= fac * M[col][c3];
      }
    }
    return { status: 'unique', x: M.map(function (row) { return Math.abs(row[n]) < 1e-12 ? 0 : row[n]; }) };
  }

  function solvePolynomial(coeffs) {
    // Leading zeros strip
    var a = coeffs.slice();
    while (a.length > 1 && Math.abs(a[0]) < 1e-13) a.shift();
    var deg = a.length - 1;
    if (deg <= 0) return [];
    if (deg === 1) return [C(-a[1] / a[0], 0)];
    if (deg === 2) {
      var A = a[0], B = a[1], Cc = a[2];
      var disc = B * B - 4 * A * Cc;
      if (disc >= 0) {
        var sd = Math.sqrt(disc);
        return [cClean(C((-B + sd) / (2 * A), 0)), cClean(C((-B - sd) / (2 * A), 0))];
      }
      var si = Math.sqrt(-disc);
      return [cClean(C(-B / (2 * A), si / (2 * A))), cClean(C(-B / (2 * A), -si / (2 * A)))];
    }
    // Durand-Kerner complex root finder (monic polynomial)
    var lead = a[0];
    var p = a.map(function (v) { return v / lead; });
    var evalP = function (z) {
      var acc = C(1, 0);
      for (var i = 1; i <= deg; i++) acc = cAdd(cMul(acc, z), C(p[i], 0));
      return acc;
    };
    var R = 1 + Math.max.apply(null, p.slice(1).map(Math.abs));
    var roots = [];
    for (var i = 0; i < deg; i++) {
      var ang = 2 * Math.PI * i / deg + 0.37;
      roots.push(C(R * Math.cos(ang), R * Math.sin(ang)));
    }
    for (var it = 0; it < 200; it++) {
      var maxStep = 0;
      for (var k = 0; k < deg; k++) {
        var num = evalP(roots[k]);
        var den = C(1, 0);
        for (var j = 0; j < deg; j++) {
          if (j !== k) den = cMul(den, cSub(roots[k], roots[j]));
        }
        var d = cAbs(den) < 1e-18 ? C(0, 0) : cDiv(num, den);
        roots[k] = cSub(roots[k], d);
        maxStep = Math.max(maxStep, cAbs(d));
      }
      if (maxStep < 1e-12) break;
    }
    return roots.map(function (z) {
      return C(Math.abs(z.re) < 1e-9 ? 0 : z.re, Math.abs(z.im) < 1e-7 ? 0 : z.im);
    }).sort(function (u, v) {
      if ((u.im === 0) !== (v.im === 0)) return u.im === 0 ? -1 : 1;
      return u.re - v.re;
    });
  }

  function solveInequality(coeffs, op) {
    var roots = solvePolynomial(coeffs)
      .filter(function (z) { return Math.abs(z.im) < 1e-7; })
      .map(function (z) { return z.re; })
      .sort(function (a, b) { return a - b; });
    var uniq = [];
    roots.forEach(function (r) {
      if (!uniq.length || Math.abs(r - uniq[uniq.length - 1]) > 1e-7) uniq.push(r);
    });
    var evalReal = function (x) {
      var s = 0;
      for (var i = 0; i < coeffs.length; i++) s = s * x + coeffs[i];
      return s;
    };
    var strict = (op === '>' || op === '<');
    var wantPos = (op === '>' || op === '>=');
    var bounds = [-Infinity].concat(uniq, [Infinity]);
    var parts = [];
    for (var i = 0; i < bounds.length - 1; i++) {
      var lo = bounds[i], hi = bounds[i + 1];
      var sample = lo === -Infinity ? (hi === Infinity ? 0 : hi - 1) : (hi === Infinity ? lo + 1 : (lo + hi) * 0.5);
      var val = evalReal(sample);
      if (wantPos ? val > 0 : val < 0) {
        var lb = (lo === -Infinity || strict) ? '(' : '[';
        var rb = (hi === Infinity || strict) ? ')' : ']';
        var ls = lo === -Infinity ? '-∞' : formatDecimal(lo, 6);
        var rs = hi === Infinity ? '+∞' : formatDecimal(hi, 6);
        parts.push(lb + ls + ', ' + rs + rb);
      }
    }
    if (!strict && !parts.length && uniq.length) {
      return uniq.map(function (r) { return 'x = ' + formatDecimal(r, 6); }).join(', ');
    }
    return parts.length ? parts.join(' ∪ ') : '无解 (∅)';
  }

  // ==================== Matrix Ops (up to 4×4) ====================
  var matrixOps = {
    add: function (A, B) {
      if (A.length !== B.length || A[0].length !== B[0].length) throw new Error('维度错误：矩阵加减维度必须一致');
      return A.map(function (r, i) { return r.map(function (v, j) { return v + B[i][j]; }); });
    },
    sub: function (A, B) {
      if (A.length !== B.length || A[0].length !== B[0].length) throw new Error('维度错误：矩阵加减维度必须一致');
      return A.map(function (r, i) { return r.map(function (v, j) { return v - B[i][j]; }); });
    },
    mul: function (A, B) {
      if (A[0].length !== B.length) throw new Error('维度错误：A 的列数必须等于 B 的行数');
      var m = A.length, n = B[0].length, kLen = B.length;
      var out = [];
      for (var i = 0; i < m; i++) {
        var row = [];
        for (var j = 0; j < n; j++) {
          var s = 0;
          for (var k = 0; k < kLen; k++) s += A[i][k] * B[k][j];
          row.push(Math.abs(s) < 1e-12 ? 0 : s);
        }
        out.push(row);
      }
      return out;
    },
    trn: function (A) {
      return A[0].map(function (_, j) { return A.map(function (r) { return r[j]; }); });
    },
    det: function (A) {
      var n = A.length;
      if (n !== A[0].length) throw new Error('维度错误：仅方阵可求行列式');
      var M = A.map(function (r) { return r.slice(); });
      var d = 1;
      for (var i = 0; i < n; i++) {
        var piv = i;
        for (var r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[piv][i])) piv = r;
        if (Math.abs(M[piv][i]) < 1e-12) return 0;
        if (piv !== i) { var t = M[i]; M[i] = M[piv]; M[piv] = t; d = -d; }
        d *= M[i][i];
        for (var r2 = i + 1; r2 < n; r2++) {
          var f = M[r2][i] / M[i][i];
          for (var c = i + 1; c < n; c++) M[r2][c] -= f * M[i][c];
        }
      }
      return Math.abs(d) < 1e-12 ? 0 : d;
    },
    inv: function (A) {
      var n = A.length;
      if (n !== A[0].length) throw new Error('维度错误：仅方阵可求逆矩阵');
      var M = A.map(function (r, i) {
        var aug = r.slice();
        for (var j = 0; j < n; j++) aug.push(i === j ? 1 : 0);
        return aug;
      });
      for (var col = 0; col < n; col++) {
        var piv = col;
        for (var r = col + 1; r < n; r++) if (Math.abs(M[r][col]) > Math.abs(M[piv][col])) piv = r;
        if (Math.abs(M[piv][col]) < 1e-12) throw new Error('数学错误：奇异矩阵不可逆（det = 0）');
        var tmp = M[col]; M[col] = M[piv]; M[piv] = tmp;
        var pv = M[col][col];
        for (var c = 0; c < 2 * n; c++) M[col][c] /= pv;
        for (var r2 = 0; r2 < n; r2++) {
          if (r2 === col) continue;
          var fac = M[r2][col];
          for (var c2 = 0; c2 < 2 * n; c2++) M[r2][c2] -= fac * M[col][c2];
        }
      }
      return M.map(function (r) { return r.slice(n).map(function (v) { return Math.abs(v) < 1e-12 ? 0 : v; }); });
    },
    rref: function (A) {
      var M = A.map(function (r) { return r.slice(); });
      var rows = M.length, cols = M[0].length, lead = 0, rank = 0;
      for (var r = 0; r < rows && lead < cols; r++) {
        var i = r;
        while (Math.abs(M[i][lead]) < 1e-11) {
          i++;
          if (i === rows) {
            i = r; lead++;
            if (lead === cols) return { rref: M, rank: rank };
          }
        }
        var tmp = M[i]; M[i] = M[r]; M[r] = tmp;
        var pv = M[r][lead];
        for (var j = 0; j < cols; j++) M[r][j] /= pv;
        for (var i2 = 0; i2 < rows; i2++) {
          if (i2 === r) continue;
          var f = M[i2][lead];
          for (var j2 = 0; j2 < cols; j2++) M[i2][j2] -= f * M[r][j2];
        }
        rank++; lead++;
      }
      return {
        rref: M.map(function (row) { return row.map(function (v) { return Math.abs(v) < 1e-11 ? 0 : v; }); }),
        rank: rank,
      };
    },
    rank: function (A) { return matrixOps.rref(A).rank; },
    scale: function (A, k) {
      return A.map(function (r) { return r.map(function (v) { return Math.abs(v * k) < 1e-12 ? 0 : v * k; }); });
    },
    pow: function (A, k) {
      var n = A.length;
      if (n !== A[0].length) throw new Error('维度错误：仅方阵可求幂');
      k = Math.round(k);
      if (k < 0) return matrixOps.pow(matrixOps.inv(A), -k);
      var res = A.map(function (_, i) { return A[0].map(function (_, j) { return i === j ? 1 : 0; }); });
      var base = A.map(function (r) { return r.slice(); });
      while (k > 0) {
        if (k & 1) res = matrixOps.mul(res, base);
        base = matrixOps.mul(base, base);
        k >>= 1;
      }
      return res;
    },
  };

  // ==================== Vector Ops (2D & 3D) ====================
  var vectorOps = {
    add: function (u, v) { return u.map(function (x, i) { return x + (v[i] || 0); }); },
    sub: function (u, v) { return u.map(function (x, i) { return x - (v[i] || 0); }); },
    scale: function (u, s) { return u.map(function (x) { return x * s; }); },
    dot: function (u, v) {
      var s = 0;
      for (var i = 0; i < Math.max(u.length, v.length); i++) s += (u[i] || 0) * (v[i] || 0);
      return s;
    },
    cross: function (u, v) {
      var a = [u[0] || 0, u[1] || 0, u[2] || 0];
      var b = [v[0] || 0, v[1] || 0, v[2] || 0];
      return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    },
    norm: function (u) { return Math.hypot.apply(null, u); },
    unit: function (u) {
      var n = vectorOps.norm(u);
      if (n === 0) throw new Error('零向量无单位向量');
      return u.map(function (x) { return x / n; });
    },
    proj: function (u, v) {
      var denom = vectorOps.dot(v, v);
      if (Math.abs(denom) < 1e-15) throw new Error('零向量无投影');
      return vectorOps.scale(v, vectorOps.dot(u, v) / denom);
    },
    angle: function (u, v, angleMode) {
      var nu = vectorOps.norm(u), nv = vectorOps.norm(v);
      if (nu === 0 || nv === 0) throw new Error('零向量无夹角');
      var c = Math.max(-1, Math.min(1, vectorOps.dot(u, v) / (nu * nv)));
      return fromRad(Math.acos(c), angleMode || 'DEG');
    },
  };

  // ==================== Base-N 32-bit Bitwise ====================
  var baseNOps = {
    parse: function (str, base) {
      var clean = String(str || '0').trim().replace(/\s+/g, '');
      var val = parseInt(clean, base);
      if (!Number.isFinite(val)) throw new Error('无效的 ' + base + ' 进制数');
      return val | 0;
    },
    formatAll: function (val) {
      var s = val | 0;
      var u = s >>> 0;
      var bin = u.toString(2);
      return {
        dec: String(s),
        udec: String(u),
        hex: u.toString(16).toUpperCase(),
        oct: u.toString(8),
        bin: bin.replace(/(\d)(?=(\d{4})+$)/g, '$1 '),
      };
    },
    op: function (a, b, kind) {
      a = a | 0; b = b | 0;
      switch (kind) {
        case 'AND': return (a & b) | 0;
        case 'OR': return (a | b) | 0;
        case 'XOR': return (a ^ b) | 0;
        case 'XNOR': return (~(a ^ b)) | 0;
        case 'NOT': return (~a) | 0;
        case 'NEG': return (-a) | 0;
        case 'SHL': return (a << (b & 31)) | 0;
        case 'SHR': return (a >> (b & 31)) | 0;
        case 'USHR': return (a >>> (b & 31)) | 0;
        case 'ADD': return (a + b) | 0;
        case 'SUB': return (a - b) | 0;
        case 'MUL': return Math.imul(a, b);
        case 'DIV': if (b === 0) throw new Error('除以 0'); return (a / b) | 0;
      }
      return a;
    },
  };

  // ==================== Statistics & 7 Regressions ====================
  function quantile(sorted, q) {
    var pos = (sorted.length - 1) * q;
    var lo = Math.floor(pos), hi = Math.ceil(pos);
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
  }
  function stats1Var(xs, freqs) {
    if (!xs.length) return null;
    var ws = xs.map(function (_, i) {
      var w = freqs && freqs[i] != null ? Number(freqs[i]) : 1;
      return (Number.isFinite(w) && w > 0) ? w : 1;
    });
    var n = 0, sx = 0, sx2 = 0;
    for (var i = 0; i < xs.length; i++) {
      n += ws[i]; sx += xs[i] * ws[i]; sx2 += xs[i] * xs[i] * ws[i];
    }
    if (n <= 0) return null;
    var mean = sx / n;
    var varP = Math.max(0, sx2 / n - mean * mean);
    var varS = n > 1 ? Math.max(0, (sx2 - n * mean * mean) / (n - 1)) : 0;
    var expanded = [];
    var allInt = ws.every(function (w) { return Number.isInteger(w) && w <= 200; }) && n <= 10000;
    if (allInt) {
      for (var j = 0; j < xs.length; j++) for (var c = 0; c < ws[j]; c++) expanded.push(xs[j]);
    } else {
      expanded = xs.slice();
    }
    expanded.sort(function (a, b) { return a - b; });
    var q1 = quantile(expanded, 0.25), med = quantile(expanded, 0.5), q3 = quantile(expanded, 0.75);
    return {
      n: n, sumX: sx, sumX2: sx2, mean: mean,
      sigma: Math.sqrt(varP), s: Math.sqrt(varS),
      min: expanded[0], q1: q1, med: med, q3: q3, max: expanded[expanded.length - 1], iqr: q3 - q1,
    };
  }
  function statsReg(pairs, regType) {
    var n = pairs.length;
    if (n < 2) return null;
    regType = regType || 'linear';
    function linFit(pts) {
      var sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0;
      for (var i = 0; i < pts.length; i++) {
        var x = pts[i][0], y = pts[i][1];
        sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y;
      }
      var denom = pts.length * sxx - sx * sx;
      if (Math.abs(denom) < 1e-15) throw new Error('数据共线或方差为 0，无法拟合');
      var b = (pts.length * sxy - sx * sy) / denom;
      var a = (sy - b * sx) / pts.length;
      var rDen = Math.sqrt(Math.max(0, (pts.length * sxx - sx * sx) * (pts.length * syy - sy * sy)));
      var r = rDen > 0 ? (pts.length * sxy - sx * sy) / rDen : 0;
      return { a: a, b: b, r: r, r2: r * r };
    }
    if (regType === 'linear') {
      var f = linFit(pairs);
      return {
        type: 'linear', formula: 'y = a + bx', a: f.a, b: f.b, r: f.r, r2: f.r2,
        predict: function (x) { return f.a + f.b * x; },
        predictX: function (y) { return (y - f.a) / f.b; },
      };
    }
    if (regType === 'quadratic') {
      if (n < 3) throw new Error('二次回归至少需要 3 组数据');
      var s = [0, 0, 0, 0, 0], sy = [0, 0, 0];
      for (var i = 0; i < n; i++) {
        var x = pairs[i][0], y = pairs[i][1];
        for (var k = 0; k <= 4; k++) s[k] += Math.pow(x, k);
        sy[0] += y; sy[1] += x * y; sy[2] += x * x * y;
      }
      var sol = solveLinearSystem([[s[0], s[1], s[2]], [s[1], s[2], s[3]], [s[2], s[3], s[4]]], sy);
      if (sol.status !== 'unique') throw new Error('二次拟合矩阵奇异');
      var c0 = sol.x[0], c1 = sol.x[1], c2 = sol.x[2];
      var yMean = sy[0] / n, ssTot = 0, ssRes = 0;
      for (var j = 0; j < n; j++) {
        var yh = c0 + c1 * pairs[j][0] + c2 * pairs[j][0] * pairs[j][0];
        ssRes += Math.pow(pairs[j][1] - yh, 2);
        ssTot += Math.pow(pairs[j][1] - yMean, 2);
      }
      var r2 = ssTot > 0 ? 1 - ssRes / ssTot : 1;
      return {
        type: 'quadratic', formula: 'y = a + bx + cx²', a: c0, b: c1, c: c2, r: Math.sqrt(Math.max(0, r2)), r2: r2,
        predict: function (xv) { return c0 + c1 * xv + c2 * xv * xv; },
      };
    }
    if (regType === 'log') {
      var ptsL = pairs.map(function (p) { if (p[0] <= 0) throw new Error('对数回归要求 x > 0'); return [Math.log(p[0]), p[1]]; });
      var fl = linFit(ptsL);
      return { type: 'log', formula: 'y = a + b·ln(x)', a: fl.a, b: fl.b, r: fl.r, r2: fl.r2, predict: function (x) { return fl.a + fl.b * Math.log(x); }, predictX: function (y) { return Math.exp((y - fl.a) / fl.b); } };
    }
    if (regType === 'exp') {
      var ptsE = pairs.map(function (p) { if (p[1] <= 0) throw new Error('指数回归要求 y > 0'); return [p[0], Math.log(p[1])]; });
      var fe = linFit(ptsE);
      var ea = Math.exp(fe.a);
      return { type: 'exp', formula: 'y = a·e^(bx)', a: ea, b: fe.b, r: fe.r, r2: fe.r2, predict: function (x) { return ea * Math.exp(fe.b * x); }, predictX: function (y) { return Math.log(y / ea) / fe.b; } };
    }
    if (regType === 'ab') {
      var ptsA = pairs.map(function (p) { if (p[1] <= 0) throw new Error('ab^x 回归要求 y > 0'); return [p[0], Math.log(p[1])]; });
      var fa = linFit(ptsA);
      var aa = Math.exp(fa.a), bb = Math.exp(fa.b);
      return { type: 'ab', formula: 'y = a·b^x', a: aa, b: bb, r: fa.r, r2: fa.r2, predict: function (x) { return aa * Math.pow(bb, x); }, predictX: function (y) { return Math.log(y / aa) / Math.log(bb); } };
    }
    if (regType === 'power') {
      var ptsP = pairs.map(function (p) { if (p[0] <= 0 || p[1] <= 0) throw new Error('幂函数回归要求 x, y > 0'); return [Math.log(p[0]), Math.log(p[1])]; });
      var fp = linFit(ptsP);
      var pa = Math.exp(fp.a);
      return { type: 'power', formula: 'y = a·x^b', a: pa, b: fp.b, r: fp.r, r2: fp.r2, predict: function (x) { return pa * Math.pow(x, fp.b); }, predictX: function (y) { return Math.pow(y / pa, 1 / fp.b); } };
    }
    if (regType === 'inverse') {
      var ptsI = pairs.map(function (p) { if (p[0] === 0) throw new Error('反比例回归要求 x ≠ 0'); return [1 / p[0], p[1]]; });
      var fi = linFit(ptsI);
      return { type: 'inverse', formula: 'y = a + b/x', a: fi.a, b: fi.b, r: fi.r, r2: fi.r2, predict: function (x) { return fi.a + fi.b / x; }, predictX: function (y) { return fi.b / (y - fi.a); } };
    }
    throw new Error('未知回归类型');
  }

  // ==================== Probability Distributions ====================
  function erf(x) {
    var sign = x < 0 ? -1 : 1;
    x = Math.abs(x);
    var t = 1 / (1 + 0.3275911 * x);
    var y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
    return sign * y;
  }
  function normCdf(z) { return 0.5 * (1 + erf(z / Math.SQRT2)); }
  function invNorm(p) {
    if (p <= 0 || p >= 1) throw new Error('概率 p 必须在 (0, 1) 之间');
    // Peter Acklam's rational approximation (~1.15e-9 error)
    var a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
    var b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
    var c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
    var d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
    var pLow = 0.02425, pHigh = 1 - pLow, q, r;
    if (p < pLow) {
      q = Math.sqrt(-2 * Math.log(p));
      return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
    }
    if (p <= pHigh) {
      q = p - 0.5; r = q * q;
      return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
    }
    q = Math.sqrt(-2 * Math.log(1 - p));
    return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  function logGamma(z) { return Math.log(Math.abs(gammaReal(z))); }
  var distCalc = {
    normalPD: function (x, mu, sigma) {
      var z = (x - mu) / sigma;
      return Math.exp(-0.5 * z * z) / (sigma * Math.sqrt(2 * Math.PI));
    },
    normalCD: function (lo, hi, mu, sigma) {
      return normCdf((hi - mu) / sigma) - normCdf((lo - mu) / sigma);
    },
    invNorm: function (area, mu, sigma, tail) {
      tail = tail || 'left';
      if (tail === 'right') return mu + sigma * invNorm(1 - area);
      if (tail === 'center') {
        var half = (1 - area) / 2;
        return { lo: mu + sigma * invNorm(half), hi: mu + sigma * invNorm(1 - half) };
      }
      return mu + sigma * invNorm(area);
    },
    binomialPD: function (x, n, p) {
      x = Math.round(x); n = Math.round(n);
      if (x < 0 || x > n) return 0;
      return Math.exp(logGamma(n + 1) - logGamma(x + 1) - logGamma(n - x + 1) + x * Math.log(p) + (n - x) * Math.log(1 - p));
    },
    binomialCD: function (x, n, p) {
      var s = 0;
      for (var k = 0; k <= Math.min(Math.round(x), Math.round(n)); k++) s += distCalc.binomialPD(k, n, p);
      return s;
    },
    poissonPD: function (x, lam) {
      x = Math.round(x);
      if (x < 0) return 0;
      return Math.exp(x * Math.log(lam) - lam - logGamma(x + 1));
    },
    poissonCD: function (x, lam) {
      var s = 0;
      for (var k = 0; k <= Math.round(x); k++) s += distCalc.poissonPD(k, lam);
      return s;
    },
    studentTCDF: function (t, df) {
      if (t === 0) return 0.5;
      var coef = gammaReal((df + 1) / 2) / (Math.sqrt(df * Math.PI) * gammaReal(df / 2));
      var pdf = function (u) { return coef * Math.pow(1 + (u * u) / df, -(df + 1) / 2); };
      return 0.5 + integrateReal(pdf, 0, t);
    },
    chiSquareCDF: function (x, df) {
      if (x <= 0) return 0;
      var coef = 1 / (Math.pow(2, df / 2) * gammaReal(df / 2));
      var pdf = function (u) { return u <= 0 ? 0 : coef * Math.pow(u, df / 2 - 1) * Math.exp(-u / 2); };
      return Math.min(1, Math.max(0, integrateReal(pdf, 0, x)));
    },
  };

  // ==================== Function Table ====================
  function tableEval(fExpr, gExpr, start, end, step, opts) {
    if (!(step > 0)) throw new Error('步长必须大于 0');
    var rows = [];
    for (var x = start; x <= end + step * 1e-6 && rows.length < 200; x += step) {
      var xr = Math.abs(x) < 1e-12 ? 0 : Math.round(x * 1e10) / 1e10;
      var o = Object.assign({}, opts || {}, { vars: Object.assign({}, (opts && opts.vars) || {}, { x: xr, X: xr }) });
      var fv = null, gv = null;
      try { fv = fExpr ? evalExpr(fExpr, o).re : null; } catch (_) { fv = NaN; }
      try { gv = gExpr ? evalExpr(gExpr, o).re : null; } catch (_) { gv = NaN; }
      rows.push({ x: xr, f: fv, g: gv });
    }
    return rows;
  }

  // ==================== 47 CODATA Physical Constants ====================
  var CONSTANTS = [
    ['mp', '质子质量', 1.67262192369e-27, 'kg', '基本'],
    ['mn', '中子质量', 1.67492749804e-27, 'kg', '基本'],
    ['me', '电子质量', 9.1093837015e-31, 'kg', '基本'],
    ['mμ', 'μ子质量', 1.883531627e-28, 'kg', '基本'],
    ['a0', '玻尔半径', 5.29177210903e-11, 'm', '原子'],
    ['h', '普朗克常数', 6.62607015e-34, 'J·s', '量子'],
    ['ħ', '约化普朗克常数', 1.054571817e-34, 'J·s', '量子'],
    ['μN', '核磁子', 5.0507837461e-27, 'J/T', '磁学'],
    ['μB', '玻尔磁子', 9.2740100783e-24, 'J/T', '磁学'],
    ['α', '精细结构常数', 7.2973525693e-3, '', '量子'],
    ['re', '经典电子半径', 2.8179403262e-15, 'm', '原子'],
    ['λC', '电子康普顿波长', 2.42631023867e-12, 'm', '量子'],
    ['γp', '质子旋磁比', 2.6752218744e8, 's⁻¹T⁻¹', '磁学'],
    ['λCp', '质子康普顿波长', 1.32140985539e-15, 'm', '量子'],
    ['λCn', '中子康普顿波长', 1.31959090581e-15, 'm', '量子'],
    ['R∞', '里德伯常数', 10973731.56816, 'm⁻¹', '原子'],
    ['u', '原子质量单位', 1.6605390666e-27, 'kg', '基本'],
    ['μp', '质子磁矩', 1.41060679736e-26, 'J/T', '磁学'],
    ['μe', '电子磁矩', -9.2847647043e-24, 'J/T', '磁学'],
    ['μn', '中子磁矩', -9.6623651e-27, 'J/T', '磁学'],
    ['μμ', 'μ子磁矩', -4.4904483e-26, 'J/T', '磁学'],
    ['F', '法拉第常数', 96485.33212, 'C/mol', '化学'],
    ['e', '元电荷', 1.602176634e-19, 'C', '基本'],
    ['NA', '阿伏伽德罗常数', 6.02214076e23, 'mol⁻¹', '化学'],
    ['k', '玻尔兹曼常数', 1.380649e-23, 'J/K', '热学'],
    ['Vm', '理想气体摩尔体积', 0.02241396954, 'm³/mol', '热学'],
    ['R', '摩尔气体常数', 8.314462618, 'J/(mol·K)', '热学'],
    ['c0', '真空光速', 299792458, 'm/s', '基本'],
    ['c1', '第一辐射常数', 3.741771852e-16, 'W·m²', '辐射'],
    ['c2', '第二辐射常数', 0.01438776877, 'm·K', '辐射'],
    ['σ', '斯特藩-玻尔兹曼常数', 5.670374419e-8, 'W/(m²K⁴)', '辐射'],
    ['ε0', '真空介电常数', 8.8541878128e-12, 'F/m', '电磁'],
    ['μ0', '真空磁导率', 1.25663706212e-6, 'N/A²', '电磁'],
    ['Φ0', '磁通量子', 2.067833848e-15, 'Wb', '电磁'],
    ['g', '标准重力加速度', 9.80665, 'm/s²', '力学'],
    ['G0', '电导量子', 7.748091729e-5, 'S', '电磁'],
    ['Z0', '真空波阻抗', 376.730313668, 'Ω', '电磁'],
    ['t', '摄氏零点(K)', 273.15, 'K', '热学'],
    ['G', '万有引力常数', 6.6743e-11, 'm³/(kg·s²)', '力学'],
    ['atm', '标准大气压', 101325, 'Pa', '热学'],
    ['lP', '普朗克长度', 1.616255e-35, 'm', '量子'],
    ['tP', '普朗克时间', 5.391247e-44, 's', '量子'],
    ['mP', '普朗克质量', 2.176434e-8, 'kg', '量子'],
    ['TP', '普朗克温度', 1.416784e32, 'K', '量子'],
    ['ke', '库仑常数', 8.9875517923e9, 'N·m²/C²', '电磁'],
    ['eV', '电子伏特(J)', 1.602176634e-19, 'J', '能量'],
    ['hBarE', '约化普朗克(eV·s)', 6.582119569e-16, 'eV·s', '量子'],
  ];

  // ==================== 40 Engineering Unit Conversions ====================
  var UNITS = [
    ['长度', 'in → cm', 2.54, 0], ['长度', 'cm → in', 1 / 2.54, 0],
    ['长度', 'ft → m', 0.3048, 0], ['长度', 'm → ft', 1 / 0.3048, 0],
    ['长度', 'yd → m', 0.9144, 0], ['长度', 'm → yd', 1 / 0.9144, 0],
    ['长度', 'mile → km', 1.609344, 0], ['长度', 'km → mile', 1 / 1.609344, 0],
    ['长度', 'n mile → m', 1852, 0], ['长度', 'm → n mile', 1 / 1852, 0],
    ['长度', 'pc → km', 3.085677581e13, 0], ['长度', 'km → pc', 1 / 3.085677581e13, 0],
    ['面积', 'acre → m²', 4046.8564224, 0], ['面积', 'm² → acre', 1 / 4046.8564224, 0],
    ['体积', 'gal(US) → L', 3.785411784, 0], ['体积', 'L → gal(US)', 1 / 3.785411784, 0],
    ['体积', 'gal(UK) → L', 4.54609, 0], ['体积', 'L → gal(UK)', 1 / 4.54609, 0],
    ['质量', 'oz → g', 28.349523125, 0], ['质量', 'g → oz', 1 / 28.349523125, 0],
    ['质量', 'lb → kg', 0.45359237, 0], ['质量', 'kg → lb', 1 / 0.45359237, 0],
    ['速度', 'km/h → m/s', 1 / 3.6, 0], ['速度', 'm/s → km/h', 3.6, 0],
    ['速度', 'knot → km/h', 1.852, 0], ['速度', 'km/h → knot', 1 / 1.852, 0],
    ['气压', 'atm → Pa', 101325, 0], ['气压', 'Pa → atm', 1 / 101325, 0],
    ['气压', 'mmHg → Pa', 133.322387415, 0], ['气压', 'Pa → mmHg', 1 / 133.322387415, 0],
    ['气压', 'kgf/cm² → Pa', 98066.5, 0], ['气压', 'psi → kPa', 6.894757293, 0],
    ['能量', 'kgf·m → J', 9.80665, 0], ['能量', 'J → kgf·m', 1 / 9.80665, 0],
    ['能量', 'cal → J', 4.184, 0], ['能量', 'J → cal', 1 / 4.184, 0],
    ['能量', 'kWh → MJ', 3.6, 0], ['功率', 'hp → kW', 0.745699872, 0],
    ['温度', '°F → °C', 5 / 9, -32 * 5 / 9], ['温度', '°C → °F', 9 / 5, 32],
  ];

  return {
    C: C, isC: isC, asC: asC,
    evalExpr: evalExpr,
    formatExactReal: formatExactReal,
    formatMixedReal: formatMixedReal,
    formatWithNumFmt: formatWithNumFmt,
    formatDecimal: formatDecimal,
    formatComplex: formatComplex,
    formatDMS: formatDMS,
    formatEng: formatEng,
    polRec: polRec,
    extractVars: extractVars,
    verifyExpr: verifyExpr,
    solveRatio: solveRatio,
    evalSheet: evalSheet,
    primeFactorize: primeFactorize,
    solveNumeric: solveNumeric,
    solveLinearSystem: solveLinearSystem,
    solvePolynomial: solvePolynomial,
    solveInequality: solveInequality,
    matrixOps: matrixOps,
    vectorOps: vectorOps,
    baseNOps: baseNOps,
    stats1Var: stats1Var,
    statsReg: statsReg,
    distCalc: distCalc,
    tableEval: tableEval,
    CONSTANTS: CONSTANTS,
    UNITS: UNITS,
  };
}));
