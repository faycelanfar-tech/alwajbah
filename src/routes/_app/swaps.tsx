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
import { ArrowLeftRight, Check, Printer, Download, Trash2, Plus, RefreshCw } from 'lucide-react';
import { workflowRows, putWorkflow, deleteWorkflow } from '@/lib/workflow-store';
import { swapConflict, canConfirmSwap, canDeleteSwap, type Swap } from '@/lib/workflow-rules';
import { printDocument } from '@/lib/official-print';
import { esc, printHtml, downloadHtml } from '@/lib/academic-print';
import { toast } from 'sonner';
export const Route=createFileRoute('/_app/swaps')({component:SwapsPage,head:()=>({meta:[{title:'تبديل الحصص | مسار'},{name:'description',content:'طلبات تبديل حصص المعلمين واعتماد منسق المادة ومتابعة التعارضات.'},{property:'og:title',content:'تبديل الحصص | مسار'},{property:'og:description',content:'تنظيم تبديل الحصص واعتمادها في نظام مسار.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary'}]})});
function SwapsPage(){
 const {user,profile,role}=useAuth(),{settings}=useSettings(),qc=useQueryClient();
 const [date,setDate]=useState(''),[period,setPeriod]=useState(''),[partner,setPartner]=useState(''),[coordinator,setCoordinator]=useState(''),[subject,setSubject]=useState(''),[filter,setFilter]=useState('all'),[busy,setBusy]=useState(false);
 const {data:swaps=[]}=useQuery({queryKey:['lesson-swaps'],queryFn:()=>workflowRows<Swap>('lesson_swaps'),refetchInterval:2000});
 const {data:coords=[]}=useQuery({queryKey:['coordinators'],queryFn:()=>workflowRows('subject_coordinators'),refetchInterval:5000});
 const {data:people=[]}=useQuery({queryKey:['swap-people'],queryFn:async()=>{const {data,error}=await db.from('profiles_public').select('id, full_name, username');if(error)throw error;return data ?? []}});
 const {data:roles=[]}=useQuery({queryKey:['swap-roles'],queryFn:async()=>(await db.from('user_roles').select('user_id, role')).data ?? []});
 const {data:subjects=[]}=useQuery({queryKey:['subjects'],queryFn:async()=>(await db.from('subjects').select('*')).data ?? []});
 const {data:assignments=[]}=useQuery({queryKey:['teacher_subjects'],queryFn:async()=>(await db.from('teacher_subjects').select('*')).data ?? []});
 const assignedSubjects=subjects.filter(s=>assignments.some(a=>a.user_id===user?.id&&a.subject_id===s.id));
 const mySubjects=role==='admin'||!assignedSubjects.length?subjects:assignedSubjects;
 const teacherRoleIds=new Set(roles.filter((r:any)=>r.role==='teacher').map((r:any)=>r.user_id));
 const partners=people.filter((p): p is typeof p & { id: string } => Boolean(p.id && p.id!==user?.id&&(teacherRoleIds.size?teacherRoleIds.has(p.id)||assignments.some(a=>a.user_id===p.id):true)));
 const subjectCoords=coords.filter(c=>c.subject_id===subject);
 const weekday=(d:string)=>d?new Date(d+'T12:00:00').toLocaleDateString('ar-QA',{weekday:'long'}):'';
 const name=(id:string)=>{const p=people.find(p=>p.id===id);return p?.full_name||p?.username||'—'};
 const refresh=()=>qc.invalidateQueries({queryKey:['lesson-swaps']});
 async function create(){
  if(!user||!date||!period||!partner||!coordinator||!subject)return;
  setBusy(true);
  try{
   const subjName=subjects.find(s=>s.id===subject)?.name || '';
   const row:Swap={id:crypto.randomUUID(),requester_id:user.id,partner_id:partner,coordinator_id:coordinator,date,period:Number(period),status:'pending',requester_name:profile?.full_name||profile?.username||'',partner_name:name(partner),coordinator_name:name(coordinator),subject_id:subject,subject_name:subjName,created_at:new Date().toISOString()};
   const error=swapConflict(row,await workflowRows<Swap>('lesson_swaps'));
   if(error)throw new Error(error);
   if(!(await workflowRows('subject_coordinators')).some(c=>c.user_id===coordinator&&c.subject_id===subject))throw new Error('اختر منسق المادة المعتمد');
   await putWorkflow('lesson_swaps',row);await refresh();toast.success('تم حفظ طلب التبديل بحالة جاري');setPartner('');setCoordinator('');
  }catch(e){toast.error(e instanceof Error?e.message:'تعذر حفظ التبديل')}finally{setBusy(false)}
 }
 async function confirm(s:Swap){if(!user||!canConfirmSwap(s,user.id))return;try{const fresh=await workflowRows<Swap>('lesson_swaps');const current=fresh.find(r=>r.id===s.id);if(!current||current.status!=='pending')throw new Error('تغيرت حالة الطلب، حدّث القائمة');const error=swapConflict(current,fresh);if(error)throw new Error(error);await putWorkflow('lesson_swaps',{...current,status:'confirmed',confirmed_at:new Date().toISOString()});await refresh();toast.success('تم تأكيد التبديل')}catch(e){toast.error(e instanceof Error?e.message:'تعذر التأكيد')}}
 async function remove(s:Swap){if(!user)return;const current=(await workflowRows<Swap>('lesson_swaps')).find(r=>r.id===s.id);if(!current||!canDeleteSwap(current,user.id,role||''))return;if(!window.confirm('حذف هذا التبديل؟'))return;await deleteWorkflow('lesson_swaps',s.id);await refresh()}
 function document(s:Swap){return printDocument('تبديل حصة',`<h2>نموذج تبديل حصة</h2><table>${[['طالب التبديل',s.requester_name||name(s.requester_id)],['المعلم الآخر',s.partner_name||name(s.partner_id)],['المادة',s.subject_name||'—'],['اليوم والتاريخ',`${weekday(s.date)} — ${s.date}`],['الحصة',`الحصة ${s.period}`],['منسق المادة',s.coordinator_name||name(s.coordinator_id)],['الحالة',s.status==='confirmed'?'مؤكد':'جاري'],['تاريخ التأكيد',s.confirmed_at?new Date(s.confirmed_at).toLocaleString('ar-QA'):'—']].map(([k,v])=>`<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</table><table><tr><th>توقيع طالب التبديل</th><th>توقيع المعلم الآخر</th><th>اعتماد منسق المادة</th></tr><tr class="signature"><td></td><td></td><td></td></tr></table>`,settings)}
 const visible=swaps.filter(s=>(role==='admin'||s.requester_id===user?.id||s.partner_id===user?.id||s.coordinator_id===user?.id)&&(filter==='all'||s.status===filter));
 return <div className="space-y-6"><div className="flex items-center justify-between gap-3"><h1 className="text-2xl font-bold flex items-center gap-2"><ArrowLeftRight/>تبديل الحصص</h1><Button variant="outline" size="icon" aria-label="تحديث التبديلات" onClick={refresh}><RefreshCw className="w-4 h-4"/></Button></div><section className="border-b pb-6 space-y-4"><p className="font-medium">طالب التبديل: {profile?.full_name||profile?.username}</p><div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3"><div className="space-y-2"><Label>اليوم والتاريخ {date?`(${weekday(date)})`:''}</Label><Input type="date" value={date} onChange={e=>setDate(e.target.value)}/></div><div className="space-y-2"><Label>الحصة</Label><Select value={period} onValueChange={setPeriod}><SelectTrigger><SelectValue placeholder="اختر الحصة"/></SelectTrigger><SelectContent>{[1,2,3,4,5,6,7].map(p=><SelectItem key={p} value={String(p)}>الحصة {p}</SelectItem>)}</SelectContent></Select></div><div className="space-y-2"><Label>المادة</Label><Select value={subject} onValueChange={s=>{setSubject(s);setCoordinator('')}}><SelectTrigger><SelectValue placeholder="اختر المادة"/></SelectTrigger><SelectContent>{mySubjects.map(s=><SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent></Select></div><div className="space-y-2"><Label>المعلم الآخر</Label><Select value={partner} onValueChange={setPartner}><SelectTrigger><SelectValue placeholder="اختر المعلم"/></SelectTrigger><SelectContent>{partners.map(p=><SelectItem key={p.id} value={p.id}>{p.full_name||p.username}</SelectItem>)}</SelectContent></Select></div><div className="space-y-2"><Label>منسق المادة</Label><Select value={coordinator} onValueChange={setCoordinator}><SelectTrigger><SelectValue placeholder={subject&&!subjectCoords.length?'لا يوجد منسق لهذه المادة بعد':'اختر المنسق'}/></SelectTrigger><SelectContent>{subjectCoords.map(c=><SelectItem key={c.id} value={c.user_id}>{name(c.user_id)}</SelectItem>)}</SelectContent></Select></div></div><Button disabled={busy||!date||!period||!partner||!coordinator||!subject} onClick={create}><Plus className="w-4 h-4 ml-1"/>حفظ طلب التبديل</Button></section><Select value={filter} onValueChange={setFilter}><SelectTrigger className="w-48"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="all">كل التبديلات</SelectItem><SelectItem value="pending">جاري</SelectItem><SelectItem value="confirmed">مؤكد</SelectItem></SelectContent></Select><div className="space-y-3">{visible.map(s=><article key={s.id} className="border rounded-lg p-4 space-y-3"><div className="flex justify-between gap-2 flex-wrap"><h2 className="font-bold">طالب التبديل: {s.requester_name||name(s.requester_id)} ↔ {s.partner_name||name(s.partner_id)}</h2><Badge variant={s.status==='confirmed'?'default':'secondary'}>{s.status==='confirmed'?'مؤكد':'جاري'}</Badge></div><p className="text-sm text-muted-foreground">{weekday(s.date)} {s.date} — الحصة {s.period}{s.subject_name?` — ${s.subject_name}`:''} — المنسق: {s.coordinator_name||name(s.coordinator_id)}</p><div className="flex gap-2 flex-wrap">{user&&canConfirmSwap(s,user.id)&&<Button onClick={()=>confirm(s)}><Check className="w-4 h-4 ml-1"/>تأكيد التبديل</Button>}<Button variant="outline" onClick={()=>printHtml(document(s))}><Printer className="w-4 h-4 ml-1"/>طباعة</Button><Button variant="outline" onClick={()=>downloadHtml(document(s),'تبديل-'+s.date+'.html')}><Download className="w-4 h-4 ml-1"/>تنزيل</Button>{user&&canDeleteSwap(s,user.id,role||'')&&<Button variant="ghost" aria-label="حذف التبديل" onClick={()=>remove(s)}><Trash2 className="w-4 h-4 text-destructive"/></Button>}</div></article>)}{!visible.length&&<p className="text-muted-foreground py-8 text-center">لا توجد تبديلات</p>}</div></div>;
}
