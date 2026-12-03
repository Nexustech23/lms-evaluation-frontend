"use client";

import { useTranslations } from "next-intl";
import styles from "../course-outcome-register/register.module.css";
import local from "./register.module.css";

export function Coverage({ groups }) {
  const t = useTranslations("reports.poRegister");
  const maximum = Math.max(1, ...groups.flatMap(g => [g.po, g.pso]));
  return <section className={styles.panel} aria-labelledby="po-coverage">
    <h2 id="po-coverage">{t("coverageTitle")}</h2><p className={styles.muted}>{t("coverageHint")}</p>
    <div className={styles.legend}><span><i className={styles.documented} aria-hidden="true" />PO</span>
      <span><i className={local.pso} aria-hidden="true" />PSO</span></div>
    {groups.length ? <div className={local.chart}>{groups.map(g => <div className={local.group} key={g.id}>
      <strong>{g.name || t("unnamed")}</strong><div>{["PO", "PSO"].map(kind => <div className={local.barRow} key={kind}>
        <span>{kind}</span><div className={styles.track} aria-hidden="true"><span className={kind === "PO" ? styles.documented : local.pso}
          style={{ width: `${g[kind.toLowerCase()] / maximum * 100}%` }} /></div>
        <span>{g[kind.toLowerCase()]} · {t(g[`${kind.toLowerCase()}_status`])}</span>
      </div>)}</div></div>)}</div> : <p className={styles.empty}>{t("emptyScope")}</p>}
  </section>;
}

export function OutcomeTable({ programmes, kind = "all" }) {
  const t = useTranslations("reports.poRegister");
  const families = kind === "all" ? ["PO", "PSO"] : [kind];
  if (!programmes.length) return <p className={styles.empty}>{t("noMatches")}</p>;
  return <div className={styles.tableWrap} role="region" aria-label={t("tableTitle")} tabIndex={0}>
    <table className={`${styles.table} ${local.table}`}><thead><tr><th scope="col">{t("programme")}</th>
      {families.map(k => <th scope="col" key={k}>{t("entryCount", { kind: k })}</th>)}
      {families.map(k => <th scope="col" key={k}>{t("familyStatus", { kind: k })}</th>)}
      <th scope="col">{t("statements")}</th></tr></thead><tbody>
      {programmes.map(p => <tr key={p.id}><th scope="row"><strong>{p.name || t("unnamed")}</strong>
        <span className={styles.courseCode}>{p.code || "—"}</span></th>
        {families.map(k => <td key={k}>{p.outcomes[k].length}</td>)}
        {families.map(k => <td key={k}><span className={`${styles.badge} ${styles[`${p.states[k]}Badge`]}`}>{t(p.states[k])}</span></td>)}
        <td>{families.map(k => <div className={local.family} key={k}>{p.outcomes[k].length ?
          <details><summary>{t("viewStatements", { kind: k, count: p.outcomes[k].length })}</summary>
            <dl className={styles.outcomes}>{p.outcomes[k].map((entry, i) => <div key={i}>
              <dt><span className={local.type}>{k}</span> {entry.code || t("missingCode")}</dt>
              <dd>{entry.statement || t("missingStatement")}</dd>
              {entry.issues.length > 0 && <dd className={styles.issue}>{entry.issues.map(issue => t(`issues.${issue}`)).join(" · ")}</dd>}
            </div>)}</dl></details> : <p className={styles.muted}>{t("noneSaved", { kind: k })}</p>}</div>)}</td>
      </tr>)}
    </tbody></table>
  </div>;
}
