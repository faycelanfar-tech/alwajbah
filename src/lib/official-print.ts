import templates from './forms/official-templates.json';
import { esc } from './academic-print';
import { splitClass } from './pledge-print';
import { parseWarningDescription } from './workflow-rules';
export const officialTemplates = templates;
export const FORM_CSS = `@page{size:A4 portrait;margin:10mm}*{box-sizing:border-box}body{font:14px 'Times New Roman',Arial;color:#000;margin:0}p{line-height:1.6;white-space:pre-wrap}table{width:100%;border-collapse:collapse}td,th{border:1px solid #333;padding:5px;overflow-wrap:anywhere;white-space:pre-wrap}th{background:#eee}tr{break-inside:avoid}.paper-layout>thead{display:table-header-group}.paper-layout>tfoot{display:table-footer-group}.paper-layout>thead>tr>td,.paper-layout>tfoot>tr>td,.paper-layout>tbody>tr>td{border:0;padding:0}.letterhead{display:block;width:100%;height:30mm;object-fit:contain}.footer-image{display:block;width:100%;height:18mm;object-fit:contain}.form-grid{margin:8px 0;table-layout:fixed}.form-grid td:empty{height:28px}.details{margin:12px 0}.signature{height:50px}h2,h3{text-align:center;font-size:17px;margin:10px 0}`;
export function printDocument(title: string, body: string, settings: any) {
 const header = settings?.letterhead_url ? `<img class="letterhead" src="${esc(settings.letterhead_url)}">` : '';
 const footer = settings?.footer_url ? `<img class="footer-image" src="${esc(settings.footer_url)}">` : '';
 const identity = settings?.print_show_identity ? `<p style="text-align:center">${settings.logo_url ? `<img height="45" src="${esc(settings.logo_url)}">` : ''}${esc(settings.school_name)}</p>` : '';
 return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${FORM_CSS}</style></head><body><table class="paper-layout"><thead><tr><td>${header}${identity}</td></tr></thead><tfoot><tr><td>${footer}</td></tr></tfoot><tbody><tr><td>${body}</td></tr></tbody></table></body></html>`;
}
export function buildOfficialBody(templateId: string, v: any, warnings?: {date:string;time:string;reason:string}[]) {
 const template=templates.find(t=>t.id===templateId);
 if (!template) return '';
 const cls=splitClass(v.students?.classes?.name);
 const day=new Date(v.violation_date+'T12:00:00').toLocaleDateString('ar-QA',{weekday:'long'});
 const fields: Record<string,string> = {'اسم الطالب':v.students?.full_name || '', 'اسم الطالـــــــب':v.students?.full_name || '', 'الصف':cls.grade,'الشعبة':cls.section,'اليوم':day,'التاريخ':v.violation_date || '', 'نوع المخالفة':v.violation_types?.name || '', 'نوع الواقعة':v.violation_types?.name || ''};
 let html=template.html;
 // Fill adjacent blank cells without altering the uploaded form text.
 for(const [label,value] of Object.entries(fields)) {
  html=html.replace(new RegExp(`(<td[^>]*>${label.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}</td>\\s*<td[^>]*>)(?:<br>)*</td>`,'g'), `$1${esc(value)}</td>`);
 }
 const actions=String(v.action_taken || '').split('\n').filter(Boolean);
 const ws=warnings ?? parseWarningDescription(v.description);
 return html+`<section class="details"><h3>بيانات السجل والإجراءات المتتابعة</h3><table><tr><th>الطالب</th><td>${esc(v.students?.full_name)}</td><th>الصف / الشعبة</th><td>${esc(cls.grade)} / ${esc(cls.section)}</td></tr><tr><th>الرقم الشخصي</th><td dir="ltr">${esc(v.students?.student_number)}</td><th>التاريخ / الحصة</th><td dir="ltr">${esc(v.violation_date)} / ${esc(v.period)}</td></tr><tr><th>المعلم المسجل</th><td colspan="3">${esc(v.profiles?.full_name || v.profiles?.username)}</td></tr><tr><th>المخالفة</th><td colspan="3">${esc(v.violation_types?.name)}</td></tr><tr><th>الوصف</th><td colspan="3">${esc(v.description)}</td></tr></table><table><tr><th>م</th><th>الإجراءات حسب تسلسلها الزمني</th></tr>${actions.map((a,i)=>`<tr><td>${i+1}</td><td>${esc(a)}</td></tr>`).join('') || '<tr><td></td><td>بانتظار إجراء</td></tr>'}</table>${ws.length?`<h3>التنبيهات الشفهية من المعلم</h3><table><tr><th>م</th><th>التاريخ</th><th>الساعة</th><th>السبب</th></tr>${ws.map((w,i)=>`<tr><td>${i+1}</td><td dir="ltr">${esc(w.date)}</td><td dir="ltr">${esc(w.time)}</td><td>${esc(w.reason)}</td></tr>`).join('')}</table>`:''}</section>`;
}
