"use client";
import {useEffect,useState} from 'react';
import axios from 'axios';
import {useDownload} from '../scope';
import s from './co.module.css';
import d from './student.module.css';

const COLORS={under40:'#b95851','40to60':'#d09437','60to70':'#5078a3','70plus':'#2e827a',not_assessed:'#8a98a5'};
const number=value=>typeof value==='number'&&Number.isFinite(value)?Number(value.toFixed(2)).toString():'—';

export function StudentDistributionChart({data,onSelect,selectedCo,selectedBand}){
  const [all,setAll]=useState(false),rows=all?data.rows:data.rows.slice(0,6);
  return <section className={d.chart} aria-label="Student CO score distribution">
    <h3>How are students performing in each CO?</h3>
    <p className={s.hint}>Select a coloured segment to see its students. Each bar represents {data.total} students with saved assessment evidence.</p>
    <div className={d.legend}>{data.bands.map(b=><span key={b.id}><i style={{background:COLORS[b.id]}}/>{b.label}</span>)}</div>
    {!data.total?<p className={s.empty}>No eligible student evidence in this saved report. No scores have been assumed.</p>:<>
      <div className={d.axis}><span>Students</span><span>0%</span><span>100%</span></div>
      {rows.map(row=><div key={row.code} className={d.chartRow}>
        <button className={d.coButton} aria-pressed={selectedCo===row.code&&selectedBand==='all'} onClick={()=>onSelect(row.code,'all')}>{row.code}<small>{row.assessed} assessed</small></button>
        <div className={d.stack}>{data.bands.filter(b=>row.counts[b.id]>0).map(b=><button key={b.id} style={{width:`${row.counts[b.id]/row.total*100}%`,background:COLORS[b.id]}} aria-pressed={selectedCo===row.code&&selectedBand===b.id} aria-label={`${row.code}, ${b.label}: ${row.counts[b.id]} students`} title={`${b.label}: ${row.counts[b.id]} students (${number(row.counts[b.id]/row.total*100)}%)`} onClick={()=>onSelect(row.code,b.id)}>{row.counts[b.id]/row.total>=.09?row.counts[b.id]:''}</button>)}</div>
        <b>{row.total}</b>
      </div>)}
      {data.rows.length>6&&<button className={d.action} onClick={()=>setAll(!all)}>{all?'Show fewer COs':`Show all ${data.rows.length} COs`}</button>}
    </>}
    <details className={s.evidence}><summary>What do these ranges mean?</summary><p>These are student percentage ranges, not programme cohort attainment levels or pass/fail grades. A score of 40% starts the 40–&lt;60% range; 60% and 70% start their next ranges. Missing or incomplete scores stay “Not assessed”.</p><p>The graph uses the whole course offering. Search and score-band filters affect the student list below.</p></details>
  </section>;
}

export function StudentScoreTable({students,codes,onSelect}){
  return <div className={s.tableScroll}><table className={s.heatmap}><thead><tr><th>Student · roll number</th>{codes.map(code=><th key={code}>{code}</th>)}</tr></thead><tbody>
    {students.map(row=><tr key={row.key}><th><button onClick={()=>onSelect(row)} className={d.studentName}><b>{row.name}</b><small>Roll: {row.roll_no||'—'}</small><small>Enrollment: {row.enrollment_no||'—'}</small>{!row.matched&&<small className={s.bad}>Roster unmatched</small>}</button></th>{codes.map(code=>{
      const cell=row.distribution_values[code],value=cell?.percent;
      return <td key={code}><button className={d.score} style={{borderLeftColor:COLORS[cell?.band]||COLORS.not_assessed}} onClick={()=>onSelect(row)} aria-label={`${row.name}, ${code}: ${value==null?'Not assessed':`${number(value)}%`}`}><b>{value==null?'—':`${number(value)}%`}</b><small>{value==null?'Not assessed':'View evidence ↗'}</small></button></td>;
    })}</tr>)}
  </tbody></table></div>;
}

export default function StudentDistribution({course,params,reportId}){
  const [response,setResponse]=useState(null),[search,setSearch]=useState(''),[page,setPage]=useState(1),[co,setCo]=useState(''),[band,setBand]=useState('all'),[component,setComponent]=useState('combined'),[attempt,setAttempt]=useState(0),[selected,setSelected]=useState(null);
  const scope={programme:params.programme||undefined,batch:params.batch||undefined,semester:params.semester||undefined};
  const key=JSON.stringify([reportId,course.id,scope,search,page,co,band,component,attempt]);
  const download=useDownload(key);
  useEffect(()=>{
    const controller=new AbortController();
    const timer=setTimeout(()=>axios.get('/api/reports/consolidated-co/students',{params:{...scope,report_id:reportId,course:course.id,search,page,co:co||undefined,band,component},signal:controller.signal,withCredentials:true,timeout:20000})
      .then(r=>{if(!controller.signal.aborted)setResponse({key,data:r.data});})
      .catch(()=>{if(!controller.signal.aborted)setResponse({key,error:true});}),search?250:0);
    return()=>{clearTimeout(timer);controller.abort();};
  },[key]);
  const current=response?.key===key?response:null,data=current?.data;
  const choose=(code,bucket)=>{setCo(code);setBand(bucket);setPage(1);setSelected(null);};
  const change=fn=>event=>{fn(event.target.value);setPage(1);setSelected(null);};
  const exportParams={...scope,report_id:reportId,course:course.id,search,co:co||undefined,band,component};
  return <>
    <p className={s.notice}>Student names and roll numbers are shown here. Every view and download is recorded in the access log.</p>
    <div className={d.toolbar}><div><h3>Student CO score distribution</h3><p className={s.hint}>Choose a score range, then inspect students and their question evidence.</p></div><label>Assessment component<select aria-label="Assessment component" value={component} onChange={change(setComponent)}><option value="combined">Combined</option><option value="internal">Internal</option><option value="external">External</option></select></label></div>
    {current?.error?<p role="alert" className={s.notice}>The student report could not be loaded. <button className={d.action} onClick={()=>setAttempt(n=>n+1)}>Retry</button></p>:!data?<p role="status" className={s.empty}>Loading saved student results…</p>:<>
      <div className={d.summary}><span><b>{data.distribution.total}</b> students with evidence</span><span><b>{data.distribution.unmatched}</b> roster unmatched</span><span>Saved comparison threshold <b style={{marginLeft:5}}>{data.distribution.comparison_percent==null?'Not configured':`${number(data.distribution.comparison_percent)}%`}</b></span></div>
      <StudentDistributionChart data={data.distribution} selectedCo={co} selectedBand={band} onSelect={choose}/>
    </>}
    <section className={d.results} aria-label="Filtered student results">
      <div className={d.toolbar}><h3>Student list</h3><div className={d.exports}>{['export','pdf'].map(format=><button key={format} className={d.action} disabled={!data||!data.students.total||!!download.busy} onClick={()=>download.run(format,`/api/reports/consolidated-co/students/${format}`,exportParams,`student-co-distribution.${format==='pdf'?'pdf':'xlsx'}`)}>{download.busy===format?'Preparing…':format==='pdf'?'Download PDF':'Download Excel'}</button>)}</div></div>
      <div className={d.filters}>
        <label>CO<select aria-label="CO" value={co} onChange={e=>choose(e.target.value,'all')}><option value="">All COs</option>{course.cos.map(c=><option key={c.code} value={c.code}>{c.code}</option>)}</select></label>
        <label>Score band<select aria-label="Score band" value={band} disabled={!co} onChange={change(setBand)}><option value="all">All bands</option>{data?.distribution.bands.map(b=><option key={b.id} value={b.id}>{b.label}</option>)}</select></label>
        <label>Find a student<input type="search" maxLength={150} value={search} placeholder="Name, roll or enrollment number" onChange={change(setSearch)}/></label>
      </div>
      {(co||band!=='all'||search)&&<button className={d.action} onClick={()=>{choose('','all');setSearch('');}}>Clear student filters</button>}
      {download.failed&&<p role="alert" className={s.notice}>Download failed. Try a smaller selection or retry.</p>}
      {data&&<><p className={s.hint}>{data.students.total} matching students · {component} · {co||'all COs'} · {data.distribution.bands.find(b=>b.id===band)?.label||'all bands'}</p>
        <StudentScoreTable students={data.students.items} codes={co?[co]:course.cos.map(c=>c.code)} onSelect={setSelected}/>
        {!data.students.total&&<p className={s.empty}>No students match this selection.</p>}
        <nav className={s.pager} aria-label="Student result pages"><button disabled={data.students.page<=1} onClick={()=>{setPage(n=>n-1);setSelected(null);}}>Previous</button><span>Page {data.students.page} of {data.students.pages}</span><button disabled={data.students.page>=data.students.pages} onClick={()=>{setPage(n=>n+1);setSelected(null);}}>Next</button></nav>
      </>}
    </section>
    {data&&selected&&<section className={s.studentEvidence} aria-label="Selected student question evidence"><div className={d.toolbar}><h3>{selected.name} · Roll {selected.roll_no||'—'}</h3><button className={d.action} onClick={()=>setSelected(null)}>Close evidence</button></div><p className={s.hint}>Enrollment: {selected.enrollment_no||'—'} · Recorded question marks; the component selector changes the distribution, not these source marks.</p>{selected.exams.filter(exam=>component==='combined'||exam.component===component).map(exam=><details key={exam.id}><summary>{exam.name}</summary><div className={s.tableScroll}><table><thead><tr><th>Question</th><th>CO</th><th>Obtained</th><th>Maximum</th></tr></thead><tbody>{exam.questions.flatMap(q=>q.cos.filter(c=>!co||c.co_code===co).map((c,i)=><tr key={`${q.question_no}-${c.co_code}-${i}`}><td>{q.question_no}</td><td>{c.co_code}</td><td>{number(c.obtained_marks)}</td><td>{number(c.max_marks)}</td></tr>))}</tbody></table></div></details>)}</section>}
    {data&&<details className={s.evidence}><summary>How this student report is calculated</summary><p>{data.distribution.method}</p><p>Snapshot: {reportId}. The list and downloads use this exact saved snapshot.</p></details>}
  </>;
}
