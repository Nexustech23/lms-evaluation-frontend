"use client";

// The scope (programme, batch, semester) every Reports page shares. It lives in the address, so a link, a refresh or the
// back button shows the same numbers, and a tile on the dashboard opens its report with the same scope.

import { useContext, useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";

import { AuthContext } from "@/app/AuthContext";
import { loadReportView } from "@/lib/reportViews";
import { downloadReportResponse } from "@/lib/reportExports";

import styles from "./overview.module.css";

export function scopeQuery({ programme, batch, semester }) {
  const params = new URLSearchParams();
  if (programme) params.set("programme", programme);
  if (batch) params.set("batch", batch);
  if (semester) params.set("semester", semester);
  const text = params.toString();
  return text ? `?${text}` : "";
}

export function useScope() {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const programme = search.get("programme") || "";
  const batch = search.get("batch") || "";
  const semester = search.get("semester") || "";
  const view = search.get("view") || ""; // which part of a report is open; not part of the scope other reports share
  const segment = search.get("segment") || ""; // which group a list shows; likewise not part of the shared scope

  const update = (changes) => {
    const next = new URLSearchParams(search.toString());
    Object.entries(changes).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)));
    const text = next.toString();
    router.replace(text ? `${pathname}?${text}` : pathname, { scroll: false });
  };
  return { programme, batch, semester, view, segment, update, query: scopeQuery({ programme, batch, semester }) };
}

// The scope as request parameters.
export function scopeParams({ programme, batch, semester, segment }) {
  const params = {};
  if (programme) params.programme = programme;
  if (batch) params.batch = batch;
  if (semester) params.semester = semester;
  if (segment) params.segment = segment;
  return params;
}

// Downloads a file the server builds for the scope (Excel or PDF). `busy` holds which kind is being prepared.
export function useDownload(selectionKey = "") {
  const { user } = useContext(AuthContext);
  const pathname = usePathname(), search = useSearchParams();
  const downloadKey = JSON.stringify([user?.id || user?._id || user?.email,
    user?.institute_id || user?.instituteId, pathname, search.toString(), selectionKey]);
  const request = useRef(null);
  const [busy, setBusy] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setBusy(""); setFailed(false);
    return () => { request.current?.abort(); };
  }, [downloadKey]);
  const run = async (kind, path, params, fallbackName) => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setBusy(kind);
    setFailed(false);
    try {
      const res = await downloadReportResponse(path, params, controller.signal);
      if (controller.signal.aborted || request.current !== controller) return;
      const url = URL.createObjectURL(res.data);
      const link = document.createElement("a");
      link.href = url;
      link.download = /filename="?([^";]+)"?/.exec(res.headers["content-disposition"] || "")?.[1] || fallbackName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      if (!controller.signal.aborted && request.current === controller) setFailed(true);
    } finally {
      if (request.current === controller) setBusy("");
    }
  };
  return { busy, failed, run };
}

// A response belongs to one signed-in account, institution and scope.
export function useReportData(path, { programme, batch, semester, segment }, enabled = true) {
  const { user } = useContext(AuthContext);
  const [response, setResponse] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const manual = useRef(false);
  const baseKey = JSON.stringify([user?.id || user?._id || user?.email,
    user?.institute_id || user?.instituteId, path, programme, batch, semester, segment]);
  const key = `${baseKey}:${attempt}`;
  useEffect(() => {
    if (!enabled) return undefined;
    const controller = new AbortController();
    const patch = value => { if (!controller.signal.aborted) setResponse(previous => ({
      ...(previous?.baseKey === baseKey ? previous : {}), key, baseKey, ...value,
    })); };
    const params = scopeParams({ programme, batch, semester, segment });
    patch({ refreshing: true, failed: null });
    const rebuild = manual.current;
    manual.current = false;
    loadReportView(path, params, controller.signal, {
      rebuild,
      onSnapshot: data => patch({ data, refreshing: true }),
    }).then(data => patch({ data, refreshing: false }))
      .catch(err => patch({ failed: err?.response?.status === 403 ? "college" : "error", refreshing: false }));
    return () => controller.abort();
  }, [enabled, key, baseKey, path, programme, batch, semester, segment, attempt]);
  const current = enabled && response?.baseKey === baseKey ? response : null;
  return { data: current?.data || null, failed: current?.key === key ? current.failed : null,
    refreshing: enabled && (current?.key !== key || current.refreshing), retry: () => { manual.current = true; setAttempt(n => n + 1); } };
}

// The scope bar: three choices, the scope in words, and a way back to the latest. `filters` and `scope` come from the API.
export function ScopeBar({ filters, scope, programme, batch, semester, update, coverage, allSemesters = false }) {
  const t = useTranslations("reports");
  const batchesForProgramme = filters.batches.filter((b) => !programme || b.programme_id === programme);
  const programmeName = filters.programmes.find((p) => p.id === programme)?.name;
  const batchName = filters.batches.find((b) => b.id === batch)?.name;
  const scopeText = t("scope", {
    semester: scope.semester ? `${t("filters.semester")} ${scope.semester}` : allSemesters ? t("attainment.semesterAll") : "-",
    programme: programmeName || t("filters.all"),
    batch: batchName || t("filters.all"),
  });
  return (
    <>
      <section className={styles.filterBar} aria-label={t("overview")}>
        <div className={styles.filterFields}>
          <label>
            {t("filters.programme")}
            <select
              value={programme}
              onChange={(e) => {
                const next = e.target.value;
                const keep = filters.batches.some((b) => b.id === batch && (!next || b.programme_id === next));
                update({ programme: next, batch: keep ? batch : "" });
              }}
            >
              <option value="">{t("filters.all")}</option>
              {filters.programmes.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </label>
          <label>
            {t("filters.batch")}
            <select value={batch} onChange={(e) => update({ batch: e.target.value })}>
              <option value="">{t("filters.all")}</option>
              {batchesForProgramme.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          </label>
          <label>
            {t("filters.semester")}
            <select value={semester} onChange={(e) => update({ semester: e.target.value })}>
              <option value="">
                {allSemesters
                  ? t("attainment.semesterAll")
                  : scope.semester
                    ? `${t("filters.semester")} ${scope.semester} (${t("filters.latest")})`
                    : t("filters.latest")}
              </option>
              {filters.semesters.map((n) => (
                <option key={n} value={n}>{`${t("filters.semester")} ${n}`}</option>
              ))}
            </select>
          </label>
        </div>
        {(programme || batch || semester) && (
          <button type="button" onClick={() => update({ programme: "", batch: "", semester: "" })} className={styles.reset}>
            {t("filters.reset")}
          </button>
        )}
      </section>
      <div className={styles.metadata} role="status" aria-live="polite">
        <span>{scopeText}{coverage ? ` \u00b7 ${coverage}` : ""}</span>
      </div>
    </>
  );
}
