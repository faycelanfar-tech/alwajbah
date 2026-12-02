import templates from './forms/official-templates.json';
import { esc } from './academic-print';
import { splitClass } from './pledge-print';
import { parseWarningDescription, splitActions } from './workflow-rules';
export const officialTemplates = templates;
export const FORM_CSS = `@page{size:A4 portrait;margin:10mm}*{box-sizing:border-box}body{font:14px 'Times New Roman',Arial;color:#000;margin:0}p{line-height:1.6;white-space:pre-wrap}table{width:100%;border-collapse:collapse}td,th{border:1px solid #333;padding:5px;overflow-wrap:anywhere;white-space:pre-wrap}th{background:#eee}tr{break-inside:avoid}.paper-layout>thead{display:table-header-group}.paper-layout>tfoot{display:table-footer-group}.paper-layout>thead>tr>td,.paper-layout>tfoot>tr>td,.paper-layout>tbody>tr>td{border:0;padding:0}.letterhead{display:block;width:100%;height:30mm;object-fit:contain}.footer-image{display:block;width:100%;height:18mm;object-fit:contain}.form-grid{margin:8px 0;table-layout:fixed}.form-grid td:empty{height:28px}.details{margin:12px 0}.signature{height:50px}h2,h3{text-align:center;font-size:17px;margin:10px 0}`;
export function printDocument(title: string, body: string, settings: any) {
 const header = settings?.letterhead_url ? `<img class="letterhead" src="${esc(settings.letterhead_url)}">` : '';
 const footer = settings?.footer_url ? `<img class="footer-image" src="${esc(settings.footer_url)}">` : '';
 const identity = settings?.print_show_identity ? `<p style="text-align:center">${settings.logo_url ? `<img height="45" src="${esc(settings.logo_url)}">` : ''}${esc(settings.school_name)}</p>` : '';
 return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${FORM_CSS}</style></head><body><table class="paper-layout"><thead><tr><td>${header}${identity}</td></tr></thead><tfoot><tr><td>${footer}</td></tr></tfoot><tbody><tr><td>${body}</td></tr></tbody></table></body></html>`;
}
const normLabel = (s: string) => s.replace(/<[^>]+>/g, '').replace(/[ـ\s:]/g, '');
export function buildOfficialBody(templateId: string, v: any, warnings?: {date:string;time:string;reason:string}[]) {
 const template=templates.find(t=>t.id===templateId);
 if (!template) return '';
 const cls=splitClass(v.students?.classes?.name);
 const day=v.violation_date ? new Date(v.violation_date+'T12:00:00').toLocaleDateString('ar-QA',{weekday:'long'}) : '';
 const actions=splitActions(v.action_taken);
 const fields: Record<string,string> = {
  'اسمالطالب':v.students?.full_name || '',
  'الصف':cls.grade,
  'الشعبة':cls.section,
  'اليوم':day,
  'التاريخ':v.violation_date || '',
  'تاريخالمخالفة':v.violation_date || '',
  'نوعالمخالفة':v.violation_types?.name || '',
  'درجةالمخالفة':v.violation_types?.severity || '',
  'نوعالواقعة':v.violation_types?.name || '',
  'الموضوع':v.description || '',
 };
 const fillOnce = new Set(['نوعالمخالفة','درجةالمخالفة','تاريخالمخالفة']);
 const used = new Set<string>();
 let html=template.html;
 // Fill adjacent blank cells matching normalized Arabic labels (handles tatweel & spacing).
 html = html.replace(/(<td[^>]*>)([\s\S]*?)(<\/td>\s*<td[^>]*>)(?:<br\s*\/?>|\s)*(<\/td>)/g, (m, a, label, mid, end) => {
  const key = normLabel(label);
  const val = fields[key];
  if (!val) return m;
  if (fillOnce.has(key)) {
   if (used.has(key)) return m;
   used.add(key);
  }
  return `${a}${label}${mid}${esc(val)}${end}`;
 });
 // Fill student personal ID digits LTR inside personal ID rows when present.
 const digits = String(v.students?.student_number || '').replace(/\s/g, '').slice(0, 11).split('');
 if (digits.length) {
  html = html.replace(/(<tr[^>]*>\s*<td[^>]*>[^<]*الرقم\s*الشخصي[^<]*<\/td>)([\s\S]*?)(<\/tr>)/, (m, head, cells, tail) => {
   const cellMatches = cells.match(/<td[^>]*>(?:<br\s*\/?>|\s)*<\/td>/g);
   if (!cellMatches || cellMatches.length < 5) return m;
   let idx = cellMatches.length - 1;
   const filled = cells.replace(/(<td[^>]*>)(?:<br\s*\/?>|\s)*(<\/td>)/g, (_cm: string, o: string, c: string) => {
    const d = digits[digits.length - 1 - (cellMatches.length - 1 - idx)] ?? '';
    idx--;
    return `${o}${esc(d)}${c}`;
   });
   return `${head}${filled}${tail}`;
  });
 }
 // Fill dotted student name/grade/section placeholders in pledge & absence paragraphs.
 if (v.students?.full_name) {
  html = html.replace(/(أتعهد أنا (?:ولي أمر )?الطالب[:/\s]+)\.{4,}/g, `$1${esc(v.students.full_name)}`);
  html = html.replace(/(الفاضل ولي أمر الطالب[:\s]+)\.{4,}/g, `$1${esc(v.students.full_name)}`);
 }
 if (cls.grade) html = html.replace(/(الصف[:/\s]+)\.{4,}/g, `$1${esc(cls.grade)}`);
 if (cls.section) html = html.replace(/(الشعبة[:/\s]+)\.{4,}/g, `$1${esc(cls.section)}`);
 // Populate sequential actions into form-2 initial actions cell if present.
 if (actions.length) {
  html = html.replace(/(<td[^>]*>[^<]*الاجراءات الأولية التي تمت[^<]*<\/td>\s*<td[^>]*>)1\s*\/\s*<br\s*\/?>\s*2\s*\/\s*(<\/td>)/,
   `$1${actions.map((a, i) => `${i + 1} / ${esc(a)}`).join('<br>')}$2`);
 }
 const ws=warnings ?? parseWarningDescription(v.description);
 return html+`<section class="details"><h3>بيانات السجل والإجراءات المتتابعة</h3><table><tr><th>الطالب</th><td>${esc(v.students?.full_name)}</td><th>الصف / الشعبة</th><td>${esc(cls.grade)} / ${esc(cls.section)}</td></tr><tr><th>الرقم الشخصي</th><td dir="ltr">${esc(v.students?.student_number)}</td><th>التاريخ / الحصة</th><td dir="ltr">${esc(v.violation_date)} / ${esc(v.period)}</td></tr><tr><th>المعلم المسجل</th><td colspan="3">${esc(v.profiles?.full_name || v.profiles?.username)}</td></tr><tr><th>المخالفة</th><td colspan="3">${esc(v.violation_types?.name)}</td></tr><tr><th>الوصف</th><td colspan="3">${esc(v.description)}</td></tr></table><table><tr><th>م</th><th>الإجراءات حسب تسلسلها الزمني</th></tr>${actions.map((a,i)=>`<tr><td>${i+1}</td><td>${esc(a)}</td></tr>`).join('') || '<tr><td></td><td>بانتظار إجراء</td></tr>'}</table>${ws.length?`<h3>التنبيهات الشفهية من المعلم</h3><table><tr><th>م</th><th>التاريخ</th><th>الساعة</th><th>السبب</th></tr>${ws.map((w,i)=>`<tr><td>${i+1}</td><td dir="ltr">${esc(w.date)}</td><td dir="ltr">${esc(w.time)}</td><td>${esc(w.reason)}</td></tr>`).join('')}</table>`:''}</section>`;
}
