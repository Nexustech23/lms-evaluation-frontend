"use client";

import { useState } from "react";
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

const valid = value => typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 3;

// Offerings of one course whose CO mapping is identical in every batch are shown once, naming those batches.
export function combineCourses(courses) {
  const groups = new Map();
  for (const course of courses) {
    const mapping = JSON.stringify((course.co_rows || []).map(co => [co.code, co.statement || "", co.weights || {}]));
    const key = JSON.stringify([course.programme_id || "unassigned", course.name, course.code, course.semester, course.status, mapping, course.cells]);
    if (!groups.has(key)) groups.set(key, { ...course, key: course.id, batches: [] });
    groups.get(key).batches.push(course.batch);
  }
  return [...groups.values()].map(group => ({ ...group, batches: group.batches.filter(Boolean).sort() }));
}

// Where a course's mapping is thin: outcomes no CO reaches, outcomes reached only weakly (strongest link 1),
// outcomes without any strong (3) link, and COs that reach no outcome. Missing values are never read as zero.
export function findGaps(course, columns) {
  const rows = course.co_rows || [];
  const strongest = code => Math.max(-1, ...rows.map(co => co.weights?.[code]).filter(valid));
  const recorded = code => rows.some(co => valid(co.weights?.[code]));
  const codes = columns.map(c => c.code).filter(code => recorded(code));
  return {
    unmapped: codes.filter(code => strongest(code) === 0),
    weak: codes.filter(code => strongest(code) === 1),
    noStrong: codes.filter(code => strongest(code) < 3),
    lonelyCos: rows.filter(co => columns.some(c => valid(co.weights?.[c.code])) && columns.every(c => !valid(co.weights?.[c.code]) || co.weights[c.code] === 0)).map(co => co.code || "—"),
  };
}

function Cell({ value, detail, onSelect, selected, partial, outline, nf }) {
  const available = valid(value);
  return <button type="button" className={`${local.cell} ${available ? value === 0 ? local.level0 : local.value : local.unknown} ${outline ? local.noStrong : ""}`}
    style={strengthStyle(available ? value : null)} aria-label={detail} title={detail} aria-pressed={selected} onClick={() => onSelect(detail)}>
    <strong>{available ? nf.format(value) : "—"}</strong>{partial && <span className={local.partialFlag} aria-hidden="true">!</span>}
  </button>;
}

// One course (or several batches sharing one mapping) as rows of the programme's table: collapsed it is a single row
// of course averages; open it shows each CO's mapping and the course average as its last row.
export function CourseMapping({ course, group, open, onToggle }) {
  const t = useTranslations("reports.coursePo"), locale = useLocale();
  const nf = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  const [shown, setShown] = useState("");
  const gaps = findGaps(course, group.columns), gapCount = gaps.unmapped.length + gaps.weak.length + gaps.lonelyCos.length;
  const batches = course.batches?.length ? course.batches : [course.batch].filter(Boolean);
  const averageCells = group.columns.map(column => {
    const cell = course.cells[column.code], value = cell?.mean, available = valid(value);
    const partial = available && cell.recorded < cell.expected;
    const detail = `${t("courseAverage")} · ${column.code}: ${available ? nf.format(value) : t("missingValue")}. ${t("cellCoverage", { recorded: cell?.recorded || 0, expected: cell?.expected || 0 })}${partial ? `. ${t("partialAverage")}` : ""}`;
    return <td key={column.code}><Cell nf={nf} value={value} detail={detail} partial={partial} selected={shown === detail}
      outline={open && gaps.noStrong.includes(column.code)} onSelect={setShown} /></td>;
  });
  const heading = <button type="button" className={local.courseToggle} aria-expanded={open} onClick={onToggle}>
    <span className={local.caret} aria-hidden="true">{open ? "▾" : "▸"}</span>
    <span className={local.courseText}><strong>{course.name || "—"}</strong>
      <small>{course.code || "—"} · S{course.semester ?? "—"} · {batches.length > 1 ? t("sameMapping", { batches: batches.join(", ") }) : batches[0] || t("unassigned")}</small>
      <span className={local.rowStatus}>{t(course.status)}{gapCount > 0 ? ` · ${t("gapsCount", { count: gapCount })}` : ""}</span></span>
  </button>;
  if (!open) return <tbody className={local.courseBody}><tr className={local.courseRow}><th scope="row">{heading}</th>{averageCells}</tr></tbody>;
  const notes = [gaps.unmapped.length && t("gapUnmapped", { codes: gaps.unmapped.join(", ") }),
    gaps.weak.length && t("gapWeak", { codes: gaps.weak.join(", ") }),
    gaps.lonelyCos.length && t("gapCo", { codes: gaps.lonelyCos.join(", ") })].filter(Boolean);
  return <tbody className={`${local.courseBody} ${local.openBody}`}>
    <tr className={local.courseRow}><th scope="row" colSpan={group.columns.length + 1}>{heading}
      {course.issues?.length > 0 && <ul className={local.issues}>{course.issues.map(issue => <li key={issue}>{t(`issues.${issue}`)}</li>)}</ul>}
      {notes.length > 0 && <ul className={local.gaps}>{notes.map(note => <li key={note}>{note}</li>)}</ul>}</th></tr>
    {!course.co_rows?.length ? <tr><td colSpan={group.columns.length + 1}><p className={styles.notice}>{t("missingCourse")}</p></td></tr> :
      course.co_rows.map((co, index) => <tr key={`${co.code}-${index}`} className={local.coRow}>
        <th scope="row"><button type="button" className={local.coLabel} title={co.statement || ""} aria-pressed={!!co.statement && shown === `${co.code}: ${co.statement}`}
          onClick={() => setShown(co.statement ? `${co.code}: ${co.statement}` : "")}><strong>{co.code || "—"}</strong>{co.statement && <small>{co.statement}</small>}</button></th>
        {group.columns.map(column => {
          const value = co.weights?.[column.code];
          const detail = t("coCell", { co: co.code || "—", po: column.code || t("unnamedPo"), value: valid(value) ? nf.format(value) : t("missingValue") });
          return <td key={column.code}><Cell nf={nf} value={value} detail={detail} selected={shown === detail} onSelect={setShown} /></td>;
        })}
      </tr>)}
    <tr className={local.averageRow}><th scope="row"><span className={local.coLabel}><strong>{t("courseAverage")}</strong></span></th>{averageCells}</tr>
    {shown && <tr className={local.detailRow}><td colSpan={group.columns.length + 1}><p role="status">{shown}</p></td></tr>}
  </tbody>;
}

export function MatrixTable({ courses, groups, family = "PO" }) {
  const t = useTranslations("reports.coursePo");
  const combined = combineCourses(courses);
  const [closed, setClosed] = useState(() => new Set());
  if (!combined.length) return <p className={styles.empty}>{t("noMatches")}</p>;
  const toggle = key => setClosed(prev => { const next = new Set(prev); next.has(key) ? next.delete(key) : next.add(key); return next; });
  const allClosed = combined.every(c => closed.has(c.key));
  return <div className={local.groups}>
    <div className={local.scale} aria-label={t("scaleLabel")}>
      <strong>{t("scaleLabel")}</strong>{[0,1,2,3].map(n => <span key={n}><i style={strengthStyle(n)} aria-hidden="true" />{n}</span>)}
      <span><i className={local.unknown} aria-hidden="true" />{t("missingValue")}</span><span>{t("partialKey")}</span>
      <span><i className={local.noStrong} aria-hidden="true" />{t("noStrongKey")}</span>
      <button type="button" className={local.expandAll} onClick={() => setClosed(allClosed ? new Set() : new Set(combined.map(c => c.key)))}>
        {allClosed ? t("expandAll") : t("collapseAll")}</button>
    </div>
    {groups.map(group => {
      const members = combined.filter(c => (c.programme_id || "unassigned") === group.id);
      if (!members.length) return null;
      return <section key={group.id} aria-label={group.name || t("unassigned")}>
        <h3 className={local.groupTitle}>{group.name || t("unassigned")}</h3>
        {group.columns.some(c => !c.declared) && <p className={styles.issue}>{t("unlistedColumns")}</p>}
        {!group.columns.length ? <p className={styles.muted}>{t("noPoColumns")}</p> :
          <div className={local.heatmapScroll} role="region" aria-label={t("matrixRegion", { programme: group.name || t("unassigned") })} tabIndex={0}>
            <table className={`${local.heatmap} ${local.coTable}`}>
              <thead><tr><th scope="col">{t("course")}</th>
                {group.columns.map(c => <th key={c.code} scope="col" title={c.statement || t("unlistedPo")}>{c.code || t("unnamedPo")}{!c.declared && <span className={local.flag}>*</span>}</th>)}
              </tr></thead>
              {members.map(course => <CourseMapping key={course.key} course={course} group={group} family={family}
                open={!closed.has(course.key)} onToggle={() => toggle(course.key)} />)}
            </table>
          </div>}
      </section>;
    })}
  </div>;
}
