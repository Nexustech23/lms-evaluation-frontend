"use client";
import {Suspense,useContext,useEffect,useRef,useState} from 'react';
import {useSearchParams,useRouter} from 'next/navigation';
import Link from 'next/link';
import axios from 'axios';
import {Download,RotateCw} from 'lucide-react';
import {AuthContext} from '@/app/AuthContext';
import ReportsFrame from '../reportsFrame';
import {useDownload} from '../scope';
import {Heatmap,CellDetail,SummaryCards} from './heatmapUi';
import c from './heatmap.module.css';

function Report(){
  const {user}=useContext(AuthContext),query=useSearchParams(),router=useRouter();
  const queryString=query.toString();
  const account=JSON.stringify([user?.id||user?._id||user?.email,user?.institute_id||user?.instituteId]),enabled=user?.role===2;
  const [response,setResponse]=useState(null),[attempt,setAttempt]=useState(0),[search,setSearch]=useState(query.get('search')||''),[detail,setDetail]=useState(null),[rebuilding,setRebuilding]=useState(false),[buildError,setBuildError]=useState('');
  const dialog=useRef(null),detailRequest=useRef(null),buildRequest=useRef(null);
  const outcome=['CO','PO','PSO'].includes(query.get('outcome'))?query.get('outcome'):'CO';
  const params={outcome,programme:query.get('programme')||undefined,department:query.get('department')||undefined,batch:query.get('batch')||undefined,semester:query.get('semester')||undefined,search:query.get('search')||'',status:query.get('status')||'all',sort:query.get('sort')||'course',outcome_code:query.get('outcome_code')||undefined,page:query.get('page')||1,page_size:query.get('page_size')||8};
  const key=JSON.stringify([account,params,attempt]),current=response?.key===key?response:null,envelope=current?.envelope,data=envelope?.data,download=useDownload(key);
  const filters=response?.account===account?response.envelope?.filters:null;
  const resolved=envelope?.scope||{},base={outcome,programme:resolved.programme,department:resolved.department,batch:resolved.batch,semester:resolved.semester};
  function change(values){const p=new URLSearchParams(query.toString());Object.entries(values).forEach(([k,v])=>v?p.set(k,v):p.delete(k));if(!('page' in values))p.delete('page');router.replace('?'+p.toString(),{scroll:false});}
  useEffect(()=>{setSearch(query.get('search')||'');},[query.get('search')]);
  useEffect(()=>{if(search===(query.get('search')||''))return;const t=setTimeout(()=>change({search}),300);return()=>clearTimeout(t);},[search,queryString]);
  useEffect(()=>{
    if(!enabled)return;const controller=new AbortController();let timer,inFlight=false;
    async function load(){if(inFlight||controller.signal.aborted)return;clearTimeout(timer);inFlight=true;let delay=15000;
      try{const r=await axios.get('/api/reports/outcome-heatmap',{params,signal:controller.signal,timeout:60000,withCredentials:true});if(controller.signal.aborted)return;setResponse({key,account,envelope:r.data,checkedAt:Date.now()});
        if(r.data.job&&['queued','running'].includes(r.data.job.state))delay=3000;
      }catch(e){if(!controller.signal.aborted)setResponse(previous=>({...((previous?.key===key)?previous:{}),key,account,error:typeof e.response?.data?.detail==='string'?e.response.data.detail:'Could not verify the latest results. Saved results remain visible; retrying automatically.'}));}
      finally{inFlight=false;if(!controller.signal.aborted)timer=setTimeout(load,document.visibilityState==='hidden'?60000:delay);}}
    const visible=()=>{if(document.visibilityState==='visible')void load();};
    document.addEventListener('visibilitychange',visible);load();return()=>{controller.abort();clearTimeout(timer);document.removeEventListener('visibilitychange',visible);};
  },[key,enabled]);
  useEffect(()=>{detailRequest.current?.abort();buildRequest.current?.abort();dialog.current?.close();setDetail(null);setRebuilding(false);setBuildError('');},[key,envelope?.report_id,envelope?.current_revision]);
  useEffect(()=>{if(detail)dialog.current?.showModal();},[detail]);
  useEffect(()=>()=>{detailRequest.current?.abort();buildRequest.current?.abort();},[]);
  async function open(course,code){detailRequest.current?.abort();const controller=new AbortController();detailRequest.current=controller;setDetail({course,code,loading:true});
    try{const r=await axios.get('/api/reports/outcome-heatmap/cell',{params:{...base,report_id:envelope.report_id,expected_revision:envelope.current_revision,course,code},signal:controller.signal,timeout:60000,withCredentials:true});if(!controller.signal.aborted)setDetail({course,code,data:r.data});}
    catch(e){if(!controller.signal.aborted)setDetail({course,code,error:e.response?.data?.detail||'Could not read this cell. Check the latest source snapshot.'});}}
  function close(){detailRequest.current?.abort();dialog.current?.close();setDetail(null);}
  async function rebuild(){buildRequest.current?.abort();const controller=new AbortController();buildRequest.current=controller;setRebuilding(true);setBuildError('');
    try{await axios.post('/api/reports/outcome-heatmap/rebuild',null,{params:base,signal:controller.signal,timeout:60000,withCredentials:true});if(!controller.signal.aborted)setAttempt(n=>n+1);}
    catch(e){if(!controller.signal.aborted)setBuildError(e.response?.data?.detail||'Could not request a rebuild. The dedicated report worker and Redis must be available.');}
    finally{if(!controller.signal.aborted)setRebuilding(false);}}
  const picker=(label,value,options,fn,all='All')=><label>{label}<select aria-label={label} value={value||''} onChange={e=>fn(e.target.value)}><option value="">{all}</option>{options.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label>;
  function exportFile(format){download.run(format,`/api/reports/outcome-heatmap/${format}`,{...base,search:params.search,status:params.status,sort:params.sort,outcome_code:params.outcome_code,report_id:envelope.report_id,expected_revision:envelope.current_revision},`${outcome.toLowerCase()}-attainment-heatmap.${format==='pdf'?'pdf':'xlsx'}`);}
  const savedDate=data?.generated_at?new Date(data.generated_at).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'}):'';
  const updating=!!envelope?.job&&['queued','running'].includes(envelope.job.state);
  const related=new URLSearchParams(Object.entries({...base,course:detail?.course}).filter(([k,v])=>k!=='outcome'&&v!==undefined&&v!==null&&v!=='')).toString();
  const links={register:`/admin/reports/course-outcome-register?${related}`,mapping:`/admin/reports/${outcome==='PSO'?'pso-attainment':'course-po-matrix'}?${related}`,attainment:`/admin/reports/${outcome==='CO'?'consolidated-co':outcome==='PO'?'direct-po':'pso-attainment'}?${related}`};
  return <ReportsFrame title="CO / PO / PSO Attainment Heatmap" compactHeader><div className={c.page}>
    <header className={c.heading}><div><span className={c.eyebrow}>LEARNING OUTCOMES</span><h1>Outcome attainment</h1><p className={c.muted}>Compare CO, PO and PSO results. Select a cell to see its calculation.</p></div><div className={c.actions}>
      <button className={c.button} aria-label="Check latest report" title="Check latest report" onClick={()=>setAttempt(n=>n+1)}><RotateCw size={17} aria-hidden="true"/></button>
      <details className={c.download}><summary aria-label="Download report"><Download size={16} aria-hidden="true"/><span>Download</span></summary><div>
        <button className={c.button} disabled={!data||!!download.busy} onClick={()=>exportFile('export')}>Download Excel</button><button className={c.button} disabled={!data||!!download.busy} onClick={()=>exportFile('pdf')}>Download PDF</button>
      </div></details></div></header>
    <nav className={c.tabs} aria-label="Outcome family">{[['CO','CO levels'],['PO','PO attainment'],['PSO','PSO attainment']].map(([value,label])=><button key={value} aria-pressed={outcome===value} onClick={()=>change({outcome:value,outcome_code:'',status:'all'})}>{label}</button>)}</nav>
    {!enabled?<section className={c.card}>Available to college Institute Admin accounts.</section>:<>
      <section className={`${c.card} ${c.scopeCard}`} aria-label="Academic selection"><div className={c.filters}>
        {picker('Programme',params.programme||resolved.programme,filters?.programmes||[],v=>change({programme:v,department:'',batch:'',semester:'',outcome_code:''}),'Choose programme')}
        {picker('Department',params.department,(filters?.departments||[]).filter(d=>!(params.programme||resolved.programme)||d.programme_id===(params.programme||resolved.programme)),v=>change({department:v,batch:'',outcome_code:''}))}
        {picker('Batch',params.batch||resolved.batch,(filters?.batches||[]).filter(b=>(!(params.programme||resolved.programme)||b.programme_id===(params.programme||resolved.programme))&&(!params.department||b.department_id===params.department)),v=>change({batch:v,semester:'',outcome_code:''}))}
        {picker('Semester',params.semester,(filters?.semesters||[]).map(n=>({id:n,name:`Semester ${n}`})),v=>change({semester:v,outcome_code:''}))}
      </div></section>
      {current?.error&&<p className={c.notice} role="alert">{current.error} <button className={c.button} onClick={()=>setAttempt(n=>n+1)}>Retry</button></p>}
      {download.failed&&<p className={c.notice} role="alert">Download failed or source records changed. Check latest before retrying.</p>}
      {buildError&&<p className={c.notice} role="alert">{String(buildError)}</p>}
      {!envelope&&!current?.error?<section className={c.card} role="status">Reading saved {outcome} evidence…</section>:envelope?.state==='choose_programme'?<section className={c.card}>Choose one programme. PO and PSO definitions from different programmes are kept separate.</section>:envelope&&!data?<section className={c.card} role="status"><h2>{updating?`Preparing latest ${outcome} results`:`No completed ${outcome} report yet`}</h2><p className={c.muted}>{updating?'The report is queued or calculating. Latest results will appear here automatically.':'The last update could not complete. Automatic retry is scheduled; you can retry now.'}</p>{!updating&&<button className={c.button} disabled={rebuilding} onClick={rebuild}>{rebuilding?'Requesting…':'Retry update now'}</button>}{envelope.job&&<p className={c.muted}>Update {envelope.job.state} · {envelope.job.progress?.processed??0}/{envelope.job.progress?.total??'—'} courses</p>}</section>:data&&<>
        {envelope.stale&&<div className={c.snapshot} role="status"><div><strong>{updating?'Updating results automatically':'Saved results · update needed'}</strong><span>Showing {savedDate} results until the latest calculation is published. Current target verdicts are unavailable.</span></div><button type="button" onClick={()=>{const e=document.getElementById('heatmap-source-status');if(e){e.open=true;e.scrollIntoView({block:'start',behavior:'smooth'});e.querySelector('summary')?.focus();}}}>Update options</button></div>}
        <SummaryCards data={data} stale={envelope.stale} unverified={!!current?.error}/>
        <section className={`${c.card} ${c.matrixCard}`}><div className={c.matrixHeading}><h2>{outcome} attainment heatmap</h2><span>{outcome==='CO'?'Course-specific levels':'Attainment % · 0–100'}</span><details className={c.readHelp}><summary>How to read</summary><p>{outcome==='CO'?'Each CO uses its own course scale. CO1 can mean a different outcome in each course; values are not averaged across courses.':'These are course-level direct attainment percentages, not mapping strengths.'} Grey saved values have no current target verdict. Select a cell for its statement, target and calculation.</p></details></div>
          <div className={c.toolbar}><label>Find a course<input value={search} maxLength={150} onChange={e=>setSearch(e.target.value)} placeholder="Course name, code or batch"/></label>{picker('Outcome',params.outcome_code,(data.outcome_options||[]).map(o=>({id:o.code,name:o.code})),v=>change({outcome_code:v}),'All outcomes')}<label>Courses to show<select aria-label="Courses to show" value={params.status} onChange={e=>change({status:e.target.value})}><option value="all">All courses</option><option value="below">With below-target cells</option><option value="met">With target-met cells</option><option value="attention">With cells needing attention</option></select></label></div>
          <div className={c.legend}><span><i className={c.green}/>Target met</span><span><i className={c.amber}/>Below target</span><span><i className={c.grey}/>{envelope.stale?'Saved / no current verdict':'Unavailable / no verdict'}</span><span>N/A = no positive mapping</span></div>
          <Heatmap data={data} family={outcome} onSelect={open} selected={detail} unverified={!!current?.error}/>
          <nav className={c.pager}><div><span>{data.total} matching courses</span><label>Rows<select aria-label="Rows per page" value={params.page_size} onChange={e=>change({page_size:e.target.value})}>{[8,16,32].map(n=><option key={n} value={n}>{n}</option>)}</select></label><label>Order<select aria-label="Course order" value={params.sort} onChange={e=>change({sort:e.target.value})}><option value="course">Course name</option><option value="semester">Semester, then course name</option><option value="attention">Needs attention first</option></select></label></div><div><span>Page {data.page}/{data.pages}</span><button className={c.button} disabled={data.page<=1} onClick={()=>change({page:String(data.page-1)})}>Previous</button><button className={c.button} disabled={data.page>=data.pages} onClick={()=>change({page:String(data.page+1)})}>Next</button></div></nav>
        </section>
        <details id="heatmap-source-status" className={`${c.card} ${c.notes}`}><summary>Source details &amp; update options</summary><p>{data.method}</p><p>Source format {data.source_rules} · source revision {data.source_revision??'unknown'} · checked revision {envelope.current_revision}. {data.dependency_id?`CO dependency ${data.dependency_id}.`:''}</p>{envelope.job&&<p>Source build {envelope.job.state}{envelope.job.stalled?' · this older job needs dedicated-worker recovery. Saved values above remain available.':''}</p>}<p>Rebuild recalculates the existing source report; it does not change marks or run AI grading. The dedicated report worker and Redis are required.</p><button className={c.button} disabled={rebuilding} onClick={rebuild}>{rebuilding?'Requesting…':'Rebuild source report'}</button></details>
        <p className={c.footer}>Saved {new Date(data.generated_at).toLocaleString()} · {current?.error?'Latest check unavailable':`Auto refresh on · Checked ${new Date(current.checkedAt).toLocaleTimeString()}`} · Cell counts, not student counts</p>
      </>}
    </>}
    <dialog ref={dialog} className={`${c.drawer} ${c.page}`} aria-labelledby="heatmap-cell-title" onCancel={e=>{e.preventDefault();close();}} onClose={()=>{detailRequest.current?.abort();setDetail(null);}}><header><h2 id="heatmap-cell-title">Outcome evidence</h2><button className={c.button} aria-label="Close outcome evidence" onClick={close}>×</button></header><div className={c.drawerBody}>{detail?.loading?<p role="status">Reading saved cell evidence…</p>:detail?.error?<p className={c.notice} role="alert">{String(detail.error)}</p>:detail?.data&&<CellDetail detail={detail.data} onSelect={open} links={links}/>}</div></dialog>
  </div></ReportsFrame>;
}

export default function Page(){return <Suspense fallback={null}><Report/></Suspense>;}
