"use client";
import { Fragment, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { CheckCheck, Download, FileText, Info, Search, Target, TriangleAlert, BookOpen } from "lucide-react";
import styles from "./attainment.module.css";

export const needsAttention = (course, target) => course.status !== "ok" || course.co.some(co => !co.attained) || (target !== null && target !== undefined && Object.values(course.po).some(po => po.percent < target));
export function courseMatches(course, { search = "", status = "all", programme = "", po = "", course: selectedCourse = "" }, target) {
  return (!selectedCourse || course.id === selectedCourse) && (!search || `${course.name || ""} ${course.code || ""} ${course.batch || ""}`.toLowerCase().includes(search.toLowerCase()))
    && (status === "all" || (status === "attention" ? needsAttention(course, target) : status === "co_below" ? course.co.some(co => !co.attained) : course.status === status))
    && (!programme || course.programme_id === programme) && (!po || course.po[po] !== undefined);
}
const display = value => value === null || value === undefined || value === "" ? "—" : value;

export function AttainmentDashboard({ data, download, busy, expired, refresh, initialCourse = "" }) {
  const a = useTranslations("reports.attainmentDashboard"), old = useTranslations("reports.attainment"), t = useTranslations("reports");
  const locale = useLocale(), nf = useMemo(() => new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }), [locale]);
  const [search, setSearch] = useState(""), [status, setStatus] = useState("all"), [listProgramme, setListProgramme] = useState(""), [po, setPo] = useState(""), [page, setPage] = useState(1), [expanded, setExpanded] = useState(null);
  const [selectedCourse,setSelectedCourse] = useState(initialCourse);
  const [poProgramme, setPoProgramme] = useState(data.programmes.find(g => Object.keys(g.po).length)?.id || "");
  const selected = data.programmes.find(g => g.id === poProgramme), counts = data.counts, overall = data.overall;
  const pct = (n, d) => d ? nf.format(n / d * 100) + "%" : "—";
  const rows = data.subjects.filter(course => courseMatches(course, { search, status, programme: listProgramme, po, course:selectedCourse }, data.po_target));
  const pages = Math.max(1, Math.ceil(rows.length / 8)), currentPage = Math.min(page, pages), offset = (currentPage - 1) * 8;
  const filterStatus = value => { setStatus(value); setPage(1); setExpanded(null); };
  const setProgramme = id => { setListProgramme(id === listProgramme ? "" : id); setPo(""); setPage(1); };
  const band = value => value === null || value === undefined ? a("targetNotSet") : old("chart.target", { value: nf.format(value) });
  const missing = counts.in_scope - counts.computed;
  const outcomeMet = !counts.po_total || counts.po_met === null || counts.po_met === undefined ? "—" : `${nf.format(counts.po_met)} / ${nf.format(counts.po_total)}`;
  const statusText = value => ["no_co_data", "no_po_weights", "calculation_error"].includes(value) ? a(value) : old(`status.${value}`);
  const listRef = useRef(null);
  const showIssue = value => {
    setSelectedCourse(""); setSearch(""); setListProgramme(""); setPo(""); filterStatus(value);
    listRef.current?.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    listRef.current?.querySelector('input')?.focus({ preventScroll: true });
  };
  const issueKeys = ["no_data", "pending_review", "no_targets", "no_matrix", "no_co_data", "no_po_weights", "calculation_error"];
  const openIssues = issueKeys.filter(key => counts[key] > 0), clearIssues = issueKeys.filter(key => !counts[key]);
  const poProgrammes = data.programmes.filter(group => Object.keys(group.po).length);
  const poItems = selected ? Object.entries(selected.po) : [];
  const missingTarget = data.po_target === null || data.po_target === undefined;
  return <>
    <section className={styles.metrics} aria-label={a("summary")}>
      <div className={styles.metric}><BookOpen size={18} aria-hidden="true" /><h2>{a("assessedCourses")}</h2><strong>{nf.format(counts.computed)} <small>/ {nf.format(counts.in_scope)}</small></strong><p>{a("coverageOf", { n: nf.format(counts.with_po) })}</p></div>
      <div className={`${styles.metric} ${styles.primary}`}><CheckCheck size={18} aria-hidden="true" /><h2>{a("coMet")}</h2><strong>{pct(overall.co_attained, overall.co_total)}</strong><p>{a("coCount", { met: nf.format(overall.co_attained), total: nf.format(overall.co_total) })}</p></div>
      <div className={styles.metric}><Target size={18} aria-hidden="true" /><h2>{a("poMet")}</h2><strong>{outcomeMet}</strong><p>{data.po_target === null ? a("targetNotSet") : a("poCountNote", { target: nf.format(data.po_target) })}</p></div>
      <button type="button" className={`${styles.metric} ${styles.attentionMetric}`} onClick={() => showIssue("attention")}><TriangleAlert size={18} aria-hidden="true" /><h2>{a("attention")}</h2><strong>{nf.format(counts.attention)}</strong><p>{a("reviewCourses")}</p></button>
    </section>
    {counts.in_scope > 0 && <div className={styles.coverage}><Info size={16} aria-hidden="true" /><p>{missing || counts.with_po < counts.in_scope ? a("partialCoverage", { co: counts.computed, po: counts.with_po, total: counts.in_scope }) : a("completeCoverage")}{" "}{a("missingNotZero")}</p></div>}
    {data.subjects.length === 0 && <section className={styles.panel}><h2>{a("emptyTitle")}</h2><p>{a("emptyNote")}</p></section>}
    {(counts.no_data > 0 || missingTarget) && counts.in_scope > 0 && <section className={styles.priorities} aria-label={a("nextActions")}>
      {counts.no_data > 0 && <div className={`${styles.priority} ${styles.priorityWarning}`}><TriangleAlert size={19} aria-hidden="true" /><div><h2>{a("missingMarksTitle", { count: nf.format(counts.no_data) })}</h2><p>{a("missingMarksNote")}</p></div><button type="button" onClick={() => showIssue("no_data")}>{a("reviewMissing")} →</button></div>}
      {missingTarget && <div className={styles.priority}><Target size={19} aria-hidden="true" /><div><h2>{a("poTargetMissing")}</h2><p>{a("targetMissingNote")}</p></div><Link href="/admin/reports/scorecard#targets-title">{a("setPoTarget")} →</Link></div>}
    </section>}
    <div className={styles.sectionHeading}><div><h2>{a("outcomesTitle")}</h2><p>{a("chartHint")}</p></div><span className={styles.badge}>{a("completed")}</span></div>
    <section className={styles.charts} aria-label={a("outcomesTitle")}>
      <div className={styles.chartColumn}>
      <div className={styles.panel}><h2>{a("coChart")}</h2><p>{a("coChartNote")}</p><div className={styles.legend}><span />{a("coMet")}{data.co_percent_target != null && <i />}<small>{band(data.co_percent_target)}</small></div><div className={styles.ranking}>
        {data.programmes.length ? data.programmes.map(g => <button key={g.id} type="button" className={styles.rank} aria-pressed={listProgramme === g.id} onClick={() => setProgramme(g.id)}><span className={styles.rankHeading}><strong>{display(g.name)}</strong><b>{pct(g.co_attained, g.co_total)}</b></span><span className={styles.track}><span style={{ width: `${g.co_total ? g.co_attained / g.co_total * 100 : 0}%` }} />{data.co_percent_target !== null && <i style={{ left: `${data.co_percent_target}%` }} />}</span><small>{a("programmeCoverage", { met: g.co_attained, total: g.co_total, courses: g.subjects })}</small></button>) : <p className={styles.empty}>{a("noCo")}</p>}
      </div><div className={styles.axis}><span>0%</span><span>50%</span><span>100%</span></div>
        {overall.co_total > 0 && <div className={styles.outcomeSplit}><p>{a("assessedOutcomes")}</p><div className={styles.splitTrack} role="img" aria-label={a("coSplitLabel", { met: nf.format(overall.co_attained), unmet: nf.format(overall.co_total - overall.co_attained) })}><span style={{ width: `${overall.co_attained / overall.co_total * 100}%` }} /></div><div><span><i />{a("outcomesMet", { count: nf.format(overall.co_attained) })}</span><span><i />{a("outcomesUnmet", { count: nf.format(overall.co_total - overall.co_attained) })}</span></div><button className={styles.view} type="button" onClick={() => showIssue("co_below")}>{a("reviewUnmet")} →</button></div>}
      </div>
      <section className={`${styles.panel} ${styles.readinessPanel}`}><div className={styles.sectionHeading}><div><h2>{a("readiness")}</h2><p>{a("readinessCompact")}</p></div></div><div className={styles.readiness}>
        {openIssues.map(key => <button type="button" key={key} aria-pressed={status === key} onClick={() => showIssue(status === key ? "all" : key)}><span>{statusText(key)}</span><strong>{nf.format(counts[key])} <span aria-hidden="true">→</span></strong></button>)}
        {!openIssues.length && <p className={styles.allClear}>{a("allChecksClear")}</p>}
      </div>{clearIssues.length > 0 && <details className={styles.clearChecks}><summary>{a("checksClear", { count: clearIssues.length })}</summary>{clearIssues.map(key => <p key={key}>{statusText(key)}<span>0</span></p>)}</details>}</section>
      </div>
      <div className={`${styles.panel} ${styles.poPanel}`}><div className={styles.panelHeading}><div><h2>{missingTarget ? a("poChartWithoutTarget") : a("poChart")}</h2><p>{a("poChartNote")}</p></div></div>
        {poProgrammes.length > 1 ? <label className={styles.chartPicker}>{t("filters.programme")}<select value={poProgramme} onChange={e => setPoProgramme(e.target.value)}>{poProgrammes.map(g => <option key={g.id} value={g.id}>{display(g.name)}</option>)}</select></label> : selected && <p className={styles.programmeLabel}>{display(selected.name)}</p>}
        <div className={styles.legend}><span />{old("chart.percent")}{!missingTarget && <i />}<small>{band(data.po_target)}</small></div><div className={`${styles.ranking} ${poItems.length > 6 ? styles.poGrid : ""}`}>
          {poItems.length ? poItems.map(([code, value]) => <button key={code} type="button" className={`${styles.rank} ${!missingTarget && value.percent < data.po_target ? styles.below : ""}`} aria-pressed={po === code && listProgramme === selected.id} onClick={() => { setListProgramme(selected.id); setPo(po === code && listProgramme === selected.id ? "" : code); setPage(1); }}><span className={styles.rankHeading}><strong>{code}</strong><b>{nf.format(value.percent)}%</b></span><span className={styles.track}><span style={{ width: `${value.percent}%` }} />{!missingTarget && <i style={{ left: `${data.po_target}%` }} />}</span><small>{a("poBarCompact", { courses: value.subjects, level: nf.format(value.level) })}{!missingTarget && value.percent < data.po_target ? ` · ${old("chart.belowTarget")}` : ""}</small></button>) : <p className={styles.empty}>{a("noPo")}</p>}
        </div>{poItems.length > 6 ? <p className={styles.poScale}>{a("poScale")}</p> : <div className={styles.axis}><span>0%</span><span>50%</span><span>100%</span></div>}
      </div>
    </section>
    <section ref={listRef} className={styles.list} aria-label={a("courseList")}><div className={styles.listHeading}><div><h2>{a("courseList")}</h2><p>{a("offeringNote")}</p></div><div className={styles.exports}><button type="button" className={styles.button} disabled={!!busy || expired || !data.report_id} onClick={() => download("excel")}><Download size={14} aria-hidden="true" />{busy === "excel" ? old("export.busy") : old("export.button")}</button><button type="button" className={styles.button} disabled={!!busy || expired || !data.report_id} onClick={() => download("pdf")}><FileText size={14} aria-hidden="true" />{busy === "pdf" ? t("pdf.busy") : t("pdf.button")}</button></div></div>
      {selectedCourse && <p><button onClick={()=>{setSelectedCourse("");setPage(1);}}>{data.subjects.find(c=>c.id===selectedCourse)?.name || selectedCourse} ? {a("allCourses")} ?</button></p>}
      <div className={styles.toolbar}><label className={styles.search}><Search size={15} aria-hidden="true" /><input type="search" aria-label={a("search")} placeholder={a("search")} value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} /></label><label className={styles.statusPicker}>{old("col.status")}<select value={status} onChange={e => filterStatus(e.target.value)}><option value="all">{a("allCourses")}</option><option value="attention">{a("attention")}</option><option value="co_below">{a("coursesBelow")}</option>{["ok", "no_matrix", "no_data", "pending_review", "no_targets", "no_co_data", "no_po_weights", "calculation_error"].map(key => <option key={key} value={key}>{statusText(key)}</option>)}</select></label></div>
      {(listProgramme || po) && <div className={styles.filterNote}><span>{a("chartSelection")}: {display(data.programmes.find(g => g.id === listProgramme)?.name)} {po && `· ${po}`}</span><button type="button" onClick={() => { setListProgramme(""); setPo(""); setPage(1); }}>{a("clear")} ×</button></div>}
      <table className={styles.table}><thead><tr>{[old("col.course"), a("offering"), a("coMet"), a("poCoverage"), old("col.status"), a("details")].map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead><tbody>
        {rows.slice(offset, offset + 8).map(c => <Fragment key={c.id}><tr><td><strong>{display(c.name)}</strong><small className={styles.courseCode}>{display(c.code)}</small></td><td data-label={a("offering")}><span className={styles.offeringProgramme}>{display(c.programme)}</span><div className={styles.offeringTags}><span>{display(c.batch)}</span><span>{t("filters.semester")} {display(c.semester)}</span></div></td><td data-label={a("coMet")}><strong>{c.co.length ? `${c.co.filter(co => co.attained).length} / ${c.co.length}` : "—"}</strong></td><td data-label={a("poCoverage")}>{Object.keys(c.po).length || "—"}</td><td data-label={old("col.status")}><span className={`${styles.status} ${c.status === "ok" ? styles.ok : ""}`}>{statusText(c.status)}</span>{c.status === "ok" && c.co.some(co => !co.attained) && <small>{a("coBelow")}</small>}</td><td><button type="button" className={styles.view} aria-expanded={expanded === c.id} aria-controls={`course-${c.id}`} onClick={() => setExpanded(expanded === c.id ? null : c.id)}>{expanded === c.id ? a("hide") : a("view")} {expanded === c.id ? "↑" : "→"}</button></td></tr>
          {expanded === c.id && <tr className={styles.detail} id={`course-${c.id}`}><td colSpan={6}><div className={styles.detailHeading}><strong>{display(c.name)}</strong><span>{a("courseSpecificTarget")}</span></div>{c.status !== "ok" && <p>{["calculation_error", "no_co_data", "no_po_weights"].includes(c.status) ? a(`${c.status}Note`) : old(`fix.${c.status}`)}</p>}
            {c.co.length > 0 && <div className={styles.coDetails}>{c.co.map(co => <div key={co.code}><strong>{co.code}</strong><span>{nf.format(co.score)} / {nf.format(co.target)}</span><b className={co.attained ? styles.met : styles.notMet}>{co.attained ? old("co.attained") : old("co.notAttained")}</b></div>)}</div>}
            {Object.keys(c.po).length > 0 && <div className={styles.coDetails}>{Object.entries(c.po).map(([code, value]) => <div key={code}><strong>{code}</strong><span>{nf.format(value.percent)}%</span><span>{a("mappingWeight", { attained: nf.format(value.attained_weight), total: nf.format(value.total_weight) })}</span></div>)}</div>}
          </td></tr>}</Fragment>)}
        {!rows.length && <tr><td colSpan={6}><p className={styles.empty}>{a("noMatches")}</p></td></tr>}
      </tbody></table><div className={styles.pagination}><span role="status" aria-live="polite">{a("pagination", { from: rows.length ? offset + 1 : 0, to: Math.min(offset + 8, rows.length), total: rows.length })}</span><div><button className={styles.button} type="button" disabled={currentPage <= 1} onClick={() => { setPage(currentPage - 1); setExpanded(null); }}>{a("previous")}</button><button className={styles.button} type="button" disabled={currentPage >= pages} onClick={() => { setPage(currentPage + 1); setExpanded(null); }}>{a("next")}</button></div></div>
      <p className={styles.exportNote}>{a("exportNote")}</p>
    </section>
    {expired && <p className={styles.coverage} role="status">{a("expired")} <button type="button" className={styles.view} onClick={refresh}>{t("executive.refresh")}</button></p>}
    <details className={styles.panel}><summary>{old("definitions.title")}</summary><div className={styles.definitions}><p>{old("definitions.co")}</p><p>{old("definitions.po")}</p><p>{a("rollup")}</p><p>{old("definitions.left")}</p><p>{a("snapshotNote")}</p></div></details>
    <footer className={styles.footer}><span>{a("generated", { date: new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(data.generated_at)) })}{data.cached ? ` · ${a("cached")}` : ""}</span><span>{a("reference", { ref: data.stamp.run_ref })}</span></footer>
  </>;
}
