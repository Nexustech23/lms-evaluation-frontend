"use client";
import { Suspense, useContext, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import Link from "next/link";
import axios from "axios";
import { AuthContext } from "@/app/AuthContext";
import { COLLEGE, instituteTypeOf } from "@/institute/instituteKind";
import ReportsFrame from "../reportsFrame";
import { useScope,useDownload } from "../scope";
import { OverviewCharts, CourseExplorer, CourseDialog, OutcomeReportContext } from "../direct-po/directUi";
import PsoTarget from "./target";
import s from "../direct-po/direct.module.css";
const CONFIG={namespace:"reports.psoAttainment",api:"/api/reports/pso-attainment",family:"PSO"};
const API="/api/reports/pso-attainment";
function Report(){
  const t=useTranslations("reports.psoAttainment"),common=useTranslations("reports"),scope=useScope(),query=useSearchParams(),{user}=useContext(AuthContext);
  const department=query.get("department")||"",course=query.get("course")||"",search=query.get("search")||"",status=query.get("status")||"all",po=query.get("pso")||"",page=query.get("page")||"1";
  const [response,setResponse]=useState(null),[attempt,setAttempt]=useState(0),[rebuilding,setRebuilding]=useState(false),[refreshError,setRefreshError]=useState(false);
  const [selected,setSelected]=useState(null);
  const account=JSON.stringify([user?.id||user?._id||user?.email,user?.institute_id||user?.instituteId]);
  const key=JSON.stringify([account,scope.programme,scope.batch,scope.semester,department,course,search,status,po,page,attempt]),enabled=instituteTypeOf(user)===COLLEGE;
  const params={programme:scope.programme||undefined,batch:scope.batch||undefined,semester:scope.semester||undefined,department:department||undefined,course:course||undefined,search,status,pso:po||undefined};
  useEffect(()=>setSelected(null),[key]);
  useEffect(()=>{
    if(!enabled)return;const controller=new AbortController();let timer,started=Date.now();
    async function load(){try{
      const {data}=await axios.get(API,{params:{...params,page,page_size:8},signal:controller.signal,withCredentials:true,timeout:20000});
      if(controller.signal.aborted)return;
      setResponse({key,account,envelope:data});
      if(["preparing","updating"].includes(data.state)&&Date.now()-started<30*60*1000)timer=setTimeout(load,document.visibilityState==="hidden"?15000:2000);
    }catch(e){if(!controller.signal.aborted)setResponse({key,account,error:e.response?.status===403?"college":"error"});}}
    timer=setTimeout(load,search?250:0);return()=>{clearTimeout(timer);controller.abort();};
  },[key,enabled]);
  const current=response?.key===key?response:null,envelope=current?.envelope,data=envelope?.data,filters=response?.account===account?(response.envelope?.data?.filters||response.envelope?.filters):null;
  const change=values=>scope.update({...values,page:""}),reset=()=>change({programme:"",department:"",batch:"",semester:"",course:"",search:"",status:"",pso:""});
  const download=useDownload(key),exportParams={...params,report_id:envelope?.report_id};
  const pdfTooLarge=!!data?.download_limits&&(data.courses.total>data.download_limits.pdf_courses||data.download_limits.evidence_rows>data.download_limits.pdf_evidence);
  async function rebuild(){setRebuilding(true);setRefreshError(false);try{await axios.post(`${API}/rebuild`,null,{params:{programme:params.programme,batch:params.batch,semester:params.semester},withCredentials:true,timeout:15000});setAttempt(n=>n+1);}catch{setRefreshError(true);}finally{setRebuilding(false);}}
  const pick=(label,value,options,onChange)=><label>{label}<select aria-label={label} value={value} onChange={e=>onChange(e.target.value)}><option value="">{t("all")}</option>{options.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label>;
  return <OutcomeReportContext.Provider value={CONFIG}><ReportsFrame title={t("title")} compactHeader><header className={s.heading}><div><span className={s.eyebrow}>{t("eyebrow")}</span><h1>{t("title")}</h1><p>{t("intro")}</p></div><div className={s.headerActions}><Link href={`/admin/reports${scope.query}`}>{common("title")} ↗</Link><details className={s.download}><summary>{t("download")}</summary><div>{["export","pdf"].map(format=><button key={format} disabled={!data||!data.courses.total||!!download.busy||format==="pdf"&&pdfTooLarge} onClick={()=>download.run(format,`${API}/${format}`,exportParams,`pso-attainment.${format==="pdf"?"pdf":"xlsx"}`)}>{t(download.busy===format?"preparing":format==="pdf"?"pdf":"excel")}</button>)}{pdfTooLarge&&<small>{t("pdfScopeHint")}</small>}</div></details></div></header>
    {!enabled||current?.error==="college"?<p className={s.panel}>{common("state.collegeOnly")}</p>:<>
      <section className={s.panel} aria-label={t("filters")}><div className={s.filters}>
        {pick(t("programme"),scope.programme,filters?.programmes||[],v=>change({programme:v,department:"",batch:"",semester:"",course:"",pso:""}))}
        {pick(t("department"),department,(filters?.departments||[]).filter(d=>!scope.programme||d.programme_id===scope.programme),v=>change({department:v,batch:"",course:""}))}
        {pick(t("batch"),scope.batch,(filters?.batches||[]).filter(b=>(!scope.programme||b.programme_id===scope.programme)&&(!department||b.department_id===department)),v=>change({batch:v,semester:"",course:""}))}
        {pick(t("semester"),scope.semester,(filters?.semesters||[]).map(n=>({id:String(n),name:String(n)})),v=>change({semester:v,course:""}))}
      </div><div className={s.filterBottom}><label className={s.search}>{t("searchCourse")}<input type="search" value={search} maxLength={150} onChange={e=>change({search:e.target.value})}/></label><div className={s.actions}><button onClick={reset}>{t("clear")}</button><button onClick={rebuild} disabled={rebuilding}>{t(rebuilding?"preparing":"refresh")}</button></div></div>
      <details className={s.moreFilters}><summary>{t("moreFilters")}</summary>{pick(t("courseFilter"),course,(data?.course_options||[]).filter(c=>!department||c.department_id===department),v=>change({course:v}))}{pick(t("selectPo"),po,(data?.po_options||[]).map(code=>({id:code,name:code})),v=>change({pso:v}))}</details>
      {course&&<button className={s.filterChip} onClick={()=>change({course:""})}>{t("selectedCourse")} ×</button>}
      {po&&<button className={s.filterChip} onClick={()=>change({pso:""})}>{po} ×</button>}
      <PsoTarget key={account} onSaved={rebuild}/>
      </section>
      {(download.failed||refreshError)&&<p role="alert" className={s.notice}>{t("error")}</p>}
      {current?.error?<p role="alert" className={s.panel}>{t("error")} <button onClick={()=>setAttempt(n=>n+1)}>{t("retry")}</button></p>:!data?<div className={s.panel} role="status"><h2>{t(envelope?.state==="failed"?"buildFailed":"preparingTitle")}</h2><p>{t("firstBuild")}</p>{envelope?.job?.progress?.total>0&&<progress value={envelope.job.progress.processed||0} max={envelope.job.progress.total}/>}<p>{envelope?.job?.progress?.total?t("progress",{done:envelope.job.progress.processed||0,total:envelope.job.progress.total}):t("queued")}</p>{envelope?.state==="failed"&&<button onClick={rebuild}>{t("retry")}</button>}</div>:<>
        {(envelope.stale||envelope.state==="updating"||envelope.state==="failed")&&<p className={s.notice} role="status">{t(envelope.state==="failed"?"updateFailed":"updating")}</p>}
        {!Number.isFinite(data.target)&&<p className={s.notice}>{t("targetNotice")} <a href="#pso-target">{t("targetSettings")} ↓</a></p>}
        <div className={s.cards}>{[["included",data.summary.included],["assessed",data.summary.assessed],["met",data.summary.met],["attention",data.summary.attention]].map(([k,value])=><button key={k} disabled={k!=="attention"} onClick={()=>change({status:"attention"})}><span>{t(k==="met"?"metCount":k)}</span><strong>{value??"—"}</strong><small>{t(`${k}Hint`)}</small></button>)}</div>
        <OverviewCharts data={data} onCourse={(id,po)=>setSelected({id,po})} onPo={(code,pid)=>change({programme:pid,pso:code,course:""})} onAttention={()=>change({status:"attention",course:"",search:""})}/>
        <CourseExplorer key={key} data={data} params={params} onCourse={id=>setSelected({id,po})} onChange={values=>scope.update(values)}/>
        {selected&&<CourseDialog key={`${account}:${envelope.report_id}:${selected.id}`} selected={selected} reportId={envelope.report_id} params={{programme:params.programme,batch:params.batch,semester:params.semester}} onClose={()=>setSelected(null)}/>}
        <details className={s.method}><summary>{t("method")}</summary><p>{data.method}</p><p>{t("snapshotNote")}</p></details><p className={s.hint}>{t("snapshot")}: {new Date(data.generated_at).toLocaleString()} · {envelope.report_id?.slice(0,8)}</p>
      </>}
    </>}
  </ReportsFrame></OutcomeReportContext.Provider>;
}
export default function Page(){return <Suspense fallback={null}><Report/></Suspense>;}
