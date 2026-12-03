"use client";

import { useTranslations } from "next-intl";
import styles from "./register.module.css";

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

export function RegisterTable({ courses }) {
  const t = useTranslations("reports.coRegister");
  if (!courses.length) return <p className={styles.empty}>{t("noMatches")}</p>;
  return <div className={styles.tableWrap} role="region" aria-label={t("tableTitle")} tabIndex={0}>
    <table className={styles.table}><thead><tr>{["course", "programme", "department", "batch", "semester", "coCount", "documentation", "statements"].map(k =>
      <th scope="col" key={k}>{t(k)}</th>)}</tr></thead><tbody>
      {courses.map(course => <tr key={course.id}>
        <th scope="row"><strong>{course.name || "—"}</strong><span className={styles.courseCode}>{course.code || "—"}</span></th>
        <td>{course.programme || t("unassigned")}</td><td>{course.department || t("unassigned")}</td>
        <td>{course.batch || t("unassigned")}</td><td>{course.semester ?? "—"}</td><td>{course.co_count}</td>
        <td><span className={`${styles.badge} ${styles[`${course.status}Badge`]}`}>{t(course.status)}</span></td>
        <td>{course.outcomes.length ? <details><summary>{t("viewStatements", { count: course.co_count })}</summary>
          <dl className={styles.outcomes}>{course.outcomes.map((co, i) => <div key={i}>
            <dt>{co.code || t("missingCode")}</dt><dd>{co.statement || t("missingStatement")}</dd>
            {co.issues.length > 0 && <dd className={styles.issue}>{co.issues.map(issue => t(`issues.${issue}`)).join(" · ")}</dd>}
          </div>)}</dl></details> : <span className={styles.muted}>{t("noOutcomes")}</span>}</td>
      </tr>)}
    </tbody></table>
  </div>;
}
