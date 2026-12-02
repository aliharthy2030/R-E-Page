import {DEMO, onUser, signIn, signOut, watchClasses, saveClass, deleteClass, watchLinks, writeLinks, setDone, newCode} from './store.js';

const ST = ['لم يبدأ','جارٍ','أنجز ✓','غير مطلوب'];
const TYPES = ['فيديو','ورقة عمل','تمرين تفاعلي','رابط','مشروع','قراءة','تحدٍّ'];
const TX = {s:{name:'التقوية',who:'طلاب التقوية',res:'مصادر التقوية'}, e:{name:'الإثراء',who:'الطلاب المبدعون',res:'أنشطة الإثراء'}};
const PK = 'taqwiya-ithraa-prefs';
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ar = n => Number(n).toLocaleString('ar-SA');
const uid = () => newCode().slice(0, 8);
const safeUrl = u => /^https:\/\//i.test(u || '') ? u : '';
const link = code => new URL('student.html?k=' + code, location.href).href;

let U = null, CL = [], LINKS = {}, linksFor = null, linksReady = null, unC = null, unL = null;
let P = {}; try { P = JSON.parse(localStorage.getItem(PK)) || {} } catch(e){}
P.tab = P.tab || 's';
const savePrefs = () => { try { localStorage.setItem(PK, JSON.stringify(P)) } catch(e){} };
const C = () => CL.find(c => c.id === P.cur);

function toast(t){ const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(e._t); e._t = setTimeout(() => e.classList.remove('on'), 2800) }
function fail(e){ console.error(e); toast(e && e.code === 'permission-denied' ? 'لا تملك صلاحية هذا الإجراء' : 'تعذّر الحفظ، تحقق من الاتصال وحاول مجددًا') }
function show(id){ ['gate','loading','welcome','main','extra'].forEach(x => $('#' + x).hidden = !id.includes(x)) }

// ---------- الدخول ----------
$('#demoNote').hidden = !DEMO;
onUser((u, why) => {
  U = u; unC && unC(); unL && unL(); CL = []; LINKS = {}; linksFor = null;
  $('#userBar').hidden = !u || DEMO; $('#clsBar').hidden = true; $('#tabs').hidden = true;
  if (!u) { show(['gate']); $('#gateMsg').textContent = why === 'net' ? 'تعذّر الاتصال بالخادم. تحقق من الإنترنت ثم حدّث الصفحة.' : ''; return }
  $('#who').textContent = 'مرحبًا ' + u.name;
  show(['loading']);
  let first = true;
  unC = watchClasses(u.uid, list => {
    CL = list.sort((a,b) => (a.created || 0) - (b.created || 0));
    if (first && DEMO && !CL.length) { first = false; createSample(); return }
    first = false;
    if (!C() && CL.length) P.cur = CL[0].id;
    follow(); render();
  }, fail);
});
$('#bIn').onclick = () => signIn().catch(e => { $('#gateMsg').textContent = e.code === 'auth/unauthorized-domain' ? 'هذا النطاق غير مضاف في إعدادات Firebase (Authorized domains).' : 'لم يكتمل الدخول، حاول مجددًا.' });
$('#bOut').onclick = () => signOut();

// متابعة روابط طلاب الفصل الحالي لحظيًا
function follow(){
  const c = C();
  if (!c) { unL && unL(); unL = null; linksFor = null; LINKS = {}; return }
  if (linksFor === c.id) return;
  unL && unL(); linksFor = c.id; LINKS = {}; linksReady = null;
  unL = watchLinks(U.uid, c.id, o => { LINKS = o; linksReady = c.id; render() }, fail);
}
const ready = () => linksReady === P.cur;
const done = (s, r) => ((LINKS[s.code] || {}).done || {})[r.id] || 0;
function stat(s, list){ let need = 0, ok = 0; list.forEach(r => { const v = done(s, r); if (v !== 3) { need++; if (v === 2) ok++ } }); return {need, ok, p: need ? Math.round(ok / need * 100) : 0} }

// ---------- الحفظ ومزامنة روابط الطلاب ----------
const linkData = (c, s) => ({owner:U.uid, cid:c.id, name:s.name, t:s.t || '', res:s.t ? c.res[s.t] : [], cls:c.name, teacher:U.name});
const same = (a, b) => JSON.stringify([a.name, a.t, a.res, a.cls, a.teacher]) === JSON.stringify([b.name, b.t, b.res, b.cls, b.teacher]);
async function commit(c, extraDels = []){
  render();
  try {
    await saveClass(c);
    if (!ready() && c.id === P.cur) return;
    const puts = {};
    c.students.forEach(s => { const w = linkData(c, s), h = LINKS[s.code]; if (!h || !same(h, w)) puts[s.code] = w });
    const keep = new Set(c.students.map(s => s.code));
    const dels = [...extraDels, ...Object.keys(LINKS).filter(k => !keep.has(k))];
    await writeLinks(puts, [...new Set(dels)]);
  } catch(e){ fail(e) }
}
async function addClass(c, doneBy = {}){
  c.owner = U.uid; c.created = Date.now();
  await saveClass(c);
  const puts = {};
  c.students.forEach(s => { puts[s.code] = {...linkData(c, s), done: doneBy[s.code] || {}} });
  await writeLinks(puts);
  P.cur = c.id; savePrefs();
}

function sample(){
  const st = ['أحمد سالم','خالد العتيبي','فيصل الغامدي','سعود القرني','ريان الزهراني','عبدالله الشهري','مازن الحربي','نواف المالكي','يزن الشمري','تركي السبيعي'].map(n => ({id:uid(), name:n, t:'', code:newCode()}));
  [1,3,7].forEach(i => st[i].t = 's'); [2,4,8].forEach(i => st[i].t = 'e');
  const r = (title, type, note) => ({id:uid(), title, type, url:'', note});
  const res = {s:[r('شرح الجمل الشرطية بالأمثلة','فيديو','شاهد الفيديو ثم حل التمرين الأول'), r('ورقة عمل: if و else','ورقة عمل','١٠ أسئلة متدرجة'), r('تدريب على الحلقات','تمرين تفاعلي','أكمل ٥ تمارين على الأقل')],
               e:[r('برمجة آلة حاسبة بايثون','مشروع','بواجهة نصية وأربع عمليات'), r('تحدي الأعداد الأولية','تحدٍّ','اكتب أقصر برنامج ممكن'), r('مقال: الذكاء الاصطناعي في التعليم','قراءة','لخّصه في خمس نقاط')]};
  const d = {}; const set = (a, [t,i], v) => { (d[st[a].code] ||= {})[res[t][i].id] = v };
  set(1,['s',0],2); set(1,['s',1],1); set(3,['s',0],2); set(3,['s',1],2); set(3,['s',2],1); set(7,['s',0],1); set(7,['s',2],3);
  set(2,['e',0],2); set(2,['e',1],1); set(4,['e',0],1); set(4,['e',2],2); set(8,['e',1],2);
  return {c:{id:uid(), name:'فصل تجريبي ٣/١', sample:true, students:st, res}, d};
}
async function createSample(){ const {c, d} = sample(); try { await addClass(c, d) } catch(e){ fail(e) } }

// ---------- العرض ----------
function render(){
  if (!U) return;
  if (!CL.length) { show(['welcome']); $('#clsBar').hidden = true; $('#tabs').hidden = true; return }
  const c = C(); if (!c) return;
  show(['main','extra']); $('#clsBar').hidden = false; $('#tabs').hidden = false;
  const t = P.tab, tx = TX[t];
  $('#main').className = 'band ' + t;
  $('#tS').setAttribute('aria-selected', t === 's'); $('#tE').setAttribute('aria-selected', t === 'e');
  $('#cls').innerHTML = CL.map(k => `<option value="${esc(k.id)}"${k.id === c.id ? ' selected' : ''}>${esc(k.name)}</option>`).join('');
  const sts = c.students.filter(s => s.t === t), list = c.res[t];
  let need = 0, ok = 0; sts.forEach(s => { const x = stat(s, list); need += x.need; ok += x.ok });
  $('#nums').innerHTML = [[ar(sts.length), tx.who], [ar(list.length), tx.res], [(need ? ar(Math.round(ok / need * 100)) : '٠') + '٪', 'نسبة الإنجاز']].map(([b,s]) => `<div><b>${b}</b><span>${s}</span></div>`).join('');
  $('#sample').textContent = c.sample ? 'فصل تجريبي بأسماء افتراضية. أنشئ فصلك من زر «فصل جديد».' : '';
  $('#h1').textContent = 'اختر ' + tx.who; $('#h2').textContent = 'أضف ' + tx.res;
  $('#pick').innerHTML = c.students.length ? c.students.map(s => `<button class="chip${s.t && s.t !== t ? ' other' : ''}" aria-pressed="${s.t === t}" data-pick="${esc(s.id)}" title="${s.t && s.t !== t ? 'في صفحة ' + TX[s.t].name : ''}">${esc(s.name)}</button>`).join('') : `<p class="empty" style="width:100%">أضف أسماء طلاب الفصل من زر «أسماء الطلاب» في الأعلى.</p>`;
  $('#res').innerHTML = list.length ? list.map(r => { const u = safeUrl(r.url); return `<div class="rc"><span class="ty">${esc(r.type)}</span><h3>${u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(r.title)}</a>` : esc(r.title)}</h3>${r.note ? `<p>${esc(r.note)}</p>` : ''}<div class="acts"><button data-edit="${esc(r.id)}">تعديل</button><button data-rm="${esc(r.id)}">حذف</button></div></div>` }).join('') : `<p class="empty">لا توجد مصادر بعد. اضغط «إضافة مصدر».</p>`;
  $('#bAll').hidden = !sts.length; $('#hint').hidden = !sts.length || !list.length;
  if (!sts.length || !list.length) { $('#trk').innerHTML = `<p class="empty">${!sts.length ? 'اختر الطلاب في الخطوة ١' : 'أضف مصدرًا في الخطوة ٢'} ليظهر جدول المتابعة.</p>`; return }
  $('#trk').innerHTML = `<div class="scroll"><table><thead><tr><th class="nm">الطالب</th>${list.map(r => `<th>${esc(r.title)}</th>`).join('')}<th>رابط الطالب</th></tr></thead><tbody>${sts.map(s => { const x = stat(s, list); return `<tr><td class="nm"><b>${esc(s.name)}</b><div class="prog"><i><span style="width:${x.p}%"></span></i>${ar(x.ok)} من ${ar(x.need)}</div></td>${list.map(r => { const v = done(s, r); return `<td><button class="st st${v}" data-st="${esc(s.id)}|${esc(r.id)}" aria-label="${esc(s.name)}، ${esc(r.title)}: ${ST[v]}">${ST[v]}</button></td>` }).join('')}<td><button data-msg="${esc(s.id)}" style="min-height:40px;font-size:14px;padding:6px 12px">نسخ رابطه</button></td></tr>` }).join('')}</tbody></table></div><div class="legend"><span>«نسخ رابطه» تنسخ رسالة فيها رابط الطالب ومهامه المتبقية لترسلها له أو لولي أمره.</span></div>`;
}

// ---------- النوافذ ----------
function modal(h){ $('#box').innerHTML = h; $('#modal').classList.add('on'); const f = $('#box').querySelector('input,textarea,button'); f && f.focus() }
function close(){ $('#modal').classList.remove('on') }
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal' || e.target.closest('[data-x]')) close() });
document.addEventListener('keydown', e => { if (e.key === 'Escape') close() });
function copy(t, msg){ navigator.clipboard.writeText(t).then(() => toast(msg), () => modal(`<h2>انسخ النص</h2><textarea readonly style="margin-top:12px">${esc(t)}</textarea><div class="acts"><button data-x>إغلاق</button></div>`)) }
function resForm(r){ r = r || {title:'', type:TYPES[0], url:'', note:''}; modal(`<h2>${r.id ? 'تعديل' : 'إضافة'} مصدر ${TX[P.tab].name}</h2><label for="fT">العنوان</label><input id="fT" value="${esc(r.title)}" placeholder="مثال: شرح الحلقات بالفيديو"><label for="fY">النوع</label><select id="fY">${TYPES.map(x => `<option${x === r.type ? ' selected' : ''}>${x}</option>`).join('')}</select><label for="fU">الرابط (اختياري)</label><input id="fU" value="${esc(r.url)}" placeholder="https://" dir="ltr"><label for="fN">التعليمات للطالب (اختياري)</label><input id="fN" value="${esc(r.note)}" placeholder="مثال: حل الأسئلة من ١ إلى ٥"><div class="acts"><button class="pri" id="fGo" data-id="${esc(r.id || '')}">حفظ</button><button data-x>إلغاء</button></div>`) }
const importForm = () => modal(`<h2>استيراد بيانات</h2><p class="mute">الصق النص الذي نسخته من زر «نسخ البيانات» في النسخة السابقة أو «نسخ بيانات الفصل» هنا. ستُضاف الفصول كفصول جديدة بروابط جديدة للطلاب.</p><textarea id="iT" style="margin-top:12px"></textarea><div class="acts"><button class="pri" id="iGo">استيراد</button><button data-x>إلغاء</button></div>`);
const newForm = () => modal(`<h2>فصل جديد</h2><label for="nN">اسم الفصل</label><input id="nN" placeholder="مثال: ٢/٣ إدارة أعمال"><div class="acts"><button class="pri" id="nGo">إنشاء</button><button data-x>إلغاء</button></div>`);
function msgFor(c, s){
  const list = c.res[s.t].filter(r => { const v = done(s, r); return v === 0 || v === 1 });
  return `مرحبًا ${s.name}،\nهذه صفحتك الخاصة، افتحها وسجّل إنجازك:\n${link(s.code)}\n` + (list.length ? `\nمهامك المتبقية:\n` + list.map((r,i) => `${ar(i + 1)}. ${r.title} (${r.type})`).join('\n') : '\nأنجزت جميع مهامك، أحسنت!') + `\n\nبالتوفيق.`;
}

// ---------- الأزرار ----------
document.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  const c = C(), d = b.dataset, t = P.tab;
  if (d.act === 'new' || b.id === 'bNew') { newForm(); return }
  if (d.act === 'sample') { createSample(); return }
  if (d.act === 'import') { importForm(); return }
  if (b.id === 'nGo') { const v = $('#nN').value.trim(); if (!v) return; close(); try { await addClass({id:uid(), name:v, students:[], res:{s:[], e:[]}}); follow(); render(); $('#bEdit').click() } catch(err){ fail(err) } return }
  if (b.id === 'iGo') {
    let v; try { v = JSON.parse($('#iT').value); if (!v.classes || !Object.keys(v.classes).length) throw 0 } catch(err){ toast('النص غير صالح، تأكد من نسخه كاملًا'); return }
    close(); toast('جارٍ الاستيراد…');
    try {
      for (const k of Object.values(v.classes)) {
        const map = {}, dn = {};
        const st = (k.students || []).map(s => { const n = {id:uid(), name:String(s.name || ''), t:s.t === 's' || s.t === 'e' ? s.t : '', code:newCode()}; map[s.id] = n; return n });
        const rmap = {}; const res = {s:[], e:[]};
        ['s','e'].forEach(x => (k.res && k.res[x] || []).forEach(r => { const n = {id:uid(), title:String(r.title || ''), type:r.type || TYPES[0], url:safeUrl(r.url), note:String(r.note || '')}; rmap[r.id] = n.id; res[x].push(n) }));
        Object.entries(k.done || {}).forEach(([key, val]) => { const [si, ri] = key.split('|'); if (map[si] && rmap[ri]) (dn[map[si].code] ||= {})[rmap[ri]] = val });
        await addClass({id:uid(), name:String(k.name || 'فصل'), students:st, res}, dn);
      }
      follow(); render(); toast('تم الاستيراد');
    } catch(err){ fail(err) }
    return;
  }
  if (!c) return;
  if (d.tab) { P.tab = d.tab; savePrefs(); render(); return }
  if (d.pick) { const s = c.students.find(x => x.id === d.pick); s.t = s.t === t ? '' : t; commit(c); return }
  if (d.st) {
    const [si, ri] = d.st.split('|'); const s = c.students.find(x => x.id === si), r = c.res[t].find(x => x.id === ri);
    const v = (done(s, r) + 1) % 4;
    const l = LINKS[s.code]; if (l) { l.done = {...(l.done || {}), [ri]: v}; render(); const n = document.querySelector(`[data-st="${CSS.escape(d.st)}"]`); n && n.focus() }
    setDone(s.code, ri, v).catch(fail); return;
  }
  if (b.id === 'bRes') { resForm(); return }
  if (d.edit) { resForm(c.res[t].find(r => r.id === d.edit)); return }
  if (d.rm) { const r = c.res[t].find(x => x.id === d.rm); modal(`<h2>حذف «${esc(r.title)}»؟</h2><p>سيُحذف المصدر من روابط جميع الطلاب.</p><div class="acts"><button id="rmGo" class="danger" data-id="${esc(r.id)}">حذف</button><button data-x>إلغاء</button></div>`); return }
  if (b.id === 'rmGo') { c.res[t] = c.res[t].filter(r => r.id !== d.id); close(); commit(c); return }
  if (b.id === 'fGo') {
    const title = $('#fT').value.trim(); if (!title) { $('#fT').focus(); return }
    const v = {title, type:$('#fY').value, url:$('#fU').value.trim(), note:$('#fN').value.trim()};
    if (v.url && !safeUrl(v.url)) { toast('الرابط يجب أن يبدأ بـ https://'); $('#fU').focus(); return }
    if (d.id) Object.assign(c.res[t].find(r => r.id === d.id), v); else c.res[t].push({id:uid(), ...v});
    close(); commit(c); toast('حُفظ المصدر'); return;
  }
  if (d.msg) { const s = c.students.find(x => x.id === d.msg); copy(msgFor(c, s), 'نُسخت رسالة ' + s.name); return }
  if (b.id === 'bAll') { const sts = c.students.filter(s => s.t === t); copy(sts.map(s => `${s.name}: ${link(s.code)}`).join('\n'), 'نُسخت روابط ' + ar(sts.length) + ' طلاب، أرسل كل رابط لصاحبه'); return }
  if (b.id === 'bEdit') { modal(`<h2>أسماء طلاب ${esc(c.name)}</h2><p class="mute">اكتب كل اسم في سطر، أو الصق عمود الأسماء من Excel أو نظام نور.</p><label for="eS">الأسماء</label><textarea id="eS" style="min-height:240px">${esc(c.students.map(s => s.name).join('\n'))}</textarea><div class="acts"><button class="pri" id="eGo">حفظ</button><button data-x>إلغاء</button></div>`); return }
  if (b.id === 'eGo') { const names = [...new Set($('#eS').value.split('\n').map(x => x.trim()).filter(Boolean))]; c.students = names.map(n => c.students.find(o => o.name === n) || {id:uid(), name:n, t:'', code:newCode()}); delete c.sample; close(); commit(c); toast('حُفظت الأسماء'); return }
  if (b.id === 'bDel') { modal(`<h2>حذف «${esc(c.name)}»؟</h2><p>ستُحذف الأسماء والمصادر والمتابعة لهذا الفصل نهائيًا، وتتوقف روابط طلابه. انسخ البيانات أولًا إن احتجتها.</p><div class="acts"><button id="dGo" class="danger">حذف نهائي</button><button data-x>إلغاء</button></div>`); return }
  if (b.id === 'dGo') { close(); const codes = [...new Set([...c.students.map(s => s.code), ...Object.keys(LINKS)])]; P.cur = (CL.find(k => k.id !== c.id) || {}).id; savePrefs(); deleteClass(c.id, codes).then(() => toast('حُذف الفصل'), fail); return }
  if (b.id === 'bCopy') {
    const dn = {}; c.students.forEach(s => Object.entries((LINKS[s.code] || {}).done || {}).forEach(([ri, v]) => dn[s.id + '|' + ri] = v));
    copy(JSON.stringify({classes:{[c.id]:{name:c.name, students:c.students.map(({id,name,t}) => ({id,name,t})), res:c.res, done:dn}}}), 'نُسخت بيانات الفصل. احفظها في ملاحظة أو ملف نصي'); return;
  }
});
$('#cls').addEventListener('change', e => { P.cur = e.target.value; savePrefs(); follow(); render() });
