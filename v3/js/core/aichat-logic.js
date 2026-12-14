// منطق شات بوت AI النقي (قابل للاختبار في Node).
// الوسيط (Apps Script بتاع مينا) بيقبل سؤالاً واحداً في كل طلب
// (?action=ask&q=&subject=) والمفتاح عنده برّه الموقع — فالمحادثة
// متعددة الأدوار بتتبني هنا: تاريخ آخر أدوار بيتحط جوه نص السؤال
// نفسه، مقصوص لحد آمن عشان الطلب ميطولش والرد ميبطأش.

export const AICHAT_KEY = 'fcai-aichat-v1';
export const MAX_STORED = 60;      // رسالة محفوظة محلياً
export const MAX_TURNS = 6;        // أدوار سابقة بتتبعت كسياق
export const MAX_MSG_CHARS = 600;  // قص كل رسالة سياق
export const MAX_QUESTION_CHARS = 1000;
export const MAX_PROMPT_CHARS = 3200;

const SYSTEM =
  'أنت مساعد مذاكرة ودود لطالب سنة أولى هندسة برمجيات FCAI جامعة أسيوط. '
  + 'جاوب بالعربي البسيط القريب من المصري، باختصار ووضوح، وبأمثلة قصيرة لما تنفع. '
  + 'لو السؤال عن المنهج اشرح الفكرة خطوة خطوة. لو مش متأكد قول إنك مش متأكد '
  + 'وانصحه يراجع الدرس. متخترعش مواعيد امتحانات أو درجات أو معلومات إدارية.';

export function sanitizeMessages(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((m) => m && (m.role === 'user' || m.role === 'ai')
      && typeof m.text === 'string' && m.text.trim())
    .map((m) => ({ role: m.role, text: m.text.slice(0, 4000),
      ts: Number.isFinite(m.ts) ? m.ts : 0 }))
    .slice(-MAX_STORED);
}

// يبني نص السؤال اللي بيتبعت للوسيط: تعليمات + آخر أدوار + السؤال الجديد.
export function buildPrompt(history, question) {
  const q = String(question || '').trim().slice(0, MAX_QUESTION_CHARS);
  const turns = sanitizeMessages(history)
    .filter((m) => !m.text.startsWith('⚠️')) // رسائل أخطاء الواجهة مش سياق
    .slice(-MAX_TURNS * 2);
  if (!turns.length) return `${SYSTEM}\n\nسؤال الطالب: ${q}`;
  const lines = turns.map((m) =>
    `${m.role === 'user' ? 'الطالب' : 'المساعد'}: ${m.text.slice(0, MAX_MSG_CHARS)}`);
  let prompt = `${SYSTEM}\n\nمحادثة سابقة:\n${lines.join('\n')}\n\nسؤال الطالب الجديد: ${q}`;
  // قص من أقدم السياق لو الطلب طول عن الحد
  while (prompt.length > MAX_PROMPT_CHARS && lines.length > 2) {
    lines.splice(0, 2);
    prompt = `${SYSTEM}\n\nمحادثة سابقة:\n${lines.join('\n')}\n\nسؤال الطالب الجديد: ${q}`;
  }
  return prompt.slice(0, MAX_PROMPT_CHARS + MAX_QUESTION_CHARS);
}

export function aiErrorMessage(error) {
  if (error === 'daily_limit') {
    return '⚠️ حد ردود الذكاء الاصطناعي اليومي المشترك خلص النهاردة — جرّب بكره، '
      + 'وفي الوقت ده «اسأل المعلم» بيدوّر في دروسك نفسها.';
  }
  if (error === 'ai_disabled') {
    return '⚠️ الذكاء الاصطناعي مش مفعّل من جهة الوسيط دلوقتي — جرّب بعدين أو استخدم «اسأل المعلم».';
  }
  return '⚠️ معرفتش أوصل للذكاء الاصطناعي دلوقتي — اتأكد من النت وحاول تاني.';
}

const esc = (s) => String(s ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

// تنسيق خفيف وآمن لرد AI: هروب HTML الأول، ثم **عريض** وقوائم وسطور.
export function formatAiHtml(text) {
  const lines = esc(String(text || '').trim()).split('\n');
  const out = [];
  let inList = false;
  for (const raw of lines) {
    const line = raw.trim();
    const bold = (s) => s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    const item = line.match(/^(?:[-*•]|\d+[.)])\s+(.*)$/);
    if (item) {
      if (!inList) { out.push('<ul>'); inList = true; }
      out.push(`<li>${bold(item[1])}</li>`);
    } else {
      if (inList) { out.push('</ul>'); inList = false; }
      if (line) out.push(`<p>${bold(line)}</p>`);
    }
  }
  if (inList) out.push('</ul>');
  return out.join('') || '<p></p>';
}

export const SUGGESTIONS = [
  { label: '📖 اشرحلي درس', fill: 'اشرحلي درس ' },
  { label: '📝 لخّصلي', fill: 'لخّصلي ' },
  { label: '🎯 اسألني واختبرني', fill: 'اسألني سؤال واحد في ' },
  { label: '💡 اديني مثال', fill: 'اديني مثال محلول على ' },
  { label: '🗓️ أذاكر ايه النهاردة؟', fill: 'عندي فاينل قريب، أرتب مذاكرتي ازاي النهاردة؟' },
];
