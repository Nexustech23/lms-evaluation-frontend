"use client";

import { useLocale, useTranslations } from "next-intl";
import styles from "../course-outcome-register/register.module.css";
import local from "./load.module.css";

export function LoadCharts({ faculty, coverage }) {
  const t = useTranslations("reports.facultyLoad"), locale = useLocale();
  const nf = new Intl.NumberFormat(locale, { maximumFractionDigits: 6 });
  const sorted = [...faculty].sort((a, b) => (b.periods ?? -1) - (a.periods ?? -1) || a.id.localeCompare(b.id));
  const maximum = Math.max(1, ...sorted.map(f => f.periods ?? 0));
  const courseMax = Math.max(1, ...coverage.map(g => g.assigned + g.unassigned + g.unresolved));
  return <div className={local.charts}>
    <section className={styles.panel}><h2>{t("periodChart")}</h2><p className={styles.muted}>{t("periodHint")}</p>
      {faculty.length ? <ul className={local.chart}>{sorted.map(f => <li key={f.id} className={local.chartRow}>
        <div className={local.rowHeading}><strong>{f.name || t("nameMissing")}<small>{f.employee_code}</small></strong>
          <span>{f.periods == null ? t("unavailable") : t("periodValue", { value: nf.format(f.periods) })}</span></div>
        <div className={local.track} aria-hidden="true"><span style={{ width: `${(f.periods ?? 0) / maximum * 100}%` }} /></div>
        <p className={styles.muted}>{t("chartDetail", { count: f.courses, credits: f.credits == null ? t("unavailable") : nf.format(f.credits) })}</p>
      </li>)}</ul> : <p className={styles.empty}>{t("noFaculty")}</p>}
    </section>
    <section className={styles.panel}><h2>{t("coverageTitle")}</h2><p className={styles.muted}>{t("coverageHint")}</p>
      <div className={styles.legend}>{["assigned", "unassigned", "unresolved"].map(key => <span key={key}>
        <i aria-hidden="true" className={styles[key === "assigned" ? "documented" : key === "unassigned" ? "missing" : "incomplete"]} />{t(key)}</span>)}</div>
      {coverage.length ? <ul className={local.chart}>{coverage.map(g => <li key={g.id} className={local.chartRow}>
        <strong>{g.name || t("unassignedProgramme")}</strong><div className={styles.track} aria-hidden="true">
          {["assigned", "unassigned", "unresolved"].map(key => <span key={key} style={{ width: `${g[key] / courseMax * 100}%` }}
            className={styles[key === "assigned" ? "documented" : key === "unassigned" ? "missing" : "incomplete"]} />)}</div>
        <p className={styles.muted}>{t("coverageCounts", { assigned: g.assigned, unassigned: g.unassigned, unresolved: g.unresolved })}</p>
      </li>)}</ul> : <p className={styles.empty}>{t("emptyScope")}</p>}
    </section>
  </div>;
}

export function FacultyTable({ faculty, onSelect }) {
  const t = useTranslations("reports.facultyLoad"), locale = useLocale();
  const nf = new Intl.NumberFormat(locale, { maximumFractionDigits: 6 });
  const value = n => n == null ? "—" : nf.format(n);
  if (!faculty.length) return <p className={styles.empty}>{t("noMatchedFaculty")}</p>;
  return <div className={`${styles.tableWrap} ${local.facultyScroll}`} role="region" aria-label={t("facultyTable")} tabIndex={0}>
    <table className={`${styles.table} ${local.table}`}><thead><tr>{["faculty", "employee", "designation", "courses", "credits", "periods", "actions"].map(k => <th scope="col" key={k}>{t(k)}</th>)}</tr></thead>
      <tbody>{faculty.map(f => <tr key={f.id}><th scope="row">{f.name || t("nameMissing")}
        {f.inactive && <span className={styles.courseCode}>{t("inactive")}</span>}</th><td>{f.employee_code || "—"}</td>
        <td>{f.designation || "—"}</td><td>{f.courses}</td><td>{value(f.credits)}
          {f.credits_missing + f.credits_invalid > 0 && <span className={styles.courseCode}>{t("excludedCredits", { count: f.credits_missing + f.credits_invalid })}</span>}</td><td>{value(f.periods)}
          {f.periods_missing + f.periods_invalid > 0 && <span className={styles.courseCode}>{t("excludedPeriods", { count: f.periods_missing + f.periods_invalid })}</span>}</td>
        <td><button className={local.link} onClick={() => onSelect(f.id)}>{t("viewCourses")}</button></td></tr>)}</tbody>
    </table>
  </div>;
}

export function CourseTable({ courses }) {
  const t = useTranslations("reports.facultyLoad"), locale = useLocale();
  const nf = new Intl.NumberFormat(locale, { maximumFractionDigits: 6 });
  const value = n => n == null ? "—" : nf.format(n);
  if (!courses.length) return <p className={styles.empty}>{t("noMatches")}</p>;
  return <div className={styles.tableWrap} role="region" aria-label={t("tableTitle")} tabIndex={0}>
    <table className={`${styles.table} ${local.table}`}><thead><tr>
      {["course", "programme", "department", "batchSemester", "faculty", "credits", "periods", "documentation"].map(k => <th scope="col" key={k}>{t(k)}</th>)}
    </tr></thead><tbody>{courses.map(c => <tr key={c.id}><th scope="row"><strong>{c.name || "—"}</strong><span className={styles.courseCode}>{c.code || "—"}</span></th>
      <td>{c.programme || "—"}</td><td>{c.department || "—"}</td><td>{c.batch || "—"}<span className={styles.courseCode}>{t("semester")} {c.semester ?? "—"}</span></td>
      <td>{c.allocation === "assigned" ? c.faculty_name || t("nameMissing") : t(c.allocation)}<span className={styles.courseCode}>{c.employee_code}</span>
        {c.inactive && <span className={styles.courseCode}>{t("inactive")}</span>}</td>
      <td>{value(c.credits)}{["missing", "invalid"].includes(c.credits_status) && <span className={styles.courseCode}>{t(c.credits_status)}</span>}</td>
      <td>{value(c.periods)}{["missing", "invalid", "zero"].includes(c.periods_status) && <span className={styles.courseCode}>{t(c.periods_status)}</span>}</td>
      <td><span className={`${styles.badge} ${c.allocation === "assigned" ? styles.documentedBadge : styles.incompleteBadge}`}>{t(c.allocation)}</span></td>
    </tr>)}</tbody></table>
  </div>;
}
