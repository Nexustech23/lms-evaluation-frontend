"use client";

// Weekly summary email: see exactly what would be sent, switch it on or off, and see what happened the last few weeks.
// Nothing is sent unless the server has an email provider set up; this page says so plainly. The email names no student.

import { Suspense, useCallback, useContext, useEffect, useState } from "react";
import Link from "next/link";
import axios from "axios";
import { useLocale, useTranslations } from "next-intl";

import { AuthContext } from "@/app/AuthContext";
import { COLLEGE, instituteTypeOf } from "@/institute/instituteKind";
import Navbar from "@/components/ui/Navbar";
import { Skeleton } from "../reportsUi";
import { useScope } from "../scope";

function Panel({ id, title, children }) {
  return (
    <section className="rounded-2xl bg-white p-4 shadow-lg" aria-labelledby={id}>
      <h2 id={id} className="text-base font-semibold text-gray-900">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function WeeklySummary() {
  const t = useTranslations("reports");
  const w = useTranslations("reports.digest");
  const locale = useLocale();
  const { user } = useContext(AuthContext);
  const scope = useScope();
  const isCollege = instituteTypeOf(user) === COLLEGE;

  const [preview, setPreview] = useState(null);
  const [settings, setSettings] = useState(null);
  const [recent, setRecent] = useState([]);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);

  const load = useCallback(() => {
    setFailed(false);
    Promise.all([
      axios.get("/api/reports/digest/preview", { withCredentials: true }),
      axios.get("/api/reports/digest/settings", { withCredentials: true }),
    ])
      .then(([p, s]) => {
        setPreview(p.data);
        setSettings(s.data);
        setRecent(s.data.recent || []);
      })
      .catch(() => setFailed(true));
  }, []);
  useEffect(() => {
    if (isCollege) load();
  }, [isCollege, load]);

  const toggle = async () => {
    setSaving(true);
    setSaveError(false);
    try {
      const res = await axios.put("/api/reports/digest/settings", { enabled: !settings.enabled }, { withCredentials: true });
      setSettings((s) => ({ ...s, ...res.data }));
    } catch {
      setSaveError(true);
    } finally {
      setSaving(false);
    }
  };

  const shell = (children) => (
    <div className="min-h-screen" style={{ backgroundColor: user?.color || "#ff7f10" }}>
      <Navbar title={t("catalogue.digestName")} />
      <div className="mx-auto max-w-7xl space-y-5 p-4 sm:p-6">{children}</div>
    </div>
  );
  if (!isCollege) return shell(<p className="rounded-2xl bg-white p-8 text-center font-semibold text-gray-900 shadow-lg">{t("state.collegeOnly")}</p>);
  if (failed) {
    return shell(
      <div className="rounded-2xl bg-white p-8 text-center shadow-lg">
        <p className="font-semibold text-gray-900">{t("state.error")}</p>
        <button type="button" onClick={load} className="mt-3 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800">{t("state.retry")}</button>
      </div>,
    );
  }
  if (!preview || !settings) {
    return shell(
      <div role="status" aria-live="polite">
        <span className="sr-only">{t("state.loading")}</span>
        <Skeleton className="h-24" />
        <Skeleton className="mt-4 h-72" />
      </div>,
    );
  }

  const when = (iso) => (iso ? new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso)) : "-");
  const configured = settings.delivery === "configured";

  return shell(
    <>
      <div className="rounded-2xl bg-white px-4 py-3 text-gray-900 shadow-lg">
        <nav aria-label="breadcrumb" className="text-sm">
          <Link href={`/admin/reports${scope.query}`} className="underline-offset-2 hover:underline">{t("title")}</Link>
          <span aria-hidden="true"> › </span>
          <span aria-current="page">{t("catalogue.digestName")}</span>
        </nav>
        <h1 className="mt-1 text-2xl font-bold">{t("catalogue.digestName")}</h1>
        <p className="text-sm text-gray-700">{t("catalogue.digestQuestion")}</p>
      </div>

      <Panel id="switch-title" title={w("switch.title")}>
        <p className="text-sm text-gray-800">
          {settings.enabled ? w("switch.on") : w("switch.off")}
        </p>
        <p className={`mt-2 rounded-lg p-3 text-sm ${configured ? "bg-green-50 text-green-900" : "bg-amber-50 text-amber-900"}`} role="status">
          {configured ? w("delivery.configured") : w("delivery.notConfigured")}
        </p>
        <button type="button" onClick={toggle} disabled={saving} aria-pressed={settings.enabled}
          className="mt-3 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60">
          {saving ? w("switch.saving") : settings.enabled ? w("switch.turnOff") : w("switch.turnOn")}
        </button>
        {saveError && <p role="alert" className="mt-2 text-sm text-red-800">{w("switch.failed")}</p>}
      </Panel>

      <Panel id="preview-title" title={w("preview.title")}>
        <p className="text-sm text-gray-700">{w("preview.intro", { to: preview.to || "-" })}</p>
        <p className="mt-2 text-sm font-semibold text-gray-900">{w("preview.subject")}: {preview.subject}</p>
        <pre className="mt-2 max-h-96 overflow-auto whitespace-pre-wrap rounded-lg bg-gray-50 p-3 text-sm text-gray-900" tabIndex={0}
          aria-label={w("preview.title")}>{preview.text}</pre>
        <p className="mt-2 text-xs text-gray-600">{w("preview.note")}</p>
      </Panel>

      <Panel id="recent-title" title={w("recent.title")}>
        {recent.length === 0 ? (
          <p className="text-sm text-gray-700">{w("recent.none")}</p>
        ) : (
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={w("recent.title")}>
            <table className="w-full min-w-[420px] text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-left text-gray-600">
                  {["week", "status", "at"].map((c) => <th key={c} scope="col" className="py-2 pr-3 font-semibold">{w(`recent.${c}`)}</th>)}
                </tr>
              </thead>
              <tbody>
                {recent.map((r) => (
                  <tr key={`${r.week}-${r.at}`} className="border-b border-gray-100">
                    <th scope="row" className="py-2 pr-3 text-left font-medium text-gray-900">{r.week}</th>
                    <td className="py-2 pr-3 text-gray-800">
                      {w(`recent.s.${r.status}`)}
                      {r.error && <span className="block text-xs text-gray-600">{r.error}</span>}
                    </td>
                    <td className="py-2 pr-3 text-gray-700">{when(r.at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <details className="rounded-2xl bg-white p-4 text-sm text-gray-700 shadow-lg">
        <summary className="cursor-pointer font-semibold text-gray-900">{w("definitions.title")}</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>{w("definitions.what")}</li>
          <li>{w("definitions.names")}</li>
          <li>{w("definitions.weekly")}</li>
          <li>{w("definitions.stop")}</li>
        </ul>
      </details>
    </>,
  );
}

export default function WeeklySummaryPage() {
  // useSearchParams needs a Suspense boundary above it.
  return (
    <Suspense fallback={null}>
      <WeeklySummary />
    </Suspense>
  );
}
