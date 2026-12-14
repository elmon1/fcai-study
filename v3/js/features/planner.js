import { store, subjectProgress, dueCards, daysUntil, todayKey } from '../core/store.js';
import {
  sanitizePlanner, generatePlan, mergePlanState,
  WEEKDAY_AR, addDaysKey, parseDayKey,
} from '../core/planner.js';
import { accuracyFromAttempts } from '../core/analytics.js';
import { sanitizeFsrs } from '../core/fsrs.js';
import { escapeHtml } from '../core/search.js';

const KIND_ICON = { lesson: '📖', mock: '⏱️', review: '🃏', exam: '🎓' };

function taskHref(t) {
  if (t.kind === 'lesson') return `#/lesson/${t.subject}/${encodeURIComponent(t.lessonId)}`;
  if (t.kind === 'mock') return `#/practice?mode=timed&subject=${t.subject}`;
  if (t.kind === 'review') return '#/practice?tab=cards';
  return `#/subjects/${t.subject}`;
}

export function renderPlanner(view, { subjects }, params) {
  let state = sanitizePlanner(store.plannerRaw());
  let viewMode = ['today', 'week', 'all'].includes(params.get('view')) ? params.get('view') : 'week';
  const today = todayKey();
  const upcoming = subjects
    .filter((s) => s.examDate && daysUntil(s.examDate) >= 0)
    .sort((a, b) => a.examDate.localeCompare(b.examDate));

  function persist() { store.savePlanner(state); }

  function generate() {
    const done = store.done();
    const qstats = store.qstats().items;
    const mistakes = Object.values(qstats).filter((e) => e.last === 0).length;
    const due = dueCards(sanitizeFsrs(store.fsrsRaw()));
    const plan = generatePlan({
      today,
      minutesPerDay: state.settings.minutesPerDay,
      restDays: state.settings.restDays,
      mistakes, dueCards: due,
      accuracy: accuracyFromAttempts(store.attempts()),
      subjects: subjects.map((s) => ({
        slug: s.slug, name: s.name, weight: s.weight, examDate: s.examDate,
        lessons: s.lessons.map((l) => ({ ...l, done: !!done[`${s.slug}:${l.id}`] })),
      })),
    });
    state.plan = mergePlanState(plan, state.plan, today);
    state.generatedAt = Date.now();
    persist();
    paint();
  }

  function findTask(date, id) {
    const day = state.plan?.days.find((d) => d.date === date);
    return { day, task: day?.tasks.find((t) => t.id === id) };
  }
  function recompute(day) {
    day.used = day.tasks.reduce((a, t) => a + (t.status === 'cancelled' ? 0 : t.minutes), 0);
    day.over = day.used > day.capacity;
  }

  function taskRow(day, t) {
    const doneCls = t.status === 'done' ? ' done' : t.status === 'cancelled' ? ' cancelled' : '';
    const actions = t.kind === 'exam' ? '' : `
      <span class="task-actions">
        <button class="btn small" data-act="toggle" data-date="${day.date}" data-id="${escapeHtml(t.id)}"
          aria-label="${t.status === 'done' ? 'إلغاء إنجاز' : 'تعليم منجز'}">${t.status === 'done' ? '↩️' : '✅'}</button>
        ${t.status === 'pending' ? `<button class="btn small" data-act="postpone" data-date="${day.date}" data-id="${escapeHtml(t.id)}" aria-label="تأجيل لليوم التالي">⏭️ غداً</button>` : ''}
        <button class="btn small" data-act="cancel" data-date="${day.date}" data-id="${escapeHtml(t.id)}"
          aria-label="${t.status === 'cancelled' ? 'استرجاع' : 'إلغاء'}">${t.status === 'cancelled' ? 'استرجع' : 'إلغاء'}</button>
      </span>`;
    return `<li class="plan-task${doneCls}">
      <a class="task-main" href="${taskHref(t)}">
        <span aria-hidden="true">${KIND_ICON[t.kind] || '•'}</span>
        <span class="task-title">${escapeHtml(t.title)}${t.postponed ? ' <span class="chip">مؤجلة</span>' : ''}</span>
        <span class="meta">${t.minutes ? `${t.minutes} دقيقة` : ''}${t.subjectName && t.kind === 'lesson' ? ` · ${escapeHtml(t.subjectName)}` : ''}</span>
      </a>${actions}</li>`;
  }

  function dayCard(day) {
    const isToday = day.date === today;
    const label = `${WEEKDAY_AR[day.weekday]} ${day.date.slice(5)}${isToday ? ' — النهاردة' : ''}`;
    if (day.rest) {
      return `<section class="card plan-day rest"><h3>${label}</h3><p class="meta">🌴 يوم راحة</p></section>`;
    }
    const tasks = day.tasks.length
      ? `<ul class="plan-tasks">${day.tasks.map((t) => taskRow(day, t)).join('')}</ul>`
      : '<p class="meta">لا مهام مجدولة في اليوم ده.</p>';
    return `<section class="card plan-day${isToday ? ' today' : ''}${day.exam ? ' exam-day' : ''}">
      <div class="row between wrap"><h3>${label}${day.exam ? ` · 🎓 فاينل ${escapeHtml(day.examName)}` : ''}</h3>
      <span class="chip${day.over ? ' hot' : ''}">${day.used}/${day.capacity} دقيقة${day.over ? ' ⚠️ فوق المتاح (مؤجل)' : ''}</span></div>
      ${tasks}</section>`;
  }

  function paint() {
    const plan = state.plan;
    const cov = plan?.coverage;
    const restChips = WEEKDAY_AR.map((name, i) =>
      `<button type="button" class="chip-btn${state.settings.restDays.includes(i) ? ' on' : ''}"
        data-rest="${i}" aria-pressed="${state.settings.restDays.includes(i)}">${name}</button>`).join('');
    let daysHtml = '';
    if (plan) {
      let days = plan.days.filter((d) => d.date >= today);
      if (viewMode === 'today') days = days.filter((d) => d.date === today);
      else if (viewMode === 'week') days = days.filter((d) => d.date <= addDaysKey(today, 6));
      daysHtml = days.length ? days.map(dayCard).join('')
        : '<div class="empty">لا أيام في العرض ده — جرّب عرض الكل أو أعد توليد الخطة.</div>';
    }
    view.innerHTML = `
    <div class="chips hub-tabs" role="tablist" aria-label="اليوم والمخطط">
      <a class="chip-btn" role="tab" aria-selected="false" href="#/home">🏠 اليوم</a>
      <a class="chip-btn on" role="tab" aria-selected="true" href="#/planner">🗓️ المخطط الكامل</a>
    </div>
    <div class="section-head"><h2>🗓️ مخطط المذاكرة</h2>
      <span class="meta">جدول الفاينل مبدئي قابل للتعديل</span></div>

    <section class="card">
      <h3>⏳ مواعيد الفاينل</h3>
      <div class="chips">${upcoming.map((s) => {
        const d = daysUntil(s.examDate);
        return `<a class="chip${d <= 10 ? ' hot' : ''}" href="#/subjects/${s.slug}">${escapeHtml(s.name)}: ${d === 0 ? 'النهاردة' : `بعد ${d} يوم`} (${s.examDate})</a>`;
      }).join('') || '<span class="meta">لا امتحانات قادمة في الجدول الحالي.</span>'}</div>
    </section>

    <section class="card">
      <h3>⚙️ إعدادات خطتك</h3>
      <p class="meta">وقت المذاكرة اليومي ده هو نفسه اللي في <a href="#/me?tab=settings">👤 أنا ← الإعدادات</a> — قيمة واحدة في مكانين للعرض بس.</p>
      <label>دقائق متاحة يومياً
        <input type="number" id="plan-minutes" min="30" max="720" step="15"
          value="${state.settings.minutesPerDay}" inputmode="numeric"></label>
      <p class="meta">أيام راحة أسبوعية (اختياري):</p>
      <div class="chips" id="plan-rest">${restChips}</div>
      <button class="btn primary big" id="plan-generate">${plan ? '🔄 أعد توليد الخطة' : '✨ ولّد خطتي لحد آخر فاينل'}</button>
      <p class="meta">الخطة توزع دروسك غير المنجزة حسب قرب الامتحان وأولوية المادة وضعف نتائجك،
      مع مراجعة يومية وامتحان تجريبي قبل كل مادة — والحمل اليومي لا يتجاوز وقتك أبداً.
      إعادة التوليد تحافظ على المنجز والملغي والمؤجل.</p>
    </section>

    ${cov ? `<section class="card">
      <h3>📋 ملخص التغطية</h3>
      <div class="stat-row">
        <div class="stat"><b>${cov.scheduled}/${cov.totalRemaining}</b><span>درساً مجدولاً من المتبقي</span></div>
        <div class="stat"><b>${cov.mocksPlaced}</b><span>امتحاناً تجريبياً${cov.mocksSkipped ? ` (${cov.mocksSkipped} تعذّر)` : ''}</span></div>
        <div class="stat"><b>${cov.studyDays}</b><span>يوم مذاكرة · ${cov.restDaysCount} راحة</span></div>
        <div class="stat"><b>${Math.round(cov.totalPlannedMin / 60)}</b><span>ساعة مخططة إجمالاً</span></div>
      </div>
      ${cov.uncoveredCount ? `<p class="warn-text">⚠️ بصراحة: <strong>${cov.uncoveredCount} درساً</strong>
        مش هيتغطى بوقتك الحالي قبل امتحاناتها
        (${Object.values(cov.perSubject).filter((p) => p.uncovered)
          .map((p) => `${escapeHtml(p.name)}: ${p.uncovered}`).join('، ')}).
        زوّد الدقائق اليومية أو قلّل أيام الراحة وأعد التوليد.</p>`
        : '<p class="meta">✅ كل دروسك المتبقية متغطية في الخطة قبل امتحاناتها.</p>'}
    </section>` : ''}

    ${plan ? `<div class="chips view-toggle" role="tablist" aria-label="عرض الخطة">
      ${[['today', 'النهاردة'], ['week', 'الأسبوع ده'], ['all', 'الكل']].map(([id, label]) =>
        `<button class="chip-btn${viewMode === id ? ' on' : ''}" data-view="${id}">${label}</button>`).join('')}
    </div>
    <div class="plan-days">${daysHtml}</div>`
      : '<div class="empty">لسه مولّدتش خطة. ظبّط وقتك اليومي ودوس «ولّد خطتي».</div>'}`;

    view.querySelector('#plan-minutes').addEventListener('change', (e) => {
      const v = Math.min(720, Math.max(30, Math.round(Number(e.target.value) || 180)));
      state.settings.minutesPerDay = v; e.target.value = v; persist();
    });
    view.querySelectorAll('[data-rest]').forEach((btn) => btn.addEventListener('click', () => {
      const d = Number(btn.dataset.rest);
      const set = new Set(state.settings.restDays);
      set.has(d) ? set.delete(d) : set.add(d);
      state.settings.restDays = [...set].sort();
      persist(); paint();
    }));
    view.querySelector('#plan-generate').addEventListener('click', generate);
    view.querySelectorAll('[data-view]').forEach((btn) => btn.addEventListener('click', () => {
      viewMode = btn.dataset.view; paint();
    }));
    view.querySelectorAll('[data-act]').forEach((btn) => btn.addEventListener('click', () => {
      const { day, task } = findTask(btn.dataset.date, btn.dataset.id);
      if (!day || !task) return;
      if (btn.dataset.act === 'toggle') {
        task.status = task.status === 'done' ? 'pending' : 'done';
        if (task.kind === 'lesson') {
          store.setDone(`${task.subject}:${task.lessonId}`, task.status === 'done');
        }
      } else if (btn.dataset.act === 'cancel') {
        task.status = task.status === 'cancelled' ? 'pending' : 'cancelled';
      } else if (btn.dataset.act === 'postpone') {
        const nextDate = addDaysKey(day.date, 1);
        let next = state.plan.days.find((d) => d.date === nextDate);
        if (!next) {
          next = {
            date: nextDate, weekday: parseDayKey(nextDate).getDay(), rest: false,
            exam: null, examName: '', capacity: state.settings.minutesPerDay,
            used: 0, over: false, tasks: [],
          };
          state.plan.days.push(next);
          state.plan.days.sort((a, b) => a.date.localeCompare(b.date));
        }
        day.tasks = day.tasks.filter((t) => t.id !== task.id);
        task.postponed = true;
        next.tasks.push(task);
        recompute(next);
      }
      recompute(day);
      persist(); paint();
    }));
  }
  paint();
}
