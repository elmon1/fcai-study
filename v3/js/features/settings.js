// الإعدادات وملفي — نفس مفاتيح fcai* الحالية بأشكالها بالظبط (لا كسر لأي مفتاح):
//   fcai2-profile-v1    JSON {v:1, name} (name ≤40 بعد ضغط المسافات)
//   fcai-theme          نص خام: light|dark|sepia
//   fcai-font           نص خام رقم 15..24 (افتراضي 18)
//   fcai2-sound         نص خام: '1'|'0' (غيابه = شغال)
//   fcai2-cards-fsrs-v1 JSON {v:1,cards,goal,stats} — بنعدّل goal (5..200) بس
//   fcai2-planner-v1    JSON {v:1,settings:{minutesPerDay,restDays},generatedAt,plan}
//                       — وقت المذاكرة اليومي = settings.minutesPerDay (30..720)
//                       (fcai2-daily-hours القديم اختياراته 2/3/4 ساعات بس في
//                       الداشبورد القديم، فمش بنكتب فيه قيمة برّه اختياراته)
// التصدير/الاستيراد بنفس صيغة الحالي: {app:'fcai-study',version:1,exportedAt,
// data:{مفتاح: قيمة نصية خام}} لكل مفاتيح fcai*.
import { store } from '../core/store.js';
import { escapeHtml } from '../core/search.js';

const loadRaw = (key, fallback) => {
  try { const v = JSON.parse(localStorage.getItem(key)); return v ?? fallback; }
  catch { return fallback; }
};
const saveRaw = (key, value) => {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
};
const sanitizeProfile = (raw) => ({
  v: 1,
  name: raw && typeof raw.name === 'string'
    ? raw.name.replace(/\s+/g, ' ').trim().slice(0, 40) : '',
});
// مفاتيح التقدم اللي بتتصفّر (نفس قائمة الحالي + حالة دروس v3) —
// التفضيلات والاسم والثيم والخط والصوت واسم الشات بتفضل.
const PROGRESS_KEYS = [
  'fcai2-done-v1', 'fcai2-cards', 'fcai2-cards-fsrs-v1', 'fcai2-quiz-best',
  'fcai2-visit-days', 'fcai2-seen-new-q', 'fcai2-attempts-v1', 'fcai2-qstats-v1',
  'fcai2-saved-v1', 'fcai2-planner-v1', 'fcai2-last-v1', 'fcai2-cpp-v1',
  'fcai2-mistakes-v1', 'fcai2-focus-v1', 'fcai3-lesson-status-v1',
];
const THEMES = [['light', 'فاتح'], ['dark', 'غامق'], ['sepia', 'سيبيا (ورقي)']];

export async function renderSettings(view) {
  const profile = sanitizeProfile(store.profile());
  const theme = THEMES.some(([t]) => t === localStorage.getItem('fcai-theme'))
    ? localStorage.getItem('fcai-theme') : 'light';
  const font = Math.min(24, Math.max(15, parseInt(localStorage.getItem('fcai-font') || '18', 10) || 18));
  const soundOn = localStorage.getItem('fcai2-sound') !== '0';
  const fsrs = loadRaw('fcai2-cards-fsrs-v1', null);
  const goal = fsrs && Number.isFinite(fsrs.goal) ? fsrs.goal : 20;
  const planner = store.plannerRaw();
  const minutes = planner?.settings && Number.isFinite(planner.settings.minutesPerDay)
    ? planner.settings.minutesPerDay : 180;
  const keys = Object.keys(localStorage).filter((k) => k.startsWith('fcai'));
  const bytes = keys.reduce((a, k) => a + k.length + (localStorage.getItem(k) || '').length, 0);

  view.innerHTML = `
  <div class="section-head"><h3>⚙️ الإعدادات وملفي</h3></div>
  <p class="meta" id="set-msg" role="status" aria-live="polite"></p>
  <div class="grid">
    <section class="card">
      <h3>👤 ملفي</h3>
      <label class="set-row">اسمك
        <input id="set-name" type="text" maxlength="40" autocomplete="name"
          placeholder="اسمك هيظهر في تحية اليوم" value="${escapeHtml(profile.name)}">
      </label>
      <p class="meta">بيتحفظ على جهازك بس، وبيظهر في تحية الرئيسية.</p>
    </section>
    <section class="card">
      <h3>🎨 المظهر والصوت</h3>
      <label class="set-row">الثيم
        <select id="set-theme">
          ${THEMES.map(([t, label]) => `<option value="${t}" ${t === theme ? 'selected' : ''}>${label}</option>`).join('')}
        </select>
      </label>
      <label class="set-row">حجم الخط <span id="set-font-val">${font}px</span>
        <input id="set-font" type="range" min="15" max="24" step="1" value="${font}">
      </label>
      <label class="set-row check">
        <input id="set-sound" type="checkbox" ${soundOn ? 'checked' : ''}>
        نغمات خفيفة (صح/غلط وتنبيهات)
      </label>
    </section>
    <section class="card">
      <h3>🎯 أهدافي اليومية</h3>
      <label class="set-row">هدف البطاقات اليومي (بطاقات جديدة)
        <input id="set-goal" type="number" min="5" max="200" step="5" value="${goal}">
      </label>
      <label class="set-row">وقت المذاكرة اليومي (دقيقة)
        <input id="set-minutes" type="number" min="30" max="720" step="10" value="${minutes}">
      </label>
      <p class="meta">وقت المذاكرة هو اللي المخطط بيوزّع عليه — أعد توليد الخطة من
      <a href="#/planner">المخطط</a> بعد تغييره عشان تتوزع عليه.</p>
    </section>
    <section class="card">
      <h3>💾 بياناتي</h3>
      <p class="meta">بياناتك على الجهاز ده: ${keys.length} مفتاح تخزين • حوالي
      ${Math.max(1, Math.round(bytes / 1024))} كيلوبايت. مفيش حساب ولا سيرفر بيحفظ تقدمك —
      كله على جهازك، والتصدير هو نسختك الاحتياطية.</p>
      <div class="row wrap">
        <button type="button" class="btn primary" id="set-export">⬇️ تصدير تقدمي (JSON)</button>
        <button type="button" class="btn" id="set-import-btn">⬆️ استيراد تقدم</button>
        <input type="file" id="set-import" accept="application/json,.json" hidden>
      </div>
      <div class="row wrap set-danger">
        <button type="button" class="btn" id="set-reset">تصفير تقدمي</button>
        <button type="button" class="btn danger" id="set-delete-all">حذف بياناتي كلها</button>
      </div>
      <p class="meta">تصفير التقدم بيمسح الدروس والبطاقات والنتائج والمحاولات ودفتر الأخطاء
      والمحفوظات والخطة وجلسات التركيز وكود C++، وبيسيب اسمك وتفضيلاتك.
      حذف البيانات كلها بيمسح كل حاجة بما فيها التفضيلات واسم الشات.</p>
    </section>
  </div>`;

  const msg = view.querySelector('#set-msg');
  const say = (text) => { msg.textContent = text; };
  const $ = (id) => view.querySelector(id);

  $('#set-name').addEventListener('input', (e) => {
    saveRaw('fcai2-profile-v1', sanitizeProfile({ name: e.target.value }));
    say('اتحفظ اسمك — هيظهر في تحية «اليوم».');
  });

  $('#set-theme').addEventListener('change', (e) => {
    document.documentElement.dataset.theme = e.target.value;
    try { localStorage.setItem('fcai-theme', e.target.value); } catch {}
    say('اتغير المظهر.');
  });

  $('#set-font').addEventListener('input', (e) => {
    const v = Math.min(24, Math.max(15, parseInt(e.target.value, 10) || 18));
    document.body.style.setProperty('--font-size', `${v}px`);
    document.documentElement.style.fontSize = `${v}px`;
    try { localStorage.setItem('fcai-font', String(v)); } catch {}
    $('#set-font-val').textContent = `${v}px`;
  });

  $('#set-sound').addEventListener('change', (e) => {
    try { localStorage.setItem('fcai2-sound', e.target.checked ? '1' : '0'); } catch {}
    say(e.target.checked ? 'الصوت شغال.' : 'الصوت مكتوم.');
  });

  $('#set-goal').addEventListener('change', (e) => {
    const v = parseInt(e.target.value, 10);
    if (!Number.isFinite(v) || v < 5 || v > 200) {
      say('هدف البطاقات بين 5 و 200 بطاقة في اليوم.');
      e.target.value = String((loadRaw('fcai2-cards-fsrs-v1', null) || {}).goal || 20);
      return;
    }
    let cur = loadRaw('fcai2-cards-fsrs-v1', null);
    if (!cur || typeof cur !== 'object') cur = { v: 1, cards: {}, goal: 20, stats: {} };
    cur.goal = v;
    saveRaw('fcai2-cards-fsrs-v1', cur);
    say(`هدف مراجعة البطاقات بقى ${v} في اليوم.`);
  });

  $('#set-minutes').addEventListener('change', (e) => {
    const v = parseInt(e.target.value, 10);
    if (!Number.isFinite(v) || v < 30 || v > 720) {
      say('وقت المذاكرة اليومي بين 30 و 720 دقيقة.');
      e.target.value = String(store.plannerRaw()?.settings?.minutesPerDay || 180);
      return;
    }
    let cur = store.plannerRaw();
    if (!cur || typeof cur !== 'object') cur = { v: 1, settings: {}, generatedAt: 0, plan: null };
    if (!cur.settings || typeof cur.settings !== 'object') cur.settings = {};
    cur.settings.minutesPerDay = v;
    store.savePlanner(cur);
    say(`وقت مذاكرتك اليومي بقى ${v} دقيقة — أعد توليد الخطة من صفحة المخطط عشان تتوزع عليه.`);
  });

  $('#set-export').addEventListener('click', () => {
    const data = {};
    for (const k of Object.keys(localStorage)) {
      if (k.startsWith('fcai')) data[k] = localStorage.getItem(k);
    }
    const payload = { app: 'fcai-study', version: 1, exportedAt: new Date().toISOString(), data };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `fcai-progress-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    say('اتنزّل ملف تقدمك — احتفظ بيه في مكان آمن.');
  });

  const impInput = $('#set-import');
  $('#set-import-btn').addEventListener('click', () => impInput.click());
  impInput.addEventListener('change', () => {
    const file = impInput.files?.[0];
    impInput.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      let payload = null;
      try { payload = JSON.parse(String(reader.result || '')); } catch {}
      if (!payload || payload.app !== 'fcai-study' || !payload.data
        || typeof payload.data !== 'object' || Array.isArray(payload.data)) {
        say('الملف ده مش ملف تقدم صحيح من موقع FCAI — مفيش حاجة اتغيرت.');
        return;
      }
      const importKeys = Object.keys(payload.data).filter((k) =>
        k.startsWith('fcai') && typeof payload.data[k] === 'string');
      if (!importKeys.length) { say('الملف فاضي — مفيش تقدم ييستورد.'); return; }
      if (!confirm(`هيستبدل تقدمك الحالي على الجهاز ده بالتقدم اللي في الملف (${importKeys.length} مفتاح). أكيد؟`)) return;
      for (const k of importKeys) {
        try { localStorage.setItem(k, payload.data[k]); } catch {}
      }
      alert('تم استيراد تقدمك — الصفحة هتتحدث دلوقتي.');
      location.reload();
    };
    reader.onerror = () => say('الملف متقريش — جرّب تاني.');
    reader.readAsText(file);
  });

  $('#set-reset').addEventListener('click', () => {
    if (!confirm('هتمسح كل التقدم المحفوظ (الدروس والبطاقات ونتائج ومحاولات الاختبارات ودفتر الأخطاء والمحفوظات والملاحظات وخطة المذاكرة وجلسات التركيز) وتبدأ من الأول؟ تفضيلاتك (الثيم والخط والصوت واسمك) هتفضل.')) return;
    for (const k of PROGRESS_KEYS) {
      try { localStorage.removeItem(k); } catch {}
    }
    alert('اتصفّر تقدمك — بداية جديدة موفقة.');
    location.reload();
  });

  $('#set-delete-all').addEventListener('click', () => {
    if (!confirm('حذف كل بياناتي: هيتمسح كل حاجة الموقع حافظها على جهازك — تقدم وتفضيلات واسم وشات — ومفيش تراجع. صدّر تقدمك الأول لو عايز نسخة. أكيد؟')) return;
    if (!confirm('تأكيد أخير: حذف كل بيانات الموقع من الجهاز ده نهائياً؟')) return;
    for (const k of Object.keys(localStorage)) {
      if (k.startsWith('fcai')) {
        try { localStorage.removeItem(k); } catch {}
      }
    }
    alert('اتمسحت كل بياناتك من الجهاز ده.');
    location.hash = '#/home';
    location.reload();
  });
}
