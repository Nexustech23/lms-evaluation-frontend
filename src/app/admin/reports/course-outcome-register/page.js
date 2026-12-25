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
import { ActiveFilters, CoverageOverview, RegisterTable } from "./registerUi";
import styles from "./register.module.css";
import { CourseWorkspace } from "./maintenanceUi";
import compact from "./compact.module.css";

const API = "/api/reports/course-outcome-register";

function Register() {
  const t = useTranslations("reports.coRegister"), common = useTranslations("reports"), locale = useLocale();
  const { user } = useContext(AuthContext), scope = useScope(), query = useSearchParams();
  const department = query.get("department") || "", search = query.get("search") || "";
  const review = query.get("review") || "all";
  const status = query.get("status") || "all", page = query.get("page") || "1";
  const [attempt, setAttempt] = useState(0), [response, setResponse] = useState(null);
  const account = JSON.stringify([user?.id || user?._id || user?.email, user?.institute_id || user?.instituteId]);
  const key = JSON.stringify([account, scope.programme, department, scope.batch, scope.semester, search, status, review, page, attempt]);
  const enabled = instituteTypeOf(user) === COLLEGE;
  const params = { programme: scope.programme || undefined, department: department || undefined,
    batch: scope.batch || undefined, semester: scope.semester || undefined, search, status, review };
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      axios.get(API, { params: { programme: scope.programme || undefined, department: department || undefined,
        batch: scope.batch || undefined, semester: scope.semester || undefined, search, status, review, page, page_size: 6, grouped: true },
        signal: controller.signal, withCredentials: true, timeout: 20000 })
        .then(({ data }) => { if (!controller.signal.aborted) setResponse({ key, account, data }); })
        .catch(error => { if (!controller.signal.aborted) setResponse({ key, account, error: error.response?.status === 403 ? "college" : "error" }); });
    }, search ? 250 : 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [key, account, enabled, scope.programme, department, scope.batch, scope.semester, search, status, review, page]);
  const data = response?.key === key ? response.data : null;
  const failed = response?.key === key ? response.error : null;
  const filters = response?.account === account ? response.data?.filters : null;
  const download = useDownload(key);
  const change = changes => scope.update({ ...changes, page: "" });
  const select = (label, value, options, onChange) => <label className={styles.filter}><span>{label}</span>
    <select aria-label={label} value={value} onChange={e => onChange(e.target.value)}><option value="">{t("all")}</option>
      {options.map(o => <option value={o.id} key={o.id}>{o.name || t("unassigned")}</option>)}
    </select></label>;
  const activeFilters = [
    scope.programme && { key: "programme", label: t("programme"), value: filters?.programmes?.find(p => p.id === scope.programme)?.name || scope.programme, clear: { programme: "", department: "", batch: "", semester: "" } },
    department && { key: "department", label: t("department"), value: filters?.departments?.find(d => d.id === department)?.name || department, clear: { department: "", batch: "", semester: "" } },
    scope.batch && { key: "batch", label: t("batch"), value: filters?.batches?.find(b => b.id === scope.batch)?.name || scope.batch, clear: { batch: "", semester: "" } },
    scope.semester && { key: "semester", label: t("semester"), value: scope.semester, clear: { semester: "" } },
    status !== "all" && { key: "status", label: t("documentation"), value: t(status), clear: { status: "" } },
    review !== "all" && { key:"review",label:t("reviewSchedule"),value:t(`review_${review}`),clear:{review:""}},
    search && { key: "search", label: t("search"), value: search, clear: { search: "" } },
  ].filter(Boolean);
  const pagination = data?.course_groups || data?.courses;
  const pager = data && <nav className={compact.pager} aria-label={t("pagination")}>
    <span>{t("matchingGroups", { groups: pagination.total, offerings: data.courses.total })}</span>
    <button disabled={pagination.page <= 1} onClick={() => scope.update({ page: String(pagination.page - 1) })}>{t("previous")}</button>
    <span>{t("page", { page: pagination.page, pages: pagination.pages })}</span>
    <button disabled={pagination.page >= pagination.pages} onClick={() => scope.update({ page: String(pagination.page + 1) })}>{t("next")}</button>
  </nav>;
  return <ReportsFrame title={t("title")} compactHeader>
    <header className={`${styles.heading} ${compact.compactHeading}`}><div><h1>{t("title")}</h1><p>{t("shortIntro")}</p></div>
      <div className={compact.headerActions}><Link href={`/admin/reports${scope.query}`} className={styles.back}>{common("title")} ↗</Link>
        <details className={compact.download}><summary>{t("downloadMenu")}</summary><div>
          {["export", "pdf"].map(format => <button key={format} disabled={!data || download.busy !== "" || !data.courses.total}
            onClick={() => download.run(format, `${API}/${format}`, params, `course-outcome-register.${format === "pdf" ? "pdf" : "xlsx"}`)}>
            {download.busy === format ? t("preparing") : t(format === "pdf" ? "downloadPdf" : "downloadExcel")}</button>)}
          <small>{t("downloadHint")}</small></div></details></div></header>
    {!enabled || failed === "college" ? <p className={styles.panel}>{common("state.collegeOnly")}</p> : <>
      <section className={`${styles.panel} ${compact.filterPanel}`} aria-label={t("academicScope")}>
        <div className={compact.primaryFilters}>
          {select(t("programme"), scope.programme, filters?.programmes || [], value => change({ programme: value, department: "", batch: "", semester: "" }))}
          {select(t("batch"), scope.batch, (filters?.batches || []).filter(b => (!scope.programme || b.programme_id === scope.programme) && (!department || !b.department_id || b.department_id === department)), value => change({ batch: value, semester: "" }))}
          <label className={styles.search}><span>{t("search")}</span><input type="search" value={search} maxLength={150}
            placeholder={t("searchHint")} onChange={e => change({ search: e.target.value })} /></label>
        </div>
        <div className={compact.filterFooter}><details className={compact.moreFilters}><summary>{t("moreFilters")}{department || scope.semester || status !== "all" ? " •" : ""}</summary>
          <div className={compact.secondaryFilters}>
            {select(t("department"), department, (filters?.departments || []).filter(d => !scope.programme || !d.programme_id || d.programme_id === scope.programme), value => change({ department: value, batch: "", semester: "" }))}
            {select(t("semester"), scope.semester, (filters?.semesters || []).map(s => ({ id: String(s), name: String(s) })), value => change({ semester: value }))}
            <label className={styles.filter}><span>{t("documentation")}</span><select value={status} onChange={e => change({ status: e.target.value })}>
              {["all", "documented", "incomplete", "missing", "attention"].map(s => <option key={s} value={s}>{t(s)}</option>)}</select></label>
          </div></details><div className={compact.actions}>
          <button onClick={() => change({ programme: "", department: "", batch: "", semester: "", search: "", status: "", review: "" })}>{t("clearFilters")}</button>
          <button onClick={() => setAttempt(n => n + 1)}>{t("refresh")}</button></div></div>
        <ActiveFilters items={activeFilters} onRemove={change} />
      </section>
      {download.failed && <p role="alert" className={styles.panel}>{t("downloadFailed")}</p>}
      {failed === "error" ? <div className={styles.panel} role="alert"><p>{common("state.error")}</p>
        <button className={styles.back} onClick={() => setAttempt(n => n + 1)}>{common("state.retry")}</button></div>
      : !data ? <div role="status" className={styles.panel} aria-live="polite">{common("state.loading")}</div> : <>
        <details className={compact.reviewSummary}><summary>{t("reviewSchedule")} - {t("overdueCount",{count:data.reviews?.overdue || 0})}</summary>
          <p>{t("reminderHint")}</p><div>{["overdue","due_soon","up_to_date","unscheduled"].map(k=><button key={k} aria-pressed={review===k} onClick={()=>change({review:review===k?"all":k})}>{t(`review_${k}`)} <b>{data.reviews?.[k] || 0}</b></button>)}</div>
        </details>
        <RegisterTable key={key} onRefresh={()=>setAttempt(n=>n+1)} renderDetails={(course,onUpdated)=><CourseWorkspace course={course} onUpdated={onUpdated}/>} courses={data.courses.items} groups={data.course_groups?.items} attention={data.attention}
          overview={<CoverageOverview summary={data.summary} status={status} onStatus={value => change({status:status === value ? "all" : value})}/>}
          pager={pager} onShowAttention={() => change({status:"attention",search:""})}
          resetFilters={activeFilters.length ? () => change({programme:"",department:"",batch:"",semester:"",search:"",status:"",review:""}) : null}/>
        <details className={compact.method}><summary>{t("howWorks")}</summary><p>{t("groupingHint")}</p><p>{t("note")}</p><p>{t("scopeHint")}</p><p>{t("downloadHint")}</p></details>
        <p className={styles.muted}>{t("generated", { date: new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(data.generated_at)) })}</p>
      </>}
    </>}
  </ReportsFrame>;
}

export default function Page() {
  return <Suspense fallback={null}><Register /></Suspense>;
}
