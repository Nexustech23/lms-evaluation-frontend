"use client";

// Evidence packs: a report frozen at one moment, so what is handed to an accreditation team or a committee can never silently change.
// This page issues a pack, lists the packs already issued (newest first, with their versions and what each replaced), downloads
// them, and checks a verification code. A correction is a new version; the old one stays and says "Superseded". No student is named.

import { Suspense, useCallback, useContext, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import axios from "axios";
import { useLocale, useTranslations } from "next-intl";

import { AuthContext } from "@/app/AuthContext";
import { COLLEGE, instituteTypeOf } from "@/institute/instituteKind";
import Navbar from "@/components/ui/Navbar";
import { Skeleton } from "../reportsUi";
import { ScopeBar, scopeParams, useDownload, useReportData, useScope } from "../scope";

const REPORT_KEYS = ["result-analysis", "attainment", "data-check", "scorecard"];
const CHANGES = ["initial", "scheduled_revision", "correction_of_error"];
const fieldClass =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-700";

function Panel({ title, id, children }) {
  return (
    <section className="rounded-2xl bg-white p-4 shadow-lg" aria-labelledby={id}>
      <h2 id={id} className="text-base font-semibold text-gray-900">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Fingerprints({ files, p }) {
  return (
    <dl className="mt-2 grid grid-cols-1 gap-x-4 gap-y-1 text-xs text-gray-700 sm:grid-cols-[max-content_1fr]">
      <dt className="font-semibold">{p("fp.result")}</dt>
      <dd className="break-all font-mono">{files.result_sha256}</dd>
      <dt className="font-semibold">{p("fp.pdf")}</dt>
      <dd className="break-all font-mono">{files.pdf_sha256}</dd>
      {files.xlsx_sha256 && (
        <>
          <dt className="font-semibold">{p("fp.xlsx")}</dt>
          <dd className="break-all font-mono">{files.xlsx_sha256}</dd>
        </>
      )}
    </dl>
  );
}

function Packs() {
  const t = useTranslations("reports");
  const p = useTranslations("reports.packs");
  const locale = useLocale();
  const { user } = useContext(AuthContext);
  const scope = useScope();
  const isCollege = instituteTypeOf(user) === COLLEGE;
  const overview = useReportData("/api/reports/overview", scope, isCollege);
  const { busy, failed: downloadFailed, run } = useDownload();
  const nf = useMemo(() => new Intl.NumberFormat(locale), [locale]);
  const when = useCallback(
    (iso) => (iso ? new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso)) : "-"),
    [locale],
  );

  const [packs, setPacks] = useState(null);
  const [listFailed, setListFailed] = useState(false);
  const [report, setReport] = useState(REPORT_KEYS[0]);
  const [change, setChange] = useState("initial");
  const [reason, setReason] = useState("");
  const [issuing, setIssuing] = useState(false);
  const [issueError, setIssueError] = useState("");
  const [issued, setIssued] = useState(null);
  const [code, setCode] = useState("");
  const [checked, setChecked] = useState(null);
  const [checkError, setCheckError] = useState("");

  const load = useCallback(() => {
    setListFailed(false);
    axios
      .get("/api/reports/packs", { withCredentials: true })
      .then((res) => setPacks(res.data.items))
      .catch(() => setListFailed(true));
  }, []);
  useEffect(() => {
    if (isCollege) load();
  }, [isCollege, load]);

  const issue = async (event) => {
    event.preventDefault();
    setIssuing(true);
    setIssueError("");
    setIssued(null);
    try {
      const res = await axios.post(
        "/api/reports/packs",
        { report, change_type: change, reason, ...scopeParams(scope), semester: scope.semester ? Number(scope.semester) : null },
        { withCredentials: true },
      );
      setIssued(res.data);
      setReason("");
      load();
    } catch (err) {
      setIssueError(err?.response?.data?.detail || p("issue.failed"));
    } finally {
      setIssuing(false);
    }
  };

  const verify = async (event) => {
    event.preventDefault();
    setChecked(null);
    setCheckError("");
    try {
      const res = await axios.get(`/api/reports/verify/${encodeURIComponent(code.trim())}`, { withCredentials: true });
      setChecked(res.data);
    } catch (err) {
      setCheckError(err?.response?.status === 404 ? p("verify.notFound") : p("verify.failed"));
    }
  };

  const shell = (children) => (
    <div className="min-h-screen" style={{ backgroundColor: user?.color || "#ff7f10" }}>
      <Navbar title={t("catalogue.packsName")} />
      <div className="mx-auto max-w-7xl space-y-5 p-4 sm:p-6">{children}</div>
    </div>
  );

  if (!isCollege || overview.failed === "college") {
    return shell(<p className="rounded-2xl bg-white p-8 text-center font-semibold text-gray-900 shadow-lg">{t("state.collegeOnly")}</p>);
  }
  if (!overview.data || packs === null) {
    if (listFailed || overview.failed === "error") {
      return shell(
        <div className="rounded-2xl bg-white p-8 text-center shadow-lg">
          <p className="font-semibold text-gray-900">{t("state.error")}</p>
          <button type="button" onClick={() => { load(); overview.retry(); }}
            className="mt-3 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800">{t("state.retry")}</button>
        </div>,
      );
    }
    return shell(
      <div role="status" aria-live="polite">
        <span className="sr-only">{t("state.loading")}</span>
        <Skeleton className="h-48" />
        <Skeleton className="mt-4 h-60" />
      </div>,
    );
  }

  const needsReason = change !== "initial";
  const stateWord = (pack) => (pack.status === "current" ? p("status.current") : p("status.superseded", { ref: pack.superseded_by_ref || "-" }));

  return shell(
    <>
      <div className="rounded-2xl bg-white px-4 py-3 text-gray-900 shadow-lg">
        <nav aria-label="breadcrumb" className="text-sm">
          <Link href={`/admin/reports${scope.query}`} className="underline-offset-2 hover:underline">{t("title")}</Link>
          <span aria-hidden="true"> › </span>
          <span aria-current="page">{t("catalogue.packsName")}</span>
        </nav>
        <h1 className="mt-1 text-2xl font-bold">{t("catalogue.packsName")}</h1>
        <p className="text-sm text-gray-700">{t("catalogue.packsQuestion")}</p>
      </div>

      <Panel id="issue-title" title={p("issue.title")}>
        <p className="text-sm text-gray-700">{p("issue.intro")}</p>
        <div className="mt-3">
          <ScopeBar filters={overview.data.filters} scope={overview.data.scope} programme={scope.programme} batch={scope.batch}
            semester={scope.semester} update={scope.update} />
        </div>
        <form onSubmit={issue} className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <label className="block text-sm font-medium text-gray-700">
            {p("issue.report")}
            <select className={`mt-1 ${fieldClass}`} value={report} onChange={(e) => setReport(e.target.value)}>
              {REPORT_KEYS.map((key) => <option key={key} value={key}>{p(`reports.${key}`)}</option>)}
            </select>
          </label>
          <label className="block text-sm font-medium text-gray-700">
            {p("issue.change")}
            <select className={`mt-1 ${fieldClass}`} value={change} onChange={(e) => setChange(e.target.value)}>
              {CHANGES.map((key) => <option key={key} value={key}>{p(`change.${key}`)}</option>)}
            </select>
          </label>
          <label className="block text-sm font-medium text-gray-700 md:col-span-2">
            {p("issue.reason")} {needsReason ? <span className="font-normal text-gray-600">({p("issue.required")})</span> : null}
            <textarea className={`mt-1 ${fieldClass}`} rows={2} value={reason} onChange={(e) => setReason(e.target.value)}
              placeholder={p("issue.reasonHint")} required={needsReason} />
          </label>
          <div className="md:col-span-2">
            <button type="submit" disabled={issuing}
              className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60">
              {issuing ? p("issue.busy") : p("issue.button")}
            </button>
            <p className="mt-2 text-xs text-gray-600">{p("issue.warning")}</p>
          </div>
        </form>
        {issueError && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-800">{issueError}</p>}
        {issued && (
          <p role="status" className="mt-3 rounded-lg bg-green-50 p-3 text-sm text-green-900">
            {p("issue.done", { ref: issued.ref, version: issued.version })}
          </p>
        )}
      </Panel>

      <Panel id="list-title" title={`${p("list.title")} (${nf.format(packs.length)})`}>
        {downloadFailed && <p role="alert" className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-800">{p("list.downloadFailed")}</p>}
        {listFailed && <p role="alert" className="mb-3 text-sm text-red-700">{t("state.error")}</p>}
        {packs.length === 0 ? (
          <p className="text-sm text-gray-700">{p("list.empty")}</p>
        ) : (
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={p("list.title")}>
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-left text-gray-600">
                  {["report", "scope", "version", "status", "issued", "asOf", "ref", "files"].map((c) => (
                    <th key={c} scope="col" className={`py-2 pr-3 font-semibold ${c === "version" ? "text-right" : ""}`}>{p(`col.${c}`)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {packs.map((pack) => (
                  <tr key={pack.id} className="border-b border-gray-100 align-top">
                    <th scope="row" className="py-2 pr-3 text-left font-medium text-gray-900">
                      {pack.title}
                      {pack.supersedes_ref && (
                        <span className="mt-0.5 block text-xs font-normal text-gray-600">
                          {p("list.replaces", { ref: pack.supersedes_ref })}: {pack.reason}
                        </span>
                      )}
                    </th>
                    <td className="py-2 pr-3 text-gray-700">{pack.scope}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{pack.version}</td>
                    <td className="py-2 pr-3 font-medium text-gray-900">
                      <span aria-hidden="true">{pack.status === "current" ? "(+) " : "(-) "}</span>
                      {stateWord(pack)}
                    </td>
                    <td className="py-2 pr-3 text-gray-700">{when(pack.issued_at)}<span className="block text-xs text-gray-500">{pack.issued_by}</span></td>
                    <td className="py-2 pr-3 text-gray-700">{when(pack.as_of)}</td>
                    <td className="py-2 pr-3 font-mono text-xs text-gray-700">{pack.ref}<span className="block">{pack.pack_code}</span></td>
                    <td className="py-2 pr-3">
                      <div className="flex flex-wrap gap-2">
                        <button type="button" disabled={busy !== ""}
                          onClick={() => run(`${pack.id}-pdf`, `/api/reports/packs/${pack.id}/pdf`, {}, `${pack.ref}.pdf`)}
                          className="rounded-lg border border-gray-300 px-3 py-1 font-medium text-gray-900 hover:bg-gray-50 disabled:opacity-60">
                          {busy === `${pack.id}-pdf` ? p("list.busy") : p("list.pdf")}
                        </button>
                        {pack.files.xlsx_sha256 && (
                          <button type="button" disabled={busy !== ""}
                            onClick={() => run(`${pack.id}-xlsx`, `/api/reports/packs/${pack.id}/xlsx`, {}, `${pack.ref}.xlsx`)}
                            className="rounded-lg border border-gray-300 px-3 py-1 font-medium text-gray-900 hover:bg-gray-50 disabled:opacity-60">
                            {busy === `${pack.id}-xlsx` ? p("list.busy") : p("list.excel")}
                          </button>
                        )}
                      </div>
                      <details className="mt-1">
                        <summary className="cursor-pointer text-xs text-blue-700">{p("list.fingerprints")}</summary>
                        <Fingerprints files={pack.files} p={p} />
                      </details>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Panel id="verify-title" title={p("verify.title")}>
        <p className="text-sm text-gray-700">{p("verify.intro")}</p>
        <form onSubmit={verify} className="mt-3 flex flex-wrap items-end gap-3">
          <label className="block text-sm font-medium text-gray-700">
            {p("verify.code")}
            <input className={`mt-1 w-72 max-w-full font-mono ${fieldClass}`} value={code} onChange={(e) => setCode(e.target.value)} required />
          </label>
          <button type="submit" className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800">{p("verify.button")}</button>
        </form>
        {checkError && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-800">{checkError}</p>}
        {checked && (
          <div role="status" className="mt-3 rounded-lg bg-gray-50 p-3 text-sm text-gray-900">
            <p className="font-semibold">
              {checked.title}, {p("verify.version", { n: checked.version })}: {checked.status === "current" ? p("status.current") : p("status.superseded", { ref: checked.superseded_by_ref || "-" })}
            </p>
            <p className="text-gray-700">{checked.institute} · {checked.scope} · {when(checked.issued_at)}</p>
            <Fingerprints files={checked.files} p={p} />
            <p className="mt-2 text-xs text-gray-600">{p("verify.howTo")}</p>
          </div>
        )}
      </Panel>

      <details className="rounded-2xl bg-white p-4 text-sm text-gray-700 shadow-lg">
        <summary className="cursor-pointer font-semibold text-gray-900">{p("definitions.title")}</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>{p("definitions.frozen")}</li>
          <li>{p("definitions.versions")}</li>
          <li>{p("definitions.aggregate")}</li>
          <li>{p("definitions.sign")}</li>
          <li>{p("definitions.fingerprint")}</li>
        </ul>
      </details>
    </>,
  );
}

export default function EvidencePacksPage() {
  // useSearchParams needs a Suspense boundary above it.
  return (
    <Suspense fallback={null}>
      <Packs />
    </Suspense>
  );
}
