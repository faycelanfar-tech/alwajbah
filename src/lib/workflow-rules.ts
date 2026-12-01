export type Swap = { id: string; requester_id: string; partner_id: string; coordinator_id: string; date: string; period: number; status: 'pending' | 'confirmed'; requester_name?: string; partner_name?: string; coordinator_name?: string; confirmed_at?: string; created_at?: string };
export function swapConflict(candidate: Swap, rows: Swap[], lessons: { teacher_id: string; date?: string; weekday?: number; period: number }[] = []) {
  const people = [candidate.requester_id, candidate.partner_id];
  if (people[0] === people[1]) return 'لا يمكن التبديل مع نفسك';
  if (rows.some(r => r.id !== candidate.id && r.date === candidate.date && r.period === candidate.period && [r.requester_id, r.partner_id].some(id => people.includes(id)))) return 'يوجد تبديل سابق لأحد المعلمين في اليوم والحصة نفسيهما';
  if (lessons.some(l => l.teacher_id === candidate.partner_id && l.period === candidate.period && (l.date === candidate.date || l.weekday === new Date(candidate.date + 'T12:00:00').getDay()))) return 'المعلم البديل لديه حصة أخرى في هذا الموعد';
  return '';
}
export const canConfirmSwap = (swap: Swap, userId: string) => swap.status === 'pending' && swap.coordinator_id === userId;
export const canDeleteSwap = (swap: Swap, userId: string, role: string) => role === 'admin' || (swap.status === 'pending' && swap.requester_id === userId);
export type WarningRow = { id: string; student_id: string; class_id: string; teacher_id: string; student: string; date: string; time: string; reason: string; converted_id?: string };
export function parseWarningDescription(description?: string | null) {
  if (!description?.includes('تكرار التنبيهات الشفهية')) return [];
  return description.split('\n').slice(1).flatMap(line => {
    const m = line.match(/^\d+\)\s+(\d{4}-\d{2}-\d{2})(?:\s+الساعة\s+([\d:]+))?(?:\s+—\s+(.*))?$/);
    return m ? [{ date: m[1], time: m[2] || '', reason: m[3] || '' }] : [];
  });
}
export function appendAction(previous: string | null | undefined, action: string, name: string, at: string) {
  return [previous?.trim(), `${action.trim()} [${name} | ${at}]`].filter(Boolean).join('\n');
}
