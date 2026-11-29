"use client";

// Reports dashboard for an Institute Admin of a college: the scope bar, the overview numbers, two charts and what needs
// attention. The numbers come from GET /api/reports/overview. A number the app cannot work out is shown as "-".

import { Suspense, useContext, useEffect, useMemo, useState } from "react";
import axios from "axios";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { FaCheckCircle, FaExclamationTriangle } from "react-icons/fa";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { AuthContext } from "@/app/AuthContext";
import { COLLEGE, instituteTypeOf } from "@/institute/instituteKind";
import Navbar from "@/components/ui/Navbar";
import { ANCHOR, CatalogueCard, ChartCard, FAIL, Heatmap, SectionTitle, Skeleton, Tile, gradeFill } from "./reportsUi";
import { ScopeBar, useReportData, useScope } from "./scope";

// The reports that exist, by the name the API gives them. A tile or a row links only to a report that is built.
const REPORT_PATHS = {
  "data-check": "/admin/reports/data-check",
  "result-analysis": "/admin/reports/result-analysis",
  "backlog-at-risk": "/admin/reports/backlog-at-risk",
  attainment: "/admin/reports/attainment",
  board: "/admin/reports/evaluation-board",
  packs: "/admin/reports/evidence-packs",
  scorecard: "/admin/reports/scorecard",
  digest: "/admin/reports/weekly-summary",
};
// A row can open a report on a particular part of it.
const ATTENTION_PARAM = { low_pass_programmes: "view=programmes", at_risk: "segment=at-risk" };

function ReportsHome() {
  const t = useTranslations("reports");
  const locale = useLocale();
  const { user } = useContext(AuthContext);

  // The scope lives in the address, so a link or a refresh shows the same numbers.
  const { programme, batch, semester, update, query } = useScope();

  const isCollege = instituteTypeOf(user) === COLLEGE;
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(null); // null | "error" | "college"
  const [refreshing, setRefreshing] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // The charts come from the result analysis for the same selection. If they cannot be loaded the tiles still work.
  const analysis = useReportData("/api/reports/result-analysis", { programme, batch, semester }, isCollege).data;

  useEffect(() => {
    if (!isCollege) return undefined;
    let cancelled = false;
    setRefreshing(true);
    setFailed(null);
    const params = {};
    if (programme) params.programme = programme;
    if (batch) params.batch = batch;
    if (semester) params.semester = semester;
    axios
      .get("/api/reports/overview", { params, withCredentials: true })
      .then((res) => {
        if (!cancelled) setData(res.data);
      })
      .catch((err) => {
        if (!cancelled) setFailed(err?.response?.status === 403 ? "college" : "error");
      })
      .finally(() => {
        if (!cancelled) setRefreshing(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isCollege, programme, batch, semester, attempt]);

  const nf = useMemo(() => new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }), [locale]);
  const pct = (v) => `${nf.format(v)}%`;

  const bg = { backgroundColor: user?.color || "#ff7f10" };
  const shell = (children) => (
    <div className="min-h-screen" style={bg}>
      <Navbar title={t("title")} />
      <div className="mx-auto max-w-7xl space-y-5 p-4 sm:p-6">{children}</div>
    </div>
  );
  const message = (text, retry) => (
    <div className="rounded-2xl bg-white p-8 text-center shadow-lg">
      <p className="font-semibold text-gray-900">{text}</p>
      {retry && (
        <button
          type="button"
          onClick={() => setAttempt((n) => n + 1)}
          className="mt-3 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800"
        >
          {t("state.retry")}
        </button>
      )}
    </div>
  );

  if (!isCollege || failed === "college") return shell(message(t("state.collegeOnly")));
  if (failed === "error" && !data) return shell(message(t("state.error"), true));
  if (!data) {
    return shell(
      <div role="status" aria-live="polite">
        <span className="sr-only">{t("state.loading")}</span>
        <Skeleton className="mb-4 h-24" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Skeleton className="h-72 lg:col-span-7" />
          <Skeleton className="h-72 lg:col-span-5" />
        </div>
      </div>
    );
  }

  const { tiles, filters, scope, rules } = data;
  const reason = (tile) => (tile.reason ? t(`reason.${tile.reason}`) : undefined);
  const flag = (tile) => (tile.state === "low_n" ? t("state.lowNumber") : undefined);
  const helpLabel = (label) => t("state.helpLabel", { label });
  const date = data.as_of
    ? new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(data.as_of))
    : null;

  const compare = (current, previous, text) => {
    if (current === null || current === undefined || previous === null || previous === undefined) return undefined;
    const direction = current > previous ? "up" : current < previous ? "down" : "same";
    return { direction, directionText: t(`compare.${direction}`), text };
  };
  const evaluation = tiles.evaluation;
  const evaluationLines = evaluation.value === null ? [] : [t("sub.evaluation", { done: evaluation.value, total: evaluation.of })];
  if (evaluation.pending) evaluationLines.push(t("sub.evaluationPending", { n: evaluation.pending }));

  const points = data.pass_trend.points;
  const attention = data.attention;
  const readiness = [
    <Tile key="students" label={t("tile.students")} value={nf.format(tiles.students.value)}
      href={`${REPORT_PATHS["result-analysis"]}${query}`}
      lines={data.coverage.with_results ? [t("sub.studentsResults", { n: nf.format(data.coverage.with_results) })] : []} />,
    <Tile key="exams" label={t("tile.exams")} value={nf.format(tiles.exams.value)}
      lines={scope.semester ? [t("sub.exams")] : []} />,
    <Tile key="evaluation" label={t("tile.evaluation")}
      value={evaluation.value === null ? null : pct(evaluation.of ? Math.round((evaluation.value / evaluation.of) * 100) : 0)}
      reason={reason(evaluation)} lines={evaluationLines} href={`${REPORT_PATHS["data-check"]}${query}`}
      progress={evaluation.of ? Math.round((evaluation.value / evaluation.of) * 100) : undefined} />,
    <Tile key="checks" label={t("tile.dataChecks")}
      value={tiles.data_checks.value === null ? null : nf.format(tiles.data_checks.value)} reason={reason(tiles.data_checks)}
      href={`${REPORT_PATHS["data-check"]}${query}`}
      lines={[t("sub.dataChecks", { courses: tiles.data_checks.courses, exams: tiles.data_checks.exams, stale: tiles.data_checks.stale })]} />,
  ];
  const sparkOf = (key) => (points.length > 1 ? points.map((p) => p[key]).filter((v) => v !== null && v !== undefined) : undefined);
  const sparkText = (key, name) => {
    const v = sparkOf(key);
    return v && v.length > 1 ? t("hub.trend", { name, values: v.map((x) => nf.format(x)).join(", ") }) : undefined;
  };
  const results = [
    <Tile key="pass" label={t("tile.passPercent")} value={tiles.pass_percent.value === null ? null : pct(tiles.pass_percent.value)}
      href={`${REPORT_PATHS["result-analysis"]}${query}`}
      reason={reason(tiles.pass_percent)} lines={[t("sub.pass", { n: nf.format(tiles.pass_percent.of ?? 0) })]}
      flag={flag(tiles.pass_percent)} help={t("definitions.pass")} helpLabel={helpLabel(t("tile.passPercent"))}
      spark={sparkOf("pass_pct")} sparkLabel={sparkText("pass_pct", t("tile.passPercent"))}
      compare={compare(tiles.pass_percent.value, tiles.pass_percent.previous,
        tiles.pass_percent.previous === null ? "" : t("compare.pass", { value: nf.format(tiles.pass_percent.previous ?? 0) }))} />,
    <Tile key="cgpa" label={t("tile.averageCgpa")} value={tiles.average_cgpa.value === null ? null : nf.format(tiles.average_cgpa.value)}
      href={`${REPORT_PATHS["result-analysis"]}${query}`}
      reason={reason(tiles.average_cgpa)} flag={flag(tiles.average_cgpa)}
      help={t("definitions.cgpa")} helpLabel={helpLabel(t("tile.averageCgpa"))}
      spark={sparkOf("average_cgpa")} sparkLabel={sparkText("average_cgpa", t("tile.averageCgpa"))}
      compare={compare(tiles.average_cgpa.value, tiles.average_cgpa.previous,
        tiles.average_cgpa.previous === null ? "" : t("compare.cgpa", { value: nf.format(tiles.average_cgpa.previous ?? 0) }))} />,
    <Tile key="backlogs" label={data.labels?.backlog && data.labels.backlog !== "Backlog" ? data.labels.backlog : t("tile.backlogs")}
      href={`${REPORT_PATHS["backlog-at-risk"]}${query}${query ? "&" : "?"}segment=backlog`} value={tiles.backlogs.value === null ? null : nf.format(tiles.backlogs.value)}
      reason={reason(tiles.backlogs)} lines={[t("sub.backlogs", { papers: nf.format(tiles.backlogs.papers ?? 0) })]}
      flag={flag(tiles.backlogs)} help={t("definitions.backlogs", { grades: rules.fail_grades.join("/") })}
      helpLabel={helpLabel(t("tile.backlogs"))} />,
    <Tile key="risk" label={t("tile.atRisk")}
      href={`${REPORT_PATHS["backlog-at-risk"]}${query}${query ? "&" : "?"}segment=at-risk`} value={tiles.at_risk.value === null ? null : nf.format(tiles.at_risk.value)}
      reason={reason(tiles.at_risk)} lines={[t("sub.atRisk", { n: nf.format(tiles.at_risk.of ?? 0) })]}
      flag={flag(tiles.at_risk)} help={t("definitions.atRisk", { papers: rules.at_risk_failed_papers, cgpa: nf.format(rules.at_risk_min_cgpa) })}
      helpLabel={helpLabel(t("tile.atRisk"))} />,
  ];

  const grades = data.grade_distribution.items;

  return shell(
    <>
      {/* ---- header: when the numbers are from, and the way to the sections ---- */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white px-3 py-2 text-sm text-gray-900 shadow-lg">
        <p className="text-sm">{date ? t("asOf", { date }) : ""}</p>
        <nav className="flex gap-4 text-sm font-medium" aria-label={t("title")}>
          <a href="#overview" className="underline-offset-2 hover:underline">{t("jumpOverview")}</a>
          <a href="#attention" className="underline-offset-2 hover:underline">{t("jumpAttention")}</a>
        </nav>
      </div>

      {/* ---- the one-sentence summary ---- */}
      {data.headline && (
        <div className="flex items-start gap-3 rounded-2xl bg-white p-4 text-gray-900 shadow-lg" role="status">
          {data.headline.all_clear ? (
            <FaCheckCircle aria-hidden="true" className="mt-1 shrink-0 text-green-700" />
          ) : data.headline.needs_action ? (
            <FaExclamationTriangle aria-hidden="true" className="mt-1 shrink-0 text-amber-600" />
          ) : null}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-600">{t("hub.summary")}</p>
            <p className="text-lg font-semibold">{data.headline.text}</p>
          </div>
        </div>
      )}

      {/* ---- scope bar ---- */}
      <ScopeBar
        filters={filters}
        scope={scope}
        programme={programme}
        batch={batch}
        semester={semester}
        update={update}
        coverage={t("coverage", { withResults: nf.format(data.coverage.with_results), students: nf.format(data.coverage.students) })}
      />

      <div className={refreshing ? "opacity-70 transition-opacity" : "transition-opacity"} aria-busy={refreshing}>
        {failed === "error" && (
          <div className="mb-4 rounded-2xl bg-white p-3 text-sm text-gray-900 shadow-lg">
            {t("state.error")}{" "}
            <button type="button" onClick={() => setAttempt((n) => n + 1)} className="font-medium text-blue-700 underline">
              {t("state.retry")}
            </button>
          </div>
        )}

        {/* ---- needs attention ---- */}
        <div className="mb-5">
          <SectionTitle id="attention">{t("attention.title")}</SectionTitle>
          <ul className="mt-3 divide-y divide-gray-100 rounded-2xl bg-white shadow-lg">
            {attention.items.map((item) => (
              <li key={item.key} className="flex items-start gap-3 p-4 text-sm text-gray-900">
                <FaExclamationTriangle aria-hidden="true" className="mt-0.5 shrink-0 text-amber-600" />
                <span>
                  <span className="sr-only">{t("attention.title")}: </span>
                  {t(`attention.${item.key}`, {
                    count: nf.format(item.count),
                    of: item.of === undefined ? "-" : nf.format(item.of),
                    target: nf.format(rules.pass_target_percent),
                    names: (item.names || []).join(", "),
                  })}
                </span>
                {REPORT_PATHS[item.report] && (
                  <Link href={`${REPORT_PATHS[item.report]}${query}${ATTENTION_PARAM[item.key] ? `${query ? "&" : "?"}${ATTENTION_PARAM[item.key]}` : ""}`}
                    className="ml-auto shrink-0 font-medium text-blue-700 underline-offset-2 hover:underline">
                    {t("attention.view")}
                  </Link>
                )}
              </li>
            ))}
            {!attention.items.length && (
              <li className="flex items-center gap-3 p-4 text-sm text-gray-600">
                {attention.all_clear ? (
                  <>
                    <FaCheckCircle aria-hidden="true" className="shrink-0 text-green-700" />
                    {t("attention.allClear")}
                  </>
                ) : (
                  "-"
                )}
              </li>
            )}
          </ul>
        </div>

        {/* ---- overview tiles ---- */}
        <SectionTitle id="overview">{t("overview")}</SectionTitle>
        <h3 className="mb-2 mt-3 inline-block rounded-lg bg-white px-3 py-1 text-sm font-semibold text-gray-900 shadow">{t("groupReadiness")}</h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">{readiness}</div>
        <h3 className="mb-2 mt-5 inline-block rounded-lg bg-white px-3 py-1 text-sm font-semibold text-gray-900 shadow">{t("groupResults")}</h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">{results}</div>

        {/* ---- charts ---- */}
        {(() => {
          const ra = analysis;
          const ro = (key, vars) => t(`resultAnalysis.${key}`, vars);
          const failBars = ra ? ra.subjects.filter((x) => x.appeared !== null && x.appeared !== undefined)
            .map((x) => ({ name: x.name, failed: x.appeared - x.passed }))
            .sort((a, b) => b.failed - a.failed || a.name.localeCompare(b.name)).slice(0, 8) : [];
          const markBins = ra ? (ra.marks_distribution?.bins || []).map((b) => ({ ...b, label: `${b.from}-${b.to}` })) : [];
          // The weakest subjects: the lowest pass % anywhere in the row; a subject with no figure at all is left out.
          const lowest = (row) => Math.min(...row.cells.map((c) => (c.pass_pct === null || c.pass_pct === undefined ? 101 : c.pass_pct)));
          const heatRows = ra?.heatmap?.rows ? ra.heatmap.rows.filter((row) => lowest(row) <= 100)
            .sort((a, b) => lowest(a) - lowest(b)).slice(0, 6) : [];
          const analysisHref = `${REPORT_PATHS["result-analysis"]}${query}`;
          return (
            <>
              <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-12">
                <ChartCard className="lg:col-span-7" title={ro("chart.failCount")} height={Math.max(220, failBars.length * 34 + 40)}
                  note={ro("chart.failCountNote")} finding={ra?.findings?.fail_count}
                  empty={!failBars.length} emptyText={ra ? ro("empty") : t("state.loading")} viewLabel={t("chart.viewData")} hideLabel={t("chart.hideData")}
                  columns={[ro("col.subject"), ro("chart.failed")]} rows={failBars.map((b) => [b.name, nf.format(b.failed)])}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={failBars} layout="vertical" margin={{ top: 4, right: 40, bottom: 4, left: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e5e7eb" />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} />
                      <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 12 }} />
                      <Tooltip formatter={(v) => [nf.format(v), ro("chart.failed")]} />
                      <Bar dataKey="failed" fill={FAIL} isAnimationActive={false} minPointSize={2}>
                        <LabelList dataKey="failed" position="right" fontSize={12} />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </ChartCard>

                <ChartCard className="lg:col-span-5" title={ro("chart.marks")} note={ro("chart.marksNote")} finding={ra?.findings?.marks}
                  empty={!markBins.length} emptyText={ra ? ro("empty") : t("state.loading")}
                  viewLabel={t("chart.viewData")} hideLabel={t("chart.hideData")}
                  columns={[ro("chart.markRange"), ro("chart.passing"), ro("chart.failing")]}
                  rows={markBins.map((b) => [b.label, nf.format(b.passed), nf.format(b.failed)])}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={markBins} margin={{ top: 8, right: 8, bottom: 4, left: -8 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                      <XAxis dataKey="label" tick={{ fontSize: 10 }} interval={1} />
                      <YAxis allowDecimals={false} width={36} tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Bar dataKey="passed" name={ro("chart.passing")} stackId="m" fill={ANCHOR} isAnimationActive={false} />
                      <Bar dataKey="failed" name={ro("chart.failing")} stackId="m" fill={FAIL} isAnimationActive={false} />
                    </BarChart>
                  </ResponsiveContainer>
                </ChartCard>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
                {heatRows.length > 0 && (
                  <section className="min-w-0 rounded-2xl bg-white p-4 shadow-lg lg:col-span-7" aria-labelledby="weakest-title">
                    <h3 id="weakest-title" className="text-base font-semibold text-gray-900">{t("hub.weakest")}</h3>
                    <p className="mb-3 mt-1 text-xs text-gray-600">{t("hub.weakestNote")}</p>
                    <Heatmap semesters={ra.heatmap.semesters} rows={heatRows} semesterLabel={t("filters.semester")}
                      hiddenLabel="<10" nf={nf} title={t("hub.weakest")} />
                    <Link href={`${analysisHref}${query ? "&" : "?"}view=subjects`}
                      className="mt-2 inline-block text-sm font-medium text-blue-700 underline-offset-2 hover:underline">{t("hub.openAnalysis")}</Link>
                  </section>
                )}
                <ChartCard className={heatRows.length > 0 ? "lg:col-span-5" : "lg:col-span-12"} title={t("chart.grades")} finding={data.findings?.grades}
                  note={data.grade_distribution.semester ? t("chart.gradesSemester", { n: data.grade_distribution.semester }) : undefined}
                  empty={!grades.length} emptyText={t("chart.empty")} viewLabel={t("chart.viewData")} hideLabel={t("chart.hideData")}
                  columns={[t("chart.grade"), t("chart.students"), t("chart.share")]}
                  rows={grades.map((g) => [g.grade, nf.format(g.count), pct(g.percent ?? 0)])}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={grades} margin={{ top: 18, right: 8, bottom: 4, left: -8 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                      <XAxis dataKey="grade" tick={{ fontSize: 12 }} />
                      <YAxis allowDecimals={false} width={36} tick={{ fontSize: 12 }} />
                      <Tooltip formatter={(v) => [nf.format(v), t("chart.students")]} />
                      <Bar dataKey="count" isAnimationActive={false}>
                        {grades.map((g) => <Cell key={g.grade} fill={gradeFill(g.grade, grades.map((x) => x.grade), rules.fail_grades)} />)}
                        <LabelList dataKey="count" position="top" fontSize={12} />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </ChartCard>
              </div>
            </>
          );
        })()}

        {/* ---- the reports that exist ---- */}
        <div className="mt-5">
          <SectionTitle id="catalogue">{t("catalogue.title")}</SectionTitle>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <CatalogueCard
              compact
              step={1}
              href={`${REPORT_PATHS["data-check"]}${query}`}
              name={t("catalogue.dataCheckName")}
              question={t("catalogue.dataCheckQuestion")}
              status={
                tiles.data_checks.value === null
                  ? { tone: "none", text: t("catalogue.statusNone") }
                  : tiles.data_checks.value + (tiles.evaluation.pending || 0) > 0
                    ? { tone: "fix", text: t("catalogue.statusFix", { n: nf.format(tiles.data_checks.value + (tiles.evaluation.pending || 0)) }) }
                    : { tone: "ok", text: t("catalogue.statusClear") }
              }
              meta={[t("catalogue.forAdmin"), t("catalogue.aggregates")]}
            />
            <CatalogueCard
              compact
              step={2}
              href={`${REPORT_PATHS["result-analysis"]}${query}`}
              name={t("catalogue.resultAnalysisName")}
              question={t("catalogue.resultAnalysisQuestion")}
              status={
                tiles.pass_percent.value === null
                  ? { tone: "none", text: t("catalogue.statusNone") }
                  : { tone: "info", text: `${t("tile.passPercent")} ${pct(tiles.pass_percent.value)}` }
              }
              meta={[t("catalogue.forAdmin"), t("catalogue.aggregates")]}
            />
            <CatalogueCard
              compact
              step={3}
              href={`${REPORT_PATHS["backlog-at-risk"]}${query}`}
              name={t("backlog.title", { label: data.labels?.backlog || "Backlog" })}
              question={t("catalogue.backlogQuestion")}
              status={
                tiles.backlogs.value === null
                  ? { tone: "none", text: t("catalogue.statusNone") }
                  : { tone: tiles.at_risk.value > 0 ? "fix" : "ok", text: tiles.at_risk.value > 0
                      ? t("catalogue.statusFollow", { n: nf.format(tiles.at_risk.value) }) : t("catalogue.statusClear") }
              }
              meta={[t("catalogue.forAdmin"), t("catalogue.names")]}
            />
            <CatalogueCard
              compact
              step={4}
              href={`${REPORT_PATHS.attainment}${query}`}
              name={t("catalogue.attainmentName")}
              question={t("catalogue.attainmentQuestion")}
              status={{ tone: "info", text: t("catalogue.statusCompute") }}
              meta={[t("catalogue.forAdmin"), t("catalogue.aggregates")]}
            />
            <CatalogueCard
              compact
              step={5}
              href={`${REPORT_PATHS.board}${query}`}
              name={t("catalogue.boardName")}
              question={t("catalogue.boardQuestion")}
              status={
                tiles.evaluation.value === null
                  ? { tone: "none", text: t("catalogue.statusNone") }
                  : tiles.evaluation.pending > 0
                    ? { tone: "fix", text: t("catalogue.statusFix", { n: nf.format(tiles.evaluation.pending) }) }
                    : { tone: "ok", text: t("catalogue.statusClear") }
              }
              meta={[t("catalogue.forAdmin"), t("catalogue.aggregates")]}
            />
            <CatalogueCard
              compact
              step={6}
              href={`${REPORT_PATHS.packs}${query}`}
              name={t("catalogue.packsName")}
              question={t("catalogue.packsQuestion")}
              status={{ tone: "info", text: t("catalogue.statusCompute") }}
              meta={[t("catalogue.forAdmin"), t("catalogue.aggregates")]}
            />
            <CatalogueCard
              compact
              step={7}
              href={`${REPORT_PATHS.scorecard}${query}`}
              name={t("catalogue.scorecardName")}
              question={t("catalogue.scorecardQuestion")}
              status={{ tone: "info", text: t("catalogue.statusCompute") }}
              meta={[t("catalogue.forAdmin"), t("catalogue.aggregates")]}
            />
            <CatalogueCard
              compact
              step={8}
              href={`${REPORT_PATHS.digest}${query}`}
              name={t("catalogue.digestName")}
              question={t("catalogue.digestQuestion")}
              status={{ tone: "info", text: t("catalogue.statusCompute") }}
              meta={[t("catalogue.forAdmin"), t("catalogue.aggregates")]}
            />
          </div>
        </div>

        {/* ---- how the numbers are worked out ---- */}
        <details className="mt-5 rounded-2xl bg-white p-4 text-sm text-gray-700 shadow-lg">
          <summary className="cursor-pointer font-semibold text-gray-900">{t("definitions.title")}</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>{t("definitions.pass")}</li>
            <li>{t("definitions.cgpa")}</li>
            <li>{t("definitions.backlogs", { grades: rules.fail_grades.join("/") })}</li>
            <li>{t("definitions.atRisk", { papers: rules.at_risk_failed_papers, cgpa: nf.format(rules.at_risk_min_cgpa) })}</li>
            <li>{t("definitions.stale")}</li>
          </ul>
        </details>
      </div>
    </>
  );
}

export default function ReportsPage() {
  // useSearchParams needs a Suspense boundary above it.
  return (
    <Suspense fallback={null}>
      <ReportsHome />
    </Suspense>
  );
}
