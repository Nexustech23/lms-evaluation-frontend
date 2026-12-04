"use client";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import axios from "axios";
import Link from "next/link";
import s from "./co.module.css";

export const present=value=>typeof value==="number" && Number.isFinite(value);
export const format=value=>present(value)?Number(value.toFixed(2)).toString():"—";
const width=(value,max)=>present(value)&&max>0?Math.min(100,Math.max(0,value/max*100)):0;

export function OverviewCharts({data,onCourse,onAttention}){
  const t=useTranslations("reports.consolidatedCo");
  return <div className={s.charts}>
    <section className={s.panel}><h2>{t("courseChart")}</h2><p className={s.hint}>{t("courseChartHint")}</p>
      {data.chart.length?<div className={s.rankings}>{data.chart.map(row=><button key={row.id} className={s.ranking} onClick={()=>onCourse(row.id)}>
        <span><b>{row.name}</b><small>{row.department} · {row.batch}</small></span>
        <span className={s.track} role="img" aria-label={t("metOf",{met:row.met,total:row.assessed})}><i style={{width:`${width(row.met,row.assessed)}%`}}/></span>
        <strong>{row.met}/{row.assessed}<small>{t("targetsMet")}</small></strong>
      </button>)}</div>:<p className={s.empty}>{t("noGraph")}</p>}
    </section>
    <section className={s.panel}><h2>{t("coverageTitle")}</h2><p className={s.hint}>{t("coverageHint")}</p>
      <div className={s.coverageValue}><strong>{data.summary.usable}</strong><span>{t("ofCourses",{total:data.summary.courses})}</span></div>
      <div className={s.coverageBar} role="img" aria-label={t("coverageLabel",{ready:data.summary.usable,attention:data.summary.attention})}>
        <i style={{width:`${width(data.summary.usable,data.summary.courses)}%`,background:"#327e77"}}/><i style={{width:`${width(data.summary.attention,data.summary.courses)}%`,background:"#c28c42"}}/>
      </div>
      <ul className={s.legend}><li><i style={{background:"#327e77"}}/>{t("usable")}<b>{data.summary.usable}</b></li><li><i style={{background:"#c28c42"}}/>{t("attention")}<b>{data.summary.attention}</b></li></ul>
      <button className={s.attentionAction} onClick={onAttention}>{t("reviewSetup")} ↗</button><p className={s.hint}>{t("missingNotZero")}</p>
    </section>
  </div>;
}

export function CoComparison({course}){
  const t=useTranslations("reports.consolidatedCo");
  return <div className={s.comparison}>
    <div className={s.legendInline}><span><i style={{background:"#456a94"}}/>{t("internal")}</span><span><i style={{background:"#327e77"}}/>{t("external")}</span><span><i style={{background:"#253e50"}}/>{t("combined")}</span><span>│ {t("target")}</span></div>
    <p className={s.hint}>{t("levelHint",{scale:format(course.scale)})}</p>
    {course.cos.map(co=><div key={co.code} className={s.coComparison}><div><b>{co.code}</b><span className={co.attained===true?s.good:co.attained===false?s.bad:s.muted}>{t(co.attained===true?"met":co.attained===false?"below":"unassessed")}</span></div>
      {[["internal",co.components.internal.level,"#456a94"],["external",co.components.external.level,"#327e77"],["combined",co.score,"#253e50"]].map(([key,value,color])=><div key={key} className={s.levelRow}><span>{t(key)}</span><div className={s.levelTrack} role="img" aria-label={`${co.code} ${t(key)}: ${format(value)}; ${t("target")}: ${format(co.target)}`}><i style={{width:`${width(value,course.scale)}%`,background:color}}/>{present(co.target)&&<em style={{left:`${width(co.target,course.scale)}%`}}/>}</div><b>{format(value)}</b></div>)}
    </div>)}
  </div>;
}

export function StudentHeatmap({students,codes,onSelect}){
  const t=useTranslations("reports.consolidatedCo");
  return <div className={s.tableScroll}><table className={s.heatmap}><thead><tr><th>{t("student")}</th>{codes.map(code=><th key={code}>{code}</th>)}</tr></thead><tbody>
    {students.map(row=><tr key={row.key}><th><button onClick={()=>onSelect(row)}><b>{row.name}</b><small>{t("roll")}: {row.roll_no||"—"} · {t("enrollment")}: {row.enrollment_no||"—"}</small>{!row.matched&&<small className={s.bad}>{t("unmatched")}</small>}</button></th>{codes.map(code=>{
      const value=row.cos[code]?.percent;
      return <td key={code}><button className={s.heatCell} style={{background:!present(value)?"#f1f3f6":`rgba(50,126,119,${.06+width(value,100)/100*.38})`,color:"#183b52"}} onClick={()=>onSelect(row)} aria-label={`${row.name}, ${code}: ${present(value)?`${format(value)}%`:t("unassessed")}`}>{present(value)?`${format(value)}%`:"—"}</button></td>;
    })}</tr>)}
  </tbody></table></div>;
}

export function CourseDetail({course,params,reportId}){
  const t=useTranslations("reports.consolidatedCo"),[tab,setTab]=useState("outcomes"),[students,setStudents]=useState(null),[error,setError]=useState(false),[search,setSearch]=useState(""),[page,setPage]=useState(1),[selected,setSelected]=useState(null);
  const key=JSON.stringify([reportId,course.id,search,page]);
  useEffect(()=>{
    if(tab!=="students")return;
    const controller=new AbortController();let timer=setTimeout(()=>{
      setError(false);axios.get("/api/reports/consolidated-co/students",{params:{...params,report_id:reportId,course:course.id,search,page},signal:controller.signal,withCredentials:true,timeout:20000})
        .then(r=>{if(!controller.signal.aborted)setStudents({key,data:r.data});}).catch(()=>{if(!controller.signal.aborted)setError(true);});
    },search?250:0);return()=>{clearTimeout(timer);controller.abort();};
  },[tab,key,reportId,course.id,search,page]);
  const current=students?.key===key?students.data:null;
  const related=new URLSearchParams({...Object.fromEntries(Object.entries(params).filter(([,v])=>!!v)),subject_id:course.id});
  return <>
    <div className={s.context}>{course.programme} · {course.department} · {course.batch} · {t("semester")} {course.semester??"—"}</div>
    <nav className={s.tabs} aria-label={t("courseViews")}>{["outcomes","students"].map(k=><button key={k} aria-pressed={tab===k} onClick={()=>setTab(k)}>{t(k)}</button>)}</nav>
    {tab==="outcomes"?<>
      {!!course.issues.length&&<div className={s.notice}><b>{t("setupRequired")}</b><ul>{course.issues.map(issue=><li key={issue}>{issue}</li>)}</ul></div>}
      <CoComparison course={course}/>
      <details className={s.evidence}><summary>{t("bands")}</summary><p>{t("comparison")}: {format(course.comparison_percent)}%</p><div className={s.tableScroll}><table><thead><tr><th>{t("range")}</th><th>{t("level")}</th></tr></thead><tbody>{course.bands.map((band,i)=><tr key={i}><td>{format(band.min_percentage)}–{format(band.max_percentage)}%</td><td>{format(band.level)}</td></tr>)}</tbody></table></div></details>
      <details className={s.evidence}><summary>{t("contributions")}</summary><p>{t("formula")}</p><div className={s.tableScroll}><table><thead><tr>{["co","internalContribution","externalContribution","combined","target"].map(k=><th key={k}>{t(k)}</th>)}</tr></thead><tbody>{course.cos.map(co=><tr key={co.code}><td>{co.code}</td><td>{format(co.components.internal.contribution)}</td><td>{format(co.components.external.contribution)}</td><td>{format(co.score)}</td><td>{format(co.target)}</td></tr>)}</tbody></table></div></details>
      <details className={s.evidence}><summary>{t("assessmentEvidence")}</summary><p className={s.hint}>{t("surveyNote")}</p><div className={s.tableScroll}><table><thead><tr>{["exam","component","weight","eligible","excluded"].map(k=><th key={k}>{t(k)}</th>)}</tr></thead><tbody>{course.exams.map(e=><tr key={e.id}><td>{e.name}</td><td>{t(["internal","external","indirect","unknown"].includes(e.component)?e.component:"unknown")}</td><td>{format(e.weight)}%</td><td>{e.eligible}</td><td>{e.excluded}</td></tr>)}</tbody></table></div></details>
      <details className={s.evidence}><summary>{t("coDefinitions")}</summary>{course.cos.map(co=><p key={co.code}><b>{co.code}</b> · {co.description||"—"}</p>)}</details>
      <div className={s.related}><Link href={`/admin/reports/course-outcome-register?${related}`}>{t("register")} ↗</Link><Link href={`/admin/reports/course-po-matrix?${related}`}>{t("mapping")} ↗</Link></div>
    </>:<>
      <p className={s.notice}>{t("privacy")}</p><p className={s.hint}>{t("studentHint")}</p>
      <div className={s.heatLegend} aria-label="0% – 100%"><span>0%</span><i/><span>100%</span><span>— {t("unassessed")}</span></div>
      <label className={s.search}>{t("findStudent")}<input type="search" value={search} maxLength={150} onChange={e=>{setSearch(e.target.value);setPage(1);setSelected(null);}}/></label>
      {error?<p role="alert">{t("error")}</p>:!current?<p role="status">{t("loadingStudents")}</p>:<>
        <StudentHeatmap students={current.students.items} codes={course.cos.map(c=>c.code)} onSelect={setSelected}/>
        {!current.students.total&&<p>{t("noStudents")}</p>}
        <nav className={s.pager}><button disabled={current.students.page<=1} onClick={()=>{setPage(n=>n-1);setSelected(null);}}>{t("previous")}</button><span>{t("page",{page:current.students.page,pages:current.students.pages})}</span><button disabled={current.students.page>=current.students.pages} onClick={()=>{setPage(n=>n+1);setSelected(null);}}>{t("next")}</button></nav>
      </>}
      {selected&&<section className={s.studentEvidence}><h3>{selected.name} · {t("roll")} {selected.roll_no||"—"}</h3><p>{t("questionEvidence")}</p>{selected.exams.map(exam=><details key={exam.id}><summary>{exam.name}</summary><div className={s.tableScroll}><table><thead><tr><th>{t("question")}</th><th>{t("co")}</th><th>{t("obtained")}</th><th>{t("maximum")}</th></tr></thead><tbody>{exam.questions.flatMap(q=>q.cos.map((co,i)=><tr key={`${q.question_no}-${co.co_code}-${i}`}><td>{q.question_no}</td><td>{co.co_code}</td><td>{format(co.obtained_marks)}</td><td>{format(co.max_marks)}</td></tr>))}</tbody></table></div></details>)}</section>}
    </>}
  </>;
}

export function CourseExplorer({data,params,reportId,onCourse}){
  const t=useTranslations("reports.consolidatedCo"),[selected,setSelected]=useState(null),dialog=useRef(null),trigger=useRef(null);
  useEffect(()=>{if(selected)dialog.current?.showModal();},[selected]);
  function open(row,event){trigger.current=event.currentTarget;setSelected(row);}
  return <section className={s.panel}><div className={s.sectionHeading}><div><h2>{t("explore")}</h2><p className={s.hint}>{t("matching",{total:data.courses.total})}</p></div><select aria-label={t("resultStatus")} value={params.status||"all"} onChange={e=>onCourse({status:e.target.value,page:""})}>{["all","ready","attention"].map(k=><option key={k} value={k}>{t(k)}</option>)}</select></div>
    <p className={s.hint}>{t("listScopeHint")}</p>
    <div className={s.courseList}>{data.courses.items.map(row=><button key={row.id} className={s.courseRow} onClick={event=>open(row,event)} aria-haspopup="dialog"><span><b>{row.name}</b><small>{row.code||"—"} · {row.department} · {row.batch} · {t("semester")} {row.semester??"—"}</small></span><span className={row.status==="ready"?s.good:s.warning}>{row.status==="ready"?t("metOf",{met:row.met,total:row.assessed}):t("setupRequired")}</span><span aria-hidden="true">↗</span></button>)}</div>
    {!data.courses.total&&<p className={s.empty}>{t("noCourses")}</p>}
    <nav className={s.pager}><button disabled={data.courses.page<=1} onClick={()=>onCourse({page:String(data.courses.page-1)})}>{t("previous")}</button><span>{t("page",{page:data.courses.page,pages:data.courses.pages})}</span><button disabled={data.courses.page>=data.courses.pages} onClick={()=>onCourse({page:String(data.courses.page+1)})}>{t("next")}</button></nav>
    <dialog ref={dialog} className={s.dialog} aria-labelledby="co-detail-title" onClose={()=>{setSelected(null);trigger.current?.focus();}}>{selected&&<><header><h2 id="co-detail-title">{selected.name}</h2><button autoFocus aria-label={t("close")} onClick={()=>dialog.current.close()}>×</button></header><div className={s.dialogBody}><CourseDetail key={selected.id} course={selected} reportId={reportId} params={{programme:params.programme,batch:params.batch,semester:params.semester}}/></div></>}</dialog>
  </section>;
}
