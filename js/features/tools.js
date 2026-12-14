// Tools center: GPA, flowchart link, scientific calculator, base converter,
// logic gates + truth table + Karnaugh, Pomodoro focus, glossary, saved.
// Pure math lives in core/tools-logic.js; student data keeps the current
// site's fcai* localStorage keys and shapes (fcai2-gpa-v1, fcai2-focus-v1,
// fcai2-saved-v1 via store).
import { store } from '../core/store.js';
import { loadJson, loadingHtml, errorHtml } from '../core/data.js';
import { escapeHtml } from '../core/search.js';
import {
  calcEval, convertBase, baseName, GATES, gateEval, truthTable,
  karnaughSimplify, karnaughGrid, canonicalSop,
  GRADES, GPA_KEY, GPA_KEY_OLD, blankGpa, sanitizeGpa, computeGpa,
  cumulativeGpa, requiredGpa, pointsFor,
  FOCUS_KEY, sanitizeFocus, focusTodayStats,
  normalizeArabic,
} from '../core/tools-logic.js';

const TOOLS = [
  { id: 'gpa', icon: '🎓', name: 'حاسبة GPA', desc: 'معدل الفصل والتراكمي والمستهدف — بساعات موادك وتقديراتك' },
  { id: 'focus', icon: '🍅', name: 'بومودورو وتركيز', desc: 'مؤقّت 25/5 قابل للضبط وجلساتك المحفوظة على جهازك' },
  { id: 'calc', icon: '🧮', name: 'حاسبة علمية', desc: 'sin/cos/log وجذور وقوى — محلل آمن من غير eval' },
  { id: 'bases', icon: '🔢', name: 'محول الأنظمة العددية', desc: 'ثنائي/ثماني/عشري/ست عشري مع خطوات التحويل' },
  { id: 'logic', icon: '🔌', name: 'بوابات منطقية وكارنو', desc: 'بوابات تفاعلية وجدول حقيقة وخريطة كارنو بتبسيط' },
  { id: 'flowchart', icon: '🧩', name: 'استوديو الفلوتشارت', desc: 'ارسم وابنِ فلوتشارت بأشكال Flowgorithm واختبرها' },
];

const loadLocal = (key) => {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
};
const saveLocal = (key, value) => {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* session-only */ }
};
const fmt = (n, d = 2) => (n === null || !Number.isFinite(n) ? '—' : Number(n).toFixed(d));

export async function renderTools(view, data, params) {
  const tool = params?.get('tool') || '';
  const legacy = { saved: { id: 'saved', icon: '🔖', name: 'محفوظاتي' },
    glossary: { id: 'glossary', icon: '🔤', name: 'قاموس المصطلحات' } }[tool];
  const active = TOOLS.find((t) => t.id === tool) || legacy;
  if (!active) {
    view.innerHTML = `
    <div class="section-head"><h2>🧰 مركز الأدوات</h2></div>
    <p class="meta">كل أدواتك في مكان واحد — بياناتك بتتخزن على جهازك بنفس مفاتيح النسخة الحالية، فمش هتضيع حاجة.</p>
    <div class="grid">${TOOLS.map((t) => `
      <a class="card" href="#/tools?tool=${t.id}"><h3>${t.icon} ${t.name}</h3>
      <div class="meta">${t.desc}</div></a>`).join('')}
      <a class="card" href="#/cpp"><h3>💻 بيئة C++</h3>
      <div class="meta">اكتب وشغّل C++ في المتصفح مع تمارين</div></a>
      <a class="card" href="#/teacher"><h3>🧑‍🏫 اسأل المعلم</h3>
      <div class="meta">اسأل في منهجك وإجابة من دروسك</div></a>
      <a class="card" href="#/aichat"><h3>🤖 مساعد المذاكرة AI</h3>
      <div class="meta">شات ذكاء اصطناعي يشرح ويلخّص ويختبرك — ممكن يغلط</div></a>
    </div>
    <div class="section-head"><h2>من النسخة الحالية</h2></div>
    <p class="meta">صفحات لسه شغالة في النسخة الحالية وهتتنقل هنا — الروابط بتفتحها كما هي:</p>
    <div class="grid">
      <a class="card" href="/fcai-study/skills.html"><h3>🧠 المهارات</h3><div class="meta">مهارات التعلم والتفكير</div></a>
      <a class="card" href="/fcai-study/dev.html"><h3>🚀 مسار التطوير</h3><div class="meta">C++ وICPC وخطة ما بعد الفاينل</div></a>
      <a class="card" href="/fcai-study/patterns.html"><h3>🧩 أنماط وأفكار الحل</h3><div class="meta">أنماط أسئلة الامتحانات وأفكار حلها</div></a>
      <a class="card" href="/fcai-study/all-lessons.html"><h3>🗂️ فهرس كل الدروس</h3><div class="meta">137 درساً في قائمة واحدة</div></a>
    </div>`;
    return;
  }
  view.innerHTML = `
  <p><a href="#/tools">← كل الأدوات</a></p>
  <div class="chips tools-chips" role="group" aria-label="أدوات أخرى">
    ${TOOLS.map((t) => `<a class="chip-btn${t.id === active.id ? ' on' : ''}"
      href="#/tools?tool=${t.id}" ${t.id === active.id ? 'aria-current="page"' : ''}>${t.icon} ${t.name}</a>`).join('')}
  </div>
  <div class="section-head"><h2>${active.icon} ${active.name}</h2></div>
  <div id="tool-body"></div>`;
  const body = view.querySelector('#tool-body');
  const renderers = {
    gpa: renderGpa, calc: renderCalc, bases: renderBases, logic: renderLogic,
    focus: renderFocus, glossary: renderGlossary, saved: renderSaved,
    flowchart: renderFlowchart,
  };
  await renderers[active.id](body, data);
}

// ---------- flowchart (declared technical exception) ----------
function renderFlowchart(body) {
  body.innerHTML = `<div class="card">
    <p>استوديو الفلوتشارت شغال كامل في صفحة النسخة الحالية
      (<span dir="ltr">flowchart.html</span>) — إعادة بنائه داخل v3 لسه ما خلصتش،
      فالرابط ده بيفتح الصفحة الحالية زي ما هي بدل ما نعمل نسخة ناقصة.</p>
    <p><a class="btn primary" href="/fcai-study/flowchart.html">🧩 افتح استوديو الفلوتشارت</a></p>
  </div>`;
}

// ---------- GPA ----------
function renderGpa(body) {
  let state = sanitizeGpa(loadLocal(GPA_KEY) ?? loadLocal(GPA_KEY_OLD));
  const persist = () => saveLocal(GPA_KEY, state);

  body.innerHTML = `
  <p class="meta">مواد الفصل وساعاتها المعتمدة (المجموع 18 ساعة؛ ماث زيرو وقضايا مجتمعية
    صفر ساعة فمش بيدخلوا الحساب). الساعات والتقديرات قابلة للتعديل وبتتحفظ على جهازك.</p>
  <div id="gpa-rows"></div>
  <div class="row wrap tools-gap">
    <button type="button" class="btn small" id="gpa-add">➕ ضيف مادة</button>
    <button type="button" class="btn small" id="gpa-reset">↺ رجّع مواد الفصل الافتراضية</button>
  </div>
  <div class="card tools-gap" id="gpa-result" aria-live="polite"></div>
  <div class="grid tools-gap">
    <div class="card"><h3>المعدل التراكمي</h3>
      <label>معدلك التراكمي قبل الفصل ده
        <input type="number" id="gpa-prev" min="0" max="4" step="0.01" inputmode="decimal"></label>
      <label>ساعاتك المعتمدة قبل الفصل ده
        <input type="number" id="gpa-prev-hours" min="0" step="1" inputmode="numeric"></label>
      <p id="gpa-cum" aria-live="polite"></p>
    </div>
    <div class="card"><h3>المعدل المستهدف</h3>
      <label>المعدل اللي عايز توصله
        <input type="number" id="gpa-target" min="0" max="4" step="0.01" inputmode="decimal"></label>
      <label>الساعات المتبقية لتحقيقه
        <input type="number" id="gpa-target-hours" min="0" step="1" inputmode="numeric"></label>
      <p id="gpa-req" aria-live="polite"></p>
    </div>
  </div>`;

  const rowsEl = body.querySelector('#gpa-rows');
  const resultEl = body.querySelector('#gpa-result');

  function paintRows() {
    rowsEl.innerHTML = state.rows.map((r, i) => {
      const p = pointsFor(r.grade);
      const pts = Number(r.credits) > 0 && p !== null ? `${fmt(p * Number(r.credits), 1)} نقطة` : '—';
      return `<div class="gpa-row card" data-i="${i}">
        <input type="text" class="gpa-name" value="${escapeHtml(r.name)}"
          placeholder="اسم المادة" aria-label="اسم المادة">
        <input type="number" class="gpa-credits" min="0" step="0.5" value="${r.credits}"
          aria-label="الساعات المعتمدة">
        <select class="gpa-grade" aria-label="التقدير">
          <option value="">— التقدير —</option>
          ${GRADES.map((g) => `<option value="${g.key}"${g.key === r.grade ? ' selected' : ''}>${g.label} (${g.points.toFixed(1)})</option>`).join('')}
        </select>
        <span class="meta gpa-points">${pts}</span>
        <button type="button" class="btn small gpa-del" aria-label="حذف المادة">حذف</button>
      </div>`;
    }).join('');
    rowsEl.querySelectorAll('.gpa-row').forEach((row) => {
      const i = Number(row.dataset.i);
      row.querySelector('.gpa-name').addEventListener('input', (e) => {
        state.rows[i].name = e.target.value; persist();
      });
      row.querySelector('.gpa-credits').addEventListener('input', (e) => {
        state.rows[i].credits = e.target.value === '' ? 0 : Number(e.target.value);
        persist(); paintResults();
        const p = pointsFor(state.rows[i].grade);
        row.querySelector('.gpa-points').textContent =
          Number(state.rows[i].credits) > 0 && p !== null
            ? `${fmt(p * Number(state.rows[i].credits), 1)} نقطة` : '—';
      });
      row.querySelector('.gpa-grade').addEventListener('change', (e) => {
        state.rows[i].grade = e.target.value; persist(); paintRows(); paintResults();
      });
      row.querySelector('.gpa-del').addEventListener('click', () => {
        state.rows.splice(i, 1); persist(); paintRows(); paintResults();
      });
    });
  }

  function paintResults() {
    const sem = computeGpa(state.rows);
    resultEl.innerHTML = sem.gpa === null
      ? 'اختار تقدير مادة واحدة على الأقل بساعات أكبر من صفر عشان يظهر GPA الفصل.'
      : `<div class="stat-row">
           <div class="stat"><b>${fmt(sem.gpa)}</b><span>GPA الفصل</span></div>
           <div class="stat"><b>${fmt(sem.points, 1)}</b><span>النقاط</span></div>
           <div class="stat"><b>${sem.gradedCredits}</b><span>ساعة مُقدَّرة</span></div>
           <div class="stat"><b>${sem.credits}</b><span>إجمالي ساعات المواد المدخلة</span></div>
         </div>`;
    const cum = cumulativeGpa(sem, state.prevGpa, state.prevHours);
    body.querySelector('#gpa-cum').textContent = cum
      ? `المعدل التراكمي بعد الفصل ده: ${fmt(cum.gpa)} على ${cum.hours} ساعة.`
      : 'دخّل معدلك التراكمي وساعاتك قبل الفصل ده (لو مش أول فصل) عشان نحسب التراكمي الجديد.';
    const req = requiredGpa(sem, state.prevGpa, state.prevHours, state.target, state.targetHours);
    body.querySelector('#gpa-req').textContent = !req
      ? 'دخّل المعدل المستهدف والساعات المتبقية عشان نعرف محتاج تجيب كام فيهم.'
      : req.achieved ? 'انت أصلاً فوق المستهدف — حافظ على مستواك.'
      : req.reachable ? `محتاج GPA حوالي ${fmt(req.gpa)} في الساعات المتبقية عشان توصل للمستهدف.`
      : `المستهدف ده محتاج ${fmt(req.gpa)} وهو فوق 4.0 — مش قابل للتحقيق في الساعات المتبقية دي، زوّد الساعات أو قلّل المستهدف.`;
  }

  const bindNum = (id, field) => {
    const el = body.querySelector(id);
    el.value = state[field] === '' ? '' : state[field];
    el.addEventListener('input', () => {
      state[field] = el.value === '' ? '' : Number(el.value);
      persist(); paintResults();
    });
  };
  bindNum('#gpa-prev', 'prevGpa');
  bindNum('#gpa-prev-hours', 'prevHours');
  bindNum('#gpa-target', 'target');
  bindNum('#gpa-target-hours', 'targetHours');

  body.querySelector('#gpa-add').addEventListener('click', () => {
    state.rows.push({ name: '', credits: 3, grade: '' });
    persist(); paintRows(); paintResults();
  });
  body.querySelector('#gpa-reset').addEventListener('click', () => {
    state = blankGpa(); persist();
    for (const id of ['#gpa-prev', '#gpa-prev-hours', '#gpa-target', '#gpa-target-hours']) {
      body.querySelector(id).value = '';
    }
    paintRows(); paintResults();
  });

  paintRows();
  paintResults();
}

// ---------- scientific calculator ----------
function renderCalc(body) {
  let deg = true;
  const history = [];
  body.innerHTML = `
  <p class="meta">اكتب التعبير أو استخدم الأزرار. الدوال: sin cos tan asin acos atan ln log sqrt abs exp،
    والثوابت pi و e، والقوى ^ والمضروب ! والنسبة %. الضرب الضمني شغال: <span dir="ltr">2pi</span> و<span dir="ltr">2(3+1)</span>.</p>
  <div class="row wrap">
    <button type="button" class="chip-btn on" id="calc-deg" aria-pressed="true">درجات DEG</button>
    <button type="button" class="chip-btn" id="calc-rad" aria-pressed="false">راديان RAD</button>
  </div>
  <label>التعبير
    <input type="text" id="calc-expr" dir="ltr" autocomplete="off" spellcheck="false"
      placeholder="sin(30) + sqrt(16) * 2^3">
  </label>
  <div class="calc-keys" id="calc-keys"></div>
  <div class="row wrap tools-gap">
    <button type="button" class="btn primary" id="calc-go">= احسب</button>
    <button type="button" class="btn" id="calc-clear">مسح</button>
  </div>
  <div class="card tools-gap" id="calc-out" aria-live="polite">النتيجة هتظهر هنا.</div>
  <div id="calc-history"></div>`;

  const exprEl = body.querySelector('#calc-expr');
  const outEl = body.querySelector('#calc-out');
  const keys = ['sin(', 'cos(', 'tan(', 'ln(', 'log(', 'sqrt(', 'pi', 'e', '^', '(', ')', '!', '%', '+', '-', '*', '/', '7', '8', '9', '4', '5', '6', '1', '2', '3', '0', '.', '⌫'];
  body.querySelector('#calc-keys').innerHTML = keys.map((k) =>
    `<button type="button" class="btn small calc-key" data-k="${k}">${k}</button>`).join('');
  body.querySelector('#calc-keys').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-k]');
    if (!btn) return;
    if (btn.dataset.k === '⌫') exprEl.value = exprEl.value.slice(0, -1);
    else exprEl.value += btn.dataset.k;
    exprEl.focus();
  });

  const degBtn = body.querySelector('#calc-deg');
  const radBtn = body.querySelector('#calc-rad');
  const setMode = (d) => {
    deg = d;
    degBtn.classList.toggle('on', d); degBtn.setAttribute('aria-pressed', String(d));
    radBtn.classList.toggle('on', !d); radBtn.setAttribute('aria-pressed', String(!d));
    if (exprEl.value.trim()) run();
  };
  degBtn.addEventListener('click', () => setMode(true));
  radBtn.addEventListener('click', () => setMode(false));

  function run() {
    const expr = exprEl.value.trim();
    try {
      const value = calcEval(expr, deg);
      outEl.innerHTML = `<span dir="ltr">${escapeHtml(expr)}</span> =
        <strong dir="ltr">${value}</strong> <span class="meta">(${deg ? 'درجات' : 'راديان'})</span>`;
      history.unshift({ expr, value, deg });
      body.querySelector('#calc-history').innerHTML =
        `<div class="section-head"><h2>آخر حسابات الجلسة</h2></div>` +
        history.slice(0, 8).map((h) =>
          `<div class="analysis-row"><span dir="ltr">${escapeHtml(h.expr)}</span>
           <strong dir="ltr">= ${h.value}</strong></div>`).join('');
    } catch (err) {
      outEl.innerHTML = `<span class="warn-text">⚠️ ${escapeHtml(err.message)}</span>`;
    }
  }
  body.querySelector('#calc-go').addEventListener('click', run);
  exprEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') run(); });
  body.querySelector('#calc-clear').addEventListener('click', () => {
    exprEl.value = ''; outEl.textContent = 'النتيجة هتظهر هنا.'; exprEl.focus();
  });
}

// ---------- base converter ----------
function renderBases(body) {
  const options = (sel) => [2, 8, 10, 16].map((b) =>
    `<option value="${b}"${b === sel ? ' selected' : ''}>${baseName(b)} (${b})</option>`).join('');
  body.innerHTML = `
  <p class="meta">حوّل بين الثنائي والثماني والعشري والست عشري — الأعداد الكسرية مدعومة،
    والخطوات بتتشرح تحت النتيجة.</p>
  <div class="grid">
    <label>العدد<input type="text" id="base-value" dir="ltr" autocomplete="off" spellcheck="false"
      placeholder="مثال: 1011.01 أو FF"></label>
    <label>من نظام<select id="base-from">${options(2)}</select></label>
    <label>إلى نظام<select id="base-to">${options(10)}</select></label>
  </div>
  <div class="row wrap tools-gap">
    <button type="button" class="btn small" id="base-swap">⇄ اعكس الاتجاه</button>
  </div>
  <div id="base-out" aria-live="polite"></div>`;

  const valueEl = body.querySelector('#base-value');
  const fromEl = body.querySelector('#base-from');
  const toEl = body.querySelector('#base-to');
  const outEl = body.querySelector('#base-out');

  function run() {
    if (!valueEl.value.trim()) {
      outEl.innerHTML = '<div class="empty">اكتب عدداً وهيتحول لكل الأنظمة على طول.</div>';
      return;
    }
    const from = Number(fromEl.value), to = Number(toEl.value);
    try {
      const main = convertBase(valueEl.value, from, to);
      const all = [2, 8, 10, 16].map((b) => ({ b, r: convertBase(valueEl.value, from, b).result }));
      outEl.innerHTML = `
      <div class="stat-row tools-gap">${all.map(({ b, r }) => `
        <div class="stat"><b dir="ltr">${escapeHtml(r)}</b><span>${baseName(b)} (${b})</span></div>`).join('')}
      </div>
      <div class="card tools-gap"><h3>خطوات التحويل من ${baseName(from)} إلى ${baseName(to)}</h3>
        <ol class="tools-steps">${main.steps.map((s) => `<li dir="auto">${escapeHtml(s)}</li>`).join('')}</ol>
      </div>`;
    } catch (err) {
      outEl.innerHTML = `<div class="error-box">⚠️ ${escapeHtml(err.message)}</div>`;
    }
  }
  for (const el of [valueEl, fromEl, toEl]) el.addEventListener('input', run);
  body.querySelector('#base-swap').addEventListener('click', () => {
    [fromEl.value, toEl.value] = [toEl.value, fromEl.value];
    run();
  });
  run();
}

// ---------- logic gates + truth table + Karnaugh ----------
function renderLogic(body) {
  let gate = 'AND';
  const inputs = { A: 1, B: 0 };
  body.innerHTML = `
  <div class="card"><h3>بوابة منطقية تفاعلية</h3>
    <p class="meta">اختار البوابة وبدّل المداخل وشوف الخرج لحظياً.</p>
    <div class="chips tools-chips" id="gate-pick" role="group" aria-label="اختيار البوابة">
      ${Object.entries(GATES).map(([k, g]) =>
        `<button type="button" class="chip-btn${k === gate ? ' on' : ''}" data-gate="${k}">${g.label}</button>`).join('')}
    </div>
    <div class="gate-stage" id="gate-stage"></div>
  </div>
  <div class="card tools-gap"><h3>جدول حقيقة وخريطة كارنو</h3>
    <p class="meta">تعبير بولياني بالمتغيرات A وB وC والعوامل
      <span dir="ltr">&amp; | ! ^</span> والأقواس (وكمان <span dir="ltr">. + '</span> والتجاور زي
      <span dir="ltr">AB</span>). الأولوية: النفي ثم AND ثم XOR ثم OR.</p>
    <label>التعبير
      <input type="text" id="bool-expr" dir="ltr" autocomplete="off" spellcheck="false" value="A&B | !C">
    </label>
    <div class="row wrap">
      ${['A&B | !C', 'A^B', '!(A|B)', 'A.B + A.C', "A'B + AB'"].map((ex) =>
        `<button type="button" class="btn small" data-example="${escapeHtml(ex)}" dir="ltr">${escapeHtml(ex)}</button>`).join('')}
    </div>
    <div id="bool-out" aria-live="polite"></div>
  </div>`;

  const stage = body.querySelector('#gate-stage');
  function paintGate() {
    const g = GATES[gate];
    const out = gateEval(gate, inputs.A, inputs.B);
    const toggle = (name) =>
      `<button type="button" class="btn gate-in${inputs[name] ? ' on' : ''}" data-in="${name}"
        aria-pressed="${!!inputs[name]}">${name} = ${inputs[name]}</button>`;
    stage.innerHTML = `
      <div class="row wrap gate-row">
        ${toggle('A')}
        ${g.inputs === 2 ? toggle('B') : ''}
        <span class="gate-box" dir="ltr">${gate}</span>
        <span aria-hidden="true">←</span>
        <span class="gate-out${out ? ' on' : ''}" aria-label="الخرج ${out}">${out ? '💡' : '⚫'} Y = ${out}</span>
      </div>
      <div class="tools-table-wrap"><table class="tools-table">
        <thead><tr><th>A</th>${g.inputs === 2 ? '<th>B</th>' : ''}<th>Y</th></tr></thead>
        <tbody>${[0, 1].flatMap((a) => (g.inputs === 2 ? [0, 1] : [0]).map((b) => {
          const y = gateEval(gate, a, b);
          const current = a === inputs.A && (g.inputs === 1 || b === inputs.B);
          return `<tr${current ? ' class="current"' : ''}><td>${a}</td>${g.inputs === 2 ? `<td>${b}</td>` : ''}<td><strong>${y}</strong></td></tr>`;
        })).join('')}</tbody>
      </table></div>`;
    stage.querySelectorAll('[data-in]').forEach((btn) =>
      btn.addEventListener('click', () => {
        inputs[btn.dataset.in] = inputs[btn.dataset.in] ? 0 : 1;
        paintGate();
      }));
  }
  body.querySelector('#gate-pick').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-gate]');
    if (!btn) return;
    gate = btn.dataset.gate;
    body.querySelectorAll('[data-gate]').forEach((b) =>
      b.classList.toggle('on', b.dataset.gate === gate));
    paintGate();
  });
  paintGate();

  const exprEl = body.querySelector('#bool-expr');
  const outEl = body.querySelector('#bool-out');
  const GROUP_CLASSES = ['k-g0', 'k-g1', 'k-g2', 'k-g3', 'k-g4', 'k-g5'];

  function runBool() {
    const expr = exprEl.value.trim();
    if (!expr) { outEl.innerHTML = ''; return; }
    try {
      const tt = truthTable(expr);
      if (!tt.vars.length) throw new Error('التعبير لازم يحتوي متغيراً واحداً على الأقل (A أو B أو C)');
      let html = `<div class="tools-table-wrap"><table class="tools-table">
        <thead><tr>${tt.vars.map((v) => `<th>${v}</th>`).join('')}<th>Y</th><th>minterm</th></tr></thead>
        <tbody>${tt.rows.map((r) => `<tr>${r.bits.map((b) => `<td>${b}</td>`).join('')}
          <td><strong>${r.out}</strong></td><td class="meta">m${r.minterm}</td></tr>`).join('')}</tbody>
      </table></div>
      <p>Y = Σm(${tt.minterms.join(', ') || '—'}) ·
        الصورة القانونية SOP: <strong dir="ltr">${escapeHtml(canonicalSop(tt.vars, tt.minterms))}</strong></p>`;
      if (tt.vars.length <= 3) {
        // Pad a 1-var expression onto a 2-var map so Karnaugh always draws.
        const kVars = tt.vars.length === 1
          ? [tt.vars[0], tt.vars[0] === 'A' ? 'B' : 'A'] : tt.vars;
        const kTt = kVars === tt.vars ? tt : truthTable(expr, kVars);
        const simp = karnaughSimplify(kVars, kTt.minterms);
        const grid = karnaughGrid(kVars, kTt.minterms);
        const cellGroup = new Map();
        simp.groups.forEach((g, gi) => {
          for (const m of g.cells) if (!cellGroup.has(m)) cellGroup.set(m, gi);
        });
        html += `<h4>خريطة كارنو (${kVars.join('، ')})</h4>
        <div class="tools-table-wrap"><table class="tools-table karnaugh">
          <thead><tr><th>${grid.rowVar} \\ ${grid.colVars}</th>
            ${grid.colLabels.map((c) => `<th>${c}</th>`).join('')}</tr></thead>
          <tbody>${grid.cells.map((row, ri) => `<tr><th>${grid.rowLabels[ri]}</th>${row.map((v, ci) => {
            const m = grid.minterms[ri][ci];
            const gi = cellGroup.get(m);
            return `<td class="${v === 1 ? 'k-one' : ''} ${gi !== undefined ? GROUP_CLASSES[gi % GROUP_CLASSES.length] : ''}"
              title="m${m}">${v}<small>m${m}</small></td>`;
          }).join('')}</tr>`).join('')}</tbody>
        </table></div>
        <p>التبسيط (Quine–McCluskey كامل لمتغيرين وثلاثة):
          <strong dir="ltr">Y = ${escapeHtml(simp.expr)}</strong></p>
        ${simp.groups.length ? `<div class="chips">${simp.groups.map((g, gi) =>
          `<span class="chip ${GROUP_CLASSES[gi % GROUP_CLASSES.length]}" dir="ltr">${escapeHtml(g.term)}
            <span class="meta">m(${g.cells.join(',')})</span></span>`).join('')}</div>` : ''}`;
      } else {
        html += '<p class="meta">جدول الحقيقة جاهز، وخريطة كارنو هنا لحد 3 متغيرات بس.</p>';
      }
      outEl.innerHTML = html;
    } catch (err) {
      outEl.innerHTML = `<p class="warn-text">⚠️ ${escapeHtml(err.message)}</p>`;
    }
  }
  exprEl.addEventListener('input', runBool);
  body.querySelectorAll('[data-example]').forEach((btn) =>
    btn.addEventListener('click', () => { exprEl.value = btn.dataset.example; runBool(); exprEl.focus(); }));
  runBool();
}

// ---------- Pomodoro / focus ----------
function renderFocus(body) {
  let st = sanitizeFocus(store.focusRaw());
  let phase = 'focus'; // focus | break | longBreak
  let round = 1;
  let remaining = st.settings.focus * 60;
  let timer = null, running = false, phaseStartedAt = 0;

  body.innerHTML = `
  <div class="card pomo">
    <div class="pomo-time" id="pomo-time" dir="ltr" aria-live="off">25:00</div>
    <p class="meta" id="pomo-phase"></p>
    <div class="progress" aria-hidden="true"><i id="pomo-bar"></i></div>
    <div class="row wrap pomo-actions">
      <button type="button" class="btn primary" id="pomo-toggle">▶ ابدأ</button>
      <button type="button" class="btn" id="pomo-skip">⏭ تخطي المرحلة</button>
      <button type="button" class="btn" id="pomo-reset">↺ تصفير</button>
    </div>
    <p id="pomo-stats" aria-live="polite"></p>
  </div>
  <div class="card tools-gap"><h3>ضبط المؤقّت</h3>
    <div class="grid">
      <label>تركيز (دقيقة)<input type="number" id="pomo-focus" min="1" max="180"></label>
      <label>راحة قصيرة (دقيقة)<input type="number" id="pomo-brk" min="1" max="180"></label>
      <label>راحة طويلة (دقيقة)<input type="number" id="pomo-long" min="1" max="180"></label>
      <label>جولات قبل الراحة الطويلة<input type="number" id="pomo-rounds" min="1" max="180"></label>
    </div>
    <p class="meta">الجلسات المكتملة بس هي اللي بتتسجل (التخطي مش بيتحسب)،
      وبتتحفظ على جهازك بنفس شكل النسخة الحالية.</p>
  </div>`;

  const timeEl = body.querySelector('#pomo-time');
  const phaseEl = body.querySelector('#pomo-phase');
  const barEl = body.querySelector('#pomo-bar');
  const statsEl = body.querySelector('#pomo-stats');
  const toggleBtn = body.querySelector('#pomo-toggle');
  const persist = () => saveLocal(FOCUS_KEY, st);
  const phaseMinutes = (p) =>
    (p === 'focus' ? st.settings.focus : p === 'longBreak' ? st.settings.longBrk : st.settings.brk);
  const phaseLabel = (p) => (p === 'focus'
    ? `🎯 تركيز — جولة ${round} من ${st.settings.rounds}`
    : p === 'longBreak' ? '🌴 راحة طويلة' : '☕ راحة قصيرة');
  const fmtClock = (sec) => {
    sec = Math.max(0, Math.ceil(sec));
    return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
  };

  function paint() {
    timeEl.textContent = fmtClock(remaining);
    phaseEl.textContent = phaseLabel(phase) + (running ? '' : ' (واقف)');
    const total = phaseMinutes(phase) * 60;
    barEl.style.width = `${total ? Math.min(100, Math.max(0, (1 - remaining / total) * 100)) : 0}%`;
    const t = focusTodayStats(st);
    statsEl.textContent = `النهاردة: ${t.sessions} جلسة تركيز مكتملة • ${t.focusMinutes} دقيقة تركيز (من جلساتك المحفوظة على جهازك)`;
    toggleBtn.textContent = running ? '⏸ إيقاف مؤقت' : '▶ ابدأ';
  }
  function beep() {
    try {
      if (localStorage.getItem('fcai2-sound') === '0') return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      beep.ctx = beep.ctx || new AC();
      [660, 880, 1100].forEach((f, i) => {
        const o = beep.ctx.createOscillator(), g = beep.ctx.createGain();
        o.frequency.value = f; o.type = 'sine';
        const t0 = beep.ctx.currentTime + i * 0.18;
        g.gain.setValueAtTime(0.06, t0);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.16);
        o.connect(g); g.connect(beep.ctx.destination);
        o.start(t0); o.stop(t0 + 0.17);
      });
    } catch { /* sound is optional */ }
    if (navigator.vibrate) navigator.vibrate([120, 60, 120]);
  }
  function advance(record) {
    if (record) {
      st.sessions.push({
        t: Date.now(), minutes: phaseMinutes(phase),
        kind: phase === 'focus' ? 'focus' : 'break',
      });
      st = sanitizeFocus(st);
      persist();
      beep();
    }
    if (phase === 'focus') {
      phase = round >= st.settings.rounds ? 'longBreak' : 'break';
      if (phase === 'longBreak') round = 1; else round++;
    } else phase = 'focus';
    remaining = phaseMinutes(phase) * 60;
    phaseStartedAt = Date.now();
    paint();
  }
  function tick() {
    if (!body.isConnected) { clearInterval(timer); timer = null; running = false; return; }
    remaining = phaseMinutes(phase) * 60 - (Date.now() - phaseStartedAt) / 1000;
    if (remaining <= 0) { advance(true); return; }
    paint();
  }
  toggleBtn.addEventListener('click', () => {
    if (running) {
      running = false;
      clearInterval(timer); timer = null;
      remaining = Math.max(0, phaseMinutes(phase) * 60 - (Date.now() - phaseStartedAt) / 1000);
    } else {
      running = true;
      phaseStartedAt = Date.now() - (phaseMinutes(phase) * 60 - remaining) * 1000;
      timer = setInterval(tick, 250);
    }
    paint();
  });
  body.querySelector('#pomo-reset').addEventListener('click', () => {
    running = false; clearInterval(timer); timer = null;
    phase = 'focus'; round = 1;
    remaining = st.settings.focus * 60;
    paint();
  });
  body.querySelector('#pomo-skip').addEventListener('click', () => advance(false));
  for (const [id, key] of [['#pomo-focus', 'focus'], ['#pomo-brk', 'brk'],
    ['#pomo-long', 'longBrk'], ['#pomo-rounds', 'rounds']]) {
    const el = body.querySelector(id);
    el.value = String(st.settings[key]);
    el.addEventListener('change', () => {
      const v = parseInt(el.value, 10);
      if (!Number.isFinite(v) || v < 1 || v > 180) { el.value = String(st.settings[key]); return; }
      st.settings[key] = v;
      persist();
      if (!running) { remaining = phaseMinutes(phase) * 60; paint(); }
    });
  }
  paint();
}

// ---------- glossary ----------
export async function renderGlossary(body, { subjects } = {}) {
  body.innerHTML = loadingHtml;
  let terms;
  try {
    terms = await loadJson('data/glossary.json');
  } catch {
    body.innerHTML = errorHtml();
    return;
  }
  const subjectName = (slug) =>
    (subjects || []).find((s) => s.slug === slug)?.name || slug;
  const prepared = (Array.isArray(terms) ? terms : []).map((t) => ({
    ...t, n: normalizeArabic(`${t.term} ${t.meaning}`),
  }));
  const counts = new Map();
  for (const t of prepared) counts.set(t.subject, (counts.get(t.subject) || 0) + 1);
  const subjectOrder = (subjects || []).map((s) => s.slug).filter((s) => counts.has(s));
  for (const slug of counts.keys()) if (!subjectOrder.includes(slug)) subjectOrder.push(slug);

  let subject = 'all';
  let query = '';
  let cap = 100;
  body.innerHTML = `
  <p class="meta" id="gloss-count"></p>
  <label>ابحث بمصطلح أو معنى
    <input type="search" id="gloss-q" placeholder="مثال: voltage، جهد، derivative…" autocomplete="off">
  </label>
  <div class="chips tools-chips" id="gloss-subjects" role="group" aria-label="فلتر المادة"></div>
  <div id="gloss-list"></div>`;
  const qEl = body.querySelector('#gloss-q');
  const subjEl = body.querySelector('#gloss-subjects');
  const listEl = body.querySelector('#gloss-list');
  const countEl = body.querySelector('#gloss-count');

  function paint() {
    const chip = (value, label, count, on) =>
      `<button type="button" class="chip-btn${on ? ' on' : ''}" data-v="${escapeHtml(value)}"
        aria-pressed="${on}">${escapeHtml(label)} (${count})</button>`;
    subjEl.innerHTML = chip('all', 'كل المواد', prepared.length, subject === 'all') +
      subjectOrder.map((slug) => chip(slug, subjectName(slug), counts.get(slug), subject === slug)).join('');
    const q = normalizeArabic(query);
    const words = q ? q.split(' ') : [];
    const hits = prepared.filter((t) =>
      (subject === 'all' || t.subject === subject) &&
      words.every((w) => t.n.includes(w)));
    countEl.textContent = `ظاهر ${hits.length} من ${prepared.length} مصطلحاً`;
    if (!hits.length) {
      listEl.innerHTML = '<div class="empty">مفيش مصطلحات مطابقة — جرّب كلمة تانية أو امسح فلتر المادة.</div>';
      return;
    }
    listEl.innerHTML = hits.slice(0, cap).map((t) => `
      <div class="card gloss-card">
        <div class="row wrap between">
          <strong dir="auto">${escapeHtml(t.term)}</strong>
          <span class="chips">
            <span class="chip">${escapeHtml(subjectName(t.subject))}</span>
            ${t.exam ? '<span class="chip hot">⭐ مهم للامتحان</span>' : ''}
          </span>
        </div>
        <p>${escapeHtml(t.meaning)}</p>
        ${t.chapter ? `<div class="meta">${escapeHtml(t.chapter)}</div>` : ''}
      </div>`).join('') +
      (hits.length > cap
        ? `<p class="row wrap"><span class="meta">معروض أول ${cap} من ${hits.length}.</span>
             <button type="button" class="btn small" id="gloss-more">عرض المزيد</button></p>`
        : '');
    const more = listEl.querySelector('#gloss-more');
    if (more) more.addEventListener('click', () => { cap += 100; paint(); });
  }
  let timer;
  qEl.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => { query = qEl.value; cap = 100; paint(); }, 140);
  });
  subjEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-v]');
    if (!btn) return;
    subject = btn.dataset.v; cap = 100; paint();
  });
  paint();
}

// ---------- saved lessons & notes ----------
export function renderSaved(body, { subjects } = {}) {
  const lessonTitle = (slug, id) => {
    const s = (subjects || []).find((x) => x.slug === slug);
    const lesson = s?.lessons.find((l) => l.id === id);
    return { subject: s?.name || slug, title: lesson?.title || id };
  };
  function paint() {
    const items = Object.entries(store.saved().items)
      .sort((a, b) => (b[1].t || 0) - (a[1].t || 0));
    if (!items.length) {
      body.innerHTML = `<div class="empty"><p>لسه ما حفظتش دروس ولا كتبت ملاحظات.</p>
        <p>من أي درس تقدر تحفظه وتكتب ملاحظتك عليه، وهيظهر هنا.</p>
        <p><a class="btn primary" href="#/subjects">📚 تصفح موادك</a></p></div>`;
      return;
    }
    body.innerHTML = `
    <p class="meta">${items.length} عنصراً محفوظاً على جهازك.</p>
    ${items.map(([key, e]) => {
      const sep = key.indexOf(':');
      const slug = key.slice(0, sep), id = key.slice(sep + 1);
      const { subject, title } = lessonTitle(slug, id);
      return `<div class="card saved-card" data-key="${escapeHtml(key)}">
        <div class="row wrap between">
          <a href="#/lesson/${encodeURIComponent(slug)}/${encodeURIComponent(id)}">
            <strong>${e.b ? '🔖 ' : '📝 '}${escapeHtml(title)}</strong></a>
          <span class="chip">${escapeHtml(subject)}</span>
        </div>
        ${e.note ? `<p class="saved-note"></p>` : ''}
        <div class="row wrap">
          <a class="btn small" href="#/lesson/${encodeURIComponent(slug)}/${encodeURIComponent(id)}">افتح الدرس</a>
          <button type="button" class="btn small" data-remove>إزالة من المحفوظات</button>
        </div>
      </div>`;
    }).join('')}`;
    // Notes go through textContent — never interpreted as markup.
    body.querySelectorAll('.saved-card').forEach((card) => {
      const key = card.dataset.key;
      const noteEl = card.querySelector('.saved-note');
      if (noteEl) noteEl.textContent = store.saved().items[key]?.note || '';
      card.querySelector('[data-remove]').addEventListener('click', () => {
        const st = store.saved();
        const entry = st.items[key];
        if (entry?.note && !window.confirm('الإزالة هتمسح ملاحظتك على الدرس ده كمان. متأكد؟')) return;
        delete st.items[key];
        store.saveSaved(st);
        paint();
      });
    });
  }
  paint();
}
