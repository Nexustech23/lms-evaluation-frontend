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
import { OverviewCharts, CourseExplorer } from "./coUi";
import s from "./co.module.css";
import AssessmentCoverage from './coverageUi';
const API="/api/reports/consolidated-co";
function Report(){
  const t=useTranslations("reports.consolidatedCo"),common=useTranslations("reports"),scope=useScope(),query=useSearchParams(),{user}=useContext(AuthContext);
  const department=query.get("department")||"",course=query.get("course")||"",search=query.get("search")||"",status=query.get("status")||"all",page=query.get("page")||"1";
  const coverageView=query.get('view')==='coverage';
  const [response,setResponse]=useState(null),[attempt,setAttempt]=useState(0),[rebuilding,setRebuilding]=useState(false),[refreshError,setRefreshError]=useState(false);
  const account=JSON.stringify([user?.id||user?._id||user?.email,user?.institute_id||user?.instituteId]);
  const key=JSON.stringify([account,scope.programme,scope.batch,scope.semester,department,course,search,status,page,attempt]),enabled=instituteTypeOf(user)===COLLEGE;
  const params={programme:scope.programme||undefined,batch:scope.batch||undefined,semester:scope.semester||undefined,department:department||undefined,course:course||undefined,search,status};
  useEffect(()=>{
    if(!enabled||coverageView)return;const controller=new AbortController();let timer,started=Date.now();
    async function load(){try{
      const {data}=await axios.get(API,{params:{...params,page,page_size:8},signal:controller.signal,withCredentials:true,timeout:20000});
      if(controller.signal.aborted)return;
      setResponse({key,account,envelope:data});
      if(["preparing","updating"].includes(data.state)&&Date.now()-started<30*60*1000)timer=setTimeout(load,document.visibilityState==="hidden"?15000:2000);
    }catch(e){if(!controller.signal.aborted)setResponse({key,account,error:e.response?.status===403?"college":"error"});}}
    timer=setTimeout(load,search?250:0);return()=>{clearTimeout(timer);controller.abort();};
  },[key,enabled,coverageView]);
  const current=response?.key===key?response:null,envelope=current?.envelope,data=envelope?.data,filters=response?.account===account?(response.envelope?.data?.filters||response.envelope?.filters):null;
  const change=values=>scope.update({...values,page:""}),reset=()=>change({programme:"",department:"",batch:"",semester:"",course:"",search:"",status:""});
  const download=useDownload(key),exportParams={...params,report_id:envelope?.report_id};
  async function rebuild(){setRebuilding(true);setRefreshError(false);try{await axios.post(`${API}/rebuild`,null,{params:{programme:params.programme,batch:params.batch,semester:params.semester},withCredentials:true,timeout:15000});setAttempt(n=>n+1);}catch{setRefreshError(true);}finally{setRebuilding(false);}}
  const pick=(label,value,options,onChange)=><label>{label}<select aria-label={label} value={value} onChange={e=>onChange(e.target.value)}><option value="">{t("all")}</option>{options.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label>;
  const views=<nav className={s.tabs} aria-label="CO report view"><button aria-pressed={!coverageView} onClick={()=>scope.update({view:''})}>Attainment</button><button aria-pressed={coverageView} onClick={()=>scope.update({view:'coverage'})}>Assessment Coverage</button></nav>;
  if(coverageView)return <ReportsFrame title={t('title')} compactHeader><header className={s.heading}><div><span className={s.eyebrow}>ASSESSMENT DESIGN · COURSE OUTCOMES</span><h1>CO Assessment Coverage</h1><p>See which COs your saved assessments cover, before any answer scripts are evaluated.</p></div><Link href={`/admin/reports${scope.query}`}>{common('title')} ↗</Link></header>{views}<AssessmentCoverage scope={scope} query={query} account={account} enabled={enabled}/></ReportsFrame>;
  return <ReportsFrame title={t("title")} compactHeader><header className={s.heading}><div><span className={s.eyebrow}>{t("eyebrow")}</span><h1>{t("title")}</h1><p>{t("intro")}</p></div><div className={s.headerActions}><Link href={`/admin/reports${scope.query}`}>{common("title")} ↗</Link><details className={s.download}><summary>{t("download")}</summary><div>{["export","pdf"].map(format=><button key={format} disabled={!data||!data.courses.total||!!download.busy} onClick={()=>download.run(format,`${API}/${format}`,exportParams,`consolidated-co.${format==="pdf"?"pdf":"xlsx"}`)}>{t(download.busy===format?"preparing":format==="pdf"?"pdf":"excel")}</button>)}</div></details></div></header>
    {views}
    {!enabled||current?.error==="college"?<p className={s.panel}>{common("state.collegeOnly")}</p>:<>
      <section className={s.panel} aria-label={t("filters")}><div className={s.filters}>
        {pick(t("programme"),scope.programme,filters?.programmes||[],v=>change({programme:v,department:"",batch:"",semester:"",course:""}))}
        {pick(t("department"),department,(filters?.departments||[]).filter(d=>!scope.programme||d.programme_id===scope.programme),v=>change({department:v,batch:"",course:""}))}
        {pick(t("batch"),scope.batch,(filters?.batches||[]).filter(b=>(!scope.programme||b.programme_id===scope.programme)&&(!department||b.department_id===department)),v=>change({batch:v,semester:"",course:""}))}
        {pick(t("semester"),scope.semester,(filters?.semesters||[]).map(n=>({id:String(n),name:String(n)})),v=>change({semester:v,course:""}))}
      </div><div className={s.filterBottom}><label className={s.search}>{t("searchCourse")}<input type="search" value={search} maxLength={150} onChange={e=>change({search:e.target.value})}/></label><div className={s.actions}><button onClick={reset}>{t("clear")}</button><button onClick={rebuild} disabled={rebuilding}>{t(rebuilding?"preparing":"refresh")}</button></div></div>
      <details className={s.moreFilters}><summary>{t("moreFilters")}</summary>{pick(t("courseFilter"),course,(data?.course_options||[]).filter(c=>!department||c.department_id===department),v=>change({course:v}))}</details>
      {course&&<button className={s.filterChip} onClick={()=>change({course:""})}>{t("selectedCourse")} ×</button>}
      </section>
      {(download.failed||refreshError)&&<p role="alert" className={s.notice}>{t("error")}</p>}
      {current?.error?<p role="alert" className={s.panel}>{t("error")} <button onClick={()=>setAttempt(n=>n+1)}>{t("retry")}</button></p>:!data?<div className={s.panel} role="status"><h2>{t(envelope?.state==="failed"?"buildFailed":"preparingTitle")}</h2><p>{t("firstBuild")}</p>{envelope?.job?.progress?.total>0&&<progress value={envelope.job.progress.processed||0} max={envelope.job.progress.total}/>}<p>{envelope?.job?.progress?.total?t("progress",{done:envelope.job.progress.processed||0,total:envelope.job.progress.total}):t("queued")}</p>{envelope?.state==="failed"&&<button onClick={rebuild}>{t("retry")}</button>}</div>:<>
        {(envelope.stale||envelope.state==="updating"||envelope.state==="failed")&&<p className={s.notice} role="status">{t(envelope.state==="failed"?"updateFailed":"updating")}</p>}
        <div className={s.cards}>{[["usable",data.summary.usable],["assessed",data.summary.assessed],["met",data.summary.met],["attention",data.summary.attention]].map(([k,value])=><button key={k} disabled={k!=="attention"&&k!=="usable"} onClick={()=>change({status:k==="attention"?"attention":"ready"})}><span>{t(k)}</span><strong>{value}</strong><small>{t(`${k}Hint`)}</small></button>)}</div>
        <OverviewCharts data={data} onCourse={id=>change({course:id,status:"all",search:""})} onAttention={()=>change({status:"attention",course:"",search:""})}/>
        <CourseExplorer key={key} data={data} params={params} reportId={envelope.report_id} onCourse={values=>scope.update(values)}/>
        <details className={s.method}><summary>{t("method")}</summary><p>{data.method}</p><p>{t("snapshotNote")}</p></details><p className={s.hint}>{t("snapshot")}: {new Date(data.generated_at).toLocaleString()} · {envelope.report_id?.slice(0,8)}</p>
      </>}
    </>}
  </ReportsFrame>;
}
export default function Page(){return <Suspense fallback={null}><Report/></Suspense>;}
