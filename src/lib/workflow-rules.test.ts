import { describe, expect, test } from 'bun:test';
import { swapConflict, canConfirmSwap, canDeleteSwap, parseWarningDescription, appendAction, type Swap } from './workflow-rules';
const swap: Swap = { id: 'a', requester_id: 't1', partner_id: 't2', coordinator_id: 'c', date: '2026-12-01', period: 3, status: 'pending' };
describe('تبديل الحصص', () => {
 test('لا يسمح بتبديل سابق لأي طرف في الحصة نفسها', () => expect(swapConflict({...swap,id:'b'}, [swap])).not.toBe(''));
 test('لا يتعارض مع حصة مختلفة', () => expect(swapConflict({...swap,id:'b',period:4}, [swap])).toBe(''));
 test('يمنع تعارض حصة المعلم البديل', () => expect(swapConflict(swap, [], [{teacher_id:'t2',date:'2026-12-01',period:3}])).not.toBe(''));
 test('المنسق المحدد وحده يؤكد', () => {expect(canConfirmSwap(swap,'c')).toBe(true);expect(canConfirmSwap(swap,'t1')).toBe(false)});
 test('لا يحذف المؤكد إلا المشرف العام', () => {const confirmed={...swap,status:'confirmed' as const};expect(canDeleteSwap(confirmed,'t1','teacher')).toBe(false);expect(canDeleteSwap(confirmed,'c','teacher')).toBe(false);expect(canDeleteSwap(confirmed,'a','admin')).toBe(true)});
 test('صاحب الطلب يستطيع حذف الجاري', () => expect(canDeleteSwap(swap,'t1','teacher')).toBe(true));
});
test('يحفظ التنبيه بتاريخ ووقت', () => expect(parseWarningDescription('تكرار التنبيهات الشفهية (3):\n1) 2026-12-01 الساعة 10:41 — تأخر')).toEqual([{date:'2026-12-01',time:'10:41',reason:'تأخر'}]));
test('الإجراء الجديد لا يمحو السابق', () => {const result=appendAction('تنبيه شفهي','تعهد كتابي','المشرف','2026-12-01 10:45');expect(result.split('\n')).toHaveLength(2);expect(result.startsWith('تنبيه شفهي\nتعهد كتابي')).toBe(true)});
