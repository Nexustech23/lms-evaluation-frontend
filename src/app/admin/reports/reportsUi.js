"use client";

// Small pieces shared by the Reports pages: a number tile, a chart card with a "view data" table, and loading boxes.
// A number the app cannot work out is shown as "-" with the reason underneath, never as 0.

import { useState } from "react";
import Link from "next/link";
import { FaArrowDown, FaArrowUp, FaCheckCircle, FaExclamationTriangle, FaMinus } from "react-icons/fa";

export const ANCHOR = "#1d4ed8"; // one anchor colour for chart marks; a failing grade uses the contrasting FAIL colour
export const FAIL = "#dc2626";

// Grades are ordered, so passing grades share one hue and get lighter from best to worst; failing grades keep the contrasting
// colour. The number is always printed too, so colour is never the only way to read a grade.
export function gradeFill(grade, orderedGrades, failGrades) {
  if (failGrades.includes(grade)) return FAIL;
  const passing = orderedGrades.filter((g) => !failGrades.includes(g));
  const index = Math.max(passing.indexOf(grade), 0);
  const lightness = passing.length > 1 ? 30 + (index / (passing.length - 1)) * 32 : 40;
  return `hsl(221, 83%, ${Math.round(lightness)}%)`;
}

export function Skeleton({ className = "" }) {
  return <div aria-hidden="true" className={`animate-pulse rounded-2xl bg-white/60 ${className}`} />;
}

export function SectionTitle({ id, children, aside }) {
  return (
    <div id={id} className="scroll-mt-24 flex flex-wrap items-baseline justify-between gap-2">
      <h2 className="inline-block rounded-lg bg-white px-3 py-1 text-lg font-bold text-gray-900 shadow">{children}</h2>
      {aside}
    </div>
  );
}

// The direction of a change is told with an icon and a word, never by colour alone.
function Comparison({ compare }) {
  if (!compare) return null;
  const Icon = compare.direction === "up" ? FaArrowUp : compare.direction === "down" ? FaArrowDown : FaMinus;
  return (
    <p className="mt-1 flex items-center gap-1.5 text-xs text-gray-600">
      <Icon aria-hidden="true" className="shrink-0 text-gray-500" size={10} />
      <span className="sr-only">{compare.directionText}: </span>
      <span>{compare.text}</span>
    </p>
  );
}

const CARD = "min-w-0 rounded-2xl bg-white p-4 shadow-lg";
const LINKED =
  "block transition hover:shadow-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700";

// A number tile. With `href` the whole tile is one link to the report behind the number.
// `help` is a one-line definition opened by a "?" button (works by tap and keyboard, not only by hover); `flag` is a short
// plain-words note such as "Low number".
export function Tile({ label, value, lines = [], reason, compare, progress, href, help, helpLabel, flag, spark, sparkLabel }) {
  const [helpOpen, setHelpOpen] = useState(false);
  const missing = value === null || value === undefined;
  const Shell = href ? Link : "div";
  const shellClass = href ? `-m-4 block rounded-2xl p-4 ${LINKED}` : undefined;
  return (
    <div className={`${CARD} relative`}>
      <Shell {...(href ? { href } : {})} className={shellClass}>
        <p className={`text-sm font-medium text-gray-600 ${help ? "pr-7" : ""}`}>{label}</p>
        <p className={`mt-1 text-3xl font-bold ${missing ? "text-gray-400" : "text-gray-900"}`}>{missing ? "-" : value}</p>
        {missing && reason && <p className="mt-1 text-xs text-gray-500">{reason}</p>}
        {!missing && flag && <p className="mt-1 text-xs font-medium text-amber-800">{flag}</p>}
        {!missing && progress !== undefined && (
          <div className="mt-2 h-1.5 w-full rounded-full bg-gray-200" role="presentation">
            <div className="h-1.5 rounded-full" style={{ width: `${progress}%`, backgroundColor: ANCHOR }} />
          </div>
        )}
        {!missing && <Comparison compare={compare} />}
        {!missing && spark && spark.length > 1 && <Sparkline values={spark} label={sparkLabel} />}
        {!missing &&
          lines.map((line) => (
            <p key={line} className="mt-1 text-xs text-gray-600">
              {line}
            </p>
          ))}
      </Shell>
      {help && (
        <>
          <button
            type="button"
            onClick={() => setHelpOpen((v) => !v)}
            aria-expanded={helpOpen}
            aria-label={helpLabel}
            className="absolute right-3 top-3 z-10 inline-flex h-6 w-6 items-center justify-center rounded-full border border-gray-300 text-xs font-bold text-gray-700 hover:bg-gray-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-700"
          >
            ?
          </button>
          {helpOpen && <p className="mt-2 border-t border-gray-100 pt-2 text-xs text-gray-700">{help}</p>}
        </>
      )}
    </div>
  );
}

// A tiny line of the last few semesters. Decoration only: the same numbers are read out in `label` and shown in the report.
function Sparkline({ values, label }) {
  const w = 96;
  const h = 24;
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const span = hi - lo || 1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * (w - 6) + 3, h - 3 - ((v - lo) / span) * (h - 6)]);
  return (
    <div className="mt-2">
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" focusable="false">
        <polyline points={pts.map((p) => p.join(",")).join(" ")} fill="none" stroke={ANCHOR} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r="3" fill={ANCHOR} />
      </svg>
      {label && <span className="sr-only">{label}</span>}
    </div>
  );
}

// A card in the report catalogue: what the report answers, who it is for, and whether its data is ready.
export function CatalogueCard({ step, href, name, question, status, meta = [], compact = false }) {
  const Icon = status.tone === "fix" ? FaExclamationTriangle : status.tone === "ok" ? FaCheckCircle : FaMinus;
  const color = status.tone === "fix" ? "text-amber-700" : status.tone === "ok" ? "text-green-700" : "text-gray-500";
  return (
    <Link href={href} className={`${CARD} ${LINKED} ${compact ? "!p-3" : ""}`}>
      <div className={compact ? "flex flex-col gap-1" : "flex items-start justify-between gap-2"}>
        <p className="text-base font-semibold text-gray-900">
          <span className="mr-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-blue-50 text-xs font-bold text-blue-800">
            {step}
          </span>
          {name}
        </p>
        <span className={`inline-flex items-center gap-1 text-xs font-medium ${compact ? "" : "shrink-0"} ${color}`}>
          <Icon aria-hidden="true" size={12} />
          {status.text}
        </span>
      </div>
      {compact ? (
        <p className="mt-1 text-xs text-gray-700">{question}</p>
      ) : (
        <>
          <p className="mt-2 text-sm text-gray-700">{question}</p>
          <p className="mt-3 text-xs text-gray-500">{meta.join(" · ")}</p>
        </>
      )}
    </Link>
  );
}

// A chart with a title, a note about what it covers, and a table of the same numbers for people who cannot see the chart.
export function ChartCard({ title, note, finding, empty, emptyText, viewLabel, hideLabel, columns, rows, children, className = "", height = 220 }) {
  const [open, setOpen] = useState(false);
  return (
    <figure className={`min-w-0 rounded-2xl bg-white p-4 shadow-lg ${className}`}>
      <figcaption className="mb-2">
        <span className="block text-base font-semibold text-gray-900">{title}</span>
        {note && <span className="block text-xs text-gray-500">{note}</span>}
        {finding && <span className="mt-1 block text-sm text-gray-800">{finding}</span>}
      </figcaption>
      {empty ? (
        <p className="flex items-center justify-center text-center text-sm text-gray-500" style={{ height: 220 }}>{emptyText}</p>
      ) : (
        <>
          <div className="w-full" style={{ height }} role="img" aria-label={title}>
            {children}
          </div>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            className="mt-2 rounded px-1 text-sm font-medium text-blue-700 underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-700"
          >
            {open ? hideLabel : viewLabel}
          </button>
          {open && (
            <div className="mt-2 overflow-x-auto" tabIndex={0} role="region" aria-label={title}>
              <table className="w-full min-w-[260px] text-sm">
                <thead>
                  <tr className="border-b border-gray-200 text-left text-gray-600">
                    {columns.map((c, i) => (
                      <th key={c} className={`py-1.5 pr-3 font-semibold ${i > 0 ? "text-right" : ""}`}>
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row[0]} className="border-b border-gray-100">
                      {row.map((cell, i) => (
                        <td key={i} className={`py-1.5 pr-3 ${i > 0 ? "text-right tabular-nums" : "font-medium"}`}>
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </figure>
  );
}

// A subject x semester table: the number is always printed, the red only helps the eye. Darker red = lower pass %.
// A group under 10 students shows "<10" and no colour; a subject not taken that semester shows a dash.
export function Heatmap({ semesters, rows, semesterLabel, hiddenLabel, nf, title }) {
  const fill = (pass) => `hsl(0, 70%, ${Math.round(97 - ((100 - pass) / 100) * 40)}%)`;
  return (
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={title}>
      <table className="w-full min-w-[420px] text-sm">
        <thead>
          <tr className="border-b border-gray-200 text-left text-gray-600">
            <th scope="col" className="py-2 pr-3 font-semibold" />
            {semesters.map((s) => (
              <th key={s} scope="col" className="px-2 py-2 text-center font-semibold">{semesterLabel} {s}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.name} className="border-b border-gray-100">
              <th scope="row" className="py-2 pr-3 text-left font-medium text-gray-900">{row.name}</th>
              {row.cells.map((c) => (
                <td key={c.semester} className="px-2 py-2 text-center tabular-nums text-gray-900"
                  style={c.pass_pct !== null && c.pass_pct !== undefined ? { backgroundColor: fill(c.pass_pct) } : undefined}>
                  {c.state === "suppressed" ? (
                    <span className="text-gray-600">{hiddenLabel}</span>
                  ) : c.pass_pct === null || c.pass_pct === undefined ? (
                    <span className="text-gray-400">-</span>
                  ) : (
                    <>
                      <span className="font-semibold">{nf.format(c.pass_pct)}%</span>
                      <span className="block text-xs text-gray-700">{nf.format(c.appeared)}</span>
                    </>
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
