"use client";

import { Suspense, useContext, useEffect, useState } from "react";
import axios from "axios";
import { useTranslations } from "next-intl";
import { AuthContext } from "@/app/AuthContext";
import { COLLEGE, instituteTypeOf } from "@/institute/instituteKind";
import LocaleSwitcher from "@/components/LocaleSwitcher";
import { useScope, scopeParams } from "./scope";
import { ReportsDashboard, OverviewSkeleton } from "./overviewUi";
import styles from "./overview.module.css";

// Results belong to one account and filter selection. Never show a previous
// selection's figures under new filter labels while its request is running.
export function overviewRequestKey(userId, scope) {
  return JSON.stringify([userId, scope.programme || "", scope.batch || "", scope.semester || ""]);
}

function ReportsHome() {
  const t = useTranslations("reports");
  const { user } = useContext(AuthContext);
  const scope = useScope();
  const { programme, batch, semester } = scope;
  const [attempt, setAttempt] = useState(0);
  const [response, setResponse] = useState(null);
  const enabled = instituteTypeOf(user) === COLLEGE;
  const requestKey = `${overviewRequestKey(user?.id || user?._id || user?.email, scope)}:${attempt}`;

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
    axios.get("/api/reports/overview", { params, withCredentials: true, signal: controller.signal })
      .then(({ data }) => patch({ data, loading: false }))
      .catch((error) => patch({ error: error?.response?.status === 403 ? "college" : "error", loading: false }));
    axios.get("/api/reports/result-analysis", { params, withCredentials: true, signal: controller.signal })
      .then(({ data }) => patch({ analysis: data, analysisLoading: false }))
      .catch(() => patch({ analysisError: true, analysisLoading: false }));
    return () => controller.abort();
  }, [enabled, requestKey, programme, batch, semester, attempt]);

  const current = response?.key === requestKey ? response : null;
  const retry = () => setAttempt((value) => value + 1);
  const accent = /^#[\da-f]{6}$/i.test(user?.color || "") ? user.color : "#ed790a";
  return (
    <div className={styles.root} style={{ "--reports-accent": accent }}>
      <header className={styles.header}>
        <div><p className={styles.breadcrumb}>{current?.data?.stamp?.institute || t("executive.workspace")} / {t("title")}</p>
          <h1>{t("executive.title")}</h1></div>
        <div className={styles.headerActions}><LocaleSwitcher showLabel />
          <button type="button" onClick={retry} disabled={!enabled || !current || current.loading || current.analysisLoading}
            className={styles.refresh}>{t("executive.refresh")}</button></div>
      </header>
      {!enabled || current?.error === "college" ? <div className={styles.message}>{t("state.collegeOnly")}</div>
        : current?.error ? <div className={styles.message} role="alert"><p>{t("state.error")}</p>
          <button type="button" onClick={retry} className={styles.refresh}>{t("state.retry")}</button></div>
          : !current?.data ? <OverviewSkeleton label={t("state.loading")} />
            : <ReportsDashboard data={current.data} analysis={current.analysis} requestedScope={scope}
              analysisLoading={current.analysisLoading} analysisFailed={current.analysisError} onRetry={retry} />}
    </div>
  );
}

export default function ReportsPage() {
  return <Suspense fallback={null}><ReportsHome /></Suspense>;
}
