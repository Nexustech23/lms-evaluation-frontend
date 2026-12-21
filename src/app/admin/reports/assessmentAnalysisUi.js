"use client";
import {useState} from 'react';
import s from './consolidated-co/co.module.css';
import a from './assessmentAnalysis.module.css';
export const format=v=>typeof v==='number'&&Number.isFinite(v)?Number(v.toFixed(2)).toString():'—';
const width=v=>typeof v==='number'&&Number.isFinite(v)?Math.min(100,Math.max(0,v)):0;
const LABELS={ready:'Results available',not_evaluated:'No evaluated evidence',small_group:'Fewer than 10 students',needs_review:'Needs review'};
const color={internal:'#327e77',external:'#456a94',indirect:'#9a8eab',unknown:'#b96058'};

export function InstrumentWeights({course}){
  const [all,setAll]=useState(false),rows=all?course.instruments:course.instruments.slice(0,6);
  return <section className={s.panel}><h2>How is assessment weighted?</h2><p className={s.hint}>Saved instrument weights on the full 100% direct basis. Surveys are shown separately and excluded from the direct total.</p>
    {!rows.length?<p className={s.empty}>No assessment instruments in this saved report.</p>:rows.map(row=><div className={a.weightRow} key={row.id}><span><b>{row.name}</b><small>{row.instrument} · {row.component}{row.component==='indirect'?' · excluded':''}</small></span><div className={a.track} role="img" aria-label={`${row.name}: ${format(row.weight)}%`}><i style={{width:`${width(row.weight)}%`,background:color[row.component]||color.unknown}}/></div><strong>{format(row.weight)}%</strong></div>)}
    {course.instruments.length>6&&<button className={a.button} onClick={()=>setAll(!all)}>{all?'Show fewer':`Show all ${course.instruments.length} instruments`}</button>}
    <p className={s.hint}>Direct total: <b>{format(course.direct_weight)}%</b> · Internal {format(course.weights.internal)}% · External {format(course.weights.external)}%</p>
  </section>;
}

export function MethodologyPanel({course}){
  return <><div className={a.twoColumns}><InstrumentWeights course={course}/><section className={s.panel}><h2>Saved targets and calculation</h2><div className={a.targetCards}><div><span>Student comparison</span><strong>{format(course.comparison_percent)}%</strong><small>Student CO score threshold used for cohort comparison</small></div><div><span>CO target level</span><strong>{format(course.target)}</strong><small>Target for the consolidated cohort level</small></div></div>
    <p className={a.formula}>Category level × category weight ÷ 100</p><p className={s.hint}>Add category contributions to get the consolidated CO level. Internal/external levels divide their contributions by their own component weights.</p>
    <details className={s.evidence}><summary>View saved cohort level bands</summary>{course.bands.length?<div className={s.tableScroll}><table><thead><tr><th>Students meeting comparison</th><th>Cohort level</th></tr></thead><tbody>{course.bands.map((b,i)=><tr key={i}><td>{format(b.min_percentage)}–{format(b.max_percentage)}%</td><td>{format(b.level)}</td></tr>)}</tbody></table></div>:<p>No saved bands available.</p>}</details>
  </section></div><section className={s.panel}><h2>How the result is built</h2><ol className={a.steps}><li><b>Counted assessment marks</b><span>Eligible student CO marks are pooled within each assessment category.</span></li><li><b>Comparison and cohort band</b><span>The share meeting the saved comparison percentage determines the category’s level.</span></li><li><b>Weighted CO result</b><span>Category contributions use the saved 100% internal/external basis. The combined level is compared with the saved CO target.</span></li></ol></section></>;
}

export function ContinuousPanel({course}){
  const [type,setType]=useState('all'),[selected,setSelected]=useState(''),[all,setAll]=useState(false);
  const filtered=course.instruments.filter(row=>type==='all'||row.instrument===type),rows=all?filtered:filtered.slice(0,8);
  const chosen=filtered.find(e=>e.id===selected)||filtered.find(e=>e.performance?.status==='ready')||filtered[0];
  return <><div className={a.twoColumns}><section className={s.panel}><div className={s.sectionHeading}><div><h2>Which assessments need attention?</h2><p className={s.hint}>Average assessed-mark %. Each instrument is separate; this is not a time trend.</p></div><select aria-label="Instrument type" value={type} onChange={e=>{setType(e.target.value);setSelected('');setAll(false);}}><option value="all">All types</option>{[...new Set(course.instruments.map(e=>e.instrument))].map(v=><option key={v}>{v}</option>)}</select></div>
    {!rows.length?<p className={s.empty}>No internal instruments in this selection. Check assessment types in Methodology.</p>:rows.map(row=>{const p=row.performance||{};return <button className={a.performanceRow} key={row.id} aria-pressed={chosen?.id===row.id} onClick={()=>setSelected(row.id)}><span><b>{row.name}</b><small>{row.instrument} · {p.students??'—'} students with valid evidence</small></span><span className={a.track}><i style={{width:`${width(p.average)}%`,background:'#327e77'}}/></span><strong>{p.average==null?'—':`${format(p.average)}%`}<small>{LABELS[p.status]||'Not available'}</small></strong></button>;})}
    {filtered.length>8&&<button className={a.button} onClick={()=>setAll(!all)}>{all?'Show fewer':`Show all ${filtered.length} instruments`}</button>}
    <p className={s.hint}>{course.excluded_instruments} external/survey instruments excluded · {course.unknown_instruments} need classification.</p>
  </section><section className={s.panel} aria-label="Selected assessment CO performance"><h2>{chosen?chosen.name:'Choose an assessment'}</h2><p className={s.hint}>Average student percentage for each assessed CO. Each CO can have a different evidence count.</p>
    {chosen&&<><p className={a.resultStatus}>{LABELS[chosen.performance?.status]||'Not available'} · Saved weight {format(chosen.weight)}%</p>{chosen.performance?.issues?.length>0&&<ul className={a.issues}>{chosen.performance.issues.map(issue=><li key={issue}>{issue}</li>)}</ul>}
      {(chosen.performance?.cos||[]).map(co=><div className={a.coRow} key={co.code}><span><b>{co.code}</b><small>{co.students} students</small></span><div className={a.track} role="img" aria-label={`${co.code}: ${format(co.average)}%`}><i style={{width:`${width(co.average)}%`,background:'#456a94'}}/></div><strong>{co.average==null?'—':`${format(co.average)}%`}</strong></div>)}
      {chosen.performance?.status==='small_group'&&<p className={s.notice}>Percentages are hidden for groups smaller than 10. This is not a zero result.</p>}
      {chosen.performance?.status==='not_evaluated'&&<p className={s.empty}>No usable evaluated evidence for this instrument yet.</p>}
    </>}
  </section></div><p className={s.hint}>These descriptive percentages use saved counted CO mark allocations. They are not final exam grades or cohort attainment levels. Weights are shown separately.</p></>;
}

export function InstrumentDetails({course,kind}){
  const [page,setPage]=useState(1),pages=Math.max(1,Math.ceil(course.instruments.length/8)),current=Math.min(page,pages);
  return <details className={s.panel}><summary className={a.detailsHeading}>Assessment instruments and evidence · {course.instruments.length}</summary><div className={s.tableScroll}><table><thead><tr>{['Assessment','Instrument','Component','Weight %','Date',...(kind==='continuous'?['Students','Average %','Status']:[])].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{course.instruments.slice((current-1)*8,current*8).map(e=><tr key={e.id}><td>{e.name}</td><td>{e.instrument}</td><td>{e.component}</td><td>{format(e.weight)}</td><td>{e.date?e.date.slice(0,10):'Not recorded'}</td>{kind==='continuous'&&<><td>{e.performance?.students??'—'}</td><td>{format(e.performance?.average)}</td><td>{LABELS[e.performance?.status]||'Not available'}</td></>}</tr>)}</tbody></table></div><nav className={s.pager}><button disabled={current<=1} onClick={()=>setPage(n=>n-1)}>Previous</button><span>Page {current} of {pages}</span><button disabled={current>=pages} onClick={()=>setPage(n=>n+1)}>Next</button></nav></details>;
}
