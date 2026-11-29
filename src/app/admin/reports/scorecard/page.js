"use client";

// Committee scorecard: six measures, each with its target, a status in words (never colour alone), how much data stands behind it
// and, for pass %, an honest comparison with the previous semester. Below it, the institute sets its own targets: none is pre-filled.
// All sentences come from the server (fixed templates, no AI). No student is named.

import { Suspense, useCallback, useContext, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import axios from "axios";
import { useLocale, useTranslations } from "next-intl";

import { AuthContext } from "@/app/AuthContext";
import { COLLEGE, instituteTypeOf } from "@/institute/instituteKind";
import Navbar from "@/components/ui/Navbar";
import { Skeleton } from "../reportsUi";
import { ScopeBar, scopeParams, useDownload, useReportData, useScope } from "../scope";

const fieldClass =
  "rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-700";
const dash = (value) => (value === null || value === undefined || value === "" ? "-" : value);

function Panel({ id, title, children }) {
  return (
    <section className="rounded-2xl bg-white p-4 shadow-lg" aria-labelledby={id}>
      <h2 id={id} className="text-base font-semibold text-gray-900">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function TargetRow({ measure, current, onSaved, t, locale }) {
  const [value, setValue] = useState(current ? String(current.value) : "");
  const [review, setReview] = useState(current?.review_by ? current.review_by.slice(0, 10) : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const day = (iso) => (iso ? new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date(iso)) : "-");

  const save = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      await axios.put(`/api/reports/targets/${measure.key}`, { value: Number(value), review_by: review || null }, { withCredentials: true });
      setSaved(true);
      onSaved();
    } catch (err) {
      setError(err?.response?.data?.detail || t("targets.failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="border-b border-gray-100 py-3 last:border-0">
      <form onSubmit={save} className="flex flex-wrap items-end gap-3">
        <div className="min-w-[14rem] flex-1">
          <p className="text-sm font-medium text-gray-900">{measure.label}</p>
          <p className="text-xs text-gray-600">
            {measure.direction === "at_most" ? t("targets.atMost") : t("targets.atLeast")} · {measure.definition}
          </p>
          <p className="mt-0.5 text-xs text-gray-600">
            {current
              ? t("targets.current", { value: current.value, by: dash(current.set_by), date: day(current.set_at), review: day(current.review_by) })
              : t("targets.none")}
            {current?.review_due && <span className="ml-1 font-semibold text-amber-800">{t("targets.reviewDue")}</span>}
          </p>
        </div>
        <label className="block text-xs font-medium text-gray-700">
          {t("targets.valueLabel")}
          <input type="number" min="0" max="100" step="0.1" required value={value} onChange={(e) => setValue(e.target.value)}
            className={`mt-1 block w-28 ${fieldClass}`} />
        </label>
        <label className="block text-xs font-medium text-gray-700">
          {t("targets.reviewLabel")}
          <input type="date" value={review} onChange={(e) => setReview(e.target.value)} className={`mt-1 block ${fieldClass}`} />
        </label>
        <button type="submit" disabled={busy}
          className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60">
          {busy ? t("targets.busy") : t("targets.save")}
        </button>
      </form>
      {error && <p role="alert" className="mt-2 text-sm text-red-800">{error}</p>}
      {saved && <p role="status" className="mt-2 text-sm text-green-900">{t("targets.saved")}</p>}
    </li>
  );
}

function Scorecard() {
  const t = useTranslations("reports");
  const s = useTranslations("reports.scorecard");
  const locale = useLocale();
  const { user } = useContext(AuthContext);
  const scope = useScope();
  const isCollege = instituteTypeOf(user) === COLLEGE;
  const { data, failed, refreshing, retry } = useReportData("/api/reports/scorecard", scope, isCollege);
  const { busy, failed: pdfFailed, run } = useDownload();
  const nf = useMemo(() => new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }), [locale]);

  const [targets, setTargets] = useState(null);
  const loadTargets = useCallback(() => {
    axios.get("/api/reports/targets", { withCredentials: true }).then((res) => setTargets(res.data)).catch(() => setTargets(false));
  }, []);
  useEffect(() => {
    if (isCollege) loadTargets();
  }, [isCollege, loadTargets]);

  const shell = (children) => (
    <div className="min-h-screen" style={{ backgroundColor: user?.color || "#ff7f10" }}>
      <Navbar title={t("catalogue.scorecardName")} />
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
        <Skeleton className="h-20" />
        <Skeleton className="mt-4 h-72" />
      </div>,
    );
  }

  const date = data.as_of ? new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(data.as_of)) : null;
  const changeText = (m) => {
    const c = m.change;
    if (!c || !["clear_rise", "clear_fall", "no_clear_change"].includes(c.kind)) return null;
    return `${s(`change.${c.kind}`)}: ${c.delta_points > 0 ? "+" : ""}${nf.format(c.delta_points)} ${s("change.points")} (${s("change.now", { a: nf.format(m.counted), b: nf.format(m.of) })}; ${s("change.before", { a: c.previous_passed, b: c.previous_n })})`;
  };
  const targetText = (m) =>
    m.target ? `${m.direction === "at_most" ? s("atMost") : s("atLeast")} ${nf.format(m.target.value)}%` : s("targetNotSet");

  return shell(
    <>
      <div className="rounded-2xl bg-white px-4 py-3 text-gray-900 shadow-lg">
        <nav aria-label="breadcrumb" className="text-sm">
          <Link href={`/admin/reports${scope.query}`} className="underline-offset-2 hover:underline">{t("title")}</Link>
          <span aria-hidden="true"> › </span>
          <span aria-current="page">{t("catalogue.scorecardName")}</span>
        </nav>
        <h1 className="mt-1 text-2xl font-bold">{t("catalogue.scorecardName")}</h1>
        <p className="text-sm text-gray-700">{t("catalogue.scorecardQuestion")}</p>
        <p className="mt-1 text-sm text-gray-700">{date ? t("asOf", { date }) : t("noDate")}</p>
      </div>

      <ScopeBar filters={data.filters} scope={data.scope} programme={scope.programme} batch={scope.batch}
        semester={scope.semester} update={scope.update} />

      <div className="flex flex-wrap items-center justify-end gap-3 rounded-2xl bg-white px-3 py-2 text-sm text-gray-900 shadow-lg">
        <Link href={`/admin/reports/evidence-packs${scope.query}`} className="font-medium text-blue-800 underline underline-offset-2">{s("issueAsPack")}</Link>
        <button type="button" onClick={() => run("pdf", "/api/reports/scorecard/pdf", scopeParams(scope), "committee-scorecard.pdf")}
          disabled={busy !== ""} className="rounded-lg border border-gray-300 bg-white px-4 py-2 font-semibold text-gray-900 shadow hover:bg-gray-100 disabled:opacity-60">
          {busy === "pdf" ? t("pdf.busy") : t("pdf.button")}
        </button>
      </div>
      {pdfFailed && <p role="alert" className="rounded-2xl bg-white p-3 text-sm text-red-700 shadow-lg">{t("pdf.failed")}</p>}

      <div className={refreshing ? "opacity-70 transition-opacity" : "transition-opacity"} aria-busy={refreshing}>
        <p className="rounded-2xl bg-white p-4 text-sm font-medium text-gray-900 shadow-lg">{data.headline}</p>

        {data.changes.length > 0 && (
          <div className="mt-4">
            <Panel id="changed-title" title={s("changed")}>
              <ul className="list-disc space-y-1 pl-5 text-sm text-gray-800">
                {data.changes.map((c) => <li key={c}>{c}</li>)}
              </ul>
            </Panel>
          </div>
        )}

        <div className="mt-4">
          <Panel id="measures-title" title={s("measures")}>
            <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={s("measures")}>
              <table className="w-full min-w-[760px] text-sm">
                <thead>
                  <tr className="border-b border-gray-200 text-left text-gray-600">
                    {["measure", "value", "basis", "target", "status"].map((c) => (
                      <th key={c} scope="col" className={`py-2 pr-3 font-semibold ${c === "value" ? "text-right" : ""}`}>{s(`col.${c}`)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.kpis.map((m) => (
                    <tr key={m.key} className="border-b border-gray-100 align-top">
                      <th scope="row" className="py-2 pr-3 text-left font-medium text-gray-900">
                        {m.label}
                        <span className="mt-0.5 block text-xs font-normal text-gray-600">{m.sentence}</span>
                        {changeText(m) && <span className="mt-0.5 block text-xs font-normal text-gray-700">{changeText(m)}</span>}
                      </th>
                      <td className="py-2 pr-3 text-right text-base font-semibold tabular-nums text-gray-900">
                        {m.value === null ? "-" : `${nf.format(m.value)}%`}
                      </td>
                      <td className="py-2 pr-3 text-gray-700">{dash(m.basis)}</td>
                      <td className="py-2 pr-3 text-gray-700">{targetText(m)}</td>
                      <td className="py-2 pr-3 font-medium text-gray-900">
                        <span aria-hidden="true">{m.symbol} </span>{m.status_word}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-xs text-gray-600">{s("symbols")}</p>
          </Panel>
        </div>

        {data.gaps.length > 0 && (
          <div className="mt-4">
            <Panel id="gaps-title" title={s("gaps")}>
              <ul className="list-disc space-y-1 pl-5 text-sm text-gray-800">
                {data.gaps.map((g) => <li key={g.key}>{nf.format(g.count)} {g.text}</li>)}
              </ul>
            </Panel>
          </div>
        )}

        <div className="mt-4">
          <Panel id="targets-title" title={s("targets.title")}>
            <p className="text-sm text-gray-700">{s("targets.intro")}</p>
            {targets === null && <Skeleton className="mt-3 h-24" />}
            {targets === false && <p role="alert" className="mt-3 text-sm text-red-700">{t("state.error")}</p>}
            {targets && (
              <ul className="mt-2">
                {targets.measures.map((measure) => (
                  <TargetRow key={`${measure.key}-${targets.targets[measure.key]?.set_at || "none"}`} measure={measure}
                    current={targets.targets[measure.key]} onSaved={loadTargets} t={s} locale={locale} />
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <details className="mt-4 rounded-2xl bg-white p-4 text-sm text-gray-700 shadow-lg">
          <summary className="cursor-pointer font-semibold text-gray-900">{s("definitions.title")}</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {data.kpis.map((m) => <li key={m.key}><span className="font-medium">{m.label}:</span> {m.definition}</li>)}
            <li>{s("definitions.targets")}</li>
            <li>{s("definitions.readiness")}</li>
            <li>{s("definitions.change")}</li>
            <li>{data.rules.ordering}</li>
          </ul>
        </details>
      </div>
    </>,
  );
}

export default function ScorecardPage() {
  // useSearchParams needs a Suspense boundary above it.
  return (
    <Suspense fallback={null}>
      <Scorecard />
    </Suspense>
  );
}
