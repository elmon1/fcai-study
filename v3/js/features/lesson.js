import { store } from '../core/store.js';
import { loadLesson, loadingHtml, errorHtml } from '../core/data.js';
import { escapeHtml } from '../core/search.js';

const MODES = [
  { id: 'read', label: '📖 قراءة' },
  { id: 'focus', label: '🎯 تركيز' },
  { id: 'compact', label: '⚡ مراجعة مضغوطة' },
];
const STATUS = {
  none: 'لم يبدأ', progress: 'جارٍ', done: 'اكتمل ✅', review: 'يحتاج مراجعة',
};

export async function renderLesson(view, { subjects }, slug, lessonId) {
  const subject = subjects.find((s) => s.slug === slug);
  if (!subject) { view.innerHTML = errorHtml('المادة غير موجودة. <a href="#/subjects">ارجع للمواد</a>'); return; }
  view.innerHTML = loadingHtml;
  const idx = subject.lessons.findIndex((l) => l.id === lessonId);
  if (idx < 0) { view.innerHTML = errorHtml(`الدرس غير موجود. <a href="#/subjects/${slug}">ارجع ل${escapeHtml(subject.name)}</a>`); return; }
  let lesson;
  try { lesson = await loadLesson(slug, lessonId); }
  catch { view.innerHTML = errorHtml(); return; }
  const prev = subject.lessons[idx - 1], next = subject.lessons[idx + 1];
  const key = `${slug}:${lesson.id}`;

  // Opening a lesson marks it in-progress (unless already completed).
  const done = store.done();
  if (!done[key] && !store.lessonStatus()[key]) store.setLessonStatus(key, 'progress');
  store.recordLast({ kind: 'lesson', title: lesson.title, href: `#/lesson/${slug}/${encodeURIComponent(lesson.id)}` });

  let mode = 'read';
  const draw = () => {
    const doneNow = !!store.done()[key];
    const status = doneNow ? 'done' : (store.lessonStatus()[key] || 'none');
    const saved = store.saved().items[key] || { b: 0, note: '' };
    document.body.classList.toggle('focus-mode', mode === 'focus');
    const compact = mode === 'compact';
    view.innerHTML = `
    <p class="crumbs"><a href="#/subjects">موادي</a> ← <a href="#/subjects/${slug}">${escapeHtml(subject.name)}</a></p>
    <article class="lesson">
      <header>
        <h1>${escapeHtml(lesson.title)}</h1>
        <div class="chips">
          <span class="chip">${lesson.minutes} دقيقة تقريباً</span>
          ${lesson.exam ? '<span class="chip hot">⭐ مهم للامتحان</span>' : ''}
          <span class="chip" id="lesson-status">${STATUS[status]}</span>
          <span class="chip">${lesson.questionCount} سؤالاً · ${lesson.cardCount} بطاقة</span>
        </div>
        <div class="row wrap lesson-actions">
          <a class="btn small primary" href="#/practice?mode=lesson&subject=${slug}&lesson=${encodeURIComponent(lesson.id)}">✍️ كويز الدرس</a>
          <button class="btn small" id="btn-done">${doneNow ? '↩️ إلغاء الإنجاز' : '✅ علّم كمنجز'}</button>
          ${slug === 'physics1' ? '<a class="btn small" href="#/lab">🔬 المعمل</a>' : ''}
          <details class="lesson-more">
            <summary class="btn small">⋯ إجراءات ووضع القراءة</summary>
            <div class="row wrap" role="group" aria-label="وضع القراءة">
              ${MODES.map((m) => `<button class="btn small ${mode === m.id ? 'primary' : ''}" data-mode="${m.id}">${m.label}</button>`).join('')}
            </div>
            <div class="row wrap">
              <button class="btn small" id="btn-review">${status === 'review' ? '↩️ إلغاء المراجعة' : '🔁 يحتاج مراجعة'}</button>
              <button class="btn small" id="btn-bookmark" aria-pressed="${!!saved.b}">${saved.b ? '★ محفوظ' : '☆ احفظ الدرس'}</button>
              <a class="btn small" href="#/practice?tab=cards&subject=${slug}">🃏 بطاقات المادة</a>
              <a class="btn small" href="#/library?subject=${slug}">📖 ملفات المادة</a>
            </div>
          </details>
        </div>
      </header>
      ${lesson.objectivesHtml && !compact ? `<section class="lesson-block"><h2>🎯 أهداف الدرس</h2>${lesson.objectivesHtml}</section>` : ''}
      ${lesson.simpleHtml ? `<section class="lesson-block simple"><h2>💡 الفكرة ببساطة</h2>${lesson.simpleHtml}</section>` : ''}
      ${compact ? `
        ${lesson.terms.length ? `<section class="lesson-block"><h2>🔑 مفاهيم أساسية</h2><div class="chips">${lesson.terms.map((t) => `<span class="chip">${escapeHtml(t)}</span>`).join('')}</div></section>` : ''}
        ${lesson.mistakesHtml ? `<section class="lesson-block warn"><h2>⚠️ أخطاء شائعة</h2>${lesson.mistakesHtml}</section>` : ''}
        ${lesson.summaryHtml ? `<section class="lesson-block"><h2>📌 ملخص</h2>${lesson.summaryHtml}</section>` : ''}
        <p class="meta">وضع مضغوط: الفكرة والمفاهيم والأخطاء والملخص فقط. بدّل لوضع القراءة للشرح الكامل.</p>`
      : `
        <section class="lesson-body">${lesson.html}</section>
        ${lesson.examplesHtml ? `<section class="lesson-block"><h2>🧮 أمثلة محلولة</h2>${lesson.examplesHtml}</section>` : ''}
        ${lesson.mistakesHtml ? `<section class="lesson-block warn"><h2>⚠️ أخطاء شائعة</h2>${lesson.mistakesHtml}</section>` : ''}
        ${lesson.summaryHtml ? `<section class="lesson-block"><h2>📌 ملخص الدرس</h2>${lesson.summaryHtml}</section>` : ''}
      `}
      ${lesson.videos.length && !compact ? `<section class="lesson-block"><h2>🎬 فيديوهات الدرس</h2>
        ${lesson.videos.map((v) => `<figure class="video">
          <iframe loading="lazy" src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.youtube_id)}"
            title="${escapeHtml(v.title)}" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>
          <figcaption>${escapeHtml(v.title)} — ${escapeHtml(v.channel || '')}</figcaption></figure>`).join('')}
      </section>` : ''}
      <section class="lesson-block">
        <h2>📝 ملاحظتي</h2>
        <textarea id="lesson-note" rows="3" maxlength="2000" placeholder="اكتب ملاحظتك على الدرس… تتحفظ تلقائياً">${escapeHtml(saved.note)}</textarea>
        <p class="meta" id="note-state">${saved.note ? 'محفوظة' : ''}</p>
      </section>
      <nav class="prev-next" aria-label="التنقل بين الدروس">
        ${prev ? `<a class="btn" href="#/lesson/${slug}/${encodeURIComponent(prev.id)}">▶ السابق: ${escapeHtml(prev.title)}</a>` : '<span></span>'}
        ${next ? `<a class="btn primary" href="#/lesson/${slug}/${encodeURIComponent(next.id)}">التالي: ${escapeHtml(next.title)} ◀</a>` : '<span></span>'}
      </nav>
    </article>`;

    view.querySelectorAll('[data-mode]').forEach((b) =>
      b.addEventListener('click', () => { mode = b.dataset.mode; draw(); }));
    view.querySelector('#btn-done').addEventListener('click', () => {
      const nowDone = !store.done()[key];
      store.setDone(key, nowDone);
      if (nowDone) store.setLessonStatus(key, null);
      draw();
    });
    view.querySelector('#btn-review').addEventListener('click', () => {
      store.setLessonStatus(key, store.lessonStatus()[key] === 'review' ? 'progress' : 'review');
      draw();
    });
    view.querySelector('#btn-bookmark').addEventListener('click', () => {
      const st = store.saved();
      const e = st.items[key] || { b: 0, note: '', t: 0 };
      e.b = e.b ? 0 : 1; e.t = Date.now();
      if (!e.b && !e.note.trim()) delete st.items[key]; else st.items[key] = e;
      store.saveSaved(st); draw();
    });
    const noteEl = view.querySelector('#lesson-note');
    let timer;
    noteEl.addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const st = store.saved();
        const e = st.items[key] || { b: 0, note: '', t: 0 };
        e.note = noteEl.value.slice(0, 2000); e.t = Date.now();
        if (!e.b && !e.note.trim()) delete st.items[key]; else st.items[key] = e;
        store.saveSaved(st);
        view.querySelector('#note-state').textContent = 'اتحفظت ✓';
      }, 400);
    });
  };
  draw();
}
