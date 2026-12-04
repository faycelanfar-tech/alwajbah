import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { db } from '@/lib/db';
import { useAuth } from '@/hooks/use-auth';
import { useSettings } from '@/hooks/use-settings';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { ArrowLeftRight, Check, Printer, Download, Trash2, Plus, RefreshCw, X, Clock } from 'lucide-react';
import { workflowRows, putWorkflow, deleteWorkflow } from '@/lib/workflow-store';
import { swapConflict, canConfirmSwap, canApprovePartner, canRejectSwap, canViewSwap, approveSwap, canDeleteSwap, type Swap } from '@/lib/workflow-rules';
import { printDocument } from '@/lib/official-print';
import { esc, printHtml, downloadHtml } from '@/lib/academic-print';
import { toast } from 'sonner';
export const Route = createFileRoute('/_app/swaps')({ component: SwapsPage, head: () => ({ meta: [
 { title: 'تبديل الحصص واعتمادها | مسار' }, { name: 'description', content: 'تبديلات حصص المعلمين وموافقة المعلم ومنسق المادة ومتابعة المشرفين الأكاديميين وشؤون الطلاب.' },
 { property: 'og:title', content: 'تبديل الحصص واعتمادها | مسار' }, { property: 'og:description', content: 'تنظيم التبديلات التبادلية واعتمادها على مرحلتين في مسار.' },
 { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' },
] }) });
const states = {
 pending: { label: 'بانتظار موافقة المعلم', style: 'bg-warning text-warning-foreground' },
 awaiting_coordinator: { label: 'بانتظار اعتماد المنسق', style: 'bg-primary text-primary-foreground' },
 confirmed: { label: 'مؤكد', style: 'bg-success text-success-foreground' },
 rejected: { label: 'مرفوض', style: 'bg-destructive text-destructive-foreground' },
};
const weekday = (d: string) => d ? new Date(d + 'T12:00:00').toLocaleDateString('ar-QA', { weekday: 'long' }) : '';
const stamp = (d?: string) => d ? new Date(d).toLocaleString('ar-QA') : '—';
function Choice({ label, value, change, options }: { label: string; value: string; change: (v: string) => void; options: { id: string; name: string }[] }) {
 return <div className="space-y-2 min-w-0"><Label>{label}</Label><Select value={value} onValueChange={change}><SelectTrigger aria-label={label} className="w-full"><SelectValue placeholder={`اختر ${label}`} /></SelectTrigger><SelectContent>{options.map(o => <SelectItem key={o.id} value={o.id}>{o.name}</SelectItem>)}</SelectContent></Select></div>;
}
function SwapsPage() {
 const { user, profile, role } = useAuth(), { settings } = useSettings(), qc = useQueryClient();
 const [date, setDate] = useState(''), [period, setPeriod] = useState(''), [classId, setClassId] = useState(''), [subject, setSubject] = useState('');
 const [partnerDate, setPartnerDate] = useState(''), [partnerPeriod, setPartnerPeriod] = useState(''), [partnerClass, setPartnerClass] = useState('');
 const [partner, setPartner] = useState(''), [targetSubject, setTargetSubject] = useState(''), [coordinator, setCoordinator] = useState('');
 const [filter, setFilter] = useState('all'), [busy, setBusy] = useState(false);
 const { data: swaps = [] } = useQuery({ queryKey: ['lesson-swaps'], queryFn: () => workflowRows<Swap>('lesson_swaps'), refetchInterval: 2000 });
 const { data: coords = [] } = useQuery({ queryKey: ['coordinators'], queryFn: () => workflowRows('subject_coordinators'), refetchInterval: 5000 });
 const { data: people = [] } = useQuery({ queryKey: ['swap-people'], queryFn: async () => { const { data, error } = await db.from('profiles_public').select('id, full_name, username'); if (error) throw error; return data ?? []; } });
 const { data: roles = [] } = useQuery({ queryKey: ['swap-roles'], queryFn: async () => (await db.from('user_roles').select('user_id, role')).data ?? [] });
 const { data: subjects = [] } = useQuery({ queryKey: ['subjects'], queryFn: async () => (await db.from('subjects').select('*')).data ?? [] });
 const { data: assignments = [] } = useQuery({ queryKey: ['teacher_subjects'], queryFn: async () => (await db.from('teacher_subjects').select('*')).data ?? [] });
 const { data: classes = [] } = useQuery({ queryKey: ['swap-classes'], queryFn: async () => (await db.from('classes').select('id, name').order('name')).data ?? [] });
 const { data: classAssignments = [] } = useQuery({ queryKey: ['swap-class-assignments'], queryFn: async () => (await db.from('teacher_classes').select('user_id, class_id')).data ?? [] });
 const mySubjects = subjects.filter(s => assignments.some(a => a.user_id === user?.id && a.subject_id === s.id));
 const myClasses = classes.filter(c => classAssignments.some(a => a.user_id === user?.id && a.class_id === c.id));
 const sourceSubject = mySubjects.length === 1 ? mySubjects[0]?.id || '' : subject;
 const sourceClass = myClasses.length === 1 ? myClasses[0]?.id || '' : classId;
 const teacherIds = new Set(roles.filter(r => r.role === 'teacher').map(r => r.user_id));
 const partners = people.filter(p => p.id && p.id !== user?.id && teacherIds.has(p.id) && assignments.some(a => a.user_id === p.id && a.subject_id === targetSubject));
 const partnerClasses = classes.filter(c => classAssignments.some(a => a.user_id === partner && a.class_id === c.id));
 const targetClass = partnerClasses.length === 1 ? partnerClasses[0]?.id || '' : partnerClass;
 const subjectCoords = coords.filter(c => c.subject_id === targetSubject);
 const targetCoordinator = subjectCoords.length === 1 ? String(subjectCoords[0]?.user_id || '') : coordinator;
 const name = (id: string) => { const p = people.find(p => p.id === id); return p?.full_name || p?.username || '—'; };
 const subjectName = (id: string) => subjects.find(s => s.id === id)?.name || '—';
 const className = (id: string) => classes.find(c => c.id === id)?.name || '—';
 const refresh = () => qc.invalidateQueries({ queryKey: ['lesson-swaps'] });
 const complete = date && period && sourceSubject && sourceClass && targetSubject && partner && partnerDate && partnerPeriod && targetClass && targetCoordinator;
 async function create() {
  if (!user || role !== 'teacher' || !complete || busy) return;
  setBusy(true);
  try {
   if (!mySubjects.some(s => s.id === sourceSubject) || !myClasses.some(c => c.id === sourceClass) || !partners.some(p => p.id === partner) || !partnerClasses.some(c => c.id === targetClass)) throw new Error('تحقق من المواد والصفوف المسندة للطرفين');
   const row: Swap = { id: crypto.randomUUID(), requester_id: user.id, partner_id: partner, coordinator_id: targetCoordinator,
    date, period: Number(period), class_id: sourceClass, class_name: className(sourceClass), subject_id: sourceSubject, subject_name: subjectName(sourceSubject),
    partner_date: partnerDate, partner_period: Number(partnerPeriod), partner_class_id: targetClass, partner_class_name: className(targetClass),
    partner_subject_id: targetSubject, partner_subject_name: subjectName(targetSubject), status: 'pending',
    requester_name: profile?.full_name || profile?.username || '', partner_name: name(partner), coordinator_name: name(targetCoordinator), created_at: new Date().toISOString() };
   const error = swapConflict(row, await workflowRows<Swap>('lesson_swaps'));
   if (error) throw new Error(error);
   if (!(await workflowRows('subject_coordinators')).some(c => c.user_id === targetCoordinator && c.subject_id === targetSubject)) throw new Error('اختر منسق المادة المبدل معها المعتمد');
   await putWorkflow('lesson_swaps', row); await refresh(); toast.success('أُرسل الطلب للمعلم المبدل معه للموافقة');
   setPartner(''); setPartnerClass(''); setPartnerDate(''); setPartnerPeriod('');
  } catch (e) { toast.error(e instanceof Error ? e.message : 'تعذر حفظ التبديل'); } finally { setBusy(false); }
 }
 async function respond(s: Swap, reject = false) {
  if (!user || busy) return;
  setBusy(true);
  try {
   const fresh = await workflowRows<Swap>('lesson_swaps'), current = fresh.find(r => r.id === s.id);
   if (!current || current.status !== s.status) throw new Error('تغيرت حالة الطلب، حدّث القائمة');
   if (canConfirmSwap(current, user.id) && !(await workflowRows('subject_coordinators')).some(c => c.user_id === user.id && c.subject_id === (current.partner_subject_id || current.subject_id))) throw new Error('لم تعد مسنداً كمنسق لهذه المادة');
   let next: Swap;
   if (reject) {
    if (!canRejectSwap(current, user.id)) throw new Error('لا تملك صلاحية رفض الطلب');
    next = { ...current, status: 'rejected', rejected_by: user.id, rejected_at: new Date().toISOString() };
   } else {
    const error = swapConflict(current, fresh); if (error) throw new Error(error);
    next = approveSwap(current, user.id, new Date().toISOString());
   }
   await putWorkflow('lesson_swaps', next); await refresh(); toast.success(reject ? 'تم رفض الطلب' : next.status === 'confirmed' ? 'تم تأكيد التبديل' : 'تمت موافقة المعلم، بانتظار اعتماد المنسق');
  } catch (e) { toast.error(e instanceof Error ? e.message : 'تعذر تحديث الطلب'); } finally { setBusy(false); }
 }
 async function remove(s: Swap) {
  if (!user || busy || !window.confirm('حذف هذا التبديل؟')) return;
  setBusy(true);
  try {
   const current = (await workflowRows<Swap>('lesson_swaps')).find(r => r.id === s.id);
   if (!current || !canDeleteSwap(current, user.id, role || '')) throw new Error('لا يمكن حذف التبديل المؤكد إلا بواسطة المشرف العام');
   await deleteWorkflow('lesson_swaps', s.id); await refresh();
  } catch (e) { toast.error(e instanceof Error ? e.message : 'تعذر الحذف'); } finally { setBusy(false); }
 }
 function document(s: Swap) {
  const fields = [
   ['طالب التبديل', s.requester_name || name(s.requester_id)], ['مادته', s.subject_name || '—'], ['صفه وشعبته', s.class_name || '—'], ['تاريخ حصته', `${weekday(s.date)} — ${s.date}`], ['حصته', String(s.period)],
   ['المعلم المبدل معه', s.partner_name || name(s.partner_id)], ['المادة المقابلة', s.partner_subject_name || s.subject_name || '—'], ['الصف والشعبة المقابلة', s.partner_class_name || '—'],
   ['تاريخ الحصة المقابلة', `${weekday(s.partner_date || s.date)} — ${s.partner_date || s.date}`], ['الحصة المقابلة', String(s.partner_period || s.period)],
   ['منسق المادة المبدل معها', s.coordinator_name || name(s.coordinator_id)], ['الحالة', states[s.status].label],
   ['موافقة المعلم', s.partner_approved_at ? `${s.partner_name || name(s.partner_id)} — ${stamp(s.partner_approved_at)}` : '—'],
   ['اعتماد المنسق', s.confirmed_at ? `${s.coordinator_name || name(s.coordinator_id)} — ${stamp(s.confirmed_at)}` : '—'],
  ];
  return printDocument('تبديل حصة', `<h2>نموذج تبديل حصتين</h2><table>${fields.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</table><table><tr><th>توقيع طالب التبديل</th><th>توقيع المعلم الآخر</th><th>اعتماد منسق المادة</th></tr><tr class="signature"><td></td><td></td><td></td></tr></table>`, settings);
 }
 const visible = swaps.filter(s => user && canViewSwap(s, user.id, role || '', coords as { user_id: string; subject_id: string }[]) && (filter === 'all' || s.status === filter)).sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
 const periods = [1, 2, 3, 4, 5, 6, 7].map(p => ({ id: String(p), name: `الحصة ${p}` }));
 return <div className="space-y-6 min-w-0">
  <div className="flex items-center justify-between gap-3"><h1 className="text-2xl font-bold flex items-center gap-2"><ArrowLeftRight />تبديل الحصص</h1><Button variant="outline" size="icon" aria-label="تحديث التبديلات" onClick={refresh}><RefreshCw className="size-4" /></Button></div>
  {role === 'teacher' && <section className="border-b pb-6 space-y-5">
   <div><h2 className="text-lg font-bold">طلب تبديل جديد</h2><p className="text-sm mt-1">طالب التبديل: <strong>{profile?.full_name || profile?.username}</strong></p></div>
   <div className="grid lg:grid-cols-2 gap-6">
    <div className="space-y-3"><h3 className="font-semibold border-b pb-2">حصة طالب التبديل</h3><div className="grid sm:grid-cols-2 gap-3">
     {mySubjects.length === 1 ? <div><Label>المادة</Label><p className="py-2 font-medium">{subjectName(sourceSubject)}</p></div> : <Choice label="المادة الأصلية" value={subject} change={setSubject} options={mySubjects} />}
     {myClasses.length === 1 ? <div><Label>الصف والشعبة</Label><p className="py-2 font-medium">{className(sourceClass)}</p></div> : <Choice label="الصف والشعبة الأصلية" value={classId} change={setClassId} options={myClasses} />}
     <div className="space-y-2"><Label htmlFor="swap-date">تاريخ الحصة {weekday(date)}</Label><Input id="swap-date" aria-label="تاريخ الحصة الأصلية" type="date" value={date} onChange={e => setDate(e.target.value)} /></div>
     <Choice label="الحصة الأصلية" value={period} change={setPeriod} options={periods} />
    </div></div>
    <div className="space-y-3"><h3 className="font-semibold border-b pb-2">الحصة المبدل معها</h3><div className="grid sm:grid-cols-2 gap-3">
     <Choice label="المادة المبدل معها" value={targetSubject} change={v => { setTargetSubject(v); setPartner(''); setPartnerClass(''); setCoordinator(''); }} options={subjects} />
     <Choice label="المعلم المبدل معه" value={partner} change={v => { setPartner(v); setPartnerClass(''); }} options={partners.map(p => ({ id: String(p.id), name: p.full_name || p.username || '—' }))} />
     {partnerClasses.length === 1 ? <div><Label>الصف والشعبة المقابلة</Label><p className="py-2 font-medium">{className(targetClass)}</p></div> : <Choice label="الصف والشعبة المقابلة" value={partnerClass} change={setPartnerClass} options={partnerClasses} />}
     <div className="space-y-2"><Label htmlFor="swap-partner-date">تاريخ الحصة المقابلة {weekday(partnerDate)}</Label><Input id="swap-partner-date" aria-label="تاريخ الحصة المقابلة" type="date" value={partnerDate} onChange={e => setPartnerDate(e.target.value)} /></div>
     <Choice label="الحصة المقابلة" value={partnerPeriod} change={setPartnerPeriod} options={periods} />
     {subjectCoords.length === 1 ? <div><Label>منسق المادة المبدل معها</Label><p className="py-2 font-medium">{name(targetCoordinator)}</p></div> : <Choice label="منسق المادة المبدل معها" value={coordinator} change={setCoordinator} options={subjectCoords.map(c => ({ id: String(c.user_id), name: name(String(c.user_id)) }))} />}
    </div>{targetSubject && !subjectCoords.length && <p className="text-destructive text-sm">لم يُسند منسق لهذه المادة بعد</p>}</div>
   </div>
   {!mySubjects.length || !myClasses.length ? <p className="text-destructive text-sm">يلزم إسناد مادة وصف إلى حسابك لإضافة تبديل</p> : null}
   <Button disabled={busy || !complete} onClick={create}><Plus className="size-4 ml-1" />إرسال طلب التبديل</Button>
  </section>}
  <Choice label="حالة التبديل" value={filter} change={setFilter} options={[{ id: 'all', name: 'كل التبديلات' }, ...Object.entries(states).map(([id, s]) => ({ id, name: s.label }))]} />
  <div className="overflow-x-auto border rounded-lg"><table className="w-full min-w-[940px] text-sm text-right"><thead className="bg-muted"><tr>{['طالب التبديل وحصته', 'المعلم المبدل معه وحصته', 'منسقا المادتين', 'الحالة والموافقات', 'الإجراءات'].map(h => <th key={h} className="p-4 font-semibold">{h}</th>)}</tr></thead><tbody>
   {visible.map(s => <tr key={s.id} className="border-t align-top hover:bg-muted/40">
    <td className="p-4 space-y-1"><p className="font-bold">{s.requester_name || name(s.requester_id)}</p><p>{s.subject_name || '—'} · {s.class_name || '—'}</p><p>{weekday(s.date)} <span dir="ltr">{s.date}</span></p><Badge variant="outline">الحصة {s.period}</Badge></td>
    <td className="p-4 space-y-1"><p className="font-bold">{s.partner_name || name(s.partner_id)}</p><p>{s.partner_subject_name || s.subject_name || '—'} · {s.partner_class_name || '—'}</p><p>{weekday(s.partner_date || s.date)} <span dir="ltr">{s.partner_date || s.date}</span></p><Badge variant="outline">الحصة {s.partner_period || s.period}</Badge></td>
    <td className="p-4 space-y-2"><p>{s.subject_name}: {coords.filter(c => c.subject_id === s.subject_id).map(c => name(String(c.user_id))).join('، ') || '—'}</p><p>{s.partner_subject_name || s.subject_name}: {s.coordinator_name || name(s.coordinator_id)}</p></td>
    <td className="p-4 space-y-2"><Badge className={`${states[s.status].style} whitespace-normal leading-6 rounded-md px-3 py-1 border-transparent`}>{states[s.status].label}</Badge>
     <p className="flex gap-1 items-center">{s.partner_approved_at ? <Check className="size-4 text-success shrink-0" /> : <Clock className="size-4 shrink-0 text-muted-foreground" />}موافقة المعلم</p>{s.partner_approved_at && <p className="text-xs text-muted-foreground">{stamp(s.partner_approved_at)}</p>}
     <p className="flex gap-1 items-center">{s.status === 'confirmed' ? <Check className="size-4 text-success shrink-0" /> : <Clock className="size-4 shrink-0 text-muted-foreground" />}اعتماد المنسق</p>{s.confirmed_at && <p className="text-xs text-muted-foreground">{stamp(s.confirmed_at)}</p>}
     {s.rejected_at && <p className="text-xs text-muted-foreground">رفض بواسطة {name(s.rejected_by || '')} · {stamp(s.rejected_at)}</p>}
    </td>
    <td className="p-4"><div className="flex gap-2 flex-wrap max-w-60">
     {user && (canApprovePartner(s, user.id) || canConfirmSwap(s, user.id)) && <Button disabled={busy} onClick={() => respond(s)}><Check className="size-4 ml-1" />{canApprovePartner(s, user.id) ? 'موافقة على التبديل' : 'اعتماد نهائي'}</Button>}
     {user && canRejectSwap(s, user.id) && <Button disabled={busy} variant="outline" onClick={() => respond(s, true)}><X className="size-4 ml-1" />رفض</Button>}
     <Button variant="outline" size="icon" aria-label="طباعة التبديل" title="طباعة التبديل" onClick={() => printHtml(document(s))}><Printer className="size-4" /></Button>
     <Button variant="outline" size="icon" aria-label="حفظ التبديل" title="حفظ التبديل" onClick={() => downloadHtml(document(s), 'تبديل-' + s.date + '.html')}><Download className="size-4" /></Button>
     {user && canDeleteSwap(s, user.id, role || '') && <Button disabled={busy} variant="ghost" size="icon" aria-label="حذف التبديل" title="حذف التبديل" onClick={() => remove(s)}><Trash2 className="size-4 text-destructive" /></Button>}
    </div></td>
   </tr>)}
   {!visible.length && <tr><td colSpan={5} className="text-center text-muted-foreground py-12">لا توجد تبديلات</td></tr>}
  </tbody></table></div>
 </div>;
}
