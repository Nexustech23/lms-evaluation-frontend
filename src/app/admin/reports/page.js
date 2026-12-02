"use client";

import { Suspense, useContext, useEffect, useRef, useState } from "react";
import { loadReportView } from "@/lib/reportViews";
import { useTranslations } from "next-intl";
import { AuthContext } from "@/app/AuthContext";
import { COLLEGE, instituteTypeOf } from "@/institute/instituteKind";
import { RefreshCw } from "lucide-react";
import LocaleSwitcher from "@/components/LocaleSwitcher";
import { useScope, scopeParams } from "./scope";
import { ReportsDashboard, OverviewSkeleton } from "./overviewUi";
import styles from "./overview.module.css";

// Results belong to one account and filter selection. Never show a previous
// selection's figures under new filter labels while its request is running.
export function overviewRequestKey(userId, scope) {
  return JSON.stringify([userId, scope.programme || "", scope.batch || "", scope.semester || ""]);
}

export function ReportsHeader({ institute, semester, refreshDisabled, onRefresh }) {
  const t = useTranslations("reports");
  const name = institute || t("executive.workspace");
  const initials = name.trim().split(/\s+/).slice(0, 2).map((word) => word[0]).join("").toLocaleUpperCase();
  return <>
    <header className={styles.header}>
      <div className={styles.identity}>
        <span className={styles.seal} aria-hidden="true">{initials}</span>
        <p className={styles.breadcrumb}><span className={styles.institute}>{name}</span>
          <span className={styles.separator} aria-hidden="true">/</span><span>{t("title")}</span></p>
      </div>
      <div className={styles.headerActions}>
        <div className={styles.reportingPeriod}><span>{t("executive.reportingPeriod")}</span>
          <strong>{semester ? `${t("filters.semester")} ${semester}` : t("filters.latest")}</strong></div>
        <LocaleSwitcher showLabel />
        <button type="button" onClick={onRefresh} disabled={refreshDisabled} className={styles.refresh}>
          <RefreshCw size={14} aria-hidden="true" />{t("executive.refresh")}</button>
      </div>
    </header>
    <div className={styles.pageHeading}><h1>{t("executive.title")}</h1><p>{t("executive.subtitle")}</p></div>
  </>;
}

function ReportsHome() {
  const t = useTranslations("reports");
  const { user } = useContext(AuthContext);
  const scope = useScope();
  const { programme, batch, semester } = scope;
  const [attempt, setAttempt] = useState(0);
  const manual = useRef(false);
  const [response, setResponse] = useState(null);
  const enabled = instituteTypeOf(user) === COLLEGE;
  const requestKey = `${overviewRequestKey(user?.id || user?._id || user?.email, scope)}:${user?.institute_id || user?.instituteId || ""}:${attempt}`;

  useEffect(() => {
    if (!enabled) return undefined;
    const controller = new AbortController();
    const params = scopeParams({ programme, batch, semester });
    const patch = (value) => {
      if (!controller.signal.aborted) setResponse((previous) => ({
        ...(previous?.key === requestKey ? previous : {
          data: null, analysis: null, loading: true, analysisLoading: true, error: null, analysisError: false,
        }), key: requestKey, ...value,
      }));
    };
    const rebuild = manual.current;
    manual.current = false;
    loadReportView("/api/reports/overview", params, controller.signal, { rebuild,
      onSnapshot: data => patch({ data, loading: true }) })
      .then(data => patch({ data, loading: false }))
      .catch((error) => patch({ error: error?.response?.status === 403 ? "college" : "error", loading: false }));
    loadReportView("/api/reports/result-analysis", params, controller.signal, { rebuild,
      onSnapshot: analysis => patch({ analysis, analysisLoading: true }) })
      .then(analysis => patch({ analysis, analysisLoading: false }))
      .catch(() => patch({ analysisError: true, analysisLoading: false }));
    return () => controller.abort();
  }, [enabled, requestKey, programme, batch, semester, attempt]);

  const current = response?.key === requestKey ? response : null;
  const analysesMatch = current?.data?.snapshot?.source_revision === current?.analysis?.snapshot?.source_revision;
  const retry = () => { manual.current = true; setAttempt((value) => value + 1); };
  const accent = /^#[\da-f]{6}$/i.test(user?.color || "") ? user.color : "#ed790a";
  return (
    <div className={styles.root} style={{ "--reports-accent": accent }}>
      <ReportsHeader institute={current?.data?.stamp?.institute} semester={current?.data?.scope?.semester}
        onRefresh={retry} refreshDisabled={!enabled || !current || current.loading || current.analysisLoading} />
      {!enabled || current?.error === "college" ? <div className={styles.message}>{t("state.collegeOnly")}</div>
        : current?.error && !current?.data ? <div className={styles.message} role="alert"><p>{t("state.error")}</p>
          <button type="button" onClick={retry} className={styles.refresh}>{t("state.retry")}</button></div>
          : !current?.data ? <OverviewSkeleton label={t("state.loading")} />
            : <>{current.error && <div className={styles.message} role="alert"><p>{t("state.error")}</p>
              <button type="button" onClick={retry} className={styles.refresh}>{t("state.retry")}</button></div>}
              <ReportsDashboard data={current.data} analysis={analysesMatch ? current.analysis : null} requestedScope={scope}
              analysisLoading={current.analysisLoading} analysisFailed={current.analysisError || (!current.analysisLoading && !analysesMatch)} onRetry={retry} /></>}
    </div>
  );
}

export default function ReportsPage() {
  return <Suspense fallback={null}><ReportsHome /></Suspense>;
}
