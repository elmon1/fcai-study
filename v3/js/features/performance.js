import { store, todayKey } from '../core/store.js';
import { loadQuestions, loadCards, loadingHtml, errorHtml } from '../core/data.js';
import {
  computeAnalytics, masteryEstimate, activityDays, streakOf,
  sanitizeFocus, studyTime,
} from '../core/analytics.js';
import { sanitizeFsrs } from '../core/fsrs.js';
import { sanitizePlanner, WEEKDAY_AR } from '../core/planner.js';
import { escapeHtml } from '../core/search.js';

const bar = (pct) => `<div class="progress" role="progressbar" aria-valuenow="${pct ?? 0}"
  aria-valuemin="0" aria-valuemax="100"><i style="width:${pct ?? 0}%"></i></div>`;

function trendSvg(trend) {
  if (trend.length < 2) return '';
  const w = 640, h = 160, pad = 24;
  const pts = trend.map((p, i) => {
    const x = pad + (i / (trend.length - 1)) * (w - pad * 2);
    const y = h - pad - (p.pct / 100) * (h - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
  return `<div class="chart-scroll"><svg class="trend" viewBox="0 0 ${w} ${h}" role="img"
    aria-label="منحنى نتائج المحاولات عبر الزمن">
    <line x1="${pad}" y1="${h - pad}" x2="${w - pad}" y2="${h - pad}" class="axis"/>
    <polyline points="${pts}" fill="none" class="trend-line"/>
    ${trend.map((p, i) => {
      const [x, y] = pts.split(' ')[i].split(',');
      return `<circle cx="${x}" cy="${y}" r="4" class="trend-dot"><title>${p.pct}%</title></circle>`;
    }).join('')}
  </svg></div>`;
}

export async function renderPerformance(view, { subjects }) {
  view.innerHTML = loadingHtml;
  let questions, cards;
  try {
    [questions, cards] = await Promise.all([loadQuestions(), loadCards()]);
  } catch { view.innerHTML = errorHtml(); return; }

  const today = todayKey();
  const fsrs = sanitizeFsrs(store.fsrsRaw());
  const focus = sanitizeFocus(store.focusRaw());
  const attempts = store.attempts();
  const done = store.done();
  const byId = Object.fromEntries(questions.map((q) => [q.id, q]));
  const a = computeAnalytics({
    attempts, qstatsItems: store.qstats().items, questionsById: byId,
    fsrs, cardsTotal: cards.length, done,
    totals: Object.fromEntries(subjects.map((s) => [s.slug, s.lessons.length])),
    names: Object.fromEntries(subjects.map((s) => [s.slug, s.name])),
    today, focusSessions: focus.sessions,
  });
  const streak = streakOf(activityDays({
    attempts, fsrsDays: fsrs.stats.days, focusSessions: focus.sessions,
  }), today);
  const time = studyTime({ focusSessions: focus.sessions, attempts, todayKey: today });
  const planner = sanitizePlanner(store.plannerRaw());
  const dailyGoalMin = planner.settings.minutesPerDay;
  const goalPct = dailyGoalMin ? Math.min(100, Math.round((time.focusTodayMin / dailyGoalMin) * 100)) : 0;

  // Mastery per subject: completion + accuracy + card coverage + retention.
  const cardsBySubject = {};
  for (const c of cards) {
    cardsBySubject[c.subject] ??= { total: 0, seen: 0 };
    cardsBySubject[c.subject].total++;
    if (fsrs.cards[c.id]) cardsBySubject[c.subject].seen++;
  }
  const accBySlug = Object.fromEntries(a.subjectAccuracy.map((r) => [r.slug, r.pct]));
  const mastery = subjects.map((s) => {
    const prog = a.progress.find((p) => p.slug === s.slug);
    const cb = cardsBySubject[s.slug] || { total: 0, seen: 0 };
    return masteryEstimate({
      slug: s.slug, name: s.name,
      completionPct: prog?.pct ?? 0,
      accuracyPct: accBySlug[s.slug] ?? null,
      reviewPct: cb.total && cb.seen ? Math.round((cb.seen / cb.total) * 100) : null,
      retentionPct: a.cards.retentionPct,
    });
  }).sort((x, y) => (x.pct ?? -1) - (y.pct ?? -1));

  const maxAct = Math.max(1, ...a.last14.map((d) => d.attempts + d.reviews));
  const empty = (msg) => `<div class="empty">${msg}</div>`;

  view.innerHTML = `
  <div class="section-head"><h3>📈 أدائي</h3>
    <span class="meta">من بياناتك الفعلية على جهازك — لا أرقام مخترعة</span></div>

  <div class="stat-row">
    <div class="stat"><b>${streak} 🔥</b><span>سلسلة أيام نشاط</span></div>
    <div class="stat"><b>${a.attemptsSummary.count}</b><span>محاولة كويز مسجلة</span></div>
    <div class="stat"><b>${a.attemptsSummary.accuracy ?? '—'}${a.attemptsSummary.accuracy !== null ? '%' : ''}</b><span>دقة إجمالية</span></div>
    <div class="stat"><b>${a.cards.due}</b><span>بطاقة مستحقة النهاردة</span></div>
  </div>

  <section class="card">
    <h3>⏱️ وقت مذاكرتك وهدف اليوم</h3>
    ${time.hasFocusData ? `
      <div class="stat-row">
        <div class="stat"><b>${time.focusTodayMin}</b><span>دقيقة تركيز النهاردة (${time.sessionsToday} جلسة)</span></div>
        <div class="stat"><b>${time.focusWeekMin}</b><span>دقيقة تركيز آخر 7 أيام</span></div>
        <div class="stat"><b>${time.quizTodayMin}</b><span>دقيقة كويزات مسجلة النهاردة</span></div>
      </div>
      <p class="meta">هدفك اليومي من المخطط: ${dailyGoalMin} دقيقة — أنجزت ${goalPct}% منه بجلسات التركيز.</p>
      ${bar(goalPct)}`
    : `<p class="meta">لسه مفيش جلسات تركيز مسجلة، فمش هنخترع وقت مذاكرة.
       ${time.quizWeekMin ? `المسجل فعلياً: ${time.quizWeekMin} دقيقة في كويزات آخر 7 أيام.` : ''}
       جلسات البومودورو في النسخة الحالية بتتسجل هنا تلقائياً لما تخلصها.</p>`}
    <p class="meta">بطاقات النهاردة: ${a.cards.doneToday}/${a.cards.goal} (هدفك اليومي للمراجعة)
      ${a.cards.retentionPct !== null
        ? `· احتفاظ المراجعة ${a.cards.retentionPct}% من ${a.cards.matureReviews} مراجعة ناضجة`
        : '· الاحتفاظ هيظهر بعد مراجعات ناضجة كفاية'}</p>
  </section>

  <section class="card">
    <h3>🎯 إتقان المواد (تقدير متعدد الإشارات)</h3>
    <p class="meta">تقدير من إنجاز الدروس + دقة الأسئلة + تغطية البطاقات + الاحتفاظ — قراءة الدرس لوحدها مش إتقان.</p>
    ${mastery.map((m) => `<div class="analysis-row wrap-row">
      <span><a href="#/subjects/${m.slug}">${escapeHtml(m.name)}</a>
      <small class="meta">${m.signals.map((s) => `${s.label} ${s.value}%`).join(' · ')}</small></span>
      <span class="mastery-cell">${bar(m.pct)}<strong>${m.pct ?? '—'}%</strong></span>
    </div>`).join('')}
  </section>

  <section class="card">
    <h3>📊 دقة الأسئلة حسب المادة</h3>
    ${a.subjectAccuracy.length ? a.subjectAccuracy.map((r) => `
      <div class="analysis-row wrap-row"><span>${escapeHtml(r.name)}
        <small class="meta">${r.correct}/${r.scored} إجابة مصححة · شفت ${r.seen} سؤالاً</small></span>
        <span class="mastery-cell">${bar(r.pct)}<strong>${r.pct}%</strong></span></div>`).join('')
      : empty('لسه مفيش إجابات مصححة مسجلة. ابدأ كويزاً من التدريب وهتظهر دقتك هنا.')}
  </section>

  <section class="card">
    <h3>🧩 أضعف الدروس (3 إجابات مصححة فأكثر)</h3>
    ${a.lessonAccuracy.length ? a.lessonAccuracy.map((r) => `
      <div class="analysis-row wrap-row"><span>
        <a href="#/lesson/${r.subject}/${encodeURIComponent(r.lessonId)}">${escapeHtml(r.lessonTitle)}</a>
        <small class="meta">${escapeHtml(r.subjectName)} · ${r.correct}/${r.scored}</small></span>
        <span class="row"><strong>${r.pct}%</strong>
        <a class="btn small" href="#/practice?mode=lesson&subject=${r.subject}&lesson=${encodeURIComponent(r.lessonId)}">تدرّب</a></span>
      </div>`).join('')
      : empty('محتاجين 3 إجابات مصححة على الأقل في درس واحد عشان نحكم على ضعفه بصدق.')}
  </section>

  <section class="card">
    <h3>📉 نتائج محاولاتك عبر الزمن</h3>
    ${a.trend.length >= 2 ? `${trendSvg(a.trend)}
      <p class="meta">${a.trend.length} محاولة · آخر نتيجة ${a.attemptsSummary.lastPct}% · المتوسط ${a.attemptsSummary.avgPct}%</p>`
      : empty(a.trend.length === 1
        ? `محاولة واحدة مسجلة (${a.attemptsSummary.lastPct}%) — المنحنى يظهر من محاولتين.`
        : 'لا محاولات مسجلة بعد.')}
  </section>

  <section class="card">
    <h3>🗓️ نشاط آخر 14 يوماً</h3>
    <p class="meta">نشطت ${a.activeDays14} من 14 يوماً (كويزات + مراجعات بطاقات).</p>
    <div class="chart-scroll"><div class="activity-bars">
      ${a.last14.map((d) => `<div class="act-col" title="${d.date}: ${d.attempts} كويز، ${d.reviews} مراجعة">
        <div class="act-bar" style="height:${Math.round(((d.attempts + d.reviews) / maxAct) * 100)}%"></div>
        <span>${WEEKDAY_AR[d.weekday].slice(0, 3)}</span><small>${d.date.slice(8)}</small>
      </div>`).join('')}
    </div></div>
  </section>

  <section class="card">
    <h3>🔁 أخطاء متكررة (غلط مرتين فأكثر)</h3>
    ${a.repeatedMistakes.length ? `
      <p class="meta">${a.repeatedCount} سؤالاً غلطت فيه مرتين فأكثر — دول أولوية قبل الفاينل.</p>
      ${a.repeatedMistakes.map((r) => `<div class="analysis-row wrap-row">
        <span>${escapeHtml(r.q.slice(0, 140))}${r.q.length > 140 ? '…' : ''}
        <small class="meta">${escapeHtml(r.subjectName)} · غلط ${r.wrong} · صح ${r.correct}</small></span>
        <a class="btn small" href="#/lesson/${r.subject}/${encodeURIComponent(r.lessonId)}">الدرس</a>
      </div>`).join('')}
      <p><a class="btn primary" href="#/practice?mode=mistakes">✍️ أعد أخطائي السابقة</a>
      <a class="btn" href="#/practice?tab=mistakes">📓 دفتر الأخطاء</a></p>`
      : empty('لا أخطاء متكررة مسجلة — يا إما لسه مبدأتش، يا إما ماشي صح 👏')}
  </section>

  <section class="card">
    <h3>🃏 البطاقات والتقدم</h3>
    <div class="stat-row">
      <div class="stat"><b>${a.cards.seen}/${a.cards.total}</b><span>بطاقة بدأتها</span></div>
      <div class="stat"><b>${a.cards.reviews}</b><span>مراجعة إجمالاً</span></div>
      <div class="stat"><b>${a.cards.fresh}</b><span>بطاقة جديدة متبقية</span></div>
    </div>
    ${a.progress.map((p) => `<div class="analysis-row wrap-row">
      <span><a href="#/subjects/${p.slug}">${escapeHtml(p.name)}</a>
      <small class="meta">أنجزت ${p.n}/${p.total} درساً</small></span>
      <span class="mastery-cell">${bar(p.pct)}<strong>${p.pct}%</strong></span></div>`).join('')}
  </section>`;
}
