"use client";

// Program-wise: each student's final PO across all courses of the programme, weighted by course credits.
// This report names students.

import { Suspense } from "react";

import { DataTable, Panel, PercentChart, PoCell, SummaryStrip, ViewShell, dash, meanPo } from "../byViewUi";

function Body({ data, nf, t }) {
  const po = data.po_codes;
  const done = data.students.filter((s) => s.completed).length;
  const rows = data.students.map((s) => [
    dash(s.name), dash(s.roll_no), dash(s.enrollment_no), nf.format(s.courses), nf.format(s.failed_courses),
    `${s.completed ? t("yes") : t("no")} (${t(`basis.${s.completed_source === "flag" ? "flag" : "derived"}`)})`,
    ...po.map((p) => <PoCell key={p} value={s.po[p]} nf={nf} />),
  ]);
  return (
    <>
      <SummaryStrip items={[
        [t("summary.students"), nf.format(data.students.length)], [t("summary.completed"), nf.format(done)],
        [t("summary.courses"), nf.format(data.courses.length)],
      ]} />
      <p className="text-xs text-white/90">{t("names")}</p>
      <PercentChart title={t("chart.studentsPo")} rows={meanPo(data.students, po)} series={[{ key: "value", label: t("chart.percent") }]} nf={nf} t={t} />
      <Panel title={t("views.program.name")} note={t("definitions.program")}>
        <DataTable empty={t("empty")} numeric={[3, 4, ...po.map((_, i) => 6 + i)]} rows={rows}
          columns={[t("col.name"), t("col.roll"), t("col.enrollment"), t("col.courses"), t("col.failedCourses"), t("col.completed"),
            ...po.map((p) => `${p} % / 0-3`)]} />
      </Panel>
    </>
  );
}

export default function ProgramWisePage() {
  return (
    <Suspense fallback={null}>
      <ViewShell view="program" definitions={["program", "completed", "co", "po", "passed"]}>{(props) => <Body {...props} />}</ViewShell>
    </Suspense>
  );
}
