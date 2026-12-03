import { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { Printer, Save, FileText } from 'lucide-react';
import { useSettings } from '@/hooks/use-settings';
import { useAuth } from '@/hooks/use-auth';
import { db } from '@/lib/db';
import { officialTemplates, buildOfficialBody, printDocument, EDITOR_PREVIEW_CSS } from '@/lib/official-print';
import { printHtml, downloadHtml } from '@/lib/academic-print';
import { workflowRows, putWorkflow, loadViolationWarnings } from '@/lib/workflow-store';
import { toast } from 'sonner';
export function OfficialFormsDialog({ violation }: { violation: any }) {
 const [open,setOpen]=useState(false), [id,setId]=useState('form-1');
 const editor=useRef<HTMLDivElement>(null);
 const {settings}=useSettings();
 const {profile}=useAuth();
 const qc=useQueryClient();
 const {data:stored=[]}=useQuery({queryKey:['official-forms',violation.id],queryFn:()=>workflowRows('official_form_records'),enabled:open});
 const {data:warnings=[]}=useQuery({queryKey:['warnings-print',violation.id,violation.student_id],queryFn:()=>loadViolationWarnings(violation),enabled:open});
 const {data:occurrence=1}=useQuery({
  queryKey:['violation-occurrence',violation.id,violation.student_id,violation.type_id],
  enabled:open && !!violation.student_id,
  queryFn:async()=>{
   const {data}=await db.from('violations').select('id,violation_date,type_id').eq('student_id',violation.student_id);
   return (data??[]).filter((x:any)=>x.type_id===violation.type_id && String(x.violation_date)<=String(violation.violation_date)).length || 1;
  },
 });
 const title=officialTemplates.find(t=>t.id===id)?.title || '';
 const body=buildOfficialBody(id,violation,warnings,{occurrence,supervisorName:profile?.full_name || profile?.username});
 const html=()=>printDocument(title, editor.current?.innerHTML || body,settings);
 async function save(){await putWorkflow('official_form_records',{id:crypto.randomUUID(),violation_id:violation.id,template_id:id,title,html:html(),created_at:new Date().toISOString()});await qc.invalidateQueries({queryKey:['official-forms',violation.id]});toast.success('تم حفظ التقرير');}
 return <><Button variant="outline" size="sm" onClick={()=>setOpen(true)}><FileText className="w-4 h-4 ml-1"/>النماذج الرسمية</Button><Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto"><style>{EDITOR_PREVIEW_CSS}</style><DialogHeader><DialogTitle>النماذج الرسمية (تُطبع بالترويسة والتذييل المعتمدين)</DialogTitle></DialogHeader><Select value={id} onValueChange={setId}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent>{officialTemplates.map(t=><SelectItem key={t.id} value={t.id}>{t.title}</SelectItem>)}</SelectContent></Select><div className="flex gap-2 flex-wrap"><Button onClick={()=>printHtml(html())}><Printer className="w-4 h-4 ml-1"/>طباعة</Button><Button variant="outline" onClick={save}><Save className="w-4 h-4 ml-1"/>حفظ التقرير</Button><Button variant="outline" onClick={()=>downloadHtml(html(),`${title || id}.html`)}>تنزيل التقرير</Button></div><div key={`${id}-${warnings.length}-${occurrence}-${violation.action_taken || ''}`} ref={editor} contentEditable suppressContentEditableWarning className="official-editor border rounded p-5 shadow-inner overflow-x-auto" dangerouslySetInnerHTML={{__html:body}}/>{stored.filter(r=>r.violation_id===violation.id).map(r=><div className="flex justify-between items-center border-t pt-2" key={r.id}><span>{r.title} — {new Date(r.created_at).toLocaleString('ar-QA')}</span><Button variant="outline" size="sm" onClick={()=>printHtml(r.html)}><Printer className="w-4 h-4 ml-1"/>طباعة المحفوظ</Button></div>)}</DialogContent></Dialog></>;
}
