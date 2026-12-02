import { describe, expect, test } from 'vitest';
import { swapConflict, canConfirmSwap, canDeleteSwap, parseWarningDescription, appendAction, splitActions, type Swap } from './workflow-rules';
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
