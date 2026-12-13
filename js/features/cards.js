import { store, todayKey } from '../core/store.js';
import { loadCards, loadingHtml, errorHtml } from '../core/data.js';
import { sanitizeFsrs, migrateLegacy, fsrsReview, previewLabel, buildQueue } from '../core/fsrs.js';
import { escapeHtml } from '../core/search.js';

const GRADES = [
  { g: 1, label: 'تاني', cls: 'again' }, { g: 2, label: 'صعب', cls: 'hard' },
  { g: 3, label: 'كويس', cls: 'good' }, { g: 4, label: 'سهل', cls: 'easy' },
];

export async function renderRevision(view, { subjects }, params) {
  view.innerHTML = loadingHtml;
  let cards;
  try { cards = await loadCards(); }
  catch { view.innerHTML = errorHtml(); return; }
  const st = sanitizeFsrs(store.fsrsRaw());
  if (migrateLegacy(st, cards, store.legacyCards())) store.saveFsrs(st);
  const todayDone = st.stats.days[todayKey()] || 0;
  const subject = params.get('subject');
  const { due, fresh, queue } = buildQueue(cards, st, { subject, todayDone });
  const reviewed = Object.keys(st.cards).length;
  const retention = st.stats.mature > 0
    ? Math.round(st.stats.recalled / st.stats.mature * 100) : null;

  view.innerHTML = `
  <div class="section-head"><h2>🃏 المراجعة</h2><a href="#/revision/mistakes">📓 دفتر أخطائي ←</a></div>
  <div class="stat-row">
    <div class="stat"><b>${due.length}</b><span>بطاقة مستحقة</span></div>
    <div class="stat"><b>${fresh.length}</b><span>بطاقة جديدة</span></div>
    <div class="stat"><b>${todayDone}/${st.goal}</b><span>هدف النهاردة</span></div>
    <div class="stat"><b>${reviewed}</b><span>بطاقة اتراجعت قبل كده</span></div>
    ${retention !== null ? `<div class="stat"><b>${retention}%</b><span>احتفاظ تقريبي</span></div>` : ''}
  </div>
  <div class="card">
    <label>المادة
      <select id="rev-subject">
        <option value="">كل المواد (${cards.length} بطاقة)</option>
        ${subjects.map((s) => `<option value="${s.slug}" ${subject === s.slug ? 'selected' : ''}>${escapeHtml(s.name)} (${s.counts.cards})</option>`).join('')}
      </select></label>
    <label>الهدف اليومي (بطاقات جديدة)
      <input id="rev-goal" type="number" min="5" max="200" step="5" value="${st.goal}"></label>
    <p class="meta">الطابور: ${due.length} مستحقة + ${Math.min(fresh.length, Math.max(0, st.goal - todayDone))} جديدة ضمن الهدف.
    التكرار المتباعد FSRS بيجدول كل بطاقة حسب تقييمك — «تاني» ترجع بعد 10 دقائق.</p>
    <button class="btn primary big" id="rev-start" ${queue.length ? '' : 'disabled'}>
      ${queue.length ? `▶ ابدأ المراجعة (${queue.length})` : '✅ مفيش بطاقات مستحقة دلوقتي'}</button>
  </div>
  <div id="rev-session"></div>`;

  view.querySelector('#rev-subject').addEventListener('change', (e) => {
    location.hash = e.target.value ? `#/revision?subject=${e.target.value}` : '#/revision';
  });
  view.querySelector('#rev-goal').addEventListener('change', (e) => {
    const v = Math.min(200, Math.max(5, parseInt(e.target.value, 10) || 20));
    st.goal = v; store.saveFsrs(st); renderRevision(view, { subjects }, params);
  });
  view.querySelector('#rev-start')?.addEventListener('click', () => {
    store.recordLast({ kind: 'cards', title: 'مراجعة البطاقات', href: '#/revision' });
    runSession(view.querySelector('#rev-session'), queue, st, () =>
      renderRevision(view, { subjects }, params));
  });
}

function runSession(mount, queue, st, onDone) {
  const items = [...queue];
  let i = 0, shown = false, againCount = {};
  const draw = () => {
    if (i >= items.length) {
      mount.innerHTML = `<div class="empty"><h3>🎉 خلصت طابور المراجعة</h3>
        <p>راجعت ${queue.length} بطاقة في الجلسة دي. المستحق الجاي هيظهر في معاده.</p>
        <button class="btn primary" id="rev-again">رجوع لملخص المراجعة</button></div>`;
      mount.querySelector('#rev-again').addEventListener('click', onDone);
      return;
    }
    const card = items[i];
    const state = st.cards[card.id] || null;
    mount.innerHTML = `
    <div class="flashcard">
      <div class="meta">${escapeHtml(card.subjectName)} · ${i + 1} من ${items.length}${state ? '' : ' · بطاقة جديدة'}</div>
      <div class="fc-front">${escapeHtml(card.front)}</div>
      ${shown ? `<div class="fc-back">${escapeHtml(card.back)}</div>
      <div class="grade-row" role="group" aria-label="قيّم تذكّرك">
        ${GRADES.map(({ g, label, cls }) =>
          `<button class="btn grade ${cls}" data-g="${g}">${label}<small>${previewLabel(state, g)}</small></button>`).join('')}
      </div>`
      : '<button class="btn primary big" id="fc-show">اظهر الإجابة</button>'}
    </div>`;
    mount.querySelector('#fc-show')?.addEventListener('click', () => { shown = true; draw(); });
    mount.querySelectorAll('[data-g]').forEach((b) => b.addEventListener('click', () => {
      const grade = parseInt(b.dataset.g, 10);
      const now = Date.now();
      const prev = st.cards[card.id];
      st.cards[card.id] = fsrsReview(prev || null, grade, now);
      st.stats.reviews++;
      st.stats[['again', 'hard', 'good', 'easy'][grade - 1]]++;
      if (prev && prev.s >= 21) { st.stats.mature++; if (grade > 1) st.stats.recalled++; }
      const k = todayKey();
      st.stats.days[k] = (st.stats.days[k] || 0) + 1;
      store.saveFsrs(st);
      // Again re-enters this session (max twice), like the current site.
      if (grade === 1 && (againCount[card.id] || 0) < 2) {
        againCount[card.id] = (againCount[card.id] || 0) + 1;
        items.push(card);
      }
      i++; shown = false; draw();
    }));
  };
  draw();
  mount.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
