// شات بوت AI «رايق» — بيكلم نفس وسيط FCAI Hub بتاع «اسأل المعلم»
// (Apps Script بتاع مينا، مفتاح Gemini عنده برّه الموقع — مفيش أي مفتاح
// هنا). الوسيط بيقبل سؤالاً واحداً، فسياق المحادثة بيتبعت جوه نص السؤال
// (core/aichat-logic.js). المحادثة محفوظة محلياً بس على جهاز الطالب.
import {
  AICHAT_KEY, MAX_STORED, MAX_QUESTION_CHARS, SUGGESTIONS,
  sanitizeMessages, buildPrompt, aiErrorMessage, formatAiHtml,
} from '../core/aichat-logic.js';
const AI_ENDPOINT = 'https://script.google.com/macros/s/AKfycbykBXJyaxHApA7zQxZvzGQXZ_nz0D1kUoMlkTu8OHa5tqps5fbMtHHIMIpOntajWx1Low/exec';
const TIMEOUT_MS = 120000; // الوسيط بطيء أحياناً — مؤشر الكتابة شغال طول الانتظار

const loadMsgs = () => {
  try { return sanitizeMessages(JSON.parse(localStorage.getItem(AICHAT_KEY))); }
  catch { return []; }
};
const saveMsgs = (msgs) => {
  try { localStorage.setItem(AICHAT_KEY, JSON.stringify(msgs.slice(-MAX_STORED))); }
  catch { /* session-only */ }
};

let subjectsCache = null;
async function loadSubjects() {
  if (subjectsCache) return subjectsCache;
  try {
    const d = await (await fetch('data/subjects.json')).json();
    const list = Array.isArray(d) ? d : d.subjects || [];
    subjectsCache = list.map((s) => s.name).filter(Boolean);
  } catch { subjectsCache = []; }
  return subjectsCache;
}

// مكوّن الشات نفسه — بيتركب في اللوحة العائمة وفي صفحة #/aichat.
export function mountAiChat(container, { embedded = false } = {}) {
  let msgs = loadMsgs();
  let busy = false;
  container.innerHTML = `
  <div class="aichat${embedded ? ' embedded' : ''}">
    <div class="aichat-head">
      <strong>🤖 مساعد المذاكرة</strong>
      <span class="aichat-badge">AI — ممكن يغلط، راجع مع الدرس</span>
      <button type="button" class="aichat-clear" aria-label="مسح المحادثة">🗑️</button>
      ${embedded ? '' : '<button type="button" class="aichat-close" aria-label="إغلاق">✕</button>'}
    </div>
    <div class="aichat-log" aria-live="polite"></div>
    <div class="aichat-suggest chips"></div>
    <form class="aichat-form">
      <select class="aichat-subject" aria-label="المادة (اختياري)">
        <option value="">كل المواد</option>
      </select>
      <textarea class="aichat-input" rows="1" maxlength="${MAX_QUESTION_CHARS}"
        placeholder="اسأل عن أي درس أو فكرة…" aria-label="رسالتك"></textarea>
      <button type="submit" class="btn primary aichat-send" aria-label="ابعت">➤</button>
    </form>
    <p class="aichat-note">بيبعت سؤالك وسياق المحادثة بس لوسيط FCAI Hub (من غير بيانات شخصية)،
    وليه حد يومي مشترك. المحادثة محفوظة على جهازك بس.</p>
  </div>`;

  const log = container.querySelector('.aichat-log');
  const form = container.querySelector('.aichat-form');
  const input = container.querySelector('.aichat-input');
  const sendBtn = container.querySelector('.aichat-send');
  const subjEl = container.querySelector('.aichat-subject');
  const suggestEl = container.querySelector('.aichat-suggest');

  loadSubjects().then((names) => {
    for (const n of names) {
      const o = document.createElement('option');
      o.value = n; o.textContent = n;
      subjEl.appendChild(o);
    }
  });

  const scrollDown = () => { log.scrollTop = log.scrollHeight; };
  function bubble(m) {
    const d = document.createElement('div');
    d.className = `aichat-msg ${m.role}`;
    if (m.role === 'ai') d.innerHTML = formatAiHtml(m.text);
    else d.textContent = m.text;
    log.appendChild(d);
    scrollDown();
    return d;
  }
  function renderAll() {
    log.innerHTML = '';
    if (!msgs.length) {
      const d = document.createElement('div');
      d.className = 'aichat-msg ai';
      d.innerHTML = '<p>أهلاً يا بشمهندس 👋 أنا مساعد مذاكرة بالذكاء الاصطناعي. '
        + 'اسألني أشرح درس، ألخّص، أو أختبرك بسؤال — وافتكر إني ممكن أغلط، '
        + 'فراجع دايماً مع الدرس نفسه.</p>';
      log.appendChild(d);
    } else msgs.forEach(bubble);
    scrollDown();
  }
  renderAll();

  for (const s of SUGGESTIONS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip-btn aichat-chip';
    b.textContent = s.label;
    b.addEventListener('click', () => {
      input.value = s.fill;
      input.focus();
      autoGrow();
    });
    suggestEl.appendChild(b);
  }

  container.querySelector('.aichat-clear').addEventListener('click', () => {
    if (busy) return;
    msgs = [];
    saveMsgs(msgs);
    renderAll();
  });

  const autoGrow = () => {
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, 120) + 'px';
  };
  input.addEventListener('input', autoGrow);
  input.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter' && !ev.shiftKey) {
      ev.preventDefault();
      form.requestSubmit();
    }
  });

  // كشف تدريجي للرد (الوسيط مش بيبث — ده عرض بس، والمؤشر قبله صادق)
  function reveal(el, text) {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || text.length < 80) { el.innerHTML = formatAiHtml(text); scrollDown(); return; }
    const words = text.split(/(\s+)/);
    let i = 0;
    const step = () => {
      i = Math.min(words.length, i + 6);
      el.innerHTML = formatAiHtml(words.slice(0, i).join(''));
      scrollDown();
      if (i < words.length) setTimeout(step, 30);
    };
    step();
  }

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const q = input.value.trim();
    if (!q || busy) return;
    busy = true;
    sendBtn.disabled = true;
    input.value = '';
    autoGrow();
    const history = msgs.slice();
    msgs.push({ role: 'user', text: q, ts: Date.now() });
    saveMsgs(msgs);
    bubble(msgs[msgs.length - 1]);

    const typing = document.createElement('div');
    typing.className = 'aichat-msg ai aichat-typing';
    typing.setAttribute('aria-label', 'المساعد بيكتب');
    typing.innerHTML = '<span></span><span></span><span></span>';
    log.appendChild(typing);
    scrollDown();

    const url = `${AI_ENDPOINT}?action=ask`
      + `&q=${encodeURIComponent(buildPrompt(history, q))}`
      + `&subject=${encodeURIComponent(subjEl.value || '')}`;
    const ctrl = 'AbortController' in window ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), TIMEOUT_MS) : null;
    let reply;
    try {
      const d = await (await fetch(url, ctrl ? { signal: ctrl.signal } : {})).json();
      reply = d && d.ok && d.answer ? String(d.answer) : aiErrorMessage(d?.error);
    } catch {
      reply = aiErrorMessage(null);
    } finally {
      if (timer) clearTimeout(timer);
    }
    typing.remove();
    msgs.push({ role: 'ai', text: reply, ts: Date.now() });
    saveMsgs(msgs);
    const el = bubble({ role: 'ai', text: '' });
    reveal(el, reply);
    busy = false;
    sendBtn.disabled = false;
    input.focus();
  });

  return { focus: () => input.focus() };
}

// صفحة كاملة #/aichat (تحت أدوات في التنقل)
export function renderAiChat(view) {
  view.innerHTML = `
  <div class="section-head"><h2>🤖 مساعد المذاكرة</h2></div>
  <p class="meta">شات ذكاء اصطناعي يساعدك تذاكر منهجك — اشرح، لخّص، اختبرني.
  هو <strong>AI وممكن يغلط</strong>، فراجع ردوده مع الدرس، وللبحث الموثق من دروسك نفسها
  استخدم <a href="#/teacher">🧑‍🏫 اسأل المعلم</a>.</p>
  <section class="card aichat-card"><div id="aichat-page"></div></section>`;
  mountAiChat(view.querySelector('#aichat-page'), { embedded: true });
}

// زر عائم + لوحة — متاح من أي صفحة من غير ما يزحم التنقل الستة
export function initAiChatFloat() {
  if (document.getElementById('aichat-float')) return;
  const wrap = document.createElement('div');
  wrap.id = 'aichat-float';
  wrap.innerHTML = `
    <button type="button" class="aichat-fab" aria-label="افتح مساعد المذاكرة بالذكاء الاصطناعي"
      aria-expanded="false">🤖</button>
    <div class="aichat-panel" hidden role="dialog" aria-label="مساعد المذاكرة"></div>`;
  document.body.appendChild(wrap);
  const fab = wrap.querySelector('.aichat-fab');
  const panel = wrap.querySelector('.aichat-panel');
  let mounted = null;
  const setOpen = (open) => {
    panel.hidden = !open;
    fab.setAttribute('aria-expanded', String(open));
    fab.textContent = open ? '✕' : '🤖';
    if (open) {
      if (!mounted) {
        mounted = mountAiChat(panel);
        panel.querySelector('.aichat-close')
          ?.addEventListener('click', () => setOpen(false));
      }
      mounted.focus();
    }
  };
  fab.addEventListener('click', () => setOpen(panel.hidden));
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && !panel.hidden) setOpen(false);
  });
  // في صفحة الشات نفسها الزر العائم زايد — اخفيه هناك بس
  const sync = () => {
    wrap.style.display = location.hash.startsWith('#/aichat') ? 'none' : '';
  };
  window.addEventListener('hashchange', sync);
  sync();
}
