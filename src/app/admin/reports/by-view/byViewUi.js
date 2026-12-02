"use client";

// Shared pieces of the six "Outcome Attainment by View" pages: the scope in the address, cascading filters, the page shell with
// CSV / PDF downloads and warnings, a table and a percent chart. Every page shows a chart, a data table and both downloads.
// A number the app cannot work out is shown as "-", never as 0.

import { useContext, useEffect, useMemo, useState } from "react";
import axios from "axios";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Bar, BarChart, CartesianGrid, LabelList, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { AuthContext } from "@/app/AuthContext";
import { COLLEGE, instituteTypeOf } from "@/institute/instituteKind";
import Navbar from "@/components/ui/Navbar";
import { ANCHOR, ChartCard, Skeleton } from "../reportsUi";
import { useDownload } from "../scope";

const API = "/api/reports/by-view";
const KEYS = ["programme", "batch", "semester", "course", "section"];
const PALETTE = [ANCHOR, "#b45309", "#047857", "#6d28d9", "#0e7490", "#be185d"]; // each passes contrast on white

// Which scope each view sends, which one it cannot work without, and which filters it shows.
const SENDS = {
  student: ["course", "section"], section: ["course"], course: ["course"],
  program: ["programme", "batch", "semester"], batch: ["programme", "semester"], average: ["programme", "batch", "semester"],
};
const NEEDS = { student: "course", section: "course", course: "course", program: "programme", batch: "programme", average: "programme" };
const SHOWS = {
  student: KEYS, section: KEYS.slice(0, 4), course: KEYS.slice(0, 4),
  program: KEYS.slice(0, 3), batch: ["programme", "semester"], average: KEYS.slice(0, 3),
};

export const pct = (nf, value) => (value === null || value === undefined ? "-" : `${nf.format(value)}%`);
export const dash = (value) => (value === null || value === undefined || value === "" ? "-" : value);
export const useNf = () => {
  const locale = useLocale();
  return useMemo(() => new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }), [locale]);
};

// ---- the scope, kept in the address so a link or a refresh shows the same report ----------------------------------------

export function useViewScope() {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const scope = Object.fromEntries(KEYS.map((key) => [key, search.get(key) || ""]));
  const update = (changes) => {
    const next = new URLSearchParams(search.toString());
    Object.entries(changes).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)));
    const text = next.toString();
    router.replace(text ? `${pathname}?${text}` : pathname, { scroll: false });
  };
  return { ...scope, update };
}

// Cascade: only batches of the programme, only semesters and courses that exist there, only the course's own sections.
// A choice that is no longer valid after a change is cleared.
export function cascade(filters, scope) {
  const out = { ...scope };
  const batches = filters.batches.filter((b) => !out.programme || b.programme_id === out.programme);
  if (out.batch && !batches.some((b) => b.id === out.batch)) out.batch = "";
  const inBatch = filters.courses.filter((c) => (!out.programme || c.programme_id === out.programme) && (!out.batch || c.batch_id === out.batch));
  const semesters = [...new Set(inBatch.map((c) => c.semester).filter(Boolean))].sort((a, b) => a - b);
  if (out.semester && !semesters.includes(Number(out.semester))) out.semester = "";
  const courses = inBatch.filter((c) => !out.semester || c.semester === Number(out.semester));
  if (out.course && !courses.some((c) => c.id === out.course)) out.course = "";
  const sections = courses.find((c) => c.id === out.course)?.sections || [];
  if (out.section && !sections.includes(out.section)) out.section = "";
  return { chosen: out, batches, semesters, courses, sections };
}

// ---- loading -----------------------------------------------------------------------------------------------------------

export function useJson(path, params, enabled = true) {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const key = JSON.stringify(params);

  useEffect(() => {
    if (!enabled) return undefined;
    let cancelled = false;
    setRefreshing(true);
    setFailed(null);
    axios
      .get(path, { params: JSON.parse(key), withCredentials: true })
      .then((res) => !cancelled && setData(res.data))
      .catch((err) => !cancelled && setFailed(err?.response?.status === 403 ? "college" : "error"))
      .finally(() => !cancelled && setRefreshing(false));
    return () => {
      cancelled = true;
    };
  }, [enabled, path, key, attempt]);

  return { data, failed, refreshing, retry: () => setAttempt((n) => n + 1) };
}

// ---- filters -----------------------------------------------------------------------------------------------------------

const selectClass =
  "mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-700";

export function FilterBar({ filters, scope, show }) {
  const t = useTranslations("byView.filters");
  const { chosen, batches, semesters, courses, sections } = cascade(filters, scope);
  const options = {
    programme: filters.programmes.map((p) => [p.id, p.name]),
    batch: batches.map((b) => [b.id, b.name]),
    semester: semesters.map((n) => [String(n), `${t("semester")} ${n}`]),
    course: courses.map((c) => [c.id, c.code ? `${c.name} (${c.code})` : c.name]),
    section: sections.map((s) => [s, s]),
  };
  // One programme, nothing chosen: choose it, so a single-programme college lands straight on its report.
  useEffect(() => {
    if (!scope.programme && filters.programmes.length === 1) scope.update({ programme: filters.programmes[0].id });
  }, [filters.programmes, scope.programme]); // eslint-disable-line react-hooks/exhaustive-deps

  const change = (key, value) => {
    const { chosen: next } = cascade(filters, { ...chosen, [key]: value });
    scope.update(Object.fromEntries(KEYS.map((k) => [k, next[k]])));
  };
  return (
    <section className="rounded-2xl bg-white p-4 shadow-lg" aria-label={t("programme")}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {show.map((key) => (
          <label key={key} className="text-sm font-medium text-gray-700">
            {t(key)}
            <select className={selectClass} value={scope[key]} onChange={(e) => change(key, e.target.value)}>
              <option value="">{key === "programme" || key === "course" ? t("choose") : t("all")}</option>
              {options[key].map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
        ))}
      </div>
      {KEYS.some((k) => scope[k]) && (
        <button type="button" onClick={() => scope.update(Object.fromEntries(KEYS.map((k) => [k, ""])))}
          className="mt-3 rounded px-1 text-sm font-medium text-blue-700 underline-offset-2 hover:underline">
          {t("reset")}
        </button>
      )}
    </section>
  );
}

// ---- warnings ------------------------------------------------------------------------------------------------------------

function Warnings({ data }) {
  const t = useTranslations("byView.warn");
  const courses = data.courses || [data];
  const unmatched = courses.reduce((n, c) => n + (c.unmatched_students?.length || 0), 0);
  const duplicates = courses.reduce((n, c) => n + (c.duplicate_answers?.length || 0), 0);
  const notes = courses.filter((c) => ["pending_review", "no_data", "no_matrix"].includes(c.status)).map((c) => t(c.status, { name: c.name }));
  if (unmatched) notes.push(t("unmatched", { n: unmatched }));
  if (duplicates) notes.push(t("duplicates", { n: duplicates }));
  if (!notes.length) return null;
  return (
    <section role="status" className="rounded-2xl bg-white p-4 text-sm text-gray-900 shadow-lg">
      <h2 className="font-semibold">{t("title")}</h2>
      <ul className="mt-1 list-disc space-y-1 pl-5 text-gray-700">
        {notes.map((n) => <li key={n}>{n}</li>)}
      </ul>
    </section>
  );
}

// ---- the page shell ----------------------------------------------------------------------------------------------------------

export function ViewShell({ view, definitions, children }) {
  const t = useTranslations("byView");
  const locale = useLocale();
  const nf = useNf();
  const { user } = useContext(AuthContext);
  const scope = useViewScope();
  const isCollege = instituteTypeOf(user) === COLLEGE;
  const params = Object.fromEntries(SENDS[view].filter((k) => scope[k]).map((k) => [k, scope[k]]));
  const ready = Boolean(scope[NEEDS[view]]);
  const filters = useJson(`${API}/filters`, {}, isCollege);
  const report = useJson(`${API}/${view}`, params, isCollege && ready);
  const { busy, failed: exportFailed, run } = useDownload();
  const download = (format) => run(format, `${API}/export/${view}`, { format, ...params }, `by-view-${view}.${format}`);
  const showing = ready && report.data;

  const shell = (body) => (
    <div className="min-h-screen" style={{ backgroundColor: user?.color || "#ff7f10" }}>
      <Navbar title={t(`views.${view}.name`)} />
      <div className="mx-auto max-w-7xl space-y-5 p-4 sm:p-6">{body}</div>
    </div>
  );
  const message = (text, retry) => (
    <div className="rounded-2xl bg-white p-8 text-center shadow-lg" role="status">
      <p className="font-semibold text-gray-900">{text}</p>
      {retry && <button type="button" onClick={retry} className="mt-3 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800">{t("state.retry")}</button>}
    </div>
  );

  if (!isCollege || filters.failed === "college" || report.failed === "college") return shell(message(t("state.collegeOnly")));
  if (filters.failed === "error" && !filters.data) return shell(message(t("state.error"), filters.retry));
  if (!filters.data) {
    return shell(<div role="status" aria-live="polite"><span className="sr-only">{t("state.loading")}</span><Skeleton className="h-28" /><Skeleton className="mt-4 h-72" /></div>);
  }

  const button = "rounded-lg bg-white px-4 py-2 font-semibold text-gray-900 shadow hover:bg-gray-100 disabled:opacity-60";
  return shell(
    <>
      <div className="text-white">
        <nav aria-label="breadcrumb" className="text-sm">
          <Link href="/admin/reports/by-view" className="underline-offset-2 hover:underline">{t("title")}</Link>
          <span aria-hidden="true"> › </span>
          <span aria-current="page">{t(`views.${view}.name`)}</span>
        </nav>
        <h1 className="mt-1 text-2xl font-bold">{t(`views.${view}.name`)}</h1>
        <p className="text-sm text-white/90">{t(`views.${view}.question`)}</p>
      </div>

      {filters.data.courses.length === 0 ? message(t("state.noFilters")) : (
        <>
          <FilterBar filters={filters.data} scope={scope} show={SHOWS[view]} />
          <div className="flex flex-wrap items-center justify-end gap-3 text-sm text-white">
            <span>{t("export.note")}</span>
            <button type="button" className={button} disabled={busy !== "" || !showing} onClick={() => download("csv")}>
              {busy === "csv" ? t("export.busy") : t("export.csv")}
            </button>
            <button type="button" className={button} disabled={busy !== "" || !showing} onClick={() => download("pdf")}>
              {busy === "pdf" ? t("export.busy") : t("export.pdf")}
            </button>
          </div>
          {exportFailed && <p role="alert" className="rounded-2xl bg-white p-3 text-sm text-red-700 shadow-lg">{t("export.failed")}</p>}

          {!ready ? message(t(`need.${NEEDS[view]}`)) : report.failed === "error" && !report.data ? message(t("state.error"), report.retry) : !report.data ? (
            <div role="status" aria-live="polite"><span className="sr-only">{t("state.loading")}</span><Skeleton className="h-72" /></div>
          ) : (
            <div className={`space-y-4 transition-opacity ${report.refreshing ? "opacity-70" : ""}`} aria-busy={report.refreshing}>
              {report.failed === "error" && (
                <div className="rounded-2xl bg-white p-3 text-sm text-gray-900 shadow-lg">
                  {t("state.error")} <button type="button" onClick={report.retry} className="font-medium text-blue-700 underline">{t("state.retry")}</button>
                </div>
              )}
              {report.data.weights && (
                <p className="text-sm text-white/90">
                  {t("weights", { direct: nf.format(report.data.weights.direct_weight), indirect: nf.format(report.data.weights.indirect_weight),
                    source: t(`source.${report.data.weights.source}`) })}
                </p>
              )}
              <Warnings data={report.data} />
              {children({ data: report.data, nf, t })}
              <details className="rounded-2xl bg-white p-4 text-sm text-gray-700 shadow-lg">
                <summary className="cursor-pointer font-semibold text-gray-900">{t("definitions.title")}</summary>
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  {definitions.map((key) => <li key={key}>{t(`definitions.${key}`)}</li>)}
                </ul>
              </details>
              <p className="text-xs text-white/90">
                {new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(report.data.generated_at))}
              </p>
            </div>
          )}
        </>
      )}
    </>,
  );
}

// ---- table, chart, cells ----------------------------------------------------------------------------------------------------

export function Panel({ title, note, children }) {
  return (
    <section className="rounded-2xl bg-white p-4 shadow-lg">
      {title && <h2 className="text-base font-semibold text-gray-900">{title}</h2>}
      {note && <p className="mt-1 text-xs text-gray-500">{note}</p>}
      <div className="mt-3 overflow-x-auto">{children}</div>
    </section>
  );
}

// `rows` are arrays of cells (text or elements); the first column is the row header; `numeric` columns are right-aligned.
export function DataTable({ columns, rows, numeric = [], empty }) {
  if (!rows.length) return <p className="text-sm text-gray-500">{empty}</p>;
  return (
    <table className="w-full min-w-[560px] text-sm">
      <thead>
        <tr className="border-b border-gray-200 text-left text-gray-600">
          {columns.map((c, i) => (
            <th key={`${c}-${i}`} scope="col" className={`whitespace-nowrap py-2 pr-3 font-semibold ${numeric.includes(i) ? "text-right" : ""}`}>{c}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, r) => (
          <tr key={r} className="border-b border-gray-100 align-top">
            {row.map((cell, i) => i === 0 ? (
              <th key={i} scope="row" className="py-2 pr-3 text-left font-medium text-gray-900">{cell}</th>
            ) : (
              <td key={i} className={`py-2 pr-3 text-gray-800 ${numeric.includes(i) ? "text-right tabular-nums" : ""}`}>{cell}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// A PO value: the percent, and the 0-3 level beneath it. The colour is never the only cue.
export function PoCell({ value, nf }) {
  if (!value || value.percent === null || value.percent === undefined) return <span className="text-gray-400">-</span>;
  return (
    <span className="tabular-nums">
      <span className="font-medium text-gray-900">{nf.format(value.percent)}%</span>
      {value.level !== undefined && value.level !== null && <span className="block text-xs text-gray-600">{nf.format(value.level)}</span>}
    </span>
  );
}

const RESULT_TONE = { true: "text-green-800", false: "text-red-700", null: "text-gray-600" };
export function ResultText({ passed, t }) {
  return <span className={`font-medium ${RESULT_TONE[String(passed)]}`}>{t(`result.${passed === true ? "passed" : passed === false ? "failed" : "unknown"}`)}</span>;
}

// Bars of percentages 0-100, one group per row and one bar per series, with the same numbers in a table underneath.
export function PercentChart({ title, rows, series, nf, t, note }) {
  const data = rows.filter((r) => series.some((s) => r[s.key] !== null && r[s.key] !== undefined));
  const single = series.length === 1;
  return (
    <ChartCard title={title} note={note} empty={!data.length} emptyText={t("empty")} viewLabel={t("chart.viewData")} hideLabel={t("chart.hideData")}
      columns={[t("chart.percent"), ...series.map((s) => s.label)]}
      rows={data.map((r) => [r.name, ...series.map((s) => pct(nf, r[s.key]))])} height={280}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 20, right: 8, bottom: 4, left: -8 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
          <XAxis dataKey="name" tick={{ fontSize: 12 }} />
          <YAxis domain={[0, 100]} tickFormatter={(v) => `${v}%`} width={44} tick={{ fontSize: 12 }} />
          <Tooltip formatter={(v, name) => [pct(nf, v), name]} />
          {!single && <Legend />}
          {series.map((s, i) => (
            <Bar key={s.key} dataKey={s.key} name={s.label} fill={PALETTE[i % PALETTE.length]} isAnimationActive={false}>
              {single && <LabelList dataKey={s.key} position="top" formatter={(v) => `${nf.format(v)}%`} fontSize={12} />}
            </Bar>
          ))}
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

export function SummaryStrip({ items }) {
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {items.map(([label, value]) => (
        <div key={label} className="rounded-2xl bg-white p-4 shadow-lg">
          <p className="text-sm font-medium text-gray-600">{label}</p>
          <p className={`mt-1 text-3xl font-bold ${value === null || value === undefined ? "text-gray-400" : "text-gray-900"}`}>{dash(value)}</p>
        </div>
      ))}
    </div>
  );
}

// Mean PO % per PO code over rows that carry `po`, as chart rows with one series "value".
export function meanPo(rows, poCodes) {
  return poCodes.map((code) => {
    const values = rows.map((r) => r.po?.[code]?.percent).filter((v) => v !== null && v !== undefined);
    return { name: code, value: values.length ? Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 100) / 100 : null };
  });
}
