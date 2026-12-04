export type Swap = {
 id: string; requester_id: string; partner_id: string; coordinator_id: string;
 date: string; period: number; status: 'pending' | 'awaiting_coordinator' | 'confirmed' | 'rejected';
 requester_name?: string; partner_name?: string; coordinator_name?: string;
 subject_id?: string; subject_name?: string; class_id?: string; class_name?: string;
 partner_subject_id?: string; partner_subject_name?: string; partner_class_id?: string; partner_class_name?: string;
 partner_date?: string; partner_period?: number; requester_coordinator_id?: string;
 partner_approved_at?: string; partner_approved_by?: string;
 confirmed_at?: string; confirmed_by?: string; rejected_at?: string; rejected_by?: string; created_at?: string;
};
export type Coordinator = { user_id: string; subject_id: string };
const slots = (s: Swap) => [{ date: s.date, period: s.period }, { date: s.partner_date || s.date, period: s.partner_period || s.period }];
export function swapConflict(candidate: Swap, rows: Swap[]) {
 const people = [candidate.requester_id, candidate.partner_id];
 if (people[0] === people[1]) return 'لا يمكن التبديل مع نفسك';
 if (rows.some(r => r.id !== candidate.id && r.status !== 'rejected' &&
   [r.requester_id, r.partner_id].some(id => people.includes(id)) &&
   slots(r).some(a => slots(candidate).some(b => a.date === b.date && a.period === b.period))))
   return 'يوجد تبديل سابق لأحد المعلمين في اليوم والحصة نفسيهما';
 return '';
}
export const canApprovePartner = (s: Swap, uid: string) => s.status === 'pending' && s.partner_id === uid;
export const canConfirmSwap = (s: Swap, uid: string) => s.status === 'awaiting_coordinator' && Boolean(s.partner_approved_at) && s.coordinator_id === uid;
export const canRejectSwap = (s: Swap, uid: string) => canApprovePartner(s, uid) || canConfirmSwap(s, uid);
export const canDeleteSwap = (s: Swap, uid: string, role: string) => role === 'admin' || (s.status !== 'confirmed' && s.requester_id === uid);
export function canViewSwap(s: Swap, uid: string, role: string, coords: Coordinator[]) {
 return ['admin', 'academic_deputy', 'student_affairs'].includes(role) ||
  [s.requester_id, s.partner_id, s.coordinator_id, s.requester_coordinator_id].includes(uid) ||
  coords.some(c => c.user_id === uid && [s.subject_id, s.partner_subject_id].includes(c.subject_id));
}
export function approveSwap(s: Swap, uid: string, at: string): Swap {
 if (canApprovePartner(s, uid)) return { ...s, status: 'awaiting_coordinator', partner_approved_by: uid, partner_approved_at: at };
 if (canConfirmSwap(s, uid)) return { ...s, status: 'confirmed', confirmed_by: uid, confirmed_at: at };
 throw new Error('لا تملك صلاحية الموافقة في المرحلة الحالية');
}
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
