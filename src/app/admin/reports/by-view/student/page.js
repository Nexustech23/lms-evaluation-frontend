"use client";

// Student-wise: every student's CO % and PO % in one course (optionally one section). This report names students.

import { Suspense } from "react";

import { DataTable, Panel, PercentChart, PoCell, ResultText, SummaryStrip, ViewShell, dash, meanPo, pct } from "../byViewUi";

function Body({ data, nf, t }) {
  const co = data.co_codes;
  const po = data.po_codes;
  const rows = data.students.map((s) => [
    dash(s.name), dash(s.roll_no), dash(s.enrollment_no), s.section, dash(s.grade), <ResultText key="r" passed={s.passed} t={t} />,
    ...co.map((c) => pct(nf, s.co[c]?.percent)),
    ...po.map((p) => <PoCell key={p} value={s.po[p]} nf={nf} />),
  ]);
  const numeric = [...co, ...po].map((_, i) => 6 + i);
  return (
    <>
      <SummaryStrip items={[[t("summary.students"), nf.format(data.students.length)]]} />
      <p className="text-xs text-white/90">{t("names")}</p>
      <PercentChart title={t("chart.studentsPo")} rows={meanPo(data.students, po)} series={[{ key: "value", label: t("chart.percent") }]} nf={nf} t={t} />
      <Panel title={t("views.student.name")}>
        <DataTable empty={t("empty")} numeric={numeric} rows={rows}
          columns={[t("col.name"), t("col.roll"), t("col.enrollment"), t("col.section"), t("col.grade"), t("col.result"),
            ...co.map((c) => `${c} %`), ...po.map((p) => `${p} % / 0-3`)]} />
      </Panel>
    </>
  );
}

export default function StudentWisePage() {
  // useSearchParams needs a Suspense boundary above it.
  return (
    <Suspense fallback={null}>
      <ViewShell view="student" definitions={["co", "po", "indirect", "passed"]}>{(props) => <Body {...props} />}</ViewShell>
    </Suspense>
  );
}
