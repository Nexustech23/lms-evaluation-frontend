"use client";

// Evaluation board: where are the answer sheets stuck? A row per stage with how many sheets are in it and how long the open ones
// have waited, then the same by course. No student and no faculty member is named; owners are roles, and the wording is
// blame-free. Ageing is approximate (a re-grade resets the evaluated time), and the limits are a starting point.

import { Suspense, useContext, useMemo } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";

import { AuthContext } from "@/app/AuthContext";
import { COLLEGE, instituteTypeOf } from "@/institute/instituteKind";
import Navbar from "@/components/ui/Navbar";
import { ANCHOR, Skeleton, Tile } from "../reportsUi";
import { ScopeBar, useReportData, useScope } from "../scope";

const dash = (value) => (value === null || value === undefined || value === "" ? "-" : value);

function Board() {
  const t = useTranslations("reports");
  const b = useTranslations("reports.board");
  const locale = useLocale();
  const { user } = useContext(AuthContext);
  const scope = useScope();
  const isCollege = instituteTypeOf(user) === COLLEGE;
  const { data, failed, refreshing, retry } = useReportData("/api/reports/board", scope, isCollege);
  const nf = useMemo(() => new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }), [locale]);

  const shell = (children) => (
    <div className="min-h-screen" style={{ backgroundColor: user?.color || "#ff7f10" }}>
      <Navbar title={t("catalogue.boardName")} />
      <div className="mx-auto max-w-7xl space-y-5 p-4 sm:p-6">{children}</div>
    </div>
  );
  const message = (text, withRetry) => (
    <div className="rounded-2xl bg-white p-8 text-center shadow-lg">
      <p className="font-semibold text-gray-900">{text}</p>
      {withRetry && (
        <button type="button" onClick={retry} className="mt-3 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800">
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
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
        <Skeleton className="mt-4 h-60" />
      </div>
    );
  }

  const date = data.as_of ? new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(data.as_of)) : null;
  const biggest = Math.max(1, ...data.stages.map((s) => s.count));
  const days = (n) => (n === null || n === undefined ? "-" : b("days", { n: nf.format(n) }));

  return shell(
    <>
      <div className="rounded-2xl bg-white px-4 py-3 text-gray-900 shadow-lg">
        <nav aria-label="breadcrumb" className="text-sm">
          <Link href={`/admin/reports${scope.query}`} className="underline-offset-2 hover:underline">{t("title")}</Link>
          <span aria-hidden="true"> › </span>
          <span aria-current="page">{t("catalogue.boardName")}</span>
        </nav>
        <h1 className="mt-1 text-2xl font-bold">{t("catalogue.boardName")}</h1>
        <p className="text-sm text-gray-700">{t("catalogue.boardQuestion")}</p>
        <p className="mt-1 text-sm text-gray-700">{date ? t("asOf", { date }) : t("noDate")}</p>
      </div>

      <ScopeBar filters={data.filters} scope={data.scope} programme={scope.programme} batch={scope.batch}
        semester={scope.semester} update={scope.update} />

      <div className={refreshing ? "opacity-70 transition-opacity" : "transition-opacity"} aria-busy={refreshing}>
        {failed === "error" && (
          <div className="mb-4 rounded-2xl bg-white p-3 text-sm text-gray-900 shadow-lg">
            {t("state.error")} <button type="button" onClick={retry} className="font-medium text-blue-700 underline">{t("state.retry")}</button>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Tile label={b("tile.total")} value={data.total ? nf.format(data.total) : null} reason={b("noSheets")} />
          <Tile label={b("tile.open")} value={data.total ? nf.format(data.open) : null} reason={b("noSheets")} />
          <Tile label={b("tile.done")} value={data.total ? nf.format(data.total - data.open) : null} reason={b("noSheets")} />
        </div>

        <p className="mt-4 rounded-2xl bg-white p-4 text-sm font-medium text-gray-900 shadow-lg">{data.headline}</p>

        {/* ---- the stages ---- */}
        <section className="mt-4 rounded-2xl bg-white p-4 shadow-lg" aria-labelledby="stages-title">
          <h2 id="stages-title" className="text-base font-semibold text-gray-900">{b("stages")}</h2>
          <div className="mt-3 overflow-x-auto" tabIndex={0} role="region" aria-label={b("stages")}>
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-left text-gray-600">
                  <th scope="col" className="py-2 pr-3 font-semibold">{b("col.stage")}</th>
                  <th scope="col" className="py-2 pr-3 text-right font-semibold">{b("col.sheets")}</th>
                  <th scope="col" className="py-2 pr-3 font-semibold">{b("col.share")}</th>
                  {data.rules.buckets.map((label) => (
                    <th key={label} scope="col" className="py-2 pr-3 text-right font-semibold">{label}</th>
                  ))}
                  <th scope="col" className="py-2 pr-3 text-right font-semibold">{b("col.oldest")}</th>
                  <th scope="col" className="py-2 pr-3 font-semibold">{b("col.owner")}</th>
                </tr>
              </thead>
              <tbody>
                {data.stages.map((s) => (
                  <tr key={s.key} className="border-b border-gray-100 align-top">
                    <th scope="row" className="py-2 pr-3 text-left font-medium text-gray-900">
                      {s.label}
                      {s.next_action && <span className="mt-0.5 block text-xs font-normal text-gray-600">{s.next_action}</span>}
                    </th>
                    <td className="py-2 pr-3 text-right tabular-nums">{nf.format(s.count)}</td>
                    <td className="py-2 pr-3">
                      <div className="h-2 w-28 rounded-full bg-gray-200" role="presentation">
                        <div className="h-2 rounded-full" style={{ width: `${Math.round((s.count / biggest) * 100)}%`, backgroundColor: ANCHOR }} />
                      </div>
                    </td>
                    {data.rules.buckets.map((label, i) => (
                      <td key={label} className="py-2 pr-3 text-right tabular-nums">
                        {s.buckets ? nf.format(s.buckets[i].count) : "-"}
                      </td>
                    ))}
                    <td className="py-2 pr-3 text-right tabular-nums">
                      {s.open ? days(s.oldest_days) : "-"}
                      {s.open && s.age_unknown > 0 && (
                        <span className="block text-xs text-gray-500">{b("ageUnknown", { n: nf.format(s.age_unknown) })}</span>
                      )}
                    </td>
                    <td className="py-2 pr-3 text-gray-700">{dash(s.owner_role)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-gray-500">{b("approx")}</p>
        </section>

        {/* ---- by course ---- */}
        {data.courses.total > 0 && (
          <section className="mt-4 rounded-2xl bg-white p-4 shadow-lg" aria-labelledby="courses-title">
            <h2 id="courses-title" className="text-base font-semibold text-gray-900">{b("courses")} ({nf.format(data.courses.total)})</h2>
            <div className="mt-3 overflow-x-auto" tabIndex={0} role="region" aria-label={b("courses")}>
              <table className="w-full min-w-[480px] text-sm">
                <thead>
                  <tr className="border-b border-gray-200 text-left text-gray-600">
                    <th scope="col" className="py-2 pr-3 font-semibold">{b("col.course")}</th>
                    <th scope="col" className="py-2 pr-3 text-right font-semibold">{b("col.uploaded")}</th>
                    <th scope="col" className="py-2 pr-3 text-right font-semibold">{b("col.waiting")}</th>
                    <th scope="col" className="py-2 pr-3 text-right font-semibold">{b("col.sheets")}</th>
                    <th scope="col" className="py-2 pr-3 text-right font-semibold">{b("col.oldest")}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.courses.items.map((c) => (
                    <tr key={c.name} className="border-b border-gray-100">
                      <th scope="row" className="py-2 pr-3 text-left font-medium text-gray-900">{dash(c.name)}</th>
                      <td className="py-2 pr-3 text-right tabular-nums">{nf.format(c.uploaded)}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{nf.format(c.waiting_review)}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{nf.format(c.sheets)}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{days(c.oldest_days)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {data.courses.truncated && (
              <p className="mt-2 text-xs text-gray-500">{b("truncated", { shown: nf.format(data.courses.items.length), total: nf.format(data.courses.total) })}</p>
            )}
          </section>
        )}

        <details className="mt-4 rounded-2xl bg-white p-4 text-sm text-gray-700 shadow-lg">
          <summary className="cursor-pointer font-semibold text-gray-900">{b("definitions.title")}</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>{b("definitions.stages")}</li>
            <li>{b("definitions.ageing")}</li>
            <li>{b("definitions.limits")}</li>
            <li>{b("definitions.names")}</li>
          </ul>
        </details>
      </div>
    </>
  );
}

export default function EvaluationBoardPage() {
  // useSearchParams needs a Suspense boundary above it.
  return (
    <Suspense fallback={null}>
      <Board />
    </Suspense>
  );
}
