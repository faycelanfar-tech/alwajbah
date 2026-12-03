import { describe, expect, test } from 'vitest';
import { swapConflict, canConfirmSwap, canDeleteSwap, parseWarningDescription, appendAction, splitActions, type Swap } from './workflow-rules';
import { officialTemplates, buildOfficialBody, printDocument } from './official-print';
const swap: Swap = { id: 'a', requester_id: 't1', partner_id: 't2', coordinator_id: 'c', date: '2026-12-01', period: 3, status: 'pending' };
describe('تبديل الحصص', () => {
 test('لا يسمح بتبديل سابق لأي طرف في الحصة نفسها', () => expect(swapConflict({...swap,id:'b'}, [swap])).not.toBe(''));
 test('لا يسمح بتبديل معلم طرف في تبديل سابق مع معلم ثالث في الحصة نفسها', () => expect(swapConflict({...swap,id:'b',requester_id:'t3',partner_id:'t2'}, [swap])).not.toBe(''));
 test('لا يتعارض مع حصة مختلفة', () => expect(swapConflict({...swap,id:'b',period:4}, [swap])).toBe(''));
 test('يمنع التبديل مع النفس', () => expect(swapConflict({...swap,id:'b',partner_id:'t1'}, [])).not.toBe(''));
 test('المنسق المحدد وحده يؤكد', () => {expect(canConfirmSwap(swap,'c')).toBe(true);expect(canConfirmSwap(swap,'t1')).toBe(false)});
 test('لا يحذف المؤكد إلا المشرف العام', () => {const confirmed={...swap,status:'confirmed' as const};expect(canDeleteSwap(confirmed,'t1','teacher')).toBe(false);expect(canDeleteSwap(confirmed,'c','teacher')).toBe(false);expect(canDeleteSwap(confirmed,'a','admin')).toBe(true)});
 test('صاحب الطلب يستطيع حذف الجاري', () => expect(canDeleteSwap(swap,'t1','teacher')).toBe(true));
});
test('يحفظ التنبيه بتاريخ ووقت', () => expect(parseWarningDescription('تكرار التنبيهات الشفهية (3):\n1) 2026-12-01 الساعة 10:41 — تأخر')).toEqual([{date:'2026-12-01',time:'10:41',reason:'تأخر'}]));
test('الإجراء الجديد لا يمحو السابق ويحافظ على الملاحظات', () => {
 const first = appendAction(null, 'اتصال بولي الأمر — تم التواصل', 'المشرف', '2026-12-01 10:40');
 const second = appendAction(first, 'تعهد كتابي', 'المشرف', '2026-12-01 10:45');
 const list = splitActions(second);
 expect(list).toHaveLength(2);
 expect(list[0]).toContain('اتصال بولي الأمر — تم التواصل');
 expect(list[1]).toContain('تعهد كتابي');
});

describe('النماذج الرسمية وتنسيق البيانات', () => {
 const sampleViolation = {
  id: 'v1',
  violation_date: '2026-12-03',
  period: 4,
  description: 'عدم الالتزام بالنظام داخل الصف',
  action_taken: appendAction(appendAction(null, 'تنبيه شفهي', 'سالم', '2026-12-03 08:10'), 'اتصال بولي الأمر', 'سالم', '2026-12-03 09:00'),
  students: { full_name: '"تميم مفلح سالم القحطاني', student_number: '31663403869"', classes: { name: 'سادس 4' } },
  violation_types: { name: 'إثارة الفوضى', severity: 'الثانية' },
  profiles: { full_name: 'أحمد العلي' },
 };
 const warnings = [{ date: '2026-12-01', time: '09:15', reason: 'التحدث أثناء الشرح' }];

 test('يملأ اسم الطالب والصف والشعبة والرقم الشخصي دون ترك رموز فارغة في جميع النماذج الـ 21', () => {
  expect(officialTemplates).toHaveLength(21);
  for (const t of officialTemplates) {
   const html = buildOfficialBody(t.id, sampleViolation, warnings, { occurrence: 2, supervisorName: 'سالم المري' });
   expect(html).not.toMatch(/\{\{[^}]+\}\}/);
   expect(html).toContain('تميم مفلح سالم القحطاني');
   expect(html).not.toContain('"تميم');
   expect(html).toContain('سادس');
   expect(html).toContain('4');
   expect(html).toContain('تنبيه شفهي');
   expect(html).toContain('اتصال بولي الأمر');
   expect(html).toContain('التحدث أثناء الشرح');
  }
 });

 test('يعرض الرقم الشخصي 11 خانة مرتبة من اليسار إلى اليمين دون علامات تنصيص', () => {
  const formsWithId = ['form-1', 'form-2', 'form-3', 'form-4', 'form-5', 'form-8', 'absence-9', 'absence-21'];
  for (const id of formsWithId) {
   const html = buildOfficialBody(id, sampleViolation, warnings, { occurrence: 2 });
   expect(html).toContain('<table class="ids" dir="ltr"><tr><td>3</td><td>1</td><td>6</td><td>6</td><td>3</td><td>4</td><td>0</td><td>3</td><td>8</td><td>6</td><td>9</td></tr></table>');
  }
 });

 test('يطبع الترويسة والتذييل المعتمدين فقط دون هوية المدرسة عند تعطيل إظهار الهوية', () => {
  const body = buildOfficialBody('form-1', sampleViolation, warnings, { occurrence: 2 });
  const doc = printDocument('تعهد طالب', body, {
   letterhead_url: 'https://example.com/head.png',
   footer_url: 'https://example.com/foot.png',
   school_name: 'مدرسة الوجبة الابتدائية',
   print_show_identity: false,
  });
  expect(doc).toContain('https://example.com/head.png');
  expect(doc).toContain('https://example.com/foot.png');
  expect(doc).not.toContain('مدرسة الوجبة الابتدائية');
 });
});
