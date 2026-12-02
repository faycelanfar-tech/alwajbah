import { useQuery, useQueryClient } from '@tanstack/react-query';
import { workflowRows, putWorkflow, deleteWorkflow } from '@/lib/workflow-store';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/hooks/use-auth';
import { toast } from 'sonner';
export function CoordinatorAssignment({userId,subjects}:{userId:string;subjects:any[]}) {
 const {role}=useAuth(), qc=useQueryClient();
 const {data:rows=[]}=useQuery({queryKey:['coordinators'],queryFn:()=>workflowRows('subject_coordinators')});
 if(role!=='admin')return null;
 const assigned = subjects.filter(s => rows.some(r => r.user_id === userId && r.subject_id === s.id));
 async function toggle(subjectId:string,checked:boolean){
  try {const id=`${userId}-${subjectId}`;if(checked)await putWorkflow('subject_coordinators',{id,user_id:userId,subject_id:subjectId});else await deleteWorkflow('subject_coordinators',id);await qc.invalidateQueries({queryKey:['coordinators']});toast.success('تم تحديث صفة المنسق')}catch{toast.error('تعذر الحفظ')}
 }
 return <div className="space-y-2 border-t pt-2"><div className="flex items-center gap-2 flex-wrap"><p className="text-sm font-medium">صفة منسق مادة</p>{assigned.map(s=><Badge key={s.id} variant="secondary">منسق: {s.name}</Badge>)}</div><div className="flex gap-3 flex-wrap">{subjects.map(s=><label key={s.id} className="flex items-center gap-2 text-xs"><Checkbox checked={rows.some(r=>r.user_id===userId&&r.subject_id===s.id)} onCheckedChange={v=>toggle(s.id,v===true)}/>{s.name}</label>)}</div></div>;
}
