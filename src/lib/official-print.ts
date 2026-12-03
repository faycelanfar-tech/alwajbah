import templates from './forms/official-templates.json';
import { esc } from './academic-print';
import { splitClass } from './pledge-print';
import { parseWarningDescription, splitActions } from './workflow-rules';

export const officialTemplates = templates;

const SHARED_FORM_RULES = `
.form-num,.form-title,.form-sub{text-align:center;font-weight:800;margin:4px 0}
.form-num{font-size:15px}
.form-title{font-size:17px;margin-bottom:8px}
.form-sub{font-size:15px;margin:10px 0 4px;text-decoration:underline}
.form-grid{width:100%;border-collapse:collapse;margin:0 0 8px;table-layout:auto}
.form-grid td,.form-grid th{border:1.5px solid #222;padding:5px 7px;vertical-align:middle;line-height:1.65;overflow-wrap:anywhere;word-break:break-word}
.form-grid td:empty{height:28px}
.lbl{background:#f0f0f0;font-weight:700}
.sec{background:#e5e7eb;font-weight:800;text-align:center;font-size:14.5px}
.c{text-align:center}.bold{font-weight:700}.nw{white-space:nowrap}
.w8{width:8%}.w10{width:10%}.w12{width:12%}.w14{width:14%}.w16{width:16%}.w18{width:18%}.w22{width:22%}.w24{width:24%}.w26{width:26%}.w28{width:28%}.w32{width:32%}.w33{width:33.3%}.w34{width:33.4%}.w36{width:36%}.w38{width:38%}.w40{width:40%}.w42{width:42%}.w46{width:46%}.w50{width:50%}
.tall td{height:38px}
.big td{height:76px;vertical-align:top}.big td.lbl{vertical-align:middle}
.pledge-txt{line-height:2;padding:8px 10px}
.fill{font-weight:700;border-bottom:1px dotted #222;padding:0 6px;display:inline-block;min-width:44px;text-align:center}
.ids-wrap{padding:0!important}
.ids{width:100%;border-collapse:collapse;table-layout:fixed;margin:0;border:0}
.ids td{border:0;border-left:1.5px solid #222;text-align:center;font-weight:800;font-size:14.5px;height:32px;padding:2px 0;width:9.09%}
.ids td:first-child{border-left:0}
.dots{border-bottom:1.5px dotted #222;margin:20px 6%}
.note{font-size:12px;margin:6px 0;line-height:1.6}
.sm{font-size:12px;color:#333;margin-top:4px;font-weight:400}
.signature td{height:54px}
h2{text-align:center;font-size:17px;font-weight:800;margin:8px 0}
.details{margin-top:12px;page-break-inside:avoid}
.details h3{text-align:center;font-size:15px;font-weight:800;margin:8px 0 4px}
`.trim();

export const FORM_CSS = `@page{size:A4 portrait;margin:10mm}*{box-sizing:border-box}body{font:13.5px 'Times New Roman',Arial,sans-serif;color:#000;margin:0}p{line-height:1.7;margin:5px 0;white-space:pre-wrap}table{width:100%;border-collapse:collapse}td,th{border:1.5px solid #222;padding:5px 7px;overflow-wrap:anywhere}th{background:#f0f0f0;font-weight:700}tr{break-inside:avoid}.paper-layout>thead{display:table-header-group}.paper-layout>tfoot{display:table-footer-group}.paper-layout>thead>tr>td,.paper-layout>tfoot>tr>td,.paper-layout>tbody>tr>td{border:0;padding:0}.letterhead{display:block;width:100%;max-height:36mm;object-fit:contain;margin-bottom:4px}.footer-image{display:block;width:100%;max-height:20mm;object-fit:contain;margin-top:6px}${SHARED_FORM_RULES}`;

export const EDITOR_PREVIEW_CSS = `.official-editor{font-family:'Times New Roman',Arial,sans-serif;font-size:13.5px;color:#111;background:#fff;direction:rtl}.official-editor p{line-height:1.7;margin:5px 0}.official-editor table{width:100%;border-collapse:collapse}.official-editor td,.official-editor th{border:1.5px solid #222;padding:5px 7px}.official-editor th{background:#f0f0f0;font-weight:700}${SHARED_FORM_RULES.replace(/(^|\n)(\.[a-z])/g, '$1.official-editor $2')}`;

export function cleanText(value: unknown): string {
 return String(value ?? '').replace(/^[\s"'«»]+|[\s"'«»]+$/g, '').trim();
}

export function extractIdDigits(value: unknown): string[] {
 return String(value ?? '').replace(/\D/g, '').slice(0, 11).split('');
}

export function buildQidBoxesHtml(studentNumber: unknown): string {
 const digits = extractIdDigits(studentNumber);
 const cells = Array.from({ length: 11 }, (_, i) => `<td>${esc(digits[i] ?? '')}</td>`).join('');
 return `<table class="ids" dir="ltr"><tr>${cells}</tr></table>`;
}

export function printDocument(title: string, body: string, settings: any) {
 const header = settings?.letterhead_url ? `<img class="letterhead" src="${esc(settings.letterhead_url)}">` : '';
 const footer = settings?.footer_url ? `<img class="footer-image" src="${esc(settings.footer_url)}">` : '';
 const identity = settings?.print_show_identity ? `<p style="text-align:center">${settings.logo_url ? `<img height="45" src="${esc(settings.logo_url)}">` : ''}${esc(settings.school_name)}</p>` : '';
 return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${FORM_CSS}</style></head><body><table class="paper-layout"><thead><tr><td>${header}${identity}</td></tr></thead><tfoot><tr><td>${footer}</td></tr></tfoot><tbody><tr><td>${body}</td></tr></tbody></table></body></html>`;
}

const DAYS_AR = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

function arabicDay(dateStr: string): string {
 if (!dateStr) return '';
 const d = new Date(`${dateStr}T12:00:00`);
 return Number.isNaN(d.getTime()) ? '' : (DAYS_AR[d.getDay()] ?? '');
}

export function buildOfficialBody(
 templateId: string,
 v: any,
 warnings?: { date: string; time: string; reason: string }[],
 extra?: { occurrence?: number | null; supervisorName?: string | null },
) {
 const template = templates.find(t => t.id === templateId);
 if (!template) return '';

 const studentName = cleanText(v?.students?.full_name);
 const studentDigits = extractIdDigits(v?.students?.student_number).join('');
 const cls = splitClass(cleanText(v?.students?.classes?.name));
 const gradeSection = cls.section ? `${cls.grade} / ${cls.section}` : cls.grade;
 const dateStr = cleanText(v?.violation_date) || new Date().toISOString().slice(0, 10);
 const day = arabicDay(dateStr);
 const violationName = cleanText(v?.violation_types?.name);
 const severity = cleanText(v?.violation_types?.severity);
 const description = cleanText(v?.description);
 const teacherName = cleanText(v?.profiles?.full_name || v?.profiles?.username);
 const supervisorName = cleanText(extra?.supervisorName);
 const period = cleanText(v?.period);
 const occurrence = extra?.occurrence != null ? String(extra.occurrence) : '1';
 const actions = splitActions(v?.action_taken);

 const violationSummary = [violationName, description].filter(Boolean).join(' — ');
 const teacherMeta = teacherName ? `<div class="sm">المعلم المسجّل: ${esc(teacherName)}${period ? ` — الحصة ${esc(period)}` : ''}</div>` : (period ? `<div class="sm">الحصة ${esc(period)}</div>` : '');
 const descriptionWithTeacher = `${esc(description || violationName)}${teacherMeta}`;
 const actionsRows = Array.from({ length: Math.max(3, actions.length) }, (_, i) =>
  `<tr class="tall"><td class="c w8">${i + 1}</td><td>${esc(actions[i] ?? '')}</td></tr>`,
 ).join('');
 const actionsNumbered = Array.from({ length: Math.max(2, actions.length) }, (_, i) =>
  `${i + 1} / ${esc(actions[i] ?? '')}`,
 ).join('<br>');
 const actionsInline = actions.length ? actions.map((a, i) => `${i + 1}) ${esc(a)}`).join('<br>') : '';

 const replacements: Record<string, string> = {
  '{{student_name}}': esc(studentName),
  '{{grade}}': esc(cls.grade),
  '{{section}}': esc(cls.section),
  '{{grade_section}}': esc(gradeSection),
  '{{qid_boxes}}': buildQidBoxesHtml(studentDigits),
  '{{day}}': esc(day),
  '{{date}}': esc(dateStr),
  '{{violation}}': esc(violationName),
  '{{severity}}': esc(severity),
  '{{severity_parens}}': severity ? ` (الدرجة ${esc(severity)})` : '',
  '{{occurrence}}': esc(occurrence),
  '{{description}}': esc(description),
  '{{description_with_teacher}}': descriptionWithTeacher,
  '{{violation_summary}}': esc(violationSummary),
  '{{teacher_name}}': esc(teacherName),
  '{{supervisor_name}}': esc(supervisorName),
  '{{supervisor_suffix}}': supervisorName ? `: ${esc(supervisorName)}` : '',
  '{{actions_rows}}': actionsRows,
  '{{actions_numbered}}': actionsNumbered,
  '{{actions_inline}}': actionsInline,
 };

 let html = template.html;
 for (const [token, value] of Object.entries(replacements)) {
  html = html.split(token).join(value);
 }

 const ws = warnings ?? parseWarningDescription(v?.description);
 const extraSections: string[] = [];
 const hasEmbeddedActions = ['form-1', 'form-2', 'form-5', 'form-7', 'form-8'].includes(templateId);
 if (actions.length && !hasEmbeddedActions) {
  extraSections.push(
   `<h3>سجل الإجراءات المتتابعة</h3><table class="form-grid"><tr><th class="w8 c">م</th><th>الإجراء المتخذ وفق التسلسل الزمني</th></tr>${actions.map((a, i) => `<tr><td class="c">${i + 1}</td><td>${esc(a)}</td></tr>`).join('')}</table>`,
  );
 }
 if (ws.length) {
  extraSections.push(
   `<h3>جدول التنبيهات الشفهية من المعلم</h3><table class="form-grid"><tr><th class="w8 c">م</th><th class="w18 c">التاريخ</th><th class="w14 c">الساعة</th><th>سبب التنبيه الشفهي</th></tr>${ws.map((w, i) => `<tr><td class="c">${i + 1}</td><td class="c" dir="ltr">${esc(w.date)}</td><td class="c" dir="ltr">${esc(w.time)}</td><td>${esc(w.reason)}</td></tr>`).join('')}</table>`,
  );
 }

 return extraSections.length ? `${html}<section class="details">${extraSections.join('')}</section>` : html;
}
