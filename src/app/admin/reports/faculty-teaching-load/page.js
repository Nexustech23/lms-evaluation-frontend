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
import { LoadCharts, FacultyTable, CourseTable } from "./registerUi";
import styles from "../course-outcome-register/register.module.css";
import local from "./load.module.css";

const API = "/api/reports/faculty-teaching-load";

function Register() {
  const t = useTranslations("reports.facultyLoad"), common = useTranslations("reports"), locale = useLocale();
  const { user } = useContext(AuthContext), scope = useScope(), query = useSearchParams();
  const department = query.get("department") || "", search = query.get("search") || "";
  const faculty = query.get("faculty") || "";
  const status = query.get("status") || "all", page = query.get("page") || "1";
  const [attempt, setAttempt] = useState(0), [response, setResponse] = useState(null);
  const account = JSON.stringify([user?.id || user?._id || user?.email, user?.institute_id || user?.instituteId]);
  const key = JSON.stringify([account, scope.programme, department, scope.batch, scope.semester, faculty, search, status, page, attempt]);
  const enabled = instituteTypeOf(user) === COLLEGE;
  const params = { programme: scope.programme || undefined, department: department || undefined,
    batch: scope.batch || undefined, semester: scope.semester || undefined, faculty: faculty || undefined, search, status };
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      axios.get(API, { params: { programme: scope.programme || undefined, department: department || undefined,
        batch: scope.batch || undefined, semester: scope.semester || undefined, faculty: faculty || undefined, search, status, page, page_size: 25 },
        signal: controller.signal, withCredentials: true, timeout: 20000 })
        .then(({ data }) => { if (!controller.signal.aborted) setResponse({ key, account, data }); })
        .catch(error => { if (!controller.signal.aborted) setResponse({ key, account, error: error.response?.status === 403 ? "college" : "error" }); });
    }, search ? 250 : 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [key, account, enabled, scope.programme, department, scope.batch, scope.semester, faculty, search, status, page]);
  const data = response?.key === key ? response.data : null;
  const failed = response?.key === key ? response.error : null;
  const filters = response?.account === account ? response.data?.filters : null;
  const download = useDownload(key);
  const change = changes => scope.update({ ...changes, page: "" });
  const select = (label, value, options, onChange) => <label className={styles.filter}><span>{label}</span>
    <select aria-label={label} value={value} onChange={e => onChange(e.target.value)}><option value="">{t("all")}</option>
      {options.map(o => <option value={o.id} key={o.id}>{o.name || t("unassigned")}</option>)}
    </select></label>;
  return <ReportsFrame title={t("title")}>
    <header className={styles.heading}><div><p className={styles.eyebrow}>{t("eyebrow")}</p><h1>{t("title")}</h1><p>{t("intro")}</p></div>
      <Link href={`/admin/reports${scope.query}`} className={styles.back}>{common("title")} ↗</Link></header>
    {!enabled || failed === "college" ? <p className={styles.panel}>{common("state.collegeOnly")}</p> : <>
      <section className={styles.panel} aria-label={t("academicScope")}><div className={styles.filters}>
        {select(t("programme"), scope.programme, filters?.programmes || [], value => change({ programme: value, department: "", batch: "", semester: "", faculty: "" }))}
        {select(t("department"), department, (filters?.departments || []).filter(d => !scope.programme || !d.programme_id || d.programme_id === scope.programme), value => change({ department: value, batch: "", semester: "" }))}
        {select(t("batch"), scope.batch, (filters?.batches || []).filter(b => (!scope.programme || b.programme_id === scope.programme) && (!department || !b.department_id || b.department_id === department)), value => change({ batch: value, semester: "" }))}
        {select(t("semester"), scope.semester, (filters?.semesters || []).map(s => ({ id: String(s), name: String(s) })), value => change({ semester: value }))}
      </div><p className={styles.muted}>{t("scopeHint")}</p></section>
      <section className={styles.panel} aria-label={t("tableFilters")}><div className={styles.toolbar}>
        <label className={styles.search}><span>{t("search")}</span><input type="search" value={search} maxLength={150}
          placeholder={t("searchHint")} onChange={e => change({ search: e.target.value })} /></label>
        {select(t("faculty"), faculty, (filters?.faculty || []).map(f => ({ id: f.id, name: [f.name || t("nameMissing"), f.employee_code].filter(Boolean).join(" · ") })), value => change({ faculty: value }))}
        <label className={styles.filter}><span>{t("documentation")}</span><select aria-label={t("documentation")} value={status} onChange={e => change({ status: e.target.value })}>
          {["all", "assigned", "unassigned", "unresolved"].map(s => <option key={s} value={s}>{t(s)}</option>)}
        </select></label>
        <div className={styles.actions}><button onClick={() => setAttempt(n => n + 1)}>{t("refresh")}</button>
          {["export", "pdf"].map(format => <button key={format} disabled={!data || download.busy !== "" || !data.courses.total}
            onClick={() => download.run(format, `${API}/${format}`, params, `faculty-teaching-load.${format === "pdf" ? "pdf" : "xlsx"}`)}>
            {download.busy === format ? t("preparing") : t(format === "pdf" ? "downloadPdf" : "downloadExcel")}</button>)}
        </div></div><p className={styles.muted}>{t("downloadHint")}</p></section>
      {download.failed && <p role="alert" className={styles.panel}>{t("downloadFailed")}</p>}
      {failed === "error" ? <div className={styles.panel} role="alert"><p>{common("state.error")}</p>
        <button className={styles.back} onClick={() => setAttempt(n => n + 1)}>{common("state.retry")}</button></div>
      : !data ? <div role="status" className={styles.panel} aria-live="polite">{common("state.loading")}</div> : <>
        <div className={`${styles.cards} ${local.cards}`}>{["courses", "faculty", "assigned_periods", "gaps"].map(k => <section className={styles.card} key={k}>
          <p>{t(`kpi.${k}`)}</p><strong>{typeof data.summary[k] === "number" ? new Intl.NumberFormat(locale, { maximumFractionDigits: 6 }).format(data.summary[k]) : t("unavailable")}</strong>
          <span>{t(`kpi.${k}Hint`)}</span></section>)}</div>
        <LoadCharts faculty={data.faculty_load} coverage={data.coverage} />
        {(data.summary.periods_missing + data.summary.periods_invalid + data.summary.periods_zero > 0) && <p className={styles.notice}>{t("qualityNotice", { missing: data.summary.periods_missing, invalid: data.summary.periods_invalid, zero: data.summary.periods_zero })}</p>}
        <section className={styles.panel}><h2>{t("facultyTable")}</h2><p className={styles.muted}>{t("facultyTableHint")}</p>
          <FacultyTable faculty={data.matching_faculty} onSelect={id => change({ faculty: id, status: "assigned", search: "" })} /></section>
        <section className={styles.panel} aria-labelledby="register-table"><div className={styles.sectionHeading}>
          <div><h2 id="register-table">{t("tableTitle")}</h2><p className={styles.muted}>{t("matching", { count: data.courses.total })}</p></div>
          <span className={styles.muted}>{t("matchingPeriods", { value: data.matching_summary.assigned_periods == null ? t("unavailable") : new Intl.NumberFormat(locale, { maximumFractionDigits: 6 }).format(data.matching_summary.assigned_periods) })}</span></div>
          <CourseTable courses={data.courses.items} />
          <nav className={styles.pagination} aria-label={t("pagination")}>
            <button disabled={data.courses.page <= 1} onClick={() => scope.update({ page: String(data.courses.page - 1) })}>{t("previous")}</button>
            <span>{t("page", { page: data.courses.page, pages: data.courses.pages })}</span>
            <button disabled={data.courses.page >= data.courses.pages} onClick={() => scope.update({ page: String(data.courses.page + 1) })}>{t("next")}</button>
          </nav></section>
        <aside className={styles.notice}><strong>{t("noteTitle")}</strong><p>{t("note")}</p></aside>
        <p className={styles.muted}>{t("generated", { date: new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(data.generated_at)) })}</p>
      </>}
    </>}
  </ReportsFrame>;
}

export default function Page() {
  return <Suspense fallback={null}><Register /></Suspense>;
}
