"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import styles from "./register.module.css";
import compact from "./compact.module.css";

export function ActiveFilters({ items, onRemove }) {
  const t = useTranslations("reports.coRegister");
  if (!items.length) return null;
  return <div className={compact.activeFilters} role="group" aria-label={t("activeFilters")}>
    {items.map(item => <button key={item.key} onClick={() => onRemove(item.clear)}
      aria-label={t("removeFilter", { name: item.label, value: item.value })}>
      <span>{item.label}: <b>{item.value}</b></span><span aria-hidden="true">×</span>
    </button>)}
  </div>;
}

export function Coverage({ groups }) {
  const t = useTranslations("reports.coRegister");
  const maximum = Math.max(1, ...groups.map(g => g.documented + g.incomplete + g.missing));
  return <section className={styles.panel} aria-labelledby="coverage-title">
    <h2 id="coverage-title">{t("coverageTitle")}</h2><p className={styles.muted}>{t("coverageHint")}</p>
    <div className={styles.legend}>{["documented", "incomplete", "missing"].map(key =>
      <span key={key}><i className={styles[key]} aria-hidden="true" />{t(key)}</span>)}</div>
    {groups.length ? <div className={styles.chart}>{groups.map(group => {
      const total = group.documented + group.incomplete + group.missing;
      return <div className={styles.chartRow} key={group.id}>
        <strong>{group.name || t("unassigned")}</strong>
        <div className={styles.track} aria-hidden="true">{["documented", "incomplete", "missing"].map(key =>
          <span key={key} className={styles[key]} style={{ width: `${group[key] / maximum * 100}%` }} />)}</div>
        <span>{t("coverageCounts", { documented: group.documented, incomplete: group.incomplete, missing: group.missing, total })}</span>
      </div>;
    })}</div> : <p className={styles.muted}>{t("emptyScope")}</p>}
  </section>;
}

export function CourseDetails({ course }) {
  const t = useTranslations("reports.coRegister");
  return <div className={compact.detailsContent}>
    <h3>{course.name || "—"}</h3><p>{course.code || "—"}</p>
    <dl className={compact.context}>{["programme", "department", "batch", "semester"].map(k => <div key={k}><dt>{t(k)}</dt><dd>{course[k] || t("unassigned")}</dd></div>)}</dl>
    <span className={`${styles.badge} ${styles[`${course.status}Badge`]}`}>{t(course.status)}</span>
    <h4>{t("viewStatements", { count: course.co_count })}</h4>
    {course.outcomes.length ? <dl className={styles.outcomes}>{course.outcomes.map((co, i) => <div key={i}>
      <dt>{co.code || t("missingCode")}</dt><dd>{co.statement || t("missingStatement")}</dd>
      {co.issues.length > 0 && <dd className={styles.issue}>{co.issues.map(issue => t(`issues.${issue}`)).join(" · ")}</dd>}
    </div>)}</dl> : <p className={styles.notice}>{t("noOutcomes")}</p>}
  </div>;
}

export function CoverageOverview({ summary, onStatus, status }) {
  const t = useTranslations("reports.coRegister"), locale = useLocale();
  const total = summary.total, percent = total ? summary.documented / total * 100 : null;
  const number = value => new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(value);
  return <section className={`${styles.panel} ${compact.graphPanel}`} aria-labelledby="coverage-overview">
    <div className={compact.graphHeading}><div><h2 id="coverage-overview">{t("graphTitle")}</h2><p>{t("scopeOfferings", { count: total })}</p></div>
      <div className={compact.bigPercent}><strong>{percent === null ? "—" : `${number(percent)}%`}</strong><span>{t("documented")}</span></div></div>
    <div className={compact.coverageBar} role="img" aria-label={t("graphLabel", { total, documented: summary.documented, incomplete: summary.incomplete, missing: summary.missing })}>
      {["documented", "incomplete", "missing"].map(k => <span key={k} className={compact[`segment_${k}`]} style={{width: `${total ? summary[k] / total * 100 : 0}%`}} />)}
    </div><div className={compact.axisLabels} aria-hidden="true"><span>0%</span><span>50%</span><span>100%</span></div>
    <div className={compact.graphLegend}>{["documented", "incomplete", "missing"].map(k => <button key={k} aria-pressed={status === k} onClick={() => onStatus(k)}>
      <i className={compact[`segment_${k}`]} aria-hidden="true"/><span>{t(k === "incomplete" ? "needsReview" : k === "missing" ? "missingCos" : k)}</span><b>{number(summary[k])}</b>
    </button>)}</div><p className={compact.graphNote}>{t("completenessHint")}</p>
  </section>;
}

export function groupCourses(courses) {
  const groups = new Map();
  for (const course of courses) {
    const key = JSON.stringify([course.programme_id || course.programme || "", course.name ? course.name.trim().toLowerCase() : course.id]);
    if (!groups.has(key)) groups.set(key, {id: course.id, name: course.name, programme: course.programme, offerings: []});
    groups.get(key).offerings.push(course);
  }
  return [...groups.values()];
}

export function CourseGroups({ groups, onSelect }) {
  const t = useTranslations("reports.coRegister");
  if (!groups.length) return <p className={styles.empty}>{t("noMatches")}</p>;
  return <div className={compact.courseGroups}>{groups.map(group => <details className={compact.courseGroup} key={group.id}>
    <summary><span className={compact.groupIdentity}><strong>{group.name || t("unnamedCourse")}</strong><small>{group.programme || t("unassigned")}</small></span>
      <span className={compact.groupMeta}><b>{t("offeringCount", {count:group.offerings.length})}</b><small>{t("expandBatches")} <span aria-hidden="true">⌄</span></small></span></summary>
    <div className={compact.batchOfferings}>{group.offerings.map(course => <button className={compact.offeringButton} key={course.id} aria-haspopup="dialog" onClick={() => onSelect(course.id)}>
      <span><strong>{course.department || t("unassigned")} · {course.batch || t("unassigned")}</strong><small>{course.code || "—"} · {t("semester")} {course.semester ?? "—"}</small></span>
      <span className={compact.offeringAction}><span className={`${styles.badge} ${styles[`${course.status}Badge`]}`}>{t(course.status)}</span><small>{t("viewStatements", {count:course.co_count})} →</small></span>
    </button>)}</div>
  </details>)}</div>;
}

export function RegisterTable({ courses, groups, attention, overview, pager, onShowAttention, resetFilters, renderDetails, onRefresh }) {
  const t = useTranslations("reports.coRegister");
  const [selectedId, setSelectedId] = useState(null), dialog = useRef(null), changed = useRef(false);
  const displayed = groups || groupCourses(courses);
  const offeringLookup = new Map([...displayed.flatMap(g => g.offerings), ...(attention?.items || [])].map(c => [c.id,c]));
  const selected = offeringLookup.get(selectedId);
  useEffect(() => {
    if (selected && !dialog.current?.open) dialog.current?.showModal();
    else if (!selected && dialog.current?.open) dialog.current.close();
  }, [selected]);
  return <>
    {overview && <div className={compact.overviewGrid}>{overview}<section className={`${styles.panel} ${compact.attentionPanel}`} aria-labelledby="co-attention-title">
      <div className={compact.attentionTitle}><h2 id="co-attention-title">{t("attentionTitle")}</h2><b>{attention?.total || 0}</b></div>
      {!attention?.total ? <p className={compact.allComplete}>{t("nothingNeedsAttention")}</p> : <>
        <p className={compact.tableHint}>{t("attentionScope")}</p>
        <div className={compact.attentionList}>{attention.items.map(course => <button key={course.id} onClick={() => setSelectedId(course.id)} aria-haspopup="dialog">
          <span><strong>{course.name || t("unnamedCourse")}</strong><small>{course.department || t("unassigned")} · {course.batch || t("unassigned")}</small></span>
          <span className={`${styles.badge} ${styles[`${course.status}Badge`]}`}>{t(course.status)}</span>
        </button>)}</div>
        {attention.total > attention.items.length && <p className={compact.tableHint}>{t("attentionShown", {shown:attention.items.length,total:attention.total})}</p>}
        <button className={compact.attentionLink} onClick={onShowAttention}>{t("showAttention")} →</button>
      </>}
    </section></div>}
    <section className={`${styles.panel} ${compact.explorerPanel}`} aria-labelledby="register-table">
      <div className={compact.explorerHeading}><div><h2 id="register-table">{t("explorerTitle")}</h2><p className={compact.tableHint}>{t("explorerHint")}</p></div>
        {resetFilters && <button className={compact.allButton} onClick={resetFilters}>{t("clearFilters")}</button>}</div>
      {pager}<CourseGroups groups={displayed} onSelect={setSelectedId}/>{pager}
    </section>
    <dialog ref={dialog} className={compact.drawer} aria-labelledby="co-details-heading" onCancel={() => setSelectedId(null)} onClose={() => { setSelectedId(null); if(changed.current){changed.current=false;onRefresh?.();} }}
      onClick={e => { if (e.target === dialog.current) { const r = dialog.current.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) setSelectedId(null); } }}>
      <div className={compact.drawerTop}><strong id="co-details-heading">{t("courseDetails")}</strong>
        <button autoFocus aria-label={t("closeDetails")} onClick={() => setSelectedId(null)}>×</button></div>
      {selected && (renderDetails ? renderDetails(selected,()=>{if(dialog.current?.open)changed.current=true;else onRefresh?.();}) : <CourseDetails course={selected} />)}
    </dialog>
  </>;
}
