import {watchLink, setDone, cleanCode} from './store.js';

const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ar = n => Number(n).toLocaleString('ar-SA');
const safeUrl = u => /^https:\/\//i.test(u || '') ? u : '';
const LBL = ['لم أبدأ','بدأت','أنجزت ✓'];
function toast(t){ const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(e._t); e._t = setTimeout(() => e.classList.remove('on'), 2600) }

const code = cleanCode(new URLSearchParams(location.search).get('k'));
let L = null;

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
  $('#view').innerHTML = (ok === list.length ? `<p class="cheer">أحسنت! أنجزت جميع مهامك 🎉</p>` : `<p class="mute">افتح كل مهمة، وحين تبدأ اضغط «بدأت»، وحين تنتهي اضغط «أنجزت».</p>`) +
    `<div class="tlist">${list.map((r, i) => { const v = dn[r.id] || 0, u = safeUrl(r.url); return `<article class="task v${v}">
      <div><span class="ty">${ar(i + 1)} · ${esc(r.type)} · ${LBL[v]}</span><h3>${u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(r.title)} ↗</a>` : esc(r.title)}</h3>${r.note ? `<p>${esc(r.note)}</p>` : ''}</div>
      <div class="acts">${v === 0 ? `<button data-r="${esc(r.id)}" data-v="1">بدأت</button>` : ''}${v !== 2 ? `<button class="pri" data-r="${esc(r.id)}" data-v="2">أنجزت</button>` : `<button data-r="${esc(r.id)}" data-v="1">تراجع</button>`}</div>
    </article>` }).join('')}</div>`;
}

document.addEventListener('click', e => {
  const b = e.target.closest('button[data-r]'); if (!b || !L) return;
  const v = +b.dataset.v, r = b.dataset.r;
  L.done = {...(L.done || {}), [r]: v}; render();
  setDone(code, r, v).then(() => { if (v === 2) toast('رائع! سُجّل إنجازك') }, () => toast('لم يُحفظ، تحقق من الاتصال وحاول مجددًا'));
});
