// Smart study planner — pure logic, same state shape as the current site
// (fcai2-planner-v1: {v, settings:{minutesPerDay, restDays}, generatedAt,
// plan:{days, coverage}}), rewritten as a clean module.
// Hard rules: daily load never exceeds available minutes; a subject's
// lessons only before its exam; exam day = light review, no new lessons;
// rest days empty; timed mock before each exam when it fits; whatever
// does not fit is declared in coverage.uncovered, never hidden.

export const WEEKDAY_AR = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
export const isDayKey = (k) => /^\d{4}-\d{2}-\d{2}$/.test(String(k || ''));
export const dayKeyOf = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const parseDayKey = (k) => new Date(`${k}T00:00:00`);
export function addDaysKey(k, n) {
  const d = parseDayKey(k); d.setDate(d.getDate() + n); return dayKeyOf(d);
}
export const daysBetweenKeys = (a, b) =>
  Math.round((parseDayKey(b) - parseDayKey(a)) / 86400000);

const TASK_KINDS = { lesson: 1, mock: 1, review: 1, exam: 1 };
function sanitizeTask(t) {
  if (!t || typeof t !== 'object' || !TASK_KINDS[t.kind]) return null;
  if (typeof t.id !== 'string' || !t.id || t.id.length > 220) return null;
  return {
    id: t.id, kind: t.kind,
    subject: typeof t.subject === 'string' ? t.subject.slice(0, 60) : '',
    subjectName: typeof t.subjectName === 'string' ? t.subjectName.slice(0, 80) : '',
    lessonId: typeof t.lessonId === 'string' ? t.lessonId.slice(0, 200) : '',
    title: typeof t.title === 'string' ? t.title.slice(0, 220) : '',
    minutes: Math.min(600, Math.max(0, parseInt(t.minutes, 10) || 0)),
    status: t.status === 'done' || t.status === 'cancelled' ? t.status : 'pending',
    postponed: !!t.postponed,
  };
}

export function sanitizePlanner(raw) {
  const out = { v: 1, settings: { minutesPerDay: 180, restDays: [] }, generatedAt: 0, plan: null };
  if (!raw || typeof raw !== 'object') return out;
  const s = raw.settings || {};
  if (Number.isFinite(s.minutesPerDay)) {
    out.settings.minutesPerDay = Math.min(720, Math.max(30, Math.round(s.minutesPerDay)));
  }
  if (Array.isArray(s.restDays)) {
    out.settings.restDays = [...new Set(s.restDays.map((d) => parseInt(d, 10)))]
      .filter((d) => d >= 0 && d <= 6);
  }
  out.generatedAt = Number.isFinite(raw.generatedAt) ? raw.generatedAt : 0;
  const p = raw.plan;
  if (p && Array.isArray(p.days)) {
    const days = [];
    for (const d of p.days.slice(0, 120)) {
      if (!d || !isDayKey(d.date)) continue;
      const tasks = (Array.isArray(d.tasks) ? d.tasks : []).map(sanitizeTask).filter(Boolean);
      const capacity = Math.min(720, Math.max(0, parseInt(d.capacity, 10) || 0));
      const used = tasks.reduce((a, t) => a + (t.status === 'cancelled' ? 0 : t.minutes), 0);
      days.push({
        date: d.date, weekday: parseDayKey(d.date).getDay(),
        rest: !!d.rest, exam: typeof d.exam === 'string' ? d.exam.slice(0, 60) : null,
        examName: typeof d.examName === 'string' ? d.examName.slice(0, 80) : '',
        capacity, used, over: used > capacity, tasks,
      });
    }
    out.plan = { days, coverage: p.coverage && typeof p.coverage === 'object' ? p.coverage : null };
  }
  return out;
}

export function subjectPriority(days, pct, best) {
  let score = 0; const reasons = [];
  if (days !== null && days !== undefined && days >= 0) {
    if (days <= 3) { score += 3; reasons.push('امتحانها قرب جداً'); }
    else if (days <= 7) { score += 2; reasons.push('امتحانها خلال أسبوع'); }
    else if (days <= 14) { score += 1; reasons.push('امتحانها خلال أسبوعين'); }
  }
  if (pct < 50) { score += 2; reasons.push('لسه مخلصتش نص دروسها'); }
  else if (pct < 85) { score += 1; reasons.push('فيه دروس متبقية'); }
  if (best !== null && best !== undefined && best < 60) { score += 2; reasons.push('أفضل نتيجة اختبار فيها ضعيفة'); }
  else if (best === null || best === undefined) { score += 1; reasons.push('لسه مختبرتش نفسك فيها'); }
  return { score, level: score >= 4 ? 'عالية' : score >= 2 ? 'متوسطة' : 'عادية', reasons };
}

// input: {today, minutesPerDay, restDays, mistakes, dueCards,
//   subjects:[{slug,name,weight,examDate,lessons:[{id,title,minutes,done}]}],
//   accuracy:{slug:pct|null}}
export function generatePlan(input) {
  const today = isDayKey(input.today) ? input.today : dayKeyOf(new Date());
  const cap = Math.min(720, Math.max(30, Math.round(input.minutesPerDay || 180)));
  const rest = new Set(input.restDays || []);
  const accuracy = input.accuracy || {};
  const subjects = (input.subjects || []).map((s) => {
    const remaining = (s.lessons || []).filter((l) => !l.done);
    const examDate = isDayKey(s.examDate) ? s.examDate : null;
    const daysToExam = examDate ? daysBetweenKeys(today, examDate) : null;
    const acc = accuracy[s.slug] ?? null;
    let score = (s.weight || 1) * 2 + (acc === null ? 1 : (100 - acc) / 25);
    if (daysToExam !== null && daysToExam >= 0) {
      score += daysToExam <= 3 ? 8 : daysToExam <= 7 ? 5 : daysToExam <= 14 ? 2.5 : 0;
    }
    return {
      slug: s.slug, name: s.name, weight: s.weight || 1, examDate, daysToExam,
      queue: remaining.slice(), remainingTotal: remaining.length,
      remainingMinutes: remaining.reduce((a, l) => a + (l.minutes || 25), 0),
      score, scheduled: 0,
    };
  });
  const futureExams = subjects.filter((s) => s.examDate && s.daysToExam >= 0)
    .sort((a, b) => a.daysToExam - b.daysToExam);
  const horizon = futureExams.length ? futureExams.at(-1).examDate : addDaysKey(today, 13);
  const examByDate = Object.fromEntries(futureExams.map((s) => [s.examDate, s]));
  // Deadline pressure: remaining lessons needing >80% of the energy of the
  // days before the exam get a big priority boost so they are not deferred.
  for (const s of subjects) {
    if (!s.examDate || s.daysToExam < 0 || !s.remainingMinutes) continue;
    let studyDays = 0;
    for (let d = today; daysBetweenKeys(d, s.examDate) > 0; d = addDaysKey(d, 1)) {
      if (!rest.has(parseDayKey(d).getDay()) && !examByDate[d]) studyDays++;
    }
    if ((studyDays > 0 && s.remainingMinutes / studyDays > cap * 0.8) ||
        (studyDays === 0 && s.remainingTotal)) s.score += 10;
  }
  const ordered = subjects.slice().sort((a, b) =>
    (b.score - a.score) ||
    ((a.daysToExam ?? 999) - (b.daysToExam ?? 999)));

  const days = [], dayByDate = {};
  for (let dk = today; daysBetweenKeys(dk, horizon) >= 0; dk = addDaysKey(dk, 1)) {
    const wd = parseDayKey(dk).getDay();
    const examSubj = examByDate[dk] || null;
    const isRest = rest.has(wd) && !examSubj;
    const day = {
      date: dk, weekday: wd, rest: isRest,
      exam: examSubj ? examSubj.slug : null, examName: examSubj ? examSubj.name : '',
      capacity: isRest ? 0 : examSubj ? Math.min(cap, 60) : cap,
      used: 0, over: false, tasks: [],
    };
    days.push(day); dayByDate[dk] = day;
  }
  const fits = (day, minutes) => day.used + minutes <= day.capacity;
  const addTask = (day, task) => { day.tasks.push(task); day.used += task.minutes; };

  // 1) Timed mock 2 days before each exam (then 1, then 3).
  let mocksPlaced = 0, mocksSkipped = 0;
  for (const s of futureExams) {
    if (s.daysToExam === 0) { mocksSkipped++; continue; }
    const mockMin = Math.min(45, cap);
    let placed = false;
    for (const back of [2, 1, 3]) {
      if (placed) break;
      const cand = dayByDate[addDaysKey(s.examDate, -back)];
      if (!cand || cand.rest || cand.exam || !fits(cand, mockMin)) continue;
      addTask(cand, {
        id: `mock:${s.slug}`, kind: 'mock', subject: s.slug, subjectName: s.name,
        lessonId: '', title: `امتحان تجريبي موقّت — ${s.name}`,
        minutes: mockMin, status: 'pending', postponed: false,
      });
      placed = true; mocksPlaced++;
    }
    if (!placed) mocksSkipped++;
  }
  // 2) Daily review session (due cards / past mistakes) on study days.
  const reviewMin = cap >= 90 ? 15 : cap >= 60 ? 10 : 0;
  if (reviewMin) {
    for (const day of days) {
      if (day.rest) continue;
      const mins = day.exam ? Math.min(30, day.capacity) : reviewMin;
      if (mins > 0 && fits(day, mins)) {
        addTask(day, {
          id: `review:${day.date}`, kind: 'review', subject: '', subjectName: '',
          lessonId: '',
          title: day.exam
            ? 'مراجعة خفيفة قبل الامتحان — بطاقات وأخطاء سابقة'
            : 'جلسة مراجعة — بطاقات مستحقة وأخطاء سابقة إن وجدت',
          minutes: mins, status: 'pending', postponed: false,
        });
      }
    }
  }
  // 3) Lessons in priority rounds each day (interleaved subjects).
  for (const day of days) {
    if (day.rest || day.exam) continue;
    let progressed = true;
    while (progressed) {
      progressed = false;
      for (const s of ordered) {
        if (!s.queue.length) continue;
        if (s.examDate && daysBetweenKeys(day.date, s.examDate) <= 0) continue;
        const lesson = s.queue[0];
        const mins = Math.max(5, lesson.minutes || 25);
        if (!fits(day, mins)) continue;
        s.queue.shift(); s.scheduled++;
        addTask(day, {
          id: `lesson:${s.slug}:${lesson.id}`, kind: 'lesson', subject: s.slug,
          subjectName: s.name, lessonId: lesson.id, title: lesson.title,
          minutes: mins, status: 'pending', postponed: false,
        });
        progressed = true;
      }
    }
  }
  for (const day of days) {
    if (day.exam) {
      day.tasks.unshift({
        id: `exam:${day.exam}`, kind: 'exam', subject: day.exam, subjectName: day.examName,
        lessonId: '', title: `امتحان ${day.examName} — بالتوفيق!`,
        minutes: 0, status: 'pending', postponed: false,
      });
    }
  }
  const uncovered = [], perSubject = {};
  let totalRemaining = 0, totalScheduled = 0;
  for (const s of subjects) {
    totalRemaining += s.remainingTotal; totalScheduled += s.scheduled;
    perSubject[s.slug] = {
      name: s.name, remaining: s.remainingTotal, scheduled: s.scheduled,
      uncovered: s.queue.length, examDate: s.examDate,
    };
    for (const l of s.queue) {
      uncovered.push({ subject: s.slug, subjectName: s.name, lessonId: l.id, title: l.title, minutes: l.minutes || 25 });
    }
  }
  return {
    days,
    coverage: {
      today, horizon, minutesPerDay: cap,
      totalRemaining, scheduled: totalScheduled,
      uncoveredCount: uncovered.length, uncovered: uncovered.slice(0, 60),
      perSubject, mocksPlaced, mocksSkipped,
      studyDays: days.filter((d) => !d.rest && !d.exam).length,
      restDaysCount: days.filter((d) => d.rest).length,
      totalCapacityMin: days.reduce((a, d) => a + d.capacity, 0),
      totalPlannedMin: days.reduce((a, d) => a + d.used, 0),
      mistakesAtGeneration: input.mistakes || 0, dueCardsAtGeneration: input.dueCards || 0,
    },
  };
}

// Merge an old plan's task state into a regenerated plan: done/cancelled
// stay; postponed tasks stay on their postponed date (flagged over if the
// day exceeds capacity — declared, not hidden).
export function mergePlanState(newPlan, oldPlan, today) {
  if (!oldPlan || !Array.isArray(oldPlan.days)) return newPlan;
  const oldById = {};
  for (const d of oldPlan.days) {
    for (const t of d.tasks || []) oldById[t.id] = { task: t, date: d.date };
  }
  const dayByDate = Object.fromEntries(newPlan.days.map((d) => [d.date, d]));
  const moved = [];
  for (const day of newPlan.days) {
    day.tasks = day.tasks.filter((t) => {
      const old = oldById[t.id];
      if (!old) return true;
      if (old.task.status === 'done' || old.task.status === 'cancelled') {
        t.status = old.task.status; return true;
      }
      if (old.task.postponed && old.date !== day.date && old.date >= today && dayByDate[old.date]) {
        t.postponed = true; moved.push({ task: t, to: old.date }); return false;
      }
      return true;
    });
  }
  for (const m of moved) dayByDate[m.to].tasks.push(m.task);
  for (const day of newPlan.days) {
    day.used = day.tasks.reduce((a, t) => a + (t.status === 'cancelled' ? 0 : t.minutes), 0);
    day.over = day.used > day.capacity;
  }
  return newPlan;
}
