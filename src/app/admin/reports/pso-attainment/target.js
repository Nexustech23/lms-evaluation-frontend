"use client";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import axios from "axios";
import s from "../direct-po/direct.module.css";
export default function PsoTarget({onSaved,namespace="reports.psoAttainment",targetKey="pso_attainment",id="pso-target"}){
  const t=useTranslations(namespace),[open,setOpen]=useState(false),[value,setValue]=useState(""),[loading,setLoading]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(false),[saved,setSaved]=useState(false),request=useRef(null);
  useEffect(()=>{
    if(!open)return;const controller=new AbortController();request.current=controller;setLoading(true);setError(false);
    axios.get('/api/reports/targets',{signal:controller.signal,withCredentials:true,timeout:15000}).then(r=>{
      if(!controller.signal.aborted)setValue(r.data.targets?.[targetKey]?.value??"");
    }).catch(()=>{if(!controller.signal.aborted)setError(true);}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});
    return()=>controller.abort();
  },[open,targetKey]);
  useEffect(()=>()=>request.current?.abort(),[]);
  async function save(event){
    event.preventDefault();request.current?.abort();const controller=new AbortController();request.current=controller;setBusy(true);setError(false);setSaved(false);
    try{
      await axios.put(`/api/reports/targets/${targetKey}`,{value:Number(value)},{signal:controller.signal,withCredentials:true,timeout:15000});
      if(!controller.signal.aborted){setSaved(true);await onSaved();}
    }catch{if(!controller.signal.aborted)setError(true);}finally{if(!controller.signal.aborted)setBusy(false);}
  }
  return <details id={id} className={s.moreFilters} onToggle={e=>setOpen(e.currentTarget.open)}><summary>{t("targetFormTitle")}</summary><p className={s.hint}>{t("targetFormHint")}</p>
    {loading?<p role="status">{t("loadTarget")}</p>:<form onSubmit={save} className={s.targetForm}><label>{t("targetValue")}<input type="number" min="0" max="100" step="0.1" required value={value} onChange={e=>{setValue(e.target.value);setSaved(false);}}/></label><button disabled={busy}>{t(busy?"preparing":"saveTarget")}</button></form>}
    {error&&<p role="alert">{t("targetSaveFailed")}</p>}{saved&&<p role="status">{t("targetSaved")}</p>}
  </details>;
}
