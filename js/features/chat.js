// شات الطلاب — نفس Firebase الحالي (مشروع fcai-study، مجموعة messages).
// الإعداد تحت عام للمتصفح (مش سر): الحماية من قواعد Firestore — قراءة عامة،
// وكتابة بحقول name(1-30)/text(1-500)/ts=serverTimestamp فقط.
// SDK modular 10.14.1 من gstatic بيتحمّل ديناميكياً عند فتح الصفحة بس.
// العرض بـ textContent فقط (لا HTML من رسائل الطلاب أبداً).
import { escapeHtml } from '../core/search.js';

const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyCEn-_FFfHeXviK-GkiSI1aIYhS4_WKxak',
  authDomain: 'fcai-study.firebaseapp.com',
  projectId: 'fcai-study',
  storageBucket: 'fcai-study.firebasestorage.app',
  messagingSenderId: '846681463821',
  appId: '1:846681463821:web:5127b2c9d41c309eda0944',
};
const SDK = 'https://www.gstatic.com/firebasejs/10.14.1';
const NAME_KEY = 'fcai-chat-name'; // اسم مستعار نصي خام (مش JSON) — زي الحالي

const timeFmt = new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
  timeZone: 'Africa/Cairo', day: 'numeric', month: 'short',
  hour: 'numeric', minute: '2-digit',
});
const fmtTime = (ts) => (!ts || typeof ts.toDate !== 'function'
  ? 'دلوقتي' : timeFmt.format(ts.toDate()));

export async function renderChat(view) {
  let savedName = '';
  try { savedName = localStorage.getItem(NAME_KEY) || ''; } catch {}
  view.innerHTML = `
  <div class="section-head"><h2>💬 شات الطلاب</h2></div>
  <p class="meta">مكان الدفعة كلها: اسأل عن محاضرة أو شيت أو ميعاد، ورد على زمايلك.
  اكتب اسمك مرة واحدة وهيتحفظ على جهازك، وبعدين اتكلم على طول من غير حسابات.
  خلي الكلام في المذاكرة والكلية، واحترم زمايلك — الرسائل بتظهر للكل ومبتتمسحش.</p>
  <section class="card chat-box" aria-label="شات الطلاب">
    <label class="chat-name-row">اسمك في الشات
      <input id="chat-name" type="text" maxlength="30" autocomplete="off"
        placeholder="مثلاً: مينا — سكشن 8" value="${escapeHtml(savedName)}">
    </label>
    <div class="chat-msgs" id="chat-msgs" aria-live="polite">
      <p class="chat-state">بيتحمل الشات…</p>
    </div>
    <p class="chat-error" id="chat-error" role="alert" hidden></p>
    <form class="chat-form" id="chat-form">
      <input id="chat-text" type="text" maxlength="500" autocomplete="off"
        placeholder="اكتب رسالتك…" aria-label="رسالتك">
      <button type="submit" class="btn primary" id="chat-send">ابعت</button>
    </form>
  </section>`;

  const nameInput = view.querySelector('#chat-name');
  const textInput = view.querySelector('#chat-text');
  const form = view.querySelector('#chat-form');
  const sendBtn = view.querySelector('#chat-send');
  const msgsEl = view.querySelector('#chat-msgs');
  const errorEl = view.querySelector('#chat-error');

  let errorTimer = null;
  const showError = (msg) => {
    errorEl.textContent = msg;
    errorEl.hidden = false;
    clearTimeout(errorTimer);
    errorTimer = setTimeout(() => { errorEl.hidden = true; }, 5000);
  };
  const stateMsg = (msg) => {
    msgsEl.textContent = '';
    const p = document.createElement('p');
    p.className = 'chat-state';
    p.textContent = msg;
    msgsEl.appendChild(p);
  };

  let lastDocs = null;
  let firstLoad = true;
  function renderMsgs() {
    const myName = nameInput.value.trim();
    const nearBottom = msgsEl.scrollHeight - msgsEl.scrollTop - msgsEl.clientHeight < 120;
    msgsEl.textContent = '';
    if (!lastDocs || lastDocs.length === 0) {
      stateMsg('لسه مفيش رسائل — كن أول واحد يكتب');
      return;
    }
    let lastMine = false;
    for (const d of lastDocs) {
      const mine = myName !== '' && d.name === myName;
      lastMine = mine;
      const wrap = document.createElement('div');
      wrap.className = 'chat-msg' + (mine ? ' mine' : '');
      const head = document.createElement('div');
      head.className = 'chat-msg-head';
      const who = document.createElement('strong');
      who.textContent = typeof d.name === 'string' ? d.name : '';
      const when = document.createElement('span');
      when.className = 'chat-msg-time';
      when.textContent = fmtTime(d.ts);
      head.append(who, when);
      const body = document.createElement('div');
      body.className = 'chat-msg-text';
      body.textContent = typeof d.text === 'string' ? d.text : '';
      wrap.append(head, body);
      msgsEl.appendChild(wrap);
    }
    if (firstLoad || nearBottom || lastMine) msgsEl.scrollTop = msgsEl.scrollHeight;
    firstLoad = false;
  }

  nameInput.addEventListener('input', () => {
    try { localStorage.setItem(NAME_KEY, nameInput.value.trim()); } catch {}
    if (lastDocs) renderMsgs();
  });

  let fs = null; // وحدة Firestore بعد التحميل
  let db = null;
  let unsub = null;
  let lastSentAt = 0;
  let sending = false;

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (sending) return;
    const name = nameInput.value.trim();
    const text = textInput.value.trim();
    if (name.length < 1 || name.length > 30) {
      showError('اكتب اسمك الأول (من حرف لـ30 حرف) عشان تقدر تبعت');
      nameInput.focus();
      return;
    }
    if (text.length < 1) { showError('اكتب رسالة الأول'); textInput.focus(); return; }
    if (text.length > 500) { showError('الرسالة طويلة — أقصى حد 500 حرف'); return; }
    if (!fs || !db) { showError('الشات لسه بيتصل — استنى لحظة وحاول تاني'); return; }
    if (Date.now() - lastSentAt < 1000) {
      showError('استنى ثانية بين كل رسالة والتانية');
      return;
    }
    sending = true;
    sendBtn.disabled = true;
    try {
      await fs.addDoc(fs.collection(db, 'messages'),
        { name, text, ts: fs.serverTimestamp() });
      lastSentAt = Date.now();
      textInput.value = '';
      errorEl.hidden = true;
      textInput.focus();
    } catch {
      showError('الرسالة متبعتتش — اتأكد من النت وجرّب تاني');
    } finally {
      sending = false;
      sendBtn.disabled = false;
    }
  });

  // تحميل SDK عند فتح الصفحة فقط؛ وإلغاء الاشتراك لو الطالب ساب الصفحة.
  try {
    const [appMod, fsMod] = await Promise.all([
      import(`${SDK}/firebase-app.js`),
      import(`${SDK}/firebase-firestore.js`),
    ]);
    if (!document.body.contains(msgsEl)) return; // ساب الصفحة قبل ما يتحمل
    fs = fsMod;
    const existing = appMod.getApps().find((a) => a.name === 'fcai-chat');
    const app = existing || appMod.initializeApp(FIREBASE_CONFIG, 'fcai-chat');
    db = fs.getFirestore(app);
    const q = fs.query(fs.collection(db, 'messages'),
      fs.orderBy('ts', 'asc'), fs.limitToLast(100));
    unsub = fs.onSnapshot(q, (snap) => {
      if (!document.body.contains(msgsEl)) { unsub?.(); return; }
      lastDocs = snap.docs.map((doc) => doc.data());
      renderMsgs();
    }, () => {
      if (document.body.contains(msgsEl)) {
        stateMsg('حصلت مشكلة في الاتصال بالشات — اتأكد من النت وحدّث الصفحة');
      }
    });
    window.addEventListener('hashchange', () => { unsub?.(); unsub = null; }, { once: true });
  } catch {
    if (document.body.contains(msgsEl)) {
      stateMsg('الشات معرفش يتحمّل — اتأكد من النت وحدّث الصفحة');
    }
  }
}
