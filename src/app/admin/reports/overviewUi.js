"use client";

import { useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { ArrowDown, ArrowRight, ArrowUp, ArrowUpRight, ChartNoAxesCombined, CheckCircle2, Minus } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, LabelList, Line, LineChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import styles from "./overview.module.css";

const REPORTS = [
  ["result-analysis", "resultAnalysisName", "result-analysis"],
  ["backlog-at-risk", "backlogName", "backlog-at-risk"],
  ["attainment", "attainmentName", "attainment"],
  ["course-outcome-register", "coRegisterName", "course-outcome-register"],
  ["programme-outcome-register", "poRegisterName", "programme-outcome-register"],
  ["course-po-matrix", "coursePoName", "course-po-matrix"],
  ["credit-distribution", "creditDistributionName", "credit-distribution"],
  ["curriculum-structure", "curriculumStructureName", "curriculum-structure"],
  ["consolidated-co", "consolidatedCoName", "consolidated-co"],
  ["direct-po", "directPoName", "direct-po"],
  ["pso-attainment", "psoAttainmentName", "pso-attainment"],
  ["indirect-po", "indirectPoName", "indirect-po"],
  ["final-po", "finalPoName", "final-po"],
  ["faculty-performance", "facultyPerformanceName", "faculty-performance"],
  ["faculty-teaching-load", "facultyLoadName", "faculty-teaching-load"],
  ["course-pass-percentage", "coursePassName", "course-pass-percentage"],
  ["data-check", "dataCheckName", "data-check"],
  ["board", "boardName", "evaluation-board"],
  ["scorecard", "scorecardName", "scorecard"],
  ["packs", "packsName", "evidence-packs"],
  ["digest", "digestName", "weekly-summary"],
  ["by-view", "byViewName", "by-view"],
];
const PATHS = Object.fromEntries(REPORTS.map(([key, , path]) => [key, `/admin/reports/${path}`]));
const EXTRA = { low_pass_programmes: "view=programmes", at_risk: "segment=at-risk" };
const MARK = "#456a94", FAIL = "#b96058", GRID = "#e7dfd6";
const TICK = { fontSize: 12, fill: "#627184" };
const TOOLTIP = { border: "1px solid #e7d7c7", borderRadius: 8, fontSize: 13 };
export const present = (value) => typeof value === "number" && Number.isFinite(value);

export function reportHref(key, query = "", extra = "") {
  return PATHS[key] ? `${PATHS[key]}${query}${extra ? `${query ? "&" : "?"}${extra}` : ""}` : null;
}

export function overviewSubjects(overview, analysis) {
  if (!analysis || ["programme", "batch", "semester"].some((key) =>
    (overview.scope?.[key] ?? null) !== (analysis.scope?.[key] ?? null))) return [];
  return (analysis.subjects || []).filter((subject) =>
    present(subject.pass_pct) && !subject.state?.startsWith("suppressed"))
    .slice().sort((a, b) => a.pass_pct - b.pass_pct || a.name.localeCompare(b.name)).slice(0, 6);
}

// How a figure moved since the previous semester. Nothing is said when the two are not comparable (no previous figure, a
// previous semester that mixes batches, or a group under 10 students, which never reaches this far). `higherIsBetter` decides
// whether a rise is green or red; a low-number group, or no change, stays grey so noise does not look like good or bad news.
export function deltaBadge(tile, { higherIsBetter = true } = {}) {
  if (!present(tile?.value) || !present(tile?.previous) || tile.previous_mixes_batches) return null;
  const diff = Math.round((tile.value - tile.previous) * 100) / 100;
  const direction = diff > 0 ? "up" : diff < 0 ? "down" : "same";
  const tone = direction === "same" || tile.state === "low_n" ? "flat" : (direction === "up") === higherIsBetter ? "good" : "bad";
  return { diff, direction, tone };
}

const DELTA_ICON = { up: ArrowUp, down: ArrowDown, same: Minus };

function Metric({ label, value, href, context, delta, note, progress, primary = false }) {
  return <Link href={href} className={`${styles.metric} ${primary ? styles.primaryMetric : ""}`}>
    <span className={styles.metricLabel}>{label}</span><span className={styles.metricValue}>{value ?? "—"}</span>
    {present(progress) && <span className={styles.progress} role="img" aria-label={`${label}: ${progress}%`}>
      <span style={{ width: `${Math.max(0, Math.min(100, progress))}%` }} /></span>}
    {delta && <span className={styles.comparison}>
      <span className={`${styles.delta} ${styles[`delta_${delta.tone}`]}`} aria-hidden="true">
        {(() => { const Icon = DELTA_ICON[delta.direction]; return <Icon size={12} strokeWidth={2.5} />; })()}{delta.text}</span>
      <span className="sr-only">{delta.aria}</span>
      <span className={styles.deltaWhere} aria-hidden="true">{delta.where}</span>
    </span>}
    {context && <span className={styles.metricContext}>{context}</span>}
    {note && <span className={styles.metricNote}>{note}</span>}
  </Link>;
}

export function OverviewChart({ title, subtitle, rows, columns, emptyText, children, tag, link, footer, id }) {
  const t = useTranslations("reports");
  const [open, setOpen] = useState(false);
  return <section className={styles.panel} aria-labelledby={`${id}-title`}>
    <div className={styles.panelHeading}><div><h2 id={`${id}-title`}>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>
      {tag && <span className={styles.tag}>{tag}</span>}</div>
    {rows.length ? <div className={styles.chart} role="img" aria-label={title}>{children}</div>
      : <p className={styles.chartEmpty}>{emptyText}</p>}
    <div className={styles.chartFooter}>
      {rows.length > 0 && <button type="button" onClick={() => setOpen((value) => !value)}
        aria-expanded={open} aria-controls={`${id}-table`}>{t(open ? "chart.hideData" : "chart.viewData")}</button>}
      {link && <Link href={link}>{t("attention.view")}<ArrowUpRight size={13} aria-hidden="true" /></Link>}
    </div>
    {footer && <p className={styles.chartNote}>{footer}</p>}
    {open && rows.length > 0 && <div className={styles.tableWrap} id={`${id}-table`}>
      <table><caption className="sr-only">{title}</caption><thead><tr>{columns.map((column) =>
        <th key={column} scope="col">{column}</th>)}</tr></thead>
        <tbody>{rows.map((row, index) => <tr key={index}>{row.map((value, cell) =>
          <td key={cell}>{value ?? "—"}</td>)}</tr>)}</tbody></table>
    </div>}
  </section>;
}

function OverviewFilters({ data, selection }) {
  const t = useTranslations("reports");
  const { filters, scope } = data;
  const { programme, batch, semester, update } = selection;
  const batches = filters.batches.filter((item) => !programme || item.programme_id === programme);
  return <section className={styles.filterBar} aria-label={t("executive.filters")}>
    <h2 className={styles.overviewTab}><ChartNoAxesCombined size={17} aria-hidden="true" />{t("executive.overviewTab")}</h2>
    <div className={styles.filterFields}>
      <label>{t("filters.programme")}<select aria-label={t("filters.programme")} value={programme} onChange={(event) => {
        const value = event.target.value;
        update({ programme: value, batch: filters.batches.some((item) => item.id === batch &&
          (!value || item.programme_id === value)) ? batch : "" });
      }}><option value="">{t("filters.all")}</option>{filters.programmes.map((item) =>
        <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <label>{t("filters.batch")}<select aria-label={t("filters.batch")} value={batch} onChange={(event) => update({ batch: event.target.value })}>
        <option value="">{t("filters.all")}</option>{batches.map((item) =>
          <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <label>{t("filters.semester")}<select aria-label={t("filters.semester")} value={semester} onChange={(event) => update({ semester: event.target.value })}>
        <option value="">{scope.semester ? `${t("filters.semester")} ${scope.semester} (${t("filters.latest")})` : t("filters.latest")}</option>
        {filters.semesters.map((number) => <option key={number} value={number}>{t("filters.semester")} {number}</option>)}
      </select></label>
    </div>
    {(programme || batch || semester) && <button type="button" onClick={() => update({ programme: "", batch: "", semester: "" })}
      className={styles.reset}>{t("filters.reset")}</button>}
  </section>;
}

export function OverviewSkeleton({ label }) {
  return <div className={styles.content} role="status" aria-live="polite"><span className="sr-only">{label}</span>
    <div className={`${styles.skeleton} ${styles.filterSkeleton}`} />
    <div className={styles.metrics}>{[0, 1, 2, 3].map((key) => <div key={key} className={`${styles.skeleton} ${styles.metricSkeleton}`} />)}</div>
    <div className={styles.chartRow}>{[0, 1].map((key) => <div key={key} className={`${styles.skeleton} ${styles.chartSkeleton}`} />)}</div>
  </div>;
}

export function ReportsDashboard({ data, analysis, requestedScope, analysisLoading, analysisFailed, onRetry }) {
  const t = useTranslations("reports");
  const bv = useTranslations("byView");
  const locale = useLocale();
  const nf = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  const num = (value) => present(value) ? nf.format(value) : "—";
  const pct = (value) => present(value) ? `${nf.format(value)}%` : null;
  const { tiles, rules, scope } = data;
  const query = requestedScope.query;
  const reason = (tile) => tile.reason ? t(`reason.${tile.reason}`) : null;
  const flag = (tile) => tile.state === "low_n" ? t("state.lowNumber") : null;
  const where = present(scope.semester) && scope.semester > 1 ? t("executive.vsSemester", { n: scope.semester - 1 }) : t("executive.vsPrevious");
  const delta = (tile, percent = false, higherIsBetter = true) => {
    const badge = deltaBadge(tile, { higherIsBetter });
    if (!badge) return null;
    const size = nf.format(Math.abs(badge.diff));
    const sign = badge.direction === "up" ? "+" : badge.direction === "down" ? "-" : "";
    const spoken = percent ? t("executive.ppWords", { value: size }) : size;
    return {
      ...badge, where,
      text: badge.direction === "same" ? `0${percent ? " pp" : ""}` : `${sign}${size}${percent ? " pp" : ""}`,
      aria: badge.direction === "same" ? t("executive.deltaSame", { where })
        : t(badge.direction === "up" ? "executive.deltaUp" : "executive.deltaDown", { value: spoken, where }),
    };
  };
  const evaluation = tiles.evaluation;
  const completion = present(evaluation.value) && present(evaluation.of) && evaluation.of > 0
    ? Math.round(evaluation.value / evaluation.of * 1000) / 10 : null;
  const subjects = overviewSubjects(data, analysis);
  const points = (data.pass_trend?.points || []).map((point) => ({ ...point,
    pass_pct: present(point.pass_pct) ? point.pass_pct : null }));
  const hiddenSemesters = data.pass_trend?.hidden_semesters || [];
  // Keep missing semesters as gaps, rather than implying a known trajectory.
  const trend = [...points, ...hiddenSemesters.filter((number) => !points.some((point) => point.semester === number))
    .map((number) => ({ semester: number, pass_pct: null, appeared: null }))].sort((a, b) => a.semester - b.semester);
  const grades = (data.grade_distribution?.items || []).filter((grade) => present(grade.count));
  const attention = data.attention?.items || [];
  const dateValue = data.stamp?.data_as_of || data.as_of;
  const date = dateValue && !Number.isNaN(Date.parse(dateValue))
    ? new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(dateValue)) : null;
  const target = present(rules.pass_target_percent) ? rules.pass_target_percent : null;
  const unavailable = analysisLoading ? t("executive.loadingSubjects") : analysisFailed ? t("executive.subjectsError") : t("chart.empty");
  return <div className={styles.content}>
    <OverviewFilters data={data} selection={requestedScope} />
    <div className={styles.metadata}><span>{t("coverage", { withResults: num(data.coverage.with_results), students: num(data.coverage.students) })}
      {scope.semester ? ` · ${t("filters.semester")} ${scope.semester}` : ""}</span>{date && <span>{t("asOf", { date })}</span>}</div>
    <section className={styles.metrics} aria-label={t("overview")}>
      <Metric primary label={t("tile.passPercent")} value={pct(tiles.pass_percent.value)} href={reportHref("result-analysis", query)}
        delta={delta(tiles.pass_percent, true)} context={present(tiles.pass_percent.value) ? t("sub.pass", { n: num(tiles.pass_percent.of) }) : reason(tiles.pass_percent)} note={flag(tiles.pass_percent)} />
      <Metric label={t("tile.averageCgpa")} value={present(tiles.average_cgpa.value) ? num(tiles.average_cgpa.value) : null}
        href={reportHref("result-analysis", query)} delta={delta(tiles.average_cgpa)}
        context={present(tiles.average_cgpa.value) ? t("executive.publishedResults") : reason(tiles.average_cgpa)} note={flag(tiles.average_cgpa)} />
      <Metric label={data.labels?.backlog || t("tile.backlogs")} value={present(tiles.backlogs.value) ? num(tiles.backlogs.value) : null}
        href={reportHref("backlog-at-risk", query, "segment=backlog")}
        delta={delta(tiles.backlogs, false, false)}
        context={present(tiles.backlogs.value) ? t("sub.backlogs", { papers: num(tiles.backlogs.papers) }) : reason(tiles.backlogs)} note={flag(tiles.backlogs)} />
      <Metric label={t("executive.evaluationComplete")} value={pct(completion)} href={reportHref("board", query)} progress={completion}
        context={present(completion) ? t("sub.evaluation", { done: num(evaluation.value), total: num(evaluation.of) }) : reason(evaluation)} />
    </section>
    <div className={styles.chartRow}>
      <OverviewChart id="semester-trend" title={t("executive.semesterPerformance")}
        subtitle={data.pass_trend?.batch ? t("chart.passTrendBatch", { batch: data.pass_trend.batch }) : t("chart.passTrendNote")}
        rows={trend.filter((point) => present(point.pass_pct)).map((point) => [point.semester, pct(point.pass_pct), num(point.n)])}
        columns={[t("chart.semester"), t("chart.passPercent"), t("chart.appeared")]} emptyText={t("chart.empty")}
        tag={t("executive.trend")} link={reportHref("result-analysis", query)}
        footer={hiddenSemesters.length ? t("chart.hiddenSemesters", { list: hiddenSemesters.join(", ") }) : undefined}>
        <ResponsiveContainer width="100%" height="100%"><LineChart data={trend} margin={{ top: 16, right: 24, bottom: 4, left: -17 }}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="semester" type="number" domain={["dataMin", "dataMax"]} ticks={trend.map((point) => point.semester)}
            tick={TICK} tickLine={false} axisLine={false} tickFormatter={(value) => `${t("filters.semester")} ${value}`} />
          <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tick={TICK} tickLine={false} axisLine={false} tickFormatter={(value) => `${value}%`} />
          <Tooltip contentStyle={TOOLTIP} labelFormatter={(value) => `${t("filters.semester")} ${value}`}
            formatter={(value) => [pct(value), t("chart.passPercent")]} />
          <Line dataKey="pass_pct" name={t("chart.passPercent")} stroke="var(--reports-accent)" strokeWidth={3}
            dot={{ r: 4, fill: "#fff", strokeWidth: 2 }} activeDot={{ r: 6 }} connectNulls={false} isAnimationActive={false} />
        </LineChart></ResponsiveContainer>
      </OverviewChart>
      <section className={`${styles.panel} ${styles.attentionPanel}`} aria-labelledby="reports-attention">
        <div className={styles.panelHeading}><div><h2 id="reports-attention">{t("attention.title")}</h2>
          <p>{t("executive.attentionNote")}</p></div><span className={styles.tag}>{num(attention.length)}</span></div>
        <ul className={styles.tasks}>{attention.map((item) => <li key={item.key}>
          <span className={styles.taskCount}>{num(item.count)}</span>
          <p>{t(`attention.${item.key}`, { count: num(item.count), of: num(item.of), target: num(rules.pass_target_percent), names: (item.names || []).join(", ") })}</p>
          {reportHref(item.report) && <Link href={reportHref(item.report, query, EXTRA[item.key])}>
            {t("attention.view")}<ArrowRight size={14} aria-hidden="true" /></Link>}
        </li>)}</ul>
        {!attention.length && <p className={styles.allClear}>{data.attention?.all_clear && <CheckCircle2 size={18} aria-hidden="true" />}
          {data.attention?.all_clear ? t("attention.allClear") : t("executive.noActions")}</p>}
      </section>
    </div>
    {analysisFailed && <div className={styles.inlineError} role="alert">{t("executive.subjectsError")}
      <button type="button" onClick={onRetry}>{t("state.retry")}</button></div>}
    <div className={`${styles.chartRow} ${styles.lowerRow}`}>
      <OverviewChart id="grade-distribution" title={t("chart.grades")} subtitle={t("executive.gradeShare")}
        tag={data.grade_distribution?.semester ? t("chart.gradesSemester", { n: data.grade_distribution.semester }) : undefined}
        rows={grades.map((grade) => [grade.grade, num(grade.count), pct(grade.percent)])}
        columns={[t("chart.grade"), t("chart.students"), t("chart.share")]}
        emptyText={t("chart.empty")} link={reportHref("result-analysis", query, "view=grades")}>
        <ResponsiveContainer width="100%" height="100%"><BarChart data={grades} margin={{ top: 24, right: 12, bottom: 4, left: -17 }}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="grade" tick={TICK} tickLine={false} axisLine={false} />
          <YAxis tick={TICK} tickLine={false} axisLine={false} tickFormatter={(value) => `${value}%`} />
          <Tooltip contentStyle={TOOLTIP} formatter={(value) => [pct(value), t("chart.share")]} />
          <Bar dataKey="percent" maxBarSize={34} radius={[3, 3, 0, 0]} isAnimationActive={false}>
            {grades.map((grade) => <Cell key={grade.grade} fill={rules.fail_grades.includes(grade.grade) ? FAIL : MARK} />)}
            <LabelList dataKey="percent" position="top" fontSize={11} formatter={pct} />
          </Bar>
        </BarChart></ResponsiveContainer>
      </OverviewChart>
      <section className={styles.panel} aria-labelledby="subject-performance-title">
        <div className={styles.panelHeading}><div><h2 id="subject-performance-title">{t("executive.subjectPerformance")}</h2>
          <p>{t("executive.lowestFirst")}</p></div>
          {scope.semester && <span className={styles.tag}>{t("chart.gradesSemester", { n: scope.semester })}</span>}</div>
        {subjects.length ? <div className={styles.subjectTableWrap}><table className={styles.subjectTable}>
          <caption className="sr-only">{t("executive.subjectPerformance")}</caption>
          <thead><tr><th scope="col">{t("resultAnalysis.col.subject")}</th>
            <th scope="col">{t("chart.passPercent")}</th><th scope="col">{t("chart.appeared")}</th></tr></thead>
          <tbody>{subjects.map((subject) => <tr key={subject.name}>
            <th scope="row">{subject.name}</th>
            <td><span className={styles.subjectRate}>
              <span className={styles.subjectTrack} aria-hidden="true"><span
                className={present(target) && subject.pass_pct < target ? styles.belowTarget : undefined}
                style={{ width: `${Math.max(0, Math.min(100, subject.pass_pct))}%` }} /></span>
              <strong>{pct(subject.pass_pct)}</strong></span></td>
            <td>{num(subject.appeared)}</td></tr>)}</tbody>
        </table></div> : <p className={styles.chartEmpty}>{unavailable}</p>}
        <div className={styles.chartFooter}><Link href={reportHref("result-analysis", query, "view=subjects")}
          aria-label={`${t("attention.view")} ${t("executive.subjectPerformance")}`}>
          {t("attention.view")}<ArrowUpRight size={13} aria-hidden="true" /></Link></div>
        {present(target) && subjects.length > 0 && <p className={styles.chartNote}>{t("executive.subjectTarget", { value: num(target) })}</p>}
      </section>
    </div>
    <nav className={styles.library} aria-label={t("catalogue.title")}><h2>{t("executive.explore")}</h2>
      {REPORTS.map(([key, label]) => <Link href={reportHref(key, query)} key={key}>
        <span className={styles.reportName}>
          {key === "backlog-at-risk"
            ? t("backlog.title", { label: data.labels?.backlog || t("tile.backlogs") })
            : key === "by-view"
              ? bv("title")
              : t(`catalogue.${label}`)}
          <ArrowUpRight size={14} aria-hidden="true" /></span>
        <span className={styles.reportDescription}>
          {key === "by-view" ? bv("intro") : t(`catalogue.${label.replace(/Name$/, "Question")}`)}
        </span></Link>)}
    </nav>
    <details className={styles.definitions}><summary>{t("definitions.title")}</summary><ul>
      <li>{t("definitions.pass")}</li><li>{t("definitions.cgpa")}</li>
      <li>{t("definitions.backlogs", { grades: rules.fail_grades.join("/") })}</li>
      <li>{t("definitions.atRisk", { papers: rules.at_risk_failed_papers, cgpa: num(rules.at_risk_min_cgpa) })}</li>
      <li>{t("definitions.stale")}</li>
    </ul></details>
  </div>;
}
