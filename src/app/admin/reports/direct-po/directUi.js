"use client";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import axios from "axios";
import s from "./direct.module.css";
export const present=v=>typeof v==="number"&&Number.isFinite(v);
export const format=v=>present(v)?Number(v.toFixed(2)).toString():"—";
const width=v=>present(v)?Math.min(100,Math.max(0,v)):0;
export const OutcomeReportContext=createContext({namespace:"reports.directPo",api:"/api/reports/direct-po",family:"PO"});
function useOutcomeTranslations(){const config=useContext(OutcomeReportContext);return useTranslations(config.namespace);}

export function CourseHeatmap({group,onCourse}){
  const t=useOutcomeTranslations();
  return <><p className={s.hint}>{t("heatmapHint",{shown:group.heatmap.length,total:group.heatmap_total})}</p><div className={s.tableScroll}><table className={s.heatmap}><thead><tr><th>{t("course")}</th>{group.columns.map(c=><th key={c.code}>{c.code}</th>)}</tr></thead><tbody>{group.heatmap.map(row=><tr key={row.id}><th><button onClick={()=>onCourse(row.id)}><b>{row.name}</b><small>{row.code||"—"} · {row.batch} · {t("semester")} {row.semester??"—"}</small></button></th>{group.columns.map(({code})=>{
    const p=row.po[code],value=p?.percent;
    return <td key={code}><button className={s.heatCell} style={{background:present(value)?`rgba(69,106,148,${.06+width(value)/100*.38})`:"#f0f3f6"}} onClick={()=>onCourse(row.id,code)} aria-label={`${row.name}, ${code}: ${present(value)?format(value)+"%":t(p?.status||"unassessed")}`}>{present(value)?`${format(value)}%`:"—"}</button></td>;
  })}</tr>)}</tbody></table></div><div className={s.heatLegend}><span>0%</span><i/><span>100%</span><span>— {t("unassessed")}</span></div></>;
}

export function OverviewCharts({data,onCourse,onPo,onAttention}){
  const t=useOutcomeTranslations(),[focus,setFocus]=useState(""),[tab,setTab]=useState("overview"),[expanded,setExpanded]=useState(false);
  const group=data.groups.find(g=>g.id===focus)||data.groups[0];
  if(!group)return <section className={s.panel}><h2>{t("chartTitle")}</h2><p>{t("noGraph")}</p></section>;
  const ordered=[...group.po].sort((a,b)=>(a.percent??101)-(b.percent??101)||a.code.localeCompare(b.code,undefined,{numeric:true}));
  const shown=expanded?ordered:ordered.slice(0,6),counts={complete:group.po.filter(p=>p.status==="ready").length,provisional:group.po.filter(p=>p.status==="partial").length,unavailable:group.po.filter(p=>!present(p.percent)).length};
  return <section className={s.panel}><div className={s.sectionHeading}><div><h2>{t("chartTitle")}</h2><p className={s.hint}>{t("programmeSeparate")}</p></div>{data.groups.length>1?<label>{t("chartProgramme")}<select aria-label={t("chartProgramme")} value={group.id} onChange={e=>{setFocus(e.target.value);setExpanded(false);}}>{data.groups.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select></label>:<b>{group.name}</b>}</div>
    <nav className={s.tabs} aria-label={t("graphViews")}>{["overview","heatmap"].map(k=><button key={k} aria-pressed={tab===k} onClick={()=>setTab(k)}>{t(k)}</button>)}</nav>
    {tab==="heatmap"?<CourseHeatmap group={group} onCourse={onCourse}/>:<div className={s.chartColumns}><div>
      <div className={s.legendInline}><span><i style={{background:"#327e77"}}/>{t("complete")}</span><span><i style={{background:"#c28c42"}}/>{t("provisional")}</span><span>│ {t("target")}: {present(data.target)?`${format(data.target)}%`:t("targetMissing")}</span></div>
      <div className={s.poRankings}>{shown.map(p=><button className={s.poRanking} key={p.code} onClick={()=>onPo(p.code,group.id)}>
        <span><b>{p.code}</b><small title={p.statement}>{p.statement}</small></span>
        <span className={s.poTrack} role="img" aria-label={`${group.name}, ${p.code}: ${present(p.percent)?format(p.percent)+"%":t(p.status)}`}><i style={{width:`${width(p.percent)}%`,background:p.status==="partial"?"#c28c42":"#327e77"}}/>{present(data.target)&&<em style={{left:`${width(data.target)}%`}}/>}</span>
        <span><strong>{present(p.percent)?`${format(p.percent)}%`:"—"}</strong><small className={p.attained===true?s.good:p.attained===false?s.bad:s.muted}>{t(p.status==="partial"?"provisional":p.attained===true?"met":p.attained===false?"below":p.status==="ready"?"targetMissing":p.status)}</small></span>
      </button>)}</div>
      {!group.po.length&&<p className={s.empty}>{t("missingDefinitions")}</p>}
      {ordered.length>6&&<button className={s.moreButton} onClick={()=>setExpanded(v=>!v)}>{t(expanded?"showLess":"showAll",{count:ordered.length})}</button>}
      <p className={s.hint}>{t("barHint")}</p>
    </div><aside className={s.coverageAside}><h3>{t("coverageTitle")}</h3><p className={s.hint}>{t("coverageHint")}</p><div className={s.coverageValue}><strong>{counts.complete}</strong><span>{t("ofOutcomes",{total:group.po.length})}</span></div><div className={s.coverageBar}>{[[counts.complete,"#327e77"],[counts.provisional,"#c28c42"],[counts.unavailable,"#b96058"]].map(([n,color],i)=><i key={i} style={{width:`${group.po.length?n/group.po.length*100:0}%`,background:color}}/>)}</div><ul className={s.legend}>{Object.entries(counts).map(([key,n])=><li key={key}>{t(key)}<b>{n}</b></li>)}</ul><button className={s.attentionAction} onClick={onAttention}>{t("reviewSetup")} ↗</button><p className={s.hint}>{t("partialHint")}</p></aside></div>}
  </section>;
}

export function CourseExplorer({data,params,onCourse,onChange}){
  const t=useOutcomeTranslations();
  return <section className={s.panel}><div className={s.sectionHeading}><div><h2>{t("explore")}</h2><p className={s.hint}>{t("matching",{total:data.courses.total})}</p></div><select aria-label={t("resultStatus")} value={params.status||"all"} onChange={e=>onChange({status:e.target.value,page:""})}>{["all","ready","attention","not_mapped"].map(k=><option value={k} key={k}>{t(k)}</option>)}</select></div><p className={s.hint}>{t("listScopeHint")}</p>
    {data.courses.items.map(row=><button key={row.id} className={s.courseRow} aria-haspopup="dialog" onClick={()=>onCourse(row.id)}><span><b>{row.name}</b><small>{row.code||"—"} · {row.programme} · {row.department} · {row.batch} · {t("semester")} {row.semester??"—"}</small></span><span className={row.status==="ready"?s.good:s.warning}>{t(row.status)}</span><span>↗</span></button>)}
    {!data.courses.total&&<p className={s.empty}>{t("noCourses")}</p>}
    <nav className={s.pager}><button disabled={data.courses.page<=1} onClick={()=>onChange({page:String(data.courses.page-1)})}>{t("previous")}</button><span>{t("page",{page:data.courses.page,pages:data.courses.pages})}</span><button disabled={data.courses.page>=data.courses.pages} onClick={()=>onChange({page:String(data.courses.page+1)})}>{t("next")}</button></nav>
  </section>;
}

export function CourseEvidence({course,initialPo,params,dependency}){
  const config=useContext(OutcomeReportContext),t=useOutcomeTranslations(),[choice,setChoice]=useState(initialPo||"");
  const po=course.po[choice]||Object.values(course.po)[0];
  const related=new URLSearchParams({...Object.fromEntries(Object.entries(params).filter(([,v])=>!!v)),subject_id:course.id,course:course.id});
  return <><p className={s.context}>{course.programme} · {course.department} · {course.batch} · {t("semester")} {course.semester??"—"}</p>
    {!!course.issues.length&&<div className={s.notice}><b>{t("setupRequired")}</b><ul>{course.issues.map(issue=><li key={issue}>{issue}</li>)}</ul></div>}
    {po?<><label className={s.poChoice}>{t("selectPo")}<select value={po.code} aria-label={t("selectPo")} onChange={e=>setChoice(e.target.value)}>{Object.keys(course.po).map(code=><option key={code}>{code}</option>)}</select></label><p className={s.poStatement}><b>{po.code}</b> · {po.statement}</p>
      <div className={s.evidenceCards}><div><span>{t("directPercent")}</span><strong>{present(po.percent)?format(po.percent)+"%":"—"}</strong></div><div><span>{t("weightFraction")}</span><strong>{format(po.attained_weight)} / {format(po.total_weight)}</strong></div><div><span>{t("target")}</span><strong>{present(po.target)?format(po.target)+"%":"—"}</strong></div></div>
      <p className={s.hint}>{t("formulaShort")}</p><p className={po.status==="ready"?s.good:s.warning}>{t(po.status)}</p>
      <div className={`${s.tableScroll} ${s.desktopEvidence}`}><table><thead><tr>{["co","coLevel","coTarget","mappingWeight","countedWeight","reason"].map(k=><th key={k}>{t(k)}</th>)}</tr></thead><tbody>{po.evidence.map(co=><tr key={co.code}><td><b>{co.code}</b><details><summary>{t("statement")}</summary>{co.statement}</details></td><td>{format(co.score)}</td><td>{format(co.target)}</td><td>{format(co.weight)}</td><td>{format(co.counted_weight)}</td><td>{co.reason}</td></tr>)}</tbody></table></div>
      <div className={s.mobileEvidence}>{po.evidence.map(co=><details key={co.code} className={s.mobileCoCard}><summary><span><b>{co.code}</b><small>{co.reason}</small></span><span><strong>{format(co.score)} / {format(co.target)}</strong><small>{t("coLevel")} / {t("coTarget")}</small></span></summary><dl><div><dt>{t("mappingWeight")}</dt><dd>{format(co.weight)}</dd></div><div><dt>{t("countedWeight")}</dt><dd>{format(co.counted_weight)}</dd></div></dl><p>{co.statement}</p></details>)}</div>
    </>:<p>{t("missingDefinitions")}</p>}
    <div className={s.related}><Link href={`/admin/reports/consolidated-co?${related}`}>{t("coReport")} ↗</Link>{config.family==="PSO"?<Link href={`/admin/reports/programme-outcome-register?programme=${encodeURIComponent(course.programme_id||params.programme||"")}&kind=PSO`}>{t("definitionsReport")} ↗</Link>:<Link href={`/admin/reports/course-po-matrix?${related}`}>{t("mapping")} ↗</Link>}<Link href={`/admin/reports/course-outcome-register?${related}`}>{t("register")} ↗</Link></div><p className={s.hint}>{dependency.report_id?<>{t("sourceSnapshot")}: {dependency.report_id.slice(0,8)} · {new Date(dependency.calculated_at).toLocaleString()}</>:t("sourceNotRequired")}</p>
  </>;
}

export function CourseDialog({selected,reportId,params,onClose}){
  const config=useContext(OutcomeReportContext),t=useOutcomeTranslations(),dialog=useRef(null),[response,setResponse]=useState(null),[retry,setRetry]=useState(0);
  const key=JSON.stringify([reportId,selected?.id,retry]);
  useEffect(()=>{if(!selected)return;const controller=new AbortController();dialog.current?.showModal();
    axios.get(`${config.api}/course`,{params:{...params,report_id:reportId,course:selected.id},signal:controller.signal,withCredentials:true,timeout:20000})
      .then(r=>{if(!controller.signal.aborted)setResponse({key,data:r.data});}).catch(()=>{if(!controller.signal.aborted)setResponse({key,error:true});});
    return()=>controller.abort();},[key,config.api]);
  const current=response?.key===key?response:null;
  return <dialog ref={dialog} className={s.dialog} aria-labelledby="direct-po-course-title" onClose={onClose}><header><h2 id="direct-po-course-title">{current?.data?.course.name||t("courseEvidence")}</h2><button autoFocus aria-label={t("close")} onClick={()=>dialog.current.close()}>×</button></header><div className={s.dialogBody}>{current?.error?<p role="alert">{t("error")} <button onClick={()=>setRetry(n=>n+1)}>{t("retry")}</button></p>:!current?.data?<p role="status">{t("loadingEvidence")}</p>:<CourseEvidence course={current.data.course} params={params} dependency={current.data.dependency} initialPo={selected?.po}/>}</div></dialog>;
}
