"use client";

// Course-wise: every CO and PO for the whole course, and the same for only the students who passed, plus the cohort level.

import { Suspense } from "react";

import { DataTable, Panel, PercentChart, SummaryStrip, ViewShell, dash, pct } from "../byViewUi";

function Body({ data, nf, t }) {
  const c = data.counts;
  const everyone = data.all;
  const passed = data.passed;
  const cohort = everyone.cohort || {};
  const series = [{ key: "all", label: t("chart.all") }, { key: "passed", label: t("chart.passedOnly") }];
  const chartRows = (codes, field) => codes.map((code) => ({
    name: code, all: everyone[field][code]?.percent ?? null, passed: passed[field][code]?.percent ?? null,
  }));
  const rows = [
    ...data.co_codes.map((code) => {
      const a = everyone.co[code];
      const p = passed.co[code];
      const k = cohort[code];
      return [t("type.co"), code, pct(nf, a?.percent), dash(a && nf.format(a.students)), pct(nf, p?.percent), dash(p && nf.format(p.students)),
        "-", dash(k && nf.format(k.level)), pct(nf, k?.achievement_percent), k ? (k.attained ? t("yes") : t("no")) : "-"];
    }),
    ...data.po_codes.map((code) => {
      const a = everyone.po[code];
      const p = passed.po[code];
      return [t("type.po"), code, pct(nf, a?.percent), dash(a && nf.format(a.students)), pct(nf, p?.percent), dash(p && nf.format(p.students)),
        dash(a && nf.format(a.level)), "-", "-", "-"];
    }),
  ];
  return (
    <>
      <SummaryStrip items={[
        [t("summary.students"), nf.format(c.total)], [t("summary.passed"), nf.format(c.passed)],
        [t("col.failed"), nf.format(c.failed)], [t("summary.passPercent"), c.pass_percent === null ? null : pct(nf, c.pass_percent)],
      ]} />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <PercentChart title={`${t("chart.allVsPassed")} (PO)`} rows={chartRows(data.po_codes, "po")} series={series} nf={nf} t={t} />
        <PercentChart title={`${t("chart.allVsPassed")} (CO)`} rows={chartRows(data.co_codes, "co")} series={series} nf={nf} t={t} />
      </div>
      <Panel title={t("views.course.name")}>
        <DataTable empty={t("empty")} numeric={[2, 3, 4, 5, 6, 7, 8]} rows={rows}
          columns={[t("col.type"), t("col.code"), `${t("col.allStudents")} %`, t("col.students"), `${t("col.passedOnly")} %`, t("col.studentsPassed"),
            t("col.level"), t("col.cohortLevel"), t("col.aboveComparison"), t("col.targetMet")]} />
      </Panel>
    </>
  );
}

export default function CourseWisePage() {
  return (
    <Suspense fallback={null}>
      <ViewShell view="course" definitions={["co", "po", "indirect", "passed", "cohort"]}>{(props) => <Body {...props} />}</ViewShell>
    </Suspense>
  );
}
