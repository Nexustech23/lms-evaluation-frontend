"use client";

// Section-wise: the average CO % and PO % of each section of a course, side by side, with the cohort level of each section.

import { Suspense } from "react";

import { DataTable, Panel, PercentChart, PoCell, SummaryStrip, ViewShell, pct } from "../byViewUi";

function Body({ data, nf, t }) {
  const co = data.co_codes;
  const po = data.po_codes;
  // Section names are free text, so the chart uses positional keys and the name as the label.
  const series = data.sections.map((s, i) => ({ key: `s${i}`, label: s.section }));
  const chartRows = (codes, field) => codes.map((code) => ({
    name: code, ...Object.fromEntries(data.sections.map((s, i) => [`s${i}`, s[field][code]?.percent ?? null])),
  }));
  const rows = data.sections.map((s) => [
    s.section, nf.format(s.counts.total), nf.format(s.counts.passed), nf.format(s.counts.failed), nf.format(s.counts.unknown),
    pct(nf, s.counts.pass_percent),
    ...co.map((c) => pct(nf, s.co[c]?.percent)),
    ...po.map((p) => <PoCell key={p} value={s.po[p]} nf={nf} />),
  ]);
  const cohort = data.sections.flatMap((s) => Object.entries(s.cohort || {}).map(([code, info]) => [
    s.section, code, `${nf.format(info.students_above)} / ${nf.format(info.students)}`, pct(nf, info.achievement_percent),
    nf.format(info.level), info.attained ? t("yes") : t("no"),
  ]));
  return (
    <>
      <SummaryStrip items={[[t("summary.sections"), nf.format(data.sections.length)]]} />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <PercentChart title={`${t("chart.bySection")} (PO)`} rows={chartRows(po, "po")} series={series} nf={nf} t={t} />
        <PercentChart title={`${t("chart.bySection")} (CO)`} rows={chartRows(co, "co")} series={series} nf={nf} t={t} />
      </div>
      <Panel title={t("views.section.name")}>
        <DataTable empty={t("empty")} numeric={Array.from({ length: 5 + co.length + po.length }, (_, i) => i + 1)} rows={rows}
          columns={[t("col.section"), t("col.students"), t("col.passed"), t("col.failed"), t("col.unknown"), t("col.passPercent"),
            ...co.map((c) => `${c} %`), ...po.map((p) => `${p} % / 0-3`)]} />
      </Panel>
      {cohort.length > 0 && (
        <Panel title={t("col.cohortLevel")} note={t("definitions.cohort")}>
          <DataTable empty={t("empty")} numeric={[2, 3, 4]} rows={cohort}
            columns={[t("col.section"), "CO", t("col.students"), t("col.achievement"), t("col.level"), t("col.targetMet")]} />
        </Panel>
      )}
    </>
  );
}

export default function SectionWisePage() {
  return (
    <Suspense fallback={null}>
      <ViewShell view="section" definitions={["co", "po", "cohort", "passed"]}>{(props) => <Body {...props} />}</ViewShell>
    </Suspense>
  );
}
