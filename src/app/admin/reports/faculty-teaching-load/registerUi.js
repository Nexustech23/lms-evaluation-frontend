"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import axios from "axios";
import styles from "./load.module.css";

const BARS = 25, PHONE_ROWS = 5;

function useText() {
  const t = useTranslations("reports.facultyLoad"), locale = useLocale();
  const nf = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  return { t, value: n => (n == null ? "-" : nf.format(n)) };
}

const nameOf = (f, t) => f.name || t("nameMissing");
const byLoad = (a, b) => (b.periods ?? -1) - (a.periods ?? -1) || (a.name || "").localeCompare(b.name || "") || a.id.localeCompare(b.id);

export function SummaryCards({ summary, onFree, onGaps }) {
  const { t, value } = useText();
  const card = (key, number, action) => {
    const inside = <><span>{t(`cards.${key}`)}</span><strong>{value(number)}</strong><small>{t(`cards.${key}Hint`)}</small></>;
    return action && number > 0 ? <button type="button" className={`${styles.card} ${styles[key]}`} onClick={action}>{inside}</button>
      : <div className={`${styles.card} ${styles[key]}`}>{inside}</div>;
  };
  return <div className={styles.cards}>{card("teaching", summary.faculty)}{card("free", summary.free, onFree)}
    {card("gaps", summary.gaps, onGaps)}{card("average", summary.average_periods)}</div>;
}

export function PeriodBars({ faculty, free, onSelect }) {
  const { t, value } = useText();
  const [all, setAll] = useState(false);
  const rows = [...[...faculty].sort(byLoad), ...free.map(f => ({ ...f, courses: 0, free: true }))];
  const maximum = Math.max(1, ...faculty.map(f => f.periods ?? 0));
  const shown = all ? rows : rows.slice(0, BARS);
  return <section className={styles.panel}><h2>{t("barsTitle")}</h2><p className={styles.small}>{t("barsHint")}</p>
    {rows.length ? <ul className={styles.bars}>{shown.map(f => {
      const inside = <><span className={styles.barName}>{nameOf(f, t)}</span>
        <span className={styles.track} aria-hidden="true"><i style={{ width: `${(f.periods ?? 0) / maximum * 100}%` }} /></span>
        <span className={styles.barValue}>{f.free ? t("noCourses") : t("periodCount", { value: value(f.periods) })}</span></>;
      return <li key={f.id}>{f.free ? <div className={styles.bar}>{inside}</div>
        : <button type="button" className={styles.bar} aria-haspopup="dialog" onClick={() => onSelect(f.id)}>{inside}</button>}</li>;
    })}</ul> : <p className={styles.empty}>{t("noTeachers")}</p>}
    {rows.length > BARS && <button type="button" className={styles.link} aria-expanded={all} onClick={() => setAll(!all)}>
      {all ? t("showLess") : t("showAll", { count: value(rows.length) })}</button>}
  </section>;
}

export function DepartmentCoverage({ groups, onSelect }) {
  const { t, value } = useText();
  const total = g => g.assigned + g.unassigned + g.unresolved;
  const maximum = Math.max(1, ...groups.map(total));
  const kinds = ["assigned", "unassigned", ...(groups.some(g => g.unresolved) ? ["unresolved"] : [])];
  return <section className={styles.panel}><h2>{t("coverageTitle")}</h2><p className={styles.small}>{t("coverageHint")}</p>
    <div className={styles.legend}>{kinds.map(k => <span key={k}><i className={styles[k]} aria-hidden="true" />{t(`statuses.${k}`)}</span>)}</div>
    {groups.length ? <ul className={styles.coverage}>{groups.map(g => {
      const gaps = g.unassigned + g.unresolved;
      return <li key={g.id}><div className={styles.coverageHead}><strong>{g.name || t("departmentMissing")}</strong>
          <span>{t("coverageCount", { assigned: value(g.assigned), total: value(total(g)) })}</span></div>
        <div className={styles.stack} aria-hidden="true">{kinds.map(k => <i key={k} className={styles[k]} style={{ width: `${g[k] / maximum * 100}%` }} />)}</div>
        {gaps > 0 && <button type="button" className={styles.link} onClick={() => onSelect(g.id)}>{t("seeGaps", { count: value(gaps) })}</button>}
      </li>;
    })}</ul> : <p className={styles.empty}>{t("noCoursesInScope")}</p>}
  </section>;
}

export function Heatmap({ faculty, free = [], allSessions, onSelect }) {
  const { t, value } = useText();
  const semesters = [...new Set(faculty.flatMap(f => f.semesters.map(s => s.semester)))].sort((a, b) => (a ?? 99) - (b ?? 99));
  const maximum = Math.max(1, ...faculty.flatMap(f => f.semesters.map(s => s.periods ?? 0)));
  if (!faculty.length) return null;
  const level = n => (n > 0 ? Math.min(5, Math.ceil(n / maximum * 5)) : 0);
  const heading = s => (s == null ? t("semesterMissing") : t("semesterShort", { value: value(s) }));
  const rows = [...[...faculty].sort(byLoad), ...free.map(f => ({ ...f, semesters: [], periods: 0 }))];
  return <section className={styles.panel}><h2>{t("heatTitle")}</h2><p className={styles.small}>{t(allSessions ? "heatHintAll" : "heatHint")}</p>
    <div className={styles.scroll} role="region" aria-label={t("heatTitle")} tabIndex={0}><table className={styles.heat}>
      <thead><tr><th scope="col">{t("teacher")}</th>{semesters.map(s => <th scope="col" key={s ?? "none"}>{heading(s)}</th>)}<th scope="col">{t("total")}</th></tr></thead>
      <tbody>{rows.map(f => <tr key={f.id}><th scope="row">{nameOf(f, t)}</th>
        {semesters.map(s => {
          const cell = f.semesters.find(x => x.semester === s);
          return <td key={s ?? "none"}>{cell ? <button type="button" className={styles[`heat${level(cell.periods)}`]} aria-haspopup="dialog"
            aria-label={t("heatCell", { name: nameOf(f, t), semester: heading(s), periods: value(cell.periods), courses: value(cell.courses) })}
            onClick={() => onSelect(f.id, s)}>{value(cell.periods)}</button> : <span className={styles.heatEmpty}><span className={styles.srOnly}>{t("noCourses")}</span></span>}</td>;
        })}<td className={styles.heatTotal}>{value(f.periods)}</td></tr>)}</tbody>
    </table></div>
    <p className={styles.heatKey} aria-hidden="true">{t("heatFew")}{[1, 2, 3, 4, 5].map(n => <i key={n} className={styles[`heat${n}`]} />)}{t("heatMany")}</p>
  </section>;
}

function Periods({ amount, missing, zero }) {
  const { t, value } = useText();
  return <span>{value(amount)}{missing > 0 && <small>{t("periodsMissing", { count: value(missing) })}</small>}
    {zero > 0 && <small className={styles.warn}>{t("zeroCheck", { count: value(zero) })}</small>}</span>;
}

// On a phone each row is a card, so only the first few show until the reader asks for the rest.
function PhoneMore({ total, open, onToggle }) {
  const { t, value } = useText();
  return total > PHONE_ROWS ? <button type="button" className={styles.phoneMore} aria-expanded={open} onClick={onToggle}>
    {open ? t("showLess") : t("phoneMore", { count: value(total - PHONE_ROWS) })}</button> : null;
}

export function FacultyTable({ faculty, onSelect }) {
  const { t, value } = useText();
  const [open, setOpen] = useState(false);
  return <section className={styles.panel}><h2>{t("teacherTable")}</h2>
    {!faculty.length ? <p className={styles.empty}>{t("noMatchedTeachers")}</p>
    : <div className={styles.scroll} role="region" aria-label={t("teacherTable")} tabIndex={0}><table className={`${styles.table} ${open ? "" : styles.short}`}>
      <thead><tr>{["teacher", "designation", "departmentOfCourses", "courses", "subjects", "credits", "periods"].map(k => <th scope="col" key={k}>{t(k)}</th>)}
        <th scope="col"><span className={styles.srOnly}>{t("viewCourses")}</span></th></tr></thead>
      <tbody>{[...faculty].sort(byLoad).map(f => <tr key={f.id}><th scope="row">{nameOf(f, t)}
          {f.employee_code && <small>{f.employee_code}</small>}{f.inactive && <small>{t("inactive")}</small>}</th>
        <td data-label={t("designation")}>{f.designation || "-"}</td><td className={styles.wideOnly} data-label={t("departmentOfCourses")}>{f.departments.join(", ") || "-"}</td>
        <td data-label={t("courses")}>{value(f.courses)}</td><td data-label={t("subjects")}>{value(f.subjects)}</td><td className={styles.wideOnly} data-label={t("credits")}>{value(f.credits)}</td>
        <td data-label={t("periods")}><Periods amount={f.periods} missing={f.periods_missing + f.periods_invalid} zero={f.periods_zero} /></td>
        <td><button type="button" className={styles.link} aria-haspopup="dialog" onClick={() => onSelect(f.id)}>{t("viewCourses")}</button></td></tr>)}</tbody>
    </table></div>}<PhoneMore total={faculty.length} open={open} onToggle={() => setOpen(!open)} /></section>;
}

export function FreeTeachers({ faculty, allSessions }) {
  const { t, value } = useText();
  return <section className={styles.panel}><div className={styles.sectionHead}><h2>{t("freeTitle")}</h2><span className={styles.count}>{value(faculty.length)}</span></div>
    <p className={styles.small}>{t(allSessions ? "freeHintAll" : "freeHint")}</p>
    {faculty.length ? <ul className={styles.freeList}>{faculty.map(f => <li key={f.id}><strong>{nameOf(f, t)}</strong>
      <span>{[f.designation, f.employee_code].filter(Boolean).join(" · ") || "-"}</span></li>)}</ul> : <p className={styles.empty}>{t("noFree")}</p>}
  </section>;
}

export function CourseTable({ courses }) {
  const { t, value } = useText();
  const [open, setOpen] = useState(false);
  if (!courses.length) return <p className={styles.empty}>{t("noMatches")}</p>;
  return <><div className={styles.scroll} role="region" aria-label={t("courseTable")} tabIndex={0}><table className={`${styles.table} ${open ? "" : styles.short}`}><thead><tr>
    {["course", "department", "batch", "semester", "teacher", "credits", "periods"].map(k => <th scope="col" key={k}>{t(k)}</th>)}
  </tr></thead><tbody>{courses.map(c => <tr key={c.id}><th scope="row">{c.name || "-"}{c.code && <small>{c.code}</small>}</th>
    <td className={styles.wideOnly} data-label={t("department")}>{c.department || "-"}</td><td data-label={t("batch")}>{c.batch || "-"}</td><td data-label={t("semester")}>{value(c.semester)}</td>
    <td data-label={t("teacher")}>{c.allocation === "assigned" ? <span>{c.faculty_name || t("nameMissing")}{c.inactive && <small>{t("inactive")}</small>}</span>
      : <span className={styles.badge}>{t(`statuses.${c.allocation}`)}</span>}</td>
    <td className={styles.wideOnly} data-label={t("credits")}>{value(c.credits)}</td>
    <td data-label={t("periods")}><span>{value(c.periods)}{c.periods_status === "zero" && <small className={styles.warn}>{t("zeroOne")}</small>}
      {c.periods_status === "invalid" && <small>{t("invalid")}</small>}</span></td>
  </tr>)}</tbody></table></div><PhoneMore total={courses.length} open={open} onToggle={() => setOpen(!open)} /></>;
}

// The courses of one teacher, read when the panel opens.
export function TeacherPanel({ open, api, params, teacher, onClose }) {
  const { t, value } = useText();
  const dialog = useRef(null), query = useRef(params);
  const [state, setState] = useState({});
  const { id, semester } = open;
  useEffect(() => {
    const controller = new AbortController();
    if (!dialog.current.open) dialog.current.showModal();
    axios.get(api, { params: { ...query.current, ...(semester ? { semester } : {}), faculty: id, status: "assigned", page_size: 100 },
      signal: controller.signal, withCredentials: true, timeout: 20000 })
      .then(({ data }) => { if (!controller.signal.aborted) setState({ data }); })
      .catch(() => { if (!controller.signal.aborted) setState({ failed: true }); });
    return () => controller.abort();
  }, [api, id, semester]);
  // A box for "semester not recorded" has no semester to ask the server for, so those courses are picked here.
  const all = state.data?.courses.items || [];
  const items = semester === null ? all.filter(c => c.semester == null) : all;
  const total = semester === null ? items.length : state.data?.courses.total;
  const outside = e => {
    const r = dialog.current.getBoundingClientRect();
    if (e.target === dialog.current && e.clientX < r.left) dialog.current.close();
  };
  return <dialog ref={dialog} className={styles.drawer} aria-labelledby="teacher-panel" onClose={onClose} onClick={outside}>
    <div className={styles.drawerTop}><div><h2 id="teacher-panel">{teacher ? nameOf(teacher, t) : t("teacher")}</h2>
      <p className={styles.small}>{[teacher?.designation, semester ? t("semesterShort", { value: value(semester) }) : ""].filter(Boolean).join(" · ")}</p></div>
      <button type="button" autoFocus aria-label={t("close")} onClick={() => dialog.current.close()}>×</button></div>
    {state.failed ? <p role="alert" className={styles.notice}>{t("panelFailed")}</p> : !state.data ? <p role="status">{t("panelLoading")}</p> : <>
      <p className={styles.panelCount}>{t("courseCount", { count: value(total) })}</p>
      <ul className={styles.panelList}>{items.map(c => <li key={c.id}><div><strong>{c.name || "-"}</strong>
        <small>{[c.code, c.batch, c.semester == null ? "" : t("semesterShort", { value: value(c.semester) })].filter(Boolean).join(" · ")}</small></div>
        <span>{t("periodCount", { value: value(c.periods) })}{c.periods_status === "zero" && <small className={styles.warn}>{t("zeroOne")}</small>}</span></li>)}</ul>
      {total > items.length && <p className={styles.small}>{t("panelMore", { shown: value(items.length), total: value(total) })}</p>}</>}
  </dialog>;
}
