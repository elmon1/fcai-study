// Pure logic for the tools center (books + tools features). No DOM, no
// storage — Node-testable via tools/test-tools.mjs.
// Calculator / base converter / boolean / Karnaugh / focus shapes are ported
// from the current site's src-assets/study-tools.js (same behaviour, same
// fcai2-focus-v1 shape); GPA scale/rows/math from src-assets/gpa.js
// (fcai2-gpa-v1 shape). Nothing here invents student data.

// ---------- Arabic-normalized search text ----------
// Same normalization as core/search.js (hamzas, ة/ه, ى/ي, diacritics, tatweel),
// plus Arabic-Indic digits folded to Latin digits.
export const normalizeArabic = (s) => String(s ?? '').toLowerCase()
  .replace(/[ً-ٰٟ]/g, '').replace(/ـ/g, '')
  .replace(/[إأآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
  .replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
  .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660))
  .replace(/\s+/g, ' ').trim();

export function matchesQuery(haystack, query) {
  const q = normalizeArabic(query);
  if (!q) return true;
  const h = normalizeArabic(haystack);
  return q.split(' ').every((w) => h.includes(w));
}

// ---------- file helpers (books) ----------
export function formatBytes(bytes) {
  if (bytes === null || bytes === undefined || bytes === '') return '—';
  const n = Number(bytes);
  if (!Number.isFinite(n) || n < 0) return '—';
  if (n < 1024) return `${n} بايت`;
  const units = ['كيلوبايت', 'ميجابايت', 'جيجابايت'];
  let v = n / 1024, i = 0;
  while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
  return `${v >= 100 ? Math.round(v) : Math.round(v * 10) / 10} ${units[i]}`;
}

const MIME_LABELS = [
  [/pdf/, 'PDF', '📕'],
  [/presentation|powerpoint/, 'عرض تقديمي', '📊'],
  [/wordprocessing|msword/, 'مستند Word', '📘'],
  [/spreadsheet|excel/, 'جدول بيانات', '📗'],
  [/^image\//, 'صورة', '🖼️'],
  [/^video\//, 'فيديو', '🎬'],
  [/^audio\//, 'صوت', '🎧'],
  [/zip|compressed|archive/, 'ملف مضغوط', '🗜️'],
  [/^text\//, 'نص', '📄'],
];
export function mimeInfo(mime) {
  const m = String(mime || '');
  for (const [re, label, icon] of MIME_LABELS) if (re.test(m)) return { label, icon };
  return { label: m.split('/')[1] || 'ملف', icon: '📎' };
}

// ---------- scientific calculator: tokenizer + shunting-yard, no eval ----------
// + - * / ^ (right assoc), parentheses, unary minus, implicit multiplication
// (2pi, 2(3+1)), sin cos tan asin acos atan ln log sqrt abs exp, pi, e, !, %.
// deg=true => trig in degrees.
const CALC_FUNCS = new Set(['sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'ln', 'log', 'sqrt', 'abs', 'exp']);

function calcTokenize(expr) {
  const s = String(expr || '').replace(/×/g, '*').replace(/÷/g, '/')
    .replace(/−/g, '-').replace(/π/g, 'pi').replace(/√/g, 'sqrt')
    .replace(/,/g, '.');
  const toks = [];
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) { i++; continue; }
    if (/[0-9.]/.test(ch)) {
      let num = '';
      while (i < s.length && /[0-9.]/.test(s[i])) num += s[i++];
      if ((num.match(/\./g) || []).length > 1 || num === '.') throw new Error(`رقم غير صالح: ${num}`);
      toks.push({ t: 'num', v: parseFloat(num) });
      continue;
    }
    if (/[a-zA-Z]/.test(ch)) {
      let word = '';
      while (i < s.length && /[a-zA-Z]/.test(s[i])) word += s[i++];
      word = word.toLowerCase();
      if (word === 'pi') toks.push({ t: 'num', v: Math.PI });
      else if (word === 'e') toks.push({ t: 'num', v: Math.E });
      else if (CALC_FUNCS.has(word)) toks.push({ t: 'func', v: word });
      else throw new Error(`اسم غير معروف: ${word} — المتاح: sin cos tan asin acos atan ln log sqrt abs exp pi e`);
      continue;
    }
    if ('+-*/^()!%'.includes(ch)) { toks.push({ t: 'op', v: ch }); i++; continue; }
    throw new Error(`رمز غير مدعوم: ${ch}`);
  }
  return toks;
}

export function calcEval(expr, deg = true) {
  const toks = calcTokenize(expr);
  if (!toks.length) throw new Error('اكتب تعبيراً الأول — مثال: sin(30) + sqrt(16)');
  const norm = [];
  for (const tk of toks) {
    const prev = norm[norm.length - 1];
    const prevVal = prev && (prev.t === 'num' || prev.v === ')' || prev.v === '!' || prev.v === '%');
    const curVal = tk.t === 'num' || tk.t === 'func' || tk.v === '(';
    if (prevVal && curVal) norm.push({ t: 'op', v: '*' });
    const prevIsOp = prev && prev.t === 'op' && prev.v !== ')' && prev.v !== '!' && prev.v !== '%';
    if (tk.v === '-' && (!prev || prev.v === '(' || prevIsOp)) norm.push({ t: 'op', v: 'u-' });
    else if (tk.v === '+' && (!prev || prev.v === '(' || prevIsOp)) { /* unary plus */ }
    else norm.push(tk);
  }
  const prec = { '+': 1, '-': 1, '*': 2, '/': 2, 'u-': 3, '^': 4, '!': 5, '%': 5 };
  const rightAssoc = { '^': 1, 'u-': 1 };
  const out = [], stack = [];
  for (const tk of norm) {
    if (tk.t === 'num') out.push(tk);
    else if (tk.t === 'func') stack.push(tk);
    else if (tk.v === '(') stack.push(tk);
    else if (tk.v === ')') {
      let found = false;
      while (stack.length) {
        const top = stack.pop();
        if (top.v === '(') { found = true; break; }
        out.push(top);
      }
      if (!found) throw new Error('قوس إغلاق زيادة — راجع الأقواس');
      if (stack.length && stack[stack.length - 1].t === 'func') out.push(stack.pop());
    } else {
      while (stack.length) {
        const t2 = stack[stack.length - 1];
        if (t2.t === 'func') { out.push(stack.pop()); continue; }
        if (t2.t !== 'op') break;
        if (prec[t2.v] > prec[tk.v] || (prec[t2.v] === prec[tk.v] && !rightAssoc[tk.v])) out.push(stack.pop());
        else break;
      }
      stack.push(tk);
    }
  }
  while (stack.length) {
    const t = stack.pop();
    if (t.v === '(') throw new Error('قوس مفتوح من غير إغلاق');
    out.push(t);
  }
  const st = [];
  const need = (n, what) => { if (st.length < n) throw new Error(`تعبير ناقص عند ${what}`); };
  for (const tk of out) {
    if (tk.t === 'num') { st.push(tk.v); continue; }
    if (tk.t === 'func') {
      need(1, tk.v);
      const x = st.pop();
      const toRad = deg ? Math.PI / 180 : 1;
      const toDeg = deg ? 180 / Math.PI : 1;
      let r;
      switch (tk.v) {
        case 'sin': r = Math.sin(x * toRad); break;
        case 'cos': r = Math.cos(x * toRad); break;
        case 'tan':
          if (deg && Math.abs(((x % 180) + 180) % 180 - 90) < 1e-9) {
            throw new Error('tan غير معرفة عند 90 درجة ومضاعفاتها الفردية');
          }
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
        default: throw new Error(`دالة غير معروفة: ${tk.v}`);
      }
      st.push(r); continue;
    }
    if (tk.v === 'u-') { need(1, 'السالب'); st.push(-st.pop()); continue; }
    if (tk.v === '!') {
      need(1, 'المضروب');
      const n = st.pop();
      if (n < 0 || Math.floor(n) !== n) throw new Error('المضروب ! لعدد صحيح غير سالب بس');
      if (n > 170) throw new Error('المضروب كبير جداً على الحساب');
      let f = 1; for (let k = 2; k <= n; k++) f *= k;
      st.push(f); continue;
    }
    if (tk.v === '%') { need(1, 'النسبة'); st.push(st.pop() / 100); continue; }
    need(2, `العملية ${tk.v}`);
    const b = st.pop(), a = st.pop();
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
      default: throw new Error(`عملية غير معروفة: ${tk.v}`);
    }
  }
  if (st.length !== 1) throw new Error('تعبير غير مكتمل — راجع العمليات والأقواس');
  let res = st[0];
  if (!Number.isFinite(res)) throw new Error('النتيجة خارج نطاق الحساب');
  if (Math.abs(res - Math.round(res)) < 1e-10) res = Math.round(res);
  else res = Math.round(res * 1e12) / 1e12;
  return res;
}

// ---------- number-base converter with steps ----------
const DIGITS = '0123456789ABCDEF';
export const baseName = (b) =>
  ({ 2: 'الثنائي', 8: 'الثماني', 10: 'العشري', 16: 'الست عشري' })[b] || `أساس ${b}`;
const trimNum = (x) => (Math.abs(x - Math.round(x)) < 1e-12
  ? String(Math.round(x)) : String(Math.round(x * 1e10) / 1e10));

export function convertBase(valueStr, fromBase, toBase) {
  let s = String(valueStr || '').trim().toUpperCase().replace(/_/g, '');
  if (!s) throw new Error('اكتب العدد الأول');
  let neg = false;
  if (s[0] === '-') { neg = true; s = s.slice(1); }
  if (s[0] === '+') s = s.slice(1);
  if (!s) throw new Error('اكتب العدد الأول');
  const parts = s.split('.');
  if (parts.length > 2) throw new Error('نقطة عشرية واحدة بس');
  const intPart = parts[0] || '0';
  const fracPart = parts[1] || '';
  const digitVal = (ch) => {
    const v = DIGITS.indexOf(ch);
    if (v === -1 || v >= fromBase) {
      throw new Error(`الرقم «${ch}» غير صالح في النظام ${baseName(fromBase)} (الأرقام المتاحة: ${DIGITS.slice(0, fromBase)})`);
    }
    return v;
  };
  const steps = [];
  let intVal = 0;
  const terms = [];
  for (let i = 0; i < intPart.length; i++) {
    const d = digitVal(intPart[i]);
    const power = intPart.length - 1 - i;
    intVal = intVal * fromBase + d;
    if (d) terms.push(`${d}×${fromBase}^${power}`);
  }
  if (!Number.isFinite(intVal) || intVal > Number.MAX_SAFE_INTEGER) {
    throw new Error('العدد كبير جداً على التحويل الدقيق');
  }
  let fracVal = 0;
  const fracTerms = [];
  for (let j = 0; j < fracPart.length; j++) {
    const fd = digitVal(fracPart[j]);
    fracVal += fd / Math.pow(fromBase, j + 1);
    if (fd) fracTerms.push(`${fd}×${fromBase}^-${j + 1}`);
  }
  const dec = intVal + fracVal;
  steps.push(fromBase !== 10
    ? `القيمة العشرية: ${terms.concat(fracTerms).join(' + ') || '0'} = ${trimNum(dec)}`
    : `العدد عشري أصلاً: ${trimNum(dec)}`);
  let n = intVal;
  const rev = [];
  if (n === 0) rev.push('0');
  const divSteps = [];
  while (n > 0) {
    const q = Math.floor(n / toBase), r = n % toBase;
    if (toBase !== 10 || fromBase !== 10) divSteps.push(`${n} ÷ ${toBase} = ${q} والباقي ${DIGITS[r]}`);
    rev.push(DIGITS[r]);
    n = q;
  }
  const intOut = rev.reverse().join('');
  if (divSteps.length && toBase !== 10) {
    steps.push(`الجزء الصحيح بالقسمة المتكررة على ${toBase}:`);
    for (const x of divSteps) steps.push(`  ${x}`);
    steps.push(`  البواقي من تحت لفوق: ${intOut}`);
  }
  let fracOut = '';
  let fv = fracVal;
  const mulSteps = [];
  let guard = 0;
  while (fv > 1e-12 && guard < 12) {
    const prod = fv * toBase;
    const digit = Math.floor(prod + 1e-12);
    mulSteps.push(`${trimNum(fv)} × ${toBase} = ${trimNum(prod)} ← الرقم ${DIGITS[digit]}`);
    fracOut += DIGITS[digit];
    fv = prod - digit;
    guard++;
  }
  fracOut = fracOut.replace(/0+$/, '');
  if (mulSteps.length && toBase !== 10) {
    steps.push(`الجزء الكسري بالضرب المتكرر في ${toBase}:`);
    for (const x of mulSteps) steps.push(`  ${x}`);
    if (fv > 1e-12) steps.push('  (وقفنا عند 12 رقماً كسرياً — الكسر لا ينتهي في هذا النظام)');
  }
  let result = (neg && dec !== 0 ? '-' : '') + intOut + (fracOut ? `.${fracOut}` : '');
  if (toBase === 10) result = (neg && dec !== 0 ? '-' : '') + trimNum(dec);
  return { result, decimal: neg ? -dec : dec, steps };
}

// ---------- logic gates + boolean expressions + Karnaugh ----------
// Variables A B C (D also accepted for the truth table). Operators:
// NOT ! ~ ' , AND . & ∧ or juxtaposition, OR + | ∨, XOR ^ ⊕.
// Precedence NOT > AND > XOR > OR.
export const GATES = {
  AND: { label: 'AND — و', inputs: 2, fn: (a, b) => a && b },
  OR: { label: 'OR — أو', inputs: 2, fn: (a, b) => a || b },
  NOT: { label: 'NOT — نفي', inputs: 1, fn: (a) => !a },
  XOR: { label: 'XOR — أو الحصرية', inputs: 2, fn: (a, b) => a !== b },
  NAND: { label: 'NAND — نفي AND', inputs: 2, fn: (a, b) => !(a && b) },
  NOR: { label: 'NOR — نفي OR', inputs: 2, fn: (a, b) => !(a || b) },
};
export function gateEval(gate, a, b) {
  const g = GATES[gate];
  if (!g) throw new Error(`بوابة غير معروفة: ${gate}`);
  return g.fn(!!a, !!b) ? 1 : 0;
}

function boolTokenize(expr) {
  const s = String(expr || '').toUpperCase()
    .replace(/∧/g, '.').replace(/∨/g, '+').replace(/¬/g, '!')
    .replace(/⊕/g, '^').replace(/·/g, '.');
  const toks = [];
  for (const ch of s) {
    if (/\s/.test(ch)) continue;
    if (/[A-D]/.test(ch)) { toks.push({ t: 'var', v: ch }); continue; }
    if (ch === '0' || ch === '1') { toks.push({ t: 'const', v: ch === '1' }); continue; }
    if ("!~'().&+|^".includes(ch)) { toks.push({ t: 'op', v: ch === '~' ? '!' : ch }); continue; }
    throw new Error(`رمز غير مدعوم: ${ch} — المتغيرات A B C والعوامل ! & | ^ والأقواس`);
  }
  if (!toks.length) throw new Error('اكتب تعبيراً بوليانياً — مثال: A&B | !C');
  return toks;
}

export function boolParse(expr) {
  const toks = boolTokenize(expr);
  let pos = 0;
  const peek = () => toks[pos];
  function parseOr() {
    let left = parseXor();
    while (peek() && (peek().v === '+' || peek().v === '|')) {
      pos++; left = { op: 'OR', a: left, b: parseXor() };
    }
    return left;
  }
  function parseXor() {
    let left = parseAnd();
    while (peek() && peek().v === '^') { pos++; left = { op: 'XOR', a: left, b: parseAnd() }; }
    return left;
  }
  function parseAnd() {
    let left = parseUnary();
    for (;;) {
      const tk = peek();
      if (tk && (tk.v === '.' || tk.v === '&')) { pos++; left = { op: 'AND', a: left, b: parseUnary() }; }
      else if (tk && (tk.t === 'var' || tk.t === 'const' || tk.v === '(' || tk.v === '!')) {
        left = { op: 'AND', a: left, b: parseUnary() }; // juxtaposition
      } else break;
    }
    return left;
  }
  function parseUnary() {
    const tk = peek();
    if (!tk) throw new Error('تعبير ناقص — عامل من غير طرف');
    if (tk.v === '!') { pos++; return { op: 'NOT', a: parseUnary() }; }
    let node = parseAtom();
    while (peek() && peek().v === "'") { pos++; node = { op: 'NOT', a: node }; }
    return node;
  }
  function parseAtom() {
    const tk = peek();
    if (!tk) throw new Error('تعبير ناقص');
    if (tk.t === 'var') { pos++; return { op: 'VAR', v: tk.v }; }
    if (tk.t === 'const') { pos++; return { op: 'CONST', v: tk.v }; }
    if (tk.v === '(') {
      pos++;
      const inner = parseOr();
      if (!peek() || peek().v !== ')') throw new Error('قوس مفتوح من غير إغلاق');
      pos++;
      return inner;
    }
    throw new Error(`رمز في مكان غلط: ${tk.v}`);
  }
  const ast = parseOr();
  if (pos !== toks.length) throw new Error(`جزء زائد في التعبير عند: ${toks[pos].v}`);
  return ast;
}

export function boolVars(ast) {
  const set = new Set();
  (function walk(n) {
    if (n.op === 'VAR') set.add(n.v);
    if (n.a) walk(n.a);
    if (n.b) walk(n.b);
  })(ast);
  return [...set].sort();
}

export function boolEvalAst(ast, env) {
  switch (ast.op) {
    case 'VAR': return !!env[ast.v];
    case 'CONST': return ast.v;
    case 'NOT': return !boolEvalAst(ast.a, env);
    case 'AND': return boolEvalAst(ast.a, env) && boolEvalAst(ast.b, env);
    case 'OR': return boolEvalAst(ast.a, env) || boolEvalAst(ast.b, env);
    case 'XOR': return boolEvalAst(ast.a, env) !== boolEvalAst(ast.b, env);
    default: throw new Error('عقدة غير معروفة');
  }
}

// forcedVars pads the table (e.g. a 1-var expression drawn on a 2-var map).
export function truthTable(expr, forcedVars = null) {
  const ast = boolParse(expr);
  const vars = forcedVars ? [...forcedVars] : boolVars(ast);
  if (vars.length > 4) throw new Error('جدول الحقيقة لحد 4 متغيرات');
  const rows = [];
  const total = Math.pow(2, vars.length);
  for (let i = 0; i < total; i++) {
    const env = {}, bits = [];
    vars.forEach((v, idx) => {
      const bit = (i >> (vars.length - 1 - idx)) & 1;
      env[v] = !!bit; bits.push(bit);
    });
    rows.push({ bits, out: boolEvalAst(ast, env) ? 1 : 0, minterm: i });
  }
  return {
    vars, rows,
    minterms: rows.filter((r) => r.out).map((r) => r.minterm),
  };
}

// Canonical sum-of-products straight from the minterms (always available).
export function canonicalSop(vars, minterms) {
  if (!minterms.length) return '0';
  if (minterms.length === Math.pow(2, vars.length)) return '1';
  return minterms.map((m) => vars.map((v, idx) => {
    const bit = (m >> (vars.length - 1 - idx)) & 1;
    return bit ? v : `${v}'`;
  }).join('')).join(' + ');
}

// Quine–McCluskey prime implicants + essential-first cover (2–3 vars).
// This is a complete minimisation for these sizes, not a heuristic sample.
export function karnaughSimplify(vars, minterms, dontCares = []) {
  const n = vars.length;
  if (n < 2 || n > 3) throw new Error('خريطة كارنو هنا لمتغيرين أو ثلاثة');
  const all = [...minterms, ...dontCares];
  if (!minterms.length) return { expr: '0', groups: [] };
  if (minterms.length + dontCares.length >= Math.pow(2, n)) return { expr: '1', groups: [] };
  const bitsOf = (m) => {
    const b = [];
    for (let i = n - 1; i >= 0; i--) b.push((m >> i) & 1);
    return b;
  };
  let terms = all.map((m) => ({ bits: bitsOf(m), covers: [m], used: false }));
  const primes = [];
  for (let round = 0; round < n; round++) {
    const next = [], seen = new Set();
    for (let i = 0; i < terms.length; i++) {
      for (let j = i + 1; j < terms.length; j++) {
        const a = terms[i], b = terms[j];
        let diff = -1, ok = true;
        for (let k = 0; k < n; k++) {
          if (a.bits[k] !== b.bits[k]) {
            if (diff !== -1 || a.bits[k] === -1 || b.bits[k] === -1) { ok = false; break; }
            diff = k;
          }
        }
        if (ok && diff !== -1) {
          a.used = b.used = true;
          const nb = a.bits.slice(); nb[diff] = -1;
          const key = nb.join(',');
          if (!seen.has(key)) {
            seen.add(key);
            next.push({ bits: nb, covers: [...a.covers, ...b.covers], used: false });
          }
        }
      }
    }
    for (const t of terms) if (!t.used) primes.push(t);
    terms = next;
    if (!terms.length) break;
  }
  for (const t of terms) primes.push(t);
  const uncovered = new Set(minterms);
  const chosen = [];
  let progress = true;
  while (progress) {
    progress = false;
    for (const m of [...uncovered]) {
      if (!uncovered.has(m)) continue; // covered earlier in this pass
      const covering = primes.filter((p) => !chosen.includes(p) && p.covers.includes(m));
      if (covering.length === 1) {
        chosen.push(covering[0]);
        for (const c of covering[0].covers) uncovered.delete(c);
        progress = true;
      }
    }
  }
  while (uncovered.size) {
    let best = null, bestN = 0;
    for (const p of primes) {
      if (chosen.includes(p)) continue;
      const c = p.covers.filter((m) => uncovered.has(m)).length;
      if (c > bestN) { bestN = c; best = p; }
    }
    if (!best) break;
    chosen.push(best);
    for (const c of best.covers) uncovered.delete(c);
  }
  const termExpr = (bits) => {
    const parts = [];
    bits.forEach((bit, idx) => {
      if (bit === 1) parts.push(vars[idx]);
      else if (bit === 0) parts.push(`${vars[idx]}'`);
    });
    return parts.length ? parts.join('') : '1';
  };
  return {
    expr: chosen.map((p) => termExpr(p.bits)).join(' + '),
    groups: chosen.map((p) => ({
      term: termExpr(p.bits),
      cells: p.covers.filter((m) => minterms.includes(m)),
    })),
  };
}

export function karnaughGrid(vars, minterms, dontCares = []) {
  const cell = (m) => (minterms.includes(m) ? 1 : dontCares.includes(m) ? 'X' : 0);
  if (vars.length === 2) {
    return {
      rowVar: vars[0], colVars: vars[1],
      colLabels: ['0', '1'], rowLabels: ['0', '1'],
      cells: [[cell(0), cell(1)], [cell(2), cell(3)]],
      minterms: [[0, 1], [2, 3]],
    };
  }
  const colOrder = [0, 1, 3, 2]; // BC in Gray order
  return {
    rowVar: vars[0], colVars: vars[1] + vars[2],
    colLabels: ['00', '01', '11', '10'], rowLabels: ['0', '1'],
    cells: [0, 1].map((a) => colOrder.map((bc) => cell(a * 4 + bc))),
    minterms: [0, 1].map((a) => colOrder.map((bc) => a * 4 + bc)),
  };
}

// ---------- GPA (fcai2-gpa-v1) ----------
// Shape as saved by the current site:
// { rows: [{name, credits, grade}], prevGpa, prevHours, target, targetHours }
// with '' for untouched numeric fields. Legacy Hub key fcaihub:gpa:v2 is read
// as a migration fallback (same origin), never erased.
export const GPA_KEY = 'fcai2-gpa-v1';
export const GPA_KEY_OLD = 'fcaihub:gpa:v2';
export const GRADES = [
  { key: 'A', points: 4.0, label: 'A — ممتاز' },
  { key: 'A-', points: 3.7, label: 'A- — ممتاز' },
  { key: 'B+', points: 3.3, label: 'B+ — جيد جدًا' },
  { key: 'B', points: 3.0, label: 'B — جيد جدًا' },
  { key: 'B-', points: 2.7, label: 'B- — جيد جدًا' },
  { key: 'C+', points: 2.3, label: 'C+ — جيد' },
  { key: 'C', points: 2.0, label: 'C — جيد' },
  { key: 'C-', points: 1.7, label: 'C- — جيد' },
  { key: 'D+', points: 1.3, label: 'D+ — مقبول' },
  { key: 'D', points: 1.0, label: 'D — مقبول' },
  { key: 'F', points: 0.0, label: 'F — راسب' },
];
// Current-semester subjects + credit hours from the Hub config (total 18).
// Math 0 and Societal Issues are 0 hours there, so they stay out of the math.
export const GPA_DEFAULT_ROWS = [
  { name: 'ماث 1', credits: 3, grade: '' },
  { name: 'فيزياء 1', credits: 3, grade: '' },
  { name: 'إلكترونيات', credits: 3, grade: '' },
  { name: 'أساسيات تكنولوجيا المعلومات', credits: 3, grade: '' },
  { name: 'التواصل الشخصي', credits: 2, grade: '' },
  { name: 'لغة إنجليزية 1', credits: 2, grade: '' },
  { name: 'التفكير العلمي', credits: 1, grade: '' },
  { name: 'ثقافة إسلامية وعامة', credits: 1, grade: '' },
  { name: 'ماث زيرو', credits: 0, grade: '' },
  { name: 'قضايا مجتمعية', credits: 0, grade: '' },
];
export const pointsFor = (gradeKey) =>
  GRADES.find((g) => g.key === gradeKey)?.points ?? null;

export function blankGpa() {
  return {
    rows: GPA_DEFAULT_ROWS.map((r) => ({ ...r })),
    prevGpa: '', prevHours: '', target: '', targetHours: '',
  };
}
const gpaNum = (v) => {
  if (v === '' || v === null || v === undefined) return '';
  const n = Number(v);
  return Number.isFinite(n) ? n : '';
};
export function sanitizeGpa(raw) {
  if (!raw || !Array.isArray(raw.rows) || !raw.rows.length) return blankGpa();
  return {
    rows: raw.rows.map((r) => ({
      name: String(r?.name || ''),
      credits: Number(r?.credits || 0) || 0,
      grade: String(r?.grade || ''),
    })),
    prevGpa: gpaNum(raw.prevGpa), prevHours: gpaNum(raw.prevHours),
    target: gpaNum(raw.target), targetHours: gpaNum(raw.targetHours),
  };
}
// Zero-credit rows never count; ungraded rows stay out of the denominator.
export function computeGpa(rows) {
  let credits = 0, points = 0, graded = 0;
  for (const r of rows || []) {
    const c = Number(r.credits) || 0;
    const p = pointsFor(r.grade);
    if (c <= 0) continue;
    credits += c;
    if (p !== null) { points += p * c; graded += c; }
  }
  return { credits, gradedCredits: graded, points, gpa: graded > 0 ? points / graded : null };
}
export function cumulativeGpa(semester, prevGpa, prevHours) {
  const pg = Number(prevGpa), ph = Number(prevHours);
  if (!Number.isFinite(pg) || !Number.isFinite(ph) || ph <= 0 || semester.gpa === null) return null;
  const hours = ph + semester.gradedCredits;
  if (hours <= 0) return null;
  return { gpa: (pg * ph + semester.points) / hours, hours };
}
export function requiredGpa(semester, prevGpa, prevHours, target, remainingHours) {
  const t = Number(target), rem = Number(remainingHours);
  const pg = Number(prevGpa) || 0, ph = Number(prevHours) || 0;
  if (!Number.isFinite(t) || !Number.isFinite(rem) || rem <= 0) return null;
  const doneHours = ph + semester.gradedCredits;
  const donePoints = pg * ph + semester.points;
  const need = (t * (doneHours + rem) - donePoints) / rem;
  if (need <= 0) return { gpa: 0, reachable: true, achieved: true };
  return { gpa: need, reachable: need <= 4.0001 };
}

// ---------- Pomodoro / focus (fcai2-focus-v1) ----------
// Shape as saved by the current site:
// { v: 1, sessions: [{t, minutes, kind: 'focus'|'break'}],
//   settings: {focus, brk, longBrk, rounds} }  (defaults 25/5/15/4)
export const FOCUS_KEY = 'fcai2-focus-v1';
export function sanitizeFocus(raw) {
  const out = { v: 1, sessions: [], settings: { focus: 25, brk: 5, longBrk: 15, rounds: 4 } };
  if (!raw || typeof raw !== 'object') return out;
  const s = raw.settings || {};
  for (const k of ['focus', 'brk', 'longBrk', 'rounds']) {
    if (Number.isFinite(s[k]) && s[k] >= 1 && s[k] <= 180) out.settings[k] = Math.round(s[k]);
  }
  if (Array.isArray(raw.sessions)) {
    out.sessions = raw.sessions
      .filter((x) => x && Number.isFinite(x.t) && Number.isFinite(x.minutes) &&
        x.minutes > 0 && x.minutes <= 600)
      .slice(-400)
      .map((x) => ({ t: x.t, minutes: Math.round(x.minutes), kind: x.kind === 'break' ? 'break' : 'focus' }));
  }
  return out;
}
export function focusTodayStats(st, now = Date.now()) {
  const d = new Date(now);
  const start = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  let focusMinutes = 0, sessions = 0;
  for (const x of st.sessions) {
    if (x.t >= start && x.kind === 'focus') { focusMinutes += x.minutes; sessions++; }
  }
  return { focusMinutes, sessions };
}
