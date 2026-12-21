"use client";
import {useEffect,useState} from 'react';
import axios from 'axios';
import {useDownload} from '../scope';
import s from './co.module.css';
import c from './coverage.module.css';
const API='/api/reports/consolidated-co';
const value=n=>typeof n==='number'&&Number.isFinite(n)?Number(n.toFixed(2)).toString():'—';
const status={covered:'Recorded coverage',uncovered:'Uncovered',not_found:'Not found yet',needs_review:'Needs review'};
const choice=q=>q.choice?`Choose ${q.choice.answer_n} · ${q.choice.id}`:q.part_choice?'Internal part choices':'Required row';

export function CoverageCharts({data}){
  const [metric,setMetric]=useState('questions'),[expanded,setExpanded]=useState(false),[selected,setSelected]=useState(null),[page,setPage]=useState(1);
  const rows=expanded?data.cos:data.cos.slice(0,8),max=Math.max(1,...data.cos.map(row=>row[metric]||0));
  const selectedCo=data.cos.find(row=>row.code===selected),evidence=selectedCo?.evidence||[];
  return <>
    <div className={c.columns}>
      <section className={s.panel}><div className={s.sectionHeading}><div><h2>Which COs have question coverage?</h2><p className={s.hint}>Select a CO to inspect its saved question links.</p></div><select aria-label="Coverage chart measure" value={metric} onChange={e=>setMetric(e.target.value)}><option value="questions">Question count</option><option value="marks">Offered allocated marks</option></select></div>
        {!data.cos.length?<p className={s.empty}>No valid CO definitions are recorded for this course.</p>:<div className={c.bars}>{rows.map((row,index)=><button key={row.code+index} aria-pressed={selected===row.code} className={c.barRow} onClick={()=>{setSelected(row.code);setPage(1);}}><span><b>{row.code||'Missing code'}</b><small>{status[row.status]}</small></span><span className={s.track} role="img" aria-label={`${row.code}: ${value(row[metric])} ${metric==='marks'?'offered marks':'questions'}`}><i style={{width:`${Math.min(100,(row[metric]||0)/max*100)}%`,background:row.status==='covered'?'#327e77':'#c28c42'}}/></span><strong>{value(row[metric])}</strong></button>)}</div>}
        {data.cos.length>8&&<button className={c.textButton} onClick={()=>setExpanded(v=>!v)}>{expanded?'Show fewer COs':`Show all ${data.cos.length} COs`}</button>}
        <p className={s.hint}>Marks include all offered alternatives. They are not student scores or guaranteed student exposure.</p>
      </section>
      <section className={s.panel}><h2>What needs attention?</h2><p className={s.hint}>Recorded evidence and setup gaps stay separate.</p>
        <div className={c.attention}><strong>{data.summary.not_found}</strong><span>COs without valid recorded coverage</span></div>
        <ul className={c.list}>{data.cos.filter(row=>row.status!=='covered').slice(0,8).map((row,i)=><li key={row.code+i}><b>{row.code||'Missing code'}</b><span>{status[row.status]}</span></li>)}</ul>
        {data.summary.provisional&&<p className={c.notice}>Coverage is provisional while rubrics, paper provenance or CO definitions need review. “Not found yet” is not proof that a CO is absent from every paper.</p>}
        {!data.summary.assessments&&<p className={c.notice}>No saved assessments exist for this course offering.</p>}
        {data.summary.excluded_surveys>0&&<p className={s.hint}>{data.summary.excluded_surveys===1?'1 course-exit survey is':`${data.summary.excluded_surveys} course-exit surveys are`} not counted: surveys record opinions, not student assessment.</p>}
        {data.summary.assessments>0&&data.summary.complete_assessments<data.summary.assessments&&<p className={s.hint}>{data.summary.assessments-data.summary.complete_assessments} assessments need setup review. Ask the assigned faculty to save mappings in Evaluation Parameters.</p>}
      </section>
    </div>
    {selectedCo&&<section className={s.panel} aria-label="Selected CO question evidence"><div className={s.sectionHeading}><div><h2>{selectedCo.code} · Question evidence</h2><p className={s.hint}>{selectedCo.statement}</p></div><button className={c.textButton} onClick={()=>setSelected(null)}>Close evidence</button></div>
      <p>{selectedCo.questions} questions · {selectedCo.assessments} assessments · {value(selectedCo.marks)} offered allocated marks · {selectedCo.optional_questions} questions with choices</p>
      {evidence.length?<><div className={s.tableScroll}><table className={c.table}><thead><tr><th>Assessment</th><th>Question</th><th>CO marks</th><th>Choice</th></tr></thead><tbody>{evidence.slice((page-1)*10,page*10).map((row,i)=><tr key={i}><td>{row.assessment}</td><td>{row.section&&<small>{row.section} · </small>}{row.question}</td><td>{value(row.marks)}</td><td>{choice(row)}</td></tr>)}</tbody></table></div><nav className={s.pager}><button disabled={page===1} onClick={()=>setPage(n=>n-1)}>Previous</button><span>Page {page} of {Math.max(1,Math.ceil(evidence.length/10))}</span><button disabled={page*10>=evidence.length} onClick={()=>setPage(n=>n+1)}>Next</button></nav></>:<p className={s.empty}>No valid saved question allocation was found for this CO.</p>}
    </section>}
  </>;
}

function Assessment({data}){
  const [page,setPage]=useState(1);
  return <details className={c.assessment}><summary><span><b>{data.name}</b><small>{data.type} · {data.questions.length} saved question rows</small></span><span>{data.status==='complete'?'Complete saved mapping':'Needs review'}</span></summary>
    <div className={c.assessmentBody}><p className={s.hint}>Offered maximum: {value(data.offered_marks)} · Saved counted maximum: {value(data.total_marks)} · Paper version: {data.paper_match==='matched'?'Matched':data.paper_match==='stale'?'Changed — mapping excluded':'Not recorded (saved before versions were kept)'}</p>
      {!!data.issues.length&&<ul className={c.notice}>{data.issues.map(issue=><li key={issue}>{issue}</li>)}</ul>}
      {!data.questions.length?<p>No usable saved question mapping is available. Declared Covered COs alone are not counted.</p>:<><div className={s.tableScroll}><table className={c.table}><thead><tr><th>Question</th><th>Maximum</th><th>Saved CO allocation</th><th>Choice / review</th></tr></thead><tbody>{data.questions.slice((page-1)*10,page*10).map(row=><tr key={row.row}><td><b>{row.label}</b><small>{row.section}</small></td><td>{value(row.max_marks)}</td><td>{Object.entries(row.allocations).map(([code,marks])=>`${code}: ${value(marks)}`).join(' · ')||'Not counted — mapping unavailable'}</td><td>{choice(row)}{row.issues.map(issue=><small key={issue} className={s.bad}>{issue}</small>)}</td></tr>)}</tbody></table></div><nav className={s.pager}><button disabled={page===1} onClick={()=>setPage(n=>n-1)}>Previous</button><span>Page {page} of {Math.max(1,Math.ceil(data.questions.length/10))}</span><button disabled={page*10>=data.questions.length} onClick={()=>setPage(n=>n+1)}>Next</button></nav></>}
    </div>
  </details>;
}

export default function AssessmentCoverage({scope,query,account,enabled}){
  const programme=scope.programme,department=query.get('department')||'',batch=scope.batch,semester=scope.semester,search=query.get('search')||'',course=query.get('course')||'';
  const [options,setOptions]=useState(null),[response,setResponse]=useState(null),[attempt,setAttempt]=useState(0);
  const params={programme:programme||undefined,department:department||undefined,batch:batch||undefined,semester:semester||undefined};
  const optionKey=JSON.stringify([account,programme,department,batch,semester,search,course,attempt]);
  useEffect(()=>{
    if(!enabled)return;const controller=new AbortController();const timer=setTimeout(()=>axios.get(`${API}/coverage-options`,{params:{...params,search,selected:course||undefined},signal:controller.signal,timeout:15000,withCredentials:true})
      .then(r=>{if(!controller.signal.aborted)setOptions({key:optionKey,data:r.data});}).catch(e=>{if(!controller.signal.aborted)setOptions({key:optionKey,error:typeof e.response?.data?.detail==='string'?e.response.data.detail:'Course options could not be loaded.'});}),search?250:0);
    return()=>{clearTimeout(timer);controller.abort();};
  },[optionKey,enabled]);
  const currentOptions=options?.key===optionKey?options:null,filters=currentOptions?.data?.filters;
  const selected=course||currentOptions?.data?.courses?.[0]?.id||'';
  const reportKey=JSON.stringify([account,programme,department,batch,semester,selected,attempt]);
  useEffect(()=>{
    if(!enabled||!selected)return;const controller=new AbortController();
    axios.get(`${API}/coverage`,{params:{...params,course:selected},signal:controller.signal,timeout:20000,withCredentials:true})
      .then(r=>{if(!controller.signal.aborted)setResponse({key:reportKey,data:r.data});}).catch(e=>{if(!controller.signal.aborted)setResponse({key:reportKey,error:typeof e.response?.data?.detail==='string'?e.response.data.detail:'Coverage could not be prepared. Please retry.'});});
    return()=>controller.abort();
  },[reportKey,enabled]);
  const current=response?.key===reportKey?response:null,data=current?.data,download=useDownload(reportKey);
  const change=values=>scope.update({...values,view:'coverage',page:''});
  const pick=(label,selectedValue,items,onChange)=><label>{label}<select aria-label={label} value={selectedValue} onChange={e=>onChange(e.target.value)}><option value="">All</option>{items.map(row=><option key={row.id} value={row.id}>{row.name}</option>)}</select></label>;
  if(!enabled)return <p className={s.panel}>This report is available for colleges only.</p>;
  return <>
    <section className={s.panel}><div className={s.filters}>
      {pick('Programme',programme,filters?.programmes||[],v=>change({programme:v,department:'',batch:'',semester:'',course:''}))}
      {pick('Department',department,(filters?.departments||[]).filter(d=>!programme||d.programme_id===programme),v=>change({department:v,batch:'',course:''}))}
      {pick('Batch',batch,(filters?.batches||[]).filter(b=>(!programme||b.programme_id===programme)&&(!department||b.department_id===department)),v=>change({batch:v,semester:'',course:''}))}
      {pick('Semester',semester,(filters?.semesters||[]).map(n=>({id:String(n),name:String(n)})),v=>change({semester:v,course:''}))}
    </div><div className={s.filterBottom}><label className={s.search}>Find a course<input type="search" value={search} maxLength={150} onChange={e=>change({search:e.target.value,course:''})}/></label><div className={s.actions}><button className={c.textButton} onClick={()=>change({programme:'',department:'',batch:'',semester:'',search:'',course:''})}>Clear filters</button><button className={c.textButton} onClick={()=>setAttempt(n=>n+1)}>Refresh coverage</button></div></div>
      <label className={c.coursePicker}>Course offering<select aria-label="Course offering" value={selected} onChange={e=>change({course:e.target.value})}>{!currentOptions?.data?.courses.length&&<option value="">No matching courses</option>}{currentOptions?.data?.courses.map(row=><option key={row.id} value={row.id}>{row.name} · {row.code||'No code'} · {row.department} · {row.batch} · S{row.semester??'—'}</option>)}</select></label>
      {currentOptions?.data?.truncated&&<p className={c.notice}>Showing the first 1000 matching course offerings. Narrow the filters or search to find more.</p>}
    </section>
    {currentOptions?.error||current?.error?<p className={c.notice} role="alert">{currentOptions?.error||current.error} <button onClick={()=>setAttempt(n=>n+1)}>Retry</button></p>:!currentOptions?<p role="status" className={s.panel}>Loading course options…</p>:!selected?<p className={s.panel}>No courses match this selection.</p>:!data?<p role="status" className={s.panel}>Reading saved assessment mappings…</p>:<>
      <section className={s.panel}><div className={s.sectionHeading}><div><h2>{data.course.name}</h2><p className={s.hint}>{data.course.code} · {data.course.programme} · {data.course.department} · {data.course.batch} · Semester {data.course.semester??'—'}</p></div><div className={s.actions}>{['export','pdf'].map(format=><button key={format} disabled={!!download.busy} onClick={()=>download.run(format,`${API}/coverage/${format}`,{...params,course:selected,report_id:data.report_id},`co-assessment-coverage.${format==='pdf'?'pdf':'xlsx'}`)}>{download.busy===format?'Preparing…':format==='pdf'?'Download PDF':'Download Excel'}</button>)}</div></div></section>
      {download.failed&&<p role="alert" className={c.notice}>Download failed. Please retry.</p>}
      <div className={s.cards}>{[['COs with recorded coverage',`${data.summary.covered} / ${data.summary.cos}`,data.summary.coverage_percent===null?'Coverage not yet established':`${value(data.summary.coverage_percent)}% of defined COs`],['Assessments fully mapped',`${data.summary.complete_assessments} / ${data.summary.assessments}`,'Includes paper-version verification'],['Questions with valid mappings',`${data.summary.mapped_questions} / ${data.summary.questions}`,'Independent of answer evaluation'],['COs needing attention',data.summary.not_found,'Missing allocations or definition issues']].map(([label,note,hint])=><div className={c.metric} key={label}><span>{label}</span><strong>{note}</strong><small>{hint}</small></div>)}</div>
      <CoverageCharts key={data.report_id} data={data}/>
      <section className={s.panel}><h2>Assessment mapping details</h2><p className={s.hint}>Open an assessment to inspect printed question labels, CO marks and optional choices. Student answers are not used.</p>{data.assessments.length?data.assessments.map(row=><Assessment key={row.id} data={row}/>):<p className={s.empty}>No assessments are recorded for this course offering.</p>}</section>
      <details className={s.method}><summary>How this coverage is calculated</summary><p>{data.method}</p></details><p className={s.hint}>Saved snapshot: {data.report_id?.slice(0,8)} · {new Date(data.generated_at).toLocaleString()}</p>
    </>}
  </>;
}
