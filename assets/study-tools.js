// FCAI study tools (Phase A): scientific calculator, number-base converter,
// logic gates + truth table + Karnaugh (2-3 vars), Pomodoro focus timer,
// mistake notebook, settings/profile. Pure logic first (Node-testable via
// module.exports), DOM wiring after, guarded by element presence.
// All student data stays in localStorage fcai* keys (export/reset included).
(function () {
  'use strict';

  // ================= pure logic =================

  // ---- scientific calculator: tokenizer + shunting-yard ----
  // Supports + - * / ^ (right assoc), parentheses, unary minus, implicit
  // multiplication (2pi, 2(3+1), (1+1)(2+2)), functions sin cos tan asin
  // acos atan ln log sqrt abs exp, constants pi e. deg=true => degrees.
  var CALC_FUNCS = {
    sin: 1, cos: 1, tan: 1, asin: 1, acos: 1, atan: 1,
    ln: 1, log: 1, sqrt: 1, abs: 1, exp: 1
  };
  function calcTokenize(expr) {
    var s = String(expr || '').replace(/×/g, '*').replace(/÷/g, '/')
      .replace(/−/g, '-').replace(/π/g, 'pi').replace(/√/g, 'sqrt')
      .replace(/,/g, '.');
    var toks = [], i = 0;
    while (i < s.length) {
      var ch = s[i];
      if (/\s/.test(ch)) { i++; continue; }
      if (/[0-9.]/.test(ch)) {
        var num = '';
        while (i < s.length && /[0-9.]/.test(s[i])) num += s[i++];
        if ((num.match(/\./g) || []).length > 1 || num === '.') throw new Error('رقم غير صالح: ' + num);
        toks.push({ t: 'num', v: parseFloat(num) });
        continue;
      }
      if (/[a-zA-Z]/.test(ch)) {
        var word = '';
        while (i < s.length && /[a-zA-Z]/.test(s[i])) word += s[i++];
        word = word.toLowerCase();
        if (word === 'pi') toks.push({ t: 'num', v: Math.PI });
        else if (word === 'e') toks.push({ t: 'num', v: Math.E });
        else if (CALC_FUNCS[word]) toks.push({ t: 'func', v: word });
        else throw new Error('اسم غير معروف: ' + word + ' — المتاح: sin cos tan asin acos atan ln log sqrt abs exp pi e');
        continue;
      }
      if ('+-*/^()!%'.indexOf(ch) !== -1) { toks.push({ t: 'op', v: ch }); i++; continue; }
      throw new Error('رمز غير مدعوم: ' + ch);
    }
    return toks;
  }
  function calcEval(expr, deg) {
    var toks = calcTokenize(expr);
    if (!toks.length) throw new Error('اكتب تعبيراً الأول — مثال: sin(30) + sqrt(16)');
    // implicit multiplication + unary minus normalization
    var norm = [];
    toks.forEach(function (tk, idx) {
      var prev = norm[norm.length - 1];
      var prevVal = prev && (prev.t === 'num' || prev.v === ')' || prev.v === '!' || prev.v === '%');
      var curVal = tk.t === 'num' || tk.t === 'func' || tk.v === '(';
      if (prevVal && curVal) norm.push({ t: 'op', v: '*' });
      var prevIsOp = prev && prev.t === 'op' && prev.v !== ')' && prev.v !== '!' && prev.v !== '%';
      if (tk.v === '-' && (!prev || prev.v === '(' || prevIsOp)) {
        norm.push({ t: 'op', v: 'u-' });
      } else if (tk.v === '+' && (!prev || prev.v === '(' || prevIsOp)) {
        // unary plus: skip
      } else norm.push(tk);
      void idx;
    });
    var prec = { '+': 1, '-': 1, '*': 2, '/': 2, 'u-': 3, '^': 4, '!': 5, '%': 5 };
    var rightAssoc = { '^': 1, 'u-': 1 };
    var out = [], stack = [];
    norm.forEach(function (tk) {
      if (tk.t === 'num') out.push(tk);
      else if (tk.t === 'func') stack.push(tk);
      else if (tk.v === '(') stack.push(tk);
      else if (tk.v === ')') {
        var found = false;
        while (stack.length) {
          var top = stack.pop();
          if (top.v === '(') { found = true; break; }
          out.push(top);
        }
        if (!found) throw new Error('قوس إغلاق زيادة — راجع الأقواس');
        if (stack.length && stack[stack.length - 1].t === 'func') out.push(stack.pop());
      } else {
        while (stack.length) {
          var t2 = stack[stack.length - 1];
          if (t2.t === 'func') { out.push(stack.pop()); continue; }
          if (t2.t !== 'op') break;
          var p1 = prec[tk.v], p2 = prec[t2.v];
          if (p2 > p1 || (p2 === p1 && !rightAssoc[tk.v])) out.push(stack.pop());
          else break;
        }
        stack.push(tk);
      }
    });
    while (stack.length) {
      var t3 = stack.pop();
      if (t3.v === '(') throw new Error('قوس مفتوح من غير إغلاق');
      out.push(t3);
    }
    var st = [];
    function need(n, what) { if (st.length < n) throw new Error('تعبير ناقص عند ' + what); }
    out.forEach(function (tk) {
      if (tk.t === 'num') { st.push(tk.v); return; }
      if (tk.t === 'func') {
        need(1, tk.v);
        var x = st.pop(), r;
        var toRad = deg ? Math.PI / 180 : 1;
        var toDeg = deg ? 180 / Math.PI : 1;
        switch (tk.v) {
          case 'sin': r = Math.sin(x * toRad); break;
          case 'cos': r = Math.cos(x * toRad); break;
          case 'tan':
            if (deg && Math.abs(((x % 180) + 180) % 180 - 90) < 1e-9) throw new Error('tan غير معرفة عند 90 درجة ومضاعفاتها الفردية');
            r = Math.tan(x * toRad); break;
          case 'asin':
            if (x < -1 || x > 1) throw new Error('asin تقبل قيماً بين -1 و 1 بس');
            r = Math.asin(x) * toDeg; break;
          case 'acos':
            if (x < -1 || x > 1) throw new Error('acos تقبل قيماً بين -1 و 1 بس');
            r = Math.acos(x) * toDeg; break;
          case 'atan': r = Math.atan(x) * toDeg; break;
          case 'ln':
            if (x <= 0) throw new Error('ln تقبل أعداداً موجبة بس');
            r = Math.log(x); break;
          case 'log':
            if (x <= 0) throw new Error('log تقبل أعداداً موجبة بس');
            r = Math.log10(x); break;
          case 'sqrt':
            if (x < 0) throw new Error('الجذر التربيعي لعدد سالب غير معرف في الأعداد الحقيقية');
            r = Math.sqrt(x); break;
          case 'abs': r = Math.abs(x); break;
          case 'exp': r = Math.exp(x); break;
        }
        st.push(r); return;
      }
      if (tk.v === 'u-') { need(1, 'السالب'); st.push(-st.pop()); return; }
      if (tk.v === '!') {
        need(1, 'المضروب');
        var n = st.pop();
        if (n < 0 || Math.floor(n) !== n) throw new Error('المضروب ! لعدد صحيح غير سالب بس');
        if (n > 170) throw new Error('المضروب كبير جداً على الحساب');
        var f = 1; for (var k = 2; k <= n; k++) f *= k;
        st.push(f); return;
      }
      if (tk.v === '%') { need(1, 'النسبة'); st.push(st.pop() / 100); return; }
      need(2, 'العملية ' + tk.v);
      var b = st.pop(), a = st.pop();
      switch (tk.v) {
        case '+': st.push(a + b); break;
        case '-': st.push(a - b); break;
        case '*': st.push(a * b); break;
        case '/':
          if (b === 0) throw new Error('القسمة على صفر غير معرفة');
          st.push(a / b); break;
        case '^':
          if (a === 0 && b < 0) throw new Error('صفر مرفوع لأس سالب غير معرف');
          if (a < 0 && Math.floor(b) !== b) throw new Error('أس كسري لأساس سالب غير معرف في الحقيقي');
          st.push(Math.pow(a, b)); break;
      }
    });
    if (st.length !== 1) throw new Error('تعبير غير مكتمل — راجع العمليات والأقواس');
    var res = st[0];
    if (!isFinite(res)) throw new Error('النتيجة خارج نطاق الحساب');
    // clean float noise: 0.1+0.2, sin(30)deg
    if (Math.abs(res - Math.round(res)) < 1e-10) res = Math.round(res);
    else res = Math.round(res * 1e12) / 1e12;
    return res;
  }

  // ---- number base converter with steps ----
  var DIGITS = '0123456789ABCDEF';
  function convertBase(valueStr, fromBase, toBase) {
    var s = String(valueStr || '').trim().toUpperCase().replace(/_/g, '');
    if (!s) throw new Error('اكتب العدد الأول');
    var neg = false;
    if (s[0] === '-') { neg = true; s = s.slice(1); }
    if (s[0] === '+') s = s.slice(1);
    if (!s) throw new Error('اكتب العدد الأول');
    var parts = s.split('.');
    if (parts.length > 2) throw new Error('نقطة عشرية واحدة بس');
    var intPart = parts[0] || '0';
    var fracPart = parts[1] || '';
    if (!intPart && !fracPart) throw new Error('اكتب العدد الأول');
    function digitVal(ch) {
      var v = DIGITS.indexOf(ch);
      if (v === -1 || v >= fromBase) {
        throw new Error('الرقم «' + ch + '» غير صالح في النظام ' + baseName(fromBase) +
          ' (الأرقام المتاحة: ' + DIGITS.slice(0, fromBase) + ')');
      }
      return v;
    }
    var steps = [];
    var intVal = 0;
    var terms = [];
    for (var i = 0; i < intPart.length; i++) {
      var d = digitVal(intPart[i]);
      var power = intPart.length - 1 - i;
      intVal = intVal * fromBase + d;
      if (d) terms.push(d + '×' + fromBase + '^' + power);
    }
    if (!isFinite(intVal) || intVal > Number.MAX_SAFE_INTEGER) throw new Error('العدد كبير جداً على التحويل الدقيق');
    var fracVal = 0;
    var fracTerms = [];
    for (var j = 0; j < fracPart.length; j++) {
      var fd = digitVal(fracPart[j]);
      fracVal += fd / Math.pow(fromBase, j + 1);
      if (fd) fracTerms.push(fd + '×' + fromBase + '^-' + (j + 1));
    }
    var dec = intVal + fracVal;
    if (fromBase !== 10) {
      steps.push('القيمة العشرية: ' + (terms.concat(fracTerms).join(' + ') || '0') + ' = ' + trimNum(dec));
    } else {
      steps.push('العدد عشري أصلاً: ' + trimNum(dec));
    }
    // integer to target base by repeated division
    var n = intVal, rev = [];
    if (n === 0) rev.push('0');
    var divSteps = [];
    while (n > 0) {
      var q = Math.floor(n / toBase), r = n % toBase;
      if (toBase !== 10 || fromBase !== 10) divSteps.push(n + ' ÷ ' + toBase + ' = ' + q + ' والباقي ' + DIGITS[r]);
      rev.push(DIGITS[r]);
      n = q;
    }
    var intOut = rev.reverse().join('');
    if (divSteps.length && toBase !== 10) {
      steps.push('الجزء الصحيح بالقسمة المتكررة على ' + toBase + ':');
      divSteps.forEach(function (x) { steps.push('  ' + x); });
      steps.push('  البواقي من تحت لفوق: ' + intOut);
    }
    // fraction to target base by repeated multiplication (max 12 digits)
    var fracOut = '';
    var fv = fracVal, mulSteps = [], guard = 0;
    while (fv > 1e-12 && guard < 12) {
      var prod = fv * toBase;
      var digit = Math.floor(prod + 1e-12);
      mulSteps.push(trimNum(fv) + ' × ' + toBase + ' = ' + trimNum(prod) + ' ← الرقم ' + DIGITS[digit]);
      fracOut += DIGITS[digit];
      fv = prod - digit;
      guard++;
    }
    fracOut = fracOut.replace(/0+$/, '');
    if (mulSteps.length && toBase !== 10) {
      steps.push('الجزء الكسري بالضرب المتكرر في ' + toBase + ':');
      mulSteps.forEach(function (x) { steps.push('  ' + x); });
      if (fv > 1e-12) steps.push('  (وقفنا عند 12 رقماً كسرياً — الكسر لا ينتهي في هذا النظام)');
    }
    var result = (neg && dec !== 0 ? '-' : '') + intOut + (fracOut ? '.' + fracOut : '');
    if (toBase === 10) result = (neg && dec !== 0 ? '-' : '') + trimNum(dec);
    return { result: result, decimal: (neg ? -dec : dec), steps: steps };
  }
  function baseName(b) {
    return { 2: 'الثنائي', 8: 'الثماني', 10: 'العشري', 16: 'الست عشري' }[b] || ('أساس ' + b);
  }
  function trimNum(x) {
    if (Math.abs(x - Math.round(x)) < 1e-12) return String(Math.round(x));
    return String(Math.round(x * 1e10) / 1e10);
  }

  // ---- boolean expressions: gates, truth table, Karnaugh ----
  // Variables A B C D (also X Y Z W). Operators: NOT ! ~ ' , AND . & ∧ or
  // juxtaposition, OR + | ∨, XOR ^ ⊕. Precedence NOT > AND > XOR > OR.
  function boolTokenize(expr) {
    var s = String(expr || '').toUpperCase()
      .replace(/∧/g, '.').replace(/∨/g, '+').replace(/¬/g, '!')
      .replace(/⊕/g, '^').replace(/·/g, '.');
    var toks = [], i = 0;
    while (i < s.length) {
      var ch = s[i];
      if (/\s/.test(ch)) { i++; continue; }
      if (/[A-DXYZW]/.test(ch)) { toks.push({ t: 'var', v: ch }); i++; continue; }
      if (ch === '0' || ch === '1') { toks.push({ t: 'const', v: ch === '1' }); i++; continue; }
      if ('!~\'().&+|^'.indexOf(ch) !== -1) { toks.push({ t: 'op', v: ch === '~' ? '!' : ch }); i++; continue; }
      throw new Error('رمز غير مدعوم: ' + ch + ' — المتغيرات A B C D والعوامل ! . + ^ والأقواس');
    }
    if (!toks.length) throw new Error('اكتب تعبيراً بوليانياً — مثال: A.B + !C');
    return toks;
  }
  function boolParse(expr) {
    var toks = boolTokenize(expr);
    var pos = 0;
    function peek() { return toks[pos]; }
    function parseOr() {
      var left = parseXor();
      while (peek() && (peek().v === '+' || peek().v === '|')) {
        pos++; left = { op: 'OR', a: left, b: parseXor() };
      }
      return left;
    }
    function parseXor() {
      var left = parseAnd();
      while (peek() && peek().v === '^') { pos++; left = { op: 'XOR', a: left, b: parseAnd() }; }
      return left;
    }
    function parseAnd() {
      var left = parseUnary();
      for (;;) {
        var tk = peek();
        if (tk && (tk.v === '.' || tk.v === '&')) { pos++; left = { op: 'AND', a: left, b: parseUnary() }; }
        else if (tk && (tk.t === 'var' || tk.t === 'const' || tk.v === '(' || tk.v === '!')) {
          left = { op: 'AND', a: left, b: parseUnary() }; // juxtaposition
        } else break;
      }
      return left;
    }
    function parseUnary() {
      var tk = peek();
      if (!tk) throw new Error('تعبير ناقص — عامل من غير طرف');
      if (tk.v === '!') { pos++; return { op: 'NOT', a: parseUnary() }; }
      var node = parseAtom();
      while (peek() && peek().v === "'") { pos++; node = { op: 'NOT', a: node }; }
      return node;
    }
    function parseAtom() {
      var tk = peek();
      if (!tk) throw new Error('تعبير ناقص');
      if (tk.t === 'var') { pos++; return { op: 'VAR', v: tk.v }; }
      if (tk.t === 'const') { pos++; return { op: 'CONST', v: tk.v }; }
      if (tk.v === '(') {
        pos++;
        var inner = parseOr();
        if (!peek() || peek().v !== ')') throw new Error('قوس مفتوح من غير إغلاق');
        pos++;
        return inner;
      }
      throw new Error('رمز في مكان غلط: ' + tk.v);
    }
    var ast = parseOr();
    if (pos !== toks.length) throw new Error('جزء زائد في التعبير عند: ' + toks[pos].v);
    return ast;
  }
  function boolVars(ast) {
    var set = {};
    (function walk(n) {
      if (n.op === 'VAR') set[n.v] = 1;
      if (n.a) walk(n.a);
      if (n.b) walk(n.b);
    })(ast);
    return Object.keys(set).sort();
  }
  function boolEvalAst(ast, env) {
    switch (ast.op) {
      case 'VAR': return !!env[ast.v];
      case 'CONST': return ast.v;
      case 'NOT': return !boolEvalAst(ast.a, env);
      case 'AND': return boolEvalAst(ast.a, env) && boolEvalAst(ast.b, env);
      case 'OR': return boolEvalAst(ast.a, env) || boolEvalAst(ast.b, env);
      case 'XOR': return boolEvalAst(ast.a, env) !== boolEvalAst(ast.b, env);
    }
    throw new Error('عقدة غير معروفة');
  }
  function truthTable(expr) {
    var ast = boolParse(expr);
    var vars = boolVars(ast);
    if (vars.length > 4) throw new Error('جدول الحقيقة لحد 4 متغيرات');
    var rows = [];
    var total = Math.pow(2, vars.length);
    for (var i = 0; i < total; i++) {
      var env = {}, bits = [];
      vars.forEach(function (v, idx) {
        var bit = (i >> (vars.length - 1 - idx)) & 1;
        env[v] = !!bit; bits.push(bit);
      });
      rows.push({ bits: bits, out: boolEvalAst(ast, env) ? 1 : 0, minterm: i });
    }
    return { vars: vars, rows: rows, minterms: rows.filter(function (r) { return r.out; }).map(function (r) { return r.minterm; }) };
  }
  // Quine-McCluskey prime implicants + essential cover (2-4 vars, small)
  function karnaughSimplify(vars, minterms, dontCares) {
    var n = vars.length;
    if (n < 2 || n > 3) throw new Error('خريطة كارنو هنا لمتغيرين أو ثلاثة');
    var dc = dontCares || [];
    var all = minterms.concat(dc);
    if (!minterms.length) return { expr: '0', groups: [] };
    if (minterms.length + dc.length >= Math.pow(2, n)) return { expr: '1', groups: [] };
    function bitsOf(m) {
      var b = [];
      for (var i = n - 1; i >= 0; i--) b.push((m >> i) & 1);
      return b;
    }
    var terms = all.map(function (m) { return { bits: bitsOf(m), covers: [m], used: false }; });
    var primes = [];
    for (var round = 0; round < n; round++) {
      var next = [], seen = {};
      for (var i = 0; i < terms.length; i++) {
        for (var j = i + 1; j < terms.length; j++) {
          var a = terms[i], b = terms[j], diff = -1, ok = true;
          for (var k = 0; k < n; k++) {
            if (a.bits[k] !== b.bits[k]) {
              if (diff !== -1 || a.bits[k] === -1 || b.bits[k] === -1) { ok = false; break; }
              diff = k;
            }
          }
          if (ok && diff !== -1) {
            a.used = b.used = true;
            var nb = a.bits.slice(); nb[diff] = -1;
            var key = nb.join(',');
            if (!seen[key]) {
              seen[key] = 1;
              next.push({ bits: nb, covers: a.covers.concat(b.covers), used: false });
            }
          }
        }
      }
      terms.forEach(function (t) { if (!t.used) primes.push(t); });
      terms = next;
      if (!terms.length) break;
    }
    terms.forEach(function (t) { primes.push(t); });
    // greedy essential-first cover of real minterms
    var uncovered = {};
    minterms.forEach(function (m) { uncovered[m] = 1; });
    var chosen = [];
    function coversCount(p) {
      return p.covers.filter(function (m) { return uncovered[m]; }).length;
    }
    // essential implicants first
    var progress = true;
    while (progress) {
      progress = false;
      Object.keys(uncovered).forEach(function (m) {
        var covering = primes.filter(function (p) {
          return chosen.indexOf(p) === -1 && p.covers.indexOf(Number(m)) !== -1;
        });
        if (covering.length === 1) {
          chosen.push(covering[0]);
          covering[0].covers.forEach(function (c) { delete uncovered[c]; });
          progress = true;
        }
      });
    }
    while (Object.keys(uncovered).length) {
      var best = null, bestN = 0;
      primes.forEach(function (p) {
        if (chosen.indexOf(p) !== -1) return;
        var c = coversCount(p);
        if (c > bestN) { bestN = c; best = p; }
      });
      if (!best) break;
      chosen.push(best);
      best.covers.forEach(function (c) { delete uncovered[c]; });
    }
    function termExpr(bits) {
      var parts = [];
      bits.forEach(function (bit, idx) {
        if (bit === 1) parts.push(vars[idx]);
        else if (bit === 0) parts.push(vars[idx] + "'");
      });
      return parts.length ? parts.join('') : '1';
    }
    return {
      expr: chosen.map(function (p) { return termExpr(p.bits); }).join(' + '),
      groups: chosen.map(function (p) {
        return { term: termExpr(p.bits), cells: p.covers.filter(function (m) { return minterms.indexOf(m) !== -1; }) };
      })
    };
  }
  function karnaughGrid(vars, minterms, dontCares) {
    // Gray order columns; rows = first var (2 vars) or first var (3 vars: A rows, BC cols)
    var dc = dontCares || [];
    function cell(m) {
      return minterms.indexOf(m) !== -1 ? 1 : dc.indexOf(m) !== -1 ? 'X' : 0;
    }
    if (vars.length === 2) {
      return {
        rowVar: vars[0], colVars: vars[1],
        colLabels: ['0', '1'], rowLabels: ['0', '1'],
        cells: [[cell(0), cell(1)], [cell(2), cell(3)]]
      };
    }
    var colOrder = [0, 1, 3, 2]; // BC gray
    return {
      rowVar: vars[0], colVars: vars[1] + vars[2],
      colLabels: ['00', '01', '11', '10'], rowLabels: ['0', '1'],
      cells: [0, 1].map(function (a) {
        return colOrder.map(function (bc) { return cell(a * 4 + bc); });
      })
    };
  }

  // ---- Pomodoro pure state ----
  function sanitizeFocus(raw) {
    var out = { v: 1, sessions: [], settings: { focus: 25, brk: 5, longBrk: 15, rounds: 4 } };
    if (!raw || typeof raw !== 'object') return out;
    var s = raw.settings || {};
    ['focus', 'brk', 'longBrk', 'rounds'].forEach(function (k) {
      if (isFinite(s[k]) && s[k] >= 1 && s[k] <= 180) out.settings[k] = Math.round(s[k]);
    });
    if (Array.isArray(raw.sessions)) {
      out.sessions = raw.sessions.filter(function (x) {
        return x && isFinite(x.t) && isFinite(x.minutes) && x.minutes > 0 && x.minutes <= 600;
      }).slice(-400).map(function (x) {
        return { t: x.t, minutes: Math.round(x.minutes), kind: x.kind === 'break' ? 'break' : 'focus' };
      });
    }
    return out;
  }
  function focusTodayStats(st, now) {
    var d = new Date(now);
    var start = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    var focusMin = 0, count = 0;
    st.sessions.forEach(function (x) {
      if (x.t >= start && x.kind === 'focus') { focusMin += x.minutes; count++; }
    });
    return { focusMinutes: focusMin, sessions: count };
  }

  // ---- mistake notebook + profile sanitizers ----
  function sanitizeMistakes(raw) {
    var out = { v: 1, items: {} };
    var items = (raw && raw.v === 1 && raw.items && typeof raw.items === 'object' && !Array.isArray(raw.items))
      ? raw.items : {};
    Object.keys(items).slice(0, 2000).forEach(function (id) {
      if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) return;
      var e = items[id];
      if (!e || typeof e !== 'object') return;
      var note = typeof e.note === 'string' ? e.note.slice(0, 2000) : '';
      var resolved = e.resolved ? 1 : 0;
      if (!note.trim() && !resolved) return;
      out.items[id] = { note: note, resolved: resolved, t: isFinite(e.t) ? e.t : 0 };
    });
    return out;
  }
  function sanitizeProfile(raw) {
    var out = { v: 1, name: '' };
    if (raw && typeof raw === 'object' && typeof raw.name === 'string') {
      out.name = raw.name.replace(/\s+/g, ' ').trim().slice(0, 40);
    }
    return out;
  }
  // mistakes view model from qstats + quiz bank + notebook state (pure)
  function buildMistakeList(qstatsItems, bank, notebook) {
    var byId = {};
    (bank || []).forEach(function (q) { byId[q.id] = q; });
    var list = [];
    Object.keys(qstatsItems || {}).forEach(function (id) {
      var e = qstatsItems[id];
      if (!e || !(e.w > 0)) return; // ever answered wrong
      var q = byId[id];
      if (!q) return;
      var nb = (notebook && notebook.items[id]) || {};
      list.push({
        id: id, q: q, wrong: e.w, correct: e.c, seen: e.s,
        lastWrong: e.last === 0, t: e.t || 0,
        note: nb.note || '', resolved: !!nb.resolved,
        repeated: e.w >= 2
      });
    });
    list.sort(function (a, b) {
      return (a.resolved - b.resolved) || (b.wrong - a.wrong) || (b.t - a.t);
    });
    return list;
  }

  var Pure = {
    calcEval: calcEval, convertBase: convertBase, baseName: baseName,
    boolParse: boolParse, boolVars: boolVars, boolEvalAst: boolEvalAst,
    truthTable: truthTable, karnaughSimplify: karnaughSimplify, karnaughGrid: karnaughGrid,
    sanitizeFocus: sanitizeFocus, focusTodayStats: focusTodayStats,
    sanitizeMistakes: sanitizeMistakes, sanitizeProfile: sanitizeProfile,
    buildMistakeList: buildMistakeList
  };
  if (typeof module !== 'undefined' && module.exports) { module.exports = Pure; }
  if (typeof document === 'undefined') return;

  // ================= DOM wiring =================
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function loadJSON(k, d) { try { return JSON.parse(localStorage.getItem(k) || JSON.stringify(d)); } catch (e) { return d; } }
  function saveJSON(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  var AV = window.ASSET_V ? '?v=' + window.ASSET_V : '';
  var BASE = window.SITE_BASE || '';

  // ---- calculator ----
  (function initCalc() {
    var input = $('calcExpr'), out = $('calcOut'), degBtn = $('calcDeg');
    if (!input || !out) return;
    var deg = true;
    function setDeg(d) {
      deg = d;
      if (degBtn) degBtn.textContent = deg ? 'الزوايا: درجات °' : 'الزوايا: راديان rad';
    }
    if (degBtn) degBtn.addEventListener('click', function () { setDeg(!deg); run(); });
    function run() {
      var expr = input.value.trim();
      if (!expr) { out.textContent = 'النتيجة هتظهر هنا'; out.className = 'st-result muted'; return; }
      try {
        var r = calcEval(expr, deg);
        out.textContent = '= ' + trimNum(r);
        out.className = 'st-result ok';
      } catch (e) {
        out.textContent = '⚠️ ' + e.message;
        out.className = 'st-result err';
      }
    }
    input.addEventListener('input', run);
    document.querySelectorAll('[data-calc-insert]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var ins = btn.getAttribute('data-calc-insert');
        var start = input.selectionStart || input.value.length;
        input.value = input.value.slice(0, start) + ins + input.value.slice(input.selectionEnd || start);
        input.focus();
        var pos = start + ins.length;
        if (ins.slice(-1) === '(') pos = start + ins.length;
        input.setSelectionRange(pos, pos);
        run();
      });
    });
    var clear = $('calcClear');
    if (clear) clear.addEventListener('click', function () { input.value = ''; run(); input.focus(); });
    setDeg(true); run();
  })();

  // ---- base converter ----
  (function initBase() {
    var input = $('baseVal'), from = $('baseFrom'), to = $('baseTo'),
      out = $('baseOut'), stepsEl = $('baseSteps'), swap = $('baseSwap');
    if (!input || !from || !to || !out) return;
    function run() {
      var v = input.value.trim();
      if (!v) {
        out.textContent = 'النتيجة هتظهر هنا'; out.className = 'st-result muted';
        if (stepsEl) stepsEl.innerHTML = '';
        return;
      }
      try {
        var r = convertBase(v, parseInt(from.value, 10), parseInt(to.value, 10));
        out.innerHTML = '<span dir="ltr">' + esc(r.result) + '</span>' +
          ' <small class="muted">(' + esc(baseName(parseInt(to.value, 10))) + ')</small>';
        out.className = 'st-result ok';
        if (stepsEl) {
          stepsEl.innerHTML = '<h4>خطوات التحويل</h4><ol class="st-steps">' +
            r.steps.map(function (s) { return '<li dir="auto">' + esc(s) + '</li>'; }).join('') + '</ol>';
        }
      } catch (e) {
        out.textContent = '⚠️ ' + e.message;
        out.className = 'st-result err';
        if (stepsEl) stepsEl.innerHTML = '';
      }
    }
    [input, from, to].forEach(function (el) {
      el.addEventListener('input', run); el.addEventListener('change', run);
    });
    if (swap) swap.addEventListener('click', function () {
      var t = from.value; from.value = to.value; to.value = t; run();
    });
    run();
  })();

  // ---- logic gates playground ----
  (function initGates() {
    var wrap = $('gatesApp');
    if (!wrap) return;
    var state = { A: 0, B: 0 };
    function gateOut(g) {
      var a = !!state.A, b = !!state.B;
      switch (g) {
        case 'AND': return a && b;
        case 'OR': return a || b;
        case 'NAND': return !(a && b);
        case 'NOR': return !(a || b);
        case 'XOR': return a !== b;
        case 'XNOR': return a === b;
        case 'NOT': return !a;
      }
      return false;
    }
    function render() {
      ['A', 'B'].forEach(function (v) {
        var btn = $('gateIn' + v);
        if (btn) {
          btn.textContent = v + ' = ' + state[v];
          btn.classList.toggle('on', !!state[v]);
          btn.setAttribute('aria-pressed', state[v] ? 'true' : 'false');
        }
      });
      document.querySelectorAll('[data-gate]').forEach(function (el) {
        var g = el.getAttribute('data-gate');
        var val = gateOut(g) ? 1 : 0;
        var outEl = el.querySelector('.gate-out');
        if (outEl) {
          outEl.textContent = val;
          outEl.classList.toggle('on', !!val);
        }
      });
    }
    ['A', 'B'].forEach(function (v) {
      var btn = $('gateIn' + v);
      if (btn) btn.addEventListener('click', function () { state[v] = state[v] ? 0 : 1; render(); });
    });
    render();
  })();

  // ---- truth table + Karnaugh ----
  (function initBool() {
    var input = $('boolExpr'), out = $('boolOut');
    if (!input || !out) return;
    function run() {
      var expr = input.value.trim();
      if (!expr) {
        out.innerHTML = '<p class="muted">اكتب تعبيراً زي <span dir="ltr">A.B + !C</span> وهيظهر جدول الحقيقة وخريطة كارنو والتبسيط.</p>';
        return;
      }
      try {
        var tt = truthTable(expr);
        var html = '';
        html += '<h4>جدول الحقيقة</h4><div class="st-table-wrap"><table class="st-table"><thead><tr>' +
          tt.vars.map(function (v) { return '<th dir="ltr">' + v + '</th>'; }).join('') +
          '<th dir="ltr">F</th></tr></thead><tbody>' +
          tt.rows.map(function (r) {
            return '<tr' + (r.out ? ' class="on"' : '') + '>' +
              r.bits.map(function (b) { return '<td dir="ltr">' + b + '</td>'; }).join('') +
              '<td dir="ltr"><strong>' + r.out + '</strong></td></tr>';
          }).join('') + '</tbody></table></div>';
        html += '<p>الحدود الصغرى (Minterms): <strong dir="ltr">F = Σm(' +
          (tt.minterms.length ? tt.minterms.join(', ') : '—') + ')</strong></p>';
        if (tt.vars.length >= 2 && tt.vars.length <= 3) {
          var grid = karnaughGrid(tt.vars, tt.minterms, []);
          var simp = karnaughSimplify(tt.vars, tt.minterms, []);
          html += '<h4>خريطة كارنو</h4><div class="st-table-wrap"><table class="st-table kmap"><thead><tr>' +
            '<th dir="ltr">' + esc(grid.rowVar) + ' \\ ' + esc(grid.colVars) + '</th>' +
            grid.colLabels.map(function (c) { return '<th dir="ltr">' + c + '</th>'; }).join('') +
            '</tr></thead><tbody>' +
            grid.cells.map(function (row, ri) {
              return '<tr><th dir="ltr">' + grid.rowLabels[ri] + '</th>' +
                row.map(function (c) { return '<td dir="ltr" class="' + (c === 1 ? 'on' : '') + '">' + c + '</td>'; }).join('') + '</tr>';
            }).join('') + '</tbody></table></div>';
          html += '<p>أبسط صورة (SOP): <strong dir="ltr">F = ' + esc(simp.expr) + '</strong></p>';
          if (simp.groups.length) {
            html += '<ul class="st-steps">' + simp.groups.map(function (g) {
              return '<li>مجموعة <span dir="ltr">' + esc(g.term) + '</span> بتغطي الخلايا <span dir="ltr">m' +
                g.cells.join(', m') + '</span></li>';
            }).join('') + '</ul>';
          }
        } else if (tt.vars.length === 1) {
          html += '<p class="muted">خريطة كارنو هنا لمتغيرين أو ثلاثة — زوّد متغير عشان تشوفها.</p>';
        } else {
          html += '<p class="muted">جدول الحقيقة جاهز، وخريطة كارنو هنا لحد 3 متغيرات بس.</p>';
        }
        out.innerHTML = html;
      } catch (e) {
        out.innerHTML = '<p class="st-result err">⚠️ ' + esc(e.message) + '</p>';
      }
    }
    input.addEventListener('input', run);
    document.querySelectorAll('[data-bool-example]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        input.value = btn.getAttribute('data-bool-example'); run(); input.focus();
      });
    });
    run();
  })();

  // ---- Pomodoro ----
  var FOCUS_KEY = 'fcai2-focus-v1';
  function loadFocus() { return sanitizeFocus(loadJSON(FOCUS_KEY, null)); }
  (function initPomodoro() {
    var timeEl = $('pomoTime'), phaseEl = $('pomoPhase'), statsEl = $('pomoStats');
    if (!timeEl || !phaseEl) return;
    var st = loadFocus();
    var phase = 'focus'; // focus | break | longBreak
    var round = 1;
    var remaining = st.settings.focus * 60;
    var timer = null, running = false, phaseStartedAt = 0;
    function phaseMinutes(p) {
      return p === 'focus' ? st.settings.focus : p === 'longBreak' ? st.settings.longBrk : st.settings.brk;
    }
    function phaseLabel(p) {
      return p === 'focus' ? '🎯 تركيز — جولة ' + round + ' من ' + st.settings.rounds
        : p === 'longBreak' ? '🌴 راحة طويلة' : '☕ راحة قصيرة';
    }
    function fmt(sec) {
      sec = Math.max(0, Math.ceil(sec));
      return String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
    }
    function render() {
      timeEl.textContent = fmt(remaining);
      phaseEl.textContent = phaseLabel(phase) + (running ? '' : ' (واقف)');
      if (statsEl) {
        var t = focusTodayStats(st, Date.now());
        statsEl.textContent = 'النهاردة: ' + t.sessions + ' جلسة تركيز مكتملة • ' +
          t.focusMinutes + ' دقيقة تركيز (من جلساتك المحفوظة على جهازك)';
      }
      var btn = $('pomoToggle');
      if (btn) btn.textContent = running ? '⏸ إيقاف مؤقت' : '▶ ابدأ';
    }
    function beep() {
      try {
        if (localStorage.getItem('fcai2-sound') === '0') return;
        var ac = beep._ac || (beep._ac = new (window.AudioContext || window.webkitAudioContext)());
        [660, 880, 1100].forEach(function (f, i) {
          var o = ac.createOscillator(), g = ac.createGain();
          o.frequency.value = f; o.type = 'sine';
          var t0 = ac.currentTime + i * 0.18;
          g.gain.setValueAtTime(0.06, t0);
          g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.16);
          o.connect(g); g.connect(ac.destination); o.start(t0); o.stop(t0 + 0.17);
        });
      } catch (e) {}
      if (navigator.vibrate) navigator.vibrate([120, 60, 120]);
    }
    function completePhase() {
      var mins = phaseMinutes(phase);
      st.sessions.push({ t: Date.now(), minutes: mins, kind: phase === 'focus' ? 'focus' : 'break' });
      st = sanitizeFocus(st);
      saveJSON(FOCUS_KEY, st);
      beep();
      if (phase === 'focus') {
        phase = round >= st.settings.rounds ? 'longBreak' : 'break';
        if (phase === 'longBreak') round = 1; else round++;
      } else {
        phase = 'focus';
      }
      remaining = phaseMinutes(phase) * 60;
      phaseStartedAt = Date.now();
      render();
    }
    function tick() {
      var elapsed = (Date.now() - phaseStartedAt) / 1000;
      remaining = phaseMinutes(phase) * 60 - elapsed;
      if (remaining <= 0) { completePhase(); return; }
      render();
    }
    var toggle = $('pomoToggle'), reset = $('pomoReset'), skip = $('pomoSkip');
    if (toggle) toggle.addEventListener('click', function () {
      if (running) {
        running = false;
        clearInterval(timer); timer = null;
        // freeze remaining
        var elapsed = (Date.now() - phaseStartedAt) / 1000;
        remaining = Math.max(0, phaseMinutes(phase) * 60 - elapsed);
        toggle.dataset.frozen = String(remaining);
      } else {
        running = true;
        var frozen = parseFloat(toggle.dataset.frozen || '');
        if (isFinite(frozen) && frozen > 0 && frozen < phaseMinutes(phase) * 60) {
          phaseStartedAt = Date.now() - (phaseMinutes(phase) * 60 - frozen) * 1000;
        } else {
          phaseStartedAt = Date.now() - (phaseMinutes(phase) * 60 - remaining) * 1000;
        }
        timer = setInterval(tick, 250);
      }
      render();
    });
    if (reset) reset.addEventListener('click', function () {
      running = false; clearInterval(timer); timer = null;
      phase = 'focus'; round = 1;
      remaining = st.settings.focus * 60;
      if (toggle) delete toggle.dataset.frozen;
      render();
    });
    if (skip) skip.addEventListener('click', function () {
      // skip without recording a completed session
      if (phase === 'focus') {
        phase = round >= st.settings.rounds ? 'longBreak' : 'break';
        if (phase === 'longBreak') round = 1; else round++;
      } else phase = 'focus';
      remaining = phaseMinutes(phase) * 60;
      phaseStartedAt = Date.now();
      if (toggle) delete toggle.dataset.frozen;
      render();
    });
    // settings inputs
    [['pomoFocusMin', 'focus'], ['pomoBreakMin', 'brk'], ['pomoLongMin', 'longBrk'], ['pomoRounds', 'rounds']]
      .forEach(function (pair) {
        var el = $(pair[0]);
        if (!el) return;
        el.value = String(st.settings[pair[1]]);
        el.addEventListener('change', function () {
          var v = parseInt(el.value, 10);
          if (!isFinite(v) || v < 1 || v > 180) { el.value = String(st.settings[pair[1]]); return; }
          st.settings[pair[1]] = v;
          saveJSON(FOCUS_KEY, st);
          if (!running) { remaining = phaseMinutes(phase) * 60; render(); }
        });
      });
    render();
  })();

  // ---- mistake notebook ----
  var MISTAKES_KEY = 'fcai2-mistakes-v1';
  function loadMistakes() { return sanitizeMistakes(loadJSON(MISTAKES_KEY, null)); }
  (function initMistakes() {
    var root = $('mistakesApp');
    if (!root) return;
    var listEl = $('mistakesList'), summaryEl = $('mistakesSummary');
    var filterSel = $('mistakesFilter'), subjectSel = $('mistakesSubject');
    var qstats = loadJSON('fcai2-qstats-v1', { items: {} });
    var items = (qstats && qstats.items) || {};
    fetch(BASE + 'data/quizzes.json' + AV).then(function (r) { return r.json(); }).then(function (bank) {
      var notebook = loadMistakes();
      var list = buildMistakeList(items, bank, notebook);
      // subject filter options from actual mistakes
      if (subjectSel) {
        var subjects = {};
        list.forEach(function (m) { subjects[m.q.subject] = m.q.subjectName; });
        subjectSel.innerHTML = '<option value="all">كل المواد</option>' + Object.keys(subjects).map(function (slug) {
          return '<option value="' + esc(slug) + '">' + esc(subjects[slug]) + '</option>';
        }).join('');
      }
      function answerText(q) {
        if (q.type === 'open') return 'الإجابة النموذجية: ' + (q.answer || '');
        if (q.type === 'mcq' && q.options) return 'الإجابة الصحيحة: ' + (q.options[q.answer] || '');
        return q.answer ? 'الإجابة: صح' : 'الإجابة: خطأ';
      }
      function render() {
        var filter = filterSel ? filterSel.value : 'open';
        var subj = subjectSel ? subjectSel.value : 'all';
        var open = list.filter(function (m) { return !m.resolved; });
        var resolved = list.filter(function (m) { return m.resolved; });
        var repeated = list.filter(function (m) { return m.repeated && !m.resolved; });
        if (summaryEl) {
          summaryEl.innerHTML = list.length
            ? 'عندك <strong>' + open.length + '</strong> خطأ لسه مفتوح' +
              (repeated.length ? ' — منهم <strong>' + repeated.length + '</strong> متكرر (غلطت فيه مرتين أو أكتر)' : '') +
              (resolved.length ? ' • و<strong>' + resolved.length + '</strong> علمته «اتحل»' : '') +
              '. <a href="quiz.html?focus=mistakes"><strong>أعد اختبار أخطائك المفتوحة ←</strong></a>'
            : 'لسه مفيش أخطاء مسجلة — حل اختبار تدريب أو امتحان، وأي سؤال تغلط فيه هيتجمع هنا تلقائياً بشرحه ومكانه في الدرس.';
        }
        var view = list.filter(function (m) {
          if (subj !== 'all' && m.q.subject !== subj) return false;
          if (filter === 'open') return !m.resolved;
          if (filter === 'resolved') return m.resolved;
          if (filter === 'repeated') return m.repeated && !m.resolved;
          return true;
        });
        if (!view.length) {
          listEl.innerHTML = '<div class="empty-state"><p>' +
            (list.length ? 'مفيش أخطاء في الفلتر ده.' : 'دفتر أخطائك فاضي لسه — وده خبر حلو أو معناه إنك لسه مختبرتش نفسك. <a href="quiz.html">ابدأ اختبار ←</a>') +
            '</p></div>';
          return;
        }
        // group by subject -> lesson
        var groups = {};
        view.forEach(function (m) {
          var key = m.q.subjectName + ' — ' + m.q.lessonTitle;
          (groups[key] = groups[key] || []).push(m);
        });
        listEl.innerHTML = Object.keys(groups).map(function (key) {
          return '<section class="dash-section"><h3>' + esc(key) + ' (' + groups[key].length + ')</h3>' +
            groups[key].map(function (m) {
              var q = m.q;
              var opts = q.type === 'mcq' && q.options
                ? '<ol class="q-list-opts">' + q.options.map(function (o) { return '<li>' + esc(o) + '</li>'; }).join('') + '</ol>' : '';
              return '<article class="mistake-card' + (m.resolved ? ' resolved' : '') + '" data-mistake="' + esc(m.id) + '">' +
                '<p class="mistake-meta">' +
                (m.repeated ? '<span class="weak-badge">غلط متكرر ×' + m.wrong + '</span> ' : '<span class="muted">غلطت فيه ' + m.wrong + ' مرة</span> ') +
                (m.lastWrong ? '<span class="muted">• آخر إجابة غلط</span>' : '<span class="muted">• آخر إجابة صح</span>') +
                (m.resolved ? ' <span class="skill-badge">✓ اتحل</span>' : '') + '</p>' +
                '<p class="q-list-q">' + esc(q.q) + '</p>' + opts +
                '<details class="q-list-ans"><summary>الإجابة والشرح</summary><p>' + esc(answerText(q)) +
                (q.explanation ? ' — ' + esc(q.explanation) : '') + '</p>' +
                (q.sourceNote ? '<p class="muted">(' + esc(q.sourceNote) + ')</p>' : '') + '</details>' +
                '<label class="mistake-note-label">شرحي لنفسي — غلطت ليه؟ وإيه القاعدة؟' +
                '<textarea class="mistake-note" data-note="' + esc(m.id) + '" rows="2" maxlength="2000" placeholder="مثال: نسيت أعكس الإشارة لما نقلت الحد…">' + esc(m.note) + '</textarea></label>' +
                '<div class="mistake-actions">' +
                '<button type="button" class="btn" data-resolve="' + esc(m.id) + '">' +
                (m.resolved ? '↩ ارجع افتحه' : '✓ علّمه اتحل') + '</button>' +
                '<a class="btn" href="subjects/' + esc(q.subject) + '.html#' + esc(q.lessonId) + '">افتح الدرس</a>' +
                '<a class="btn" href="quiz.html?subject=' + esc(q.subject) + '&lesson=' + esc(q.lessonId) + '">أسئلة الدرس</a>' +
                '</div></article>';
            }).join('') + '</section>';
        }).join('');
        // wire note + resolve
        listEl.querySelectorAll('[data-note]').forEach(function (ta) {
          ta.addEventListener('input', function () {
            var nb = loadMistakes();
            var id = ta.getAttribute('data-note');
            var e = nb.items[id] || { note: '', resolved: 0, t: 0 };
            e.note = ta.value.slice(0, 2000); e.t = Date.now();
            nb.items[id] = e;
            saveJSON(MISTAKES_KEY, sanitizeMistakes(nb));
            var m = list.filter(function (x) { return x.id === id; })[0];
            if (m) m.note = e.note;
          });
        });
        listEl.querySelectorAll('[data-resolve]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            var nb = loadMistakes();
            var id = btn.getAttribute('data-resolve');
            var e = nb.items[id] || { note: '', resolved: 0, t: 0 };
            e.resolved = e.resolved ? 0 : 1; e.t = Date.now();
            nb.items[id] = e;
            saveJSON(MISTAKES_KEY, sanitizeMistakes(nb));
            var m = list.filter(function (x) { return x.id === id; })[0];
            if (m) m.resolved = !!e.resolved;
            render();
          });
        });
      }
      if (filterSel) filterSel.addEventListener('change', render);
      if (subjectSel) subjectSel.addEventListener('change', render);
      render();
    }).catch(function () {
      if (listEl) listEl.innerHTML = '<p class="muted">بنك الأسئلة متحملش — حدّث الصفحة وحاول تاني.</p>';
    });
  })();

  // ---- settings / profile ----
  var PROFILE_KEY = 'fcai2-profile-v1';
  (function initSettings() {
    var root = $('settingsApp');
    if (!root) return;
    var msg = $('settingsMsg');
    function say(text) { if (msg) msg.textContent = text; }
    // name
    var nameInput = $('setName');
    var profile = sanitizeProfile(loadJSON(PROFILE_KEY, null));
    if (nameInput) {
      nameInput.value = profile.name;
      nameInput.addEventListener('input', function () {
        profile = sanitizeProfile({ name: nameInput.value });
        saveJSON(PROFILE_KEY, profile);
        say('اتحفظ اسمك — هيظهر في تحية الداشبورد.');
      });
    }
    // theme
    var themeSel = $('setTheme');
    if (themeSel) {
      themeSel.value = localStorage.getItem('fcai-theme') || 'light';
      themeSel.addEventListener('change', function () {
        var t = themeSel.value;
        if (t === 'light') document.documentElement.removeAttribute('data-theme');
        else document.documentElement.setAttribute('data-theme', t);
        try { localStorage.setItem('fcai-theme', t); } catch (e) {}
        say('اتغير المظهر.');
      });
    }
    // font size
    var fontRange = $('setFont'), fontVal = $('setFontVal');
    if (fontRange) {
      fontRange.value = String(parseInt(localStorage.getItem('fcai-font') || '18', 10));
      if (fontVal) fontVal.textContent = fontRange.value + 'px';
      fontRange.addEventListener('input', function () {
        var v = Math.min(24, Math.max(15, parseInt(fontRange.value, 10) || 18));
        document.body.style.setProperty('--font-size', v + 'px');
        try { localStorage.setItem('fcai-font', String(v)); } catch (e) {}
        if (fontVal) fontVal.textContent = v + 'px';
      });
    }
    // sound
    var soundChk = $('setSound');
    if (soundChk) {
      soundChk.checked = localStorage.getItem('fcai2-sound') !== '0';
      soundChk.addEventListener('change', function () {
        try { localStorage.setItem('fcai2-sound', soundChk.checked ? '1' : '0'); } catch (e) {}
        say(soundChk.checked ? 'الصوت شغال.' : 'الصوت مكتوم.');
      });
    }
    // FSRS daily goal (same store the flashcards page uses)
    var goalInput = $('setCardGoal');
    if (goalInput) {
      var fsrs = loadJSON('fcai2-cards-fsrs-v1', null);
      goalInput.value = String(fsrs && isFinite(fsrs.goal) ? fsrs.goal : 20);
      goalInput.addEventListener('change', function () {
        var v = parseInt(goalInput.value, 10);
        if (!isFinite(v) || v < 5 || v > 200) {
          say('هدف البطاقات بين 5 و 200 بطاقة في اليوم.');
          goalInput.value = String((loadJSON('fcai2-cards-fsrs-v1', null) || {}).goal || 20);
          return;
        }
        var cur = loadJSON('fcai2-cards-fsrs-v1', null);
        if (!cur || typeof cur !== 'object') cur = { v: 1, cards: {}, goal: 20, stats: {} };
        cur.goal = v;
        saveJSON('fcai2-cards-fsrs-v1', cur);
        say('هدف مراجعة البطاقات بقى ' + v + ' في اليوم.');
      });
    }
    // planner daily minutes (same store the planner uses)
    var minInput = $('setDailyMinutes');
    if (minInput) {
      var planner = loadJSON('fcai2-planner-v1', null);
      minInput.value = String(planner && planner.settings && isFinite(planner.settings.minutesPerDay)
        ? planner.settings.minutesPerDay : 180);
      minInput.addEventListener('change', function () {
        var v = parseInt(minInput.value, 10);
        if (!isFinite(v) || v < 30 || v > 720) {
          say('وقت المذاكرة اليومي بين 30 و 720 دقيقة.');
          return;
        }
        var cur = loadJSON('fcai2-planner-v1', null);
        if (!cur || typeof cur !== 'object') cur = { v: 1, settings: {}, generatedAt: 0, plan: null };
        if (!cur.settings || typeof cur.settings !== 'object') cur.settings = {};
        cur.settings.minutesPerDay = v;
        saveJSON('fcai2-planner-v1', cur);
        say('وقت مذاكرتك اليومي بقى ' + v + ' دقيقة — أعد توليد الخطة من صفحة المخطط عشان تتوزع عليه.');
      });
    }
    // export / import (same payload format as level modal)
    var expBtn = $('setExport');
    if (expBtn) expBtn.addEventListener('click', function () {
      var data = {};
      Object.keys(localStorage).forEach(function (k) {
        if (k.indexOf('fcai') === 0) data[k] = localStorage.getItem(k);
      });
      var payload = { app: 'fcai-study', version: 1, exportedAt: new Date().toISOString(), data: data };
      var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'fcai-progress-' + new Date().toISOString().slice(0, 10) + '.json';
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
      say('اتنزّل ملف تقدمك — احتفظ بيه في مكان آمن.');
    });
    var impBtn = $('setImportBtn'), impInput = $('setImport');
    if (impBtn && impInput) impBtn.addEventListener('click', function () { impInput.click(); });
    if (impInput) impInput.addEventListener('change', function () {
      var file = impInput.files && impInput.files[0];
      impInput.value = '';
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        var payload = null;
        try { payload = JSON.parse(String(reader.result || '')); } catch (e) {}
        if (!payload || payload.app !== 'fcai-study' || !payload.data ||
            typeof payload.data !== 'object' || Array.isArray(payload.data)) {
          say('الملف ده مش ملف تقدم صحيح من موقع FCAI — مفيش حاجة اتغيرت.');
          return;
        }
        var keys = Object.keys(payload.data).filter(function (k) {
          return k.indexOf('fcai') === 0 && typeof payload.data[k] === 'string';
        });
        if (!keys.length) { say('الملف فاضي — مفيش تقدم ييستورد.'); return; }
        if (!confirm('هيستبدل تقدمك الحالي على الجهاز ده بالتقدم اللي في الملف (' + keys.length + ' مفتاح). أكيد؟')) return;
        keys.forEach(function (k) { try { localStorage.setItem(k, payload.data[k]); } catch (e) {} });
        alert('تم استيراد تقدمك — الصفحة هتتحدث دلوقتي.');
        location.reload();
      };
      reader.onerror = function () { say('الملف متقريش — جرّب تاني.'); };
      reader.readAsText(file);
    });
    // reset progress (same key list as level modal + new Phase A keys)
    var resetBtn = $('setReset');
    if (resetBtn) resetBtn.addEventListener('click', function () {
      if (!confirm('هتمسح كل التقدم المحفوظ (الدروس والبطاقات ونتائج ومحاولات الاختبارات ودفتر الأخطاء والمحفوظات والملاحظات وخطة المذاكرة وجلسات التركيز) وتبدأ من الأول؟ تفضيلاتك (الثيم والخط والصوت واسمك) هتفضل.')) return;
      ['fcai2-done-v1', 'fcai2-cards', 'fcai2-cards-fsrs-v1', 'fcai2-quiz-best',
       'fcai2-visit-days', 'fcai2-seen-new-q', 'fcai2-attempts-v1', 'fcai2-qstats-v1',
       'fcai2-saved-v1', 'fcai2-planner-v1', 'fcai2-last-v1', 'fcai2-cpp-v1',
       'fcai2-mistakes-v1', 'fcai2-focus-v1'].forEach(function (k) {
        try { localStorage.removeItem(k); } catch (e) {}
      });
      alert('اتصفّر تقدمك — بداية جديدة موفقة.');
      location.reload();
    });
    // delete ALL my data (every fcai* key incl. preferences + chat name)
    var delBtn = $('setDeleteAll');
    if (delBtn) delBtn.addEventListener('click', function () {
      if (!confirm('حذف كل بياناتي: هيتمسح كل حاجة الموقع حافظها على جهازك — تقدم وتفضيلات واسم وشات — ومفيش تراجع. صدّر تقدمك الأول لو عايز نسخة. أكيد؟')) return;
      if (!confirm('تأكيد أخير: حذف كل بيانات الموقع من الجهاز ده نهائياً؟')) return;
      Object.keys(localStorage).forEach(function (k) {
        if (k.indexOf('fcai') === 0) { try { localStorage.removeItem(k); } catch (e) {} }
      });
      alert('اتمسحت كل بياناتك من الجهاز ده.');
      location.href = 'index.html';
    });
    // storage summary (real counts)
    var sumEl = $('setSummary');
    if (sumEl) {
      var keys = Object.keys(localStorage).filter(function (k) { return k.indexOf('fcai') === 0; });
      var bytes = keys.reduce(function (a, k) { return a + k.length + (localStorage.getItem(k) || '').length; }, 0);
      sumEl.textContent = 'بياناتك على الجهاز ده: ' + keys.length + ' مفتاح تخزين • حوالي ' +
        Math.max(1, Math.round(bytes / 1024)) + ' كيلوبايت. مفيش حساب ولا سيرفر بيحفظ تقدمك — كله على جهازك، والتصدير هو نسختك الاحتياطية.';
    }
  })();
})();
