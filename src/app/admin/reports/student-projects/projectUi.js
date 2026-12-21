"use client";
import {useState} from 'react';
import s from './projects.module.css';
export const num=value=>typeof value==='number'&&Number.isFinite(value)?Number(value.toFixed(2)).toString():'—';
const width=value=>typeof value==='number'&&Number.isFinite(value)?Math.min(100,Math.max(0,value)):0;
// Which course the register opens on and how the picker is grouped: offerings that already have projects come first,
// then courses whose name says project or dissertation, then the rest.
const projectName=name=>/project|dissertation/i.test(name||'');
export function courseGroups(courses){
  const bySemester=(a,b)=>(a.semester??99)-(b.semester??99);
  return [['With projects',courses.filter(c=>c.projects>0).sort(bySemester)],
    ['Project courses',courses.filter(c=>!(c.projects>0)&&projectName(c.name)).sort(bySemester)],
    ['Other courses',courses.filter(c=>!(c.projects>0)&&!projectName(c.name))]].filter(([,list])=>list.length);
}
export const defaultCourse=courses=>courseGroups(courses)[0]?.[1][0]?.id||'';
export const statusLabel={allocated:'Allocated · rubric needed',in_progress:'Assessment in progress',evaluated:'Fully evaluated'};
const newId=()=>Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)),value=>value.toString(16).padStart(2,'0')).join('');
const identity=mark=>`${mark.student_id}|${mark.milestone_id}|${mark.criterion_id}`;

export function projectPayload(form,context){
 const allowed=new Set(form.milestones.flatMap(m=>m.criteria.flatMap(c=>form.member_ids.map(id=>`${id}|${m.id}|${c.id}`))));
 return {...form,context_token:context.context_token,marks:form.marks.filter(m=>allowed.has(identity(m)))};
}

export function ProjectChart({rows,onSelect}){
 return <section className={s.panel}><h2>How are project teams performing?</h2><p className={s.hint}>Mean of fully evaluated members. Coverage shows how much of the team has been assessed.</p>
  {!rows.length?<p className={s.empty}>No projects in this selection. Allocate a project to begin.</p>:rows.map(p=><button className={s.barRow} key={p.id} onClick={()=>onSelect(p.id)}><span><b>{p.title}</b><small>{p.team_name||'Individual / unnamed team'} · {p.evaluated}/{p.members} evaluated</small></span><span className={s.track}><i style={{width:`${width(p.team_mean)}%`}}/></span><strong>{p.team_mean==null?'—':`${num(p.team_mean)}%`}</strong></button>)}
  {rows.length===8&&<p className={s.hint}>First eight matching projects. Every project remains available in the list and downloads.</p>}
 </section>;
}

export function ProjectDetail({project,reportId,onEdit}){
 const [selected,setSelected]=useState(project.student_results[0]?.student_id||''),[all,setAll]=useState(false);
 const student=project.student_results.find(s=>s.student_id===selected),rows=all?project.student_results:project.student_results.slice(0,10);
 return <><p className={s.hint}>{project.kind} · {project.team_name||'Individual / unnamed team'} · Guide: {project.guide}</p>
  <div className={s.metrics}><div><span>Members evaluated</span><strong>{project.evaluated}/{project.members}</strong></div><div><span>Mean of evaluated members</span><strong>{project.team_mean==null?'—':`${num(project.team_mean)}%`}</strong></div><div><span>Status</span><b>{statusLabel[project.status]}</b></div></div>
  <div className={s.twoColumns}><section className={s.panel}><h2>Individual performance</h2><p className={s.hint}>Each member has their own marks. Missing assessment is not zero.</p>{rows.map(row=><button className={s.barRow} key={row.student_id} aria-pressed={selected===row.student_id} onClick={()=>setSelected(row.student_id)}><span><b>{row.name}</b><small>Roll: {row.roll_no||'—'} · {row.enrollment_no||'—'}</small></span><span className={s.track}><i style={{width:`${width(row.percent)}%`}}/></span><strong>{row.percent==null?'—':`${num(row.percent)}%`}</strong></button>)}{project.student_results.length>10&&<button className={s.button} onClick={()=>setAll(!all)}>{all?'Show fewer':'Show all members'}</button>}</section>
  <section className={s.panel}><h2>{student?.name||'Select a member'} · CO results</h2><p className={s.hint}>Project CO percentages use only the planned milestones that assess each CO.</p>{student&&Object.entries(student.cos).map(([code,value])=><div className={s.coRow} key={code}><b>{code}</b><div className={s.track} role="img" aria-label={`${code}: ${value==null?'Not assessed':num(value)+'%'}`}><i style={{width:`${width(value)}%`}}/></div><strong>{value==null?'—':`${num(value)}%`}</strong></div>)}{student&&!Object.keys(student.cos).length&&<p>No CO-mapped rubric has been saved.</p>}
   {student&&<details><summary>Milestone results</summary>{student.milestones.map(m=><p key={m.id} className={s.hint}>{m.label} · Weight {num(m.weight)}% · {m.percent==null?'Not assessed':`${num(m.percent)}%`}</p>)}</details>}
  </section></div>
  <details className={s.panel}><summary>Saved rubric and outcome definitions</summary>{project.milestones.map(m=><div key={m.id}><h3>{m.label} · {num(m.weight)}%</h3>{m.criteria.map(c=><p className={s.hint} key={c.id}>{c.label} · Maximum {num(c.max_marks)} · {c.co_code}</p>)}</div>)}{project.outcome_definitions.map(c=><p className={s.hint} key={c.code}><b>{c.code}</b> · {c.description}</p>)}</details>
  <p className={s.hint}>Snapshot {reportId}. These project results are separate from examination/transcript grades.</p><button className={s.button} onClick={onEdit}>Edit current record</button>
 </>;
}

export function ProjectEditor({context,project,onSave,saving,error}){
 const [tab,setTab]=useState('allocation'),[find,setFind]=useState(''),[milestone,setMilestone]=useState('');
 const [form,setForm]=useState(()=>project?Object.fromEntries(['client_id','revision','title','kind','team_name','guide_id','member_ids','start_date','due_date','milestones','marks','note'].map(k=>[k,project[k]])):{client_id:newId(),revision:0,title:'',kind:'project',team_name:'',guide_id:'',member_ids:[],start_date:null,due_date:null,milestones:[],marks:[],note:''});
 const change=(key,value)=>setForm(f=>({...f,[key]:value}));
 const updateMilestone=(id,patch)=>setForm(f=>({...f,milestones:f.milestones.map(m=>m.id===id?{...m,...patch}:m)}));
 const id=()=>newId().slice(0,12);
 const missingMembers=form.member_ids.filter(id=>!context.students.some(student=>student.id===id));
 const criterion=()=>({id:id(),label:'',max_marks:10,co_code:context.cos[0]?.code||''});
 const selected=form.milestones.find(m=>m.id===milestone)||form.milestones[0];
 const roster=context.students.filter(s=>!find||`${s.name} ${s.roll_no} ${s.enrollment_no}`.toLowerCase().includes(find.toLowerCase()));
 const label=(text,key,type='text')=><label>{text}<input type={type} value={form[key]||''} maxLength={key==='title'?300:150} onChange={e=>change(key,type==='date'?(e.target.value||null):e.target.value)}/></label>;
 function score(sid,m,c,value){setForm(f=>({...f,marks:[...f.marks.filter(x=>identity(x)!==`${sid}|${m.id}|${c.id}`),...(value===''?[]:[{student_id:sid,milestone_id:m.id,criterion_id:c.id,marks:Number(value)}])]}));}
 return <form onSubmit={e=>{e.preventDefault();onSave(projectPayload(form,context));}}>
  <nav className={s.tabs} aria-label="Project editor steps">{[['allocation','1. Allocation'],['rubric','2. Rubric'],['marks','3. Individual marks']].map(([key,label])=><button type="button" key={key} aria-pressed={tab===key} onClick={()=>setTab(key)}>{label}</button>)}</nav>
  {tab==='allocation'&&<><div className={s.formGrid}>{label('Project / dissertation title','title')}<label>Type<select value={form.kind} onChange={e=>change('kind',e.target.value)}><option value="project">Project</option><option value="dissertation">Dissertation</option></select></label>{label('Team name (optional)','team_name')}<label>Guide<select value={form.guide_id} onChange={e=>change('guide_id',e.target.value)}><option value="">Select guide</option>{form.guide_id&&!context.guides.some(g=>g.id===form.guide_id)&&<option value={form.guide_id}>Guide no longer active - choose replacement</option>}{context.guides.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select></label>{label('Start date (optional)','start_date','date')}{label('Due date (optional)','due_date','date')}</div>
   <h3>Allocate students · {form.member_ids.length} selected</h3><p className={s.hint}>Only active students enrolled in this course/batch are listed. Select one member for an individual project.</p><label className={s.field}>Find student<input type="search" value={find} onChange={e=>setFind(e.target.value)} placeholder="Name, roll or enrollment"/></label><div className={s.memberChoices}>{roster.map(student=><label key={student.id}><input type="checkbox" checked={form.member_ids.includes(student.id)} onChange={e=>change('member_ids',e.target.checked?[...form.member_ids,student.id]:form.member_ids.filter(id=>id!==student.id))}/><span>{student.name}<small>Roll: {student.roll_no||'—'} · {student.enrollment_no||'—'}</small></span></label>)}{missingMembers.map(id=><label key={id}><input type="checkbox" checked onChange={()=>change('member_ids',form.member_ids.filter(value=>value!==id))}/><span>Student no longer enrolled - remove this allocation</span></label>)}{!roster.length&&<p>No matching enrolled students.</p>}</div>
  </>}
  {tab==='rubric'&&<><p className={s.hint}>Allocate first, then add milestones when the rubric is ready. Saved milestone weights must total 100%; each criterion maps to one course CO.</p>{!context.cos.length&&<p className={s.notice}>Add course CO definitions before creating an outcome-mapped rubric.</p>}
   {form.milestones.map(m=><section className={s.rubric} key={m.id}><div className={s.formGrid}><label>Milestone name<input value={m.label} maxLength={250} onChange={e=>updateMilestone(m.id,{label:e.target.value})}/></label><label>Weight (%)<input type="number" min="0.01" max="100" step="any" value={m.weight} onChange={e=>updateMilestone(m.id,{weight:Number(e.target.value)})}/></label></div>
    {m.criteria.map(c=><div className={s.criterion} key={c.id}><label>Criterion<input value={c.label} maxLength={250} onChange={e=>updateMilestone(m.id,{criteria:m.criteria.map(x=>x.id===c.id?{...x,label:e.target.value}:x)})}/></label><label>Maximum<input type="number" min="0.01" max="10000" step="any" value={c.max_marks} onChange={e=>updateMilestone(m.id,{criteria:m.criteria.map(x=>x.id===c.id?{...x,max_marks:Number(e.target.value)}:x)})}/></label><label>CO<select value={c.co_code} onChange={e=>updateMilestone(m.id,{criteria:m.criteria.map(x=>x.id===c.id?{...x,co_code:e.target.value}:x)})}>{context.cos.map(co=><option key={co.code} value={co.code}>{co.code}</option>)}</select></label><button type="button" className={s.button} onClick={()=>updateMilestone(m.id,{criteria:m.criteria.filter(x=>x.id!==c.id)})}>Remove criterion</button></div>)}
    <div className={s.actions}><button type="button" className={s.button} disabled={m.criteria.length>=20} onClick={()=>updateMilestone(m.id,{criteria:[...m.criteria,criterion()]})}>Add criterion</button><button type="button" className={s.button} onClick={()=>change('milestones',form.milestones.filter(x=>x.id!==m.id))}>Remove milestone</button></div></section>)}
    <p>Allocated weight: <b>{num(form.milestones.reduce((total,m)=>total+m.weight,0))}%</b></p><button type="button" className={s.button} disabled={!context.cos.length||form.milestones.length>=20} onClick={()=>change('milestones',[...form.milestones,{id:id(),label:'',weight:form.milestones.length?0:100,criteria:[criterion()]}])}>Add milestone</button>
  </>}
  {tab==='marks'&&<><p className={s.hint}>Enter each student’s criterion marks. Blank means not assessed; 0 is a real mark. Team marks are never copied automatically.</p>{!form.milestones.length?<p>Add and save a rubric before entering marks.</p>:<><label className={s.field}>Assessment milestone<select value={selected?.id||''} onChange={e=>setMilestone(e.target.value)}>{form.milestones.map(m=><option key={m.id} value={m.id}>{m.label||'Unnamed milestone'} · {m.weight}%</option>)}</select></label><div className={s.tableScroll}><table><thead><tr><th>Student / roll</th>{selected?.criteria.map(c=><th key={c.id}>{c.label||'Unnamed criterion'}<small>{c.co_code} · /{c.max_marks}</small></th>)}</tr></thead><tbody>{form.member_ids.map(sid=>{const student=context.students.find(s=>s.id===sid);return <tr key={sid}><th>{student?.name||'Student no longer enrolled'}<small>{student?.roll_no||'—'}</small></th>{selected?.criteria.map(c=><td key={c.id}><input aria-label={`${student?.name}, ${c.label}`} type="number" min="0" max={c.max_marks} step="any" value={form.marks.find(m=>identity(m)===`${sid}|${selected.id}|${c.id}`)?.marks??''} onChange={e=>score(sid,selected,c,e.target.value)}/></td>)}</tr>;})}</tbody></table></div></>}
  </>}
  <label className={s.field}>Record note (optional)<textarea maxLength={2000} value={form.note} onChange={e=>change('note',e.target.value)}/></label>
  <p className={s.hint}>Removing members or rubric criteria also removes their marks when you save. Changes to maximum marks never rescale scores automatically.</p>
  {error&&<p role="alert" className={s.notice}>{error}</p>}<button className={s.primary} disabled={saving} type="submit">{saving?'Saving…':'Save project record'}</button>
 </form>;
}
