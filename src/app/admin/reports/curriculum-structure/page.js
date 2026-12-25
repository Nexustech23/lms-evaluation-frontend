"use client";
import { Suspense, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import axios from "axios";
import { AuthContext } from "@/app/AuthContext";
import { COLLEGE, instituteTypeOf } from "@/institute/instituteKind";
import ReportsFrame from "../reportsFrame";
import { useScope, useDownload } from "../scope";
import { Composition, Explorer, categories } from "./structureUi";
import styles from "./structure.module.css";
const API="/api/reports/curriculum-structure";
function Report(){
  const t=useTranslations("reports.curriculumStructure"),common=useTranslations("reports"),locale=useLocale(),scope=useScope(),query=useSearchParams(),{user}=useContext(AuthContext);
  const department=query.get("department") || "",search=query.get("search") || "",category=query.get("category") || "all",issue=query.get("issue") || "all",page=query.get("page") || "1";
  const [attempt,setAttempt]=useState(0),[response,setResponse]=useState(null);
  const account=JSON.stringify([user?.id || user?._id || user?.email,user?.institute_id || user?.instituteId]);
  const key=JSON.stringify([account,scope.programme,department,scope.batch,scope.semester,search,category,issue,page,attempt]);
  const enabled=instituteTypeOf(user)===COLLEGE;
  const params={programme:scope.programme || undefined,department:department || undefined,batch:scope.batch || undefined,semester:scope.semester || undefined,search,category,issue};
  useEffect(()=>{if(!enabled)return;const controller=new AbortController();const timer=setTimeout(()=>{
    axios.get(API,{params:{programme:scope.programme || undefined,department:department || undefined,batch:scope.batch || undefined,semester:scope.semester || undefined,search,category,issue,page,page_size:4},signal:controller.signal,withCredentials:true,timeout:20000})
      .then(r=>{if(!controller.signal.aborted)setResponse({key,account,data:r.data});}).catch(e=>{if(!controller.signal.aborted)setResponse({key,account,error:e.response?.status===403?"college":e.response?.status===400?"scope":"error"});});
  },search?250:0);return()=>{clearTimeout(timer);controller.abort();};},[key,account,enabled,scope.programme,department,scope.batch,scope.semester,search,category,issue,page]);
  const data=response?.key===key?response.data:null,error=response?.key===key?response.error:null,filters=response?.account===account?response.data?.filters:null;
  const change=values=>scope.update({...values,page:""}),reset=()=>change({programme:"",department:"",batch:"",semester:"",search:"",category:"",issue:""});
  const download=useDownload(key);
  const pick=(label,value,options,onChange)=><label>{label}<select aria-label={label} value={value} onChange={e=>onChange(e.target.value)}><option value="">{t("all")}</option>{options.map(o=><option value={o.id} key={o.id}>{o.name || t("unassigned")}</option>)}</select></label>;
  const chips=[scope.programme&&["programme",filters?.programmes?.find(p=>p.id===scope.programme)?.name || scope.programme,{programme:"",department:"",batch:"",semester:""}],department&&["department",filters?.departments?.find(d=>d.id===department)?.name || department,{department:"",batch:"",semester:""}],scope.batch&&["batch",filters?.batches?.find(b=>b.id===scope.batch)?.name || scope.batch,{batch:"",semester:""}],scope.semester&&["semester",scope.semester,{semester:""}],search&&["search",search,{search:""}],category!=="all"&&["category",category==="needs_review"?t("needsClassification"):categories.includes(category)?t(`categories.${category}`):category,{category:""}],issue!=="all"&&["issue",t("missingSemester"),{issue:""}]].filter(Boolean);
  const pager=data&&<nav className={styles.pager} aria-label={t("pagination")}><span>{t("matching",{courses:data.courses.total,batches:data.curricula.total})}</span>
    <button disabled={data.curricula.page<=1} onClick={()=>scope.update({page:String(data.curricula.page-1)})}>{t("previous")}</button><span>{t("page",{page:data.curricula.page,pages:data.curricula.pages})}</span>
    <button disabled={data.curricula.page>=data.curricula.pages} onClick={()=>scope.update({page:String(data.curricula.page+1)})}>{t("next")}</button></nav>;
  return <ReportsFrame title={t("title")} compactHeader>
    <header className={styles.heading}><div><h1>{t("title")}</h1><p>{t("intro")}</p></div><div className={styles.headerActions}><Link href={`/admin/reports${scope.query}`}>{common("title")} ↗</Link>
      <details className={styles.download}><summary>{t("download")}</summary><div>{["export","pdf"].map(format=><button key={format} disabled={!data || !data.courses.total || !!download.busy} onClick={()=>download.run(format,`${API}/${format}`,params,`curriculum-structure.${format==="pdf"?"pdf":"xlsx"}`)}>{t(download.busy===format?"preparing":format==="pdf"?"downloadPdf":"downloadExcel")}</button>)}<small>{t("downloadHint")}</small></div></details></div></header>
    {!enabled||error==="college"?<p className={styles.panel}>{common("state.collegeOnly")}</p>:<>
      <section className={styles.panel} aria-label={t("filters")}><div className={styles.primaryFilters}>
        {pick(t("programme"),scope.programme,filters?.programmes || [],value=>change({programme:value,department:"",batch:"",semester:""}))}
        {pick(t("department"),department,(filters?.departments || []).filter(d=>!scope.programme || !d.programme_id || d.programme_id===scope.programme),value=>change({department:value,batch:"",semester:""}))}
        {pick(t("batch"),scope.batch,(filters?.batches || []).filter(b=>(!scope.programme || b.programme_id===scope.programme)&&(!department || !b.department_id || b.department_id===department)),value=>change({batch:value,semester:""}))}
        <label>{t("search")}<input type="search" maxLength={150} value={search} placeholder={t("searchHint")} onChange={e=>change({search:e.target.value})}/></label>
      </div><div className={styles.filterFooter}><details className={styles.moreFilters}><summary>{t("moreFilters")}</summary><div className={styles.secondaryFilters}>
        {pick(t("semester"),scope.semester,(filters?.semesters || []).map(s=>({id:String(s),name:String(s)})),value=>change({semester:value,issue:""}))}
        <label>{t("category")}<select aria-label={t("category")} value={category} onChange={e=>change({category:e.target.value})}><option value="all">{t("all")}</option><option value="needs_review">{t("needsClassification")}</option>{categories.map(k=><option key={k} value={k}>{t(`categories.${k}`)}</option>)}</select></label>
        <label>{t("issue")}<select aria-label={t("issue")} value={issue} onChange={e=>change({issue:e.target.value,semester:""})}><option value="all">{t("all")}</option><option value="missing_semester">{t("missingSemester")}</option></select></label>
      </div></details><div className={styles.actions}><button onClick={reset}>{t("clearFilters")}</button><button onClick={()=>setAttempt(n=>n+1)}>{t("refresh")}</button></div></div>
      {!!chips.length&&<div className={styles.chips} aria-label={t("activeFilters")}>{chips.map(([label,value,remove])=><button key={label} aria-label={t("removeFilter",{name:t(label),value})} onClick={()=>change(remove)}>{t(label)}: <b>{value}</b> ×</button>)}</div>}
      </section>
      {download.failed&&<p role="alert" className={styles.notice}>{t("downloadFailed")}</p>}
      {error?<div role="alert" className={styles.panel}><p>{error==="scope"?t("invalidScope"):common("state.error")}</p><button onClick={reset}>{t("clearFilters")}</button><button onClick={()=>setAttempt(n=>n+1)}>{t("refresh")}</button></div>:!data?<p role="status" className={styles.panel}>{common("state.loading")}</p>:<>
        <div className={styles.cards}>{["courses","semesters","needs_classification"].map(k=><button key={k} className={styles.card} disabled={k!=="needs_classification"} onClick={()=>change({category:"needs_review"})}><span>{t(`summary.${k}`)}</span><strong>{new Intl.NumberFormat(locale).format(data.summary[k])}</strong></button>)}</div>
        <Composition data={data} category={category} onCategory={value=>change({category:category===value?"all":value})} onSemester={(value,k)=>change({semester:value===null?"":String(value),issue:value===null?"missing_semester":"all",...(k?{category:k}:{})})}/>
        <p className={styles.scopeHint}>{t("scopeHint")}</p>
        <Explorer key={key} data={data} pager={pager} onClassification={()=>change({category:"needs_review",issue:"all",search:""})} onMissingSemester={()=>change({semester:"",issue:"missing_semester",search:""})}/>
        <details className={styles.method}><summary>{t("howWorks")}</summary><p>{t("method")}</p><p>{t("downloadHint")}</p></details>
        <p className={styles.hint}>{t("generated",{date:new Intl.DateTimeFormat(locale,{dateStyle:"medium",timeStyle:"short"}).format(new Date(data.generated_at))})}</p>
      </>}
    </>}
  </ReportsFrame>;
}
export default function Page(){return <Suspense fallback={null}><Report/></Suspense>;}
