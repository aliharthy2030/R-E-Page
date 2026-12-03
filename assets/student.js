import {watchLink, setDone, cleanCode} from './store.js';
import {chkOf, ytId, fmtTime, cnt} from './tasks.js';

const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ar = n => Number(n).toLocaleString('ar-SA');
const safeUrl = u => /^https:\/\//i.test(u || '') ? u : '';
const LBL = ['لم أبدأ','بدأت','أنجزت ✓','','بانتظار اعتماد معلمك'];
function toast(t){ const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(e._t); e._t = setTimeout(() => e.classList.remove('on'), 3200) }
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1); [a[i], a[j]] = [a[j], a[i]] } return a };

const code = cleanCode(new URLSearchParams(location.search).get('k'));
let L = null;

// ---- حالة المشاهدة على هذا الجهاز: m أبعد نقطة شوهدت، s الوقفات المجابة، w اكتملت المشاهدة ----
const WK = rid => 'rv-' + code + '-' + rid;
const W = rid => { try { return {m:0, s:[], w:false, ...JSON.parse(localStorage.getItem(WK(rid)))} } catch(e){ return {m:0, s:[], w:false} } };
const saveW = (rid, w) => { try { localStorage.setItem(WK(rid), JSON.stringify(w)) } catch(e){} };
const CD = rid => 'cd-' + code + '-' + rid;
const waitLeft = rid => { const u = +(localStorage.getItem(CD(rid)) || 0); return Math.max(0, Math.ceil((u - Date.now()) / 1000)) };

function ask(msg){ $('#enter').hidden = false; $('#loading').hidden = true; $('#view').hidden = true; $('#big').hidden = true; $('#err').textContent = msg || ''; $('#code').focus() }
$('#enter').addEventListener('submit', e => {
  e.preventDefault();
  const v = cleanCode($('#code').value);
  if (v.length < 10) { $('#err').textContent = 'الرمز ناقص، تأكد منه.'; return }
  location.search = '?k=' + v;
});

if (!code) ask();
else {
  $('#loading').hidden = false;
  let got = false;
  const slow = setTimeout(() => { if (!got) $('#loading').textContent = 'التحميل يأخذ وقتًا أطول من المعتاد… تحقق من الإنترنت، أو حدّث الصفحة بعد قليل.' }, 12000);
  watchLink(code, l => { got = true; clearTimeout(slow); L = l; render() }, e => { got = true; clearTimeout(slow); ask(e && e.code === 'permission-denied' ? 'لا يمكن فتح هذا الرابط حاليًا. أخبر معلمك. (permission-denied)' : 'تعذّر الاتصال. تحقق من الإنترنت ثم حدّث الصفحة.' + (e && e.code ? ' (' + e.code + ')' : '')) });
}

function acts(r, v){
  const m = chkOf(r), yt = !!ytId(r.url), w = !yt || W(r.id).w, id = esc(r.id);
  if (v === 2) return m === 'free' ? `<button data-r="${id}" data-v="1">تراجع</button>` : '';
  if (v === 4) return `<span class="wait">أُرسلت لمعلمك</span><button data-r="${id}" data-v="1">إلغاء الطلب</button>`;
  let h = '';
  if (yt) h += `<button class="${w ? '' : 'pri'}" data-watch="${id}">${w ? 'أعد المشاهدة' : W(r.id).m > 5 ? 'أكمل المشاهدة' : 'شاهد المقطع'}</button>`;
  else if (v === 0) h += `<button data-r="${id}" data-v="1">بدأت</button>`;
  const lock = w ? '' : ' disabled title="أكمل مشاهدة المقطع أولًا"';
  if (m === 'free') h += `<button class="${w ? 'pri' : ''}" data-r="${id}" data-v="2"${lock}>أنجزت</button>`;
  if (m === 'approve') h += `<button class="${w ? 'pri' : ''}" data-r="${id}" data-v="4"${lock}>أنجزت، أرسلها لمعلمك</button>`;
  if (m === 'quiz') h += `<button class="${w ? 'pri' : ''}" data-quiz="${id}"${lock}>ابدأ الاختبار</button>`;
  return h;
}
function badge(r){
  const m = chkOf(r), b = [];
  if (ytId(r.url)) b.push((r.cps || []).length ? `مقطع فيه ${cnt(r.cps.length, 'stop')} للأسئلة` : 'شاهد المقطع كاملًا');
  if (m === 'quiz') b.push(`ثم اختبار: ${cnt(r.n, 'q')}، وتحتاج ${cnt(r.pass, 'ans')} للنجاح`);
  if (m === 'approve') b.push('يراجعها معلمك ويعتمدها');
  return b.length ? `<span class="badge">${b.join(' · ')}</span>` : '';
}

function render(){
  if (!L) { ask('لم نجد هذا الرمز. تأكد من الرابط أو اسأل معلمك.'); return }
  $('#enter').hidden = true; $('#loading').hidden = true; $('#view').hidden = false;
  const first = String(L.name || '').split(' ')[0];
  document.title = 'مهام ' + first;
  $('#hi').textContent = 'مرحبًا ' + first;
  $('#sub').textContent = [L.teacher && 'من معلمك ' + L.teacher, L.cls].filter(Boolean).join(' · ');
  const dn = L.done || {};
  const list = (L.res || []).filter(r => (dn[r.id] || 0) !== 3);
  if (!list.length) { $('#big').hidden = true; $('#view').innerHTML = `<p class="empty">لا توجد مهام لك الآن. ارجع لهذا الرابط حين يخبرك معلمك.</p>`; return }
  const ok = list.filter(r => dn[r.id] === 2).length, p = Math.round(ok / list.length * 100);
  $('#big').hidden = false; $('#bar').style.width = p + '%'; $('#pct').textContent = `أنجزت ${ar(ok)} من ${ar(list.length)}`;
  $('#view').innerHTML = (ok === list.length ? `<p class="cheer">أحسنت! أنجزت جميع مهامك 🎉</p>` : `<p class="mute">افتح كل مهمة وأكملها، ثم سجّل إنجازك. بعض المهام فيها مقطع تشاهده هنا أو اختبار قصير.</p>`) +
    `<div class="tlist">${list.map((r, i) => { const v = dn[r.id] || 0, u = safeUrl(r.url), yt = !!ytId(r.url); return `<article class="task v${v}">
      <div><span class="ty">${ar(i + 1)} · ${esc(r.type)} · ${LBL[v]}</span><h3>${yt ? esc(r.title) : u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(r.title)} ↗</a>` : esc(r.title)}</h3>${r.note ? `<p>${esc(r.note)}</p>` : ''}${v !== 2 ? badge(r) : ''}</div>
      <div class="acts">${acts(r, v)}</div>
    </article>` }).join('')}</div>`;
}

// ---------- اللوحة (مقطع أو اختبار) ----------
let closeHook = null;
function panel(h){ $('#pbox').innerHTML = h; $('#panel').classList.add('on'); }
function closePanel(){ $('#panel').classList.remove('on'); closeHook && closeHook(); closeHook = null; $('#pbox').innerHTML = ''; render() }
$('#panel').addEventListener('click', e => { if (e.target.closest('[data-px]')) closePanel() });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#panel').classList.contains('on')) closePanel() });

// ---------- مشاهدة المقطع ----------
let ytReady = null;
const loadYT = () => ytReady ||= new Promise((ok, no) => {
  if (window.YT && window.YT.Player) return ok();
  const prev = window.onYouTubeIframeAPIReady; window.onYouTubeIframeAPIReady = () => { prev && prev(); ok() };
  const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = () => { ytReady = null; no() }; document.head.append(s);
  setTimeout(() => { if (!(window.YT && window.YT.Player)) { ytReady = null; no() } }, 15000);
});

function openVideo(r){
  const vid = ytId(r.url), cps = r.cps || [], w = W(r.id);
  panel(`<h2>${esc(r.title)}</h2>${r.note ? `<p class="mute">${esc(r.note)}</p>` : ''}
    <div class="player"><div id="yt"></div></div>
    <div class="vbar"><i id="vb"><span id="vs"></span></i><b id="vt"></b></div>
    <div id="stop"></div><p class="small mute" id="vmsg">${cps.length ? `يتوقف المقطع ${cnt(cps.length, 'times')} لسؤال قصير. ` : ''}لا يمكن التقديم إلى جزء لم تشاهده، ويمكنك الرجوع للخلف متى شئت.</p>
    <div class="acts"><button data-px>إغلاق</button></div>`);
  let P = null, tick = null, dur = 0, cur = -1, lastSave = 0;
  const save = () => saveW(r.id, w);
  const bar = () => {
    if (!dur) return; $('#vs') && ($('#vs').style.width = Math.min(100, w.m / dur * 100) + '%');
    const vb = $('#vb'); if (vb && !vb.dataset.m) { vb.dataset.m = 1; cps.forEach(c => { const b = document.createElement('b'); b.style.insetInlineStart = (c.t / dur * 100) + '%'; vb.append(b) }) }
    $('#vt') && ($('#vt').textContent = w.w ? 'اكتملت المشاهدة ✓' : `شاهدت ${ar(Math.round(Math.min(100, w.m / dur * 100)))}٪`);
  };
  const finish = () => {
    if (w.w) return; w.w = true; save(); bar();
    const m = chkOf(r);
    $('#stop').innerHTML = `<div class="qcard"><p class="fb ok">أحسنت، أكملت مشاهدة المقطع ✓</p><div class="acts">${m === 'quiz' ? `<button class="pri" data-go="quiz">ابدأ الاختبار الآن</button>` : m === 'approve' ? `<button class="pri" data-go="4">أنجزت، أرسلها لمعلمك</button>` : `<button class="pri" data-go="2">سجّل إنجازي</button>`}</div></div>`;
  };
  const showStop = k => {
    cur = k; const c = cps[k];
    const order = shuffle(c.o.map((_, i) => i));
    $('#stop').innerHTML = `<div class="qcard"><span class="ty small mute">وقفة ${ar(k + 1)} من ${ar(cps.length)} · عند ${fmtTime(c.t)}</span><h3>${esc(c.q)}</h3><div class="opts">${order.map(i => `<label class="opt"><input type="radio" name="sq" value="${i}"><span>${esc(c.o[i])}</span></label>`).join('')}</div><p class="fb" id="sfb"></p><div class="acts"><button class="pri" id="sChk">تحقّق</button><button id="sBack">أعد مشاهدة الجزء</button></div></div>`;
    $('#sChk').onclick = () => {
      const x = $('#stop input:checked'); if (!x) { $('#sfb').className = 'fb no'; $('#sfb').textContent = 'اختر إجابة أولًا.'; return }
      const fb = $('#sfb');
      if (+x.value === c.a) {
        x.closest('.opt').classList.add('good'); fb.className = 'fb ok'; fb.textContent = 'إجابة صحيحة ✓';
        w.s = [...new Set([...w.s, k])]; save(); cur = -1;
        $('#stop .acts').innerHTML = `<button class="pri" id="sGo">أكمل المشاهدة</button>`;
        $('#sGo').onclick = () => { $('#stop').innerHTML = ''; P && P.playVideo() };
        if (dur && w.m >= dur - 2 && cps.every((_, j) => w.s.includes(j))) finish();
      } else {
        // محاولة واحدة: الخطأ يقفل السؤال ويعيد الطالب لمشاهدة الجزء، ثم يعود السؤال بخيارات مرتبة من جديد
        w.m = Math.min(w.m, k ? cps[k - 1].t : 0); save();
        x.closest('.opt').classList.add('no'); document.querySelectorAll('#stop input').forEach(i => i.disabled = true);
        fb.className = 'fb no'; fb.textContent = 'إجابة غير صحيحة. شاهد هذا الجزء مرة أخرى، وسيظهر لك السؤال من جديد عند نهايته.';
        $('#sChk').remove(); $('#sBack').classList.add('pri'); $('#sBack').textContent = 'أعد مشاهدة الجزء';
      }
    };
    $('#sBack').onclick = () => { const from = k ? cps[k - 1].t : 0; $('#stop').innerHTML = ''; cur = -1; P.seekTo(from, true); P.playVideo() };
  };

  loadYT().then(() => {
    if (!$('#yt')) return;
    P = new YT.Player('yt', {
      host:'https://www.youtube-nocookie.com', videoId:vid,
      playerVars:{rel:0, playsinline:1, modestbranding:1, start:Math.floor(w.w ? 0 : Math.max(0, w.m - 2)), origin:location.origin},
      events:{
        onReady: () => { dur = P.getDuration() || 0; bar() },
        onStateChange: e => {
          if (e.data === YT.PlayerState.PLAYING) {
            if (cur >= 0) { P.pauseVideo(); return }
            if (!((L.done || {})[r.id])) { L.done = {...(L.done || {}), [r.id]: 1}; setDone(code, r.id, 1).catch(() => {}) }
          }
          if (e.data === YT.PlayerState.ENDED) { dur = P.getDuration() || dur; w.m = Math.max(w.m, dur); save(); bar(); if (cps.every((_, j) => w.s.includes(j))) finish() }
        },
        onError: e => {
          const out = safeUrl(r.url);
          $('#stop').innerHTML = `<div class="qcard"><p class="fb no">تعذّر تشغيل المقطع هنا${[101,150,153].includes(e.data) ? ' لأن صاحبه لا يسمح بعرضه خارج يوتيوب' : ''}. (${e.data})</p><p>افتحه في يوتيوب وشاهده كاملًا، ثم عُد إلى هذه الصفحة.</p><div class="acts"><a class="btn pri" id="yOut" href="${esc(out)}" target="_blank" rel="noopener">افتح في يوتيوب ↗</a></div></div>`;
          $('#yOut').onclick = () => { w.w = true; save() };
        }
      }
    });
    tick = setInterval(() => {
      if (!P || !P.getCurrentTime) return;
      const t = P.getCurrentTime() || 0; if (!dur) { dur = P.getDuration() || 0 }
      if (!w.w && t > w.m + 3) { P.seekTo(w.m, true); toast('لا يمكن التقديم إلى جزء لم تشاهده بعد'); return }
      w.m = Math.max(w.m, t);
      if (cur < 0) { const k = cps.findIndex((c, j) => !w.s.includes(j) && c.t <= t + 0.2); if (k >= 0) { P.pauseVideo(); if (t > cps[k].t + 1) P.seekTo(cps[k].t, true); showStop(k) } }
      if (!w.w && cur < 0 && dur && w.m >= dur - 1.5 && cps.every((_, j) => w.s.includes(j))) finish();
      if (Date.now() - lastSave > 3000) { save(); lastSave = Date.now() }
      bar();
    }, 400);
  }).catch(() => {
    $('#stop').innerHTML = `<div class="qcard"><p class="fb no">تعذّر تحميل مشغّل يوتيوب. تحقق من الإنترنت ثم أعد فتح المقطع.</p></div>`;
  });
  closeHook = () => { clearInterval(tick); save(); try { P && P.destroy() } catch(e){} };

  $('#pbox').onclick = e => {
    const g = e.target.closest('[data-go]'); if (!g) return;
    if (g.dataset.go === 'quiz') { closePanel(); openQuiz(r); return }
    const v = +g.dataset.go; closePanel(); mark(r.id, v);
  };
}

// ---------- الاختبار ----------
function openQuiz(r){
  const left = waitLeft(r.id); if (left) { toast(`يمكنك المحاولة مجددًا بعد ${ar(left)} ثانية. راجع المصدر في هذه الأثناء.`); return }
  const qs = r.qs || [], n = Math.min(r.n || qs.length, qs.length);
  if (!n) { toast('لم يضع معلمك أسئلة لهذا الاختبار بعد'); return }
  const pick = shuffle(qs.map((_, i) => i)).slice(0, n);
  panel(`<h2>اختبار: ${esc(r.title)}</h2><p class="mute">${cnt(n, 'q')}، وتنجح إذا حصلت على ${cnt(r.pass, 'ans')}. الأسئلة تتغير في كل محاولة.</p>
    <form id="qf">${pick.map((qi, j) => { const q = qs[qi]; return `<fieldset class="qcard"><legend class="small mute">السؤال ${ar(j + 1)}</legend><h3>${esc(q.q)}</h3><div class="opts">${shuffle(q.o.map((_, i) => i)).map(i => `<label class="opt"><input type="radio" name="q${j}" value="${i}" required><span>${esc(q.o[i])}</span></label>`).join('')}</div></fieldset>` }).join('')}
    <p class="fb" id="qfb"></p><div class="acts"><button class="pri" type="submit" id="qGo">سلّم الإجابات</button><button type="button" data-px>إغلاق</button></div></form>`);
  $('#qf').onsubmit = async e => {
    e.preventDefault();
    const a = pick.map((_, j) => { const x = $(`#qf input[name="q${j}"]:checked`); return x ? +x.value : -1 });
    if (a.includes(-1)) { $('#qfb').className = 'fb no'; $('#qfb').textContent = `بقي ${cnt(a.filter(x => x < 0).length, 'q')} بلا إجابة.`; return }
    $('#qGo').disabled = true; $('#qfb').className = 'fb'; $('#qfb').textContent = 'جارٍ التصحيح…';
    try {
      await setDone(code, r.id, 2, {i:pick, a});
      $('#pbox').innerHTML = `<div class="cheer">اجتزت الاختبار، أحسنت! 🎉</div><div class="acts"><button class="pri" data-px>العودة لمهامي</button></div>`;
    } catch(err){
      if (err && err.code === 'permission-denied') {
        try { localStorage.setItem(CD(r.id), Date.now() + 30000) } catch(e){}
        $('#pbox').innerHTML = `<h2>لم تصل إلى درجة النجاح هذه المرة</h2><p>تحتاج ${cnt(r.pass, 'ans')} للنجاح، والاختبار ${cnt(n, 'q')}. راجع المصدر${ytId(r.url) ? ' أو أعد مشاهدة المقطع' : ''}، ثم حاول مجددًا بعد ٣٠ ثانية، وستظهر لك أسئلة مختلفة.</p><div class="acts"><button class="pri" data-px>حسنًا</button></div>`;
      } else { $('#qGo').disabled = false; $('#qfb').className = 'fb no'; $('#qfb').textContent = 'تعذّر الإرسال، تحقق من الاتصال ثم اضغط «سلّم» مجددًا.' + (err && err.code ? ' (' + err.code + ')' : '') }
    }
  };
}

// ---------- الأزرار ----------
function mark(rid, v){
  const old = (L.done || {})[rid] || 0;
  L.done = {...(L.done || {}), [rid]: v}; render();
  setDone(code, rid, v).then(() => { if (v === 2) toast('رائع! سُجّل إنجازك'); if (v === 4) toast('أُرسلت لمعلمك ليعتمدها') },
    e => { L.done = {...L.done, [rid]: old}; render(); toast(e && e.code === 'permission-denied' ? 'لا يمكن تسجيل هذه المهمة بهذه الطريقة. حدّث الصفحة.' : 'لم يُحفظ، تحقق من الاتصال وحاول مجددًا') });
}
document.addEventListener('click', e => {
  if (!L || e.target.closest('#panel')) return;
  const b = e.target.closest('button'); if (!b || b.disabled) return;
  const find = id => (L.res || []).find(r => r.id === id);
  if (b.dataset.watch) { const r = find(b.dataset.watch); r && openVideo(r); return }
  if (b.dataset.quiz) { const r = find(b.dataset.quiz); r && openQuiz(r); return }
  if (b.dataset.r) mark(b.dataset.r, +b.dataset.v);
});
