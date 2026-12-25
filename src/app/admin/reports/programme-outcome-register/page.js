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
import { Coverage, OutcomeTable } from "./registerUi";
import styles from "../course-outcome-register/register.module.css";
import local from "./register.module.css";

const API = "/api/reports/programme-outcome-register";

function Register() {
  const t = useTranslations("reports.poRegister"), common = useTranslations("reports"), locale = useLocale();
  const { user } = useContext(AuthContext), scope = useScope(), query = useSearchParams();
  const department = query.get("department") || "", search = query.get("search") || "", kind = query.get("kind") || "all";
  const status = query.get("status") || "all", page = query.get("page") || "1";
  const [attempt, setAttempt] = useState(0), [response, setResponse] = useState(null);
  const account = JSON.stringify([user?.id || user?._id || user?.email, user?.institute_id || user?.instituteId]);
  const key = JSON.stringify([account, scope.programme, department, kind, search, status, page, attempt]);
  const enabled = instituteTypeOf(user) === COLLEGE;
  const params = { programme: scope.programme || undefined, department: department || undefined, kind, search, status };
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      axios.get(API, { params: { programme: scope.programme || undefined, department: department || undefined,
        kind, search, status, page, page_size: 25 }, signal: controller.signal, withCredentials: true, timeout: 20000 })
        .then(({ data }) => { if (!controller.signal.aborted) setResponse({ key, account, data }); })
        .catch(error => { if (!controller.signal.aborted) setResponse({ key, account,
          error: error.response?.status === 403 ? "college" : "error" }); });
    }, search ? 250 : 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [key, account, enabled, scope.programme, department, kind, search, status, page]);
  const data = response?.key === key ? response.data : null, failed = response?.key === key ? response.error : null;
  const filters = response?.account === account ? response.data?.filters : null;
  const download = useDownload(key), change = changes => scope.update({ ...changes, page: "" });
  const select = (label, value, choices, onChange) => <label className={styles.filter}><span>{label}</span>
    <select aria-label={label} value={value} onChange={e => onChange(e.target.value)}><option value="">{t("all")}</option>
      {choices.map(o => <option key={o.id} value={o.id}>{o.name || t("unnamed")}</option>)}</select></label>;
  return <ReportsFrame title={t("title")}>
    <header className={styles.heading}><div><p className={styles.eyebrow}>{t("eyebrow")}</p><h1>{t("title")}</h1><p>{t("intro")}</p></div>
      <Link className={styles.back} href={`/admin/reports${scope.query}`}>{common("title")} ↗</Link></header>
    {!enabled || failed === "college" ? <p className={styles.panel}>{common("state.collegeOnly")}</p> : <>
      <section className={styles.panel} aria-label={t("scopeTitle")}><div className={`${styles.filters} ${local.filters}`}>
        {select(t("programme"), scope.programme, filters?.programmes || [], value => change({ programme: value, department: "" }))}
        {select(t("department"), department, (filters?.departments || []).filter(d => !scope.programme || d.programme_id === scope.programme), value => change({ department: value }))}
      </div><p className={styles.muted}>{t("scopeHint")}</p></section>
      <section className={styles.panel} aria-label={t("selectionTitle")}>
        <div className={styles.toolbar}><nav className={local.tabs} aria-label={t("type")}>
          {["all", "PO", "PSO"].map(k => <button key={k} aria-pressed={kind === k} onClick={() => change({ kind: k })}>{k === "all" ? t("both") : k}</button>)}
        </nav><label className={styles.search}><span>{t("search")}</span><input type="search" value={search} maxLength={150}
          placeholder={t("searchHint")} onChange={e => change({ search: e.target.value })} /></label>
          <label className={styles.filter}><span>{t("documentation")}</span><select aria-label={t("documentation")} value={status}
            onChange={e => change({ status: e.target.value })}>{["all", "documented", "incomplete", "missing"].map(s => <option key={s} value={s}>{t(s)}</option>)}</select></label>
        </div><div className={`${styles.actions} ${styles.muted}`}><button onClick={() => setAttempt(n => n + 1)}>{t("refresh")}</button>
          {["export", "pdf"].map(format => <button key={format} disabled={!data || !data.programmes.total || download.busy !== ""}
            onClick={() => download.run(format, `${API}/${format}`, params, `programme-outcome-register.${format === "pdf" ? "pdf" : "xlsx"}`)}>
            {download.busy === format ? t("preparing") : t(format === "pdf" ? "downloadPdf" : "downloadExcel")}</button>)}
        </div><p className={styles.muted}>{t("filterHint")}</p></section>
      {download.failed && <p role="alert" className={styles.notice}>{t("downloadFailed")}</p>}
      {failed === "error" ? <div className={styles.panel} role="alert"><p>{common("state.error")}</p>
        <button className={styles.back} onClick={() => setAttempt(n => n + 1)}>{common("state.retry")}</button></div>
      : !data ? <div role="status" className={styles.panel}>{common("state.loading")}</div> : <>
        <div className={`${styles.cards} ${local.cards}`}>{["total", "po_entries", "pso_entries", "needs_review"].map(k =>
          <section className={styles.card} key={k}><p>{t(`kpi.${k}`)}</p><strong>{new Intl.NumberFormat(locale).format(data.summary[k])}</strong>
            <span>{t(`kpi.${k}Hint`)}</span></section>)}</div>
        <Coverage groups={data.coverage} />
        {data.summary.pso_entries === 0 && data.summary.total > 0 && <aside className={styles.notice}>{t("psoMissing")}</aside>}
        <section className={styles.panel} aria-labelledby="programme-register"><div className={styles.sectionHeading}>
          <div><h2 id="programme-register">{t("tableTitle")}</h2><p className={styles.muted}>{t("matching", { count: data.programmes.total })}</p></div>
          <Link className={styles.back} href={`/admin/reports/course-outcome-register${scope.query}`}>{t("courseRegister")} ↗</Link></div>
          <OutcomeTable programmes={data.programmes.items} kind={kind} />
          <nav className={styles.pagination} aria-label={t("pagination")}>
            <button disabled={data.programmes.page <= 1} onClick={() => scope.update({ page: String(data.programmes.page - 1) })}>{t("previous")}</button>
            <span>{t("page", { page: data.programmes.page, pages: data.programmes.pages })}</span>
            <button disabled={data.programmes.page >= data.programmes.pages} onClick={() => scope.update({ page: String(data.programmes.page + 1) })}>{t("next")}</button>
          </nav></section>
        <aside className={styles.notice}><strong>{t("noteTitle")}</strong><p>{t("note")}</p></aside>
        <p className={styles.muted}>{t("generated", { date: new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(data.generated_at)) })}</p>
      </>}
    </>}
  </ReportsFrame>;
}

export default function Page() { return <Suspense fallback={null}><Register /></Suspense>; }
