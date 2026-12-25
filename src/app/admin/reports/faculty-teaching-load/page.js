"use client";

import { Suspense, useContext, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import axios from "axios";
import { AuthContext } from "@/app/AuthContext";
import { COLLEGE, instituteTypeOf } from "@/institute/instituteKind";
import ReportsFrame from "../reportsFrame";
import { useScope, useDownload } from "../scope";
import { SummaryCards, PeriodBars, DepartmentCoverage, Heatmap, FacultyTable, FreeTeachers, CourseTable, TeacherPanel } from "./registerUi";
import styles from "./load.module.css";

const API = "/api/reports/faculty-teaching-load";

// Typing stays in the box; the address follows after a short pause, so a slow address change never removes letters.
function useTypedSearch(saved, save) {
  const [text, setText] = useState(saved);
  const sent = useRef([]), timer = useRef(null), latest = useRef(save);
  useEffect(() => { latest.current = save; });
  useEffect(() => {
    const at = sent.current.indexOf(saved);
    if (at >= 0) sent.current = sent.current.slice(at + 1); // our own change arriving
    else { clearTimeout(timer.current); sent.current = []; setText(saved); } // back button or link
  }, [saved]);
  useEffect(() => () => clearTimeout(timer.current), []);
  const type = value => {
    setText(value);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { sent.current.push(value); latest.current(value); }, 350);
  };
  // Another filter changed: send the typed text with it, so neither change is lost.
  const take = value => {
    clearTimeout(timer.current);
    const next = value === undefined ? text : value;
    if (next !== saved) sent.current.push(next);
    setText(next);
    return next;
  };
  return [text, type, take];
}

function Register() {
  const t = useTranslations("reports.facultyLoad"), common = useTranslations("reports"), locale = useLocale();
  const { user } = useContext(AuthContext), scope = useScope(), query = useSearchParams();
  const department = query.get("department") || "", search = query.get("search") || "", faculty = query.get("faculty") || "";
  const status = query.get("status") || "all", page = query.get("page") || "1";
  const session = query.get("session") === "all" ? "all" : "current";
  const [attempt, setAttempt] = useState(0), [response, setResponse] = useState(null), [panel, setPanel] = useState(null);
  const courses = useRef(null), free = useRef(null);
  const account = JSON.stringify([user?.id || user?._id || user?.email, user?.institute_id || user?.instituteId]);
  const key = JSON.stringify([account, scope.programme, department, scope.batch, scope.semester, session, faculty, search, status, page, attempt]);
  const enabled = instituteTypeOf(user) === COLLEGE;
  const base = { programme: scope.programme || undefined, department: department || undefined, batch: scope.batch || undefined,
    semester: scope.semester || undefined, session };
  const params = { ...base, faculty: faculty || undefined, search, status };
  const request = useRef(null);
  useEffect(() => { request.current = params; });
  useEffect(() => {
    if (!enabled) return undefined;
    const controller = new AbortController();
    axios.get(API, { params: { ...request.current, page, page_size: 25 }, signal: controller.signal, withCredentials: true, timeout: 20000 })
      .then(({ data }) => { if (!controller.signal.aborted) setResponse({ key, account, data }); })
      .catch(error => {
        if (controller.signal.aborted) return;
        setResponse(previous => ({ key, account, data: previous?.account === account ? previous.data : null,
          error: error.response?.status === 403 ? "college" : "error" }));
      });
    return () => controller.abort();
  }, [key, account, enabled, page]);
  // While new numbers load, the old ones stay visible but dimmed.
  const data = response?.account === account ? response.data : null;
  const failed = response?.key === key ? response.error : null;
  const loading = response?.key !== key;
  const options = data?.filters;
  const download = useDownload(key);
  const [text, type, take] = useTypedSearch(search, value => scope.update({ search: value, page: "" }));
  const change = changes => scope.update({ ...changes, search: take(changes.search), page: "" });
  const clear = { programme: "", department: "", batch: "", semester: "", faculty: "", search: "", status: "", session: "" };
  const jump = target => requestAnimationFrame(() => target.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  // A list that is about to change is shown only after its new rows are in place.
  const waiting = useRef(false);
  useEffect(() => { if (!loading && waiting.current) { waiting.current = false; jump(courses); } }, [loading, response]);
  const showGaps = changes => { waiting.current = true; change({ ...changes, status: "gaps", faculty: "", search: "" }); if (status === "gaps" && !faculty && !search) jump(courses); };
  const more = Boolean(scope.batch || scope.semester || faculty || status !== "all");
  const anyFilter = more || Boolean(scope.programme || department || text || session === "all");
  const select = (label, value, items, onChange, all = t("all")) => <label className={styles.field}><span>{label}</span>
    <select value={value} onChange={e => onChange(e.target.value)}>{all && <option value="">{all}</option>}
      {items.map(o => <option value={o.id} key={o.id}>{o.name || t("notRecorded")}</option>)}</select></label>;
  const number = value => new Intl.NumberFormat(locale).format(value);
  const date = value => new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date(value));
  return <ReportsFrame title={t("title")} compactHeader>
    <header className={styles.heading}><div><h1>{t("title")}</h1><p>{t("intro")}</p></div>
      <div className={styles.headerActions}><Link href={`/admin/reports${scope.query}`} className={styles.button}>{t("allReports")}</Link>
        <details className={styles.download}><summary>{t("download")}</summary><div>
          {["export", "pdf"].map(format => <button type="button" key={format} disabled={!data || loading || Boolean(failed) || download.busy !== ""}
            onClick={() => download.run(format, `${API}/${format}`, format === "pdf" ? { ...params, lang: locale } : params, `faculty-teaching-load.${format === "pdf" ? "pdf" : "xlsx"}`)}>
            {download.busy === format ? t("preparing") : t(format === "pdf" ? "downloadPdf" : "downloadExcel")}</button>)}
          <small>{t("downloadHint")}</small></div></details></div></header>
    {!enabled || failed === "college" ? <p className={styles.panel}>{common("state.collegeOnly")}</p> : <>
      <section className={styles.panel} aria-label={t("filters")}>
        <div className={styles.filters}>
          {select(t("session"), session, [{ id: "current", name: t("sessionCurrent") }, { id: "all", name: t("sessionAll") }],
            value => change({ session: value === "all" ? "all" : "" }), null)}
          {select(t("programme"), scope.programme, options?.programmes || [], value => change({ programme: value, department: "", batch: "", semester: "" }))}
          {select(t("department"), department, (options?.departments || []).filter(d => !scope.programme || !d.programme_id || d.programme_id === scope.programme),
            value => change({ department: value, batch: "", semester: "" }))}
          <label className={styles.field}><span>{t("search")}</span><input type="search" value={text} maxLength={150}
            placeholder={t("searchHint")} onChange={e => type(e.target.value)} /></label>
        </div>
        <details className={styles.more}><summary>{t("moreFilters")}{more ? " •" : ""}</summary><div className={styles.filters}>
          {select(t("batch"), scope.batch, (options?.batches || []).filter(b => (!scope.programme || b.programme_id === scope.programme) && (!department || !b.department_id || b.department_id === department)),
            value => change({ batch: value, semester: "" }))}
          {select(t("semester"), scope.semester, (options?.semesters || []).map(s => ({ id: String(s), name: number(s) })), value => change({ semester: value }))}
          {select(t("teacher"), faculty, (options?.faculty || []).map(f => ({ id: f.id, name: [f.name || t("nameMissing"), f.employee_code].filter(Boolean).join(" · ") })), value => change({ faculty: value }))}
          {select(t("status"), status === "all" ? "" : status, ["assigned", "gaps", "unassigned", "unresolved"].map(s => ({ id: s, name: t(`statuses.${s}`) })), value => change({ status: value }))}
        </div></details>
        <div className={styles.filterFoot}>
          <p>{data ? data.session.mode === "current" ? t("currentNote", { date: date(data.session.date) }) : t("allNote") : ""}</p>
          <div>{anyFilter && <button type="button" onClick={() => change(clear)}>{t("clearFilters")}</button>}
            <button type="button" onClick={() => setAttempt(n => n + 1)}>{t("refresh")}</button></div></div>
        {(faculty || search || status !== "all") && <p className={styles.small}>{t("tableOnly")}</p>}
      </section>
      {download.failed && <p role="alert" className={styles.notice}>{t("downloadFailed")}</p>}
      <p role="status" aria-live="polite" className={styles.srOnly}>{loading ? common("state.loading") : ""}</p>
      {failed === "error" ? <div className={styles.panel} role="alert"><p>{common("state.error")}</p>
        <button type="button" className={styles.button} onClick={() => setAttempt(n => n + 1)}>{common("state.retry")}</button></div>
      : !data ? <div className={styles.panel}>{common("state.loading")}</div> : <div className={`${styles.body} ${loading ? styles.loading : ""}`} aria-busy={loading}>
        {data.session.mode === "current" && data.session.unknown_courses > 0 && <p className={styles.notice}>
          {t("unknownNotice", { batches: number(data.session.unknown_batches), courses: number(data.session.unknown_courses) })}</p>}
        <SummaryCards summary={data.summary} onFree={() => jump(free)} onGaps={() => showGaps({})} />
        <div className={styles.charts}>
          <PeriodBars faculty={data.faculty_load} free={data.free_faculty} onSelect={id => setPanel({ id })} />
          <div className={styles.side}><DepartmentCoverage groups={data.department_coverage} onSelect={id => showGaps({ department: id === "unassigned" ? "" : id, batch: "" })} />
            <div ref={free} className={styles.anchor}><FreeTeachers faculty={data.free_faculty} allSessions={data.session.mode === "all"} /></div></div>
        </div>
        <Heatmap faculty={data.faculty_load} free={data.free_faculty} allSessions={data.session.mode === "all"} onSelect={(id, semester) => setPanel({ id, semester })} />
        {data.summary.periods_missing + data.summary.periods_invalid + data.summary.periods_zero > 0 && <p className={styles.notice}>
          {t("periodNotice", { missing: number(data.summary.periods_missing + data.summary.periods_invalid), zero: number(data.summary.periods_zero) })}</p>}
        <FacultyTable faculty={data.matching_faculty} onSelect={id => setPanel({ id })} />
        <section ref={courses} className={`${styles.panel} ${styles.anchor}`} aria-labelledby="register-table">
          <div className={styles.sectionHead}><h2 id="register-table">{t("courseTable")}</h2>
            <span className={styles.small}>{t("courseCount", { count: number(data.courses.total) })}</span></div>
          <CourseTable courses={data.courses.items} />
          {data.courses.pages > 1 && <nav className={styles.pager} aria-label={t("pagination")}>
            <button type="button" disabled={loading || data.courses.page <= 1} onClick={() => scope.update({ page: String(data.courses.page - 1) })}>{t("previous")}</button>
            <span>{t("page", { page: number(data.courses.page), pages: number(data.courses.pages) })}</span>
            <button type="button" disabled={loading || data.courses.page >= data.courses.pages} onClick={() => scope.update({ page: String(data.courses.page + 1) })}>{t("next")}</button>
          </nav>}</section>
        <details className={styles.method}><summary>{t("howWorks")}</summary><ul>{["session", "count", "periods", "free", "links", "scope"].map(k => <li key={k}>{t(`how.${k}`)}</li>)}</ul></details>
        <p className={styles.small}>{t("loaded", { date: new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(data.generated_at)) })}</p>
        {panel && <TeacherPanel key={`${panel.id}-${panel.semester ?? ""}`} open={panel} api={API} params={base}
          teacher={data.faculty_load.find(f => f.id === panel.id) || data.matching_faculty.find(f => f.id === panel.id)} onClose={() => setPanel(null)} />}
      </div>}
    </>}
  </ReportsFrame>;
}

export default function Page() {
  return <Suspense fallback={null}><Register /></Suspense>;
}
