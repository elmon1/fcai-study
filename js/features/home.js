import { store, subjectProgress, dueCards, daysUntil, todayKey } from '../core/store.js';
import { sanitizeFsrs } from '../core/fsrs.js';
import { sanitizePlanner } from '../core/planner.js';
import {
  accuracyFromAttempts, activityDays, streakOf, sanitizeFocus, studyTime,
} from '../core/analytics.js';
import { recommendNow } from '../core/recommend.js';
import { escapeHtml } from '../core/search.js';

export function subjectCard(s, done) {
  const p = subjectProgress(s, done);
  const days = s.examDate ? daysUntil(s.examDate) : null;
  return `<a class="card subject-card" data-subject="${s.slug}" href="#/subjects/${s.slug}">
    <h3>${escapeHtml(s.name)}</h3>
    <div class="meta">${s.counts.lessons} درساً · ${s.counts.questions} سؤالاً · ${s.counts.cards} بطاقة · ${s.counts.books} ملفاً</div>
    <div class="progress" role="progressbar" aria-valuenow="${p.pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${p.pct}%"></i></div>
    <div class="chips">
      <span class="chip">أنجزت ${p.finished}/${p.total} (${p.pct}%)</span>
      ${days !== null && days >= 0 ? `<span class="chip ${days <= 10 ? 'hot' : ''}">الفاينل بعد ${days} يوم</span>` : ''}
      ${s.finalScopeShort ? `<span class="chip">🎯 ${escapeHtml(s.finalScopeShort)}</span>` : ''}
    </div></a>`;
}

export function renderHome(view, { subjects, catalog }) {
  const today = todayKey();
  const done = store.done();
  const fsrs = sanitizeFsrs(store.fsrsRaw());
  const due = dueCards(fsrs);
  const profile = store.profile();
  const attempts = store.attempts();
  const qstats = store.qstats().items;
  const mistakes = Object.values(qstats).filter((e) => e.last === 0).length;
  const flagged = Object.values(qstats).filter((e) => e.f).length;
  const accuracy = accuracyFromAttempts(attempts);
  const best = store.quizBest();
  const focus = sanitizeFocus(store.focusRaw());
  const streak = streakOf(activityDays({
    attempts, fsrsDays: fsrs.stats.days, focusSessions: focus.sessions,
  }), today);
  const time = studyTime({ focusSessions: focus.sessions, attempts, todayKey: today });
  const planner = sanitizePlanner(store.plannerRaw());
  const todayPlan = planner.plan?.days.find((d) => d.date === today);
  const last = store.last();
  const lastAttempt = attempts.at(-1);

  const upcoming = subjects.filter((s) => s.examDate && daysUntil(s.examDate) >= 0)
    .sort((a, b) => a.examDate.localeCompare(b.examDate));
  const next = upcoming[0];
  const totalDone = subjects.reduce((n, s) => n + subjectProgress(s, done).finished, 0);
  const t = catalog.totals;

  const weakest = subjects
    .map((s) => ({ s, acc: accuracy[s.slug] ?? null, p: subjectProgress(s, done) }))
    .filter((x) => x.acc !== null)
    .sort((a, b) => a.acc - b.acc)
    .slice(0, 3);

  const recSubjects = subjects.map((s) => {
    const p = subjectProgress(s, done);
    const nextLesson = s.lessons.find((l) => !done[`${s.slug}:${l.id}`]) || null;
    return {
      slug: s.slug, name: s.name, weight: s.weight,
      examDays: s.examDate ? daysUntil(s.examDate) : null,
      pctDone: p.pct, best: best[s.slug] ?? null,
      accuracy: accuracy[s.slug] ?? null,
      nextLesson: nextLesson
        ? { id: nextLesson.id, title: nextLesson.title, minutes: nextLesson.minutes || 25 }
        : null,
    };
  });

  let recMinutes = 30;
  function recHtml() {
    const recs = recommendNow({
      minutes: recMinutes, mistakes, flagged, dueCards: due,
      attemptsCount: attempts.length, subjects: recSubjects,
    });
    return recs.map((r, i) => `<article class="card rec-card${i === 0 ? ' main' : ''}">
      <h3>${i === 0 ? '⭐ ' : ''}${escapeHtml(r.title)}</h3>
      <p class="meta">${escapeHtml(r.reason)}</p>
      <div class="row wrap"><a class="btn ${i === 0 ? 'primary' : ''}" href="${r.href}">ابدأ الآن</a>
      <span class="chip">~${r.estMin} دقيقة</span></div>
    </article>`).join('');
  }

  const todayTasks = todayPlan?.tasks.filter((x) => x.status !== 'cancelled') || [];
  const todayDone = todayTasks.filter((x) => x.status === 'done').length;

  const dateLabel = new Intl.DateTimeFormat('ar-EG', {
    weekday: 'long', day: 'numeric', month: 'long',
  }).format(new Date());
  const completion = t.lessons ? Math.round((totalDone / t.lessons) * 100) : 0;
  const topSubjects = [...subjects].sort((a, b) =>
    subjectProgress(b, done).pct - subjectProgress(a, done).pct).slice(0, 3);

  view.innerHTML = `
  <div class="dashboard-intro">
    <div>
      <span class="eyebrow">مساحة مذاكرتك الشخصية</span>
      <p class="dashboard-date">${dateLabel}</p>
      <h1>${profile.name ? 'أهلاً ' + escapeHtml(profile.name) + ' 👋' : 'أهلاً بيك، جاهز تنجز؟ 👋'}</h1>
      <p class="dashboard-lead">${next ? (daysUntil(next.examDate) === 0 ? 'امتحان النهارده: <strong>' + escapeHtml(next.name) + '</strong>.' : 'أقرب امتحان ليك <strong>' + escapeHtml(next.name) + '</strong>، فاضله <strong>' + daysUntil(next.examDate) + ' يوم</strong>.') : 'خطوة صغيرة كل يوم بتفرق. اختار هتبدأ منين النهارده.'}
      ${streak ? ' <span class="streak-pill">🔥 ' + streak + ' يوم نشاط</span>' : ''}</p>
    </div>
    <div class="intro-mark" aria-hidden="true">✦</div>
  </div>

  <section class="hero dashboard-hero">
    <div class="hero-copy">
      <span class="hero-kicker">خطوتك الجاية</span>
      <h2>${last?.title ? 'كمّل من حيث توقفت' : 'ابدأ جلسة مذاكرة مركّزة'}</h2>
      <p>${last?.title ? 'آخر حاجة كنت بتذاكرها: ' + escapeHtml(last.title) : 'اختار مادة، خلّص جزء صغير، وسجّل تقدمك أول بأول.'}</p>
      <div class="row">
        ${last?.href ? '<a class="btn primary" href="' + escapeHtml(last.href.startsWith('#') ? last.href : '/fcai-study/' + last.href.replace(/^\//, '')) + '">▶ كمّل مذاكرتك</a>' : '<a class="btn primary" href="#/subjects">ابدأ بموادي ←</a>'}
        <a class="btn hero-secondary" href="#/planner">🗓️ خطتي</a>
      </div>
    </div>
    <div class="hero-progress" aria-label="إنجاز الدروس">
      <div class="ring" style="--progress:${completion}"><span>${completion}%</span></div>
      <small>إنجازك في الدروس</small>
    </div>
  </section>

  <section class="dashboard-stats" aria-label="ملخص تقدمك">
    <article class="dash-stat"><span class="dash-stat-icon">📚</span><strong>${totalDone}</strong><span>درس خلصته</span></article>
    <article class="dash-stat"><span class="dash-stat-icon">🧠</span><strong>${due}</strong><span>بطاقة للمراجعة</span></article>
    <article class="dash-stat"><span class="dash-stat-icon">⏱️</span><strong>${Math.round(time.focusTodayMin + time.quizTodayMin)}</strong><span>دقيقة مذاكرة اليوم</span></article>
    <article class="dash-stat"><span class="dash-stat-icon">🎯</span><strong>${attempts.length}</strong><span>محاولة تدريب</span></article>
  </section>

  <section class="quick-section">
    <div class="section-head"><div><span class="eyebrow">اختصارات سريعة</span><h2>تبدأ بإيه؟</h2></div></div>
    <div class="quick-grid">
      <a class="quick-tile" href="#/subjects"><span>📚</span><strong>موادي</strong><small>الدروس والمحتوى</small><b>←</b></a>
      <a class="quick-tile" href="#/practice"><span>✍️</span><strong>اختبر نفسك</strong><small>كويز وتدريب</small><b>←</b></a>
      <a class="quick-tile" href="#/practice?tab=cards"><span>🃏</span><strong>مراجعة البطاقات</strong><small>${due ? due + ' بطاقة مستحقة' : 'ثبّت معلوماتك'}</small><b>←</b></a>
      <a class="quick-tile" href="#/library"><span>📖</span><strong>مكتبتي</strong><small>كتب وملفات ومحفوظات</small><b>←</b></a>
    </div>
  </section>

  <section class="recommend-section">
    <div class="section-head"><div><span class="eyebrow">اقتراح حسب وقتك</span><h2>🎯 ذاكر إيه دلوقتي؟</h2></div>
      <div class="chips time-choices" role="group" aria-label="الوقت المتاح">
        ${[15, 30, 60].map((m) => '<button class="chip-btn' + (m === recMinutes ? ' on' : '') + '" data-rec-min="' + m + '">' + m + ' د</button>').join('')}
      </div>
    </div>
    <div class="grid rec-grid" id="rec-grid">${recHtml()}</div>
  </section>

  <section class="subjects-snapshot">
    <div class="section-head"><div><span class="eyebrow">تابع تقدمك</span><h2>موادك الحالية</h2></div><a class="text-link" href="#/subjects">كل المواد ←</a></div>
    <div class="grid rec-grid">${topSubjects.map((s) => subjectCard(s, done)).join('')}</div>
  </section>

  <section class="today-plan-section">
    <div class="section-head"><div><span class="eyebrow">خطة التنفيذ</span><h2>🗓️ خطة النهارده</h2></div>
      <a class="text-link" href="#/planner">المخطط الكامل ←</a>
    </div>
    ${todayPlan ? (todayPlan.rest
      ? '<div class="empty">🌴 النهارده يوم راحة في خطتك. راجع بطاقاتك المستحقة لو حابب، أو ارتاح بضمير مرتاح.</div>'
      : '<section class="card today-plan-card"><p class="meta">أنجزت ' + todayDone + ' من ' + todayTasks.length + ' مهمة · ' + todayPlan.used + '/' + todayPlan.capacity + ' دقيقة مخططة</p><ul class="plan-tasks">' + todayTasks.map((x) => '<li class="plan-task' + (x.status === 'done' ? ' done' : '') + '"><a class="task-main" href="' + (x.kind === 'lesson' ? '#/lesson/' + x.subject + '/' + encodeURIComponent(x.lessonId) : x.kind === 'mock' ? '#/practice?mode=timed&subject=' + x.subject : x.kind === 'review' ? '#/practice?tab=cards' : '#/subjects/' + x.subject) + '"><span class="task-title">' + (x.status === 'done' ? '✅ ' : '') + escapeHtml(x.title) + '</span><span class="meta">' + (x.minutes ? x.minutes + ' دقيقة' : '') + '</span></a></li>').join('') + '</ul></section>')
      : '<div class="empty planner-empty"><p>لسه معندكش خطة يومية. خلّي المخطط يوزّع الدروس على وقتك لحد الامتحان.</p><p><a class="btn primary" href="#/planner">✨ اعمل خطة مذاكرة</a></p></div>'}
  </section>

  <section id="ann-box" class="announcements-section" hidden></section>
`;


  loadAnnouncements(view);
  view.querySelectorAll('[data-rec-min]').forEach((btn) => btn.addEventListener('click', () => {
    recMinutes = Number(btn.dataset.recMin);
    view.querySelectorAll('[data-rec-min]').forEach((b) =>
      b.classList.toggle('on', Number(b.dataset.recMin) === recMinutes));
    view.querySelector('#rec-grid').innerHTML = recHtml();
  }));
}

// Cohort announcements from Mina's Hub sheet (same Apps Script endpoint and
// cache key as the current site). Hidden entirely when empty/unreachable —
// never fake data. Rendered with textContent only.
const ANN_URL = 'https://script.google.com/macros/s/AKfycbykBXJyaxHApA7zQxZvzGQXZ_nz0D1kUoMlkTu8OHa5tqps5fbMtHHIMIpOntajWx1Low/exec?action=sheet';
async function loadAnnouncements(view) {
  const box = view.querySelector('#ann-box');
  if (!box) return;
  let items = null;
  try {
    const cache = JSON.parse(localStorage.getItem('fcai2-ann-cache') || 'null');
    if (cache && Date.now() - cache.at < 10 * 60 * 1000) items = cache.items;
  } catch { /* ignore */ }
  if (!items) {
    try {
      const res = await fetch(ANN_URL, { signal: AbortSignal.timeout(8000) });
      const data = await res.json();
      items = data?.sheet?.announcements || [];
      try { localStorage.setItem('fcai2-ann-cache', JSON.stringify({ at: Date.now(), items })); } catch { /* ignore */ }
    } catch { return; }
  }
  if (!Array.isArray(items) || !items.length) return;
  const sorted = [...items].sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0)).slice(0, 4);
  const head = document.createElement('div');
  head.className = 'section-head';
  const h = document.createElement('h2');
  h.textContent = '📣 إعلانات الدفعة';
  head.append(h);
  box.append(head);
  for (const a of sorted) {
    const card = document.createElement('div');
    card.className = 'card';
    const title = document.createElement('h3');
    title.textContent = String(a.title || a.text || 'إعلان');
    card.append(title);
    if (a.body || a.details) {
      const p = document.createElement('p');
      p.className = 'meta';
      p.textContent = String(a.body || a.details);
      card.append(p);
    }
    if (typeof a.url === 'string' && a.url.startsWith('https://')) {
      const link = document.createElement('a');
      link.href = a.url; link.target = '_blank'; link.rel = 'noopener';
      link.textContent = 'افتح الرابط ←';
      card.append(link);
    }
    box.append(card);
  }
  box.hidden = false;
}
