"use client";
import {useState} from 'react';
import s from '../student-projects/projects.module.css';
import g from './graduation.module.css';
export const statusLabel={ready:'Ready',needs_data:'Needs records',ongoing:'Still studying',empty:'No students counted'};
export const classificationLabel={on_time:'Graduated on time',late:'Graduated late',not_graduated:'Did not graduate on time',unknown:'Not recorded',excluded:'Left with an exit certificate'};
export const resultHint={all_passed:'All semesters passed',has_failures:'Has failed subjects',incomplete:'Results incomplete'};
export const routes={unknown:'Not recorded',first_year:'First year',lateral_entry:'Lateral entry',multiple_entry:'Multiple entry',separate_division:'Separate division'};
export const num=value=>typeof value==='number'&&Number.isFinite(value)?Number(value.toFixed(2)).toString():'—';
const colors={on_time:'#327e77',late:'#456a94',not_graduated:'#bd8a43',unknown:'#8d9aa7',excluded:'#9885a6'};
const newId=()=>Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');

export function GraduationCharts({rows,selected,onSelect}){
 const [all,setAll]=useState(false),shown=all?rows:rows.slice(0,8);
 return <section className={s.panel}><h2>How many graduated on time in each batch?</h2><p className={s.hint}>A rate appears once a batch has finished and every student&apos;s result is recorded.</p>
  {!rows.length?<p className={s.empty}>No batches match these filters.</p>:shown.map(row=><button className={s.barRow} key={row.id} aria-pressed={selected===row.id} onClick={()=>onSelect(row.id)}><span><b>{row.name}</b><small>{row.programme} · {statusLabel[row.status]}</small></span><span className={s.track}><i style={{width:`${row.rate??0}%`}}/></span><strong>{row.rate==null?'—':`${num(row.rate)}%`}</strong></button>)}
  {rows.length>8&&<button className={s.button} onClick={()=>setAll(!all)}>{all?'Show fewer':`Show all ${rows.length} batches`}</button>}
 </section>;
}

export function OutcomeBreakdown({row,onStudents,onEdit}){
 return <section className={s.panel}><div className={s.heading}><div><h2>{row.name}</h2><p className={s.hint}>{row.programme} · {row.department}</p></div><button className={s.button} onClick={onEdit}>Edit graduation records</button></div>
  <div className={s.metrics}><div><span>Course completion deadline</span><b>{row.deadline||'Not recorded'}</b></div><div><span>Students admitted</span><strong>{row.expected_admissions??'—'}</strong></div><div><span>Students counted</span><strong>{row.denominator}</strong></div><div><span>Graduation rate</span><strong>{row.rate==null?'—':`${num(row.rate)}%`}</strong></div></div>
  <div className={g.stack} role="img" aria-label="Graduation results for this batch">{Object.entries(row.counts).filter(([,count])=>count>0).map(([state,count])=><span key={state} style={{width:`${count/Math.max(1,row.admissions)*100}%`,background:colors[state]}} title={`${classificationLabel[state]}: ${count}`}>{count/Math.max(1,row.admissions)>.09?count:''}</span>)}</div>
  <div className={g.legend}>{Object.entries(row.counts).map(([state,count])=><span key={state}><i style={{background:colors[state]}}/>{classificationLabel[state]} <b>{count}</b></span>)}</div>
  <p className={s.hint}>{row.admissions} students listed. Students who dropped out still count. A missing record is never counted as a failure.</p>
  {row.automatic&&<p className={s.hint}>Calculated from semester results: a student who passed every semester by the final year counts as graduated on time. Saving graduation records replaces this.</p>}
  {row.status==='ongoing'&&<p className={s.notice}>This batch has not reached its completion deadline yet, so there is no final rate.</p>}
  {row.issues.length>0&&<details className={s.notice}><summary>What needs attention? · {row.issues.length}</summary><ul className={g.issues}>{row.issues.map(issue=><li key={issue}>{issue}</li>)}</ul></details>}
  <button className={s.button} disabled={!row.admissions} onClick={onStudents}>View students</button>
 </section>;
}

export function CohortEditor({context,onSave,saving,error}){
 const [form,setForm]=useState(()=>context.cohort?Object.fromEntries(['revision','expected_admissions','deadline','evidence_note','members'].map(k=>[k,context.cohort[k]])):{revision:0,expected_admissions:null,deadline:null,evidence_note:'',members:[]});
 const [find,setFind]=useState(''),[page,setPage]=useState(1),[selected,setSelected]=useState('');
 const filtered=form.members.filter(m=>!find||`${m.name} ${m.enrollment_no} ${m.roll_no}`.toLowerCase().includes(find.toLowerCase()));
 const pages=Math.max(1,Math.ceil(filtered.length/10)),current=Math.min(page,pages),member=form.members.find(m=>m.id===selected)||filtered[0];
 const field=(key,value)=>setForm(f=>({...f,[key]:value}));
 const change=(key,value)=>setForm(f=>({...f,members:f.members.map(m=>m.id===member.id?{...m,[key]:value}:m)}));
 function add(source={}){const row={id:newId(),student_id:source.student_id||null,name:source.name||'',enrollment_no:source.enrollment_no||'',roll_no:source.roll_no||'',admission_route:'unknown',admitted_on:null,outcome:'unknown',completed_on:null,verified_on:null,multiple_exit:false,exit_on:null,reference:''};setForm(f=>({...f,members:[...f.members,row]}));setSelected(row.id);setFind('');setPage(1);}
 function roster(){const existing=new Set(form.members.map(m=>m.enrollment_no.trim().toLowerCase()));const fresh=context.candidates.filter(m=>m.enrollment_no&&!existing.has(m.enrollment_no.trim().toLowerCase())).map(m=>({...m,id:newId(),admission_route:'unknown',admitted_on:null,outcome:'unknown',completed_on:null,verified_on:null,multiple_exit:false,exit_on:null,reference:''}));setForm(f=>({...f,members:[...f.members,...fresh]}));if(fresh[0])setSelected(fresh[0].id);}
 const hints=Object.fromEntries((context.candidates||[]).map(c=>[c.student_id,c.results])),hint=m=>resultHint[hints[m.student_id]];
 function firstYear(){setForm(f=>({...f,members:f.members.map(m=>m.admission_route==='unknown'?{...m,admission_route:'first_year'}:m)}));}
 function graduated(){setForm(f=>({...f,members:f.members.map(m=>m.outcome==='unknown'&&hints[m.student_id]==='all_passed'?{...m,outcome:'graduated',completed_on:f.deadline,verified_on:null}:m)}));}
 const input=(label,key,type='text',max=200)=><label>{label}<input type={type} max={type==='date'?context.as_of:undefined} maxLength={type==='text'?max:undefined} value={member[key]??''} onChange={e=>change(key,type==='date'?(e.target.value||null):e.target.value)}/></label>;
 return <form onSubmit={e=>{e.preventDefault();onSave({...form,context_token:context.context_token});}}>
  <p className={s.notice}>Check these records against your official admission and result registers. Include lateral-entry students and students who have left.</p>
  <div className={s.formGrid}><label>Students admitted (from the admission register)<input type="number" min="0" max="2000" value={form.expected_admissions??''} onChange={e=>field('expected_admissions',e.target.value===''?null:Number(e.target.value))}/></label><label>Course completion deadline<input type="date" value={form.deadline||''} onChange={e=>field('deadline',e.target.value||null)}/>{!form.deadline&&context.suggested_deadline&&<button type="button" className={s.button} onClick={()=>field('deadline',context.suggested_deadline)}>Use {context.suggested_deadline}</button>}</label></div>
  <label className={s.field}>Reference<textarea maxLength={2000} value={form.evidence_note} placeholder="For example, the result notification number" onChange={e=>field('evidence_note',e.target.value)}/></label>
  <div className={s.actions}><button type="button" className={s.button} disabled={form.members.length>=2000} onClick={()=>add()}>Add a student</button><button type="button" className={s.button} disabled={!context.candidates.length||form.members.length+context.candidates.length>2000} onClick={roster}>Add all students in this batch</button></div>
  <div className={s.actions}><button type="button" className={s.button} disabled={!form.members.length} onClick={firstYear}>Set admission type to First year where blank</button><button type="button" className={s.button} disabled={!form.members.length||!form.deadline||form.deadline>context.as_of} title={!form.deadline?'Set the deadline first':form.deadline>context.as_of?'The deadline has not passed yet':''} onClick={graduated}>Mark graduated on time where all semesters passed</button><button type="button" className={s.button} disabled={!form.members.length} onClick={()=>field('expected_admissions',form.members.length)}>Use {form.members.length} as students admitted</button></div>
  <p className={s.hint}>{form.members.length} students listed. Use the buttons above, then change only the exceptions. Students with failed subjects or incomplete results stay &apos;Not recorded&apos; for you to check.</p>
  <div className={g.editorColumns}><section><label className={s.field}>Find student<input value={find} onChange={e=>{setFind(e.target.value);setPage(1);}} placeholder="Name, roll or enrollment"/></label>
   {filtered.slice((current-1)*10,current*10).map(m=><button type="button" key={m.id} className={g.studentRow} aria-pressed={member?.id===m.id} onClick={()=>setSelected(m.id)}><b>{m.name||'Name needed'}</b><small>{m.enrollment_no||'Enrollment needed'} · Roll {m.roll_no||'—'} · {routes[m.admission_route]}{hint(m)?` · ${hint(m)}`:''}</small></button>)}
   {!filtered.length&&<p className={s.hint}>No matching records.</p>}<nav className={s.pager}><button type="button" className={s.button} disabled={current<=1} onClick={()=>setPage(n=>n-1)}>Previous</button><span>{current}/{pages}</span><button type="button" className={s.button} disabled={current>=pages} onClick={()=>setPage(n=>n+1)}>Next</button></nav>
  </section><section className={g.memberForm}>{member?<><h3>Student record</h3><div className={s.formGrid}>{input('Student name','name')}{input('Enrollment number','enrollment_no','text',100)}{input('Roll number','roll_no','text',100)}<label>Admission route<select aria-label="Admission route" value={member.admission_route} onChange={e=>change('admission_route',e.target.value)}>{Object.entries(routes).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>{input('Admitted on (optional)','admitted_on','date')}<label>Graduation outcome<select aria-label="Graduation outcome" value={member.outcome} onChange={e=>setForm(f=>({...f,members:f.members.map(m=>m.id===member.id?{...m,outcome:e.target.value,completed_on:e.target.value==='graduated'?m.completed_on:null,verified_on:e.target.value==='not_graduated'?m.verified_on:null}:m)}))}><option value="unknown">Not recorded</option><option value="graduated">Graduated</option><option value="not_graduated">Did not graduate on time</option></select></label>
   {member.outcome==='graduated'&&input('Completion date','completed_on','date')}{member.outcome==='not_graduated'&&input('Checked on','verified_on','date')}
   </div><label className={g.checkbox}><input type="checkbox" checked={member.multiple_exit} onChange={e=>setForm(f=>({...f,members:f.members.map(m=>m.id===member.id?{...m,multiple_exit:e.target.checked,exit_on:e.target.checked?m.exit_on:null}:m)}))}/>Left with an exit certificate (multiple-exit rules), not an ordinary dropout</label>
   {member.multiple_exit&&<div className={s.formGrid}>{input('Exit date','exit_on','date')}</div>}
   <label className={s.field}>Reference for this student (optional)<textarea maxLength={500} value={member.reference} onChange={e=>change('reference',e.target.value)}/></label>
   <button type="button" className={s.button} onClick={()=>{field('members',form.members.filter(m=>m.id!==member.id));setSelected('');}}>Remove this student</button><p className={s.hint}>Removing a student does not change the number admitted; the two must match before a rate appears.</p>
   </>:<p>Add or select a student.</p>}</section></div>
  {error&&<p role="alert" className={s.notice}>{error}</p>}<button className={s.primary} type="submit" disabled={saving}>{saving?'Saving…':'Save'}</button>
 </form>;
}
