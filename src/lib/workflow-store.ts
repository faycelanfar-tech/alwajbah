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
