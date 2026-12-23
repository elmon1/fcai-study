import { store } from '../core/store.js';
import { loadQuestions, loadingHtml, errorHtml } from '../core/data.js';
import { selectQuestions, gradeSession, attemptRecord } from '../core/quiz-engine.js';
import { escapeHtml } from '../core/search.js';
import { answerText } from './mistakes.js';

// One recoverable session per browser. Separate from completed attempts.
const DRAFT_KEY = 'fcai3-quiz-draft-v1';
function readDraft() {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT_KEY));
    return d?.v === 1 && Array.isArray(d.ids) && d.ids.length &&
      d.ids.every((id) => typeof id === 'string') &&
      d.answers && typeof d.answers === 'object' &&
      d.selfGrades && typeof d.selfGrades === 'object' &&
      Number.isFinite(d.startedAt) && (!d.timed || Number.isFinite(d.deadline))
      ? d : null;
  } catch { return null; }
}
function saveDraft(d) {
  try { localStorage.setItem(DRAFT_KEY, JSON.stringify(d)); return true; }
  catch { return false; }
}
function clearDraft() {
  try { localStorage.removeItem(DRAFT_KEY); } catch {}
}

const MODES = [
  { id: 'quick', label: '⚡ كويز سريع' },
  { id: 'lesson', label: '📖 تدريب درس' },
  { id: 'subject', label: '📚 امتحان مادة' },
  { id: 'random', label: '🎲 عشوائي' },
  { id: 'timed', label: '⏱️ امتحان موقّت' },
  { id: 'mistakes', label: '📓 أخطائي السابقة' },
  { id: 'weak', label: '🎯 تركيز على الضعف' },
  { id: 'flagged', label: '🚩 المعلّمة' },
  { id: 'custom', label: '🛠️ مخصص' },
];

export async function renderPractice(view, { subjects }, params) {
  view.innerHTML = loadingHtml;
  let questions;
  try { questions = await loadQuestions(); }
  catch { view.innerHTML = errorHtml(); return; }
  const qstats = store.qstats().items;
  const resolved = Object.fromEntries(
    Object.entries(store.mistakes().items).filter(([, e]) => e.resolved).map(([id]) => [id, 1]));
  const mistakesCount = questions.filter((q) => qstats[q.id]?.last === 0 && !resolved[q.id]).length;
  const flaggedCount = questions.filter((q) => qstats[q.id]?.f).length;
  const attempts = store.attempts();
  const last = attempts.at(-1);

  const draft = readDraft();
  const preset = {
    mode: params.get('mode') || 'quick',
    subject: params.get('subject') || '',
    lesson: params.get('lesson') || '',
  };
  view.innerHTML = `
  <div class="section-head"><h3>✍️ كويز</h3>
    <span class="meta">${questions.length} سؤالاً من بنك منهجك</span></div>
  ${last ? `<p class="meta">آخر محاولة: ${last.correct}/${last.scored} (${last.pct ?? '—'}%) · ${attempts.length} محاولة مسجلة</p>` : ''}
  ${draft ? `<div class="card" id="quiz-draft">
    <h4>جلسة تدريب غير مكتملة</h4>
    <p class="meta">محفوظة محليًا · ${draft.ids.length} سؤال. تقدر تكملها أو تحذفها.</p>
    <div class="row wrap"><button class="btn primary" id="resume-quiz">استكمال الجلسة</button>
    <button class="btn" id="discard-quiz">حذف الجلسة</button></div>
    <div id="draft-confirm"></div></div>` : ''}
  <form class="card quiz-setup" id="quiz-setup">
    <button class="btn primary big" type="submit">▶ ابدأ الكويز</button>
    <p class="meta" id="q-pool"></p>
    <details class="setup-more">
      <summary>⚙️ إعدادات الكويز (اختيارية) — الوضع والمادة والعدد والمؤقّت</summary>
    <label>الوضع
      <select id="q-mode">${MODES.map((m) =>
        `<option value="${m.id}" ${preset.mode === m.id ? 'selected' : ''}>${m.label}${
          m.id === 'mistakes' ? ` (${mistakesCount})` : m.id === 'flagged' ? ` (${flaggedCount})` : ''}</option>`).join('')}
      </select></label>
    <label>المادة
      <select id="q-subject">
        <option value="">كل المواد</option>
        ${subjects.map((s) => `<option value="${s.slug}" ${preset.subject === s.slug ? 'selected' : ''}>${escapeHtml(s.name)} (${s.counts.questions})</option>`).join('')}
      </select></label>
    <label id="q-lesson-wrap">الدرس
      <select id="q-lesson"><option value="">كل الدروس</option></select></label>
    <label>عدد الأسئلة
      <select id="q-count">
        ${[5, 10, 20, 30, 50].map((n) => `<option ${n === 10 ? 'selected' : ''}>${n}</option>`).join('')}
        <option value="all">الكل</option>
      </select></label>
    <label class="check"><input type="checkbox" id="q-timed" ${preset.mode === 'timed' ? 'checked' : ''}> بمؤقّت (دقيقة لكل سؤال)</label>
    </details>
  </form>
  <div id="quiz-run"></div>`;

  if (draft) {
    const box = view.querySelector('#quiz-draft');
    const confirmBox = box.querySelector('#draft-confirm');
    box.querySelector('#discard-quiz').addEventListener('click', () => {
      confirmBox.innerHTML = '<p>تحذف الجلسة المحفوظة؟</p><button class="btn" id="discard-yes">احذف</button> <button class="btn" id="discard-no">رجوع</button>';
      confirmBox.querySelector('#discard-no').onclick = () => { confirmBox.innerHTML = ''; };
      confirmBox.querySelector('#discard-yes').onclick = () => { clearDraft(); box.remove(); };
    });
    box.querySelector('#resume-quiz').addEventListener('click', () => {
      const byId = new Map(questions.map((q) => [String(q.id), q]));
      const picked = draft.ids.map((id) => byId.get(id));
      if (picked.some((q) => !q) || new Set(draft.ids).size !== draft.ids.length) {
        confirmBox.textContent = 'بنك الأسئلة اتغير ومش ممكن استكمال الجلسة بأمان. احذفها وابدأ جلسة جديدة.';
        return;
      }
      box.remove();
      runQuiz(view.querySelector('#quiz-run'), picked, {
        mode: draft.mode, timed: draft.timed, scope: draft.scope, draft,
      });
    });
  }
  const modeEl = view.querySelector('#q-mode');
  const subjectEl = view.querySelector('#q-subject');
  const lessonEl = view.querySelector('#q-lesson');
  const countEl = view.querySelector('#q-count');
  const timedEl = view.querySelector('#q-timed');
  const poolEl = view.querySelector('#q-pool');

  const fillLessons = () => {
    const s = subjects.find((x) => x.slug === subjectEl.value);
    lessonEl.innerHTML = '<option value="">كل الدروس</option>' + (s
      ? s.lessons.map((l) => `<option value="${escapeHtml(l.id)}" ${preset.lesson === l.id ? 'selected' : ''}>${escapeHtml(l.title)}</option>`).join('')
      : '');
    lessonEl.disabled = !s;
  };
  const poolSize = () => selectQuestions(questions, {
    mode: modeEl.value, subject: subjectEl.value || null,
    lessonId: lessonEl.value || null, count: 'all', qstats, resolved,
  }).length;
  const refresh = () => {
    if (modeEl.value === 'timed') timedEl.checked = true;
    if (modeEl.value === 'subject' && !subjectEl.value) subjectEl.value = subjects[0].slug, fillLessons();
    const n = poolSize();
    poolEl.textContent = n
      ? `المتاح في الاختيار ده: ${n} سؤال.`
      : 'مفيش أسئلة في الاختيار ده لسه — جرّب وضعاً أو مادة تانية.';
    view.querySelector('#quiz-setup button[type=submit]').disabled = !n;
  };
  fillLessons(); refresh();
  modeEl.addEventListener('change', refresh);
  subjectEl.addEventListener('change', () => { fillLessons(); refresh(); });
  lessonEl.addEventListener('change', refresh);

  view.querySelector('#quiz-setup').addEventListener('submit', (e) => {
    e.preventDefault();
    const count = countEl.value === 'all' ? 'all' : parseInt(countEl.value, 10);
    const picked = selectQuestions(questions, {
      mode: modeEl.value, subject: subjectEl.value || null,
      lessonId: lessonEl.value || null, count, qstats, resolved,
    });
    if (!picked.length) return;
    if (readDraft() && !window.confirm('بدء جلسة جديدة هتستبدل الجلسة المحفوظة. تكمل؟')) return;
    view.querySelector('#quiz-draft')?.remove();
    store.recordLast({ kind: 'quiz', title: 'تدريب — كويز', href: '#/practice' });
    runQuiz(view.querySelector('#quiz-run'), picked, {
      mode: modeEl.value, timed: timedEl.checked,
      scope: subjectEl.value || 'all',
    });
  });
}

function runQuiz(mount, questions, { mode, timed, scope, draft = null }) {
  const answers = draft?.answers || {}; const selfGrades = draft?.selfGrades || {}; const flagged = new Set(
    questions.filter((q) => store.qstats().items[q.id]?.f).map((q) => q.id));
  // A new session replaces any previous session in this mount.
  mount._stopQuizTimer?.();
  let i = Math.max(0, Math.min(questions.length - 1, Number.isInteger(draft?.i) ? draft.i : 0));
  let submitted = false, grading = draft?.phase === 'grading', autoSubmitted = !!draft?.autoSubmitted;
  let startedAt = draft?.startedAt || Date.now();
  const deadline = timed ? (draft?.deadline || startedAt + questions.length * 60000) : null;
  let remaining = timed ? Math.max(0, Math.ceil((deadline - Date.now()) / 1000)) : null;
  const persist = () => saveDraft({
    v: 1, ids: questions.map((q) => String(q.id)), answers, selfGrades,
    flagged: [...flagged].map(String), i, startedAt, deadline, mode, timed, scope,
    phase: grading ? 'grading' : 'running', autoSubmitted,
  });
  if (draft && Array.isArray(draft.flagged)) {
    flagged.clear();
    for (const id of draft.flagged) {
      const q = questions.find((q) => String(q.id) === String(id));
      if (q) flagged.add(q.id);
    }
  }
  let timer = null;
  mount.scrollIntoView({ behavior: 'smooth' });

  const stopTimer = () => { if (timer) clearInterval(timer); timer = null; };
  mount._stopQuizTimer = stopTimer;
  if (timed && !grading) {
    timer = setInterval(() => {
      // Use wall-clock time: background tabs may throttle intervals.
      // Stop work when the student navigates away or starts another quiz.
      if (!mount.isConnected) { stopTimer(); return; }
      remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      const el = mount.querySelector('#q-timer');
      if (el) {
        el.textContent = `⏱️ ${String(Math.floor(remaining / 60)).padStart(2, '0')}:${String(remaining % 60).padStart(2, '0')}`;
        el.classList.toggle('hot', remaining <= 60);
      }
      if (remaining <= 0) { stopTimer(); submit(true); }
    }, 1000);
  }

  const answeredCount = () => questions.filter((q) =>
    answers[q.id] !== undefined && answers[q.id] !== '').length;

  const draw = () => {
    persist();
    const q = questions[i];
    const chosen = answers[q.id];
    const showFeedback = !timed && chosen !== undefined && q.type !== 'open';
    mount.innerHTML = `
    <div class="card quiz-run">
      <div class="row between">
        <span class="meta">سؤال ${i + 1} من ${questions.length} · ${escapeHtml(q.subjectName)} — ${escapeHtml(q.lessonTitle)}</span>
        ${timed ? `<span class="chip" id="q-timer">⏱️ ${String(Math.floor(remaining / 60)).padStart(2, '0')}:${String(remaining % 60).padStart(2, '0')}</span>` : ''}
      </div>
      <div class="progress" role="progressbar" aria-valuenow="${answeredCount()}" aria-valuemax="${questions.length}">
        <i style="width:${answeredCount() / questions.length * 100}%"></i></div>
      <p class="q-text big">${escapeHtml(q.q)}</p>
      ${q.type === 'mcq' ? `<div class="options">${q.options.map((o, oi) => `
        <button class="option ${chosen === oi ? 'chosen' : ''} ${showFeedback && oi === q.answer ? 'correct' : ''} ${showFeedback && chosen === oi && oi !== q.answer ? 'wrong' : ''}"
          data-opt="${oi}">${escapeHtml(o)}</button>`).join('')}</div>`
      : q.type === 'tf' ? `<div class="options two">
          ${[[true, 'صح'], [false, 'خطأ']].map(([v, label]) => `
          <button class="option ${chosen === v ? 'chosen' : ''} ${showFeedback && v === q.answer ? 'correct' : ''} ${showFeedback && chosen === v && v !== q.answer ? 'wrong' : ''}"
            data-opt="${v}">${label}</button>`).join('')}</div>`
      : `<textarea id="q-open" rows="3" placeholder="اكتب إجابتك…">${escapeHtml(chosen || '')}</textarea>
         ${!timed ? `<details class="open-answer"><summary>الإجابة النموذجية والشرح</summary>
           <p>${escapeHtml(answerText(q))}${q.explanation ? ` — ${escapeHtml(q.explanation)}` : ''}</p></details>
         <div class="row"><span class="meta">قيّم نفسك:</span>
           <button class="btn small ${selfGrades[q.id] === true ? 'primary' : ''}" data-self="1">✅ جاوبت صح</button>
           <button class="btn small ${selfGrades[q.id] === false ? 'primary' : ''}" data-self="0">❌ غلط</button></div>` : ''}`}
      ${showFeedback ? `<p class="feedback ${chosen === q.answer ? 'good' : 'bad'}">
        ${chosen === q.answer ? '✅ صح' : '❌ غلط'} — ${escapeHtml(answerText(q))}
        ${q.explanation ? `<br>${escapeHtml(q.explanation)}` : ''}
        ${q.sourceNote ? `<br><span class="meta">(${escapeHtml(q.sourceNote)})</span>` : ''}</p>` : ''}
      <div class="q-nav" aria-label="التنقل بين الأسئلة">
        ${questions.map((x, xi) => `<button class="q-dot ${xi === i ? 'current' : ''} ${answers[x.id] !== undefined && answers[x.id] !== '' ? 'answered' : ''} ${flagged.has(x.id) ? 'flagged' : ''}"
          data-go="${xi}" aria-label="سؤال ${xi + 1}">${xi + 1}</button>`).join('')}
      </div>
      <div class="row between wrap">
        <button class="btn" id="q-prev" ${i === 0 ? 'disabled' : ''}>▶ السابق</button>
        <button class="btn" id="q-flag">${flagged.has(q.id) ? '🚩 معلّم للمراجعة' : '⚑ علّم للمراجعة'}</button>
        ${i < questions.length - 1
          ? '<button class="btn primary" id="q-next">التالي ◀</button>'
          : '<button class="btn primary" id="q-submit">تسليم</button>'}
      </div>
      ${i < questions.length - 1 ? '<p class="row end"><button class="btn" id="q-submit">تسليم الآن</button></p>' : ''}
      <div id="q-confirm"></div>
    </div>`;

    mount.querySelectorAll('[data-opt]').forEach((b) => b.addEventListener('click', () => {
      answers[q.id] = q.type === 'mcq' ? parseInt(b.dataset.opt, 10) : b.dataset.opt === 'true';
      draw();
    }));
    mount.querySelector('#q-open')?.addEventListener('input', (e) => { answers[q.id] = e.target.value; persist(); });
    mount.querySelectorAll('[data-self]').forEach((b) => b.addEventListener('click', () => {
      selfGrades[q.id] = b.dataset.self === '1';
      if (answers[q.id] === undefined) answers[q.id] = '(تقييم ذاتي)';
      draw();
    }));
    mount.querySelectorAll('[data-go]').forEach((b) =>
      b.addEventListener('click', () => { i = parseInt(b.dataset.go, 10); draw(); }));
    mount.querySelector('#q-prev')?.addEventListener('click', () => { i--; draw(); });
    mount.querySelector('#q-next')?.addEventListener('click', () => { i++; draw(); });
    mount.querySelector('#q-flag').addEventListener('click', () => {
      const on = store.toggleQFlag(q);
      if (on) flagged.add(q.id); else flagged.delete(q.id);
      draw();
    });
    mount.querySelector('#q-submit')?.addEventListener('click', () => confirmSubmit());
  };

  const confirmSubmit = () => {
    const unanswered = questions.length - answeredCount();
    const box = mount.querySelector('#q-confirm');
    box.innerHTML = `<div class="confirm-box">
      <p>${unanswered ? `لسه فيه <strong>${unanswered} سؤال</strong> من غير إجابة${flagged.size ? ` و${flagged.size} معلّم للمراجعة` : ''}.` : 'جاوبت على كل الأسئلة.'}
      متأكد من التسليم؟</p>
      <div class="row"><button class="btn primary" id="q-yes">أيوه، سلّم</button>
      <button class="btn" id="q-no">رجوع</button></div></div>`;
    box.querySelector('#q-yes').addEventListener('click', () => submit(false));
    box.querySelector('#q-no').addEventListener('click', () => { box.innerHTML = ''; });
    box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const submit = (auto) => {
    if (submitted) return;
    submitted = true; stopTimer();
    autoSubmitted = auto;
    // Timed open questions get a self-grading pass before stats are recorded.
    const openQs = questions.filter((q) => q.type === 'open' && selfGrades[q.id] === undefined);
    if (timed && openQs.length) {
      grading = true; persist();
      return selfGradePass(openQs, auto);
    }
    finalize(auto);
  };

  const selfGradePass = (openQs, auto) => {
    mount.innerHTML = `<div class="card"><h3>قيّم إجاباتك المقالية</h3>
      <p class="meta">قارن إجابتك بالنموذجية وعلّم صح أو غلط — ده اللي هيتسجل في إحصاءاتك.</p>
      ${openQs.map((q) => `<article class="mistake card" data-qid="${q.id}">
        <p class="q-text">${escapeHtml(q.q)}</p>
        <p class="meta">إجابتك: ${escapeHtml(answers[q.id] || '(فاضية)')}</p>
        <p>${escapeHtml(answerText(q))}${q.explanation ? ` — ${escapeHtml(q.explanation)}` : ''}</p>
        <div class="row">
          <button class="btn small ${selfGrades[q.id] === true ? 'primary' : ''}" data-self="1">✅ صح</button>
          <button class="btn small ${selfGrades[q.id] === false ? 'primary' : ''}" data-self="0">❌ غلط</button>
        </div></article>`).join('')}
      <button class="btn primary big" id="q-finalize">عرض النتيجة</button></div>`;
    mount.querySelectorAll('[data-qid]').forEach((el) => {
      el.querySelectorAll('[data-self]').forEach((b) => b.addEventListener('click', () => {
        selfGrades[el.dataset.qid] = b.dataset.self === '1';
        persist();
        el.querySelectorAll('[data-self]').forEach((x) => x.classList.toggle('primary', x === b));
      }));
    });
    mount.querySelector('#q-finalize').addEventListener('click', () => finalize(auto));
  };

  const finalize = (auto) => {
    const graded = gradeSession(questions, answers, selfGrades);
    store.recordQResults(graded.results.map((r) => [r.q, r.ok]));
    store.recordAttempt(attemptRecord({
      mode: timed ? 'exam' : mode, scope, total: questions.length,
      graded, durSec: (Date.now() - startedAt) / 1000,
    }));
    clearDraft();
    const weak = graded.byLesson.filter((r) => r.pct < 70).slice(0, 3);
    mount.innerHTML = `
    <div class="card quiz-result">
      <h3>${auto ? '⏰ الوقت خلص — ' : ''}نتيجتك: ${graded.correct}/${graded.scored}
        ${graded.pct !== null ? `(${graded.pct}%)` : '(أسئلة مقالية بس)'}</h3>
      ${graded.byLesson.length ? `<h4>تحليل جلستك حسب الدرس</h4>
      ${graded.byLesson.map((r) => `<div class="analysis-row">
        <span>${escapeHtml(r.subjectName)} — ${escapeHtml(r.lessonTitle)}</span>
        <span class="chip ${r.pct < 50 ? 'hot' : ''}">${r.correct}/${r.scored} · ${r.pct}%</span></div>`).join('')}` : ''}
      ${weak.length ? `<h4>ركّز على دول</h4><div class="row wrap">
        ${weak.map((r) => `<a class="btn small" href="#/lesson/${r.subject}/${encodeURIComponent(r.lessonId)}">📖 ${escapeHtml(r.lessonTitle)}</a>`).join('')}
        <a class="btn small" href="#/practice?tab=mistakes">📓 دفتر أخطائي</a>
        <a class="btn small" href="#/practice?mode=mistakes">✍️ أعد أخطائي</a></div>` : ''}
      <h4>مراجعة الإجابات</h4>
      ${graded.results.map((r, ri) => `<article class="card mistake">
        <div class="meta">${ri + 1}. ${escapeHtml(r.q.subjectName)} — ${escapeHtml(r.q.lessonTitle)}
          ${r.ok === true ? '· ✅' : r.ok === false ? '· ❌' : '· مقالي غير مقيّم'}</div>
        <p class="q-text">${escapeHtml(r.q.q)}</p>
        <p>${escapeHtml(answerText(r.q))}${r.q.explanation ? ` — ${escapeHtml(r.q.explanation)}` : ''}</p>
        ${r.q.sourceNote ? `<p class="meta">(${escapeHtml(r.q.sourceNote)})</p>` : ''}
      </article>`).join('')}
      <p><a class="btn primary" href="#/practice">كويز جديد</a>
         <a class="btn" href="#/practice?tab=cards">🃏 راجع بطاقاتك</a></p>
    </div>`;
    mount.scrollIntoView({ behavior: 'smooth' });
  };

  if (grading && timed) {
    submitted = true;
    const openQs = questions.filter((q) => q.type === 'open' && selfGrades[q.id] === undefined);
    if (openQs.length) selfGradePass(openQs, autoSubmitted);
    else finalize(autoSubmitted);
  } else {
    draw();
    if (timed && remaining <= 0) submit(true);
  }
}
