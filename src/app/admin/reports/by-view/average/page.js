"use client";

// Course and program averages: for each course the average PO % of the students who passed it, and for the program the average
// of the students who completed, each with the exact student counts.

import { Suspense } from "react";

import { DataTable, Panel, PercentChart, PoCell, SummaryStrip, ViewShell, dash, pct } from "../byViewUi";

function Body({ data, nf, t }) {
  const po = data.po_codes;
  const program = data.program;
  const rows = data.courses.map((c) => [
    dash(c.name), dash(c.code), dash(c.credits), nf.format(c.counts.total), nf.format(c.counts.passed), nf.format(c.counts.failed),
    nf.format(c.counts.unknown), pct(nf, c.counts.pass_percent),
    ...po.map((p) => <PoCell key={p} value={c.passed_average.po[p]} nf={nf} />),
  ]);
  const chartRows = po.map((code) => ({ name: code, value: program.completed_average[code]?.percent ?? null }));
  return (
    <>
      <SummaryStrip items={[
        [t("summary.students"), nf.format(program.students)], [t("summary.completed"), nf.format(program.completed)],
        [t("summary.completion"), program.completion_percent === null ? null : pct(nf, program.completion_percent)],
      ]} />
      <PercentChart title={t("chart.programAvg")} rows={chartRows} series={[{ key: "value", label: t("chart.percent") }]} nf={nf} t={t} />
      <Panel title={t("views.average.name")} note={t("definitions.passed")}>
        <DataTable empty={t("empty")} numeric={[2, 3, 4, 5, 6, 7, ...po.map((_, i) => 8 + i)]} rows={rows}
          columns={[t("col.course"), t("col.code"), t("col.credits"), t("col.students"), t("col.passed"), t("col.failed"), t("col.unknown"),
            t("col.passPercent"), ...po.map((p) => `${p} % / 0-3`)]} />
      </Panel>
    </>
  );
}

export default function AveragesPage() {
  return (
    <Suspense fallback={null}>
      <ViewShell view="average" definitions={["passed", "completed", "program", "po"]}>{(props) => <Body {...props} />}</ViewShell>
    </Suspense>
  );
}
