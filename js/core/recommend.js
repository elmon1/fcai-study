// «ذاكر ايه دلوقتي؟» — transparent recommendation over real signals.
// input: {minutes, mistakes, flagged, dueCards, attemptsCount,
//   subjects:[{slug,name,weight,examDays,pctDone,best,accuracy,
//              nextLesson:{id,title,minutes}|null}]}
// Every candidate carries a declared reason; available time really
// changes the ranking. Hrefs route inside v3.
import { subjectPriority } from './planner.js';

export function recommendNow(input) {
  const minutes = [15, 30, 60].includes(input.minutes) ? input.minutes : 30;
  const cands = [];
  if (input.dueCards > 0) {
    cands.push({
      kind: 'cards', title: `راجع بطاقاتك المستحقة (${input.dueCards})`,
      reason: `عندك ${input.dueCards} بطاقة مستحقة النهاردة — المراجعة في معادها هي اللي بتثبّت المعلومة في الذاكرة الطويلة.`,
      href: '#/practice?tab=cards',
      estMin: Math.min(minutes, Math.max(5, Math.ceil(input.dueCards * 0.5))),
      score: 52 + Math.min(28, input.dueCards) + (minutes <= 15 ? 12 : 0),
    });
  }
  if (input.mistakes > 0) {
    cands.push({
      kind: 'mistakes', title: `صحّح أخطاءك السابقة (${input.mistakes} سؤال)`,
      reason: 'دي أسئلة غلطت فيها آخر مرة — إصلاحها قبل الفاينل أعلى قيمة من أسئلة جديدة.',
      href: '#/practice?mode=mistakes', estMin: minutes,
      score: 48 + Math.min(24, input.mistakes) + (minutes <= 15 ? 6 : 0),
    });
  }
  for (const s of input.subjects || []) {
    const prio = subjectPriority(s.examDays, s.pctDone, s.best);
    if (s.nextLesson) {
      const fit = s.nextLesson.minutes <= minutes;
      const score = prio.score * 8 + (s.weight || 1) * 3 +
        (s.accuracy !== null && s.accuracy !== undefined && s.accuracy < 60 ? 10 : 0) +
        (fit ? 10 : -Math.min(20, (s.nextLesson.minutes - minutes) / 3));
      let why = prio.reasons.length ? prio.reasons.join('، ') : 'لسه فيها دروس متبقية';
      if (s.examDays !== null && s.examDays !== undefined && s.examDays >= 0) {
        why += ` — فاينلها بعد ${s.examDays} يوم`;
      }
      cands.push({
        kind: 'lesson', subject: s.slug,
        title: `درس ${s.name}: ${s.nextLesson.title}`,
        reason: why + (fit ? '، والدرس يخلص في وقتك المتاح.' : '، بس الدرس أطول من وقتك — ابدأ فيه وكمّله بعدين.'),
        href: `#/lesson/${s.slug}/${encodeURIComponent(s.nextLesson.id)}`,
        estMin: s.nextLesson.minutes, score,
      });
    }
    if (s.examDays !== null && s.examDays !== undefined && s.examDays >= 0 &&
        s.examDays <= 7 && s.pctDone >= 40) {
      cands.push({
        kind: 'mock', subject: s.slug,
        title: `امتحان تجريبي موقّت — ${s.name}`,
        reason: `فاينل ${s.name} بعد ${s.examDays} يوم وخلصت ${s.pctDone}% من دروسها — جرّب نفسك بظروف الامتحان.`,
        href: `#/practice?mode=timed&subject=${s.slug}`,
        estMin: Math.max(20, minutes),
        score: 58 + (7 - s.examDays) * 4 + (minutes >= 60 ? 10 : minutes <= 15 ? -18 : 0),
      });
    }
  }
  if (input.attemptsCount > 0) {
    cands.push({
      kind: 'weak', title: 'اختبار تركيز على الضعف',
      reason: 'من نتائج محاولاتك السابقة — أسئلة من أضعف نقاطك الفعلية.',
      href: '#/practice?mode=weak', estMin: minutes,
      score: 38 + (minutes >= 30 ? 4 : 0),
    });
  }
  if (input.flagged > 0) {
    cands.push({
      kind: 'flagged', title: `الأسئلة المعلّمة 🚩 (${input.flagged})`,
      reason: 'علّمتها بنفسك عشان ترجعلها — دي أولوياتك الشخصية.',
      href: '#/practice?mode=flagged', estMin: minutes, score: 34,
    });
  }
  cands.sort((a, b) => b.score - a.score);
  const seen = new Set(), out = [];
  for (const c of cands) {
    const key = `${c.kind}:${c.subject || ''}`;
    if (seen.has(key) || out.length >= 3) continue;
    seen.add(key); out.push(c);
  }
  if (!out.length) {
    out.push({
      kind: 'quiz', title: 'اختبار سريع على أضعف مادتين (إلكترونيات + فيزياء 1)',
      reason: 'لسه مفيش بيانات كفاية لتوصية شخصية — ابدأ باختبار قصير ونتائجه هتغذّي التوصيات بعد كده.',
      href: '#/practice?mode=weak', estMin: minutes, score: 1,
    });
  }
  return out;
}
