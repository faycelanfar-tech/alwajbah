export type Swap = { id: string; requester_id: string; partner_id: string; coordinator_id: string; date: string; period: number; status: 'pending' | 'confirmed'; requester_name?: string; partner_name?: string; coordinator_name?: string; subject_id?: string; subject_name?: string; confirmed_at?: string; created_at?: string };
export function swapConflict(candidate: Swap, rows: Swap[]) {
  const people = [candidate.requester_id, candidate.partner_id];
  if (people[0] === people[1]) return 'لا يمكن التبديل مع نفسك';
  if (rows.some(r => r.id !== candidate.id && r.date === candidate.date && r.period === candidate.period && [r.requester_id, r.partner_id].some(id => people.includes(id)))) return 'يوجد تبديل سابق لأحد المعلمين في اليوم والحصة نفسيهما';
  return '';
}
export const canConfirmSwap = (swap: Swap, userId: string) => swap.status === 'pending' && swap.coordinator_id === userId;
export const canDeleteSwap = (swap: Swap, userId: string, role: string) => role === 'admin' || (swap.status === 'pending' && swap.requester_id === userId);
export type WarningRow = { id: string; student_id: string; class_id: string; teacher_id: string; student: string; date: string; time: string; reason: string; converted_id?: string };
const toLatinDigits = (s: string) => s.replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
export function parseWarningDescription(description?: string | null) {
  if (!description) return [];
  return toLatinDigits(description).split(/\r?\n/).flatMap(raw => {
    const line = raw.trim();
    const m = line.match(/^\d+[)\-.]\s*(\d{4}-\d{2}-\d{2})(?:\s*(?:الساعة\s*)?(\d{1,2}:\d{2}))?(?:\s*[—\-:]\s*(.*))?$/);
    return m && m[1] ? [{ date: m[1], time: m[2] || '', reason: (m[3] || '').trim() }] : [];
  });
}
export function splitActions(actionTaken?: string | null): string[] {
  return String(actionTaken || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
}
export function appendAction(previous: string | null | undefined, action: string, name: string, at: string) {
  return [previous?.trim(), `${action.trim()} [${name} | ${at}]`].filter(Boolean).join('\n');
}
