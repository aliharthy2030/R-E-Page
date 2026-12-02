// طبقة البيانات: Firebase عند وجود الإعدادات، وإلا وضع تجريبي على الجهاز
import {firebaseConfig} from './config.js';

export const DEMO = !firebaseConfig.apiKey;
const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
let fb = null;
async function boot(){
  if (fb) return fb;
  const [{initializeApp}, A, F] = await Promise.all([
    import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js'), import(SDK + 'firebase-firestore.js')
  ]);
  const app = initializeApp(firebaseConfig);
  fb = {A, F, auth: A.getAuth(app), db: F.getFirestore(app)};
  return fb;
}

// ---- الوضع التجريبي (localStorage) ----
const LK = 'taqwiya-ithraa-demo-v2';
const subs = new Set();
const L = {
  read(){ try { return JSON.parse(localStorage.getItem(LK)) || {classes:{}, links:{}} } catch(e){ return {classes:{}, links:{}} } },
  write(d){ localStorage.setItem(LK, JSON.stringify(d)); subs.forEach(f => f()) }
};
addEventListener('storage', e => { if (e.key === LK) subs.forEach(f => f()) });
const sub = f => { subs.add(f); f(); return () => subs.delete(f) };
const clone = o => JSON.parse(JSON.stringify(o));

// ---- رمز الطالب: ١٠ أحرف عشوائية يصعب تخمينها ----
const ABC = 'abcdefghjkmnpqrstuvwxyz23456789';
export function newCode(){
  const a = crypto.getRandomValues(new Uint8Array(10));
  return Array.from(a, x => ABC[x % ABC.length]).join('');
}
export const cleanCode = v => String(v || '').toLowerCase().replace(/[^a-z0-9]/g, '');

// ---- الدخول ----
export function onUser(cb){
  if (DEMO) { queueMicrotask(() => cb({uid:'demo', name:'معلم تجريبي'})); return }
  boot().then(({A, auth}) => A.onAuthStateChanged(auth, u => cb(u && {uid:u.uid, name:u.displayName || u.email || ''})))
        .catch(() => cb(null, 'net'));
}
export async function signIn(){
  const {A, auth} = await boot();
  const p = new A.GoogleAuthProvider();
  try { await A.signInWithPopup(auth, p) }
  catch(e){
    if (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment') return A.signInWithRedirect(auth, p);
    throw e;
  }
}
export async function signOut(){ if (DEMO) return; const {A, auth} = await boot(); return A.signOut(auth) }

// ---- الفصول (للمعلم فقط) ----
export function watchClasses(uid, cb, err){
  if (DEMO) return sub(() => { const d = L.read(); cb(Object.entries(d.classes).filter(([,c]) => c.owner === uid).map(([id,c]) => ({...c, id}))) });
  let un = () => {}, dead = false;
  boot().then(({F, db}) => { if (dead) return;
    un = F.onSnapshot(F.query(F.collection(db,'classes'), F.where('owner','==',uid)), s => cb(s.docs.map(d => ({...d.data(), id:d.id}))), err) });
  return () => { dead = true; un() };
}
// مفاتيح إجابات الاختبارات تُحفظ في مستند الفصل (لا يقرؤه الطالب)، وتصحح بها قواعد Firestore
function buildKeys(res){
  const k = {};
  ['s','e'].forEach(t => ((res || {})[t] || []).forEach(r => { if (r.chk === 'quiz' && (r.qs || []).length) k[r.id] = {a:r.qs.map(q => q.a), n:r.n, pass:r.pass} }));
  return k;
}
export async function saveClass(c){
  const {id, ...data} = clone(c);
  data.keys = buildKeys(data.res);
  if (DEMO) { const d = L.read(); d.classes[id] = data; L.write(d); return }
  const {F, db} = await boot();
  await F.setDoc(F.doc(db,'classes',id), data);
}
export async function deleteClass(id, codes){
  if (DEMO) { const d = L.read(); delete d.classes[id]; codes.forEach(k => delete d.links[k]); L.write(d); return }
  const {F, db} = await boot();
  const b = F.writeBatch(db);
  codes.forEach(k => b.delete(F.doc(db,'links',k)));
  b.delete(F.doc(db,'classes',id));
  await b.commit();
}

// ---- صفحات الطلاب (رابط لكل طالب) ----
export function watchLinks(uid, cid, cb, err){
  if (DEMO) return sub(() => { const d = L.read(), o = {}; for (const [k,v] of Object.entries(d.links)) if (v.owner === uid && v.cid === cid) o[k] = v; cb(o) });
  let un = () => {}, dead = false;
  boot().then(({F, db}) => { if (dead) return;
    un = F.onSnapshot(F.query(F.collection(db,'links'), F.where('owner','==',uid), F.where('cid','==',cid)), s => { const o = {}; s.forEach(d => o[d.id] = d.data()); cb(o) }, err) });
  return () => { dead = true; un() };
}
// puts: {رمز: بيانات تُدمج}، dels: [رموز تُحذف]
export async function writeLinks(puts, dels = []){
  const keys = Object.keys(puts);
  if (!keys.length && !dels.length) return;
  if (DEMO) { const d = L.read(); keys.forEach(k => d.links[k] = {...(d.links[k] || {}), ...clone(puts[k])}); dels.forEach(k => delete d.links[k]); L.write(d); return }
  const {F, db} = await boot();
  const all = [...keys.map(k => ['p',k]), ...dels.map(k => ['d',k])];
  for (let i = 0; i < all.length; i += 450) {
    const b = F.writeBatch(db);
    all.slice(i, i + 450).forEach(([t,k]) => t === 'p' ? b.set(F.doc(db,'links',k), {...puts[k], updated:F.serverTimestamp()}, {merge:true}) : b.delete(F.doc(db,'links',k)));
    await b.commit();
  }
}
export function watchLink(code, cb, err){
  if (DEMO) return sub(() => cb(L.read().links[code] || null));
  let un = () => {}, dead = false;
  boot().then(({F, db}) => { if (dead) return;
    un = F.onSnapshot(F.doc(db,'links',code), s => cb(s.exists() ? s.data() : null), err) }).catch(err);
  return () => { dead = true; un() };
}
// ans: {i:[أرقام الأسئلة], a:[الإجابات]} لمهام الاختبار
export async function setDone(code, rid, v, ans){
  if (DEMO) {
    const d = L.read(); const l = d.links[code]; if (!l) return;
    if (ans) l.ans = {...(l.ans || {}), [rid]: ans};
    const m = (l.chk || {})[rid] || 'free';
    const ok = v === 0 || v === 1 || (v === 2 && m === 'free') || (v === 4 && m === 'approve') || (v === 2 && m === 'quiz' && demoPassed(d, l, rid));
    if (!ok) { const e = new Error('denied'); e.code = 'permission-denied'; throw e }
    l.done = {...(l.done || {}), [rid]: v}; L.write(d); return;
  }
  const {F, db} = await boot();
  const u = {['done.' + rid]: v, last: rid, updated: F.serverTimestamp()};
  if (ans) u['ans.' + rid] = ans;
  await F.updateDoc(F.doc(db,'links',code), u);
}
function demoPassed(d, l, rid){
  const k = ((d.classes[l.cid] || {}).keys || {})[rid], s = (l.ans || {})[rid];
  if (!k || !s || s.i.length !== k.n || s.a.length !== k.n || new Set(s.i).size !== k.n) return false;
  return s.i.filter((q, j) => k.a[q] === s.a[j]).length >= k.pass;
}
// المعلم يغيّر الحالة بلا شروط
export async function setDoneTeacher(code, rid, v){
  if (DEMO) { const d = L.read(); const l = d.links[code]; if (!l) return; l.done = {...(l.done || {}), [rid]: v}; L.write(d); return }
  const {F, db} = await boot();
  await F.updateDoc(F.doc(db,'links',code), {['done.' + rid]: v, last: rid, updated: F.serverTimestamp()});
}
