// معمل فيزياء 1 — FCAI Hub v3. Ported from fcai-study-site-v2/lab/lab.js
// (steps, Canvas simulation, free lab, theory/order quizzes, progress),
// adapted to ES modules + v3 classes. Progress key is unchanged:
// fcai2-lab-v1, with read-only migration from physlab-v2-progress-v1.
import { store } from '../core/store.js';
import { loadJson, loadingHtml, errorHtml } from '../core/data.js';
import { escapeHtml } from '../core/search.js';
import {
  fmt, sci, MODELS, computeResult, graphData, buildCsv,
  expStars, starsHtml, UNITS, convertUnit,
} from '../core/lab-logic.js';

const LS_KEY = 'fcai2-lab-v1';
const LS_KEY_OLD = 'physlab-v2-progress-v1'; // read-only migration, never erased
const PDF_FILES = {
  electronic: { id: '1oxykdmWDoy91QxP-C--ZTwoVV3-i2PDs', name: 'تجارب معمل الفيزياء.pdf' },
  handwritten: { id: '1CxRFGAgkFZcTkwmeZS1tihQ1SwzDwWDE', name: 'تلخيص تجارب عملي نسخه بخط اليد .pdf' },
};
const driveView = (id) => `https://drive.google.com/file/d/${id}/view`;
const TRICKS = [
  { t: 'نظام الوحدات SI', b: 'حوّل كل حاجة للـ SI قبل التعويض: cm → m (÷100)، mm → m (÷1000)، g → kg (÷1000)، cm² → m² (÷10⁴)، cm³ → m³ (÷10⁶)، °C → K (+273)، min → s (×60)، cal → J (×4.18).' },
  { t: 'أشهر 5 أخطاء', b: '1) قياس طول البندول لطرف الخيط مش لمركز الكرة. 2) نسيان تحويل cm لـ m. 3) توقيت ذبذبة واحدة بدل 10. 4) زاوية إزاحة كبيرة في البندول. 5) الخلط بين الطول الجديد والاستطالة Δx في قانون هوك.' },
  { t: 'الميكرومتر', b: 'بيقيس القطر (2r) بالمليمتر — اقسم على 2 عشان تجيب r، وحوّل للمتر قبل التعويض في قانون ستوكس.' },
  { t: 'الميل Slope', b: 'الميل = التغير في Y ÷ التغير في X. اختار نقطتين بعاد عن بعض على الخط المستقيم، واتأكد إن الخط بيمر بنقطة الأصل زي ما القانون بيقول.' },
  { t: 'السلامة', b: 'البخار سخن جداً — متلمسش القضيب ولا حجرة التسخين. افصل الكهربا قبل توصيل الدايرة. الجليسرين بيزحلق — امسح أي نقط على الأرض.' },
  { t: 'الحرارة النوعية', b: 'cw = 1 للميه و cc = 0.2 للمسعر (cal/g·°C). انقل المعدن بسرعة للمسعر عشان ما يفقدش حرارة في الهوا.' },
  { t: 'الرموز', b: 'T: زمن دوري · L: طول · Δx: استطالة · η: لزوجة · v₀: سرعة حدية · α: معامل تمدد · Lf: حرارة كامنة · J: ثابت جول.' },
];

let cleanupPrev = null; // stops timers/raf/listeners of the previous render

export async function renderLab(view, data, params) {
  cleanupPrev?.();
  view.innerHTML = loadingHtml;
  let lab;
  try { lab = await loadJson('data/lab.json'); }
  catch { view.innerHTML = errorHtml('تعذر تحميل بيانات المعمل. حدّث الصفحة وحاول تاني.'); return; }
  const EXPS = lab.experiments || [];

  /* ----- progress (same key/shape as current site; unknown fields kept) ----- */
  let prog = { done: {}, stars: {}, quiz: {}, order: {}, practical: {}, seenWelcome: false, hideWelcome: false, theme: 'light', sound: true };
  try {
    const s = JSON.parse(localStorage.getItem(LS_KEY) || localStorage.getItem(LS_KEY_OLD) || 'null');
    if (s) prog = Object.assign(prog, s);
  } catch { /* corrupted storage: start fresh in memory, don't erase */ }
  prog.done ||= {}; prog.quiz ||= {}; prog.order ||= {}; prog.practical ||= {};
  const save = () => { try { localStorage.setItem(LS_KEY, JSON.stringify(prog)); } catch { /* full/blocked */ } };

  /* ----- session state ----- */
  let cur = null; let stepIdx = 0; let viewedSteps = new Set();
  let labRows = []; let labParams = {}; let labStepN = 0; let lastResultText = '';
  let quizAnswers = []; let quizTimer = null; let quizSeconds = 900; let quizSubmitted = false;
  let orderState = null; let welcomeTimer = null; let rafId = null; let animT0 = Date.now();
  let swStart = 0; let swElapsed = 0; let swRunning = false; let swTimer = null;

  const $ = (sel) => view.querySelector(sel);
  const $$ = (sel) => [...view.querySelectorAll(sel)];

  function toast(msg, bad) {
    const t = $('#lab-toast'); if (!t) return;
    t.textContent = msg; t.classList.toggle('bad', !!bad); t.classList.remove('lab-hidden');
    clearTimeout(t._tm); t._tm = setTimeout(() => t.classList.add('lab-hidden'), 2600);
  }
  function beep(ok) {
    if (!prog.sound) return;
    try {
      const ac = beep._ac || (beep._ac = new (window.AudioContext || window.webkitAudioContext)());
      const o = ac.createOscillator(); const g = ac.createGain();
      o.frequency.value = ok ? 660 : 220; o.type = 'sine';
      g.gain.setValueAtTime(0.08, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.18);
      o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + 0.2);
    } catch { /* audio unavailable */ }
  }
  const firstTargetExp = () => EXPS.find((e) => !prog.done[e.id] || expStars(prog, e.id) < 3) || EXPS[0];
  const setHash = (qs) => { try { history.replaceState(null, '', `#/lab${qs}`); } catch { /* file:// */ } };

  /* ================= home ================= */
  function expCardHtml(e) {
    const st = expStars(prog, e.id);
    return `<article class="card lab-exp-card" data-id="${e.id}" tabindex="0" role="button" aria-label="${escapeHtml(e.title)}">
      <span class="lab-num">${e.num}</span>
      <p class="meta">${escapeHtml(e.section)}</p>
      <h3>${escapeHtml(e.title)}</h3>
      <p class="meta" dir="ltr">${escapeHtml(e.en)}</p>
      <p>الناتج: <strong>${escapeHtml(e.result)}</strong></p>
      <div class="chips">
        <span class="chip ${prog.done[e.id] ? 'lab-on' : ''}">الخطوات ${prog.done[e.id] ? '✓' : ''}</span>
        <span class="chip ${(prog.quiz[e.id] || 0) >= 7 ? 'lab-on' : ''}">النظري ${prog.quiz[e.id] ? `${prog.quiz[e.id]}/10` : ''}</span>
        <span class="chip ${prog.order[e.id] ? 'lab-on' : ''}">الترتيب ${prog.order[e.id] ? '✓' : ''}</span>
        <span class="chip ${prog.practical[e.id] ? 'lab-on' : ''}">العملي ${prog.practical[e.id] ? '✓' : ''}</span>
      </div>
      <p class="lab-foot"><span class="lab-stars" title="نجوم التجربة">${starsHtml(st)}</span>
      ${st === 3 ? '<span class="lab-done-tag">مكتملة ★★★</span>' : prog.done[e.id] ? '<span class="lab-done-tag">الخطوات خلصت</span>' : '<span class="meta">لم تكتمل بعد</span>'}</p>
      <div class="lab-card-actions">
        <button class="btn small" type="button" data-card-open="${e.id}">افتح التجربة</button>
        <button class="btn small" type="button" data-card-theory="${e.id}">النظري</button>
        <button class="btn small" type="button" data-card-practical="${e.id}">العملي</button>
      </div></article>`;
  }

  function examMapHtml() {
    return EXPS.map((e) => `<article class="card">
      <p class="meta">${escapeHtml(e.section)} · تجربة ${e.num}</p>
      <h3>${escapeHtml(e.title)}</h3>
      <p><strong>النظري:</strong> القانون <span dir="ltr">${escapeHtml(e.law)}</span>، الأهداف، وترتيب الخطوات.</p>
      <p><strong>العملي:</strong> القياس، جدول القراءات، الرسم، الميل والثابت، وحساب ${escapeHtml(e.result)} ونسبة الخطأ إن وجدت قيمة قياسية.</p>
      <p>نجومك: <span class="lab-stars">${starsHtml(expStars(prog, e.id))}</span></p>
      <div class="lab-card-actions">
        <button class="btn small" type="button" data-map-exp="${e.id}">افتح التجربة</button>
        <button class="btn small" type="button" data-map-theory="${e.id}">النظري</button>
        <button class="btn small" type="button" data-map-practical="${e.id}">العملي</button>
      </div></article>`).join('');
  }

  const entryCardsHtml = (attr) => `
    <button class="card lab-entry" type="button" data-${attr}="experiments"><strong>⚗ التجارب</strong><span>تسع تجارب ميكانيكا وحرارة بخطوات ومحاكاة.</span></button>
    <button class="card lab-entry" type="button" data-${attr}="theory"><strong>✎ النظري</strong><span>ترتيب خطوات + اختبار 10 أسئلة بمؤقّت 15 دقيقة.</span></button>
    <button class="card lab-entry" type="button" data-${attr}="practical"><strong>📐 العملي</strong><span>قياس وقراءات ورسم وميل ونسبة خطأ وتصدير CSV.</span></button>
    <button class="card lab-entry" type="button" data-${attr}="map"><strong>🗺 خريطة الامتحان</strong><span>إيه يتذاكر نظري وعملي في كل تجربة.</span></button>`;

  function toolbarHtml() {
    return `<div class="chips lab-toolbar" aria-label="أدوات المعمل">
      <button class="btn small" type="button" data-tool="progress">⭐ مستواي</button>
      <button class="btn small" type="button" data-tool="tricks">💡 تريكات</button>
      <button class="btn small" type="button" data-tool="map">🗺 خريطة الامتحان</button>
      <button class="btn small" type="button" data-tool="units">مفتاح التحويلات</button>
      <button class="btn small" type="button" data-tool="help">مساعدة</button>
      <button class="btn small" type="button" data-tool="sound" aria-pressed="${prog.sound ? 'true' : 'false'}" style="opacity:${prog.sound ? 1 : 0.45}">🔊 الصوت</button>
      <a class="btn small" href="https://t.me/Fanq5" target="_blank" rel="noopener">تيليجرام مينا</a>
    </div>`;
  }

  function renderHome(scrollTo) {
    stopAnim(); clearInterval(quizTimer); quizTimer = null; cur = null;
    const totalSteps = EXPS.reduce((a, e) => a + e.steps.length, 0);
    const doneCount = EXPS.filter((e) => prog.done[e.id]).length;
    const totalStars = EXPS.reduce((a, e) => a + expStars(prog, e.id), 0);
    view.innerHTML = `
    <div class="section-head"><h2>⚗ معمل فيزياء 1</h2><span class="meta">المختبر التفاعلي · ميكانيكا وحرارة</span></div>
    ${toolbarHtml()}
    <p class="meta">تسع تجارب من مقرر فيزياء 1 — كل تجربة بخطواتها العملية، بمحاكاة متحركة، بمعمل حر تقيس فيه بنفسك، وباختبارين يثبّتوا المعلومة.</p>
    <div class="stat-row">
      <div class="stat"><b>9</b><span>تجارب</span></div>
      <div class="stat"><b>${totalSteps}</b><span>خطوة عملية</span></div>
      <div class="stat"><b>90</b><span>سؤال نظري</span></div>
      <div class="stat"><b>${doneCount} / 9</b><span>مكتملة الخطوات</span></div>
      <div class="stat"><b>${totalStars} / 27</b><span>نجمة جمعتها</span></div>
    </div>
    <div class="grid lab-entries" aria-label="مداخل المعمل">${entryCardsHtml('entry')}</div>
    <div class="chips lab-quick">
      <button class="btn small" type="button" data-entry="theory">النظري الموقّت</button>
      <button class="btn small" type="button" data-entry="practical">العملي والقراءات</button>
      <button class="btn small" type="button" data-entry="map">خريطة الامتحان</button>
      <button class="btn small" type="button" data-tool="units">مفتاح التحويلات</button>
      <a class="btn small" href="#/library?subject=physics1">ملفات PDF المعمل</a>
      <a class="btn small" href="https://t.me/Fanq5" target="_blank" rel="noopener">تيليجرام مينا</a>
    </div>
    <div class="section-head" id="lab-experiments"><h2>تجارب الميكانيكا</h2></div>
    <div class="grid">${EXPS.filter((e) => e.section === 'ميكانيكا').map(expCardHtml).join('')}</div>
    <div class="section-head"><h2>تجارب الحرارة</h2></div>
    <div class="grid">${EXPS.filter((e) => e.section !== 'ميكانيكا').map(expCardHtml).join('')}</div>
    <section id="lab-exam-map">
      <div class="section-head"><h2>🗺 خريطة الامتحان</h2></div>
      <p class="meta">خطة مراجعة من منهج مينا: لكل تجربة ركّز على القانون والخطوات للنظري، وعلى القياس والرسم والحساب للعملي. دي خريطة مذاكرة تدريبية، مش ادعاء بأسئلة امتحان حقيقية.</p>
      <div class="grid">${examMapHtml()}</div>
    </section>
    <p class="meta">المحتوى العلمي والملفات من درايف مينا وبيانات تجارب معمل فيزياء 1 داخل موقع المذاكرة · القيم القياسية: g = 9.81 m/s²</p>
    ${overlaysHtml()}`;
    bindCommon();
    $$('.lab-exp-card').forEach((c) => {
      c.addEventListener('click', () => openExp(c.dataset.id));
      c.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); openExp(c.dataset.id); }
      });
    });
    bindCardButtons();
    if (scrollTo) $(scrollTo)?.scrollIntoView({ behavior: 'smooth' });
  }

  function bindCardButtons() {
    $$('[data-card-open],[data-map-exp]').forEach((b) => b.addEventListener('click', (ev) => {
      ev.stopPropagation(); openExp(b.dataset.cardOpen || b.dataset.mapExp);
    }));
    $$('[data-card-theory],[data-map-theory]').forEach((b) => b.addEventListener('click', (ev) => {
      ev.stopPropagation(); openExp(b.dataset.cardTheory || b.dataset.mapTheory, 'theory');
    }));
    $$('[data-card-practical],[data-map-practical]').forEach((b) => b.addEventListener('click', (ev) => {
      ev.stopPropagation(); openExp(b.dataset.cardPractical || b.dataset.mapPractical, 'practical');
    }));
  }

  function goEntry(kind) {
    closeWelcome();
    if (kind === 'experiments') { setHash(''); renderHome('#lab-experiments'); }
    else if (kind === 'map') { setHash('?mode=map'); renderHome('#lab-exam-map'); }
    else if (kind === 'theory') openExp(firstTargetExp().id, 'theory');
    else if (kind === 'practical') openExp(firstTargetExp().id, 'practical');
  }

  /* ================= overlays: welcome / progress / tricks / units ================= */
  function overlaysHtml() {
    return `
    <div id="lab-welcome" class="lab-modal lab-hidden" role="dialog" aria-modal="true" aria-labelledby="lab-welcome-title">
      <div class="card lab-modal-card">
        <button class="btn small lab-modal-x" type="button" data-welcome-close aria-label="إغلاق النافذة الترحيبية">×</button>
        <p class="meta">المختبر التفاعلي</p>
        <h2 id="lab-welcome-title">أهلاً بيك في معمل فيزياء 1</h2>
        <p>تسع تجارب من منهج مينا، كل واحدة بخطوات ومحاكاة وفيديو وملفات PDF ونظري وعملي. اختار مدخلك:</p>
        <div class="grid lab-entries">${entryCardsHtml('welcome-entry')}</div>
        <ul>
          <li><strong>تنبيه:</strong> حوّل كل القيم لوحدات SI قبل التعويض.</li>
          <li><strong>تلميح:</strong> خلّص خطوات التجربة، وبعدين النظري والترتيب عشان تجمع 3 نجوم لكل تجربة.</li>
          <li><strong>ميزتنا الزيادة:</strong> 9 تجارب (ميكانيكا وحرارة وحرارة كامنة) + تصدير قراءاتك CSV + ملفات PDF من درايف مينا.</li>
        </ul>
        <label class="lab-hide-label"><input type="checkbox" id="lab-welcome-hide" ${prog.hideWelcome ? 'checked' : ''}> متظهرش النافذة دي تاني</label>
        <button class="btn primary lab-big" type="button" data-welcome-close>ابدأ الآن</button>
        <p class="meta">هيتقفل لوحده خلال <span id="lab-welcome-count">10</span> ثوانٍ</p>
      </div>
    </div>
    <div id="lab-progress-modal" class="lab-modal lab-hidden" role="dialog" aria-modal="true">
      <div class="card lab-modal-card">
        <h2>⭐ متابعة مستواك</h2>
        <p class="meta" id="lab-progress-summary"></p>
        <div id="lab-progress-list"></div>
        <div class="lab-card-actions">
          <button class="btn small lab-danger" type="button" id="lab-progress-reset">تصفير التقدم</button>
          <button class="btn primary small" type="button" data-modal-close="lab-progress-modal">إغلاق</button>
        </div>
      </div>
    </div>
    <div id="lab-tricks-modal" class="lab-modal lab-hidden" role="dialog" aria-modal="true">
      <div class="card lab-modal-card">
        <h2>💡 تريكات المعمل</h2>
        ${TRICKS.map((s) => `<h3>${escapeHtml(s.t)}</h3><p>${escapeHtml(s.b)}</p>`).join('')}
        <button class="btn primary small" type="button" data-modal-close="lab-tricks-modal">إغلاق</button>
      </div>
    </div>
    <div id="lab-units-modal" class="lab-modal lab-hidden" role="dialog" aria-modal="true">
      <div class="card lab-modal-card">
        <h2>مفتاح التحويلات ومحوّل الوحدات</h2>
        <p class="meta">حوّل للوحدات الدولية قبل التعويض، وراجع الجدول السريع تحت.</p>
        <div class="lab-unit-row">
          <label>القيمة <input id="lab-unit-value" type="number" value="100" step="any"></label>
          <label>التحويل <select id="lab-unit-from">${UNITS.map((u, i) => `<option value="${i}">${escapeHtml(u.label)}</option>`).join('')}</select></label>
          <button class="btn primary small" type="button" id="lab-unit-convert">حوّل</button>
        </div>
        <p id="lab-unit-result" class="lab-unit-result" role="status"></p>
        <div class="lab-table-wrap"><table class="lab-table">
          <tr><th>الكمية</th><th>التحويل</th><th>إلى SI</th></tr>
          ${UNITS.map((u) => `<tr><td>${escapeHtml(u.g)}</td><td>${escapeHtml(u.f)}</td><td>${escapeHtml(u.t)} — ${escapeHtml(u.label.split('(')[1].replace(')', ''))}</td></tr>`).join('')}
        </table></div>
        <button class="btn primary small" type="button" data-modal-close="lab-units-modal">إغلاق</button>
      </div>
    </div>
    <div id="lab-toast" class="lab-toast lab-hidden" role="status"></div>`;
  }

  function showWelcome(force) {
    if (prog.hideWelcome && !force) return;
    const m = $('#lab-welcome'); if (!m) return;
    const cb = $('#lab-welcome-hide'); if (cb) cb.checked = !!prog.hideWelcome;
    m.classList.remove('lab-hidden');
    clearInterval(welcomeTimer);
    let n = 10; $('#lab-welcome-count').textContent = n;
    welcomeTimer = setInterval(() => {
      n--; const el = $('#lab-welcome-count'); if (el) el.textContent = n;
      if (n <= 0) closeWelcome();
    }, 1000);
  }
  function closeWelcome() {
    clearInterval(welcomeTimer); welcomeTimer = null;
    const m = $('#lab-welcome'); if (m) m.classList.add('lab-hidden');
    const cb = $('#lab-welcome-hide'); if (cb) prog.hideWelcome = cb.checked;
    prog.seenWelcome = true; save();
  }

  function bindCommon() {
    $$('[data-entry]').forEach((b) => b.addEventListener('click', () => goEntry(b.dataset.entry)));
    $$('[data-welcome-entry]').forEach((b) => b.addEventListener('click', () => goEntry(b.dataset.welcomeEntry)));
    $$('[data-welcome-close]').forEach((b) => b.addEventListener('click', closeWelcome));
    $$('[data-modal-close]').forEach((b) => b.addEventListener('click', () => {
      document.getElementById(b.dataset.modalClose)?.classList.add('lab-hidden');
    }));
    $$('.lab-modal').forEach((m) => m.addEventListener('click', (ev) => {
      if (ev.target === m) { if (m.id === 'lab-welcome') closeWelcome(); else m.classList.add('lab-hidden'); }
    }));
    $$('[data-tool]').forEach((b) => b.addEventListener('click', () => {
      const tool = b.dataset.tool;
      if (tool === 'help') showWelcome(true);
      else if (tool === 'map') goEntry('map');
      else if (tool === 'tricks') $('#lab-tricks-modal')?.classList.remove('lab-hidden');
      else if (tool === 'units') $('#lab-units-modal')?.classList.remove('lab-hidden');
      else if (tool === 'sound') {
        prog.sound = !prog.sound; save();
        b.setAttribute('aria-pressed', prog.sound ? 'true' : 'false');
        b.style.opacity = prog.sound ? '1' : '.45';
        if (prog.sound) beep(true);
      } else if (tool === 'progress') {
        const doneCount = EXPS.filter((e) => prog.done[e.id]).length;
        const totalStars = EXPS.reduce((a, e) => a + expStars(prog, e.id), 0);
        $('#lab-progress-summary').textContent = `أكملت ${doneCount} من 9 تجارب · مجموع النجوم ${totalStars} من 27 — النجمة الأولى لإنهاء الخطوات، والتانية لاختبار نظري 7/10 أو أكتر، والتالتة لاختبار الترتيب.`;
        $('#lab-progress-list').innerHTML = EXPS.map((e) =>
          `<div class="lab-progress-row"><span>${e.num}. ${escapeHtml(e.title)}</span><span class="lab-stars">${starsHtml(expStars(prog, e.id))}</span></div>`).join('');
        $('#lab-progress-modal')?.classList.remove('lab-hidden');
      }
    }));
    $('#lab-progress-reset')?.addEventListener('click', () => {
      if (!window.confirm('تصفير تقدم المعمل كله (الخطوات والنجوم والاختبارات والعملي)؟ التفضيلات زي إخفاء الترحيب والصوت هتفضل.')) return;
      prog.done = {}; prog.stars = {}; prog.quiz = {}; prog.order = {}; prog.practical = {}; save();
      $('#lab-progress-modal')?.classList.add('lab-hidden');
      toast('تم تصفير التقدم');
      if (cur) openExp(cur.id); else renderHome();
    });
    $('#lab-unit-convert')?.addEventListener('click', () => {
      const v = parseFloat($('#lab-unit-value').value);
      const res = convertUnit(+$('#lab-unit-from').value, v);
      $('#lab-unit-result').textContent = res
        ? `${v} ${res.from} = ${sci(res.value)} ${res.to}` : 'اكتب قيمة رقمية.';
    });
  }

  /* ================= experiment view ================= */
  function videoHtml(e) {
    if (!e.video) {
      return '<div class="card"><strong>فيديو الشرح:</strong> لا يوجد فيديو شرح في صفحات مينا لهذه التجربة بعد. استخدم المحاكاة الداخلية والمعمل الحر في الصفحة دي.</div>';
    }
    return `<div class="card" id="lab-video-box"><strong>فيديو الشرح:</strong>
      ${e.videoNote ? `<span class="meta">${escapeHtml(e.videoNote)}</span>` : ''}
      <div class="lab-video-embed"><iframe src="https://www.youtube-nocookie.com/embed/${escapeHtml(e.video)}" title="فيديو شرح تجربة ${escapeHtml(e.title)}" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe></div>
      <p><a href="https://www.youtube.com/watch?v=${escapeHtml(e.video)}" target="_blank" rel="noopener">شاهد على يوتيوب ↗</a>
      ${e.videoAlt ? ` · <a href="https://www.youtube.com/watch?v=${escapeHtml(e.videoAlt)}" target="_blank" rel="noopener">بديل عربي — حل تمرين مسعر حراري ↗</a>` : ''}</p></div>`;
  }

  function openExp(id, mode) {
    cur = EXPS.find((e) => e.id === id) || EXPS[0];
    stepIdx = 0; viewedSteps = new Set([0]);
    labRows = []; labStepN = 0; labParams = {}; lastResultText = '';
    cur.freelab.params.forEach((p) => { labParams[p.key] = p.def; });
    clearInterval(quizTimer); quizTimer = null;
    setHash(`?exp=${cur.id}${mode ? `&mode=${mode}` : ''}`);
    store.recordLast({ kind: 'lab', title: `معمل: ${cur.title}`, href: `#/lab?exp=${cur.id}` });

    view.innerHTML = `
    <button class="btn small" type="button" id="lab-back">← فهرس التجارب</button>
    ${toolbarHtml()}
    <div class="section-head"><h2>${escapeHtml(cur.title)}</h2>
      <span class="lab-stars lab-stars-big" id="lab-exp-stars" title="نجوم التجربة">${starsHtml(expStars(prog, cur.id))}</span></div>
    <p class="meta">${escapeHtml(cur.section)} · التجربة ${cur.num} · <span dir="ltr">${escapeHtml(cur.en)}</span></p>
    <p>الناتج: <strong>${escapeHtml(cur.result)}</strong></p>

    <section class="card lab-banner" aria-label="بانر التجربة وبطاقة الشرح">
      ${cur.diagram ? `<img class="lab-banner-img" src="${escapeHtml(cur.diagram)}" alt="شكل تجربة ${escapeHtml(cur.title)}" onerror="this.remove()">` : ''}
      <div>
        <p class="meta">بطاقة الشرح</p>
        <div class="lab-law" dir="ltr">${escapeHtml(cur.law || '')}</div>
        <p>${escapeHtml(cur.orderTips?.what || '')}</p>
        <p><strong>الأهداف:</strong> ${escapeHtml((cur.objectives || []).join(' '))}</p>
        <p><strong>الأدوات:</strong> ${escapeHtml((cur.tools || []).join('، '))}</p>
      </div>
    </section>

    <div class="chips lab-actions">
      <button class="btn small" type="button" id="lab-btn-theory">✎ الاختبار النظري (10 أسئلة)</button>
      <button class="btn small" type="button" id="lab-btn-order">اختبار ترتيب الخطوات</button>
      <button class="btn small" type="button" id="lab-btn-practical">📐 العملي: قيس بنفسك</button>
      <a class="btn small" href="${driveView(PDF_FILES.electronic.id)}" target="_blank" rel="noopener">PDF إلكتروني — ${escapeHtml(PDF_FILES.electronic.name)}</a>
      <a class="btn small" href="${driveView(PDF_FILES.handwritten.id)}" target="_blank" rel="noopener">PDF بخط اليد — ${escapeHtml(PDF_FILES.handwritten.name)}</a>
      <a class="btn small" href="#/library?subject=physics1">كل ملفات المعمل</a>
      <button class="btn small" type="button" id="lab-btn-csv">تصدير القراءات Excel/CSV</button>
      <a class="btn small" href="https://t.me/Fanq5" target="_blank" rel="noopener">تيليجرام مينا @Fanq5</a>
      <button class="btn small" type="button" id="lab-btn-copy">انسخ لينك التجربة</button>
    </div>

    <div class="lab-progress-wrap">
      <div class="progress" role="progressbar" aria-label="تقدم الخطوات"><i id="lab-progress-fill"></i></div>
      <span class="meta" id="lab-progress-badge"></span>
    </div>
    <div class="lab-pills" id="lab-step-pills" role="tablist" aria-label="خطوات التجربة"></div>

    <div class="lab-stage">
      <div class="card lab-canvas-card">
        <canvas id="lab-sim-canvas" width="640" height="400" aria-label="محاكاة التجربة"></canvas>
        <div id="lab-stopwatch" class="lab-stopwatch lab-hidden">
          <span class="meta">ستوب ووتش</span>
          <span id="lab-sw-time" class="lab-sw-time">00:00.0</span>
          <button class="btn small" type="button" id="lab-sw-start">ابدأ</button>
          <button class="btn small" type="button" id="lab-sw-reset">تصفير</button>
        </div>
        <p class="meta" id="lab-canvas-caption"></p>
      </div>
      <article class="card" id="lab-step-body"></article>
    </div>
    <div class="lab-step-nav">
      <button class="btn" type="button" id="lab-btn-prev">السابق</button>
      <button class="btn primary" type="button" id="lab-btn-next">الخطوة التالية</button>
    </div>

    ${videoHtml(cur)}
    <section id="lab-freelab" class="lab-hidden"></section>
    <section id="lab-theory" class="lab-hidden"></section>
    <section id="lab-order" class="lab-hidden"></section>
    ${overlaysHtml()}`;

    bindCommon();
    $('#lab-back').addEventListener('click', () => { setHash(''); renderHome(); });
    $('#lab-btn-theory').addEventListener('click', startTheory);
    $('#lab-btn-order').addEventListener('click', startOrder);
    $('#lab-btn-practical').addEventListener('click', openPractical);
    $('#lab-btn-csv').addEventListener('click', exportCsv);
    $('#lab-btn-copy').addEventListener('click', copyLink);
    $('#lab-btn-prev').addEventListener('click', () => { goStep(stepIdx - 1); beep(true); });
    $('#lab-btn-next').addEventListener('click', () => {
      if (stepIdx === cur.steps.length - 1) { markDone(); return; }
      goStep(stepIdx + 1); beep(true);
    });
    $('#lab-sw-start').addEventListener('click', toggleStopwatch);
    $('#lab-sw-reset').addEventListener('click', stopwatchReset);
    stopwatchReset();
    renderPills(); renderStep();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (mode === 'theory') startTheory();
    else if (mode === 'practical') openPractical();
  }

  function copyLink() {
    if (!cur) return;
    const url = `${location.href.split('#')[0]}#/lab?exp=${cur.id}`;
    const done = () => toast('اتنسخ لينك التجربة — ابعته لأي حد');
    const fallback = () => {
      try {
        const ta = document.createElement('textarea');
        ta.value = url; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        if (ok) done(); else toast(`النسخ مش متاح هنا — اللينك: ${url}`, true);
      } catch { toast(`النسخ مش متاح هنا — اللينك: ${url}`, true); }
    };
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(url).then(done, fallback);
    else fallback();
  }

  /* ----- steps ----- */
  function renderPills() {
    $('#lab-step-pills').innerHTML = cur.steps.map((s, i) =>
      `<button class="lab-pill ${i === stepIdx ? 'active' : ''} ${viewedSteps.has(i) && i !== stepIdx ? 'done' : ''}" data-i="${i}" role="tab" aria-selected="${i === stepIdx}">
        <span class="lab-p-num">${i + 1}</span>${escapeHtml(s.title)}</button>`).join('');
    $$('.lab-pill').forEach((p) => p.addEventListener('click', () => goStep(+p.dataset.i)));
  }
  function goStep(i) {
    stepIdx = Math.max(0, Math.min(cur.steps.length - 1, i));
    viewedSteps.add(stepIdx);
    renderPills(); renderStep();
    $('.lab-pill.active')?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }
  function markDone() {
    if (!prog.done[cur.id]) {
      prog.done[cur.id] = true; save();
      toast(`أحسنت — أكملت تجربة «${cur.title}»`); beep(true);
    }
    const el = $('#lab-exp-stars'); if (el) el.textContent = starsHtml(expStars(prog, cur.id));
  }
  function captionFor(s) {
    const map = {
      pendulum: { measure: 'الخيط من نقطة التعليق لمركز الكرة — قيسه بالمسطرة', swing: 'الكرة بتتأرجح على قوس صغير (حوالي 10°)' },
      hooke: { idle: 'النابض من غير أوزان — قيس طوله الأصلي', stretch: 'النابض بيستطيل مع الوزن المعلق' },
      viscosity: { fill: 'أسطوانة الجليسرين والعلامتان على بعد 50 سم', fall: 'الكرة بتسقط بسرعتها الحدية بين العلامتين' },
      airtrack: { level: 'المسار أفقي — المنزلق ما يتحركش لوحده', slide: 'المنزلق بينزلق على طبقة الهوا من غير احتكاك' },
      joule: { idle: 'المسعر والمقاومة والدايرة الكهربية', heat: 'درجة حرارة الميه بتزيد مع الوقت' },
      specific: { idle: 'المعدن والمسعر قبل الخلط', steam: 'المعدن بيتسخن بالبخار', mix: 'المعدن في المسعر — الحرارة بتتنقل للميه' },
      boyle: { piston: 'الأسطوانة واليد والعدّاد — لف اليد يغيّر الحجم' },
      expansion: { rod: 'قضيب النحاس والترمومتر والعداد العقربي', steam: 'البخار بيسخّن القضيب فيتمدد', cool: 'القضيب بيبرد والعداد بيسجل الانكماش' },
      latent: { idle: 'المسعر والميه الدافية والثلج', melt: 'الثلج بيسيح والحرارة بتتثبت عند الاتزان' },
    };
    return map[cur.id]?.[s.anim || 'idle'] || 'محاكاة توضيحية للتجربة';
  }
  function renderStep() {
    const s = cur.steps[stepIdx]; const n = cur.steps.length;
    $('#lab-progress-fill').style.width = `${(stepIdx + 1) / n * 100}%`;
    $('#lab-progress-badge').textContent = `المرحلة ${stepIdx + 1} من ${n}`;
    $('#lab-btn-prev').disabled = stepIdx === 0;
    $('#lab-btn-next').textContent = stepIdx === n - 1 ? 'إنهاء التجربة' : `الخطوة التالية: ${cur.steps[stepIdx + 1].title}`;
    $('#lab-stopwatch').classList.toggle('lab-hidden', s.kind !== 'timing');
    const tag = { intro: 'الهدف والقانون', measure: 'قياس', action: 'خطوة عملية', timing: 'توقيت', calc: 'الحسابات' }[s.kind] || 'خطوة';
    let h = `<span class="chip lab-on">${tag}</span><h3>${escapeHtml(s.title)}</h3><p>${escapeHtml(s.body)}</p>`;
    if (s.kind === 'intro') {
      h += `<h4>الأهداف</h4><ul>${cur.objectives.map((o) => `<li>${escapeHtml(o)}</li>`).join('')}</ul>`;
      h += `<div class="lab-law" dir="ltr">${escapeHtml(cur.law)}</div>`;
      h += `<h4>الرموز والوحدات</h4><div class="lab-table-wrap"><table class="lab-table"><tr><th>الرمز</th><th>المعنى</th><th>الوحدة</th></tr>${
        cur.symbols.map((y) => `<tr><td>${escapeHtml(y.s)}</td><td>${escapeHtml(y.d)}</td><td>${escapeHtml(y.u)}</td></tr>`).join('')}</table></div>`;
      h += `<h4>الأدوات</h4><ul>${cur.tools.map((t) => `<li>${escapeHtml(t)}</li>`).join('')}</ul>`;
      if (cur.diagram) h += `<img class="lab-diagram" src="${escapeHtml(cur.diagram)}" alt="شكل تجربة ${escapeHtml(cur.title)}" onerror="this.remove()"><p class="meta">شكل التجربة (من صفحات مينا)</p>`;
    }
    if (s.kind === 'calc' && s.table) {
      h += `<div class="lab-table-wrap"><table class="lab-table"><tr>${s.table.cols.map((c) => `<th>${escapeHtml(c)}</th>`).join('')}</tr>${
        Array.from({ length: s.table.rows }, () => `<tr>${s.table.cols.map(() => '<td>&nbsp;</td>').join('')}</tr>`).join('')}</table></div>`;
      h += '<div class="empty">الرسم البياني المطلوب موضح في الشرح فوق — ارسمه من قراءاتك، والميل هو اللي بيطلع النتيجة.</div>';
    }
    if (s.kind === 'freelab') {
      h += '<p><button class="btn primary small" type="button" id="lab-step-practical">افتح العملي: قيس بنفسك</button></p>';
    }
    $('#lab-step-body').innerHTML = h;
    $('#lab-step-practical')?.addEventListener('click', openPractical);
    $('#lab-canvas-caption').textContent = captionFor(s);
    startAnim();
  }

  /* ----- stopwatch ----- */
  function swRender() {
    const el = $('#lab-sw-time'); if (!el) return;
    const t = swElapsed + (swRunning ? Date.now() - swStart : 0);
    const m = Math.floor(t / 60000); const s = Math.floor(t / 1000) % 60; const d = Math.floor(t / 100) % 10;
    el.textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${d}`;
  }
  function stopwatchReset() {
    swElapsed = 0; swRunning = false; clearInterval(swTimer);
    const b = $('#lab-sw-start'); if (b) b.textContent = 'ابدأ';
    swRender();
  }
  function toggleStopwatch() {
    if (swRunning) {
      swElapsed += Date.now() - swStart; swRunning = false; clearInterval(swTimer);
      $('#lab-sw-start').textContent = 'ابدأ';
    } else {
      swStart = Date.now(); swRunning = true; swTimer = setInterval(swRender, 100);
      $('#lab-sw-start').textContent = 'إيقاف';
    }
    swRender();
  }

  /* ----- Canvas simulation (scenes ported from lab.js) ----- */
  function palette() {
    return document.documentElement.getAttribute('data-theme') === 'dark'
      ? { bg: '#191930', ink: '#f2f2fa', soft: '#b9b9d6', emer: '#2dd4bf', gold: '#c9a86a', line: '#2c2c4e', water: '#2c5f7a', metal: '#8a94a0' }
      : { bg: '#faf5ec', ink: '#1f2a24', soft: '#5a6a60', emer: '#0c3b2e', gold: '#b08d57', line: '#d9c9a8', water: '#cfe3ea', metal: '#7a8288' };
  }
  function stopAnim() { if (rafId) { cancelAnimationFrame(rafId); rafId = null; } }
  function startAnim() {
    stopAnim(); animT0 = Date.now();
    const cv = $('#lab-sim-canvas'); if (!cv || !cur) return;
    const ctx = cv.getContext('2d'); if (!ctx) return;
    const draw = () => {
      if (!document.body.contains(cv)) { rafId = null; return; }
      const t = (Date.now() - animT0) / 1000;
      drawScene(ctx, cv.width, cv.height, t, cur.steps[stepIdx]);
      rafId = requestAnimationFrame(draw);
    };
    draw();
  }
  function drawScene(ctx, W, H, t, s) {
    const P = palette();
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = P.bg; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = P.ink; ctx.fillStyle = P.ink; ctx.lineWidth = 2;
    ctx.font = '14px Tajawal, sans-serif'; ctx.textAlign = 'center';
    ({ pendulum: drawPendulum, hooke: drawHooke, viscosity: drawViscosity, airtrack: drawAirTrack,
      joule: drawJoule, specific: drawSpecific, boyle: drawBoyle, expansion: drawExpansion,
      latent: drawLatent }[cur.id] || (() => {}))(ctx, W, H, t, s, P);
  }
  function label(ctx, txt, x, y, color){ ctx.fillStyle = color||'#5a6a60'; ctx.font='13px Tajawal, sans-serif'; ctx.textAlign='center'; ctx.fillText(txt, x, y); }

  function drawPendulum(ctx, W, H, t, s, P){
    const Lcm = labParams.L || 40;
    const pxLen = 110 + (Lcm-20)/80*150;
    const T = 2*Math.PI*Math.sqrt((Lcm/100)/9.81);
    const ang = (s.anim==='swing') ? (10*Math.PI/180)*Math.sin(2*Math.PI*t/T) : 0;
    const px = 300, py = 46;
    /* stand */
    ctx.strokeStyle=P.ink; ctx.lineWidth=5;
    ctx.beginPath(); ctx.moveTo(90,60); ctx.lineTo(90,360); ctx.moveTo(90,60); ctx.lineTo(360,60); ctx.moveTo(60,360); ctx.lineTo(180,360); ctx.stroke();
    /* string + bob */
    const bx = px + pxLen*Math.sin(ang), by = py + pxLen*Math.cos(ang);
    ctx.strokeStyle=P.gold; ctx.lineWidth=2;
    ctx.beginPath(); ctx.moveTo(px,py); ctx.lineTo(bx,by); ctx.stroke();
    /* vertical dashed */
    ctx.setLineDash([5,4]); ctx.strokeStyle=P.soft; ctx.lineWidth=1.5;
    ctx.beginPath(); ctx.moveTo(px,py); ctx.lineTo(px,py+pxLen+40); ctx.stroke(); ctx.setLineDash([]);
    /* swing arc */
    ctx.strokeStyle=P.emer; ctx.lineWidth=1.5; ctx.setLineDash([6,4]);
    ctx.beginPath(); ctx.arc(px, py, pxLen, Math.PI/2-0.2, Math.PI/2+0.2); ctx.stroke(); ctx.setLineDash([]);
    /* bob */
    ctx.fillStyle=P.gold; ctx.beginPath(); ctx.arc(bx,by,20,0,7); ctx.fill();
    ctx.strokeStyle=P.ink; ctx.lineWidth=2; ctx.beginPath(); ctx.arc(bx,by,20,0,7); ctx.stroke();
    label(ctx, 'L = '+Lcm+' cm', (px+bx)/2+58, (py+by)/2, P.emer);
    label(ctx, 'θ ≈ 10°', px+52, py+42, P.emer);
    label(ctx, 'T = '+fmt(T,2)+' s', 520, 340, P.ink);
  }
  function drawHooke(ctx, W, H, t, s, P){
    const m = labParams.m || 20;
    const dx = m*9.81/1000/20*1000; /* mm, k=20 N/m */
    const topY=60, baseLen=90, len = baseLen + dx*0.9;
    ctx.strokeStyle=P.ink; ctx.lineWidth=5;
    ctx.beginPath(); ctx.moveTo(150,60); ctx.lineTo(150,360); ctx.moveTo(150,60); ctx.lineTo(430,60); ctx.moveTo(120,360); ctx.lineTo(260,360); ctx.stroke();
    /* spring coil */
    ctx.strokeStyle=P.emer; ctx.lineWidth=2.5; ctx.beginPath();
    let x=300, y=topY; ctx.moveTo(x,y);
    const coils=9, seg=len/coils;
    for(let i=0;i<coils;i++){ ctx.lineTo(x-26, y+seg*(i+0.5)); ctx.lineTo(x+26, y+seg*(i+1)); }
    ctx.stroke();
    /* mass */
    const my = topY+len+14;
    ctx.fillStyle=P.gold; ctx.fillRect(x-34, my, 68, 34);
    ctx.strokeStyle=P.ink; ctx.lineWidth=2; ctx.strokeRect(x-34, my, 68, 34);
    label(ctx, 'm = '+m+' g', x, my+54, P.ink);
    /* ruler */
    ctx.strokeStyle=P.soft; ctx.lineWidth=1.5; ctx.beginPath(); ctx.moveTo(500,60); ctx.lineTo(500,360); ctx.stroke();
    for(let i=0;i<=10;i++){ const ry=60+i*30; ctx.beginPath(); ctx.moveTo(500,ry); ctx.lineTo(500+(i%5===0?14:8),ry); ctx.stroke(); }
    label(ctx, 'Δx = '+fmt(dx,1)+' mm', 480, 40, P.emer);
  }
  function drawViscosity(ctx, W, H, t, s, P){
    const r = labParams.r || 2;
    const v0 = (2/9)*9.81*(7800-1260)*Math.pow(r/1000,2)/1.49;
    const fallT = 0.5/Math.max(v0,0.001);
    /* cylinder */
    ctx.strokeStyle=P.ink; ctx.lineWidth=3; ctx.strokeRect(230,50,180,300);
    ctx.fillStyle=P.water; ctx.fillRect(233,53,174,294);
    /* marks */
    const y1=110, y2=280;
    ctx.strokeStyle=P.danger||'#9c3b2e'; ctx.lineWidth=3;
    ctx.beginPath(); ctx.moveTo(220,y1); ctx.lineTo(420,y1); ctx.moveTo(220,y2); ctx.lineTo(420,y2); ctx.stroke();
    label(ctx, 'علامة 1', 470, y1+5, P.ink); label(ctx, 'علامة 2', 470, y2+5, P.ink);
    label(ctx, 'L = 50 cm', 470, 200, P.emer);
    /* ball */
    let by;
    if(s.anim==='fall'){ const ph=(t% (fallT+1.5)); by = ph<fallT ? 60 + (ph/fallT)*270 : 330; }
    else by = 75;
    ctx.fillStyle=P.emer; ctx.beginPath(); ctx.arc(320, by, 10+r*1.2, 0, 7); ctx.fill();
    ctx.strokeStyle=P.ink; ctx.lineWidth=1.5; ctx.beginPath(); ctx.arc(320, by, 10+r*1.2, 0, 7); ctx.stroke();
    label(ctx, 'v₀ = '+sci(v0)+' m/s', 320, 385, P.ink);
    label(ctx, 'r = '+r+' mm', 120, 200, P.ink);
  }
  function drawAirTrack(ctx, W, H, t, s, P){
    const h = labParams.h || 5;
    const ang = Math.atan2(h, 100)*0.9;
    const cx=320, cy=210;
    ctx.save(); ctx.translate(cx,cy); ctx.rotate(-ang);
    /* rail */
    ctx.strokeStyle=P.ink; ctx.lineWidth=6; ctx.beginPath(); ctx.moveTo(-260,0); ctx.lineTo(260,0); ctx.stroke();
    ctx.strokeStyle=P.gold; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(-260,10); ctx.lineTo(260,10); ctx.stroke();
    /* photogate */
    ctx.strokeStyle=P.emer; ctx.lineWidth=3; ctx.beginPath(); ctx.moveTo(150,-34); ctx.lineTo(150,10); ctx.stroke();
    label(ctx,'بوابة ضوئية',150,-44,P.emer);
    /* glider */
    let gx;
    if(s.anim==='slide'){ const ph=(t%4); gx = -240 + (ph/4)*380; if(gx>140) gx=140; }
    else gx = -200;
    ctx.fillStyle=P.gold; ctx.fillRect(gx-34,-26,68,22);
    ctx.strokeStyle=P.ink; ctx.lineWidth=2; ctx.strokeRect(gx-34,-26,68,22);
    ctx.fillStyle=P.ink; ctx.fillRect(gx-2,-40,4,14); /* thin flag */
    ctx.restore();
    /* block under right end */
    ctx.fillStyle=P.emer; ctx.fillRect(520, 300, 60, 60);
    label(ctx,'بلوك h = '+h+' cm', 550, 385, P.ink);
    label(ctx,'المسافة للبوابة = 1 m', 320, 40, P.soft);
  }
  function drawJoule(ctx, W, H, t, s, P){
    /* calorimeter */
    ctx.strokeStyle=P.ink; ctx.lineWidth=3; ctx.strokeRect(230,150,180,170);
    ctx.fillStyle=P.water; ctx.fillRect(233,190,174,127);
    /* coil */
    ctx.strokeStyle=P.emer; ctx.lineWidth=3; ctx.beginPath();
    for(let i=0;i<4;i++){ ctx.moveTo(270+i*30, 320); ctx.lineTo(270+i*30, 260); }
    ctx.stroke();
    /* thermometer */
    const dT = s.anim==='heat' ? Math.min(12, Math.floor(t/2)+1) : 0;
    ctx.strokeStyle=P.ink; ctx.lineWidth=2; ctx.strokeRect(470,90,26,180);
    ctx.fillStyle='#c0392b'; const mh = 10+dT*11; ctx.fillRect(473, 267-mh, 20, mh);
    label(ctx,'T = '+(20+dT)+' °C', 483, 300, P.ink);
    /* power supply + meters */
    ctx.strokeStyle=P.ink; ctx.lineWidth=2; ctx.strokeRect(60,90,110,60); label(ctx,'باور سبلاي',115,125,P.ink);
    ctx.strokeRect(60,180,110,50); label(ctx,'أميتر I',115,210,P.ink);
    ctx.strokeRect(60,250,110,50); label(ctx,'فولتميتر V',115,280,P.ink);
    /* wires */
    ctx.strokeStyle=P.gold; ctx.beginPath(); ctx.moveTo(170,120); ctx.lineTo(230,120); ctx.lineTo(230,180); ctx.stroke();
    label(ctx,'المسعر — الميه بتسخن', 320, 350, P.soft);
    label(ctx,'التيار ≈ 1.5 A', 115, 330, P.emer);
  }
  function drawSpecific(ctx, W, H, t, s, P){
    /* steam chamber */
    ctx.strokeStyle=P.ink; ctx.lineWidth=3; ctx.strokeRect(60,120,180,140);
    label(ctx,'حجرة التسخين (بخار)', 150, 100, P.ink);
    const bob = (s.anim==='mix') ? 1 : 0;
    const mx = bob ? 420 : 150, my = bob ? 230 : 180;
    ctx.fillStyle=P.gold; ctx.fillRect(mx-22, my-18, 44, 36);
    ctx.strokeStyle=P.ink; ctx.lineWidth=2; ctx.strokeRect(mx-22, my-18, 44, 36);
    label(ctx,'المعدن', mx, my+34, P.ink);
    if(s.anim==='steam'){
      ctx.fillStyle='rgba(150,160,170,.5)';
      for(let i=0;i<3;i++){ const yy=120-((t*30+i*22)%60); ctx.beginPath(); ctx.arc(120+i*30, yy, 10, 0, 7); ctx.fill(); }
    }
    /* calorimeter */
    ctx.strokeStyle=P.ink; ctx.lineWidth=3; ctx.strokeRect(360,180,180,140);
    ctx.fillStyle=P.water; ctx.fillRect(363,220,174,97);
    label(ctx,'المسعر + ميه باردة', 450, 350, P.soft);
    /* thermometer */
    ctx.strokeStyle=P.ink; ctx.lineWidth=2; ctx.strokeRect(570,90,24,180);
    const tf = s.anim==='mix' ? 28+Math.sin(Math.min(t,4))*2 : 20;
    ctx.fillStyle='#c0392b'; ctx.fillRect(573, 267-(tf-10)*8, 18, (tf-10)*8);
    label(ctx,'Tf ≈ '+fmt(tf,0)+' °C', 582, 300, P.ink);
  }
  function drawBoyle(ctx, W, H, t, s, P){
    const Lcm = labParams.L || 20;
    const V = Math.PI*Math.pow(0.024,2)*(Lcm/100);
    const V0 = Math.PI*Math.pow(0.024,2)*0.20;
    const n = 1e5*V0/(8.31*300);
    const Pr = n*8.31*300/V;
    /* cylinder */
    const topY = 340 - Lcm*8;
    ctx.strokeStyle=P.ink; ctx.lineWidth=3; ctx.strokeRect(220, topY, 160, 340-topY);
    ctx.fillStyle=P.water; ctx.fillRect(223, topY+3, 154, 340-topY-3);
    /* piston */
    ctx.fillStyle=P.metal; ctx.fillRect(210, topY-16, 180, 16);
    ctx.strokeStyle=P.ink; ctx.lineWidth=2; ctx.strokeRect(210, topY-16, 180, 16);
    ctx.beginPath(); ctx.moveTo(300, topY-16); ctx.lineTo(300, topY-60); ctx.stroke();
    label(ctx,'L = '+Lcm+' cm', 300, topY-72, P.emer);
    label(ctx,'r = 2.4 cm', 300, 385, P.soft);
    /* gauge */
    ctx.strokeStyle=P.ink; ctx.lineWidth=2.5; ctx.beginPath(); ctx.arc(500,110,52,0,7); ctx.stroke();
    const ga = -Math.PI*0.75 + ((Pr-1e5)/1e5)*Math.PI*1.5;
    ctx.strokeStyle=P.emer; ctx.lineWidth=3; ctx.beginPath(); ctx.moveTo(500,110);
    ctx.lineTo(500+42*Math.cos(ga), 110+42*Math.sin(ga)); ctx.stroke();
    label(ctx,'العدّاد', 500, 185, P.ink);
    label(ctx,'P = '+sci(Pr)+' Pa', 500, 215, P.emer);
    label(ctx,'Pgauge = '+sci(Pr-1e5)+' Pa', 500, 238, P.soft);
  }
  function drawExpansion(ctx, W, H, t, s, P){
    const L0 = labParams.L0 || 1;
    const dT = s.anim==='cool' ? 25-Math.min(25, Math.floor(t/1.5)*5) : (s.anim==='steam'? 25 : 0);
    const dL = 17e-6*L0*Math.max(dT,0)*1000; /* mm */
    /* rod */
    ctx.strokeStyle=P.ink; ctx.lineWidth=10; ctx.beginPath(); ctx.moveTo(90,220); ctx.lineTo(90+380,220); ctx.stroke();
    ctx.strokeStyle=P.gold; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(90,220); ctx.lineTo(90+380+Math.min(dL*4,40),220); ctx.stroke();
    label(ctx,'قضيب نحاس L₀ = '+L0+' m', 280, 260, P.ink);
    if(s.anim==='steam'){
      ctx.fillStyle='rgba(150,160,170,.45)';
      for(let i=0;i<4;i++){ const yy=210-((t*26+i*18)%52); ctx.beginPath(); ctx.arc(160+i*70, yy, 9, 0, 7); ctx.fill(); }
      label(ctx,'بخار — التسخين', 280, 60, P.soft);
    }
    /* dial gauge */
    ctx.strokeStyle=P.ink; ctx.lineWidth=2.5; ctx.beginPath(); ctx.arc(520,150,54,0,7); ctx.stroke();
    const ga = -Math.PI*0.75 + Math.min(dL/0.5,1)*Math.PI*1.5;
    ctx.strokeStyle=P.emer; ctx.lineWidth=3; ctx.beginPath(); ctx.moveTo(520,150);
    ctx.lineTo(520+44*Math.cos(ga), 150+44*Math.sin(ga)); ctx.stroke();
    label(ctx,'العداد العقربي', 520, 230, P.ink);
    label(ctx,'ΔL = '+fmt(dL,3)+' mm', 520, 255, P.emer);
    /* thermometer */
    ctx.strokeStyle=P.ink; ctx.lineWidth=2; ctx.strokeRect(60,90,24,180);
    ctx.fillStyle='#c0392b'; ctx.fillRect(63, 267-Math.max(dT,0)*6, 18, Math.max(dT,0)*6);
    label(ctx,'ΔT = '+Math.max(dT,0)+' °C', 72, 300, P.ink);
  }
  function drawLatent(ctx, W, H, t, s, P){
    /* calorimeter */
    ctx.strokeStyle=P.ink; ctx.lineWidth=3; ctx.strokeRect(200,150,220,170);
    ctx.fillStyle=P.water; ctx.fillRect(203,200,214,117);
    /* ice cubes melting */
    const melt = s.anim==='melt' ? Math.min(1, t/6) : 0;
    const sz = 26*(1-melt*0.55);
    ctx.fillStyle='#eef4f6'; ctx.strokeStyle=P.ink; ctx.lineWidth=1.5;
    [[250,250],[300,255],[350,248]].forEach(([x,y])=>{ ctx.fillRect(x-sz/2,y-sz/2,sz,sz); ctx.strokeRect(x-sz/2,y-sz/2,sz,sz); });
    /* stirrer */
    ctx.strokeStyle=P.gold; ctx.lineWidth=3; ctx.beginPath(); ctx.moveTo(420,120); ctx.lineTo(420,220); ctx.stroke();
    /* thermometer */
    ctx.strokeStyle=P.ink; ctx.lineWidth=2; ctx.strokeRect(480,90,24,180);
    const Tf = s.anim==='melt' ? 40-(40-12)*melt : 40;
    ctx.fillStyle='#c0392b'; ctx.fillRect(483, 267-(Tf)*4.5, 18, Tf*4.5);
    label(ctx,'Tf ≈ '+fmt(Tf,0)+' °C', 492, 300, P.ink);
    label(ctx,'ثلج عند 0°C بيسيح في ميه دافية', 310, 350, P.soft);
    label(ctx,'الذوبان: '+Math.round(melt*100)+'٪', 310, 60, P.emer);
  }

  /* ================= practical: free lab ================= */
  function openPractical() {
    if (!cur) { openExp(firstTargetExp().id, 'practical'); return; }
    $('#lab-theory')?.classList.add('lab-hidden');
    $('#lab-order')?.classList.add('lab-hidden');
    const box = $('#lab-freelab');
    box.classList.remove('lab-hidden');
    renderFreelab();
    box.scrollIntoView({ behavior: 'smooth' });
  }

  function renderFreelab() {
    const f = cur.freelab;
    $('#lab-freelab').innerHTML = `
    <div class="section-head"><h2>📐 المعمل الحر — قيس بنفسك</h2></div>
    <p class="meta">${escapeHtml(f.note || '')}</p>
    <div class="lab-grid">
      <div class="card">
        <h3>ضبط القيم</h3>
        <div id="lab-params">${f.params.map((p) => `
          <div class="lab-param" data-key="${p.key}">
            <label>${escapeHtml(p.label)} <output>${labParams[p.key]} ${escapeHtml(p.unit)}</output></label>
            <input type="range" min="${p.min}" max="${p.max}" step="${p.step}" value="${labParams[p.key]}" aria-label="${escapeHtml(p.label)}">
            <div class="lab-p-btns">
              <button class="btn small" type="button" data-d="${-p.step * 5}">−${p.step * 5}</button>
              <button class="btn small" type="button" data-d="${-p.step}">−${p.step}</button>
              <button class="btn small" type="button" data-d="${p.step}">+${p.step}</button>
              <button class="btn small" type="button" data-d="${p.step * 5}">+${p.step * 5}</button>
            </div>
          </div>`).join('')}</div>
        <div class="lab-card-actions">
          <button class="btn primary" type="button" id="lab-measure">قيس وسجّل</button>
          <button class="btn small" type="button" id="lab-clear">مسح الجدول</button>
        </div>
        <div id="lab-reading" class="lab-reading"></div>
      </div>
      <div class="card">
        <h3>ورقة الإجابة</h3>
        <div class="lab-answer-fields">${f.fields.map((fl, i) =>
          `<label>${escapeHtml(fl)}<input type="number" step="any" data-i="${i}" placeholder="اكتب القيمة"></label>`).join('')}</div>
        <button class="btn small" type="button" id="lab-check">تحقق من إجاباتي</button>
        <p id="lab-check-msg" class="lab-check-msg" role="status"></p>
        <h3>جدول القراءات</h3>
        <div class="lab-table-wrap"><table class="lab-table" id="lab-readings-table"></table></div>
        <div class="lab-card-actions">
          <button class="btn primary" type="button" id="lab-calc">احسب النتيجة</button>
          <button class="btn small" type="button" id="lab-export">تنزيل جدول القراءات CSV</button>
        </div>
        <div id="lab-result" class="lab-result"></div>
        <h3>الرسم البياني وخط أفضل مطابقة</h3>
        <canvas id="lab-graph" class="lab-graph" width="640" height="380" aria-label="رسم بياني لقراءات العملي"></canvas>
        <p class="meta" id="lab-graph-note">خد قراءتين أو أكتر عشان يظهر الرسم وخط أفضل مطابقة والميل والثابت.</p>
      </div>
    </div>`;

    $$('.lab-param').forEach((el) => {
      const key = el.dataset.key;
      const p = f.params.find((x) => x.key === key);
      el.querySelector('input[type=range]').addEventListener('input', (ev) => {
        labParams[key] = +ev.target.value;
        el.querySelector('output').textContent = `${labParams[key]} ${p.unit}`;
        $('#lab-reading').textContent = '';
      });
      el.querySelectorAll('.lab-p-btns button').forEach((b) => b.addEventListener('click', () => {
        let v = labParams[key] + (+b.dataset.d);
        v = Math.max(p.min, Math.min(p.max, v));
        v = Math.round(v / p.step) * p.step;
        labParams[key] = +v.toFixed(6);
        el.querySelector('input[type=range]').value = labParams[key];
        el.querySelector('output').textContent = `${labParams[key]} ${p.unit}`;
        $('#lab-reading').textContent = '';
      }));
    });
    $('#lab-measure').addEventListener('click', () => {
      labStepN++;
      const res = MODELS[cur.id](labParams, labStepN);
      labRows.push(res.reading);
      $('#lab-reading').innerHTML = `<strong>القراءة:</strong> ${escapeHtml(res.display)}`;
      renderReadingsTable(); drawLabGraph(); beep(true);
    });
    $('#lab-clear').addEventListener('click', () => {
      labRows = []; labStepN = 0; lastResultText = '';
      renderReadingsTable(); drawLabGraph();
      $('#lab-result').innerHTML = ''; $('#lab-reading').textContent = '';
    });
    $('#lab-check').addEventListener('click', checkAnswers);
    $('#lab-calc').addEventListener('click', calcResult);
    $('#lab-export').addEventListener('click', exportCsv);
    renderReadingsTable(); drawLabGraph();
  }

  function renderReadingsTable() {
    const f = cur.freelab;
    let h = `<tr>${f.fields.map((c) => `<th>${escapeHtml(c)}</th>`).join('')}</tr>`;
    labRows.forEach((r) => { h += `<tr>${r.map((v) => `<td>${typeof v === 'number' ? sci(v) : escapeHtml(v)}</td>`).join('')}</tr>`; });
    if (!labRows.length) h += `<tr><td colspan="${f.fields.length}" class="meta">لسه مفيش قراءات — اظبط القيم ودوس «قيس وسجّل»</td></tr>`;
    $('#lab-readings-table').innerHTML = h;
  }

  function checkAnswers() {
    const msg = $('#lab-check-msg');
    if (!labRows.length) {
      msg.textContent = 'قيس الأول عشان يبقى عندك قراءة تتحقق منها.';
      msg.className = 'lab-check-msg bad'; return;
    }
    const last = labRows[labRows.length - 1];
    let ok = 0; let total = 0; const msgs = [];
    $$('.lab-answer-fields input').forEach((inp) => {
      const i = +inp.dataset.i; const v = parseFloat(inp.value);
      if (inp.value === '' || Number.isNaN(v)) return;
      total++;
      const tol = Math.max(Math.abs(last[i]) * 0.05, 1e-9);
      if (Math.abs(v - last[i]) <= tol) { ok++; inp.style.borderColor = 'var(--good)'; }
      else { inp.style.borderColor = 'var(--bad)'; msgs.push(`الخانة ${i + 1} قيمتها ${sci(last[i])}`); }
    });
    if (!total) { msg.textContent = 'اكتب قيمة واحدة على الأقل في ورقة الإجابة.'; msg.className = 'lab-check-msg bad'; return; }
    if (ok === total) { msg.textContent = `ممتاز — كل إجاباتك صحيحة (${ok}/${total}).`; msg.className = 'lab-check-msg ok'; beep(true); }
    else { msg.textContent = `صح ${ok} من ${total} — الصح: ${msgs.join('، ')}`; msg.className = 'lab-check-msg bad'; beep(false); }
  }

  function calcResult() {
    const el = $('#lab-result');
    const res = computeResult(cur, labRows, labParams);
    if (res.error) { el.textContent = res.error; return; }
    lastResultText = res.lines.join(' · ');
    el.innerHTML = res.lines.map((l) => `<div>${escapeHtml(l)}</div>`).join('');
    prog.practical[cur.id] = true; save();
    drawLabGraph(); beep(true);
  }

  function drawLabGraph() {
    const cv = $('#lab-graph'); if (!cv || !cur) return;
    const ctx = cv.getContext('2d'); if (!ctx) return;
    const W = cv.width; const H = cv.height;
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = dark ? '#191930' : '#fffdf7'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = dark ? '#2dd4bf' : '#0c3b2e';
    ctx.fillStyle = dark ? '#f2f2fa' : '#1f2a24';
    ctx.font = '15px Tajawal, sans-serif'; ctx.textAlign = 'center';
    const data = graphData(cur.id, labRows);
    if (!data) {
      ctx.fillText('خد قراءتين أو أكتر عشان يظهر الرسم البياني', W / 2, H / 2);
      const note = $('#lab-graph-note');
      if (note) note.textContent = 'خد قراءتين أو أكتر عشان يظهر الرسم وخط أفضل مطابقة والميل والثابت.';
      return;
    }
    const pad = { l: 72, r: 24, t: 28, b: 58 };
    let xmin = Math.min(...data.xs, 0); let xmax = Math.max(...data.xs);
    let ymin = Math.min(...data.ys, 0); let ymax = Math.max(...data.ys);
    if (xmax === xmin) xmax = xmin + 1;
    if (ymax === ymin) ymax = ymin + 1;
    const xpad = (xmax - xmin) * 0.08; const ypad = (ymax - ymin) * 0.12;
    xmin -= xpad; xmax += xpad; ymin -= ypad; ymax += ypad;
    const X = (v) => pad.l + (v - xmin) / (xmax - xmin) * (W - pad.l - pad.r);
    const Y = (v) => H - pad.b - (v - ymin) / (ymax - ymin) * (H - pad.t - pad.b);
    ctx.lineWidth = 1; ctx.strokeStyle = dark ? '#2c2c4e' : '#d9c9a8';
    for (let i = 0; i <= 4; i++) {
      const gx = pad.l + i * (W - pad.l - pad.r) / 4;
      const gy = pad.t + i * (H - pad.t - pad.b) / 4;
      ctx.beginPath(); ctx.moveTo(gx, pad.t); ctx.lineTo(gx, H - pad.b); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(pad.l, gy); ctx.lineTo(W - pad.r, gy); ctx.stroke();
    }
    ctx.strokeStyle = dark ? '#f2f2fa' : '#1f2a24'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(pad.l, pad.t); ctx.lineTo(pad.l, H - pad.b); ctx.lineTo(W - pad.r, H - pad.b); ctx.stroke();
    if (data.reg) {
      ctx.strokeStyle = '#b08d57'; ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(X(xmin), Y(data.reg.slope * xmin + data.reg.intercept));
      ctx.lineTo(X(xmax), Y(data.reg.slope * xmax + data.reg.intercept));
      ctx.stroke();
    }
    ctx.fillStyle = dark ? '#4ade80' : '#14503d';
    data.xs.forEach((x, i) => { ctx.beginPath(); ctx.arc(X(x), Y(data.ys[i]), 5, 0, Math.PI * 2); ctx.fill(); });
    ctx.fillStyle = dark ? '#f2f2fa' : '#1f2a24';
    ctx.fillText(cur.freelab.fields[data.axes[0]], W / 2, H - 18);
    ctx.save(); ctx.translate(20, H / 2); ctx.rotate(-Math.PI / 2);
    ctx.fillText(cur.freelab.fields[data.axes[1]], 0, 0); ctx.restore();
    ctx.textAlign = 'left'; ctx.fillText(sci(ymax), 8, pad.t + 4); ctx.fillText(sci(ymin), 8, H - pad.b);
    ctx.textAlign = 'right'; ctx.fillText(sci(xmax), W - pad.r, H - pad.b + 22);
    const note = $('#lab-graph-note');
    if (note) {
      note.textContent = data.reg
        ? `خط أفضل مطابقة: الميل = ${sci(data.reg.slope)} ، الثابت = ${sci(data.reg.intercept)} (الثابت التدريبي من الانحدار الخطي؛ حساب النتيجة الأساسي فوق يستخدم علاقة التجربة).`
        : 'القراءات متطابقة في المحور الأفقي؛ غيّر قيمة وقيس تاني عشان يطلع ميل.';
    }
  }

  function exportCsv() {
    if (!cur) { toast('افتح تجربة الأول', true); return; }
    if (!labRows.length) { toast('لسه مفيش قراءات للتصدير — قيس الأول', true); return; }
    const blob = new Blob([buildCsv(cur, labRows, lastResultText)], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `physics-lab-${cur.id}-readings.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast('اتنزّل جدول القراءات CSV — يفتح في Excel');
  }

  /* ================= theory: ordering + timed quiz ================= */
  const fmtClock = (sec) => {
    sec = Math.max(0, sec);
    return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
  };

  function startTheory() {
    if (!cur) { openExp(firstTargetExp().id, 'theory'); return; }
    $('#lab-freelab')?.classList.add('lab-hidden');
    startOrder(true);
    const box = $('#lab-theory');
    box.classList.remove('lab-hidden');
    quizAnswers = Array(cur.quiz.length).fill(null);
    quizSeconds = 15 * 60; quizSubmitted = false;
    const best = prog.quiz[cur.id] || 0;
    box.innerHTML = `
    <div class="section-head"><h2>✎ الاختبار النظري — ${escapeHtml(cur.title)}</h2>
      <span class="lab-quiz-timer" id="lab-quiz-timer" role="timer">${fmtClock(quizSeconds)}</span></div>
    <p class="meta" id="lab-quiz-count">${cur.quiz.length} أسئلة تدريبية · اختر إجابة لكل سؤال ثم سلّم${best ? ` · أفضل نتيجة سابقة: ${best}/10` : ''} · النجمة من 7/10</p>
    ${cur.quiz.map((q, qi) => `<div class="card lab-q" data-q="${qi}">
        <h3>${qi + 1}. ${escapeHtml(q.q)}</h3>
        ${q.opts.map((o, i) => `<label class="lab-choice"><input type="radio" name="lab-theory-q-${qi}" value="${i}"> <span>${escapeHtml(o)}</span></label>`).join('')}
        <div class="lab-why lab-hidden"></div>
      </div>`).join('')}
    <div class="lab-card-actions">
      <button class="btn primary" type="button" id="lab-quiz-submit">تسليم الاختبار النظري</button>
      <button class="btn small lab-hidden" type="button" id="lab-quiz-retry">إعادة الاختبار</button>
    </div>
    <p id="lab-quiz-result" class="lab-quiz-result" role="status"></p>`;
    $$('.lab-q input[type=radio]').forEach((inp) => inp.addEventListener('change', () => {
      quizAnswers[+inp.closest('.lab-q').dataset.q] = +inp.value;
    }));
    $('#lab-quiz-submit').addEventListener('click', () => submitTheory(false));
    $('#lab-quiz-retry').addEventListener('click', startTheory);
    clearInterval(quizTimer);
    quizTimer = setInterval(() => {
      quizSeconds--;
      const el = $('#lab-quiz-timer');
      if (el) {
        el.textContent = fmtClock(quizSeconds);
        el.classList.toggle('urgent', quizSeconds <= 60);
      }
      if (quizSeconds <= 0) { clearInterval(quizTimer); quizTimer = null; submitTheory(true); }
    }, 1000);
    box.scrollIntoView({ behavior: 'smooth' });
  }

  function submitTheory(auto) {
    if (quizSubmitted || !cur) return;
    quizSubmitted = true;
    clearInterval(quizTimer); quizTimer = null;
    let score = 0;
    cur.quiz.forEach((q, qi) => {
      const card = $(`.lab-q[data-q="${qi}"]`); if (!card) return;
      const chosen = quizAnswers[qi];
      const ok = chosen === q.a;
      if (ok) score++;
      card.querySelectorAll('.lab-choice').forEach((label, i) => {
        label.querySelector('input').disabled = true;
        if (i === q.a) label.classList.add('correct');
        if (i === chosen && !ok) label.classList.add('wrong');
      });
      const why = card.querySelector('.lab-why');
      why.innerHTML = `<strong>${ok ? 'إجابة صحيحة. ' : 'الإجابة الصحيحة مظللة بالأخضر. '}الشرح:</strong> ${escapeHtml(q.why)}`;
      why.classList.remove('lab-hidden');
    });
    prog.quiz[cur.id] = Math.max(prog.quiz[cur.id] || 0, score); save();
    const count = $('#lab-quiz-count'); if (count) count.textContent = 'انتهى الاختبار النظري';
    const res = $('#lab-quiz-result');
    if (res) {
      res.textContent = `${auto ? 'انتهى الوقت وتم التسليم تلقائياً. ' : ''}نتيجتك: ${score} / ${cur.quiz.length} — أفضل نتيجة: ${prog.quiz[cur.id]}/10 — `
        + (score >= 7 ? 'أخدت نجمة الاختبار النظري لهذه التجربة.' : 'جيب 7 من 10 أو أكتر عشان تاخد نجمة الاختبار.');
    }
    $('#lab-quiz-submit')?.classList.add('lab-hidden');
    $('#lab-quiz-retry')?.classList.remove('lab-hidden');
    const stars = $('#lab-exp-stars'); if (stars) stars.textContent = starsHtml(expStars(prog, cur.id));
    beep(score >= 7);
  }

  function startOrder(fromTheory) {
    if (!cur) { openExp(firstTargetExp().id, 'theory'); return; }
    if (!fromTheory) {
      $('#lab-freelab')?.classList.add('lab-hidden');
      $('#lab-theory')?.classList.add('lab-hidden');
    }
    const shuffled = [...cur.orderSteps];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    orderState = { next: 0, score: 0, shuffled };
    const box = $('#lab-order');
    box.classList.remove('lab-hidden');
    box.innerHTML = `
    <div class="section-head"><h2>اختبار ترتيب الخطوات — ${escapeHtml(cur.title)}</h2>
      <span class="meta" id="lab-order-score">0 / ${cur.orderSteps.length}</span></div>
    <p class="meta">اضغط على الخطوات بالترتيب الصحيح للتجربة — كل خطوة صحيحة بتزود نتيجتك.</p>
    <div class="lab-order-buttons" id="lab-order-buttons"></div>
    <div id="lab-order-explain" class="card lab-hidden">
      <div class="chips">
        <button class="btn small lab-explain-tab active" type="button" data-tab="what">اللي حصل</button>
        <button class="btn small lab-explain-tab" type="button" data-tab="trick">التريكة</button>
        <button class="btn small lab-explain-tab" type="button" data-tab="symbols">الرموز</button>
      </div>
      <p id="lab-explain-body"></p>
      <div class="lab-card-actions">
        <button class="btn small" type="button" id="lab-order-replay">شغّل التوضيح تاني</button>
        <button class="btn primary small" type="button" id="lab-order-done">فهمت — كمّل</button>
      </div>
    </div>`;
    renderOrderButtons();
    $$('.lab-explain-tab').forEach((t) => t.addEventListener('click', () => showExplainTab(t.dataset.tab)));
    $('#lab-order-replay').addEventListener('click', () => { startOrder(fromTheory); toast('اتلخبطت الخطوات من جديد — رتّبها تاني'); });
    $('#lab-order-done').addEventListener('click', () => { box.classList.add('lab-hidden'); toast('أحسنت — خلّصت اختبار الترتيب'); });
    if (!fromTheory) box.scrollIntoView({ behavior: 'smooth' });
  }

  function renderOrderButtons() {
    $('#lab-order-buttons').innerHTML = orderState.shuffled.map((s, i) =>
      `<button class="btn lab-order-btn" data-s="${escapeHtml(s)}" type="button">${i + 1}. ${escapeHtml(s)}</button>`).join('');
    $$('.lab-order-btn').forEach((b) => b.addEventListener('click', () => {
      if (b.dataset.s === cur.orderSteps[orderState.next]) {
        orderState.next++; orderState.score++;
        b.classList.add('done'); b.disabled = true;
        $('#lab-order-score').textContent = `${orderState.score} / ${cur.orderSteps.length}`;
        toast('خطوة صحيحة — كمّل'); beep(true);
        if (orderState.next === cur.orderSteps.length) finishOrder();
      } else {
        toast('مش دي الخطوة دلوقتي — راجع الترتيب الصح', true); beep(false);
      }
    }));
  }
  function finishOrder() {
    prog.order[cur.id] = true; save();
    const stars = $('#lab-exp-stars'); if (stars) stars.textContent = starsHtml(expStars(prog, cur.id));
    $('#lab-order-explain')?.classList.remove('lab-hidden');
    showExplainTab('what');
  }
  function showExplainTab(tab) {
    $$('.lab-explain-tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === tab));
    const body = $('#lab-explain-body');
    if (body) body.textContent = cur.orderTips?.[tab] || '';
  }

  /* ================= init / cleanup ================= */
  const onKey = (ev) => {
    if (!cur || !$('#lab-step-pills')) return;
    if (ev.target?.matches?.('input,select,textarea')) return;
    if ($('.lab-modal:not(.lab-hidden)')) return;
    if (ev.key === 'ArrowLeft') { ev.preventDefault(); goStep(stepIdx + 1); } // RTL: اليسار يقدّم
    if (ev.key === 'ArrowRight') { ev.preventDefault(); goStep(stepIdx - 1); }
  };
  document.addEventListener('keydown', onKey);
  cleanupPrev = () => {
    document.removeEventListener('keydown', onKey);
    clearInterval(quizTimer); clearInterval(welcomeTimer); clearInterval(swTimer);
    stopAnim();
  };

  const expId = params?.get?.('exp');
  const mode = params?.get?.('mode');
  if (expId && EXPS.some((e) => e.id === expId)) openExp(expId, ['theory', 'practical'].includes(mode) ? mode : null);
  else if (mode === 'theory') openExp(firstTargetExp().id, 'theory');
  else if (mode === 'practical') openExp(firstTargetExp().id, 'practical');
  else if (mode === 'map') renderHome('#lab-exam-map');
  else renderHome();
  showWelcome(false); // every entry, unless «متظهرش تاني» was saved
}
