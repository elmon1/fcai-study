import { store, subjectProgress, dueCards, daysUntil } from '../core/store.js';
import { sanitizeFsrs } from '../core/fsrs.js';
import { escapeHtml } from '../core/search.js';

export function renderHome(view, { subjects, catalog }) {
  const done = store.done();
  const due = dueCards(sanitizeFsrs(store.fsrsRaw()));
  const profile = store.profile();
  const upcoming = subjects.filter((s) => s.examDate && daysUntil(s.examDate) >= 0)
    .sort((a, b) => a.examDate.localeCompare(b.examDate));
  const next = upcoming[0];
  const inProgress = subjects.map((s) => ({ s, p: subjectProgress(s, done) }))
    .filter((x) => x.p.finished > 0 && x.p.pct < 100)
    .sort((a, b) => (a.s.examDate || '9999').localeCompare(b.s.examDate || '9999'))[0];
  const totalDone = subjects.reduce((n, s) => n + subjectProgress(s, done).finished, 0);
  const t = catalog.totals;

  view.innerHTML = `
  <section class="hero">
    <h1>${profile.name ? `أهلاً ${escapeHtml(profile.name)} 👋` : 'أهلاً بيك في FCAI Study Hub 👋'}</h1>
    <p>${next ? `أقرب فاينل: <strong>${escapeHtml(next.name)}</strong> بعد <strong>${daysUntil(next.examDate)} يوم</strong> (جدول مبدئي).` : 'لا امتحانات قادمة في الجدول الحالي.'}
    ${due ? ` وعندك <strong>${due} بطاقة مستحقة</strong> للمراجعة النهاردة.` : ''}</p>
    <div class="row">
      ${inProgress ? `<a class="btn primary" href="#/subjects/${inProgress.s.slug}">▶ كمّل ${escapeHtml(inProgress.s.name)} (${inProgress.p.pct}%)</a>` : ''}
      <a class="btn" href="#/subjects">📚 موادي</a>
      <a class="btn" href="../plan.html">🗓️ مخطط المذاكرة</a>
      ${due ? `<a class="btn" href="#/revision">🃏 راجع المستحق</a>` : ''}
    </div>
  </section>

  <div class="stat-row" aria-label="أعداد المنصة">
    <div class="stat"><b>${t.lessons}</b><span>درساً (${totalDone} أنجزته)</span></div>
    <div class="stat"><b>${t.questions}</b><span>سؤال تدريب</span></div>
    <div class="stat"><b>${t.cards}</b><span>بطاقة FSRS</span></div>
    <div class="stat"><b>${t.books}</b><span>كتاب وملف</span></div>
  </div>

  <div class="section-head"><h2>موادي</h2><a href="#/subjects">كل المواد ←</a></div>
  <div class="grid">${subjects.map((s) => subjectCard(s, done)).join('')}</div>`;
}

export function subjectCard(s, done) {
  const p = subjectProgress(s, done);
  const days = s.examDate ? daysUntil(s.examDate) : null;
  return `<a class="card" href="#/subjects/${s.slug}">
    <h3>${escapeHtml(s.name)}</h3>
    <div class="meta">${s.counts.lessons} درساً · ${s.counts.questions} سؤالاً · ${s.counts.cards} بطاقة · ${s.counts.books} ملفاً</div>
    <div class="progress" role="progressbar" aria-valuenow="${p.pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${p.pct}%"></i></div>
    <div class="chips">
      <span class="chip">أنجزت ${p.finished}/${p.total} (${p.pct}%)</span>
      ${days !== null && days >= 0 ? `<span class="chip ${days <= 10 ? 'hot' : ''}">الفاينل بعد ${days} يوم</span>` : ''}
    </div></a>`;
}
