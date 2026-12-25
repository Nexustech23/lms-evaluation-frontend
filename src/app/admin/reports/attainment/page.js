"use client";

import { Suspense, useContext, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { RefreshCw } from "lucide-react";
import { AuthContext } from "@/app/AuthContext";
import { COLLEGE, instituteTypeOf } from "@/institute/instituteKind";
import LocaleSwitcher from "@/components/LocaleSwitcher";
import { readAttainmentStream } from "@/lib/attainmentStream";
import { scopeParams, useScope, ScopeBar, useDownload } from "../scope";
import { AttainmentDashboard } from "./attainmentUi";
import overview from "../overview.module.css";
import styles from "./attainment.module.css";

function Attainment() {
  const { user } = useContext(AuthContext), scope = useScope(), query = useSearchParams();
  const t = useTranslations("reports"), a = useTranslations("reports.attainmentDashboard");
  const enabled = instituteTypeOf(user) === COLLEGE;
  const [response, setResponse] = useState(null), [attempt, setAttempt] = useState(0), [expired, setExpired] = useState(false);
  const sequence = useRef(0), manual = useRef(null), observedRevision = useRef(null);
  const lastReport = useRef(null);
  const { busy, failed: exportFailed, run } = useDownload();
  const requestKey = JSON.stringify([user?.id || user?._id || user?.email, scope.programme, scope.batch, scope.semester, attempt,
    user?.institute_id || user?.instituteId || user?.institute_name || null]);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const parts = JSON.parse(requestKey);
    const params = new URLSearchParams(scopeParams({ programme: parts[1], batch: parts[2], semester: parts[3] }));
    setExpired(false);
    const scopeKey = JSON.stringify([parts[0], parts[5], ...parts.slice(1, 4)]);
    if (manual.current === `${scopeKey}:${parts[4]}`) params.set("refresh", "true");
    setResponse(previous => ({ key: requestKey, scopeKey, loading: true,
      ...(previous?.scopeKey === scopeKey ? { data: previous.data } : {}) }));
    fetch(`/api/reports/attainment/stream?${params}`, { credentials: "include", signal: controller.signal, headers: { Accept: "text/event-stream" } })
      .then(res => readAttainmentStream(res, (type, value) => {
        if (controller.signal.aborted) return;
        setResponse(previous => ({ ...(previous?.key === requestKey ? previous : {}), key: requestKey,
          scopeKey, ...(type === "complete" || type === "snapshot" ? { data: value, loading: type !== "complete" }
            : { progress: { ...(previous?.key === requestKey ? previous.progress : {}), ...value }, loading: true }) }));
      }, controller.signal))
      .catch(error => { if (!controller.signal.aborted) setResponse(previous => ({
        ...(previous?.key === requestKey ? previous : {}), key: requestKey, loading: false, error: error.message === "college" ? "college" : "error",
      })); });
    return () => controller.abort();
  }, [enabled, requestKey]);
  const current = response?.key === requestKey ? response : null, data = current?.data;
  lastReport.current = current;
  const selection = JSON.parse(requestKey);
  const selectionKey = JSON.stringify([selection[0], selection[5], ...selection.slice(1, 4)]);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    let timer;
    observedRevision.current = null;
    const check = async () => {
      let request, timeout;
      const abort = () => request?.abort();
      try {
        const shown = lastReport.current;
        if (!shown?.data || shown.loading || shown.scopeKey !== selectionKey || document.visibilityState === "hidden") return;
        request = new AbortController();
        controller.signal.addEventListener("abort", abort);
        timeout = setTimeout(abort, 5000);
        const result = await fetch(`/api/reports/attainment/freshness?${new URLSearchParams(scopeParams(scope))}`, {
          credentials: "include", signal: request.signal, cache: "no-store" });
        if (!result.ok) return;
        const status = await result.json();
        if (controller.signal.aborted || lastReport.current?.loading) return;
        if (shown.error && observedRevision.current === status.source_revision && !status.updating) return;
        if (status.updating || status.source_revision !== shown.data.snapshot?.source_revision || status.report_id !== shown.data.report_id) {
          observedRevision.current = status.source_revision;
          setAttempt(++sequence.current);
        }
      } catch { /* Keep the completed report available during a temporary connection failure. */ }
      finally {
        clearTimeout(timeout);
        controller.signal.removeEventListener("abort", abort);
        if (!controller.signal.aborted) timer = setTimeout(check, 15000);
      }
    };
    timer = setTimeout(check, 15000);
    return () => { controller.abort(); clearTimeout(timer); };
  }, [enabled, selectionKey]);
  useEffect(() => {
    if (!data?.expires_at) return;
    const timer = setTimeout(() => setExpired(true), Math.max(0, Date.parse(data.expires_at) - Date.now()));
    return () => clearTimeout(timer);
  }, [data]);
  const progress = current?.progress, preparing = !data && !current?.error;
  const refresh = () => {
    const parts = JSON.parse(requestKey), next = ++sequence.current;
    manual.current = `${JSON.stringify([parts[0], parts[5], ...parts.slice(1, 4)])}:${next}`;
    observedRevision.current = data?.snapshot?.source_revision ?? null;
    setAttempt(next);
  };
  const download = kind => { if (!data?.report_id || expired) return;
    run(kind, `/api/reports/attainment/${kind === "pdf" ? "pdf" : "export"}`, { ...scopeParams(scope), report_id: data.report_id }, `co-po-attainment.${kind === "pdf" ? "pdf" : "xlsx"}`);
  };
  const institute = data?.stamp?.institute || progress?.stamp?.institute || user?.fullName || t("executive.workspace");
  const accent = /^#[\da-f]{6}$/i.test(user?.color || "") ? user.color : "#ee7d29";
  return <div className={overview.root} style={{ "--reports-accent": accent }}>
    <header className={overview.header}><div className={overview.identity}><span className={overview.seal} aria-hidden="true">{institute.trim().split(/\s+/).slice(0, 2).map(w => w[0]).join("")}</span><p className={overview.breadcrumb}><strong className={overview.institute}>{institute}</strong><span aria-hidden="true">/</span><Link href={`/admin/reports${scope.query}`}>{t("title")}</Link><span aria-hidden="true">/</span><span>{t("catalogue.attainmentName")}</span></p></div>
      <div className={overview.headerActions}><LocaleSwitcher showLabel /><button type="button" className={overview.refresh} onClick={refresh} disabled={!enabled || preparing || current?.loading}><RefreshCw size={14} aria-hidden="true" />{t("executive.refresh")}</button></div></header>
    <div className={styles.content}><div className={styles.heading}><p className={styles.eyebrow}>{a("eyebrow")}</p><h1>{a("title")}</h1><p>{a("subtitle")}</p></div>
      {!enabled || current?.error === "college" ? <p className={styles.panel}>{t("state.collegeOnly")}</p> : <>
        {(data || progress?.filters) && <div className={styles.scope}><ScopeBar filters={(data || progress).filters} scope={(data || progress).scope} programme={scope.programme} batch={scope.batch} semester={scope.semester} update={scope.update} allSemesters /></div>}
        {data && current?.loading && <p className={styles.panel} role="status" aria-live="polite">{a("updatingSaved")}{progress?.total !== undefined ? ` · ${a("processed", { done: progress.processed || 0, total: progress.total })}` : ""}</p>}
        {data && current?.error && <p className={styles.panel} role="alert">{a("updateFailedSaved")}</p>}
        {current?.error && !data ? <div className={styles.panel} role="alert"><h2>{a("failedTitle")}</h2><p>{a("failedNote")}</p><button className={styles.button} onClick={refresh}>{t("state.retry")}</button></div>
          : preparing ? <section className={styles.panel} aria-label={a("calculating")}><div className={styles.progressHeading}><h2>{a("calculating")}</h2><strong>{progress?.total !== undefined ? a("processed", { done: progress.processed, total: progress.total }) : t("state.loading")}</strong></div><progress max={Math.max(1, progress?.total || 1)} value={progress?.processed || 0} aria-label={a("calculating")} /><p role="status" aria-live="polite">{a("processingNote")}</p></section>
            : data && <AttainmentDashboard key={requestKey} data={data} initialCourse={query.get("course") || ""} download={download} busy={busy} expired={expired} refresh={refresh} />}
        {exportFailed && <p className={styles.panel} role="alert">{a("exportFailed")}</p>}
      </>}
    </div></div>;
}

export default function AttainmentPage() { return <Suspense fallback={null}><Attainment /></Suspense>; }
