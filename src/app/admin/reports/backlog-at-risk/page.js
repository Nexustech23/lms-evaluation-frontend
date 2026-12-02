"use client";

import { Suspense, useContext, useEffect, useRef, useState } from "react";
import axios from "axios";
import { loadReportView } from "@/lib/reportViews";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { AuthContext } from "@/app/AuthContext";
import { COLLEGE, instituteTypeOf } from "@/institute/instituteKind";
import LocaleSwitcher from "@/components/LocaleSwitcher";
import { Skeleton } from "../reportsUi";
import { useScope, scopeParams, useDownload } from "../scope";
import overview from "../overview.module.css";
import styles from "./support.module.css";
import { StudentSupport } from "./supportUi";

export const PAGE_SIZE = 6;
export function supportParams(scope, segment, search, chart, page) {
  return { ...scopeParams(scope), segment, ...(search ? { search } : {}),
    ...(chart ? { [chart.type]: chart.key } : {}), page, page_size: PAGE_SIZE };
}

function BacklogAtRisk() {
  const { user } = useContext(AuthContext), scope = useScope();
  const t = useTranslations("reports"), s = useTranslations("reports.studentSupport"), b = useTranslations("reports.backlog");
  const enabled = instituteTypeOf(user) === COLLEGE;
  const segment = ["at-risk", "backlog", "everyone", "all"].includes(scope.segment) ? scope.segment : "at-risk";
  const [search, setSearch] = useState(""), [query, setQuery] = useState(""), [chart, setChart] = useState(null), [page, setPage] = useState(1);
  const [response, setResponse] = useState(null), [attempt, setAttempt] = useState(0), [error, setError] = useState("");
  const { busy: exportBusy, failed: exportFailed, run: runDownload } = useDownload(JSON.stringify([segment, search, chart]));
  const manual = useRef(false);
  const scopeKey = JSON.stringify([scope.programme, scope.batch, scope.semester]);
  const [localScope, setLocalScope] = useState(scopeKey);
  // Reset local drilldowns for browser Back/Forward as well as the scope pickers.
  if (localScope !== scopeKey) { setLocalScope(scopeKey); setChart(null); setPage(1); }
  useEffect(() => { const timer = setTimeout(() => setQuery(search), 250); return () => clearTimeout(timer); }, [search]);
  const params = supportParams(scope, segment, query, chart, page);
  const baseKey = JSON.stringify([user?.id || user?._id || user?.email, user?.institute_id || user?.instituteId, scopeKey]);
  const requestKey = JSON.stringify([user?.id || user?._id || user?.email, params, attempt, user?.institute_id || user?.instituteId]);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const rebuild = manual.current;
    manual.current = false;
    const selection = JSON.parse(requestKey)[1];
    // Keep list pagination on one immutable generation until an explicit refresh.
    if (!rebuild && response?.baseKey === baseKey && response.data?.report_id) selection.report_id = response.data.report_id;
    loadReportView("/api/reports/backlog-at-risk", selection, controller.signal, { rebuild,
      onSnapshot: data => { if (!controller.signal.aborted) setResponse({ key: requestKey, baseKey, data }); } })
      .then(data => { if (!controller.signal.aborted) setResponse({ key: requestKey, baseKey, data }); })
      .catch(err => { if (!controller.signal.aborted) setResponse(previous => ({
        ...(previous?.key === requestKey ? previous : {}), key: requestKey,
        failed: err?.response?.status === 403 ? "college" : "error",
      })); });
    return () => controller.abort();
  }, [enabled, requestKey, baseKey]);
  const current = response?.key === requestKey ? response : null;
  // Retain the search control during a request, but hide stale student rows.
  const data = current?.data || (response?.baseKey === baseKey ? response.data : null);
  const loading = !current?.data || search !== query;
  const download = () => {
    const { page: ignoredPage, page_size: ignoredSize, ...filters } = params;
    return runDownload("excel", "/api/reports/backlog-at-risk/export",
      { ...filters, report_id: data?.report_id }, "student-academic-support.xlsx");
  };
  const update = async changes => {
    setPage(1); setError("");
    if (changes.backlogLabel) {
      try { await axios.put("/api/reports/settings", { backlog_label: changes.backlogLabel }, { withCredentials: true }); manual.current = true; setAttempt(n => n + 1); }
      catch { setError(b("label.failed")); }
    } else scope.update(changes);
  };
  const accent = /^#[\da-f]{6}$/i.test(user?.color || "") ? user.color : "#ee7d29";
  const institute = data?.stamp?.institute || user?.fullName || t("executive.workspace");
  return <div className={`${overview.root} ${styles.root}`} style={{ "--reports-accent": accent }}>
    <header className={overview.header}><div className={overview.identity}><span className={overview.seal} aria-hidden="true">{institute.trim().split(/\s+/).slice(0, 2).map(w => w[0]).join("")}</span>
      <p className={overview.breadcrumb}><strong className={overview.institute}>{institute}</strong><span aria-hidden="true">/</span><Link href={`/admin/reports${scope.query}`}>{t("title")}</Link><span aria-hidden="true">/</span><span>{s("shortTitle")}</span></p></div><LocaleSwitcher showLabel /></header>
    <div className={styles.content}>{(error || exportFailed) && <p role="alert" className={styles.notice}>{error || b("export.failed")}</p>}
      {current?.failed === "error" && data && <p role="alert" className={styles.notice}>{t("state.error")} <button type="button" onClick={() => { manual.current = true; setAttempt(n => n + 1); }}>{t("state.retry")}</button></p>}
      {!enabled || current?.failed === "college" ? <p className={styles.notice}>{t("state.collegeOnly")}</p>
        : current?.failed && !data ? <div role="alert" className={styles.notice}>{t("state.error")} <button className={styles.button} onClick={() => { manual.current = true; setAttempt(n => n + 1); }}>{t("state.retry")}</button></div>
          : !data ? <div role="status" aria-live="polite"><span className="sr-only">{t("state.loading")}</span><Skeleton className="h-28" /><Skeleton className="mt-4 h-72" /></div>
            : <StudentSupport key={baseKey} data={data} loading={loading} params={params} chart={chart} setChart={setChart} search={search} setSearch={setSearch}
              page={page} setPage={setPage} download={download} busy={!!exportBusy || loading} update={update} requestedScope={scope} />}
    </div></div>;
}

export default function BacklogAtRiskPage() { return <Suspense fallback={null}><BacklogAtRisk /></Suspense>; }
