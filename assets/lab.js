/* معمل فيزياء 1 — FCAI | التفاعل كامل: خطوات، محاكاة، معمل حر، اختبارات، تقدم */
(function(){
'use strict';
const DATA = window.PHYS_DATA;
const EXPS = DATA.experiments;
const LS_KEY = 'fcai2-lab-v1';            // مفتاح المعمل داخل موقع المذاكرة
const LS_KEY_OLD = 'physlab-v2-progress-v1'; // مفتاح موقع المعمل المنفصل (نفس الأصل) — قراءة للترحيل فقط، لا يُمسح

/* ---------- state ---------- */
let store = {done:{}, stars:{}, quiz:{}, order:{}, practical:{}, seenWelcome:false, hideWelcome:false, theme:'light', sound:true};
try{ const s = JSON.parse(localStorage.getItem(LS_KEY) || localStorage.getItem(LS_KEY_OLD) || 'null'); if(s) store = Object.assign(store, s); }catch(e){}
function save(){ try{ localStorage.setItem(LS_KEY, JSON.stringify(store)); }catch(e){} }
let cur = null;        // current experiment
let stepIdx = 0;       // current step
let viewedSteps = new Set();
let labRows = [];      // free-lab readings
let labParams = {};    // free-lab param values
let labStepN = 0;      // joule/expansion incremental counter
let quizIdx = 0, quizScore = 0, quizAnswers = [], quizTimer = null, quizSeconds = 900, quizSubmitted = false;
let orderState = null;

/* ---------- helpers ---------- */
const $ = id => document.getElementById(id);
const fmt = (n,d=3)=>{ if(n==null||!isFinite(n)) return '—'; return Number(n).toFixed(d); };
const sci = n=>{ if(!isFinite(n)) return '—'; const a=Math.abs(n); if(a!==0&&(a<0.001||a>=10000)) return n.toExponential(2); return fmt(n,3); };
function toast(msg, bad){
  const t = $('lab-toast'); t.textContent = msg; t.classList.toggle('bad', !!bad); t.classList.remove('hidden');
  clearTimeout(t._tm); t._tm = setTimeout(()=>t.classList.add('hidden'), 2600);
}
function beep(ok){
  if(!store.sound) return;
  try{
    const ac = beep._ac || (beep._ac = new (window.AudioContext||window.webkitAudioContext)());
    const o = ac.createOscillator(), g = ac.createGain();
    o.frequency.value = ok ? 660 : 220; o.type='sine';
    g.gain.setValueAtTime(0.08, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime+0.18);
    o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime+0.2);
  }catch(e){}
}
function starsHtml(n){ let s=''; for(let i=0;i<3;i++) s += (i<n?'★':'☆'); return s; }
function expStars(id){
  let n = 0;
  if(store.done[id]) n++;
  if((store.quiz[id]||0) >= 7) n++;
  if(store.order[id]) n++;
  return n;
}

/* ---------- theme & sound ---------- */
function applyTheme(){
  // مظهر المعمل يتبع مظهر موقع المذاكرة (data-theme على html) — داكن/فاتح، والسيبيا تُعامل كفاتح
  store.theme = document.documentElement.getAttribute('data-theme')==='dark' ? 'dark' : 'light';
}
applyTheme();
new MutationObserver(applyTheme).observe(document.documentElement, {attributes:true, attributeFilter:['data-theme']});
$('btn-sound').addEventListener('click', ()=>{
  store.sound = !store.sound; save();
  $('btn-sound').setAttribute('aria-pressed', store.sound?'true':'false');
  $('btn-sound').style.opacity = store.sound ? '1' : '.45';
  if(store.sound) beep(true);
});
$('btn-sound').setAttribute('aria-pressed', store.sound?'true':'false');
if(!store.sound) $('btn-sound').style.opacity = '.45';

/* ---------- home ---------- */
function expCardHtml(e){
  const st = expStars(e.id);
  return `<article class="exp-card" data-id="${e.id}" tabindex="0" role="button" aria-label="${e.title}">
    <span class="num">${e.num}</span>
    <p class="sec">${e.section}</p>
    <h3>${e.title}</h3>
    <p class="en">${e.en}</p>
    <p class="res">الناتج: <strong>${e.result}</strong></p>
    <div class="chips">
      <span class="chip ${store.done[e.id]?'on':''}">الخطوات ${store.done[e.id]?'✓':''}</span>
      <span class="chip ${(store.quiz[e.id]||0)>=7?'on':''}">النظري ${store.quiz[e.id]?store.quiz[e.id]+'/10':''}</span>
      <span class="chip ${store.order[e.id]?'on':''}">الترتيب ${store.order[e.id]?'✓':''}</span>
      <span class="chip ${store.practical && store.practical[e.id]?'on':''}">العملي ${store.practical && store.practical[e.id]?'✓':''}</span>
    </div>
    <div class="foot"><span class="stars" title="نجوم التجربة">${starsHtml(st)}</span>
    ${st===3 ? '<span class="done-tag">مكتملة ★★★</span>' : store.done[e.id] ? '<span class="done-tag">الخطوات خلصت</span>' : '<span class="muted">لم تكتمل بعد</span>'}</div>
    <div class="card-actions">
      <button class="mini-btn" type="button" data-card-open="${e.id}">افتح التجربة</button>
      <button class="mini-btn" type="button" data-card-theory="${e.id}">النظري</button>
      <button class="mini-btn" type="button" data-card-practical="${e.id}">العملي</button>
    </div>
  </article>`;
}
function bindExpCards(scope){
  (scope || document).querySelectorAll('.exp-card').forEach(c=>{
    c.addEventListener('click', ()=>openExp(c.dataset.id));
    c.addEventListener('keydown', ev=>{ if(ev.key==='Enter'||ev.key===' '){ ev.preventDefault(); openExp(c.dataset.id); } });
  });
  (scope || document).querySelectorAll('[data-card-open]').forEach(b=>b.addEventListener('click',ev=>{ev.stopPropagation();openExp(b.dataset.cardOpen);}));
  (scope || document).querySelectorAll('[data-card-theory]').forEach(b=>b.addEventListener('click',ev=>{ev.stopPropagation();openExp(b.dataset.cardTheory);startTheory();}));
  (scope || document).querySelectorAll('[data-card-practical]').forEach(b=>b.addEventListener('click',ev=>{ev.stopPropagation();openExp(b.dataset.cardPractical);openPractical();}));
}
function renderExamMap(){
  const box = $('exam-map-grid'); if(!box) return;
  box.innerHTML = EXPS.map(e=>`<article class="exam-card">
    <p class="sec">${e.section} · تجربة ${e.num}</p>
    <h4>${e.title}</h4>
    <p><strong>النظري:</strong> القانون <span dir="ltr">${e.law}</span>، الأهداف، وترتيب الخطوات.</p>
    <p><strong>العملي:</strong> القياس، جدول القراءات، الرسم، الميل والثابت، وحساب ${e.result} ونسبة الخطأ إن وجدت قيمة قياسية.</p>
    <p class="exam-stars">نجومك: <span class="stars">${starsHtml(expStars(e.id))}</span></p>
    <div class="exam-actions">
      <button class="mini-btn" type="button" data-map-exp="${e.id}">افتح التجربة</button>
      <button class="mini-btn" type="button" data-map-theory="${e.id}">النظري</button>
      <button class="mini-btn" type="button" data-map-practical="${e.id}">العملي</button>
    </div>
  </article>`).join('');
  box.querySelectorAll('[data-map-exp]').forEach(b=>b.addEventListener('click',()=>openExp(b.dataset.mapExp)));
  box.querySelectorAll('[data-map-theory]').forEach(b=>b.addEventListener('click',()=>{ openExp(b.dataset.mapTheory); startTheory(); }));
  box.querySelectorAll('[data-map-practical]').forEach(b=>b.addEventListener('click',()=>{ openExp(b.dataset.mapPractical); openPractical(); }));
}
function renderHome(){
  const totalSteps = EXPS.reduce((a,e)=>a+e.steps.length,0);
  $('stat-steps').textContent = totalSteps;
  const doneCount = EXPS.filter(e=>store.done[e.id]).length;
  $('stat-done').textContent = doneCount + ' / 9';
  $('exp-grid-mech').innerHTML = EXPS.filter(e=>e.section==='ميكانيكا').map(expCardHtml).join('');
  $('exp-grid-heat').innerHTML = EXPS.filter(e=>e.section!=='ميكانيكا').map(expCardHtml).join('');
  bindExpCards(document);
  renderExamMap();
}
function firstTargetExp(){
  return EXPS.find(e=>!store.done[e.id] || expStars(e.id)<3) || EXPS[0];
}
function goEntry(kind){
  closeWelcome();
  if(kind==='experiments'){
    $('view-exp').classList.add('hidden'); $('view-home').classList.remove('hidden'); renderHome();
    const el=$('experiments'); if(el && el.scrollIntoView) el.scrollIntoView({behavior:'smooth'});
  } else if(kind==='exam-map'){
    $('view-exp').classList.add('hidden'); $('view-home').classList.remove('hidden'); renderHome();
    const el=$('exam-map'); if(el && el.scrollIntoView) el.scrollIntoView({behavior:'smooth'});
  } else if(kind==='theory'){
    openExp(firstTargetExp().id); startTheory();
  } else if(kind==='practical'){
    openExp(firstTargetExp().id); openPractical();
  }
}
document.querySelectorAll('[data-entry]').forEach(b=>b.addEventListener('click',()=>goEntry(b.dataset.entry)));
$('btn-exam-map').addEventListener('click',()=>goEntry('exam-map'));
$('btn-help').addEventListener('click',()=>showWelcome(true));
const qu=$('quick-units'); if(qu) qu.addEventListener('click',()=>$('btn-units').click());
document.querySelectorAll('[data-jump]').forEach(b=>b.addEventListener('click',()=>{
  const el=document.getElementById(b.dataset.jump);
  if(el && el.scrollIntoView) el.scrollIntoView({behavior:'smooth', block:'start'});
}));

/* ---------- experiment view ---------- */
function openExp(id){
  cur = EXPS.find(e=>e.id===id); stepIdx = 0; viewedSteps = new Set([0]);
  labRows = []; labStepN = 0; labParams = {};
  cur.freelab.params.forEach(p=> labParams[p.key] = p.def);
  $('view-home').classList.add('hidden');
  $('view-exp').classList.remove('hidden');
  $('quiz').classList.add('hidden'); $('order-quiz').classList.add('hidden');
  $('freelab').classList.add('hidden');
  $('exp-section').textContent = cur.section;
  $('exp-num').textContent = cur.num;
  $('exp-title').textContent = cur.title;
  $('exp-en').textContent = cur.en;
  $('exp-result').textContent = cur.result;
  $('exp-stars').textContent = starsHtml(expStars(cur.id));
  $('exp-diagram').src = cur.diagram || '';
  $('exp-diagram').alt = 'شكل تجربة ' + cur.title;
  $('exp-law').textContent = cur.law || '';
  $('exp-explain').textContent = (cur.orderTips && cur.orderTips.what) || '';
  $('exp-objectives').textContent = (cur.objectives || []).join(' ');
  $('exp-tools').textContent = (cur.tools || []).join('، ');
  renderResources();
  clearInterval(quizTimer); quizTimer = null;
  renderVideo();
  try{ history.replaceState(null, '', '#exp='+cur.id); }catch(e){}
  renderPills(); renderStep();
  window.scrollTo({top:0, behavior:'smooth'});
  stopwatchReset();
}
$('btn-back').addEventListener('click', ()=>{
  $('view-exp').classList.add('hidden'); $('view-home').classList.remove('hidden');
  try{ history.replaceState(null, '', location.pathname + location.search); }catch(e){}
  renderHome(); stopAnim();
});

/* ---------- resources & practical entry ---------- */
function driveView(id){ return 'https://drive.google.com/file/d/' + id + '/view'; }
function renderResources(){
  const files = window.LAB_PDF_FILES || {};
  const electronic = files.electronic || {};
  const hand = files.handwritten || {};
  const setBtn = (id, file, fallbackLabel)=>{
    const el = $(id); if(!el) return;
    if(file && file.id){ el.href = driveView(file.id); el.textContent = fallbackLabel + ' — ' + file.name; el.classList.remove('hidden'); }
    else { el.href = 'subjects/physics1.html#books'; el.textContent = fallbackLabel + ' — افتح ملفات المعمل'; }
  };
  setBtn('btn-pdf-electronic', electronic, 'PDF إلكتروني');
  setBtn('btn-pdf-hand', hand, 'PDF بخط اليد');
}
function openPractical(){
  if(!cur) openExp(firstTargetExp().id);
  $('quiz').classList.add('hidden'); $('order-quiz').classList.add('hidden');
  $('freelab').classList.remove('hidden');
  renderFreelab(); drawLabGraph();
  if($('freelab').scrollIntoView) $('freelab').scrollIntoView({behavior:'smooth'});
}
$('btn-practical').addEventListener('click', openPractical);

/* ---------- video ---------- */
function ytWatch(id){ return 'https://www.youtube.com/watch?v='+id; }
function renderVideo(){
  const box = $('video-box');
  if(!cur.video){
    box.innerHTML = '<strong>فيديو الشرح:</strong> لا يوجد فيديو شرح في صفحات مينا لهذه التجربة بعد. استخدم المحاكاة الداخلية والمعمل الحر في الصفحة دي.';
    return;
  }
  let h = '<strong>فيديو الشرح:</strong>';
  if(cur.videoNote) h += ' <span class="video-note">'+cur.videoNote+'</span>';
  h += '<div class="video-embed"><iframe src="https://www.youtube-nocookie.com/embed/'+cur.video+'" title="فيديو شرح تجربة '+cur.title+'" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe></div>';
  h += '<p class="video-links"><a href="'+ytWatch(cur.video)+'" target="_blank" rel="noopener">شاهد على يوتيوب ↗</a>';
  if(cur.videoAlt) h += ' · <a href="'+ytWatch(cur.videoAlt)+'" target="_blank" rel="noopener">بديل عربي — حل تمرين مسعر حراري ↗</a>';
  h += '</p>';
  box.innerHTML = h;
}

/* ---------- copy experiment link ---------- */
$('btn-copy-link').addEventListener('click', ()=>{
  if(!cur) return;
  const url = location.href.split('#')[0] + '#exp=' + cur.id;
  const done = ()=>toast('اتنسخ لينك التجربة — ابعته لأي حد');
  const fallback = ()=>{
    try{
      const ta = document.createElement('textarea');
      ta.value = url; ta.style.position='fixed'; ta.style.opacity='0';
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      if(ok) done(); else toast('النسخ مش متاح هنا — اللينك: '+url, true);
    }catch(e){ toast('النسخ مش متاح هنا — اللينك: '+url, true); }
  };
  if(navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(url).then(done, fallback);
  } else fallback();
});

function renderPills(){
  $('step-pills').innerHTML = cur.steps.map((s,i)=>
    `<button class="pill ${i===stepIdx?'active':''} ${viewedSteps.has(i)&&i!==stepIdx?'done':''}" data-i="${i}" role="tab" aria-selected="${i===stepIdx}">
      <span class="p-num">${i+1}</span>${s.title}</button>`).join('');
  document.querySelectorAll('.pill').forEach(p=>p.addEventListener('click', ()=>goStep(+p.dataset.i)));
}
function goStep(i){
  stepIdx = Math.max(0, Math.min(cur.steps.length-1, i));
  viewedSteps.add(stepIdx);
  renderPills(); renderStep();
  const active = document.querySelector('.pill.active');
  if(active && active.scrollIntoView) active.scrollIntoView({behavior:'smooth', inline:'center', block:'nearest'});
}
$('btn-prev').addEventListener('click', ()=>{ goStep(stepIdx-1); beep(true); });
$('btn-next').addEventListener('click', ()=>{
  if(stepIdx === cur.steps.length-1){ markDone(); return; }
  goStep(stepIdx+1); beep(true);
});
document.addEventListener('keydown', ev=>{
  if($('view-exp').classList.contains('hidden')) return;
  if(ev.target && ev.target.matches && ev.target.matches('input,select,textarea')) return;
  if(document.querySelector('.modal:not(.hidden)')) return;
  if(ev.key==='ArrowLeft'){ ev.preventDefault(); goStep(stepIdx+1); }   /* RTL: اليسار يقدّم */
  if(ev.key==='ArrowRight'){ ev.preventDefault(); goStep(stepIdx-1); }
});

function markDone(){
  if(!store.done[cur.id]){ store.done[cur.id]=true; save(); toast('أحسنت — أكملت تجربة «'+cur.title+'»'); beep(true); }
  $('exp-stars').textContent = starsHtml(expStars(cur.id));
  renderHome();
}

function renderStep(){
  const s = cur.steps[stepIdx];
  const n = cur.steps.length;
  $('progress-fill').style.width = ((stepIdx+1)/n*100)+'%';
  $('progress-badge').textContent = 'المرحلة '+(stepIdx+1)+' من '+n;
  $('btn-prev').disabled = stepIdx===0;
  $('btn-next').textContent = stepIdx===n-1 ? 'إنهاء التجربة' : 'الخطوة التالية: '+cur.steps[stepIdx+1].title;
  $('freelab').classList.toggle('hidden', s.kind!=='freelab');
  $('quiz').classList.add('hidden'); $('order-quiz').classList.add('hidden');
  if(s.kind==='freelab'){ renderFreelab(); }

  /* stopwatch visibility */
  $('stopwatch').classList.toggle('hidden', s.kind!=='timing');

  /* body */
  let h = '';
  const tag = {intro:'الهدف والقانون', measure:'قياس', action:'خطوة عملية', timing:'توقيت', calc:'الحسابات'}[s.kind] || 'خطوة';
  h += `<span class="step-tag">${tag}</span><h3>${s.title}</h3><p>${s.body}</p>`;
  if(s.kind==='intro'){
    h += `<h4>الأهداف</h4><ul>${cur.objectives.map(o=>`<li>${o}</li>`).join('')}</ul>`;
    h += `<div class="law-box" dir="ltr">${cur.law}</div>`;
    h += `<h4>الرموز والوحدات</h4><table class="symbols"><tr><th>الرمز</th><th>المعنى</th><th>الوحدة</th></tr>${
      cur.symbols.map(y=>`<tr><td>${y.s}</td><td>${y.d}</td><td>${y.u}</td></tr>`).join('')}</table>`;
    h += `<h4>الأدوات</h4><ul>${cur.tools.map(t=>`<li>${t}</li>`).join('')}</ul>`;
    if(cur.diagram) h += `<img class="diagram" src="${cur.diagram}" alt="شكل تجربة ${cur.title}"><p class="diagram-cap">شكل التجربة (من صفحات مينا)</p>`;
  }
  if(s.kind==='calc' && s.table){
    h += `<table class="data-table"><tr>${s.table.cols.map(c=>`<th>${c}</th>`).join('')}</tr>${
      Array.from({length:s.table.rows},()=>`<tr>${s.table.cols.map(()=>'<td>&nbsp;</td>').join('')}</tr>`).join('')}</table>`;
    h += `<div class="calc-note">الرسم البياني المطلوب موضح في الشرح فوق — ارسمه من قراءاتك، والميل هو اللي بيطلع النتيجة.</div>`;
  }
  $('step-body').innerHTML = h;
  $('canvas-caption').textContent = captionFor(s);
  startAnim();
}
function captionFor(s){
  const map = {
    pendulum:{measure:'الخيط من نقطة التعليق لمركز الكرة — قيسه بالمسطرة', swing:'الكرة بتتأرجح على قوس صغير (حوالي 10°)'},
    hooke:{idle:'النابض من غير أوزان — قيس طوله الأصلي', stretch:'النابض بيستطيل مع الوزن المعلق'},
    viscosity:{fill:'أسطوانة الجليسرين والعلامتان على بعد 50 سم', fall:'الكرة بتسقط بسرعتها الحدية بين العلامتين'},
    airtrack:{level:'المسار أفقي — المنزلق ما يتحركش لوحده', slide:'المنزلق بينزلق على طبقة الهوا من غير احتكاك'},
    joule:{idle:'المسعر والمقاومة والدايرة الكهربية', heat:'درجة حرارة الميه بتزيد مع الوقت'},
    specific:{idle:'المعدن والمسعر قبل الخلط', steam:'المعدن بيتسخن بالبخار', mix:'المعدن في المسعر — الحرارة بتتنقل للميه'},
    boyle:{piston:'الأسطوانة واليد والعدّاد — لف اليد يغيّر الحجم'},
    expansion:{rod:'قضيب النحاس والترمومتر والعداد العقربي', steam:'البخار بيسخّن القضيب فيتمدد', cool:'القضيب بيبرد والعداد بيسجل الانكماش'},
    latent:{idle:'المسعر والميه الدافية والثلج', melt:'الثلج بيسيح والحرارة بتتثبت عند الاتزان'}
  };
  return (map[cur.id] && map[cur.id][s.anim||'idle']) || 'محاكاة توضيحية للتجربة';
}

/* ---------- stopwatch ---------- */
let swStart = 0, swElapsed = 0, swRunning = false, swTimer = null;
function swRender(){
  const t = swElapsed + (swRunning ? (Date.now()-swStart) : 0);
  const m = Math.floor(t/60000), s = Math.floor(t/1000)%60, d = Math.floor(t/100)%10;
  $('sw-time').textContent = String(m).padStart(2,'0')+':'+String(s).padStart(2,'0')+'.'+d;
}
function stopwatchReset(){ swElapsed=0; swRunning=false; clearInterval(swTimer); $('sw-start').textContent='ابدأ'; swRender(); }
$('sw-start').addEventListener('click', ()=>{
  if(swRunning){ swElapsed += Date.now()-swStart; swRunning=false; clearInterval(swTimer); $('sw-start').textContent='ابدأ'; }
  else { swStart = Date.now(); swRunning=true; swTimer=setInterval(swRender,100); $('sw-start').textContent='إيقاف'; }
  swRender();
});
$('sw-reset').addEventListener('click', stopwatchReset);

/* ---------- canvas simulation ---------- */
let rafId = null, animT0 = Date.now();
function palette(){
  return store.theme==='dark'
    ? {bg:'#152a20', ink:'#f0ead9', soft:'#b7c4b4', emer:'#7fb89e', gold:'#c9a86a', line:'#3a4a3f', water:'#2c5f7a', metal:'#8a94a0'}
    : {bg:'#faf5ec', ink:'#1f2a24', soft:'#5a6a60', emer:'#0c3b2e', gold:'#b08d57', line:'#d9c9a8', water:'#cfe3ea', metal:'#7a8288'};
}
function stopAnim(){ if(rafId){ cancelAnimationFrame(rafId); rafId=null; } }
function startAnim(){
  stopAnim(); animT0 = Date.now();
  const cv = $('sim-canvas'), ctx = cv.getContext('2d');
  if(!ctx) return; /* بيئة من غير Canvas 2D — المحاكاة بتتخطى بهدوء */
  const draw = ()=>{
    if($('view-exp').classList.contains('hidden')){ rafId=null; return; }
    const t = (Date.now()-animT0)/1000;
    const s = cur.steps[stepIdx];
    drawScene(ctx, cv.width, cv.height, t, s);
    rafId = requestAnimationFrame(draw);
  };
  draw();
}
function drawScene(ctx, W, H, t, s){
  const P = palette();
  ctx.clearRect(0,0,W,H);
  ctx.fillStyle = P.bg; ctx.fillRect(0,0,W,H);
  ctx.strokeStyle = P.ink; ctx.fillStyle = P.ink; ctx.lineWidth = 2;
  ctx.font = '14px Tajawal, sans-serif'; ctx.textAlign='center';
  ({pendulum:drawPendulum, hooke:drawHooke, viscosity:drawViscosity, airtrack:drawAirTrack,
    joule:drawJoule, specific:drawSpecific, boyle:drawBoyle, expansion:drawExpansion, latent:drawLatent}[cur.id]||(()=>{}))(ctx, W, H, t, s, P);
}
function label(ctx, txt, x, y, color){ ctx.fillStyle = color||'#5a6a60'; ctx.font='13px Tajawal, sans-serif'; ctx.textAlign='center'; ctx.fillText(txt, x, y); }

function drawPendulum(ctx, W, H, t, s, P){
  const Lcm = labParams.L || 40;
  const pxLen = 110 + (Lcm-20)/80*150;
  const T = 2*Math.PI*Math.sqrt((Lcm/100)/9.81);
  const ang = (s.anim==='swing') ? (10*Math.PI/180)*Math.sin(2*Math.PI*t/T) : 0;
  const px = 300, py = 46;
  /* stand */
  ctx.strokeStyle=P.ink; ctx.lineWidth=5;
  ctx.beginPath(); ctx.moveTo(90,60); ctx.lineTo(90,360); ctx.moveTo(90,60); ctx.lineTo(360,60); ctx.moveTo(60,360); ctx.lineTo(180,360); ctx.stroke();
  /* string + bob */
  const bx = px + pxLen*Math.sin(ang), by = py + pxLen*Math.cos(ang);
  ctx.strokeStyle=P.gold; ctx.lineWidth=2;
  ctx.beginPath(); ctx.moveTo(px,py); ctx.lineTo(bx,by); ctx.stroke();
  /* vertical dashed */
  ctx.setLineDash([5,4]); ctx.strokeStyle=P.soft; ctx.lineWidth=1.5;
  ctx.beginPath(); ctx.moveTo(px,py); ctx.lineTo(px,py+pxLen+40); ctx.stroke(); ctx.setLineDash([]);
  /* swing arc */
  ctx.strokeStyle=P.emer; ctx.lineWidth=1.5; ctx.setLineDash([6,4]);
  ctx.beginPath(); ctx.arc(px, py, pxLen, Math.PI/2-0.2, Math.PI/2+0.2); ctx.stroke(); ctx.setLineDash([]);
  /* bob */
  ctx.fillStyle=P.gold; ctx.beginPath(); ctx.arc(bx,by,20,0,7); ctx.fill();
  ctx.strokeStyle=P.ink; ctx.lineWidth=2; ctx.beginPath(); ctx.arc(bx,by,20,0,7); ctx.stroke();
  label(ctx, 'L = '+Lcm+' cm', (px+bx)/2+58, (py+by)/2, P.emer);
  label(ctx, 'θ ≈ 10°', px+52, py+42, P.emer);
  label(ctx, 'T = '+fmt(T,2)+' s', 520, 340, P.ink);
}
function drawHooke(ctx, W, H, t, s, P){
  const m = labParams.m || 20;
  const dx = m*9.81/1000/20*1000; /* mm, k=20 N/m */
  const topY=60, baseLen=90, len = baseLen + dx*0.9;
  ctx.strokeStyle=P.ink; ctx.lineWidth=5;
  ctx.beginPath(); ctx.moveTo(150,60); ctx.lineTo(150,360); ctx.moveTo(150,60); ctx.lineTo(430,60); ctx.moveTo(120,360); ctx.lineTo(260,360); ctx.stroke();
  /* spring coil */
  ctx.strokeStyle=P.emer; ctx.lineWidth=2.5; ctx.beginPath();
  let x=300, y=topY; ctx.moveTo(x,y);
  const coils=9, seg=len/coils;
  for(let i=0;i<coils;i++){ ctx.lineTo(x-26, y+seg*(i+0.5)); ctx.lineTo(x+26, y+seg*(i+1)); }
  ctx.stroke();
  /* mass */
  const my = topY+len+14;
  ctx.fillStyle=P.gold; ctx.fillRect(x-34, my, 68, 34);
  ctx.strokeStyle=P.ink; ctx.lineWidth=2; ctx.strokeRect(x-34, my, 68, 34);
  label(ctx, 'm = '+m+' g', x, my+54, P.ink);
  /* ruler */
  ctx.strokeStyle=P.soft; ctx.lineWidth=1.5; ctx.beginPath(); ctx.moveTo(500,60); ctx.lineTo(500,360); ctx.stroke();
  for(let i=0;i<=10;i++){ const ry=60+i*30; ctx.beginPath(); ctx.moveTo(500,ry); ctx.lineTo(500+(i%5===0?14:8),ry); ctx.stroke(); }
  label(ctx, 'Δx = '+fmt(dx,1)+' mm', 480, 40, P.emer);
}
function drawViscosity(ctx, W, H, t, s, P){
  const r = labParams.r || 2;
  const v0 = (2/9)*9.81*(7800-1260)*Math.pow(r/1000,2)/1.49;
  const fallT = 0.5/Math.max(v0,0.001);
  /* cylinder */
  ctx.strokeStyle=P.ink; ctx.lineWidth=3; ctx.strokeRect(230,50,180,300);
  ctx.fillStyle=P.water; ctx.fillRect(233,53,174,294);
  /* marks */
  const y1=110, y2=280;
  ctx.strokeStyle=P.danger||'#9c3b2e'; ctx.lineWidth=3;
  ctx.beginPath(); ctx.moveTo(220,y1); ctx.lineTo(420,y1); ctx.moveTo(220,y2); ctx.lineTo(420,y2); ctx.stroke();
  label(ctx, 'علامة 1', 470, y1+5, P.ink); label(ctx, 'علامة 2', 470, y2+5, P.ink);
  label(ctx, 'L = 50 cm', 470, 200, P.emer);
  /* ball */
  let by;
  if(s.anim==='fall'){ const ph=(t% (fallT+1.5)); by = ph<fallT ? 60 + (ph/fallT)*270 : 330; }
  else by = 75;
  ctx.fillStyle=P.emer; ctx.beginPath(); ctx.arc(320, by, 10+r*1.2, 0, 7); ctx.fill();
  ctx.strokeStyle=P.ink; ctx.lineWidth=1.5; ctx.beginPath(); ctx.arc(320, by, 10+r*1.2, 0, 7); ctx.stroke();
  label(ctx, 'v₀ = '+sci(v0)+' m/s', 320, 385, P.ink);
  label(ctx, 'r = '+r+' mm', 120, 200, P.ink);
}
function drawAirTrack(ctx, W, H, t, s, P){
  const h = labParams.h || 5;
  const ang = Math.atan2(h, 100)*0.9;
  const cx=320, cy=210;
  ctx.save(); ctx.translate(cx,cy); ctx.rotate(-ang);
  /* rail */
  ctx.strokeStyle=P.ink; ctx.lineWidth=6; ctx.beginPath(); ctx.moveTo(-260,0); ctx.lineTo(260,0); ctx.stroke();
  ctx.strokeStyle=P.gold; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(-260,10); ctx.lineTo(260,10); ctx.stroke();
  /* photogate */
  ctx.strokeStyle=P.emer; ctx.lineWidth=3; ctx.beginPath(); ctx.moveTo(150,-34); ctx.lineTo(150,10); ctx.stroke();
  label(ctx,'بوابة ضوئية',150,-44,P.emer);
  /* glider */
  let gx;
  if(s.anim==='slide'){ const ph=(t%4); gx = -240 + (ph/4)*380; if(gx>140) gx=140; }
  else gx = -200;
  ctx.fillStyle=P.gold; ctx.fillRect(gx-34,-26,68,22);
  ctx.strokeStyle=P.ink; ctx.lineWidth=2; ctx.strokeRect(gx-34,-26,68,22);
  ctx.fillStyle=P.ink; ctx.fillRect(gx-2,-40,4,14); /* thin flag */
  ctx.restore();
  /* block under right end */
  ctx.fillStyle=P.emer; ctx.fillRect(520, 300, 60, 60);
  label(ctx,'بلوك h = '+h+' cm', 550, 385, P.ink);
  label(ctx,'المسافة للبوابة = 1 m', 320, 40, P.soft);
}
function drawJoule(ctx, W, H, t, s, P){
  /* calorimeter */
  ctx.strokeStyle=P.ink; ctx.lineWidth=3; ctx.strokeRect(230,150,180,170);
  ctx.fillStyle=P.water; ctx.fillRect(233,190,174,127);
  /* coil */
  ctx.strokeStyle=P.emer; ctx.lineWidth=3; ctx.beginPath();
  for(let i=0;i<4;i++){ ctx.moveTo(270+i*30, 320); ctx.lineTo(270+i*30, 260); }
  ctx.stroke();
  /* thermometer */
  const dT = s.anim==='heat' ? Math.min(12, Math.floor(t/2)+1) : 0;
  ctx.strokeStyle=P.ink; ctx.lineWidth=2; ctx.strokeRect(470,90,26,180);
  ctx.fillStyle='#c0392b'; const mh = 10+dT*11; ctx.fillRect(473, 267-mh, 20, mh);
  label(ctx,'T = '+(20+dT)+' °C', 483, 300, P.ink);
  /* power supply + meters */
  ctx.strokeStyle=P.ink; ctx.lineWidth=2; ctx.strokeRect(60,90,110,60); label(ctx,'باور سبلاي',115,125,P.ink);
  ctx.strokeRect(60,180,110,50); label(ctx,'أميتر I',115,210,P.ink);
  ctx.strokeRect(60,250,110,50); label(ctx,'فولتميتر V',115,280,P.ink);
  /* wires */
  ctx.strokeStyle=P.gold; ctx.beginPath(); ctx.moveTo(170,120); ctx.lineTo(230,120); ctx.lineTo(230,180); ctx.stroke();
  label(ctx,'المسعر — الميه بتسخن', 320, 350, P.soft);
  label(ctx,'التيار ≈ 1.5 A', 115, 330, P.emer);
}
function drawSpecific(ctx, W, H, t, s, P){
  /* steam chamber */
  ctx.strokeStyle=P.ink; ctx.lineWidth=3; ctx.strokeRect(60,120,180,140);
  label(ctx,'حجرة التسخين (بخار)', 150, 100, P.ink);
  const bob = (s.anim==='mix') ? 1 : 0;
  const mx = bob ? 420 : 150, my = bob ? 230 : 180;
  ctx.fillStyle=P.gold; ctx.fillRect(mx-22, my-18, 44, 36);
  ctx.strokeStyle=P.ink; ctx.lineWidth=2; ctx.strokeRect(mx-22, my-18, 44, 36);
  label(ctx,'المعدن', mx, my+34, P.ink);
  if(s.anim==='steam'){
    ctx.fillStyle='rgba(150,160,170,.5)';
    for(let i=0;i<3;i++){ const yy=120-((t*30+i*22)%60); ctx.beginPath(); ctx.arc(120+i*30, yy, 10, 0, 7); ctx.fill(); }
  }
  /* calorimeter */
  ctx.strokeStyle=P.ink; ctx.lineWidth=3; ctx.strokeRect(360,180,180,140);
  ctx.fillStyle=P.water; ctx.fillRect(363,220,174,97);
  label(ctx,'المسعر + ميه باردة', 450, 350, P.soft);
  /* thermometer */
  ctx.strokeStyle=P.ink; ctx.lineWidth=2; ctx.strokeRect(570,90,24,180);
  const tf = s.anim==='mix' ? 28+Math.sin(Math.min(t,4))*2 : 20;
  ctx.fillStyle='#c0392b'; ctx.fillRect(573, 267-(tf-10)*8, 18, (tf-10)*8);
  label(ctx,'Tf ≈ '+fmt(tf,0)+' °C', 582, 300, P.ink);
}
function drawBoyle(ctx, W, H, t, s, P){
  const Lcm = labParams.L || 20;
  const V = Math.PI*Math.pow(0.024,2)*(Lcm/100);
  const V0 = Math.PI*Math.pow(0.024,2)*0.20;
  const n = 1e5*V0/(8.31*300);
  const Pr = n*8.31*300/V;
  /* cylinder */
  const topY = 340 - Lcm*8;
  ctx.strokeStyle=P.ink; ctx.lineWidth=3; ctx.strokeRect(220, topY, 160, 340-topY);
  ctx.fillStyle=P.water; ctx.fillRect(223, topY+3, 154, 340-topY-3);
  /* piston */
  ctx.fillStyle=P.metal; ctx.fillRect(210, topY-16, 180, 16);
  ctx.strokeStyle=P.ink; ctx.lineWidth=2; ctx.strokeRect(210, topY-16, 180, 16);
  ctx.beginPath(); ctx.moveTo(300, topY-16); ctx.lineTo(300, topY-60); ctx.stroke();
  label(ctx,'L = '+Lcm+' cm', 300, topY-72, P.emer);
  label(ctx,'r = 2.4 cm', 300, 385, P.soft);
  /* gauge */
  ctx.strokeStyle=P.ink; ctx.lineWidth=2.5; ctx.beginPath(); ctx.arc(500,110,52,0,7); ctx.stroke();
  const ga = -Math.PI*0.75 + ((Pr-1e5)/1e5)*Math.PI*1.5;
  ctx.strokeStyle=P.emer; ctx.lineWidth=3; ctx.beginPath(); ctx.moveTo(500,110);
  ctx.lineTo(500+42*Math.cos(ga), 110+42*Math.sin(ga)); ctx.stroke();
  label(ctx,'العدّاد', 500, 185, P.ink);
  label(ctx,'P = '+sci(Pr)+' Pa', 500, 215, P.emer);
  label(ctx,'Pgauge = '+sci(Pr-1e5)+' Pa', 500, 238, P.soft);
}
function drawExpansion(ctx, W, H, t, s, P){
  const L0 = labParams.L0 || 1;
  const dT = s.anim==='cool' ? 25-Math.min(25, Math.floor(t/1.5)*5) : (s.anim==='steam'? 25 : 0);
  const dL = 17e-6*L0*Math.max(dT,0)*1000; /* mm */
  /* rod */
  ctx.strokeStyle=P.ink; ctx.lineWidth=10; ctx.beginPath(); ctx.moveTo(90,220); ctx.lineTo(90+380,220); ctx.stroke();
  ctx.strokeStyle=P.gold; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(90,220); ctx.lineTo(90+380+Math.min(dL*4,40),220); ctx.stroke();
  label(ctx,'قضيب نحاس L₀ = '+L0+' m', 280, 260, P.ink);
  if(s.anim==='steam'){
    ctx.fillStyle='rgba(150,160,170,.45)';
    for(let i=0;i<4;i++){ const yy=210-((t*26+i*18)%52); ctx.beginPath(); ctx.arc(160+i*70, yy, 9, 0, 7); ctx.fill(); }
    label(ctx,'بخار — التسخين', 280, 60, P.soft);
  }
  /* dial gauge */
  ctx.strokeStyle=P.ink; ctx.lineWidth=2.5; ctx.beginPath(); ctx.arc(520,150,54,0,7); ctx.stroke();
  const ga = -Math.PI*0.75 + Math.min(dL/0.5,1)*Math.PI*1.5;
  ctx.strokeStyle=P.emer; ctx.lineWidth=3; ctx.beginPath(); ctx.moveTo(520,150);
  ctx.lineTo(520+44*Math.cos(ga), 150+44*Math.sin(ga)); ctx.stroke();
  label(ctx,'العداد العقربي', 520, 230, P.ink);
  label(ctx,'ΔL = '+fmt(dL,3)+' mm', 520, 255, P.emer);
  /* thermometer */
  ctx.strokeStyle=P.ink; ctx.lineWidth=2; ctx.strokeRect(60,90,24,180);
  ctx.fillStyle='#c0392b'; ctx.fillRect(63, 267-Math.max(dT,0)*6, 18, Math.max(dT,0)*6);
  label(ctx,'ΔT = '+Math.max(dT,0)+' °C', 72, 300, P.ink);
}
function drawLatent(ctx, W, H, t, s, P){
  /* calorimeter */
  ctx.strokeStyle=P.ink; ctx.lineWidth=3; ctx.strokeRect(200,150,220,170);
  ctx.fillStyle=P.water; ctx.fillRect(203,200,214,117);
  /* ice cubes melting */
  const melt = s.anim==='melt' ? Math.min(1, t/6) : 0;
  const sz = 26*(1-melt*0.55);
  ctx.fillStyle='#eef4f6'; ctx.strokeStyle=P.ink; ctx.lineWidth=1.5;
  [[250,250],[300,255],[350,248]].forEach(([x,y])=>{ ctx.fillRect(x-sz/2,y-sz/2,sz,sz); ctx.strokeRect(x-sz/2,y-sz/2,sz,sz); });
  /* stirrer */
  ctx.strokeStyle=P.gold; ctx.lineWidth=3; ctx.beginPath(); ctx.moveTo(420,120); ctx.lineTo(420,220); ctx.stroke();
  /* thermometer */
  ctx.strokeStyle=P.ink; ctx.lineWidth=2; ctx.strokeRect(480,90,24,180);
  const Tf = s.anim==='melt' ? 40-(40-12)*melt : 40;
  ctx.fillStyle='#c0392b'; ctx.fillRect(483, 267-(Tf)*4.5, 18, Tf*4.5);
  label(ctx,'Tf ≈ '+fmt(Tf,0)+' °C', 492, 300, P.ink);
  label(ctx,'ثلج عند 0°C بيسيح في ميه دافية', 310, 350, P.soft);
  label(ctx,'الذوبان: '+Math.round(melt*100)+'٪', 310, 60, P.emer);
}

/* ---------- physics models (free lab) ---------- */
const G = 9.81;
const MODELS = {
  pendulum(p){
    const L = p.L/100, T = 2*Math.PI*Math.sqrt(L/G), t10 = 10*T;
    return {reading:[L, t10, T, T*T], display:'L = '+fmt(L,2)+' m → زمن 10 ذبذبات = '+fmt(t10,2)+' s ، T = '+fmt(T,3)+' s ، T² = '+fmt(T*T,3)+' s²'};
  },
  hooke(p){
    const m = p.m/1000, mg = m*G, dx = mg/20;
    return {reading:[m, mg, dx], display:'m = '+fmt(m,3)+' kg → الوزن mg = '+fmt(mg,3)+' N ، الاستطالة Δx = '+fmt(dx,3)+' m'};
  },
  viscosity(p){
    const r = p.r/1000, v0 = (2/9)*G*(7800-1260)*r*r/1.49, t = 0.5/v0;
    return {reading:[2*r, r, r*r, t, v0], display:'r = '+fmt(r*1000,1)+' mm → زمن السقوط بين العلامتين t = '+fmt(t,2)+' s ، السرعة الحدية v₀ = '+sci(v0)+' m/s'};
  },
  airtrack(p){
    const h = p.h/100, vf = Math.sqrt(2*G*h), t = 0.05/vf;
    return {reading:[h, t, vf, vf*vf], display:'h = '+fmt(h,2)+' m → زمن مرور القطعة t = '+fmt(t,3)+' s ، السرعة vf = '+fmt(vf,3)+' m/s ، vf² = '+fmt(vf*vf,3)};
  },
  joule(p){
    labStepN++;
    const dT = labStepN, J = 4.186;
    const Q = (p.mw*1 + p.mc*0.2 + 40)*dT;
    const t = J*Q/(p.I*p.V), W = p.I*p.V*t;
    return {reading:[t, dT, W, Q], display:'عند ΔT = '+dT+' °C → الزمن التراكمي t = '+fmt(t,1)+' s ، الطاقة W = '+fmt(W,1)+' J ، الحرارة Q = '+fmt(Q,1)+' cal'};
  },
  specific(p){
    const cmT = 0.093;
    const Tf = (p.mm*cmT*p.Tm + (p.mw*1 + p.mc*0.2)*p.Tc)/(p.mm*cmT + p.mw + p.mc*0.2);
    return {reading:[p.mm, p.mw, p.mc, p.Tm, p.Tc, Tf], display:'درجة حرارة الاتزان Tf = '+fmt(Tf,2)+' °C — احسب cm من معادلة الاتزان'};
  },
  boyle(p){
    const V = Math.PI*Math.pow(0.024,2)*(p.L/100);
    const V0 = Math.PI*Math.pow(0.024,2)*0.20;
    const n = 1e5*V0/(8.31*300), Pr = n*8.31*300/V;
    return {reading:[p.L/100, V, 1/V, Pr], display:'L = '+p.L+' cm → الحجم V = '+sci(V)+' m³ ، الضغط الكلي P = '+sci(Pr)+' N/m² (العدّاد يقرأ ' + sci(Pr-1e5) + ')'};
  },
  expansion(p){
    labStepN++;
    const dT = Math.min(25, labStepN*5), dL = 17e-6*p.L0*dT;
    return {reading:[dT, dL], display:'عند ΔT = '+dT+' °C → الزيادة في الطول ΔL = '+sci(dL)+' m ('+fmt(dL*1000,3)+' mm)'};
  },
  latent(p){
    const A = p.mw*4.18 + p.mc*0.836, B = p.mice*4.18;
    const Tf = (A*p.Ti - p.mice*334)/(A+B);
    return {reading:[p.mw, p.mc, p.Ti, p.mice, Tf], display:'درجة حرارة الاتزان Tf = '+fmt(Tf,2)+' °C — احسب Lf من معادلة الاتزان'};
  }
};
function slopeOrigin(xs, ys){
  let sxy=0, sxx=0;
  for(let i=0;i<xs.length;i++){ sxy+=xs[i]*ys[i]; sxx+=xs[i]*xs[i]; }
  return sxx===0 ? NaN : sxy/sxx;
}
function errPct(val, std){ return Math.abs(val-std)/std*100; }
const GRAPH_AXES = {
  pendulum:[0,3], hooke:[2,1], viscosity:[2,4], airtrack:[0,3], joule:[3,2],
  specific:[3,5], boyle:[2,3], expansion:[0,1], latent:[2,4]
};
function linearRegression(xs, ys){
  const n = xs.length; if(n<2) return null;
  const mx = xs.reduce((a,b)=>a+b,0)/n, my = ys.reduce((a,b)=>a+b,0)/n;
  let num=0, den=0;
  for(let i=0;i<n;i++){ num += (xs[i]-mx)*(ys[i]-my); den += (xs[i]-mx)*(xs[i]-mx); }
  if(!den) return null;
  const slope = num/den;
  return {slope:slope, intercept:my - slope*mx};
}
function graphData(){
  if(!cur || labRows.length<2) return null;
  const axes = GRAPH_AXES[cur.id] || [0,1];
  const xs = labRows.map(r=>Number(r[axes[0]])), ys = labRows.map(r=>Number(r[axes[1]]));
  if(xs.some(v=>!isFinite(v)) || ys.some(v=>!isFinite(v))) return null;
  return {axes:axes, xs:xs, ys:ys, reg:linearRegression(xs,ys)};
}
function drawLabGraph(){
  const cv = $('lab-graph'); if(!cv || !cur) return;
  const ctx = cv.getContext('2d'), W=cv.width, H=cv.height;
  const dark = store.theme==='dark';
  ctx.clearRect(0,0,W,H);
  ctx.fillStyle = dark ? '#122219' : '#fffdf7'; ctx.fillRect(0,0,W,H);
  ctx.strokeStyle = dark ? '#7fb89e' : '#0c3b2e'; ctx.fillStyle = dark ? '#f0ead9' : '#1f2a24';
  ctx.font = '15px Tajawal, sans-serif'; ctx.textAlign='center';
  const data = graphData();
  if(!data){
    ctx.fillText('خد قراءتين أو أكتر عشان يظهر الرسم البياني', W/2, H/2);
    $('lab-graph-note').textContent = 'خد قراءتين أو أكتر عشان يظهر الرسم وخط أفضل مطابقة والميل والثابت.';
    return;
  }
  const pad={l:72,r:24,t:28,b:58};
  let xmin=Math.min.apply(null,data.xs.concat([0])), xmax=Math.max.apply(null,data.xs);
  let ymin=Math.min.apply(null,data.ys.concat([0])), ymax=Math.max.apply(null,data.ys);
  if(xmax===xmin) xmax=xmin+1; if(ymax===ymin) ymax=ymin+1;
  const xpad=(xmax-xmin)*0.08, ypad=(ymax-ymin)*0.12; xmin-=xpad; xmax+=xpad; ymin-=ypad; ymax+=ypad;
  const X=v=>pad.l+(v-xmin)/(xmax-xmin)*(W-pad.l-pad.r);
  const Y=v=>H-pad.b-(v-ymin)/(ymax-ymin)*(H-pad.t-pad.b);
  ctx.lineWidth=1; ctx.strokeStyle=dark?'#3a4a3f':'#d9c9a8';
  for(let i=0;i<=4;i++){
    const gx=pad.l+i*(W-pad.l-pad.r)/4, gy=pad.t+i*(H-pad.t-pad.b)/4;
    ctx.beginPath(); ctx.moveTo(gx,pad.t); ctx.lineTo(gx,H-pad.b); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(pad.l,gy); ctx.lineTo(W-pad.r,gy); ctx.stroke();
  }
  ctx.strokeStyle=dark?'#f0ead9':'#1f2a24'; ctx.lineWidth=1.6;
  ctx.beginPath(); ctx.moveTo(pad.l,pad.t); ctx.lineTo(pad.l,H-pad.b); ctx.lineTo(W-pad.r,H-pad.b); ctx.stroke();
  if(data.reg){
    ctx.strokeStyle='#b08d57'; ctx.lineWidth=2.4;
    ctx.beginPath(); ctx.moveTo(X(xmin),Y(data.reg.slope*xmin+data.reg.intercept));
    ctx.lineTo(X(xmax),Y(data.reg.slope*xmax+data.reg.intercept)); ctx.stroke();
  }
  ctx.fillStyle=dark?'#7fcfa0':'#14503d';
  data.xs.forEach((x,i)=>{ ctx.beginPath(); ctx.arc(X(x),Y(data.ys[i]),5,0,Math.PI*2); ctx.fill(); });
  ctx.fillStyle=dark?'#f0ead9':'#1f2a24';
  ctx.fillText(cur.freelab.fields[data.axes[0]], W/2, H-18);
  ctx.save(); ctx.translate(20,H/2); ctx.rotate(-Math.PI/2); ctx.fillText(cur.freelab.fields[data.axes[1]],0,0); ctx.restore();
  ctx.textAlign='left'; ctx.fillText(sci(ymax),8,pad.t+4); ctx.fillText(sci(ymin),8,H-pad.b);
  ctx.textAlign='right'; ctx.fillText(sci(xmax),W-pad.r,H-pad.b+22);
  $('lab-graph-note').textContent = data.reg
    ? 'خط أفضل مطابقة: الميل = '+sci(data.reg.slope)+' ، الثابت = '+sci(data.reg.intercept)+' (الثابت التدريبي من الانحدار الخطي؛ حساب النتيجة الأساسي فوق يستخدم علاقة التجربة).'
    : 'القراءات متطابقة في المحور الأفقي؛ غيّر قيمة وقيس تاني عشان يطلع ميل.';
}
function csvCell(v){
  const t = String(v==null?'':v).replace(/"/g,'""');
  return /[",\n]/.test(t) ? '"'+t+'"' : t;
}
function exportReadingsCsv(){
  if(!cur){ toast('افتح تجربة الأول', true); return; }
  if(!labRows.length){ toast('لسه مفيش قراءات للتصدير — قيس الأول', true); return; }
  const lines = [];
  lines.push(['تجربة',cur.title].map(csvCell).join(','));
  lines.push(['الناتج المطلوب',cur.result].map(csvCell).join(','));
  lines.push('');
  lines.push(cur.freelab.fields.map(csvCell).join(','));
  labRows.forEach(r=>lines.push(r.map(csvCell).join(',')));
  const data = graphData();
  if(data && data.reg){
    lines.push('');
    lines.push(['محور X',cur.freelab.fields[data.axes[0]]].map(csvCell).join(','));
    lines.push(['محور Y',cur.freelab.fields[data.axes[1]]].map(csvCell).join(','));
    lines.push(['ميل خط أفضل مطابقة',data.reg.slope].map(csvCell).join(','));
    lines.push(['الثابت',data.reg.intercept].map(csvCell).join(','));
  }
  const result = $('lab-result').textContent.trim();
  if(result){ lines.push(''); lines.push(['نتيجة الحساب',result].map(csvCell).join(',')); }
  const blob = new Blob(['\ufeff'+lines.join('\r\n')], {type:'text/csv;charset=utf-8'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'physics-lab-' + cur.id + '-readings.csv';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href), 1000);
  toast('اتنزّل جدول القراءات CSV — يفتح في Excel');
}
$('lab-export').addEventListener('click', exportReadingsCsv);
$('btn-export-csv').addEventListener('click', exportReadingsCsv);

/* ---------- free lab ---------- */
function renderFreelab(){
  const f = cur.freelab;
  $('freelab-note').textContent = f.note || '';
  $('lab-params').innerHTML = f.params.map(p=>{
    const v = labParams[p.key];
    return `<div class="param" data-key="${p.key}">
      <label>${p.label} <output>${v} ${p.unit}</output></label>
      <input type="range" min="${p.min}" max="${p.max}" step="${p.step}" value="${v}" aria-label="${p.label}">
      <div class="p-btns">
        <button type="button" data-d="${-p.step*5}">−${p.step*5}</button>
        <button type="button" data-d="${-p.step}">−${p.step}</button>
        <button type="button" data-d="${p.step}">+${p.step}</button>
        <button type="button" data-d="${p.step*5}">+${p.step*5}</button>
      </div>
    </div>`;
  }).join('');
  document.querySelectorAll('.param').forEach(el=>{
    const key = el.dataset.key, p = f.params.find(x=>x.key===key);
    el.querySelector('input[type=range]').addEventListener('input', ev=>{
      labParams[key] = +ev.target.value; el.querySelector('output').textContent = labParams[key]+' '+p.unit;
      $('lab-reading').textContent = '';
    });
    el.querySelectorAll('.p-btns button').forEach(b=>b.addEventListener('click', ()=>{
      let v = labParams[key] + (+b.dataset.d);
      v = Math.max(p.min, Math.min(p.max, v));
      labParams[key] = v;
      el.querySelector('input[type=range]').value = v;
      el.querySelector('output').textContent = v+' '+p.unit;
      $('lab-reading').textContent = '';
    }));
  });
  $('answer-fields').innerHTML = f.fields.map((fl,i)=>
    `<label>${fl}<input type="number" step="any" data-i="${i}" placeholder="اكتب القيمة"></label>`).join('');
  $('lab-check-msg').textContent = ''; $('lab-result').innerHTML = '';
  renderReadingsTable(); drawLabGraph();
}
function renderReadingsTable(){
  const f = cur.freelab;
  let h = '<tr>'+f.fields.map(c=>`<th>${c}</th>`).join('')+'</tr>';
  labRows.forEach(r=>{ h += '<tr>'+r.map(v=>`<td>${typeof v==='number'? sci(v) : v}</td>`).join('')+'</tr>'; });
  if(!labRows.length) h += `<tr><td colspan="${f.fields.length}" class="muted">لسه مفيش قراءات — اظبط القيم ودوس «قيس وسجّل»</td></tr>`;
  $('readings-table').innerHTML = h;
}
$('lab-measure').addEventListener('click', ()=>{
  const res = MODELS[cur.id](labParams);
  labRows.push(res.reading);
  $('lab-reading').innerHTML = '<strong>القراءة:</strong> '+res.display;
  renderReadingsTable(); drawLabGraph(); beep(true);
});
$('lab-clear').addEventListener('click', ()=>{ labRows=[]; labStepN=0; renderReadingsTable(); drawLabGraph(); $('lab-result').innerHTML=''; $('lab-reading').textContent=''; });
$('lab-check').addEventListener('click', ()=>{
  if(!labRows.length){ $('lab-check-msg').textContent='قيس الأول عشان يبقى عندك قراءة تتحقق منها.'; $('lab-check-msg').className='check-msg bad'; return; }
  const last = labRows[labRows.length-1];
  const inputs = [...document.querySelectorAll('#answer-fields input')];
  let ok=0, total=0, msgs=[];
  inputs.forEach(inp=>{
    const i=+inp.dataset.i, v=parseFloat(inp.value);
    if(inp.value===''||isNaN(v)) return;
    total++;
    const tol = Math.max(Math.abs(last[i])*0.05, 1e-9);
    if(Math.abs(v-last[i])<=tol){ ok++; inp.style.borderColor='var(--ok)'; }
    else { inp.style.borderColor='var(--danger)'; msgs.push('الخانة '+(i+1)+' قيمتها '+sci(last[i])); }
  });
  const msg = $('lab-check-msg');
  if(!total){ msg.textContent='اكتب قيمة واحدة على الأقل في ورقة الإجابة.'; msg.className='check-msg bad'; return; }
  if(ok===total){ msg.textContent='ممتاز — كل إجاباتك صحيحة ('+ok+'/'+total+').'; msg.className='check-msg ok'; beep(true); }
  else { msg.textContent='صح '+ok+' من '+total+' — الصح: '+msgs.join('، '); msg.className='check-msg bad'; beep(false); }
});
$('lab-calc').addEventListener('click', ()=>{
  const f = cur.freelab, el = $('lab-result');
  if(labRows.length<2 && cur.id!=='specific' && cur.id!=='latent'){
    el.innerHTML = 'محتاج قراءتين على الأقل عشان الميل يطلع صح — غيّر قيمة وقيس تاني.';
    return;
  }
  let html = '';
  const std = f.standard;
  const showErr = (val)=>{
    if(std==null) return '';
    return `<br>نسبة الخطأ = ${fmt(errPct(val,std),2)}٪ (مقارنة بالقيمة القياسية ${f.standardLabel.replace('القيمة القياسية لـ ','')})`;
  };
  if(cur.id==='pendulum'){
    const xs = labRows.map(r=>r[0]), ys = labRows.map(r=>r[3]);
    const slope = slopeOrigin(xs, ys), g = 4*Math.PI*Math.PI/slope;
    html = `<strong>الميل (T² ضد L) = ${sci(slope)} s²/m</strong><br>${f.resultLabel} → <strong>g = ${fmt(g,2)} m/s²</strong>${showErr(g)}`;
  } else if(cur.id==='hooke'){
    const xs = labRows.map(r=>r[2]), ys = labRows.map(r=>r[1]);
    const k = slopeOrigin(xs, ys);
    html = `<strong>الميل (mg ضد Δx) = ${sci(k)} N/m</strong><br>${f.resultLabel} → <strong>k = ${fmt(k,2)} N/m</strong>`;
  } else if(cur.id==='viscosity'){
    const xs = labRows.map(r=>r[2]), ys = labRows.map(r=>r[4]);
    const slope = slopeOrigin(xs, ys), eta = (2/9)*G*(7800-1260)/slope;
    html = `<strong>الميل (v₀ ضد r²) = ${sci(slope)}</strong><br>${f.resultLabel} → <strong>η = ${sci(eta)} Pa·s</strong>`;
  } else if(cur.id==='airtrack'){
    const xs = labRows.map(r=>r[0]), ys = labRows.map(r=>r[3]);
    const slope = slopeOrigin(xs, ys), g = slope/2;
    html = `<strong>الميل (vf² ضد h) = ${sci(slope)}</strong><br>${f.resultLabel} → <strong>g = ${fmt(g,2)} m/s²</strong>${showErr(g)}`;
  } else if(cur.id==='joule'){
    const xs = labRows.map(r=>r[3]), ys = labRows.map(r=>r[2]);
    const J = slopeOrigin(xs, ys);
    html = `<strong>الميل (W ضد Q) = ${fmt(J,3)} J/cal</strong><br>${f.resultLabel} → <strong>J = ${fmt(J,3)} J/cal</strong>${showErr(J)}`;
  } else if(cur.id==='specific'){
    if(!labRows.length){ el.innerHTML='قيس الأول.'; return; }
    const r = labRows[labRows.length-1];
    const [mm,mw,mc,Tm,Tc,Tf] = r;
    const cm = (mw*1 + mc*0.2)*(Tf-Tc)/(mm*(Tm-Tf));
    html = `<strong>cm = ${fmt(cm,4)} cal/g·°C</strong>${showErr(cm)}`;
  } else if(cur.id==='boyle'){
    const xs = labRows.map(r=>r[2]), ys = labRows.map(r=>r[3]);
    const slope = slopeOrigin(xs, ys), n = slope/(8.31*300);
    const V1 = labRows[0][1], M = 1.29*V1/n;
    html = `<strong>الميل (P ضد 1/V) = ${sci(slope)}</strong><br>${f.resultLabel} → <strong>n = ${sci(n)} mol</strong><br>الوزن الجزيئي M = ρ·V/n = <strong>${fmt(M,4)} kg/mol</strong> (القياسي ≈ 0.029)`;
  } else if(cur.id==='expansion'){
    const xs = labRows.map(r=>r[0]), ys = labRows.map(r=>r[1]);
    const slope = slopeOrigin(xs, ys), a = slope/labParams.L0;
    html = `<strong>الميل (ΔL ضد ΔT) = ${sci(slope)} m/°C</strong><br>${f.resultLabel} → <strong>α = ${sci(a)} /°C</strong>`;
  } else if(cur.id==='latent'){
    if(!labRows.length){ el.innerHTML='قيس الأول.'; return; }
    const r = labRows[labRows.length-1];
    const [mw,mc,Ti,mice,Tf] = r;
    const Lf = ((mw*4.18 + mc*0.836)*(Ti-Tf) - mice*4.18*(Tf-0))/mice; /* J/g = kJ/kg */
    html = `<strong>Lf = ${fmt(Lf,1)} kJ/kg</strong> (= ${fmt(Lf/4.18,1)} cal/g)${showErr(Lf)}`;
  }
  const gd = graphData();
  if(gd && gd.reg) html += `<br><strong>خط أفضل مطابقة:</strong> الميل = ${sci(gd.reg.slope)} ، الثابت = ${sci(gd.reg.intercept)}`;
  el.innerHTML = html;
  store.practical = store.practical || {}; store.practical[cur.id] = true; save();
  drawLabGraph();
  beep(true);
});

/* ---------- theory quiz: 10 training questions, 15-minute timer ---------- */
function fmtClock(sec){
  sec = Math.max(0, sec);
  return String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0');
}
function startTheory(){
  if(!cur) openExp(firstTargetExp().id);
  $('quiz').classList.remove('hidden'); $('order-quiz').classList.add('hidden');
  quizIdx = 0; quizScore = 0; quizAnswers = Array(cur.quiz.length).fill(null);
  quizSeconds = 15*60; quizSubmitted = false;
  renderTheoryQuiz();
  clearInterval(quizTimer);
  $('quiz-timer').textContent = fmtClock(quizSeconds);
  quizTimer = setInterval(()=>{
    quizSeconds--;
    $('quiz-timer').textContent = fmtClock(quizSeconds);
    $('quiz-timer').classList.toggle('urgent', quizSeconds<=60);
    if(quizSeconds<=0){ clearInterval(quizTimer); quizTimer=null; submitTheory(true); }
  },1000);
  if($('quiz').scrollIntoView) $('quiz').scrollIntoView({behavior:'smooth'});
}
$('btn-quiz').addEventListener('click', startTheory);
function renderTheoryQuiz(){
  $('quiz-count').textContent = cur.quiz.length + ' أسئلة تدريبية · اختر إجابة لكل سؤال ثم سلّم';
  $('quiz-timer').textContent = fmtClock(quizSeconds);
  $('quiz-body').innerHTML = cur.quiz.map((q,qi)=>`<div class="q-card theory-q" data-q="${qi}">
      <h4>${qi+1}. ${q.q}</h4>
      ${q.opts.map((o,i)=>`<label class="q-choice"><input type="radio" name="theory-q-${qi}" value="${i}"> <span>${o}</span></label>`).join('')}
      <div class="q-why hidden"></div>
    </div>`).join('') +
    `<div class="quiz-submit-row"><button class="nav-btn primary" id="quiz-submit" type="button">تسليم الاختبار النظري</button>
     <button class="mini-btn hidden" id="quiz-retry" type="button">إعادة الاختبار</button></div>
     <p id="quiz-result" class="quiz-result" role="status"></p>`;
  document.querySelectorAll('.theory-q input[type=radio]').forEach(inp=>inp.addEventListener('change',()=>{
    const qi = +inp.closest('.theory-q').dataset.q;
    quizAnswers[qi] = +inp.value;
  }));
  $('quiz-submit').addEventListener('click',()=>submitTheory(false));
  $('quiz-retry').addEventListener('click', startTheory);
}
function submitTheory(auto){
  if(quizSubmitted || !cur) return;
  quizSubmitted = true;
  clearInterval(quizTimer); quizTimer = null;
  quizScore = 0;
  cur.quiz.forEach((q,qi)=>{
    const card = document.querySelector('.theory-q[data-q="'+qi+'"]');
    const chosen = quizAnswers[qi];
    const ok = chosen === q.a;
    if(ok) quizScore++;
    card.querySelectorAll('.q-choice').forEach((label,i)=>{
      const input = label.querySelector('input'); input.disabled = true;
      if(i===q.a) label.classList.add('correct');
      if(i===chosen && !ok) label.classList.add('wrong');
    });
    const why = card.querySelector('.q-why');
    why.innerHTML = '<strong>'+(ok?'إجابة صحيحة. ':'الإجابة الصحيحة مظللة بالأخضر. ')+'الشرح:</strong> '+q.why;
    why.classList.remove('hidden');
  });
  store.quiz[cur.id] = Math.max(store.quiz[cur.id]||0, quizScore); save();
  $('quiz-count').textContent = 'انتهى الاختبار النظري';
  $('quiz-result').textContent = (auto?'انتهى الوقت وتم التسليم تلقائياً. ':'') +
    'نتيجتك: '+quizScore+' / '+cur.quiz.length+' — ' +
    (quizScore>=7?'أخدت نجمة الاختبار النظري لهذه التجربة.':'جيب 7 من 10 أو أكتر عشان تاخد نجمة الاختبار.');
  $('quiz-submit').classList.add('hidden');
  $('quiz-retry').classList.remove('hidden');
  $('exp-stars').textContent = starsHtml(expStars(cur.id));
  renderHome();
  beep(quizScore>=7);
}

/* ---------- ordering quiz ---------- */
$('btn-order').addEventListener('click', ()=>{
  $('order-quiz').classList.remove('hidden'); $('quiz').classList.add('hidden');
  startOrder();
  if($('order-quiz').scrollIntoView) $('order-quiz').scrollIntoView({behavior:'smooth'});
});
function startOrder(){
  const shuffled = [...cur.orderSteps];
  for(let i=shuffled.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]]; }
  orderState = {next:0, score:0, shuffled};
  $('order-score').textContent = '0 / '+cur.orderSteps.length;
  $('order-explain').classList.add('hidden');
  renderOrderButtons();
}
function renderOrderButtons(){
  $('order-buttons').innerHTML = orderState.shuffled.map((s,i)=>
    `<button class="order-btn" data-s="${s}" type="button">${i+1}. ${s}</button>`).join('');
  document.querySelectorAll('.order-btn').forEach(b=>b.addEventListener('click', ()=>{
    const correct = b.dataset.s === cur.orderSteps[orderState.next];
    if(correct){
      orderState.next++; orderState.score++;
      b.classList.add('done'); b.disabled = true;
      $('order-score').textContent = orderState.score+' / '+cur.orderSteps.length;
      toast('خطوة صحيحة — كمّل'); beep(true);
      if(orderState.next === cur.orderSteps.length) finishOrder();
    } else {
      toast('مش دي الخطوة دلوقتي — راجع الترتيب الصح', true); beep(false);
    }
  }));
}
function finishOrder(){
  store.order[cur.id] = true; save();
  $('exp-stars').textContent = starsHtml(expStars(cur.id));
  const ex = $('order-explain');
  ex.classList.remove('hidden');
  showExplainTab('what');
  renderHome();
}
document.querySelectorAll('.explain-tab').forEach(t=>t.addEventListener('click', ()=>showExplainTab(t.dataset.tab)));
function showExplainTab(tab){
  document.querySelectorAll('.explain-tab').forEach(t=>t.classList.toggle('active', t.dataset.tab===tab));
  $('explain-body').textContent = cur.orderTips[tab];
}
$('order-replay').addEventListener('click', ()=>{ startOrder(); toast('اتلخبطت الخطوات من جديد — رتّبها تاني'); });
$('order-done').addEventListener('click', ()=>{ $('order-quiz').classList.add('hidden'); toast('أحسنت — خلّصت اختبار الترتيب'); });

/* ---------- progress modal ---------- */
$('btn-progress').addEventListener('click', ()=>{
  const doneCount = EXPS.filter(e=>store.done[e.id]).length;
  const totalStars = EXPS.reduce((a,e)=>a+expStars(e.id),0);
  $('progress-summary').textContent = 'أكملت '+doneCount+' من 9 تجارب · مجموع النجوم '+totalStars+' من 27 — النجمة الأولى لإنهاء الخطوات، والتانية لاختبار نظري 7/10 أو أكتر، والتالتة لاختبار الترتيب.';
  $('progress-list').innerHTML = EXPS.map(e=>`<div class="progress-row"><span>${e.num}. ${e.title}</span><span class="stars">${starsHtml(expStars(e.id))}</span></div>`).join('');
  $('modal-progress').classList.remove('hidden');
});
$('progress-reset').addEventListener('click', ()=>{
  store.done={}; store.stars={}; store.quiz={}; store.order={}; store.practical={}; save();
  renderHome(); $('exp-stars').textContent = cur ? starsHtml(expStars(cur.id)) : '';
  $('modal-progress').classList.add('hidden'); toast('تم تصفير التقدم');
});
document.querySelectorAll('.modal-close').forEach(b=>b.addEventListener('click', ()=>$(b.dataset.modal).classList.add('hidden')));
document.querySelectorAll('.modal').forEach(m=>m.addEventListener('click', ev=>{ if(ev.target===m) m.classList.add('hidden'); }));

/* ---------- tricks modal ---------- */
const TRICKS = [
  {t:'نظام الوحدات SI', b:'حوّل كل حاجة للـ SI قبل التعويض: cm → m (÷100)، mm → m (÷1000)، g → kg (÷1000)، cm² → m² (÷10⁴)، cm³ → m³ (÷10⁶)، °C → K (+273)، min → s (×60)، cal → J (×4.18).'},
  {t:'أشهر 5 أخطاء', b:'1) قياس طول البندول لطرف الخيط مش لمركز الكرة. 2) نسيان تحويل cm لـ m. 3) توقيت ذبذبة واحدة بدل 10. 4) زاوية إزاحة كبيرة في البندول. 5) الخلط بين الطول الجديد والاستطالة Δx في قانون هوك.'},
  {t:'الميكرومتر', b:'بيقيس القطر (2r) بالمليمتر — اقسم على 2 عشان تجيب r، وحوّل للمتر قبل التعويض في قانون ستوكس.'},
  {t:'الميل Slope', b:'الميل = التغير في Y ÷ التغير في X. اختار نقطتين بعاد عن بعض على الخط المستقيم، واتأكد إن الخط بيمر بنقطة الأصل زي ما القانون بيقول.'},
  {t:'السلامة', b:'البخار سخن جداً — متلمسش القضيب ولا حجرة التسخين. افصل الكهربا قبل توصيل الدايرة. الجليسرين بيزحلق — امسح أي نقط على الأرض.'},
  {t:'الحرارة النوعية', b:'cw = 1 للميه و cc = 0.2 للمسعر (cal/g·°C). انقل المعدن بسرعة للمسعر عشان ما يفقدش حرارة في الهوا.'},
  {t:'الرموز', b:'T: زمن دوري · L: طول · Δx: استطالة · η: لزوجة · v₀: سرعة حدية · α: معامل تمدد · Lf: حرارة كامنة · J: ثابت جول.'}
];
$('btn-tricks').addEventListener('click', ()=>{
  $('tricks-body').innerHTML = TRICKS.map(s=>`<div class="trick-sec"><h4>${s.t}</h4><p>${s.b}</p></div>`).join('');
  $('modal-tricks').classList.remove('hidden');
});

/* ---------- unit converter ---------- */
const UNITS = [
  {g:'طول', f:'cm', t:'m', fn:v=>v/100, label:'cm ← m (÷100)'},
  {g:'طول', f:'mm', t:'m', fn:v=>v/1000, label:'mm ← m (÷1000)'},
  {g:'طول', f:'μm', t:'m', fn:v=>v*1e-6, label:'μm ← m (×10⁻⁶)'},
  {g:'كتلة', f:'g', t:'kg', fn:v=>v/1000, label:'g ← kg (÷1000)'},
  {g:'مساحة', f:'cm²', t:'m²', fn:v=>v/1e4, label:'cm² ← m² (÷10⁴)'},
  {g:'حجم', f:'cm³', t:'m³', fn:v=>v/1e6, label:'cm³ ← m³ (÷10⁶)'},
  {g:'حرارة', f:'°C', t:'K', fn:v=>v+273, label:'°C ← K (+273)'},
  {g:'زمن', f:'min', t:'s', fn:v=>v*60, label:'min ← s (×60)'},
  {g:'طاقة', f:'cal', t:'J', fn:v=>v*4.18, label:'cal ← J (×4.18)'}
];
$('btn-units').addEventListener('click', ()=>{
  const opts = UNITS.map((u,i)=>`<option value="${i}">${u.label}</option>`).join('');
  $('unit-from').innerHTML = opts; $('unit-to').innerHTML = opts;
  $('unit-table').innerHTML = '<tr><th>الكمية</th><th>التحويل</th><th>إلى SI</th></tr>' +
    UNITS.map(u=>`<tr><td>${u.g}</td><td>${u.f}</td><td>${u.t} — ${u.label.split('(')[1].replace(')','')}</td></tr>`).join('');
  $('unit-result').textContent = '';
  $('modal-units').classList.remove('hidden');
});
$('unit-convert').addEventListener('click', ()=>{
  const v = parseFloat($('unit-value').value);
  if(isNaN(v)){ $('unit-result').textContent = 'اكتب قيمة رقمية.'; return; }
  const u = UNITS[+$('unit-from').value];
  $('unit-result').textContent = v+' '+u.f+' = '+sci(u.fn(v))+' '+u.t;
});

/* ---------- welcome modal ---------- */
let welcomeTimer = null;
function showWelcome(force){
  if(store.hideWelcome && !force) return;
  const cb=$('welcome-hide'); if(cb) cb.checked = !!store.hideWelcome;
  $('modal-welcome').classList.remove('hidden');
  clearInterval(welcomeTimer);
  let n = 10; $('welcome-count').textContent = n;
  welcomeTimer = setInterval(()=>{ n--; $('welcome-count').textContent = n; if(n<=0) closeWelcome(); }, 1000);
}
function closeWelcome(){
  clearInterval(welcomeTimer); welcomeTimer = null;
  const m = $('modal-welcome'); if(m) m.classList.add('hidden');
  const cb=$('welcome-hide'); if(cb) store.hideWelcome = cb.checked;
  store.seenWelcome = true; save();
}
$('welcome-start').addEventListener('click', closeWelcome);
$('welcome-close').addEventListener('click', closeWelcome);

/* ---------- init ---------- */
applyTheme();
renderHome();
/* deep link: افتح التجربة من #exp=<id> لو الـ id صحيح، وإلا افتح الفهرس بهدوء */
function openFromHash(){
  const m = (location.hash||'').match(/^#exp=([a-z0-9-]+)$/i);
  if(!m) return;
  if(EXPS.some(e=>e.id===m[1])) openExp(m[1]);
}
openFromHash();
window.addEventListener('hashchange', openFromHash);
showWelcome();
})();
