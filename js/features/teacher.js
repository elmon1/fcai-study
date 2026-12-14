// «اسأل المعلم» — طبقتان منفصلتان بوضوح (نفس منطق teacher-ask.js الحالي):
// 1) بحث موثق محلي في فهرس الدروس (data/search.json) والقاموس
//    (data/glossary.json: [{term,meaning,subject,chapter,exam}]، ولو لسه
//    مش مولّد بنرجع لمداخل القاموس في search.json): مقاطع من نص الدرس
//    نفسه مع رابط المصدر — لا إجابة مخترعة.
//    ملحوظة: search.json فيه عناوين الدروس بس، فالمقطع بييجي من ملف
//    الدرس نفسه (data/lessons/…) لأفضل النتائج فقط.
// 2) شرح مولّد اختياري عبر وسيط FCAI Hub (Apps Script بتاع مينا، المفتاح
//    عنده برّه الواجهة — لا مفتاح هنا) موسوم «شرح مولّد — راجعه مع الدرس»،
//    وبيتبعت نص السؤال والمادة فقط، من غير أي بيانات شخصية.
import { loadJson } from '../core/data.js';
import { escapeHtml } from '../core/search.js';

const AI_ENDPOINT = 'https://script.google.com/macros/s/AKfycbykBXJyaxHApA7zQxZvzGQXZ_nz0D1kUoMlkTu8OHa5tqps5fbMtHHIMIpOntajWx1Low/exec';

const normAr = (s) => String(s ?? '').toLowerCase()
  .replace(/[ً-ْٰـ]/g, '')
  .replace(/[إأآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
  .replace(/ؤ/g, 'و').replace(/ئ/g, 'ي');

const STOP = new Set(('في من الي على عن ما هو هي ايه يعني ازاي كيف لماذا ليه امتي متي هل انا احنا ده دي دا هذا هذه ذلك التي الذي ' +
  'مع عند بعد قبل بين غير كل اي لو او ثم كمان بس عشان علشان عايز عاوز اشرح شرح فهم افهم قولي قول احسب اوجد اذكر علل قارن اعمل اعملي ' +
  'the a an is are what how why when where which of to in and or explain me please')
  .split(' ').map(normAr));

function tokens(q) {
  const seen = new Set();
  const out = [];
  for (const raw of normAr(q).split(/[^a-z0-9\u0621-\u064A\u0660-\u0669\u06F0-\u06F9]+/)) {
    let t = raw;
    if (t.length < 2 || STOP.has(t)) continue;
    if (t.length > 4 && t.startsWith('ال')) t = t.slice(2); // «التكامل» تطابق «تكامل»
    if (t.length < 2 || STOP.has(t) || seen.has(t)) continue;
    seen.add(t);
    out.push(t);
  }
  return out;
}

function scoreText(normText, toks) {
  let score = 0;
  let matched = 0;
  for (const t of toks) {
    const pos = normText.indexOf(t);
    if (pos === -1) continue;
    matched++;
    let count = 0;
    let p = pos;
    while (p !== -1 && count < 5) { count++; p = normText.indexOf(t, p + t.length); }
    score += count + (pos < 160 ? 4 : pos < 600 ? 2 : 0);
  }
  return { score, matched };
}

function rank(entries, toks, n) {
  let ranked = entries
    .map((e) => ({ e, ...scoreText(e._n, toks) }))
    .filter((r) => r.matched >= 2 || r.score >= 3)
    .sort((a, b) => (b.matched - a.matched) || (b.score - a.score));
  if (!ranked.length) return ranked;
  const maxMatched = ranked[0].matched;
  if (maxMatched >= 2) ranked = ranked.filter((r) => r.matched >= maxMatched);
  return ranked.slice(0, n);
}

const stripHtml = (html) => String(html || '')
  .replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ')
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/\s+/g, ' ').trim();

function snippetOf(text, toks) {
  const norm = normAr(text);
  let best = -1;
  for (const t of toks) {
    const p = norm.indexOf(t);
    if (p !== -1 && (best === -1 || p < best)) best = p;
  }
  if (best === -1) return text.slice(0, 320);
  const start = Math.max(0, best - 140);
  const end = Math.min(text.length, best + 340);
  return (start > 0 ? '… ' : '') + text.slice(start, end).trim()
    + (end < text.length ? ' …' : '');
}

let indexCache = null;
async function loadIndex() {
  if (indexCache) return indexCache;
  const [search, glossary] = await Promise.all([
    loadJson('data/search.json'),
    loadJson('data/glossary.json').catch(() => null), // لسه بيتولّد — بديله تحت
  ]);
  const lessons = (Array.isArray(search) ? search : [])
    .filter((e) => e.t === 'lesson' && e.route)
    .map((e) => ({ ...e, _n: normAr(`${e.title} ${e.text || ''}`) }));
  const terms = Array.isArray(glossary) && glossary.length
    ? glossary.map((g) => ({
      term: String(g.term || ''), meaning: String(g.meaning || ''),
      subject: String(g.subject || ''), chapter: String(g.chapter || ''),
      exam: !!g.exam,
      _n: normAr(`${g.term} ${g.meaning}`),
    })).filter((g) => g.term)
    : (Array.isArray(search) ? search : [])
      .filter((e) => e.t === 'glossary')
      .map((e) => ({
        term: String(e.title || ''), meaning: '', subject: String(e.subject || ''),
        chapter: '', exam: false, _n: normAr(e.title),
      }));
  indexCache = { lessons, terms };
  return indexCache;
}

export async function renderTeacher(view, data) {
  const subjects = data?.subjects || [];
  const slugByName = Object.fromEntries(subjects.map((s) => [s.name, s.slug]));
  view.innerHTML = `
  <div class="section-head"><h2>🧑‍🏫 اسأل المعلم</h2></div>
  <p class="meta">اكتب سؤالك أو اسم الدرس/المصطلح، والمعلم هيدوّر في <strong>دروس موقعك وقاموسه</strong>
  ويرد عليك بمقاطع من نص الدرس نفسه مع رابط المصدر وكويز وبطاقات المادة — بحث موثق، مش إجابة مخترعة.
  ولو ملقاش حاجة هيقولك صراحة.</p>
  <section class="card">
    <form id="ask-form" class="ask-form">
      <input type="text" id="ask-q" autocomplete="off" aria-label="سؤالك"
        placeholder="مثال: اشرح ثيفينين — أو: يعني ايه تكامل؟">
      <select id="ask-subject" aria-label="المادة (اختياري)">
        <option value="">كل المواد</option>
        ${subjects.map((s) => `<option value="${escapeHtml(s.name)}">${escapeHtml(s.name)}</option>`).join('')}
      </select>
      <button type="submit" class="btn primary">دوّر في الدروس</button>
    </form>
    <div id="ask-out" aria-live="polite"></div>
    <hr>
    <p class="meta">عايز شرح بصياغة تانية؟ الزرار ده بيبعت <strong>نص سؤالك والمادة بس</strong>
    (من غير أي بيانات شخصية) لوسيط FCAI Hub بتاع مينا اللي بيكلم Gemini بمفتاح محفوظ عنده برّه الموقع،
    وبيرد بشرح <strong>مولّد</strong> موسوم بوضوح — راجعه دايماً مع الدرس، وليه حد يومي مشترك بين كل الطلاب.</p>
    <p><button type="button" id="ask-ai" class="btn">شرح مولّد بالذكاء الاصطناعي</button>
    <a class="btn" href="#/aichat">🤖 أو كلم مساعد المذاكرة في شات</a></p>
    <div id="ask-ai-out" aria-live="polite"></div>
  </section>
  <section class="card">
    <h3>إزاي تذاكر أي درس (~25 دقيقة)</h3>
    <ol>
      <li>اقرأ الهدف في سطر واحد (دقيقتين) — اعرف إنت رايح فين.</li>
      <li>اقرأ «الفكرة ببساطة» بس (5 دقائق) — متدخلش في التفاصيل الأول.</li>
      <li>غطّ المثال وحاول تحلّه بنفسك قبل ما تشوف الحل (~10 دقائق).</li>
      <li>اختبر نفسك فوراً من أسئلة الدرس (5 دقائق) — من غير ما تبص على الشرح.</li>
      <li>اكتب من ذاكرتك سطرين: الفكرة + الخطأ الشائع (3 دقائق).</li>
    </ol>
  </section>`;

  const qEl = view.querySelector('#ask-q');
  const subjEl = view.querySelector('#ask-subject');
  const outEl = view.querySelector('#ask-out');
  const aiBtn = view.querySelector('#ask-ai');
  const aiOut = view.querySelector('#ask-ai-out');
  let lastQuestion = '';

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const emptyMsg = (box, msg) => { box.innerHTML = ''; box.appendChild(el('p', 'empty', msg)); };

  async function lessonSnippet(entry, toks) {
    // route: #/lesson/<slug>/<id-encoded>
    const m = String(entry.route).match(/^#\/lesson\/([^/]+)\/(.+)$/);
    if (!m) return '';
    try {
      const lesson = await loadJson(`data/lessons/${m[1]}/${m[2]}.json`);
      const text = stripHtml([lesson.goal, ...(lesson.terms || []),
        lesson.simpleHtml, lesson.html].filter(Boolean).join(' '));
      return snippetOf(text, toks);
    } catch { return ''; }
  }

  view.querySelector('#ask-form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const q = qEl.value.trim();
    lastQuestion = q;
    aiOut.innerHTML = '';
    if (q.length < 3) {
      emptyMsg(outEl, 'اكتب سؤالك أو اسم الدرس/المصطلح اللي بتدور عليه.');
      return;
    }
    const toks = tokens(q);
    if (!toks.length) {
      emptyMsg(outEl, 'سؤالك كله كلمات عامة — ضيف اسم الدرس أو المصطلح (مثال: «اشرح ثيفينين» أو «يعني ايه تكامل»).');
      return;
    }
    outEl.innerHTML = '';
    outEl.appendChild(el('p', 'meta', 'بدوّر في الدروس والقاموس…'));
    let idx;
    try { idx = await loadIndex(); } catch {
      emptyMsg(outEl, 'فهرس الدروس معرفش يتحمّل — اتأكد من النت وحاول تاني.');
      return;
    }
    const subj = subjEl.value;
    const lessons = rank(idx.lessons.filter((e) => !subj || e.subject === subj), toks, 3);
    const terms = rank(idx.terms.filter((e) => !subj || e.subject === subj), toks, 3);
    if (!lessons.length && !terms.length) {
      emptyMsg(outEl, 'ملقيتش في دروس الموقع حاجة مطابقة لسؤالك — جرّب كلمات من اسم الدرس أو المصطلح نفسه '
        + '(مثال: «ثيفينين» أو «قانون أوم» أو «تكامل»). مش هخترع إجابة من عندي؛ '
        + 'ولو عايز شرح مولّد بالذكاء الاصطناعي استخدم الزرار اللي تحت وراجعه مع الدرس.');
      return;
    }
    const snippets = await Promise.all(lessons.map((r) => lessonSnippet(r.e, toks)));
    outEl.innerHTML = '';
    outEl.appendChild(el('p', 'meta',
      'دي مقاطع من دروس موقعك نفسه (بحث موثق بالمصدر — مش إجابة مولّدة):'));
    lessons.forEach((r, i) => {
      const card = el('article', 'card ask-card');
      const h = el('h3');
      const a = el('a', null, r.e.title);
      a.href = r.e.route;
      h.append(a, el('span', 'meta', ` — ${r.e.subject || ''}`));
      card.appendChild(h);
      if (snippets[i]) card.appendChild(el('p', 'ask-snippet', snippets[i]));
      const links = el('p', 'row wrap');
      const open = el('a', 'btn small primary', 'افتح الدرس ←');
      open.href = r.e.route;
      links.appendChild(open);
      const slug = slugByName[r.e.subject]
        || String(r.e.route).match(/^#\/lesson\/([^/]+)\//)?.[1];
      if (slug) {
        const quiz = el('a', 'btn small', 'كويز المادة');
        quiz.href = `#/practice?subject=${slug}`;
        const cards = el('a', 'btn small', 'بطاقات المادة');
        cards.href = `#/practice?tab=cards&subject=${slug}`;
        links.append(quiz, cards);
      }
      card.appendChild(links);
      outEl.appendChild(card);
    });
    if (terms.length) {
      outEl.appendChild(el('h3', null, 'من القاموس'));
      for (const r of terms) {
        const p = el('p', 'ask-term');
        p.appendChild(el('strong', null, r.e.term));
        if (r.e.meaning) p.appendChild(document.createTextNode(` — ${r.e.meaning}`));
        const where = [r.e.subject, r.e.chapter].filter(Boolean).join(' · ');
        if (where) p.appendChild(el('span', 'meta', ` (${where}${r.e.exam ? ' · بييجي في الامتحان' : ''})`));
        outEl.appendChild(p);
      }
    }
  });

  aiBtn.addEventListener('click', async () => {
    const q = qEl.value.trim() || lastQuestion;
    aiOut.innerHTML = '';
    if (q.length < 3) {
      emptyMsg(aiOut, 'اكتب سؤالك الأول في الخانة اللي فوق.');
      return;
    }
    aiBtn.disabled = true;
    aiBtn.textContent = 'بيجيب الشرح…';
    const url = `${AI_ENDPOINT}?action=ask&q=${encodeURIComponent(q)}`
      + `&subject=${encodeURIComponent(subjEl.value || '')}`;
    const ctrl = 'AbortController' in window ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 45000) : null;
    try {
      const d = await (await fetch(url, ctrl ? { signal: ctrl.signal } : {})).json();
      if (!d || !d.ok || !d.answer) {
        let msg = 'الشرح المولّد مش متاح دلوقتي — اعتمد على مقاطع الدروس اللي فوق.';
        if (d?.error === 'daily_limit') {
          msg = 'حد الشرح المولّد اليومي المشترك خلص النهاردة — جرّب بكره، واعتمد دلوقتي على مقاطع الدروس اللي فوق.';
        } else if (d?.error === 'ai_disabled') {
          msg = 'الشرح المولّد مش مفعّل من جهة الوسيط — اعتمد على مقاطع الدروس اللي فوق.';
        }
        emptyMsg(aiOut, msg);
        return;
      }
      const box = el('article', 'card ask-card ask-ai');
      box.appendChild(el('p', 'ask-ai-label',
        '⚠️ شرح مولّد — راجعه مع الدرس. مش من منهجك الموثق، متعتمدش عليه لوحده.'));
      for (const para of String(d.answer).split(/\n{2,}/)) {
        const clean = para.replace(/\*\*/g, '').trim();
        if (clean) box.appendChild(el('p', 'ask-snippet', clean));
      }
      aiOut.appendChild(box);
    } catch {
      emptyMsg(aiOut, 'الوسيط مردش — اتأكد من النت وحاول تاني، أو اعتمد على مقاطع الدروس اللي فوق.');
    } finally {
      if (timer) clearTimeout(timer);
      aiBtn.disabled = false;
      aiBtn.textContent = 'شرح مولّد بالذكاء الاصطناعي';
    }
  });
}
