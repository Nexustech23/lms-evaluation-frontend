"use client";
import {Suspense,useContext,useEffect,useState} from 'react';
import {useSearchParams} from 'next/navigation';
import Link from 'next/link';
import axios from 'axios';
import {AuthContext} from '@/app/AuthContext';
import {COLLEGE,instituteTypeOf} from '@/institute/instituteKind';
import ReportsFrame from './reportsFrame';
import {useScope,useDownload} from './scope';
import {MethodologyPanel,ContinuousPanel,InstrumentDetails} from './assessmentAnalysisUi';
import s from './consolidated-co/co.module.css';
import a from './assessmentAnalysis.module.css';
const TITLES={methodology:'Outcome Assessment Methodology',continuous:'Continuous Assessment'};

function Report({kind}){
  const scope=useScope(),query=useSearchParams(),{user}=useContext(AuthContext);
  const department=query.get('department')||'',course=query.get('course')||'',search=query.get('search')||'';
  const [response,setResponse]=useState(null),[attempt,setAttempt]=useState(0),[rebuilding,setRebuilding]=useState(false),[failed,setFailed]=useState(false);
  const account=JSON.stringify([user?.id||user?._id||user?.email,user?.institute_id||user?.instituteId]);
  const params={programme:scope.programme||undefined,batch:scope.batch||undefined,semester:scope.semester||undefined,department:department||undefined,course:course||undefined,search};
  const key=JSON.stringify([account,kind,params,attempt]),enabled=instituteTypeOf(user)===COLLEGE,api=`/api/reports/assessment-analysis/${kind}`;
  useEffect(()=>{
    if(!enabled)return;const controller=new AbortController();let timer;const started=Date.now();
    async function load(){try{const {data}=await axios.get(api,{params,signal:controller.signal,timeout:20000,withCredentials:true});if(controller.signal.aborted)return;
      setResponse({key,account,envelope:data});if(['preparing','updating'].includes(data.state)&&Date.now()-started<30*60*1000)timer=setTimeout(load,document.visibilityState==='hidden'?15000:2000);
    }catch(error){if(!controller.signal.aborted)setResponse({key,account,error:error.response?.status===403?'college':'error'});}}
    timer=setTimeout(load,search?250:0);return()=>{clearTimeout(timer);controller.abort();};
  },[key,enabled]);
  const current=response?.key===key?response:null,envelope=current?.envelope,data=envelope?.data;
  const filters=response?.account===account?(response.envelope?.data?.filters||response.envelope?.filters):null;
  const selected=data?.selected_course,download=useDownload(key),change=values=>scope.update({...values,page:''});
  const relatedQuery=new URLSearchParams(Object.entries({...params,course:selected?.id||params.course}).filter(([,value])=>value!==undefined&&value!=='')).toString();
  async function refresh(){setRebuilding(true);setFailed(false);try{await axios.post('/api/reports/consolidated-co/rebuild',null,{params:{programme:params.programme,batch:params.batch,semester:params.semester},withCredentials:true,timeout:15000});setAttempt(n=>n+1);}catch{setFailed(true);}finally{setRebuilding(false);}}
  const picker=(label,value,options,fn)=><label>{label}<select aria-label={label} value={value} onChange={e=>fn(e.target.value)}><option value="">All</option>{options.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label>;
  const path=kind==='methodology'?'assessment-methodology':'continuous-assessment';
  return <ReportsFrame title={TITLES[kind]} compactHeader><header className={s.heading}><div><span className={s.eyebrow}>ASSESSMENT · {kind==='methodology'?'SAVED SETUP':'INTERNAL PERFORMANCE'}</span><h1>{TITLES[kind]}</h1><p>{kind==='methodology'?'Understand assessment instruments, weights, targets and how CO results are calculated.':'Compare internal assessments and inspect the CO evidence behind each result.'}</p></div><Link href={`/admin/reports${scope.query}`}>Reports ↗</Link></header>
    <nav className={a.toolbar} aria-label="Assessment reports">{[['assessment-methodology','Methodology'],['continuous-assessment','Continuous assessment'],['consolidated-co','CO attainment']].map(([route,label])=><Link key={route} aria-current={path===route?'page':undefined} href={`/admin/reports/${route}${relatedQuery?'?'+relatedQuery:''}`}>{label}</Link>)}</nav>
    {!enabled||current?.error==='college'?<p className={s.panel}>Available for college Institute Admin accounts.</p>:<>
      <section className={s.panel} aria-label="Assessment report filters"><div className={s.filters}>
        {picker('Programme',scope.programme,filters?.programmes||[],v=>change({programme:v,department:'',batch:'',semester:'',course:''}))}
        {picker('Department',department,(filters?.departments||[]).filter(d=>!scope.programme||d.programme_id===scope.programme),v=>change({department:v,batch:'',course:''}))}
        {picker('Batch',scope.batch,(filters?.batches||[]).filter(b=>(!scope.programme||b.programme_id===scope.programme)&&(!department||b.department_id===department)),v=>change({batch:v,semester:'',course:''}))}
        {picker('Semester',scope.semester,(filters?.semesters||[]).map(n=>({id:String(n),name:String(n)})),v=>change({semester:v,course:''}))}
      </div><div className={a.scopeControls}><label>Find a course<input type="search" maxLength={150} value={search} placeholder="Course name, code, department or batch" onChange={e=>change({search:e.target.value,course:''})}/></label><label>Course offering<select aria-label="Course offering" value={selected?.id||course} onChange={e=>change({course:e.target.value})}><option value="">Choose a course</option>{(data?.course_options||[]).map(c=><option key={c.id} value={c.id}>{c.name} · {c.department} · {c.batch} · S{c.semester??'—'}</option>)}</select></label></div>
      <div className={s.actions} style={{marginTop:14,justifyContent:'flex-end'}}><button onClick={()=>change({programme:'',department:'',batch:'',semester:'',course:'',search:''})}>Clear filters</button><button disabled={rebuilding} onClick={refresh}>{rebuilding?'Preparing…':'Refresh report'}</button></div></section>
      {(failed||download.failed)&&<p role="alert" className={s.notice}>The request failed. Retry or choose a smaller selection.</p>}
      {current?.error?<p role="alert" className={s.panel}>Could not load the report. <button onClick={()=>setAttempt(n=>n+1)}>Retry</button></p>:!data?<section className={s.panel} role="status"><h2>{envelope?.state==='failed'?'Report build failed':'Preparing saved assessment report…'}</h2><p className={s.hint}>This view shares the CO report’s saved calculation. It does not start student grading.</p>{envelope?.job?.progress?.total>0&&<progress value={envelope.job.progress.processed||0} max={envelope.job.progress.total}/>}<button className={a.button} onClick={refresh} disabled={rebuilding}>Retry build</button></section>:<>
        {(envelope.stale||envelope.state==='updating'||envelope.state==='failed')&&<p className={s.notice}>Showing the last saved report. {envelope.state==='failed'?'The update failed; retry refresh.':'An updated snapshot is being prepared.'}</p>}
        <div className={a.metrics}>{(kind==='methodology'?[['Courses in selection',data.summary.courses,'Each batch offering is separate'],['Setup complete',data.summary.configured,'Saved weights, bands and target'],['Needs setup',data.summary.attention,'Missing or invalid configuration']]:[['Internal instruments',selected?.instruments.length||0,'For the selected course offering'],['Results available',selected?.instruments.filter(e=>e.performance?.status==='ready').length||0,'Groups with at least 10 students'],['No published percentage',selected?.instruments.filter(e=>e.performance?.status!=='ready').length||0,'No data, review or small groups']]).map(([label,value,hint])=><div key={label}><span>{label}</span><strong>{kind==='continuous'&&selected?.available===false?'\u2014':value}</strong><small>{hint}</small></div>)}</div>
        {!selected?<p className={s.panel}>No courses match this selection.</p>:<><section className={`${s.panel} ${a.courseContext}`}><div><h2>{selected.name}</h2><p className={s.hint}>{selected.code||'Code not recorded'} · {selected.programme} · {selected.department} · {selected.batch} · Semester {selected.semester??'—'}</p></div><div className={s.actions}>{['export','pdf'].map(format=><button key={format} disabled={!!download.busy} onClick={()=>download.run(format,`${api}/${format}`,{...params,course:selected.id,report_id:envelope.report_id},`assessment-${kind}.${format==='pdf'?'pdf':'xlsx'}`)}>{download.busy===format?'Preparing…':format==='pdf'?'Download PDF':'Download Excel'}</button>)}</div></section>
          {!!selected.configuration_issues.length&&<details className={s.notice} open={!selected.available}><summary>{selected.available?'Setup needs attention':'Assessment detail needs a newer snapshot'}</summary><ul>{selected.configuration_issues.map(issue=><li key={issue}>{issue}</li>)}</ul></details>}
          {selected.available&&(kind==='methodology'?<MethodologyPanel key={`analysis:${data.report_id}:${selected.id}`} course={selected}/>:<ContinuousPanel key={`analysis:${data.report_id}:${selected.id}`} course={selected}/>)}
          <InstrumentDetails key={`details:${data.report_id}:${selected.id}`} course={selected} kind={kind}/>
        </>}
        <details className={s.method}><summary>Calculation and source notes</summary><p>{data.method}</p><p>Calculated on {new Date(data.generated_at).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}. Downloads match what this page shows for the selected course.</p></details>
      </>}
    </>}
  </ReportsFrame>;
}
export default function AssessmentAnalysisPage({kind}){return <Suspense fallback={null}><Report kind={kind}/></Suspense>;}
