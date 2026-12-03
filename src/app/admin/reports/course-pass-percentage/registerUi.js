"use client";
import { useLocale, useTranslations } from "next-intl";
import styles from "../course-outcome-register/register.module.css";
import chart from "./pass.module.css";

export function Comparison({ rows, total, target, summary }) {
  const t = useTranslations("reports.coursePass"), locale = useLocale();
  const format = n => new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(n);
  return <div className={chart.grid}>
    <section className={styles.panel}><h2>{t("chartTitle")}</h2><p className={styles.muted}>{t("chartHint", { total, shown: rows.length, target })}</p>
      {rows.length ? <ul className={chart.bars}>{rows.map(row => <li key={row.id}>
        <div className={chart.label}><strong>{row.name || t("unassigned")}</strong><b>{format(row.pass_pct)}%</b></div>
        <span className={styles.muted}>{row.code} · {row.programme} · {row.batch} · S{row.semester}</span>
        <div className={chart.track} aria-hidden="true"><span className={row.pass_pct < target ? chart.amber : chart.green} style={{ width: `${row.pass_pct}%` }} />
          <i style={{ left: `${target}%` }} /></div>
        <small>{t("ratio", { passed: row.passed, appeared: row.appeared })}{row.low_n ? ` · ${t("lowNumber")}` : ""}</small>
      </li>)}</ul> : <p className={styles.notice}>{t("noChart")}</p>}
    </section>
    <section className={styles.panel}><h2>{t("coverageTitle")}</h2><p className={styles.muted}>{t("coverageHint")}</p>
      <div className={chart.coverage}>{["available", "suppressed", "no_results"].map(key => <div key={key}>
        <strong>{format(summary[key])}</strong><span>{t(key)}</span>
        <div className={chart.track} aria-hidden="true"><span className={chart.green} style={{ width: `${summary.courses ? 100 * summary[key] / summary.courses : 0}%` }} /></div>
      </div>)}</div><p className={styles.notice}>{t("formula")}</p><p className={styles.muted}>{t("privacy")}</p>
    </section>
  </div>;
}

export function CourseTable({ courses }) {
  const t = useTranslations("reports.coursePass"), locale = useLocale();
  const value = n => typeof n === "number" ? new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(n) : "—";
  return courses.length ? <div className={styles.tableWrap}><table className={`${styles.table} ${chart.table}`}>
    <thead><tr>{["course", "context", "appeared", "passed", "failed", "passRate", "excluded", "documentation"].map(k => <th key={k} scope="col">{t(k)}</th>)}</tr></thead>
    <tbody>{courses.map(r => <tr key={r.id}>
      <td><strong>{r.name || t("unassigned")}</strong><small>{r.code}</small></td>
      <td>{r.programme}<small>{r.department}</small><small>{r.batch} · S{r.semester ?? "—"}</small></td>
      <td>{value(r.appeared)}</td><td>{value(r.passed)}</td><td>{value(r.failed)}</td>
      <td><strong>{r.pass_pct == null ? "—" : `${value(r.pass_pct)}%`}</strong>{r.low_n && <small>{t("lowNumber")}</small>}</td>
      <td>{r.status === "available" ? <>{t("excludedCounts", { unclassified: r.unclassified, stale: r.stale, conflicts: r.conflicts })}</> : "—"}</td>
      <td><span className={`${styles.badge} ${r.status === "available" ? styles.documentedBadge : styles.incompleteBadge}`}>{t(r.status)}</span>
        {r.needs_review && <small>{t("review")}</small>}</td>
    </tr>)}</tbody></table></div> : <p className={styles.notice}>{t("empty")}</p>;
}
