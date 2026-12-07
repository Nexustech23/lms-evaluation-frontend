"use client";
import { Suspense,useContext,useEffect,useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import Link from "next/link";
import axios from "axios";
import { AuthContext } from "@/app/AuthContext";
import { COLLEGE,instituteTypeOf } from "@/institute/instituteKind";
import ReportsFrame from "../reportsFrame";
import { useScope,useDownload } from "../scope";
import Target from "../pso-attainment/target";
import { Heatmap,SurveyCharts,Evidence } from "./surveyUi";
import s from "./survey.module.css";
const API="/api/reports/indirect-po";
function Report(){
  const t=useTranslations("reports.indirectPo"),common=useTranslations("reports"),scope=useScope(),query=useSearchParams(),{user}=useContext(AuthContext),enabled=instituteTypeOf(user)===COLLEGE;
  const account=JSON.stringify([user?.id||user?._id||user?.email,user?.institute_id||user?.instituteId]);
  const [response,setResponse]=useState(null),[attempt,setAttempt]=useState(0),[refreshing,setRefreshing]=useState(false),[failed,setFailed]=useState(false),[selected,setSelected]=useState("");
  const params={programme:scope.programme||undefined,batch:scope.batch||undefined,semester:scope.semester||undefined,period:query.get("period")||undefined,category:query.get("category")||undefined,survey:query.get("survey")||undefined,search:query.get("search")||"",page:query.get("page")||"1"};
  const key=JSON.stringify([account,params,attempt]),download=useDownload(key);
  useEffect(()=>{
    if(!enabled)return;const controller=new AbortController();let timer;const started=Date.now();
    async function load(){try{const {data}=await axios.get(API,{params,signal:controller.signal,withCredentials:true,timeout:20000});if(controller.signal.aborted)return;setResponse({key,account,data});if(["preparing","updating"].includes(data.state)&&Date.now()-started<1800000)timer=setTimeout(load,document.visibilityState==="hidden"?15000:2000);}catch{if(!controller.signal.aborted)setResponse({key,account,error:true});}}
    timer=setTimeout(load,params.search?250:0);return()=>{controller.abort();clearTimeout(timer);};
  },[key,enabled]);
  const current=response?.key===key?response:null,envelope=current?.data,data=envelope?.data,filters=response?.account===account?(response?.data?.data?.filters||response?.data?.filters):null;
  const rows=data?.surveys.items||[],chosen=rows.find(r=>r.id===selected)||rows[0];
  const change=values=>{setSelected("");scope.update({...values,page:""});};
  async function rebuild(){setRefreshing(true);setFailed(false);try{await axios.post(`${API}/rebuild`,null,{params:{programme:params.programme,batch:params.batch,semester:params.semester},withCredentials:true,timeout:15000});setAttempt(n=>n+1);}catch{setFailed(true);}finally{setRefreshing(false);}}
  const pick=(label,value,options,fn)=><label>{label}<select aria-label={label} value={value||""} onChange={e=>fn(e.target.value)}><option value="">{t("all")}</option>{options.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label>;
  return <ReportsFrame compactHeader title={t("title")}><header className={s.heading}><div><span className={s.eyebrow}>{t("eyebrow")}</span><h1>{t("title")}</h1><p>{t("intro")}</p></div><div className={s.actions}><Link href={`/admin/reports${scope.query}`}>{common("title")} ↗</Link><details className={s.download}><summary>{t("download")}</summary><div>{["export","pdf"].map(format=><button key={format} disabled={!data||!!download.busy||format==="pdf"&&data.surveys.total>20} onClick={()=>download.run(format,`${API}/${format}`,{...params,page:undefined,report_id:envelope.report_id},`indirect-po.${format==="pdf"?"pdf":"xlsx"}`)}>{t(download.busy===format?"preparing":format==="pdf"?"pdf":"excel")}</button>)}</div></details></div></header>
    {!enabled?<p className={s.panel}>{common("state.collegeOnly")}</p>:<><section className={s.panel}><div className={s.filters}>
      {pick(t("programme"),params.programme,filters?.programmes||[],v=>change({programme:v,batch:"",survey:""}))}
      {pick(t("batch"),params.batch,(filters?.batches||[]).filter(b=>!params.programme||b.programme_id===params.programme),v=>change({batch:v,survey:""}))}
      {pick(t("period"),params.period,(data?.options.periods||[]).map(id=>({id,name:id})),v=>change({period:v,survey:""}))}
    </div><details className={s.moreFilters}><summary>{t("moreFilters")}</summary><div className={s.filters}>
      {pick(t("category"),params.category,(data?.options.categories||[]).map(id=>({id,name:id})),v=>change({category:v,survey:""}))}
      {pick(t("survey"),params.survey,data?.options.surveys||[],v=>change({survey:v}))}
      <label>{t("search")}<input type="search" maxLength={150} value={params.search} onChange={e=>change({search:e.target.value})}/></label>
    </div></details><div className={s.filterBottom}><button onClick={()=>change({programme:"",batch:"",semester:"",period:"",category:"",survey:"",search:""})}>{t("clear")}</button><button onClick={rebuild} disabled={refreshing}>{t(refreshing?"preparing":"refresh")}</button></div>
      <Target key={account} namespace="reports.indirectPo" targetKey="indirect_po_attainment" id="indirect-target" onSaved={rebuild}/></section>
    {(failed||download.failed)&&<p className={s.notice} role="alert">{t("error")}</p>}
    {current?.error?<p className={s.panel} role="alert">{t("error")} <button onClick={()=>setAttempt(n=>n+1)}>{t("retry")}</button></p>:!data?<section className={s.panel} role="status"><h2>{t(envelope?.state==="failed"?"buildFailed":"preparing")}</h2><p>{t("firstBuild")}</p>{envelope?.state==="failed"&&<button onClick={rebuild}>{t("retry")}</button>}</section>:<>
      {(envelope.stale||envelope.state==="updating"||envelope.state==="failed")&&<p className={s.notice}>{t(envelope.state==="failed"?"updateFailed":"updating")}</p>}
      <div className={s.cards}>{[["responses",data.summary.valid_responses],["assessed",data.summary.assessed],["metCount",data.summary.met],["attention",data.summary.attention]].map(([label,value])=><article key={label}><span>{t(label)}</span><strong>{value??"—"}</strong><small>{t(`${label}Hint`)}</small></article>)}</div>
      {!data.surveys.total?<section className={s.panel}><h2>{t("emptyTitle")}</h2><p>{t("emptyHint")}</p><ol className={s.steps}><li>{t("step1")}</li><li>{t("step2")}</li><li>{t("step3")}</li></ol>{data.legacy_course_exit_records>0&&<p className={s.notice}>{t("legacy",{count:data.legacy_course_exit_records})}</p>}<Link href="/admin/reports/programme-outcome-register?kind=PO">{t("poRegister")} ↗</Link></section>:<>
        <Heatmap surveys={rows} selected={chosen?.id} onSelect={setSelected}/><nav className={s.pager} aria-label={t("pagination")}><span>{t("page",{page:data.surveys.page,pages:data.surveys.pages,total:data.surveys.total})}</span><button disabled={data.surveys.page<=1} onClick={()=>scope.update({page:String(data.surveys.page-1)})}>{t("previous")}</button><button disabled={data.surveys.page>=data.surveys.pages} onClick={()=>scope.update({page:String(data.surveys.page+1)})}>{t("next")}</button></nav>
        <SurveyCharts survey={chosen} target={data.target}/><Evidence survey={chosen}/>
      </>}
      <details className={s.method}><summary>{t("method")}</summary><p>{data.method}</p><p>{t("snapshotNote")}</p></details><p className={s.hint}>{t("snapshot")}: {new Date(data.generated_at).toLocaleString()} · {envelope.report_id?.slice(0,8)}</p>
    </> }</>}
  </ReportsFrame>;
}
export default function Page(){return <Suspense fallback={null}><Report/></Suspense>;}
