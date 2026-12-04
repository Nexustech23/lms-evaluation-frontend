"use client";
import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import axios from "axios";
import { CourseDetails } from "./registerUi";
import ui from "./maintenance.module.css";
const API = "/api/reports/course-outcome-register/courses";
const levels = ["Remember", "Understand", "Apply", "Analyse", "Evaluate", "Create"];

export function compareOutcomes(left, right) {
  const indexed = rows => {
    const counts = new Map();
    return rows.map((co,index) => { const base = co.code?.trim().toLowerCase() || `unnamed-${index}`;
      const nth = counts.get(base) || 0; counts.set(base,nth+1); return {...co,key:`${base}-${nth}`}; });
  };
  const a=indexed(left),b=indexed(right),am=new Map(a.map(c=>[c.key,c])),bm=new Map(b.map(c=>[c.key,c]));
  return [...new Set([...am.keys(),...bm.keys()])].map(key=>({key,left:am.get(key),right:bm.get(key),
    state:!am.has(key)?"added":!bm.has(key)?"removed":am.get(key).statement===bm.get(key).statement?"same":"changed"}));
}

export function Comparison({ left, right, leftTitle, rightTitle }) {
  const t=useTranslations("reports.coRegister");const rows=compareOutcomes(left,right);
  return <div className={ui.comparison}>
    <div className={ui.compareTitles}><strong>{leftTitle}</strong><strong>{rightTitle}</strong></div>
    {!rows.length && <p>{t("noOutcomes")}</p>}
    {rows.map(row=><section key={row.key} className={ui.compareRow} data-state={row.state}>
      <div className={ui.compareState}><strong>{row.left?.code || row.right?.code || t("missingCode")}</strong><span>{t(`change_${row.state}`)}</span></div>
      <div className={ui.compareCells}><p>{row.left ? row.left.statement || t("missingStatement") : t("notPresent")}</p><p>{row.right ? row.right.statement || t("missingStatement") : t("notPresent")}</p></div>
    </section>)}
  </div>;
}

export function RelatedLinks({ course }) {
  const t=useTranslations("reports.coRegister");const q=new URLSearchParams();
  for (const [key,value] of Object.entries({programme:course.programme_id,department:course.department_id,batch:course.batch_id,semester:course.semester,course:course.id})) if(value)q.set(key,String(value));
  return <nav className={ui.related} aria-label={t("relatedReports")}>
    <a href={`/admin/reports/course-po-matrix?${q}&status=all`}>{t("viewMapping")} ↗</a>
    <a href={`/admin/reports/attainment?${q}`}>{t("viewAttainment")} ↗</a>
  </nav>;
}

function metadataFor(data) {
  const saved=data.settings.metadata || [];const rows=data.course.outcomes;
  return rows.filter(co=>co.code && rows.filter(r=>r.code.toLowerCase()===co.code.toLowerCase()).length===1).map(co=>({code:co.code,
    bloom:"",topic:"",unit:"",...saved.find(m=>m.code.toLowerCase()===co.code.toLowerCase())}));
}

export function MaintenanceForm({ data, onSaved }) {
  const t=useTranslations("reports.coRegister");
  const [owner,setOwner]=useState(data.settings.owner_id || ""),[reviewed,setReviewed]=useState(data.settings.reviewed_on || ""),[due,setDue]=useState(data.settings.review_due || ""),[metadata,setMetadata]=useState(()=>metadataFor(data)),[note,setNote]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("");
  const update=(index,key,value)=>setMetadata(rows=>rows.map((r,i)=>i===index?{...r,[key]:value}:r));
  const save=async e=>{e.preventDefault();setBusy(true);setError("");try {
    const response=await axios.put(`${API}/${data.course.id}`,{token:data.token,owner_id:owner || null,reviewed_on:reviewed || null,review_due:due || null,metadata:metadata.filter(m=>m.bloom || m.topic.trim() || m.unit.trim()),note},{withCredentials:true,timeout:20000});onSaved(response.data);
  } catch(e){setError(e.response?.status===409?"saveConflict":"saveError");}finally{setBusy(false);}};
  return <form onSubmit={save} className={ui.form} aria-label={t("manageDetails")}>
    <label>{t("owner")}<select aria-label={t("owner")} value={owner} onChange={e=>setOwner(e.target.value)}><option value="">{t("unassigned")}</option>
      {data.faculty.map(f=><option key={f.id} value={f.id} disabled={f.inactive && f.id!==owner}>{f.name}{f.inactive?` (${t("inactive")})`:""}</option>)}</select></label>
    <div className={ui.dates}><label>{t("reviewedOn")}<input type="date" value={reviewed} onChange={e=>setReviewed(e.target.value)}/></label>
      <label>{t("reviewDue")}<input type="date" value={due} min={reviewed || undefined} onChange={e=>setDue(e.target.value)}/></label></div>
    <p className={ui.hint}>{t("reminderHint")}</p>
    <details className={ui.metadata}><summary>{t("metadataTitle")} ({metadata.length})</summary>
      {!metadata.length && <p>{t("metadataUnavailable")}</p>}
      {metadata.map((m,i)=><fieldset key={m.code}><legend>{m.code}</legend>
        <label>{t("bloomLevel")}<select aria-label={t("bloomLevel")} value={m.bloom} onChange={e=>update(i,"bloom",e.target.value)}><option value="">{t("notSet")}</option>{levels.map(level=><option key={level} value={level}>{t(`bloom_${level}`)}</option>)}</select></label>
        <label>{t("topic")}<input maxLength={300} value={m.topic} onChange={e=>update(i,"topic",e.target.value)}/></label>
        <label>{t("unit")}<input maxLength={100} value={m.unit} onChange={e=>update(i,"unit",e.target.value)}/></label>
      </fieldset>)}
    </details>
    <label>{t("changeNote")}<textarea rows={2} maxLength={500} value={note} onChange={e=>setNote(e.target.value)}/></label>
    {error && <p role="alert" className={ui.error}>{t(error)}</p>}
    <button type="submit" disabled={busy} className={ui.save}>{t(busy?"saving":"saveDetails")}</button>
  </form>;
}

function historyOutcomes(raw) { return (Array.isArray(raw)?raw:raw?[raw]:[]).map(c=>({code:c?.co_code || "",statement:c?.description || ""})); }

export function History({ data }) {
  const t=useTranslations("reports.coRegister"),locale=useLocale();
  const format=value=>new Intl.DateTimeFormat(locale,{dateStyle:"medium",timeStyle:"short"}).format(new Date(value));
  const owner=(id,usesDefault=false)=>usesDefault?t("defaultTeachingFaculty"):data.faculty.find(f=>f.id===id)?.name || id || t("unassigned");
  return <section className={ui.history}><h3>{t("versionHistory")}</h3><p className={ui.hint}>{t("historyHint",{limit:data.history_limit})}</p>
    {!data.history.length?<p>{t("historyEmpty")}</p>:data.history.map(entry=>{
      const before=entry.before.settings || {},after=entry.after.settings || {};
      return <details key={entry.version}><summary><strong>{t("versionNumber",{number:entry.version})}</strong><span>{format(entry.at)} · {entry.by}</span></summary>
        {entry.note && <p>{entry.note}</p>}
        <dl className={ui.changeFields}>{["owner_id","reviewed_on","review_due"].filter(k=>before[k]!==after[k]).map(k=><div key={k}><dt>{t(`field_${k}`)}</dt><dd>{(k==="owner_id"?owner(before[k],!Object.prototype.hasOwnProperty.call(before,k)):before[k]) || "—"} → {(k==="owner_id"?owner(after[k],!Object.prototype.hasOwnProperty.call(after,k)):after[k]) || "—"}</dd></div>)}</dl>
        {JSON.stringify(before.metadata || [])!==JSON.stringify(after.metadata || []) && <details><summary>{t("metadataChanges")}</summary><div className={ui.metadataDiff}>{[before,after].map((snapshot,i)=><div key={i}><strong>{t(i?"after":"before")}</strong>{(snapshot.metadata || []).map(m=><p key={m.code}>{m.code}: {m.bloom || "—"} · {m.topic || "—"} · {m.unit || "—"}</p>)}</div>)}</div></details>}
        <Comparison left={historyOutcomes(entry.before.co)} right={historyOutcomes(entry.after.co)} leftTitle={t("before")} rightTitle={t("after")}/>
      </details>;
    })}
  </section>;
}

export function CourseWorkspace({ course, onUpdated }) {
  const t=useTranslations("reports.coRegister");const [response,setResponse]=useState(null),[tab,setTab]=useState("outcomes"),[retry,setRetry]=useState(0),[otherId,setOtherId]=useState(""),[other,setOther]=useState(null),[saved,setSaved]=useState(false);
  useEffect(()=>{const controller=new AbortController();setResponse(null);axios.get(`${API}/${course.id}`,{signal:controller.signal,withCredentials:true,timeout:20000}).then(r=>{if(!controller.signal.aborted)setResponse({data:r.data});}).catch(()=>{if(!controller.signal.aborted)setResponse({error:true});});return()=>controller.abort();},[course.id,retry]);
  useEffect(()=>{setOther(null);if(!otherId)return;const controller=new AbortController();axios.get(`${API}/${otherId}`,{signal:controller.signal,withCredentials:true,timeout:20000}).then(r=>{if(!controller.signal.aborted)setOther({data:r.data});}).catch(()=>{if(!controller.signal.aborted)setOther({error:true});});return()=>controller.abort();},[otherId]);
  if(!response)return <p role="status" className={ui.loading}>{t("loadingDetails")}</p>;
  if(response.error)return <div role="alert" className={ui.error}>{t("detailsError")} <button onClick={()=>setRetry(n=>n+1)}>{t("refresh")}</button></div>;
  const data=response.data;const persist=value=>{setResponse({data:value});setSaved(true);onUpdated?.();};
  return <div className={ui.workspace}>
    <nav className={ui.tabs} aria-label={t("detailViews")}>{["outcomes","manage","compare","history"].map(k=><button key={k} aria-pressed={tab===k} onClick={()=>{setTab(k);setSaved(false);}}>{t(`tab_${k}`)}</button>)}</nav>
    {saved && <p role="status" className={ui.success}>{t("saved")}</p>}
    {tab==="outcomes" && <><div className={ui.ownerStrip}><span>{t("owner")}: <b>{data.owner?.name || t(data.owner_unresolved?"ownerUnavailable":"unassigned")}</b></span>
      <span>{t("reviewDue")}: <b>{data.settings.review_due || t("notSet")}</b> · {t(`review_${data.review_state}`)}</span></div>
      <RelatedLinks course={data.course}/><CourseDetails course={data.course}/>
      {!!data.settings.metadata?.length && <section className={ui.metadataRead}><h3>{t("metadataTitle")}</h3>{data.settings.metadata.map(m=><p key={m.code}><strong>{m.code}</strong> · {m.bloom?t(`bloom_${m.bloom}`):t("notSet")} · {m.topic || "—"} · {m.unit || "—"}</p>)}</section>}</>}
    {tab==="manage" && <MaintenanceForm key={data.token} data={data} onSaved={persist}/>}
    {tab==="compare" && <section className={ui.form}><h3>{t("batchComparison")}</h3><label>{t("compareWith")}<select aria-label={t("compareWith")} value={otherId} onChange={e=>setOtherId(e.target.value)}><option value="">{t("chooseOffering")}</option>{data.comparisons.map(c=><option key={c.id} value={c.id}>{c.department} · {c.batch} · {t("semester")} {c.semester} · {c.code || "—"}</option>)}</select></label>
      {!data.comparisons.length && <p>{t("noComparisons")}</p>}{data.comparisons_limited && <p>{t("comparisonsLimited")}</p>}
      {otherId && !other && <p role="status">{t("loadingDetails")}</p>}{other?.error && <p role="alert">{t("detailsError")}</p>}
      {other?.data && <Comparison left={data.course.outcomes} right={other.data.course.outcomes} leftTitle={`${data.course.department} · ${data.course.batch}`} rightTitle={`${other.data.course.department} · ${other.data.course.batch}`}/>}
    </section>}
    {tab==="history" && <History data={data}/>}
  </div>;
}
