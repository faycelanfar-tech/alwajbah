import { parseWarningDescription, type WarningRow } from './workflow-rules';

// Local-only extension tables. Standalone registers its existing shared-file client.
export type WorkflowTable = 'lesson_swaps' | 'subject_coordinators' | 'verbal_warnings' | 'official_form_records' | 'teacher_timetable';
type Row = Record<string, any>;
declare global { interface Window { masarWorkflowClient?: { from(name: string): any } } }
export async function workflowRows<T extends Row = Row>(name: WorkflowTable): Promise<T[]> {
  if (typeof window === 'undefined') return [];
  if (window.masarWorkflowClient) {
    const { data, error } = await window.masarWorkflowClient.from(name).select('*');
    if (error) throw new Error(error.message);
    return data ?? [];
  }
  return JSON.parse(localStorage.getItem('masar.workflow.' + name) || '[]');
}
export async function putWorkflow(name: WorkflowTable, row: Row) {
  const record = { ...row, updated_at: new Date().toISOString() };
  if (window.masarWorkflowClient) {
    const { error } = await window.masarWorkflowClient.from(name).upsert(record);
    if (error) throw new Error(error.message);
  } else {
    const rows = await workflowRows(name);
    localStorage.setItem('masar.workflow.' + name, JSON.stringify([...rows.filter(r => r.id !== row.id), record]));
  }
}
export async function deleteWorkflow(name: WorkflowTable, id: string) {
  if (window.masarWorkflowClient) {
    const { error } = await window.masarWorkflowClient.from(name).delete().eq('id', id);
    if (error) throw new Error(error.message);
  } else localStorage.setItem('masar.workflow.' + name, JSON.stringify((await workflowRows(name)).filter(r => r.id !== id)));
}

export type PrintableWarning = { date: string; time: string; reason: string };

export async function loadViolationWarnings(v: any): Promise<PrintableWarning[]> {
  const out: PrintableWarning[] = [];
  const seen = new Set<string>();
  const push = (w: PrintableWarning) => {
    const k = `${w.date}|${w.time}|${w.reason}`;
    if (!seen.has(k)) { seen.add(k); out.push(w); }
  };
  try {
    const all = await workflowRows<WarningRow>('verbal_warnings');
    const linked = all.filter(w => w.converted_id && w.converted_id === v?.id);
    linked.forEach(w => push({ date: w.date || '', time: w.time || '', reason: w.reason || '' }));
    parseWarningDescription(v?.description).forEach(push);
    if (!out.length && v?.student_id) {
      all.filter(w => w.student_id === v.student_id && !w.converted_id)
        .forEach(w => push({ date: w.date || '', time: w.time || '', reason: w.reason || '' }));
    }
  } catch {
    parseWarningDescription(v?.description).forEach(push);
  }
  if (!out.length && typeof window !== 'undefined') {
    const cid = v?.students?.class_id || v?.class_id;
    const sname = v?.students?.full_name;
    if (cid && sname) {
      try {
        const legacy: any[] = JSON.parse(localStorage.getItem(`awj-warnings-${cid}`) || '[]');
        legacy.filter(w => w.student === sname).slice().reverse()
          .forEach(w => push({ date: w.date || '', time: w.time || '', reason: w.reason || '' }));
      } catch { /* ignore */ }
    }
  }
  return out;
}
