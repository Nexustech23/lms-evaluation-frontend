"use client";

import { Fragment, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Download, GraduationCap, History, Info, LockKeyhole, Search, Users, Flag } from "lucide-react";
import { ScopeBar } from "../scope";
import styles from "./support.module.css";

const PAGE_SIZE = 6;
const SEGMENTS = ["at-risk", "backlog", "everyone"];
const LABELS = ["Backlog", "Arrear", "Back paper", "ATKT", "Supplementary"];
const display = value => value === null || value === undefined || value === "" ? "—" : value;

function Bars({ items, type, chart, onSelect, label, formatKey, nf }) {
  const maximum = Math.max(1, ...items.map(item => item.count));
  return <div className={styles.bars} role="group" aria-label={label}>
    {items.map(item => <button type="button" key={item.key}
      className={`${styles.column} ${["3-4", "5+", "below5"].includes(item.key) ? styles.attention : ""}`}
      aria-pressed={chart?.type === type && chart.key === item.key}
      aria-label={`${formatKey(item.key)}: ${nf.format(item.count)}`}
      onClick={() => onSelect({ type, key: item.key, label: formatKey(item.key) })}>
      <strong>{nf.format(item.count)}</strong><span className={styles.bar} style={{ height: `${item.count / maximum * 125}px` }} />
      <span>{formatKey(item.key)}</span>
    </button>)}
  </div>;
}

export function StudentSupport({ data, loading = false, params, chart, setChart, search, setSearch, page, setPage, download, busy, update, requestedScope }) {
  const s = useTranslations("reports.studentSupport"), b = useTranslations("reports.backlog"), t = useTranslations("reports");
  const locale = useLocale();
  const nf = useMemo(() => new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }), [locale]);
  const [expanded, setExpanded] = useState(null);
  const summary = data.summary, rules = data.rules, students = data.students, charts = data.charts;
  const segment = params.segment;
  const selectChart = value => { setChart(chart?.type === value.type && chart.key === value.key ? null : value); setPage(1); setExpanded(null); };
  const formatKey = key => ({ below5: s("belowFive"), unknown: s("unknown"), "3-4": "3–4", "5-6": "5–<6", "6-7": "6–<7", "7-8": "7–<8", "8+": "8–10" })[key] || key;
  const reason = row => row.reasons.length ? row.reasons.map(r => r.code === "failed_papers"
    ? b("reason.failed_papers", { n: r.value })
    : b("reason.low_cgpa", { value: nf.format(r.value), min: nf.format(rules.at_risk_min_cgpa) })).join(" · ") : s("noFlag");
  const segmentLabel = value => value === "at-risk" ? s("flagged") : value === "backlog" ? s("history") : value === "everyone" ? s("allStudents") : b("segment.all");
  const count = value => value === "at-risk" ? summary.at_risk_students : value === "backlog" ? summary.backlog_students : summary.with_results;
  const from = students.total ? (page - 1) * PAGE_SIZE + 1 : 0;
  return <>
    <div className={styles.heading}><div><p className={styles.eyebrow}>{s("eyebrow")}</p><h1>{s("title")}</h1><p>{s("subtitle")}</p></div><GraduationCap size={30} aria-hidden="true" /></div>
    <div className={styles.scope}><ScopeBar filters={data.filters} scope={data.scope} programme={requestedScope.programme}
      batch={requestedScope.batch} semester={requestedScope.semester} update={changes => { setChart(null); setPage(1); update(changes); }} /></div>
    <section className={styles.metrics} aria-label={s("cohortSummary")}>
      <div className={styles.metric}><Users aria-hidden="true" size={18} /><h2>{b("summary.withResults")}</h2><strong>{nf.format(summary.with_results)}</strong><p>{s("selectedCohort")}</p></div>
      <div className={`${styles.metric} ${styles.primary}`}><Flag aria-hidden="true" size={18} /><h2>{s("flagged")}</h2><strong>{nf.format(summary.at_risk_students)}</strong><p>{summary.with_results ? s("riskShare", { percent: nf.format(summary.at_risk_students / summary.with_results * 100) }) : b("noResults")}</p></div>
      <div className={styles.metric}><History aria-hidden="true" size={18} /><h2>{s("history")}</h2><strong>{nf.format(summary.backlog_students)}</strong><p>{s("historyNote")}</p></div>
    </section>
    <p className={styles.rule}><Info size={15} aria-hidden="true" />{s("rule", { papers: rules.at_risk_failed_papers, cgpa: nf.format(rules.at_risk_min_cgpa) })}</p>
    <div className={styles.sectionHeading}><h2>{s("understand")}</h2><p>{s("clickBar")}</p></div>
    {charts ? <section className={styles.charts} aria-label={s("understand")}>
      <div className={styles.panel}><h2>{s("failureChart")}</h2><p>{s("failureChartNote")}</p><Bars items={charts.failures} type="failed_band" chart={chart} onSelect={selectChart} label={s("failureChart")} formatKey={formatKey} nf={nf} /><small>{s("failureAxis")}</small></div>
      <div className={styles.panel}><h2>{s("cgpaChart")}</h2><p>{s("cgpaChartNote", { cgpa: nf.format(rules.at_risk_min_cgpa) })}</p><Bars items={charts.cgpa.filter(item => item.key !== "unknown" || item.count > 0)} type="gpa_band" chart={chart} onSelect={selectChart} label={s("cgpaChart")} formatKey={formatKey} nf={nf} /><small>{s("cgpaAxis")}</small></div>
      <div className={styles.panel}><h2>{s("subjectChart")}</h2><p>{s("subjectChartNote")}</p><div className={styles.ranking}>
        {charts.subjects.length ? charts.subjects.map(item => <button type="button" key={item.key} className={styles.rank} aria-pressed={chart?.type === "course" && chart.key === item.key} onClick={() => selectChart({ type: "course", key: item.key, label: `${item.subject} · ${item.batch}` })}>
          <span className={styles.rankHeading}><span>{display(item.subject)}</span><strong>{nf.format(item.failure_percent)}%</strong></span><span className={styles.track}><span style={{ width: `${Math.min(100, item.failure_percent)}%` }} /></span>
          <small>{display(item.batch)} · {t("filters.semester")} {item.semester} · {s("assessed", { failed: nf.format(item.failed), total: nf.format(item.assessed) })}</small>
        </button>) : <p className={styles.empty}>{s("noFailures")}</p>}
      </div></div>
    </section> : <p role="status" className={styles.notice}>{s("chartsUnavailable")}</p>}
    <section className={styles.list} aria-label={s("listTitle")}>
      <div className={styles.listHeading}><div><h2>{s("listTitle")}</h2><p>{s("listNote")}</p></div><button type="button" className={styles.button} onClick={download} disabled={busy || !students.total}><Download size={14} aria-hidden="true" />{busy ? b("export.busy") : s("export")}</button></div>
      <div className={styles.toolbar}><nav className={styles.tabs} aria-label={s("studentGroup")}>
        {(segment === "all" ? ["all", ...SEGMENTS] : SEGMENTS).map(value => <button type="button" key={value} aria-pressed={segment === value} onClick={() => { update({ segment: value }); setPage(1); setExpanded(null); }}>{segmentLabel(value)} ({nf.format(value === "all" ? summary.listed : count(value))})</button>)}</nav>
        <label className={styles.search}><Search size={15} aria-hidden="true" /><input type="search" value={search} aria-label={s("search")} placeholder={s("search")} onChange={e => { setSearch(e.target.value); setPage(1); setExpanded(null); }} /></label></div>
      {chart && <div className={styles.chartFilter}><span>{s("chartFilter", { value: chart.label })}</span><button type="button" onClick={() => { setChart(null); setPage(1); }}>{s("clear")} ×</button></div>}
      <table className={styles.table}><thead><tr>{[b("col.student"), s("roll"), s("programmeBatch"), s("recordedFailures"), b("col.cgpa"), s("reviewReason"), s("results")].map(text => <th scope="col" key={text}>{text}</th>)}</tr></thead>
        <tbody aria-busy={loading}>{loading ? <tr><td colSpan={7}><p role="status" className={styles.empty}>{t("state.loading")}</p></td></tr> : students.items.length ? students.items.map(row => <Fragment key={row.student_id}><tr>
          <td><div className={styles.person}><span className={styles.avatar} aria-hidden="true">{row.name?.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join("") || "?"}</span><span className={styles.personText}><strong>{row.name || s("nameUnavailable")}</strong>{!row.name && <small>{s("notLinked")}</small>}</span></div></td>
          <td data-label={s("roll")}><strong>{display(row.roll_no || row.student_id)}</strong>{row.enrollment_no && row.enrollment_no !== (row.roll_no || row.student_id) && <small>{s("enrollment", { value: row.enrollment_no })}</small>}</td>
          <td data-label={s("programmeBatch")}>{display(row.programme)}<small>{display(row.batch)}</small></td>
          <td data-label={s("recordedFailures")}><strong>{nf.format(row.failed)}</strong><small>{s("throughSemester", { semester: data.scope.semester || "—" })}</small></td>
          <td data-label={b("col.cgpa")}><strong className={row.cgpa !== null && row.cgpa < rules.at_risk_min_cgpa ? styles.lowScore : ""}>{row.cgpa === null ? "—" : nf.format(row.cgpa)}</strong><small>{s("outOfTen")}</small></td>
          <td data-label={s("reviewReason")}><span className={styles.reason}>{reason(row)}</span></td>
          <td><button type="button" className={styles.view} aria-expanded={expanded === row.student_id} aria-controls={`result-${encodeURIComponent(row.student_id)}`} onClick={() => setExpanded(expanded === row.student_id ? null : row.student_id)}>{expanded === row.student_id ? s("hideResults") : s("viewResults")} {expanded === row.student_id ? "↑" : "→"}</button></td>
        </tr>{expanded === row.student_id && <tr className={styles.details} id={`result-${encodeURIComponent(row.student_id)}`}><td colSpan={7}>
          <div className={styles.detailHeading}><strong>{row.name || s("nameUnavailable")} · {row.roll_no || row.student_id}</strong><span>{s("clearanceUnknown")}</span></div>
          {row.subjects.length ? row.subjects.map((subject, i) => <div className={styles.detailRow} key={i}><strong>{display(subject.subject)}</strong><span>{t("filters.semester")} {display(subject.semester)}</span><span>{s("originalGrade", { grade: subject.grade || rules.fail_grades.join("/") })} · {s("unverified")}</span></div>) : <p>{s("noStudentFailures")}</p>}
          {!!row.more_subjects && <p>{b("moreSubjects", { n: row.more_subjects })}</p>}<p className={styles.detailNote}>{s("clearanceNote")}</p>
        </td></tr>}</Fragment>) : <tr><td colSpan={7}><p className={styles.empty}>{summary.with_results ? s("noMatches") : b("noResults")}</p></td></tr>}</tbody>
      </table><div className={styles.pagination}><span role="status" aria-live="polite">{loading ? t("state.loading") : s("pagination", { from: nf.format(from), to: nf.format(Math.max(0, Math.min(from + students.items.length - 1, students.total))), total: nf.format(students.total) })}</span>
        <div><button type="button" className={styles.button} disabled={loading || page <= 1} onClick={() => { setPage(page - 1); setExpanded(null); }}>{s("previous")}</button><button type="button" className={styles.button} disabled={loading || page * PAGE_SIZE >= students.total} onClick={() => { setPage(page + 1); setExpanded(null); }}>{s("next")}</button></div></div>
    </section>
    <details className={styles.panel}><summary>{b("notClearedTitle")} ({nf.format(data.not_cleared.total)})</summary><p>{b("notClearedNote")}</p>
      {data.not_cleared.items.length ? <div className={styles.mandatory}><table><thead><tr>{[b("col.student"), b("col.id"), b("col.exam"), b("col.subject"), b("col.reason")].map(text => <th key={text}>{text}</th>)}</tr></thead><tbody>{data.not_cleared.items.map((row, i) => <tr key={i}><td>{display(row.name)}</td><td>{row.student_id}</td><td>{display(row.exam)}</td><td>{display(row.subject)}</td><td>{b(`reason.${row.reason}`)}</td></tr>)}</tbody></table>{data.not_cleared.truncated && <p>{t("dataCheck.truncated", { shown: data.not_cleared.items.length, total: nf.format(data.not_cleared.total) })}</p>}</div> : <p>{b("emptyNotCleared")}</p>}</details>
    <details className={styles.panel}><summary>{b("definitions.title")}</summary><p>{s("clearanceNote")}</p><p>{b("definitions.left")}</p><label className={styles.labelSetting}>{b("label.title")}<select value={data.labels.backlog} onChange={e => update({ backlogLabel: e.target.value })}>{LABELS.map(label => <option key={label}>{label}</option>)}</select></label></details>
    <p className={styles.confidential}><LockKeyhole size={13} aria-hidden="true" />{b("confidential")}</p>
  </>;
}
