"use client";
import {Suspense,useContext,useEffect,useState,useTransition} from 'react';
import {useSearchParams} from 'next/navigation';
import Link from 'next/link';
import axios from 'axios';
import {AuthContext} from '@/app/AuthContext';
import {COLLEGE,instituteTypeOf} from '@/institute/instituteKind';
import ReportsFrame from '../reportsFrame';
import {useScope,useDownload} from '../scope';
import s from './performance.module.css';
const API='/api/reports/faculty-performance';
const pct=v=>Number.isFinite(v)?`${v.toFixed(1)}%`:'—';

export function FacultyCharts({data,selected,onSelect,scopeQuery='',fresh=true,loading=false}){
 const [metric,setMetric]=useState('pass_pct'),[coursePage,setCoursePage]=useState(1),[search,setSearch]=useState('');
 const people=data.comparison||data.faculty.items,id=people.some(p=>p.id===selected)?selected:data.faculty.items[0]?.id||people[0]?.id,row=data.faculty.items.find(r=>r.id===id);
 useEffect(()=>{setCoursePage(1);setSearch('');},[id]);
 const label=metric==='pass_pct'?'Course pass rate':metric==='feedback_score'?'Teaching feedback':'Assigned offerings';
 const maximum=metric==='allocated'?Math.max(1,...people.map(r=>r.allocated)):100;
 const visible=people.filter(r=>`${r.name} ${r.employee_code||''}`.toLowerCase().includes(search.toLowerCase()));
 const courses=row?.courses||[],pages=Math.max(1,Math.ceil(courses.length/6));
 if(!people.length)return <section className={s.panel}><h2>No faculty allocations in this selection</h2><p className={s.footnote}>Choose another batch or inspect teaching load to assign course offerings.</p><Link href={`/admin/reports/faculty-teaching-load${scopeQuery}`}>Inspect teaching load ↗</Link></section>;
 return <><div className={s.analysis}>
 <section className={s.panel} aria-labelledby="faculty-chart-title"><div className={s.sectionHeading}><div><h2 id="faculty-chart-title">Faculty at a glance</h2><p>Select a teacher to inspect their courses.</p></div><span className={s.badge}>{people.length} faculty</span></div>
 <div className={s.chartTools}><label className={s.srOnly} htmlFor="faculty-find">Find a faculty member</label><input id="faculty-find" placeholder="Find faculty by name or employee code" value={search} onChange={e=>setSearch(e.target.value)}/><label className={s.srOnly} htmlFor="faculty-metric">Compare metric</label><select id="faculty-metric" value={metric} onChange={e=>setMetric(e.target.value)}><option value="pass_pct">Pass rate</option><option value="feedback_score">Feedback</option><option value="allocated">Course load</option></select></div>
 <div className={s.axis}><span>{label}</span><span>0{metric!=='allocated'?'%':''} — {maximum}{metric!=='allocated'?'%':''}</span></div>
 <div className={s.chart} role="group" aria-label={`${label} by faculty`}>{visible.map(person=><button type="button" disabled={loading} key={person.id} className={s.chartRow} aria-pressed={person.id===id} onClick={()=>onSelect(person)} aria-label={`${person.name}, ${label}: ${metric==='allocated'?person.allocated:pct(person[metric])}`}><span className={s.person}>{person.name||'Name not recorded'}<small>{person.allocated} offerings · {person.available} with results</small></span><span className={s.track}><i style={{width:`${Math.max(0,Math.min(100,(person[metric]??0)/maximum*100))}%`}}/></span><strong>{metric==='allocated'?person.allocated:pct(person[metric])}</strong></button>)}{!visible.length&&<p className={s.empty}>No matching faculty. Try another name.</p>}</div>
 <p className={s.footnote}>Compare within the same batch and semester. Course results reflect cohort and subject context; they are not a teaching-quality ranking.</p></section>
 <section className={`${s.panel} ${s.profile}`} aria-label="Selected faculty"><div className={s.sectionHeading}><h2>Selected faculty</h2><span className={s.badge}>Course evidence</span></div>
 <label className={s.srOnly} htmlFor="faculty-select">Inspect a faculty member</label><select id="faculty-select" disabled={loading} value={id||''} onChange={e=>onSelect(people.find(p=>p.id===e.target.value))}>{people.map(p=><option value={p.id} key={p.id}>{p.name} · {p.employee_code||'—'}</option>)}</select>
 {row?<><div className={s.identity}><span className={s.avatar} aria-hidden="true">{row.name?.split(' ').filter(x=>!['Dr.','Prof.'].includes(x)).slice(0,2).map(x=>x[0]).join('')||'F'}</span><div><h3>{row.name}</h3><p>{row.designation}{row.employee_code?` · ${row.employee_code}`:''}</p></div></div>
 <div className={s.profileStats}><div><span>Course pass rate</span><strong>{pct(row.pass_pct)}</strong><small>{row.passed_results??'—'} / {row.classified_results??'—'} course results</small></div><div><span>Teaching feedback</span><strong>{pct(row.feedback_score)}</strong><small>{row.feedback_courses} / {row.allocated} offerings covered</small></div></div>
 <div className={s.coverage}><div><strong>{row.available} / {row.allocated}</strong><span>offerings with results</span></div><span className={s.track}><i style={{width:`${row.allocated?row.available/row.allocated*100:0}%`}}/></span></div>
 <div className={s.profileNotes}><span>{row.feedback_responses??0} feedback responses across courses</span><span>{row.review||0} offerings need result review</span>{row.inactive&&<span>Inactive faculty profile</span>}</div>
 {row.partial&&<p className={s.notice}>Some assigned courses have no publishable result. They are excluded from the pass rate.</p>}</>:<p className={s.empty} role="status">Loading selected faculty…</p>}
 {!fresh&&<p className={s.notice}>Saved results shown while the latest records are checked.</p>}</section></div>
 <section className={s.panel} aria-labelledby="faculty-courses-title"><div className={s.sectionHeading}><div><h2 id="faculty-courses-title">{row?`${row.name}'s courses`:'Course results'}</h2><p>Separate rows for each batch and semester. Open Evidence for the underlying counts.</p></div><span className={s.badge}>{courses.length} offerings</span></div>
 <div className={s.tableScroll} tabIndex={0} role="region" aria-label="Faculty course results"><table><thead><tr><th>Course</th><th>Batch / semester</th><th>Pass rate</th><th>Feedback</th><th>Evidence</th></tr></thead><tbody>{courses.slice((coursePage-1)*6,coursePage*6).map(c=><tr key={c.id}><th scope="row">{c.name}<small>{c.code||'Code not recorded'}</small></th><td>{c.batch}<small>Semester {c.semester??'—'}</small></td><td><div className={s.tableBar}><span className={s.track}><i style={{width:`${c.pass_pct??0}%`}}/></span><b>{pct(c.pass_pct)}</b></div><small>{c.status==='available'?`${c.passed} / ${c.appeared} passed`:c.status==='suppressed'?'Small group — hidden':'Results unavailable'}</small></td><td><b>{pct(c.feedback?.score)}</b><small>{c.feedback?.responses!=null?`${c.feedback.responses} responses`:'Not collected'}</small></td><td><details><summary>Evidence</summary><p>Classified: {c.appeared??'—'} · failed: {c.failed??'—'}</p><p>Stale: {c.stale??'—'} · conflicts: {c.conflicts??'—'} · unclassified: {c.unclassified??'—'}</p><p>Feedback cycle: {c.feedback?.period||'Not recorded'}{c.feedback?.synthetic?' · Demo feedback':''}</p></details></td></tr>)}</tbody></table>{row&&!courses.length&&<p className={s.empty}>No course offerings in this selection.</p>}</div>
 <div className={s.pager}><span>Result totals count course results, not unique students.</span><div><button disabled={coursePage<=1} onClick={()=>setCoursePage(n=>n-1)}>Previous</button><span>{coursePage} / {pages}</span><button disabled={coursePage>=pages} onClick={()=>setCoursePage(n=>n+1)}>Next</button></div></div></section>
 <details className={`${s.panel} ${s.details}`}><summary>Data coverage and calculation</summary><p>{data.method}</p><p>Unassigned: {data.allocation_gaps.unassigned} · unresolved faculty links: {data.allocation_gaps.unresolved} · unmatched transcript entries: {data.unresolved_transcript_entries}</p><Link href={`/admin/reports/faculty-teaching-load${scopeQuery}`}>Inspect teaching load ↗</Link></details></>;
}

function Report(){
 const {user}=useContext(AuthContext),scope=useScope(),query=useSearchParams(),enabled=instituteTypeOf(user)===COLLEGE;
 const [isPending,startTransition]=useTransition();
 const [answer,setAnswer]=useState(null),[attempt,setAttempt]=useState(0),[error,setError]=useState(''),[rebuilding,setRebuilding]=useState(false),[selected,setSelected]=useState(query.get('faculty')||'');
 const account=JSON.stringify([user?.id||user?._id,user?.email,user?.institute_id]),scopeKey=JSON.stringify([account,scope.programme,scope.batch,scope.semester]);
 const params={programme:scope.programme||undefined,batch:scope.batch||undefined,semester:scope.semester||undefined,page:query.get('page')||1};
 const key=JSON.stringify([scopeKey,params.page,attempt]),download=useDownload(key),snapshot=answer?.scopeKey===scopeKey?answer:null,data=snapshot?.value?.data;
 const filters=snapshot?.value?.filters||data?.filters,active=answer?.key===key,fresh=!isPending&&active&&!error&&!snapshot?.value?.stale&&data?.rules==='faculty-performance-v2';
 useEffect(()=>{setSelected(query.get('faculty')||'');},[scopeKey,query.get('faculty')]);
 useEffect(()=>{if(!enabled)return;let timer,failures=0,inFlight=false;const controller=new AbortController();
  async function load(){if(inFlight||controller.signal.aborted)return;clearTimeout(timer);inFlight=true;try{const r=await axios.get(API,{params,withCredentials:true,signal:controller.signal,timeout:25000});if(controller.signal.aborted)return;setAnswer({key,scopeKey,value:r.data});setError('');failures=0;const updating=r.data.stale||['preparing','updating'].includes(r.data.state);timer=setTimeout(load,document.visibilityState==='hidden'?60000:updating?3000:15000);
  }catch(e){if(controller.signal.aborted)return;failures++;setError(e.response?.status===401?'Your session expired. Sign in again.':'Could not update this report. Saved results remain visible.');if(failures<3&&e.response?.status!==401)timer=setTimeout(load,failures*3000);}finally{inFlight=false;}}
  const resume=()=>{if(document.visibilityState==='visible')load();};document.addEventListener('visibilitychange',resume);
  load();return()=>{controller.abort();clearTimeout(timer);document.removeEventListener('visibilitychange',resume);};
 },[key,enabled]);
 function change(values){setError('');startTransition(()=>scope.update({...values,page:'',faculty:''}));}
 function select(person){if(!person||isPending||!active)return;setSelected(person.id);startTransition(()=>scope.update({faculty:person.id,page:String(person.page||1)}));}
 async function rebuild(){setRebuilding(true);try{await axios.post(`${API}/rebuild`,null,{params:{...params,page:undefined},withCredentials:true,timeout:20000});setAttempt(n=>n+1);}catch{setError('Could not request an update. Please retry.');}finally{setRebuilding(false);}}
 const pick=(label,value,options,onChange)=><label>{label}<select aria-label={label} value={value||''} onChange={e=>onChange(e.target.value)}><option value="">All</option>{options.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>;
 return <ReportsFrame title="Faculty Teaching Performance" compactHeader><div className={s.page}><header className={s.header}><div><span className={s.eyebrow}>FACULTY · TEACHING EVIDENCE</span><h1>Faculty Teaching Performance</h1><p>Compare course results, inspect teaching feedback, and find gaps in coverage.</p></div><div className={s.actions}><Link href="/admin/reports">Reports ↗</Link><details><summary>Download ▾</summary><div>{['export','pdf'].map(format=><button key={format} disabled={!data||!!download.busy} onClick={()=>download.run(format,`${API}/${format}`,{...params,page:undefined,report_id:snapshot.value.report_id},`faculty-performance.${format==='pdf'?'pdf':'xlsx'}`)}>{download.busy===format?'Preparing…':format==='pdf'?'PDF':'Excel'}</button>)}</div></details></div></header>
 {!enabled?<section className={s.panel}>Available to college Institute Admin accounts.</section>:<>
 <section className={`${s.panel} ${s.filters}`} aria-label="Report filters">{pick('Programme',scope.programme,filters?.programmes||[],v=>change({programme:v,batch:''}))}{pick('Batch',scope.batch,(filters?.batches||[]).filter(b=>!scope.programme||b.programme_id===scope.programme),v=>change({batch:v}))}{pick('Semester',scope.semester,(filters?.semesters||[]).map(n=>({id:n,name:`Semester ${n}`})),v=>change({semester:v}))}<div className={s.filterActions}><button onClick={()=>change({programme:'',batch:'',semester:''})}>Clear</button><button disabled={rebuilding} onClick={rebuild}>{rebuilding?'Updating…':'Refresh'}</button></div></section>
 <div className={s.status} role="status"><span className={fresh?s.current:s.updating}>{fresh?'● Up to date':error?'● Update interrupted':'● Updating results'}</span><span>{data?`Saved ${new Date(data.generated_at).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}`:'Preparing your report…'}</span><span>Batch offerings are counted separately</span></div>
 {error&&<div className={s.notice} role="alert">{error} <button onClick={()=>setAttempt(n=>n+1)}>Retry</button></div>}{download.failed&&<p className={s.notice} role="alert">Download failed. Please try again.</p>}
 {data?<><div className={s.kpis}>{[['Faculty teaching','faculty','With assigned courses'],['Course offerings','allocated','Across the selected scope'],['Results available','available','Offerings with publishable results'],['Need attention','attention','Faculty with gaps or review items']].map(([title,k,hint])=><article key={k}><span>{title}</span><strong>{data.summary[k]}</strong><small>{hint}</small></article>)}</div><FacultyCharts data={data} selected={selected} onSelect={select} scopeQuery={scope.query} fresh={fresh&&!isPending} loading={isPending||!active}/></>:<section className={`${s.panel} ${s.empty}`} role="status"><h2>{snapshot?.value?.state==='failed'?'Report update failed':'Loading faculty evidence'}</h2><p>{snapshot?.value?.state==='failed'?'Use Refresh to retry the calculation.':'Preparing comparison charts and course results…'}</p></section>}</>}
 </div></ReportsFrame>;
}
export default function Page(){return <Suspense fallback={null}><Report/></Suspense>;}

