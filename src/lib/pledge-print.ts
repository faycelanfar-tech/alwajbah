// طباعة النماذج الرسمية: نموذج (1) تعهد طالب — نموذج (2) إثبات واقعة وتحويل لمنسق شؤون الطلاب
import { db } from "@/lib/db";
import { printHtml } from "@/lib/academic-print";
import { splitActions } from "@/lib/workflow-rules";
export type PledgeKind = "pledge" | "referral" | "teacher";

/** عدد مرات «التنبيه الشفهي» المسجّلة للطالب في الإجراءات */
export async function verbalWarningCount(studentId?: string | null): Promise<number | null> {
  try {
    if (!studentId) return null;
    const { data } = await db.from("violations").select("action_taken").eq("student_id", studentId);
    return (data ?? []).filter((x: any) => /تنبيه\s*شفهي/.test(String(x.action_taken || ""))).length;
  } catch { return null; }
}

/** فصل «سادس 4» إلى الصف «سادس» والشعبة «4» */
export function splitClass(name?: string | null, section?: string | null) {
  const n = String(name || "").trim();
  if (section) return { grade: n, section: String(section) };
  const m = n.match(/^(.*?)[\s\-/]*(\d+)$/);
  return m && m[1].trim() ? { grade: m[1].trim(), section: m[2] } : { grade: n, section: "" };
}

const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

const DAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];

export function printPledge(opts: {
  kind: PledgeKind;
  schoolName: string;
  logoUrl?: string | null;
  letterheadUrl?: string | null;
  footerUrl?: string | null;
  showIdentity?: boolean | null;
  verbalWarnings?: number | null;
  warnings?: { date: string; time: string; reason: string }[] | null;
  studentName: string;
  className?: string | null;
  section?: string | null;
  studentNumber?: string | null;
  date?: string | null;
  period?: string | number | null;
  violation?: string | null;
  severity?: string | number | null;
  occurrence?: number | null;
  description?: string | null;
  teacherName?: string | null;
  action?: string | null;
  supervisorName?: string | null;
}) {
  const o = opts;
  const d = o.date ? new Date(o.date) : new Date();
  const day = isNaN(d.getTime()) ? "" : DAYS[d.getDay()];
  const dateStr = o.date || new Date().toISOString().slice(0, 10);
  const studentName = String(o.studentName || "").replace(/^[\s"'«»]+|[\s"'«»]+$/g, "").trim();
  const digits = String(o.studentNumber || "").replace(/\D/g, "").slice(0, 11).split("");
  const idCells = `<td class="ids-wrap"><table class="ids" dir="ltr"><tr>${Array.from({ length: 11 }, (_, i) => `<td class="dg">${esc(digits[i] || "")}</td>`).join("")}</tr></table></td>`;
  const cls = splitClass(o.className, o.section);
  const actions = splitActions(o.action);
  const warnings = o.warnings ?? [];
  const warnCount = o.verbalWarnings ?? (warnings.length ? warnings.length : null);
  const title = o.kind === "pledge" ? "تعهد طالب (المشرف الإداري)" : o.kind === "teacher" ? "تحويل طالب من المعلم إلى المشرف الإداري" : "اثبات واقعة — تحويل إلى منسق شؤون الطلاب";

  const head = (o.letterheadUrl ? `<img class="lh" src="${esc(o.letterheadUrl)}">` : "")
    + (o.showIdentity ? `<div class="top">${o.logoUrl ? `<img src="${esc(o.logoUrl)}">` : ""}<div>${esc(o.schoolName)}</div></div>` : "");
  const foot = o.footerUrl ? `<img class="fo" src="${esc(o.footerUrl)}">` : "";
  const studentRows = `<tr><td class="g">اسم الطالب</td><td colspan="3">${esc(studentName)}</td></tr>
<tr><td class="g">الصف</td><td>${esc(cls.grade)}</td><td class="g w">الشعبة</td><td class="c">${esc(cls.section)}</td></tr>`;

  const form1 = `
<div class="fn">نموذج رقم (1)</div><div class="ft">تعهد طالب (المشرف الإداري)</div>
<table>
<tr><td class="g c" colspan="8"><b>بيانات المخالفة</b></td></tr>
<tr><td class="g">نوع المخالفة</td><td>${esc(o.violation || "")}</td><td class="g">درجة المخالفة</td><td class="c">${esc(o.severity ?? "")}</td>
<td class="g">المخالفة للمرة ( ${esc(o.occurrence ?? "  ")} )</td><td class="g">تاريخ المخالفة</td><td colspan="2">${esc(o.date || "")}</td></tr>
<tr><td class="g">نوع المخالفة</td><td></td><td class="g">درجة المخالفة</td><td></td><td class="g">المخالفة للمرة (    )</td><td class="g">تاريخ المخالفة</td><td colspan="2"></td></tr>
<tr><td class="g">نوع المخالفة</td><td></td><td class="g">درجة المخالفة</td><td></td><td class="g">المخالفة للمرة (    )</td><td class="g">تاريخ المخالفة</td><td colspan="2"></td></tr>
<tr><td colspan="8" class="txt">أتعهد أنا الطالب: <b>${esc(studentName)}</b><br>
<div class="c">بالالتزام الكامل بلوائح ونظم المدرسة وعدم تكرار المخالفات التي سبق وقمت بها.<br>
وفي حالة تكرار ذلك سوف تقوم إدارة المدرسة باتخاذ الإجراءات المتبعة حسب اللوائح والقوانين الخاصة بسياسة إدارة سلوك الطلبة 2026 بوزارة التعليم والتعليم العالي.</div></td></tr>
</table>
<table>
<tr><td class="g w">اليوم</td><td>${esc(day)}</td><td class="g w">التاريخ</td><td>${esc(dateStr)}</td></tr>
<tr><td class="g c" colspan="4"><b>بيانات الطالب</b></td></tr>
${studentRows}
</table>
<table><tr><td class="g w">الرقم الشخصي</td>${idCells}</tr></table>
<table>
<tr><td class="g c" colspan="2"><b>الإجراءات الوقائية التي تم اتخاذها مع الطالب</b></td></tr>
${Array.from({ length: Math.max(3, actions.length) }, (_, i) => `<tr class="tall"><td class="n">.${i + 1}</td><td>${esc(actions[i] || "")}</td></tr>`).join("")}
</table>
<table>
<tr><td class="g">توقيع الطالب</td><td class="g">جوال ولي الأمر</td><td class="g">توقيع المشرف${o.supervisorName ? `: ${esc(o.supervisorName)}` : ""}</td></tr>
<tr class="tall"><td></td><td></td><td></td></tr>
<tr><td class="g">منسق شؤون الطلاب</td><td colspan="2"></td></tr>
<tr><td class="g">نائب المدير</td><td colspan="2"></td></tr>
</table>
<p class="note">❖ يتم توقيع الطالب في حال وصول المخالفات لعدد 3 مخالفات وبعدها يتم تحويل الطالب مع الاستمارة واستمارة التحويل لتوقيعها من قبل منسق شؤون الطلبة لاتخاذ الإجراء حسب السياسة ومن ثم للاختصاصي الاجتماعي لدراستها سواء سلوكية أو غياب</p>`;

  const form2 = `
<div class="fn">نموذج رقم (2)</div><div class="ft">اثبات واقعة</div>
<div class="c sub">تحويل الطالب إلى منسق شؤون الطلاب</div>
<table>
<tr><td class="g w">اليوم</td><td>${esc(day)}</td><td class="g w">التاريخ</td><td>${esc(dateStr)}</td></tr>
<tr><td class="g c" colspan="4"><b>بيانات الطالب:</b></td></tr>
${studentRows}
</table>
<table><tr><td class="g w">الرقم الشخصي</td>${idCells}</tr></table>
<table>
<tr><td class="g w">ولي الأمر</td><td></td><td class="g w">رقم الهاتف</td><td></td></tr>
<tr><td class="g">نوع الواقعة</td><td>${esc(o.violation || "")}${o.severity ? ` (الدرجة ${esc(o.severity)})` : ""}</td><td class="g">عدد مرات حدوثها</td><td class="c">${esc(o.occurrence ?? "")}</td></tr>
<tr class="big"><td class="g">الموضوع</td><td colspan="3">${esc(o.description || "")}${o.teacherName ? `<div class="sm">المعلم المسجّل: ${esc(o.teacherName)}${o.period ? ` — الحصة ${esc(o.period)}` : ""}</div>` : ""}</td></tr>
<tr class="big"><td class="g">الاجراءات الأولية التي تمت</td><td colspan="3">${Array.from({ length: Math.max(2, actions.length) }, (_, i) => `${i + 1}/ ${esc(actions[i] || "")}`).join("<br><br>")}</td></tr>
</table>
<table>
<tr><td colspan="2" class="c" style="height:50px">إخطار ولي الأمر بالواقعة والإجراء التالي لما بعد إثبات الواقعة : &nbsp; تم (&nbsp;&nbsp;&nbsp;) &nbsp;&nbsp;&nbsp; لم يتم (&nbsp;&nbsp;&nbsp;)</td></tr>
<tr><td class="g c">اسم الطالب</td><td class="g c">التوقيع</td></tr>
<tr class="tall"><td class="c">${esc(studentName)}</td><td></td></tr>
</table>
<div class="c"><b><u>توصيات إدارة المدرسة :</u></b></div>
<div class="dots"></div><div class="dots"></div>
<table style="margin-top:18px">
<tr><td class="g c">منسق شؤون الطلاب</td><td class="g c">نائب المدير للشؤون الإدارية والطلابية</td><td class="g c">مدير المدرسة</td></tr>
<tr class="tall"><td></td><td></td><td></td></tr>
<tr class="tall"><td></td><td></td><td></td></tr>
</table>`;

  const form3 = `
<div class="fn">نموذج رقم (3)</div><div class="ft">تحويل طالب من المعلم إلى المشرف الإداري</div>
<table>
<tr><td class="g w">اليوم</td><td>${esc(day)}</td><td class="g w">التاريخ</td><td>${esc(dateStr)}</td></tr>
<tr><td class="g c" colspan="4"><b>بيانات الطالب</b></td></tr>
${studentRows}
</table>
<table><tr><td class="g w">الرقم الشخصي</td>${idCells}</tr></table>
<table>
<tr><td class="g c" colspan="8"><b>بيانات المخالفة</b></td></tr>
<tr><td class="g">نوع المخالفة</td><td>${esc(o.violation || "")}</td><td class="g">درجة المخالفة</td><td class="c">${esc(o.severity ?? "")}</td>
<td class="g">المخالفة للمرة ( ${esc(o.occurrence ?? "  ")} )</td><td class="g">تاريخ المخالفة</td><td colspan="2">${esc(o.date || "")}</td></tr>
<tr class="big"><td class="g">وصف المخالفة</td><td colspan="7">${esc(o.description || "")}${o.period ? `<div class="sm">الحصة ${esc(o.period)}</div>` : ""}</td></tr>
</table>
<table>
<tr><td class="g c" colspan="4"><b>التنبيهات الشفهية السابقة من المعلم — عدد المرات: ( ${esc(warnCount ?? "    ")} )</b></td></tr>
<tr><td class="g c n">م</td><td class="g c">التاريخ</td><td class="g c">الوقت</td><td class="g c">سبب التنبيه الشفهي</td></tr>
${Array.from({ length: Math.max(3, warnings.length) }, (_, k) => { const w = warnings[k]; return `<tr class="tall"><td class="c">${k + 1}</td><td class="c" dir="ltr">${esc(w?.date || "")}</td><td class="c" dir="ltr">${esc(w?.time || "")}</td><td>${esc(w?.reason || "")}</td></tr>`; }).join("")}
</table>
<table>
<tr><td colspan="3" class="txt">أُقرّ أنا المعلم: <b>${esc(o.teacherName || "")}</b> بأنني قمت بتنبيه الطالب المذكور شفهياً وفق ما هو موضّح أعلاه، ولم يلتزم الطالب، وعليه أحيله إلى المشرف الإداري لاتخاذ الإجراء المناسب حسب سياسة إدارة سلوك الطلبة 2026.</td></tr>
<tr><td class="g c">توقيع المعلم المحيل</td><td class="g c">توقيع المشرف الإداري المستلم</td><td class="g c">توقيع الطالب</td></tr>
<tr><td class="c sm">${esc(o.teacherName || "")}</td><td class="c sm">${esc(o.supervisorName || "")}</td><td class="c sm">${esc(studentName)}</td></tr>
<tr class="tall"><td></td><td></td><td></td></tr>
</table>
<table>
<tr><td class="g c"><b>الإجراء المتخذ من المشرف الإداري</b></td></tr>
<tr class="big"><td>${actions.length ? actions.map((a, i) => `${i + 1}. ${esc(a)}`).join("<br>") : ""}</td></tr>
</table>`;

  const html = `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${title} - ${esc(studentName)}</title>
<style>
@page{size:A4 portrait;margin:10mm}
*{box-sizing:border-box}body{font-family:"Times New Roman",Arial,sans-serif;color:#000;margin:0;font-size:13.5px;font-weight:600}
.lh{display:block;width:100%;max-height:45mm;object-fit:contain;margin:0 0 6px}
.top{display:flex;align-items:center;gap:8px;font-size:12px}.top img{width:44px;height:44px;object-fit:contain}
.fn,.ft{text-align:center;font-weight:800;font-size:17px;margin:4px 0}.ft{margin-bottom:8px}.sub{margin:-4px 0 8px}
table{width:100%;border-collapse:collapse;margin:0 0 -1.5px}td{border:1.5px solid #000;padding:5px 7px;vertical-align:middle;word-break:break-word}
.g{background:#f0f0f0}.c{text-align:center}.w{width:18%}.n{width:12%;text-align:center}.dg{text-align:center;width:6.5%}
.tall td{height:36px}.ids-wrap{padding:0}.ids{margin:0;border:none}.ids td{border:none;border-left:1.5px solid #000;height:34px}.ids td:first-child{border-left:none}
.fo{display:block;width:100%;max-height:28mm;object-fit:contain;margin-top:10px}.big td{height:90px;vertical-align:top}.big td.g{vertical-align:middle;width:18%}
.paper-layout{margin:0}.paper-layout>thead{display:table-header-group}.paper-layout>tfoot{display:table-footer-group}
.paper-layout>thead>tr>td,.paper-layout>tfoot>tr>td,.paper-layout>tbody>tr>td{border:0;padding:0}
.txt{line-height:2}.sm{font-size:12px;margin-top:6px;font-weight:400}
.note{font-size:12px;margin-top:6px}.dots{border-bottom:2px dotted #000;margin:22px 10%;}
</style></head><body><table class="paper-layout"><thead><tr><td>${head}</td></tr></thead><tfoot><tr><td>${foot}</td></tr></tfoot><tbody><tr><td>${o.kind === "pledge" ? form1 : o.kind === "teacher" ? form3 : form2}</td></tr></tbody></table>
<script>window.onload=()=>setTimeout(()=>window.print(),300)</script>
</body></html>`;

  printHtml(html);
}
