import { store } from '../core/store.js';
import { loadQuestions, loadingHtml, errorHtml } from '../core/data.js';
import { mistakeRows } from '../core/quiz-engine.js';
import { escapeHtml } from '../core/search.js';

export async function renderMistakes(view, { subjects }) {
  view.innerHTML = loadingHtml;
  let questions;
  try { questions = await loadQuestions(); }
  catch { view.innerHTML = errorHtml(); return; }

  const draw = () => {
    const rows = mistakeRows(questions, store.qstats().items, store.mistakes().items);
    const open = rows.filter((r) => !r.resolved);
    const repeated = open.filter((r) => r.repeated).length;
    const bySubject = new Map();
    for (const r of rows) {
      if (!bySubject.has(r.q.subject)) bySubject.set(r.q.subject, []);
      bySubject.get(r.q.subject).push(r);
    }
    view.innerHTML = `
    <div class="section-head"><h2>📓 دفتر أخطائي</h2><a href="#/revision">🃏 المراجعة ←</a></div>
    ${rows.length ? `
    <div class="stat-row">
      <div class="stat"><b>${open.length}</b><span>خطأ لسه مفتوح</span></div>
      <div class="stat"><b>${repeated}</b><span>خطأ متكرر (غلطتين+)</span></div>
      <div class="stat"><b>${rows.length - open.length}</b><span>اتحل</span></div>
    </div>
    <p><a class="btn primary" href="#/practice?mode=mistakes">✍️ أعد اختبار أخطائي المفتوحة (${open.length})</a></p>
    ${[...bySubject.entries()].map(([slug, list]) => `
      <div class="section-head"><h3>${escapeHtml(list[0].q.subjectName)}</h3>
      <span class="meta">${list.filter((r) => !r.resolved).length} مفتوح من ${list.length}</span></div>
      ${list.map((r) => `
      <article class="card mistake ${r.resolved ? 'resolved' : ''}" data-qid="${r.q.id}">
        <div class="meta">${escapeHtml(r.q.lessonTitle)} · غلط ${r.stats.w} مرة · صح ${r.stats.c} مرة
          ${r.repeated ? '· 🔁 متكرر' : ''}${r.resolved ? '· ✅ اتحل' : ''}</div>
        <p class="q-text">${escapeHtml(r.q.q)}</p>
        <details><summary>الإجابة والشرح</summary>
          <p>${escapeHtml(answerText(r.q))}${r.q.explanation ? ` — ${escapeHtml(r.q.explanation)}` : ''}</p>
        </details>
        <label>شرحي لنفسي
          <textarea class="mistake-note" rows="2" maxlength="1000"
            placeholder="غلطت ليه؟ وازاي أفتكر الصح؟">${escapeHtml(r.note)}</textarea></label>
        <div class="row wrap">
          <button class="btn small" data-act="resolve">${r.resolved ? '↩️ افتح تاني' : '✅ علّم كاتحل'}</button>
          <a class="btn small" href="#/lesson/${slug}/${encodeURIComponent(r.q.lessonId)}">📖 اقرأ الدرس</a>
        </div>
      </article>`).join('')}`).join('')}`
    : `<div class="empty"><h3>لسه مفيش أخطاء مسجلة</h3>
       <p>أي سؤال تجاوبه غلط في الكويزات هيتجمع هنا تلقائياً عشان تراجعه وتعيد اختباره.</p>
       <p><a class="btn primary" href="#/practice">✍️ ابدأ كويز</a></p></div>`}`;

    view.querySelectorAll('.mistake').forEach((el) => {
      const qid = el.dataset.qid;
      el.querySelector('[data-act="resolve"]').addEventListener('click', () => {
        const st = store.mistakes();
        const e = st.items[qid] || { resolved: 0, note: '', t: 0 };
        e.resolved = e.resolved ? 0 : 1; e.t = Date.now();
        st.items[qid] = e; store.saveMistakes(st); draw();
      });
      let timer;
      el.querySelector('.mistake-note').addEventListener('input', (ev) => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          const st = store.mistakes();
          const e = st.items[qid] || { resolved: 0, note: '', t: 0 };
          e.note = ev.target.value.slice(0, 1000); e.t = Date.now();
          st.items[qid] = e; store.saveMistakes(st);
        }, 400);
      });
    });
  };
  draw();
}

export function answerText(q) {
  if (q.type === 'mcq') return `الإجابة: ${q.options?.[q.answer] ?? ''}`;
  if (q.type === 'tf') return `الإجابة: ${q.answer ? 'صح' : 'خطأ'}`;
  return `الإجابة النموذجية: ${q.answer ?? ''}`;
}
