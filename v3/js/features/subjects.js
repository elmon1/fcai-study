import { store, subjectProgress, daysUntil } from '../core/store.js';
import { escapeHtml } from '../core/search.js';
import { subjectCard } from './home.js';

export function renderSubjects(view, { subjects }) {
  const done = store.done();
  const sorted = [...subjects].sort((a, b) => (a.examDate || '9999').localeCompare(b.examDate || '9999'));
  view.innerHTML = `<div class="section-head"><h2>📚 موادي</h2><span class="meta">مرتبة بقرب الفاينل</span></div>
  <div class="grid">${sorted.map((s) => subjectCard(s, done)).join('')}</div>`;
}

export function renderSubject(view, { subjects }, slug) {
  const s = subjects.find((x) => x.slug === slug);
  if (!s) { view.innerHTML = '<div class="error-box">المادة غير موجودة. <a href="#/subjects">ارجع للمواد</a></div>'; return; }
  const done = store.done();
  const p = subjectProgress(s, done);
  const days = s.examDate ? daysUntil(s.examDate) : null;
  view.innerHTML = `
  <p><a href="#/subjects">← كل المواد</a></p>
  <section class="hero subject-hero" data-subject="${s.slug}"><h1>${escapeHtml(s.name)}</h1>
    <p>${s.counts.lessons} درساً · ${s.counts.questions} سؤالاً · ${s.counts.cards} بطاقة · ${s.counts.books} ملفاً · ${s.counts.videos} فيديو
    ${days !== null && days >= 0 ? `· الفاينل بعد ${days} يوم (مبدئي)` : ''} · أنجزت ${p.pct}%</p>
    <div class="row">
      <a class="btn primary" href="#/practice?mode=subject&subject=${s.slug}">✍️ كويز المادة</a>
      <a class="btn" href="#/practice?tab=cards&subject=${s.slug}">🃏 بطاقاتها</a>
      <a class="btn" href="#/library?subject=${s.slug}">📖 كتبها وملفاتها</a>
      ${s.slug === 'physics1' ? '<a class="btn lab-cta" href="#/lab">🔬 معمل فيزياء 1 — التجارب التسعة</a>' : ''}
    </div></section>
  ${s.finalScope ? `<section class="final-scope"><strong>🎯 تحديد الفاينل (15 ديسمبر):</strong> ${escapeHtml(s.finalScope)}</section>` : ''}
  <div class="section-head"><h2>الدروس</h2><span class="meta">${p.finished}/${p.total} منجز</span></div>
  ${s.lessons.map((l) => {
    const isDone = !!done[`${s.slug}:${l.id}`];
    const badge = l.final === 'out' ? ' · <span class="final-badge">🚫 محذوف من الفاينل</span>'
      : l.final === 'partial' ? ' · <span class="final-badge">⚠️ داخل جزئياً</span>' : '';
    const note = l.finalNote ? ` · ${escapeHtml(l.finalNote)}` : '';
    return `<a class="lesson-row${l.final ? ` final-${l.final}` : ''}" href="#/lesson/${s.slug}/${encodeURIComponent(l.id)}">
      <span class="st" aria-hidden="true">${isDone ? '✅' : '⬜'}</span>
      <span>${escapeHtml(l.title)}<small>${l.minutes} دقيقة تقريباً${l.exam ? ' · ⭐ مهم للامتحان' : ''}${isDone ? ' · منجز' : ''}${badge}${note}</small></span></a>`;
  }).join('')}
`;
}
