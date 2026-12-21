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
import { MatrixTable } from "./registerUi";
import styles from "../course-outcome-register/register.module.css";
import local from "./matrix.module.css";

const API = "/api/reports/course-po-matrix";

function Register() {
  const t = useTranslations("reports.coursePo"), common = useTranslations("reports"), locale = useLocale();
  const { user } = useContext(AuthContext), scope = useScope(), query = useSearchParams();
  const course = query.get("course") || "";
  const department = query.get("department") || "", search = query.get("search") || "";
  const status = query.get("status") || "with_matrix", page = query.get("page") || "1";
  const family = query.get("family") === "PSO" ? "PSO" : "PO";
  const [attempt, setAttempt] = useState(0), [response, setResponse] = useState(null);
  const account = JSON.stringify([user?.id || user?._id || user?.email, user?.institute_id || user?.instituteId]);
  const key = JSON.stringify([account, scope.programme, department, scope.batch, scope.semester, search, status, course, page, family, attempt]);
  const enabled = instituteTypeOf(user) === COLLEGE;
  const params = { programme: scope.programme || undefined, department: department || undefined,
    batch: scope.batch || undefined, semester: scope.semester || undefined, search, status, course:course || undefined, family };
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      axios.get(API, { params: { programme: scope.programme || undefined, department: department || undefined,
        batch: scope.batch || undefined, semester: scope.semester || undefined, search, status, course:course || undefined, page, page_size: 30, family },
        signal: controller.signal, withCredentials: true, timeout: 20000 })
        .then(({ data }) => { if (!controller.signal.aborted) setResponse({ key, account, data }); })
        .catch(error => { if (!controller.signal.aborted) setResponse({ key, account, error: error.response?.status === 403 ? "college" : "error" }); });
    }, search ? 250 : 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [key, account, enabled, scope.programme, department, scope.batch, scope.semester, search, status, course, page, family]);
  const data = response?.key === key ? response.data : null;
  const failed = response?.key === key ? response.error : null;
  const filters = response?.account === account ? response.data?.filters : null;
  const download = useDownload(key);
  const change = changes => scope.update({ ...changes, page: "" });
  const select = (label, value, options, onChange) => <label className={styles.filter}><span>{label}</span>
    <select aria-label={label} value={value} onChange={e => onChange(e.target.value)}><option value="">{t("all")}</option>
      {options.map(o => <option value={o.id} key={o.id}>{o.name || t("unassigned")}</option>)}
    </select></label>;
  const summary = data?.summary;
  const complete = Math.max(0, (summary?.with_matrix || 0) - (summary?.partial || 0));
  const reset = () => change({ programme: "", department: "", batch: "", semester: "", search: "", status: "all", course:"" });
  const pagination = data && <nav className={local.pager} aria-label={t("pagination")}>
    <span>{t("matching", { count: data.courses.total })}</span>
    <button disabled={data.courses.page <= 1} onClick={() => scope.update({ page: String(data.courses.page - 1) })}>{t("previous")}</button>
    <span>{t("page", { page: data.courses.page, pages: data.courses.pages })}</span>
    <button disabled={data.courses.page >= data.courses.pages} onClick={() => scope.update({ page: String(data.courses.page + 1) })}>{t("next")}</button>
  </nav>;
  return <ReportsFrame title={t("shortTitle")}>
    <header className={`${styles.heading} ${local.compactHeading}`}><div><h1>{t("shortTitle")}</h1><p>{t("shortIntro")}</p></div>
      <div className={local.headerActions}><Link href={`/admin/reports${scope.query}`} className={styles.back}>{common("title")} ↗</Link>
        <details className={local.download}><summary>{download.busy ? t("preparing") : t("downloadMenu")}</summary><div>
          {["export", "pdf"].map(format => <button key={format} disabled={!data || download.busy !== "" || !data.courses.total}
            onClick={() => download.run(format, `${API}/${format}`, params, `course-po-matrix.${format === "pdf" ? "pdf" : "xlsx"}`)}>
            {t(format === "pdf" ? "downloadPdf" : "downloadExcel")}</button>)}
          <small>{t("exportHint")}</small></div></details></div></header>
    {!enabled || failed === "college" ? <p className={styles.panel}>{common("state.collegeOnly")}</p> : <>
      {summary && <div className={local.summaryCards} aria-label={t("coverageTitle")}>
        {[["recorded", complete, "completeLabel"], ["partial", summary.partial, "partial"], ["missing", summary.missing, "missing"]].map(([value, count, label]) =>
          <button type="button" key={value} aria-pressed={status === value} className={`${local.summaryCard} ${local[value]}`} onClick={() => change({ status: value })}>
            <span>{t(label)}</span><strong>{new Intl.NumberFormat(locale).format(count)}</strong><small>{t("outOf", { total: summary.total })}</small></button>)}
      </div>}
      <section className={`${styles.panel} ${local.filterPanel}`} aria-label={t("academicScope")}>
        <div className={local.primaryFilters}>
          {select(t("programme"), scope.programme, filters?.programmes || [], value => change({ programme: value, department: "", batch: "", semester: "" }))}
          {select(t("batch"), scope.batch, (filters?.batches || []).filter(b => (!scope.programme || b.programme_id === scope.programme) && (!department || !b.department_id || b.department_id === department)), value => change({ batch: value, semester: "" }))}
          <label className={styles.search}><span>{t("search")}</span><input type="search" value={search} maxLength={150} placeholder={t("searchHint")} onChange={e => change({ search: e.target.value })} /></label>
        </div>
        <div className={local.filterFooter}><details className={local.moreFilters} open={department || scope.semester || status === "recorded" ? true : undefined}>
          <summary>{t("moreFilters")}{(department || scope.semester) ? " •" : ""}</summary><div className={local.secondaryFilters}>
            {select(t("department"), department, (filters?.departments || []).filter(d => !scope.programme || !d.programme_id || d.programme_id === scope.programme), value => change({ department: value, batch: "", semester: "" }))}
            {select(t("semester"), scope.semester, (filters?.semesters || []).map(s => ({ id: String(s), name: String(s) })), value => change({ semester: value }))}
            <label className={styles.filter}><span>{t("documentation")}</span><select aria-label={t("documentation")} value={status} onChange={e => change({ status: e.target.value })}>
              {["all", "with_matrix", "recorded", "partial", "missing"].map(value => <option key={value} value={value}>{t(value)}</option>)}
            </select></label></div></details>
          <div className={local.actions}><button type="button" onClick={reset}>{t("clearFilters")}</button><button type="button" onClick={() => setAttempt(n => n + 1)}>{t("refresh")}</button></div>
        </div>
      </section>
      {download.failed && <p role="alert" className={styles.notice}>{t("downloadFailed")}</p>}
      {failed === "error" ? <div className={styles.panel} role="alert"><p>{common("state.error")}</p><button onClick={() => setAttempt(n => n + 1)}>{common("state.retry")}</button></div>
      : !data ? <div role="status" className={styles.panel} aria-live="polite">{common("state.loading")}</div> : <>
        <section className={`${styles.panel} ${local.heatmapPanel}`} aria-labelledby="register-table">
          <div className={local.resultToolbar}><h2 id="register-table">{t("tableTitle")}</h2><div className={local.tabs} role="group" aria-label={t("documentation")}>
            {[["with_matrix", data.summary.with_matrix], ["partial", data.summary.partial], ["missing", data.summary.missing], ["all", data.summary.total]].map(([value, count]) =>
              <button type="button" key={value} aria-pressed={status === value} onClick={() => change({ status: value })}>{t(value)} <span>{count}</span></button>)}
          </div></div>
          <div className={local.familySwitch} role="group" aria-label={t("familyLabel")}>{["PO", "PSO"].map(value =>
            <button type="button" key={value} aria-pressed={family === value} onClick={() => change({ family: value === "PO" ? "" : value })}>{t(`family${value}`)}</button>)}</div>
          <p className={local.oneLineHint}>{t("clickHint")}</p>
          {pagination}
          <MatrixTable key={key} courses={data.courses.items} groups={data.groups} family={family} />
          {!data.courses.total && <button className={styles.back} onClick={reset}>{t("clearFilters")}</button>}
          {data.courses.pages > 1 && pagination}
        </section>
        <details className={local.method}><summary>{t("howWorks")}</summary><p>{t("note")}</p><p>{t("downloadHint")}</p>
          <p>{t("generated", { date: new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(data.generated_at)) })}</p></details>
      </>}
    </>}
  </ReportsFrame>;
}

export default function Page() {
  return <Suspense fallback={null}><Register /></Suspense>;
}
