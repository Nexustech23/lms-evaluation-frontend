"use client";

import { useLocale, useTranslations } from "next-intl";
import styles from "../course-outcome-register/register.module.css";
import local from "./credits.module.css";

function CreditChart({ id, title, hint, rows }) {
  const t = useTranslations("reports.creditDistribution"), locale = useLocale();
  const nf = new Intl.NumberFormat(locale, { maximumFractionDigits: 6 });
  const maximum = Math.max(1, ...rows.map(r => r.credits ?? 0));
  return <section className={styles.panel} aria-labelledby={id}>
    <h2 id={id}>{title}</h2><p className={styles.muted}>{hint}</p>
    {rows.length ? <ul className={local.chart}>{rows.map(row => <li key={row.id} className={local.chartRow}>
      <div className={local.rowHeading}><strong>{row.label}</strong><span>{row.credits == null ? t("unavailable") : t("creditValue", { value: nf.format(row.credits) })}</span></div>
      <div className={local.track} aria-hidden="true"><span style={{ width: `${(row.credits ?? 0) / maximum * 100}%` }} /></div>
      <p className={styles.muted}>{t("chartCourses", { count: row.courses })}
        {row.needs_review > 0 && <span className={local.warning}> · {t("excluded", { count: row.needs_review })}</span>}</p>
    </li>)}</ul> : <p className={styles.empty}>{t("emptyScope")}</p>}
  </section>;
}

export function Distribution({ semesters, programmeBatches }) {
  const t = useTranslations("reports.creditDistribution");
  return <div className={local.charts}>
    <CreditChart id="semester-credits" title={t("semesterChart")} hint={t("semesterHint")}
      rows={semesters.map(r => ({ ...r, id: String(r.semester), label: r.semester == null ? t("unknownSemester") : t("semesterLabel", { value: r.semester }) }))} />
    <CreditChart id="programme-batch-credits" title={t("batchChart")} hint={t("batchHint")}
      rows={programmeBatches.map(r => ({ ...r, id: JSON.stringify([r.programme_id, r.batch_id]),
        label: `${r.programme || t("unassigned")} · ${r.batch || t("unassignedBatch")}` }))} />
  </div>;
}

export function CourseTable({ courses }) {
  const t = useTranslations("reports.creditDistribution"), locale = useLocale();
  const nf = new Intl.NumberFormat(locale, { maximumFractionDigits: 6 });
  if (!courses.length) return <p className={styles.empty}>{t("noMatches")}</p>;
  return <div className={styles.tableWrap} role="region" aria-label={t("tableTitle")} tabIndex={0}>
    <table className={`${styles.table} ${local.table}`}><thead><tr>
      {["course", "programme", "department", "batch", "semester", "credits", "documentation"].map(k => <th scope="col" key={k}>{t(k)}</th>)}
    </tr></thead><tbody>{courses.map(course => <tr key={course.id}>
      <th scope="row"><strong>{course.name || "—"}</strong><span className={styles.courseCode}>{course.code || "—"}</span></th>
      <td>{course.programme || t("unassigned")}</td><td>{course.department || t("unassigned")}</td>
      <td>{course.batch || t("unassignedBatch")}</td><td>{course.semester ?? "—"}</td>
      <td className={local.creditNumber}>{course.credits == null ? "—" : nf.format(course.credits)}
        {course.status === "invalid" && <span className={styles.courseCode}>{t("savedValue", { value: course.saved_value })}</span>}</td>
      <td><span className={`${styles.badge} ${course.status === "positive" ? styles.documentedBadge : course.status === "zero" ? local.zeroBadge : styles.incompleteBadge}`}>{t(course.status)}</span></td>
    </tr>)}</tbody></table>
  </div>;
}
