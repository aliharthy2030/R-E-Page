// أدوات مشتركة: طرق إثبات الإنجاز، وصيغة الأسئلة، ومقاطع يوتيوب

export const CHK = {
  free:    {name:'يضغط الطالب «أنجزت»', short:''},
  approve: {name:'اعتماد المعلم', short:'يعتمدها المعلم'},
  quiz:    {name:'اختبار قصير يُصحَّح آليًا', short:'اختبار'}
};
export const chkOf = r => CHK[r && r.chk] ? r.chk : 'free';

// ---- يوتيوب ----
export function ytId(u){
  const m = String(u || '').match(/(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/|v\/)|youtu\.be\/)([\w-]{11})/i);
  return m ? m[1] : '';
}

// ---- الوقت: 2:30 أو 1:02:30 أو 150 ----
const digits = s => String(s).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
export function parseTime(s){
  const p = digits(s).trim().split(/[:：.]/).map(x => x.trim());
  if (!p.length || p.length > 3 || p.some(x => !/^\d+$/.test(x))) return NaN;
  return p.reduce((a, x) => a * 60 + +x, 0);
}
export function fmtTime(t){
  t = Math.max(0, Math.round(t)); const h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = t % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0');
}

// ---- صيغة الأسئلة ----
// كل سؤال كتلة مفصولة بسطر فارغ:
//   @2:30            ← اختياري: وقت الوقفة داخل المقطع
//   س: نص السؤال
//   - خيار خطأ
//   * الخيار الصحيح
export function parseQs(text){
  const qs = [], cps = [], errs = [];
  const blocks = String(text || '').replace(/\r/g, '').split(/\n\s*\n/).map(b => b.split('\n').map(x => x.trim()).filter(Boolean)).filter(b => b.length);
  blocks.forEach((lines, bi) => {
    let t = null, q = [], o = [], a = -1, bad = '';
    for (const raw of lines) {
      const ln = raw.replace(/\*\*|__/g, '').trim();
      let m;
      if ((m = ln.match(/^[@＠]\s*(.+)$/))) { t = parseTime(m[1]); if (isNaN(t)) bad = 'وقت الوقفة غير مفهوم: ' + m[1]; continue }
      if ((m = ln.match(/^([-*•✓✔]|\(\s*[x✓]?\s*\))\s*(.+)$/i))) {
        const ok = /^[*✓✔]/.test(m[1]) || /[x✓]/i.test(m[1]);
        if (ok) { if (a !== -1) bad = 'أكثر من إجابة صحيحة'; a = o.length }
        o.push(m[2].replace(/\s*\((صحيح|الصحيحة|الإجابة الصحيحة)\)\s*$/, '')); continue;
      }
      if (o.length) { bad = 'سطر غير مفهوم بعد الخيارات: ' + ln; continue }
      q.push(ln.replace(/^(?:س\s*[\d٠-٩]*|سؤال\s*[\d٠-٩]*|[\d٠-٩]+)\s*[:：.)\-]\s*/, ''));
    }
    const qt = q.join(' ').trim();
    if (!bad && !qt) bad = 'لا يوجد نص للسؤال';
    if (!bad && (o.length < 2 || o.length > 6)) bad = 'عدد الخيارات يجب أن يكون من ٢ إلى ٦';
    if (!bad && a === -1) bad = 'لم تُحدَّد الإجابة الصحيحة بعلامة *';
    if (bad) { errs.push(`السؤال ${(bi + 1).toLocaleString('ar-SA')}: ${bad}`); return }
    const item = {q:qt.slice(0, 400), o:o.map(x => x.slice(0, 200)), a};
    if (t === null) qs.push(item); else cps.push({t, ...item});
  });
  cps.sort((x, y) => x.t - y.t);
  return {qs, cps, errs};
}
export function qsText(r){
  const one = (x, t) => (t != null ? '@' + fmtTime(t) + '\n' : '') + 'س: ' + x.q + '\n' + x.o.map((o, i) => (i === x.a ? '* ' : '- ') + o).join('\n');
  return [...(r.cps || []).map(x => one(x, x.t)), ...(r.qs || []).map(x => one(x))].join('\n\n');
}

// ---- أمر توليد الأسئلة (يلصقه المعلم في Claude أو غيره) ----
export function genPrompt({title, url, note, stops, n}){
  const st = stops.length ? stops.map(fmtTime).join('، ') : '';
  const bank = Math.max(10, (n || 5) * 2);
  return `أنت معلم خبير في كتابة أسئلة الاختيار من متعدد لطلاب المرحلة الثانوية.

المصدر: ${title}${url ? '\nالرابط: ' + url : ''}${note ? '\nتعليمات المعلم: ' + note : ''}

[الصق هنا نص المقطع أو ملخص الدرس. نص مقطع يوتيوب تجده تحت المقطع: «المزيد» ثم «عرض النص»]

المطلوب:
${st ? `١. سؤال واحد لكل وقفة من هذه الوقفات داخل المقطع: ${st}. يقيس السؤال فهم الجزء الذي قبل الوقفة مباشرة.
٢. ` : '١. '}${bank} أسئلة ختامية متنوعة تغطي المحتوى كله، من التذكر إلى الفهم والتطبيق.

اكتب الأسئلة بهذه الصيغة حرفيًا، وافصل بين كل سؤال والذي يليه بسطر فارغ، دون أي ترقيم أو كلام آخر:
${st ? `
@2:30
س: نص سؤال الوقفة
- خيار خطأ
* الخيار الصحيح
- خيار خطأ
- خيار خطأ
` : ''}
س: نص السؤال الختامي
- خيار خطأ
- خيار خطأ
* الخيار الصحيح
- خيار خطأ

القواعد:
- أربعة خيارات لكل سؤال، وإجابة صحيحة واحدة فقط تبدأ بعلامة *، وبقية الخيارات تبدأ بعلامة -.
${st ? '- سطر @ مع الوقت يكون لأسئلة الوقفات فقط، ولا يوضع للأسئلة الختامية.\n' : ''}- الخيارات الخاطئة معقولة ومن الأخطاء الشائعة، وغيّر موضع الإجابة الصحيحة بين الأسئلة.
- لغة عربية فصيحة واضحة، ولا تستخدم «جميع ما سبق» أو «لا شيء مما سبق».`;
}

// العدد مع المعدود: ١ سؤال واحد، ٢ سؤالان، ٣-١٠ أسئلة، ١١+ سؤالًا
const W = {
  q:['سؤال واحد','سؤالان','أسئلة','سؤالًا'], stop:['وقفة واحدة','وقفتان','وقفات','وقفة'],
  times:['مرة واحدة','مرتين','مرات','مرة'], ans:['إجابة صحيحة واحدة','إجابتين صحيحتين','إجابات صحيحة','إجابة صحيحة'],
  req:['طلب اعتماد واحد','طلبا اعتماد','طلبات اعتماد','طلب اعتماد'], task:['مهمة واحدة','مهمتين','مهام','مهمة']
};
export function cnt(n, k){
  const w = W[k], a = Number(n).toLocaleString('ar-SA'), m = n % 100;
  if (n === 1) return w[0]; if (n === 2) return w[1];
  return a + ' ' + (m >= 3 && m <= 10 ? w[2] : w[3]);
}
