"use client";
import {Suspense,useContext,useEffect,useRef,useState} from 'react';
import {useRouter,useSearchParams} from 'next/navigation';
import axios from 'axios';
import {AuthContext} from '@/app/AuthContext';
import ReportsFrame from '../reportsFrame';
import {useDownload} from '../scope';
import {GraduationCharts,OutcomeBreakdown,CohortEditor,classificationLabel,statusLabel,num,routes} from './graduationUi';
import s from '../student-projects/projects.module.css';
import g from './graduation.module.css';

function Report(){
 const {user}=useContext(AuthContext),query=useSearchParams(),router=useRouter(),dialog=useRef(null),modalRequest=useRef(null);
 const [response,setResponse]=useState(null),[attempt,setAttempt]=useState(0),[selected,setSelected]=useState(''),[modal,setModal]=useState(null),[saving,setSaving]=useState(false),[error,setError]=useState(''),[studentSearch,setStudentSearch]=useState(''),[studentPage,setStudentPage]=useState(1);
 const account=JSON.stringify([user?.id||user?._id||user?.email,user?.institute_id||user?.instituteId]),enabled=user?.role===2;
 const params={programme:query.get('programme')||undefined,department:query.get('department')||undefined,batch:query.get('batch')||undefined};
 const key=JSON.stringify([account,params,attempt]),current=response?.key===key?response:null,data=current?.data,filters=response?.account===account?response.data?.filters:null,download=useDownload(key);
 const row=data?.batches.find(r=>r.id===selected)||data?.batches[0];
 function change(values){const p=new URLSearchParams(query.toString());Object.entries(values).forEach(([k,v])=>v?p.set(k,v):p.delete(k));router.replace('?'+p.toString());setSelected('');}
 useEffect(()=>{if(!enabled)return;const controller=new AbortController();axios.get('/api/reports/graduation-success',{params,signal:controller.signal,timeout:25000,withCredentials:true}).then(r=>{if(!controller.signal.aborted)setResponse({key,account,data:r.data});}).catch(e=>{if(!controller.signal.aborted)setResponse({key,account,error:e.response?.data?.detail||'Could not load the graduation report.'});});return()=>controller.abort();},[key,enabled]);
 useEffect(()=>{if(modal)dialog.current?.showModal();},[modal]);
 useEffect(()=>{modalRequest.current?.abort();dialog.current?.close();setModal(null);setSaving(false);},[account,params.programme,params.department,params.batch]);
 useEffect(()=>()=>modalRequest.current?.abort(),[]);
 async function open(mode,batchId=row?.id,search='',page=1){modalRequest.current?.abort();const controller=new AbortController();modalRequest.current=controller;setError('');setModal({mode,batchId,loading:true});
  try{const {data:result}=await axios.get(mode==='edit'?`/api/graduation-cohorts/${batchId}`:'/api/reports/graduation-success/students',{params:mode==='edit'?{}:{...params,batch_id:batchId,report_id:data.report_id,search,page},signal:controller.signal,timeout:20000,withCredentials:true});if(!controller.signal.aborted)setModal({mode,batchId,data:result});}
  catch(e){if(!controller.signal.aborted)setModal({mode,batchId,error:typeof e.response?.data?.detail==='string'?e.response.data.detail:'Could not load the graduation records.'});}}
 async function save(payload){modalRequest.current?.abort();const controller=new AbortController();modalRequest.current=controller;setSaving(true);setError('');try{await axios.put(`/api/graduation-cohorts/${modal.batchId}`,payload,{signal:controller.signal,timeout:25000,withCredentials:true});if(!controller.signal.aborted){dialog.current?.close();setModal(null);setAttempt(n=>n+1);}}catch(e){if(!controller.signal.aborted)setError(typeof e.response?.data?.detail==='string'?e.response.data.detail:'Check dates, duplicate records and required student fields.');}finally{if(modalRequest.current===controller)setSaving(false);}}
 function close(){if(saving)return;modalRequest.current?.abort();dialog.current?.close();setModal(null);}
 const picker=(label,value,options,fn)=><label>{label}<select aria-label={label} value={value||''} onChange={e=>fn(e.target.value)}><option value="">All</option>{options.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label>;
 return <ReportsFrame title="Graduation Success Rate" compactHeader><div className={`${s.page} ${g.report}`}><header className={s.heading}><div><span>STUDENT SUCCESS · GRADUATION</span><h1>Graduation Success Rate</h1><p>See how many students in each batch graduated on time.</p></div><div className={s.actions}>{['export','pdf'].map(format=><button className={s.button} key={format} disabled={!data||!!download.busy} onClick={()=>download.run(format,`/api/reports/graduation-success/${format}`,{...params,report_id:data.report_id},`graduation-success.${format==='pdf'?'pdf':'xlsx'}`)}>{download.busy===format?'Preparing…':format==='pdf'?'Download PDF':'Download Excel'}</button>)}</div></header>
  {!enabled?<p className={s.panel}>Available to college Institute Admin accounts.</p>:<><section className={s.panel}><div className={s.filters}>
   {picker('Programme',params.programme,filters?.programmes||[],v=>change({programme:v,department:'',batch:''}))}
   {picker('Department',params.department,(filters?.departments||[]).filter(d=>!params.programme||d.programme_id===params.programme),v=>change({department:v,batch:''}))}
   {picker('Batch',params.batch,(filters?.batches||[]).filter(b=>(!params.programme||b.programme_id===params.programme)&&(!params.department||b.department_id===params.department)),v=>change({batch:v}))}
  </div><div className={s.actions}><button className={s.button} onClick={()=>change({programme:'',department:'',batch:''})}>Clear filters</button><button className={s.button} onClick={()=>setAttempt(n=>n+1)}>Refresh</button></div></section>
  {download.failed&&<p className={s.notice} role="alert">Download failed. Choose a smaller batch scope or retry.</p>}
  {current?.error?<p className={s.notice} role="alert">{String(current.error)} <button className={s.button} onClick={()=>setAttempt(n=>n+1)}>Retry</button></p>:!data?<p className={s.panel} role="status">Calculating graduation rates… The first time can take a few seconds.</p>:<>
   <div className={s.metrics}>{[['Batches',data.summary.cohorts],['Ready',data.summary.ready],['Need records',data.summary.needs_data],['Still studying',data.summary.ongoing]].map(([label,value])=><div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
   <p className={s.hint}>As of {data.as_of} (India). Overall graduation rate (ready batches): <b>{data.summary.weighted_rate==null?'Not available':`${num(data.summary.weighted_rate)}%`}</b> · {data.summary.on_time} of {data.summary.denominator} students graduated on time. Larger batches count more.</p>
   <GraduationCharts rows={data.batches} selected={row?.id} onSelect={setSelected}/>
   {row&&<OutcomeBreakdown key={`cohort:${data.report_id}:${row.id}`} row={row} onStudents={()=>{setStudentSearch('');setStudentPage(1);open('students');}} onEdit={()=>open('edit')}/>}
   <details className={s.panel}><summary>How the rate is calculated</summary><p className={s.hint}>{data.method}</p><p className={s.hint}>Snapshot {data.report_id} · <a href={data.reference} target="_blank" rel="noreferrer">Reference template (NBA UG Engineering)</a>. Check that this matches your programme&apos;s rules.</p></details>
  </>}
  </>}
  <dialog ref={dialog} className={s.dialog} aria-labelledby="graduation-dialog-title" onCancel={e=>{e.preventDefault();close();}} onClose={()=>{if(!saving){modalRequest.current?.abort();setModal(null);}}}><header><h2 id="graduation-dialog-title">{modal?.mode==='edit'?'Graduation records':'Students'}</h2><button className={s.button} aria-label="Close" disabled={saving} onClick={close}>×</button></header><div className={s.dialogBody}>
   {modal?.loading?<p role="status">Loading…</p>:modal?.error?<p role="alert">{modal.error}</p>:modal?.data&&(modal.mode==='edit'?<CohortEditor key={`edit:${modal.batchId}:${modal.data.cohort?.revision||0}`} context={modal.data} onSave={save} saving={saving} error={error}/>:<>
    <p className={s.notice}>Shows student names and roll numbers. Viewing and downloading names is logged.</p>
    <label className={s.field}>Find a student<input value={studentSearch} onChange={e=>{setStudentSearch(e.target.value);setStudentPage(1);}}/></label><button className={s.button} onClick={()=>open('students',modal.batchId,studentSearch,1)}>Search students</button>
    <div className={s.tableScroll}><table><thead><tr><th>Student / roll</th><th>Admission</th><th>Completion / verification</th><th>Result</th></tr></thead><tbody>{modal.data.items.map(m=><tr key={m.id}><td><b>{m.name}</b><small>{m.enrollment_no} · {m.roll_no||'—'}</small></td><td>{routes[m.admission_route]||m.admission_route}</td><td>{m.completed_on||m.verified_on||'Not recorded'}</td><td>{classificationLabel[m.classification]}<small>{m.reason}</small></td></tr>)}</tbody></table></div>
    <nav className={s.pager}><button className={s.button} disabled={modal.data.page<=1} onClick={()=>{setStudentPage(modal.data.page-1);open('students',modal.batchId,studentSearch,modal.data.page-1);}}>Previous</button><span>Page {modal.data.page} of {modal.data.pages} · {modal.data.total} students</span><button className={s.button} disabled={modal.data.page>=modal.data.pages} onClick={()=>{setStudentPage(modal.data.page+1);open('students',modal.batchId,studentSearch,modal.data.page+1);}}>Next</button></nav>
   </>)}
  </div></dialog>
 </div></ReportsFrame>;
}
export default function Page(){return <Suspense fallback={null}><Report/></Suspense>;}
