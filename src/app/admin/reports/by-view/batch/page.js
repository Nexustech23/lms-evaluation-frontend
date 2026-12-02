"use client";

// Batch-wise: the average final PO % of the students who completed, batch against batch (for example 2021-25 and 2022-26).

import { Suspense } from "react";

import { DataTable, Panel, PercentChart, PoCell, SummaryStrip, ViewShell, dash, pct } from "../byViewUi";

function Body({ data, nf, t }) {
  const po = data.po_codes;
  // Batch names are free text, so the chart uses positional keys and the name as the label.
  const series = data.batches.map((b, i) => ({ key: `b${i}`, label: b.name || "-" }));
  const chartRows = po.map((code) => ({
    name: code, ...Object.fromEntries(data.batches.map((b, i) => [`b${i}`, b.po[code]?.percent ?? null])),
  }));
  const years = (b) => (b.start_year ? `${b.start_year}${b.end_year ? `-${b.end_year}` : ""}` : "-");
  const rows = data.batches.map((b) => [
    dash(b.name), years(b), nf.format(b.students), nf.format(b.completed), pct(nf, b.completion_percent),
    ...po.map((p) => <PoCell key={p} value={b.po[p]} nf={nf} />),
  ]);
  return (
    <>
      <SummaryStrip items={[[t("summary.batches"), nf.format(data.batches.length)]]} />
      <PercentChart title={t("chart.byBatch")} rows={chartRows} series={series} nf={nf} t={t} />
      <Panel title={t("views.batch.name")} note={t("definitions.completed")}>
        <DataTable empty={t("empty")} numeric={[2, 3, 4, ...po.map((_, i) => 5 + i)]} rows={rows}
          columns={[t("col.batch"), t("col.years"), t("col.students"), t("col.completed"), t("col.completion"), ...po.map((p) => `${p} % / 0-3`)]} />
      </Panel>
    </>
  );
}

export default function BatchWisePage() {
  return (
    <Suspense fallback={null}>
      <ViewShell view="batch" definitions={["program", "completed", "po"]}>{(props) => <Body {...props} />}</ViewShell>
    </Suspense>
  );
}
