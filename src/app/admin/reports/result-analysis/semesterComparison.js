"use client";
import {useContext,useEffect,useRef,useState} from 'react';
import {useRouter,useSearchParams} from 'next/navigation';
import Link from 'next/link';
import axios from 'axios';
import {AuthContext} from '@/app/AuthContext';
import ReportsFrame from '../reportsFrame';
import {useDownload} from '../scope';
import {TrendChart,GradeMix,CoverageTable,StudentHistory,display,statusText} from './semesterUi';
import c from './semester.module.css';
import dialogStyle from '../student-projects/projects.module.css';

export default function SemesterComparison(){
  const {user}=useContext(AuthContext),query=useSearchParams(),router=useRouter();
  const [response,setResponse]=useState(null),[attempt,setAttempt]=useState(0),[chosen,setChosen]=useState(null),[showStudents,setShowStudents]=useState(false);
  const [named,setNamed]=useState(null),[search,setSearch]=useState(''),[submitted,setSubmitted]=useState(''),[status,setStatus]=useState('all'),[page,setPage]=useState(1),[student,setStudent]=useState(null);
  const dialog=useRef(null),detailRequest=useRef(null),force=useRef(false);
  const enabled=user?.role===2,account=JSON.stringify([user?.id||user?._id||user?.email,user?.institute_id||user?.instituteId]);
  const params={programme:query.get('programme')||undefined,department:query.get('department')||undefined,batch:query.get('batch')||undefined,start:query.get('start')||undefined,end:query.get('end')||undefined,basis:query.get('basis')||'all'};
  const key=JSON.stringify([account,params,attempt]),current=response?.key===key?response:null,data=current?.data;
  const filters=response?.account===account?response.data?.filters:null,download=useDownload(key);
  const selected=data?.rows?.find(r=>r.semester===chosen)||data?.latest||data?.rows?.[0];
  const base={programme:data?.scope?.programme,department:data?.scope?.department,batch:data?.scope?.batch};
  const namedKey=JSON.stringify([key,data?.report_id,selected?.semester,submitted,status,page]);
  const namedData=named?.key===namedKey?named:null;
  function change(values){const p=new URLSearchParams(query.toString());Object.entries(values).forEach(([k,v])=>v?p.set(k,v):p.delete(k));p.set('view','semesters');p.delete('semester');router.replace('?'+p.toString(),{scroll:false});}
  useEffect(()=>{
    if(!enabled)return;
    const controller=new AbortController(),refresh=force.current;force.current=false;
    axios.get('/api/reports/semester-comparison',{params:{...params,refresh},signal:controller.signal,timeout:60000,withCredentials:true})
      .then(r=>{if(!controller.signal.aborted)setResponse({key,account,data:r.data});})
      .catch(e=>{if(!controller.signal.aborted)setResponse({key,account,error:typeof e.response?.data?.detail==='string'?e.response.data.detail:'Could not load this batch report. Retry or select a smaller batch.'});});
    return()=>controller.abort();
  },[key,enabled]);
  useEffect(()=>{setShowStudents(false);setNamed(null);setSearch('');setSubmitted('');setPage(1);setStatus('all');detailRequest.current?.abort();dialog.current?.close();setStudent(null);},[key,selected?.semester]);
  useEffect(()=>{
    if(!showStudents||!data?.report_id||!selected)return;
    const controller=new AbortController();
    axios.get('/api/reports/semester-comparison/students',{params:{...base,report_id:data.report_id,semester:selected.semester,search:submitted,status,page},signal:controller.signal,withCredentials:true,timeout:25000})
      .then(r=>{if(!controller.signal.aborted)setNamed({key:namedKey,...r.data});})
      .catch(e=>{if(!controller.signal.aborted)setNamed({key:namedKey,error:e.response?.data?.detail||'Could not load student evidence.'});});
    return()=>controller.abort();
  },[showStudents,namedKey]);
  useEffect(()=>{if(student)dialog.current?.showModal();},[student]);
  useEffect(()=>()=>detailRequest.current?.abort(),[]);
  async function openStudent(id){
    detailRequest.current?.abort();const controller=new AbortController();detailRequest.current=controller;setStudent({loading:true});
    try{const r=await axios.get(`/api/reports/semester-comparison/student/${id}`,{params:{...base,report_id:data.report_id},signal:controller.signal,timeout:25000,withCredentials:true});if(!controller.signal.aborted)setStudent({data:r.data});}
    catch(e){if(!controller.signal.aborted)setStudent({error:e.response?.data?.detail||'Could not load student history.'});}
  }
  function close(){detailRequest.current?.abort();dialog.current?.close();setStudent(null);}
  const picker=(label,value,options,fn,all='All')=><label>{label}<select aria-label={label} value={value||''} onChange={e=>fn(e.target.value)}><option value="">{all}</option>{options.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label>;
  const exportFile=(format,named=false)=>download.run(named?'named':format,`/api/reports/semester-comparison/${format}`,{...base,start:params.start,end:params.end,basis:params.basis,report_id:data.report_id,named},`semester-comparison.${format==='pdf'?'pdf':'xlsx'}`);
  const related=new URLSearchParams(Object.entries(base).filter(([,v])=>v)).toString();
  return <ReportsFrame title="Result Analysis / Semester Comparison" compactHeader><div className={c.page}>
    <header className={c.heading}><div><span className={c.eyebrow}>ACADEMIC PERFORMANCE · SEMESTER COMPARISON</span><h1>How is this batch progressing?</h1><p className={c.muted}>Compare semester results, check coverage, and open a student’s academic history.</p></div><div className={c.actions}>
      <Link className={c.button} href={`/admin/reports/result-analysis${related?'?'+related:''}`}>Result analysis ↗</Link>
      <button className={c.button} disabled={!data?.report_id||!!download.busy} onClick={()=>exportFile('export')}>Download Excel</button>
      <button className={c.button} disabled={!data?.report_id||!!download.busy} onClick={()=>exportFile('pdf')}>Download PDF</button>
    </div></header>
    {!enabled?<section className={c.card}>Available to college Institute Admin accounts.</section>:<>
      <section className={c.card}><div className={c.filters}>
        {picker('Programme',params.programme,filters?.programmes||[],v=>change({programme:v,department:'',batch:''}))}
        {picker('Department',params.department,(filters?.departments||[]).filter(d=>!params.programme||d.programme_id===params.programme),v=>change({department:v,batch:''}))}
        {picker('Batch',params.batch||data?.scope?.batch,(filters?.batches||[]).filter(b=>(!params.programme||b.programme_id===params.programme)&&(!params.department||b.department_id===params.department)),v=>change({batch:v}),'Choose one batch')}
      </div><div className={c.controls}>
        {picker('From semester',params.start,(data?.semesters||[]).map(s=>({id:s,name:`Semester ${s}`})),v=>change({start:v,end:''}),'First available')}
        {picker('To semester',params.end,(data?.semesters||[]).filter(s=>!params.start||s>=Number(params.start)).map(s=>({id:s,name:`Semester ${s}`})),v=>change({end:v}),'Last available')}
        <label>Comparison group<select aria-label="Comparison group" value={params.basis} onChange={e=>change({basis:e.target.value})}><option value="all">All complete results in each semester</option><option value="common">Same students across available semesters</option></select></label>
        <button className={c.button} onClick={()=>{force.current=true;setAttempt(n=>n+1);}}>Refresh report</button>
      </div></section>
      {download.failed&&<p className={c.notice} role="alert">Download failed. Retry the displayed snapshot.</p>}
      {current?.error?<section className={c.notice} role="alert">{current.error} <button className={c.textButton} onClick={()=>setAttempt(n=>n+1)}>Retry</button></section>:!data?<section className={c.card} role="status">Preparing semester evidence…</section>:data.needs_selection?<section className={c.card}>Choose one batch to compare its semesters. Different batches are kept separate.</section>:<>
        {data.synthetic&&<p className={`${c.notice} ${c.success}`}>Synthetic demo records are included in this batch. These are demonstration results.</p>}
        {!!data.projected_semesters?.length&&<p className={c.notice} role="note">Semester{data.projected_semesters.length>1?'s':''} {data.projected_semesters.join(' and ')} {data.projected_semesters.length>1?'have':'has'} not finished yet, so {data.projected_semesters.length>1?'their':'its'} results are projected (marked *). The cards below use the latest finished semester.</p>}<div className={c.metrics}>
          <div className={c.metric}><span>Latest recorded semester</span><strong>{data.latest?`Semester ${data.latest.semester}`:'—'}</strong><small>{data.latest?`${data.latest.records_available}/${data.latest.roster} current-roster students have a result`:'No semester results'}</small></div>
          <div className={c.metric}><span>Semester pass rate</span><strong>{data.latest?.pass_pct==null?'—':`${display(data.latest.pass_pct)}%`}</strong><small>{data.latest?.students==null?'Complete results not publishable':`${data.latest.passed}/${data.latest.students} passed all enrolled credit courses`}</small></div>
          <div className={c.metric}><span>Average semester SGPA</span><strong>{display(data.latest?.average_sgpa)}<small>/ 10</small></strong><small>{data.latest?.sgpa_students==null?'No publishable SGPA group':`${data.latest.sgpa_students} complete, valid SGPA records`}</small></div>
          <div className={c.metric}><span>Students with failed subjects</span><strong>{display(data.latest?.students_with_failures)}</strong><small>Latest recorded semester · historical backlog is separate</small></div>
        </div>
        {params.basis==='common'&&<p className={c.notice}>Same-student comparison: {data.common_students??'fewer than 10'} students with complete results in {data.common_semesters.map(s=>`S${s}`).join(', ')||'no comparable semesters'}. SGPA uses a fixed subset of {data.common_sgpa_students??'fewer than 10'} students with valid GPA in every compared semester. Entirely missing semesters stay as gaps. This subset may differ from the whole batch.</p>}
        <div className={c.charts}>
          <TrendChart rows={data.rows} metric="pass_pct" maximum={100} title="Are more students passing each semester?" description="Passing every enrolled credit course · complete results only · 0–100%" selected={selected?.semester} onSelect={setChosen}/>
          <TrendChart rows={data.rows} metric="average_sgpa" maximum={10} title="How is semester SGPA changing?" description="Mean saved semester GPA · a separate 0–10 scale · each point shows its student count" selected={selected?.semester} onSelect={setChosen}/>
        </div>
        <GradeMix rows={data.rows} order={data.grade_order}/>
        <section className={c.card}><h2>How complete is each semester?</h2><p className={c.muted}>Coverage uses the current roster. Missing semesters and results under review are excluded from pass rates. Select a semester for student details.</p><CoverageTable rows={data.rows} selected={selected?.semester} onSelect={setChosen}/></section>
        {selected&&<section className={c.card}><div className={c.heading}><div><h2>Semester {selected.semester} · student results</h2><p className={c.muted}>{selected.records_available}/{selected.roster} current-roster students have a result · {selected.needs_review} need review. This list includes the entire roster regardless of comparison group.</p></div><button className={`${c.button} ${c.primary}`} onClick={()=>setShowStudents(v=>!v)}>{showStudents?'Hide students':'View students · name and roll'}</button></div>
          {showStudents&&<><p className={c.notice}>This list contains student names and roll numbers. Access and named Excel downloads are recorded. Named Excel includes all roster students in the selected semester range, regardless of table search or comparison group.</p>
            <form className={c.studentTools} onSubmit={e=>{e.preventDefault();setSubmitted(search);setPage(1);}}><label>Find student<input maxLength={150} value={search} onChange={e=>setSearch(e.target.value)} placeholder="Name, roll or enrollment"/></label><label>Result status<select value={status} onChange={e=>{setStatus(e.target.value);setPage(1);}}><option value="all">All students</option>{Object.entries(statusText).map(([v,label])=><option key={v} value={v}>{label}</option>)}</select></label><button className={c.button}>Search students</button><button type="button" className={c.button} disabled={!!download.busy} onClick={()=>exportFile('export',true)}>Download named Excel</button></form>
            {!namedData?<p className={c.empty} role="status">Loading audited student evidence…</p>:namedData.error?<p className={c.notice} role="alert">{String(namedData.error)}</p>:<>
              <div className={c.tableScroll}><table><thead><tr><th>Student / roll</th><th>Semester status</th><th>SGPA</th><th>Failed subjects</th><th>Details</th></tr></thead><tbody>{namedData.items.map(s=><tr key={s.id}><td><b>{s.name}</b><small>Roll {s.roll||'—'} · {s.enrollment||'Enrollment not recorded'}</small></td><td><span className={c.badge} data-status={s.result.status}>{statusText[s.result.status]}</span></td><td>{display(s.result.sgpa)}</td><td>{display(s.result.failed_subjects)}</td><td><button className={c.textButton} onClick={()=>openStudent(s.id)}>View semester history</button></td></tr>)}</tbody></table></div>
              {!namedData.items.length&&<p className={c.empty}>No students match this search.</p>}
              <nav className={c.pager}><span>{namedData.total} students · Page {namedData.page}/{namedData.pages}</span><button className={c.button} disabled={namedData.page<=1} onClick={()=>setPage(n=>n-1)}>Previous</button><button className={c.button} disabled={namedData.page>=namedData.pages} onClick={()=>setPage(n=>n+1)}>Next</button></nav>
            </>}
          </>}
        </section>}
        <details className={c.card}><summary>Calculation rules and data review</summary><p className={c.muted}>{data.method}</p><ul className={c.issues}>{Object.entries(data.audit).map(([k,v])=><li key={k}>{k.replaceAll('_',' ')}: {v}</li>)}</ul></details>
        <p className={c.footer}>{data.batch.name} · Snapshot {data.report_id} · {new Date(data.generated_at).toLocaleString()} · Working report</p>
      </>}
    </>}
    <dialog className={`${dialogStyle.dialog} ${c.page}`} ref={dialog} aria-labelledby="semester-student-title" onCancel={e=>{e.preventDefault();close();}} onClose={()=>{detailRequest.current?.abort();setStudent(null);}}>
      <header><h2 id="semester-student-title">Student semester history</h2><button className={c.button} aria-label="Close student history" onClick={close}>×</button></header><div className={dialogStyle.dialogBody}>{student?.loading?<p role="status">Loading academic history…</p>:student?.error?<p role="alert">{String(student.error)}</p>:student?.data&&<StudentHistory student={student.data}/>}</div>
    </dialog>
  </div></ReportsFrame>;
}
