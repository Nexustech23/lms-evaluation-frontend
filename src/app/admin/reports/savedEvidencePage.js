"use client";
import { useContext,useEffect,useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import Link from "next/link";
import axios from "axios";
import { AuthContext } from "@/app/AuthContext";
import { COLLEGE,instituteTypeOf } from "@/institute/instituteKind";
import ReportsFrame from "./reportsFrame";
import { useScope,useDownload } from "./scope";
import Target from "./pso-attainment/target";
import s from "./indirect-po/survey.module.css";

export default function SavedEvidencePage({kind,namespace,collection,metrics,children,targetKey}){
 const t=useTranslations(namespace),c=useTranslations("reports.evidencePage"),scope=useScope(),query=useSearchParams(),{user}=useContext(AuthContext);
 const account=JSON.stringify([user?.id||user?._id||user?.email,user?.institute_id||user?.instituteId]);
 const [response,setResponse]=useState(null),[attempt,setAttempt]=useState(0),[refreshing,setRefreshing]=useState(false),[error,setError]=useState(false);
 const params={programme:scope.programme||undefined,batch:scope.batch||undefined,semester:scope.semester||undefined,period:query.get("period")||undefined,search:query.get("search")||"",page:query.get("page")||"1"};
 const key=JSON.stringify([account,params,attempt]),enabled=instituteTypeOf(user)===COLLEGE,API=`/api/reports/${kind}`,download=useDownload(key);
 useEffect(()=>{if(!enabled)return;const controller=new AbortController();let timer;const started=Date.now();async function load(){try{const {data}=await axios.get(API,{params,withCredentials:true,signal:controller.signal,timeout:20000});if(controller.signal.aborted)return;setResponse({key,account,data});if(["preparing","updating"].includes(data.state)&&Date.now()-started<1800000)timer=setTimeout(load,document.visibilityState==="hidden"?15000:2000);}catch{if(!controller.signal.aborted)setResponse({key,account,error:true});}}timer=setTimeout(load,params.search?250:0);return()=>{clearTimeout(timer);controller.abort();};},[key,enabled]);
 const current=response?.key===key?response:null,envelope=current?.data,data=envelope?.data,filters=response?.account===account?(response?.data?.data?.filters||response?.data?.filters):null;
 const change=values=>scope.update({...values,page:""});
 async function rebuild(){setRefreshing(true);setError(false);try{await axios.post(`${API}/rebuild`,null,{params:{programme:params.programme,batch:params.batch,semester:params.semester},withCredentials:true,timeout:15000});setAttempt(n=>n+1);}catch{setError(true);}finally{setRefreshing(false);}}
 const pick=(label,value,options,fn)=><label>{label}<select aria-label={label} value={value||""} onChange={e=>fn(e.target.value)}><option value="">{c("all")}</option>{options.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label>;
 return <ReportsFrame title={t("title")} compactHeader><header className={s.heading}><div><span className={s.eyebrow}>{t("eyebrow")}</span><h1>{t("title")}</h1><p>{t("intro")}</p></div><div className={s.actions}><Link href={`/admin/reports${scope.query}`}>{c("reports")} ↗</Link><details className={s.download}><summary>{c("download")}</summary><div>{["export","pdf"].map(format=><button key={format} disabled={!data||!!download.busy} onClick={()=>download.run(format,`${API}/${format}`,{...params,page:undefined,report_id:envelope.report_id},`${kind}.${format==="pdf"?"pdf":"xlsx"}`)}>{c(download.busy===format?"preparing":format==="pdf"?"pdf":"excel")}</button>)}</div></details></div></header>
 {!enabled?<p className={s.panel}>{c("collegeOnly")}</p>:<><section className={s.panel}><div className={s.filters}>
 {pick(c("programme"),params.programme,filters?.programmes||[],v=>change({programme:v,batch:""}))}
 {pick(c("batch"),params.batch,(filters?.batches||[]).filter(b=>!params.programme||b.programme_id===params.programme),v=>change({batch:v}))}
 {pick(c("semester"),params.semester,(filters?.semesters||[]).map(id=>({id:String(id),name:String(id)})),v=>change({semester:v}))}
 </div><details className={s.moreFilters}><summary>{c("moreFilters")}</summary><div className={s.filters}>{data?.periods&&pick(c("period"),params.period,data.periods.map(id=>({id,name:id})),v=>change({period:v}))}<label>{c("search")}<input type="search" value={params.search} maxLength={150} onChange={e=>change({search:e.target.value})}/></label></div></details><div className={s.filterBottom}><button onClick={()=>change({programme:"",batch:"",semester:"",period:"",search:""})}>{c("clear")}</button><button disabled={refreshing} onClick={rebuild}>{c(refreshing?"preparing":"refresh")}</button></div>{targetKey&&<Target key={account} namespace={namespace} targetKey={targetKey} id={`${kind}-target`} onSaved={rebuild}/>}</section>
 {(error||download.failed)&&<p className={s.notice} role="alert">{c("error")}</p>}
 {current?.error?<p className={s.panel} role="alert">{c("error")} <button onClick={()=>setAttempt(n=>n+1)}>{c("retry")}</button></p>:!data?<section className={s.panel} role="status"><h2>{c(envelope?.state==="failed"?"buildFailed":"preparing")}</h2><p>{c("firstBuild")}</p>{envelope?.state==="failed"&&<button onClick={rebuild}>{c("retry")}</button>}</section>:<>
 {(envelope.stale||envelope.state==="updating"||envelope.state==="failed")&&<p className={s.notice}>{c(envelope.state==="failed"?"updateFailed":"updating")}</p>}
 <div className={s.cards}>{metrics.map(label=><article key={label}><span>{t(label)}</span><strong>{data.summary[label]??"—"}</strong><small>{t(`${label}Hint`)}</small></article>)}</div>
 {children(data,params,rebuild)}
 <nav className={s.pager} aria-label={c("pagination")}><span>{c("page",{page:data[collection].page,pages:data[collection].pages,total:data[collection].total})}</span><button disabled={data[collection].page<=1} onClick={()=>scope.update({page:String(data[collection].page-1)})}>{c("previous")}</button><button disabled={data[collection].page>=data[collection].pages} onClick={()=>scope.update({page:String(data[collection].page+1)})}>{c("next")}</button></nav>
 <details className={s.method}><summary>{c("method")}</summary><p>{data.method}</p><p>{c("snapshotNote")}</p></details><p className={s.hint}>{c("snapshot")}: {new Date(data.generated_at).toLocaleString()} · {envelope.report_id?.slice(0,8)}</p>
 </> }</> }</ReportsFrame>;
}
