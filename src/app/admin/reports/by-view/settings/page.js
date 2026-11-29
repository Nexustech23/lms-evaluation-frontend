"use client";

// Settings for the By View reports: how Direct (exam marks) and Indirect (course-exit survey) attainment are blended, for the
// whole institute or one programme, and assigning sections to students already enrolled in a course.

import { useContext, useEffect, useState } from "react";
import axios from "axios";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { AuthContext } from "@/app/AuthContext";
import { COLLEGE, instituteTypeOf } from "@/institute/instituteKind";
import Navbar from "@/components/ui/Navbar";
import { Panel, useJson, useNf } from "../byViewUi";

const API = "/api/reports/by-view";
const input =
  "mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-700";
const primary = "rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60";

const KNOWN_REASONS = ["not_found", "ambiguous", "not_enrolled"]; // anything else is the server's own message (e.g. a bad section)

const clamp = (text) => {
  const n = Number(text);
  return Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : 0;
};

function Weights({ programmes }) {
  const t = useTranslations("byView");
  const s = useTranslations("byView.settings");
  const nf = useNf();
  const [target, setTarget] = useState("");                 // "" is the whole institute
  const [direct, setDirect] = useState("100");
  const [indirect, setIndirect] = useState("0");
  const [state, setState] = useState({ busy: false, message: "", error: false });
  const [reload, setReload] = useState(0);
  const [inForce, setInForce] = useState(null);

  useEffect(() => {
    let cancelled = false;
    axios.get(`${API}/settings`, { params: target ? { programme: target } : {}, withCredentials: true })
      .then(({ data }) => {
        if (cancelled) return;
        const effective = target ? data.programme : data.institute;
        setInForce(effective);
        setDirect(String(effective.direct_weight));
        setIndirect(String(effective.indirect_weight));
      })
      .catch(() => !cancelled && setState({ busy: false, message: s("failed"), error: true }));
    return () => { cancelled = true; };
  }, [target, reload]); // eslint-disable-line react-hooks/exhaustive-deps

  // The two always add up to 100, so changing one sets the other.
  const changeDirect = (text) => { setDirect(text); setIndirect(String(100 - clamp(text))); };
  const changeIndirect = (text) => { setIndirect(text); setDirect(String(100 - clamp(text))); };

  const call = async (request) => {
    setState({ busy: true, message: "", error: false });
    try {
      await request();
      setState({ busy: false, message: s("saved"), error: false });
      setReload((n) => n + 1);
    } catch (err) {
      setState({ busy: false, message: err?.response?.data?.error || s("failed"), error: true });
    }
  };
  const save = () => call(() => axios.put(`${API}/settings`,
    { direct_weight: clamp(direct), indirect_weight: clamp(indirect), programme: target || null }, { withCredentials: true }));
  const reset = () => call(() => axios.delete(`${API}/settings`, { params: { programme: target }, withCredentials: true }));

  return (
    <Panel title={s("weightsTitle")} note={s("weightsNote")}>
      <div className="grid max-w-3xl grid-cols-1 gap-3 sm:grid-cols-3">
        <label className="text-sm font-medium text-gray-700 sm:col-span-3">
          {s("applyTo")}
          <select className={input} value={target} onChange={(e) => setTarget(e.target.value)}>
            <option value="">{s("institute")}</option>
            {programmes.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        <label className="text-sm font-medium text-gray-700">
          {s("direct")}
          <input className={input} type="number" min="0" max="100" step="any" value={direct} onChange={(e) => changeDirect(e.target.value)} />
        </label>
        <label className="text-sm font-medium text-gray-700">
          {s("indirect")}
          <input className={input} type="number" min="0" max="100" step="any" value={indirect} onChange={(e) => changeIndirect(e.target.value)} />
        </label>
        <div className="flex items-end gap-2">
          <button type="button" className={primary} disabled={state.busy} onClick={save}>{state.busy ? s("saving") : s("save")}</button>
          {target && inForce?.source === "programme" && (
            <button type="button" disabled={state.busy} onClick={reset} className="rounded px-1 text-sm font-medium text-blue-700 underline-offset-2 hover:underline">{s("reset")}</button>
          )}
        </div>
      </div>
      {inForce && (
        <p className="mt-3 text-sm text-gray-700">
          {s("inForce", { direct: nf.format(inForce.direct_weight), indirect: nf.format(inForce.indirect_weight), source: t(`source.${inForce.source}`) })}
        </p>
      )}
      {state.message && <p role={state.error ? "alert" : "status"} className={`mt-2 text-sm ${state.error ? "text-red-700" : "text-green-800"}`}>{state.message}</p>}
    </Panel>
  );
}

// "EN001, A" per line; the first comma (or tab) splits the enrollment number from the section.
function parseLines(text) {
  return text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean).map((line) => {
    const cut = line.search(/[,\t]/);
    return cut < 0 ? { enrollment_no: line, section: "" } : { enrollment_no: line.slice(0, cut).trim(), section: line.slice(cut + 1).trim() };
  });
}

function Sections({ courses }) {
  const t = useTranslations("byView");
  const s = useTranslations("byView.settings");
  const nf = useNf();
  const [course, setCourse] = useState("");
  const [text, setText] = useState("");
  const [state, setState] = useState({ busy: false, error: "", result: null });

  const apply = async () => {
    const assignments = parseLines(text);
    if (!course || !assignments.length) return setState({ busy: false, error: s("noLines"), result: null });
    setState({ busy: true, error: "", result: null });
    try {
      const { data } = await axios.put(`${API}/sections`, { course, assignments }, { withCredentials: true });
      setState({ busy: false, error: "", result: data });
    } catch (err) {
      setState({ busy: false, error: err?.response?.data?.error || s("failed"), result: null });
    }
  };

  return (
    <Panel title={s("sectionsTitle")} note={s("sectionsNote")}>
      <div className="max-w-3xl space-y-3">
        <label className="block text-sm font-medium text-gray-700">
          {t("filters.course")}
          <select className={input} value={course} onChange={(e) => setCourse(e.target.value)}>
            <option value="">{t("filters.choose")}</option>
            {courses.map((c) => <option key={c.id} value={c.id}>{c.code ? `${c.name} (${c.code})` : c.name}</option>)}
          </select>
        </label>
        <textarea className={`${input} h-40 font-mono`} value={text} onChange={(e) => setText(e.target.value)} placeholder={s("sectionsPlaceholder")}
          aria-label={s("sectionsTitle")} />
        <button type="button" className={primary} disabled={state.busy} onClick={apply}>{state.busy ? s("saving") : s("assign")}</button>
        {state.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
        {state.result && (
          <div role="status" className="text-sm text-gray-800">
            <p className="font-medium text-green-800">{s("assigned", { n: nf.format(state.result.updated) })}</p>
            {state.result.not_updated.length > 0 && (
              <>
                <p className="mt-1 font-medium">{s("notApplied")}</p>
                <ul className="list-disc pl-5 text-gray-700">
                  {state.result.not_updated.map((p, i) => (
                    <li key={i}>{p.enrollment_no}: {KNOWN_REASONS.includes(p.reason) ? s(`reasons.${p.reason}`) : p.reason}</li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}
      </div>
    </Panel>
  );
}

export default function ByViewSettingsPage() {
  const t = useTranslations("byView");
  const { user } = useContext(AuthContext);
  const isCollege = instituteTypeOf(user) === COLLEGE;
  const filters = useJson(`${API}/filters`, {}, isCollege);

  return (
    <div className="min-h-screen" style={{ backgroundColor: user?.color || "#ff7f10" }}>
      <Navbar title={t("settings.title")} />
      <div className="mx-auto max-w-7xl space-y-5 p-4 sm:p-6">
        <div className="text-white">
          <nav aria-label="breadcrumb" className="text-sm">
            <Link href="/admin/reports/by-view" className="underline-offset-2 hover:underline">{t("title")}</Link>
            <span aria-hidden="true"> › </span>
            <span aria-current="page">{t("settings.title")}</span>
          </nav>
          <h1 className="mt-1 text-2xl font-bold">{t("settings.title")}</h1>
        </div>
        {!isCollege || filters.failed === "college" ? (
          <p role="status" className="rounded-2xl bg-white p-8 text-center font-semibold text-gray-900 shadow-lg">{t("state.collegeOnly")}</p>
        ) : filters.failed === "error" ? (
          <p role="alert" className="rounded-2xl bg-white p-8 text-center font-semibold text-gray-900 shadow-lg">{t("state.error")}</p>
        ) : !filters.data ? (
          <p role="status" className="text-white">{t("state.loading")}</p>
        ) : (
          <>
            <Weights programmes={filters.data.programmes} />
            <Sections courses={filters.data.courses} />
          </>
        )}
      </div>
    </div>
  );
}
