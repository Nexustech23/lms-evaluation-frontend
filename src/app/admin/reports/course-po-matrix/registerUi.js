"use client";

import { useState, useRef, useEffect } from "react";
import { useLocale, useTranslations } from "next-intl";
import styles from "../course-outcome-register/register.module.css";
import local from "./matrix.module.css";

export function Coverage({ groups }) {
  const t = useTranslations("reports.coursePo");
  const maximum = Math.max(1, ...groups.map(g => g.recorded + g.partial + g.missing));
  return <section className={styles.panel} aria-labelledby="matrix-coverage">
    <h2 id="matrix-coverage">{t("coverageTitle")}</h2><p className={styles.muted}>{t("coverageHint")}</p>
    <div className={styles.legend}>{["recorded", "partial", "missing"].map(key => <span key={key}>
      <i className={styles[key === "recorded" ? "documented" : key === "partial" ? "incomplete" : "missing"]} aria-hidden="true" />{t(key)}</span>)}</div>
    {groups.length ? <div className={styles.chart}>{groups.map(g => <div className={styles.chartRow} key={g.id}>
      <strong>{g.name || t("unassigned")}</strong><div className={styles.track} aria-hidden="true">
        {["recorded", "partial", "missing"].map(key => <span key={key} style={{ width: `${g[key] / maximum * 100}%` }}
          className={styles[key === "recorded" ? "documented" : key === "partial" ? "incomplete" : "missing"]} />)}</div>
      <span>{t("coverageCounts", { recorded: g.recorded, partial: g.partial, missing: g.missing })}</span>
    </div>)}</div> : <p className={styles.empty}>{t("emptyScope")}</p>}
  </section>;
}

export function strengthStyle(value) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 3) return {};
  if (value === 0) return { backgroundColor: "#ffffff", color: "#35546b" };
  const ratio = value / 3;
  const start = [225, 241, 237], end = [29, 76, 115];
  const rgb = start.map((v, i) => Math.round(v + (end[i] - v) * ratio));
  const luminance = rgb.map(v => v / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  return { backgroundColor: `rgb(${rgb.join(",")})`, color: luminance > 0.179 ? "#000000" : "#ffffff" };
}

export function CourseChart({ course, group }) {
  const t = useTranslations("reports.coursePo"), locale = useLocale();
  const nf = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  const hasValues = group.columns.some(c => typeof course.cells[c.code]?.mean === "number" && Number.isFinite(course.cells[c.code].mean));
  return <div className={local.inspection}>
    <div className={local.chartHeading}><div><h3>{t("chartTitle")}</h3><strong>{course.name || "—"}</strong>
      <p className={styles.muted}>{course.code || "—"} · {group.name || t("unassigned")} · {course.batch || t("unassigned")} · {t("semester")} {course.semester ?? "—"}</p></div>
      <span className={`${styles.badge} ${styles[course.status === "recorded" ? "documentedBadge" : "incompleteBadge"]}`}>{t(course.status)}</span></div>
    <p className={styles.muted}>{t("chartHint")}</p>
    {!hasValues && <p className={styles.notice}>{t("missingCourse")}</p>}
    {hasValues && <div className={local.barChart}>
      <div className={local.axis} aria-hidden="true"><span />{[0,1,2,3].map(n => <span key={n}>{n}</span>)}</div>
      {group.columns.map(column => {
        const cell = course.cells[column.code], value = cell?.mean;
        const available = typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 3;
        const partial = available && cell.recorded < cell.expected;
        return <div className={local.barRow} key={column.code}>
          <strong title={column.statement || t("unlistedPo")}>{column.code || t("unnamedPo")}</strong>
          <div className={`${local.barTrack} ${!available ? local.unknown : ""}`} aria-hidden="true">{available && <span style={{ width: `${value / 3 * 100}%` }} />}</div>
          <b>{available ? nf.format(value) : "—"}</b>
          <small>{available ? t("cellCoverage", { recorded: cell.recorded, expected: cell.expected }) : t("missingValue")}{partial ? ` · ${t("partialAverage")}` : ""}</small>
        </div>;
      })}
    </div>}
    <details className={local.sourceDetails}><summary>{t("viewDetails")}</summary>
      {course.issues.length > 0 && <ul className={local.issues}>{course.issues.map(issue => <li key={issue}>{t(`issues.${issue}`)}</li>)}</ul>}
      {course.co_rows.length > 0 && <div className={local.sourceWrap}><table className={local.source}>
        <thead><tr><th scope="col">CO</th>{group.columns.map(c => <th scope="col" key={c.code}>{c.code || t("unnamedPo")}</th>)}</tr></thead>
        <tbody>{course.co_rows.map((co, index) => <tr key={index}><th scope="row" title={co.statement}>{co.code || "—"}</th>
          {group.columns.map(c => <td key={c.code}>{co.weights[c.code] == null ? "—" : nf.format(co.weights[c.code])}</td>)}
        </tr>)}</tbody></table></div>}
    </details>
  </div>;
}

export function MatrixTable({ courses, groups }) {
  const t = useTranslations("reports.coursePo"), locale = useLocale();
  const [selectedId, setSelectedId] = useState(null), inspection = useRef(null);
  const nf = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  const selected = courses.find(c => c.id === selectedId);
  const selectedGroup = groups.find(g => g.id === (selected?.programme_id || "unassigned"));
  useEffect(() => {
    const dialog = inspection.current;
    if (selected && selectedGroup && dialog && !dialog.open) dialog.showModal();
    else if (!selected && dialog?.open) dialog.close();
  }, [selected, selectedGroup]);
  const choose = id => setSelectedId(id);
  if (!courses.length) return <p className={styles.empty}>{t("noMatches")}</p>;
  return <div className={local.groups}>

    <div className={local.scale} aria-label={t("scaleLabel")}>
      <strong>{t("scaleLabel")}</strong>{[0,1,2,3].map(n => <span key={n}><i style={strengthStyle(n)} aria-hidden="true" />{n}</span>)}
      <span><i className={local.unknown} aria-hidden="true" />{t("missingValue")}</span><span>{t("partialKey")}</span>
    </div>
    {groups.map(group => {
      const members = courses.filter(c => (c.programme_id || "unassigned") === group.id);
      if (!members.length) return null;
      return <section key={group.id} aria-label={group.name || t("unassigned")}>
        <h3 className={local.groupTitle}>{group.name || t("unassigned")}</h3>
        {group.columns.some(c => !c.declared) && <p className={styles.issue}>{t("unlistedColumns")}</p>}
        {!group.columns.length && <p className={styles.muted}>{t("noPoColumns")}</p>}
        <div className={local.heatmapScroll} role="region" aria-label={t("matrixRegion", { programme: group.name || t("unassigned") })} tabIndex={0}>
          <table className={local.heatmap}><thead><tr><th scope="col">{t("course")}</th>
            {group.columns.map(c => <th key={c.code} scope="col" title={c.statement || t("unlistedPo")}>{c.code || t("unnamedPo")}{!c.declared && <span className={local.flag}>*</span>}</th>)}
          </tr></thead><tbody>{members.map(course => <tr key={course.id} data-selected={course.id === selected?.id}>
            <th scope="row"><button className={local.courseButton} aria-pressed={course.id === selected?.id} onClick={() => choose(course.id)}>
              <strong>{course.name || "—"}</strong><small>{course.code || "—"} · {course.batch || t("unassigned")} · S{course.semester ?? "—"}</small>
              <span className={local.rowStatus}>{t(course.status)}</span></button></th>
            {group.columns.map(column => {
              const cell = course.cells[column.code], value = cell?.mean;
              const available = typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 3;
              const partial = available && cell.recorded < cell.expected;
              const detail = `${course.name} · ${column.code}: ${available ? nf.format(value) : t("missingValue")}. ${t("cellCoverage", { recorded: cell?.recorded || 0, expected: cell?.expected || 0 })}${partial ? `. ${t("partialAverage")}` : ""}`;
              return <td key={column.code}><button className={`${local.cell} ${available ? value === 0 ? local.level0 : local.value : local.unknown}`}
                style={strengthStyle(available ? value : null)} aria-label={detail} title={detail} onClick={() => choose(course.id)}>
                <strong>{available ? nf.format(value) : "—"}</strong>{partial && <span className={local.partialFlag} aria-label={t("partialAverage")}>!</span>}
              </button></td>;
            })}
          </tr>)}</tbody></table>
        </div>
      </section>;
    })}
    <dialog ref={inspection} className={local.drawer} aria-label={t("chartTitle")} onCancel={() => setSelectedId(null)} onClose={() => setSelectedId(null)}
      onClick={event => { if (event.target === event.currentTarget) { const r=event.currentTarget.getBoundingClientRect(); if(event.clientX<r.left || event.clientX>r.right || event.clientY<r.top || event.clientY>r.bottom) setSelectedId(null); } }}>
      <div className={local.drawerTop}><strong>{t("courseDetails")}</strong><button type="button" autoFocus onClick={() => setSelectedId(null)} aria-label={t("closeDetails")}>✕</button></div>
      {selected && selectedGroup && <CourseChart course={selected} group={selectedGroup} />}
    </dialog>
  </div>;
}
