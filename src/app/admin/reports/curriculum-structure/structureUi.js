"use client";
import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import styles from "./structure.module.css";
export const categories=["core","elective","open_elective","project","internship","dissertation","other","unclassified"];
export const colors={core:"#456a94",elective:"#327e77",open_elective:"#7c6aa5",project:"#c28c42",internship:"#5c8eab",dissertation:"#a06b8e",other:"#8795a4",unclassified:"#b85e58"};
export function Composition({ data, category, onCategory, onSemester }) {
  const t=useTranslations("reports.curriculumStructure"),locale=useLocale(),number=n=>new Intl.NumberFormat(locale).format(n);
  const max=Math.max(1,...data.semesters.map(s=>s.total));const catMax=Math.max(1,...Object.values(data.categories));
  const visible=categories.filter(k=>data.categories[k]>0);
  return <div className={styles.charts}>
    <section className={styles.panel} aria-labelledby="semester-composition"><h2 id="semester-composition">{t("semesterChart")}</h2><p className={styles.hint}>{t("chartHint")}</p>
      {!data.semesters.length?<p className={styles.empty}>{t("emptyScope")}</p>:<>
        <div className={styles.axis} aria-hidden="true"><span>0</span><span>{number(max/2)}</span><span>{number(max)}</span></div>
        <div className={styles.semesterBars}>{data.semesters.map(row=><div className={styles.semesterRow} key={row.semester ?? "missing"}>
          <button className={styles.semesterName} onClick={()=>onSemester(row.semester)}>{row.semester===null?t("unknownSemester"):t("semesterNumber",{number:row.semester})}</button>
          <div className={styles.stack}>{categories.filter(k=>row.categories[k]>0).map(k=><button key={k} title={`${t(`categories.${k}`)}: ${row.categories[k]}`}
            aria-label={t("segmentLabel",{semester:row.semester===null?t("unknownSemester"):t("semesterNumber",{number:row.semester}),category:t(`categories.${k}`),count:row.categories[k]})}
            style={{width:`${row.categories[k]/max*100}%`,backgroundColor:colors[k]}} onClick={()=>onSemester(row.semester,k)}/>)}</div><b>{number(row.total)}</b>
        </div>)}</div>
        <div className={styles.legend}>{visible.map(k=><span key={k}><i style={{backgroundColor:colors[k]}} aria-hidden="true"/>{t(`categories.${k}`)}</span>)}</div>
      </>}
    </section>
    <section className={styles.panel} aria-labelledby="category-composition"><h2 id="category-composition">{t("categoryChart")}</h2><p className={styles.hint}>{t("categoryHint")}</p>
      {!visible.length?<p className={styles.empty}>{t("emptyScope")}</p>:<div className={styles.categoryBars}>{visible.map(k=><button key={k} aria-pressed={category===k} onClick={()=>onCategory(k)}>
        <span>{t(`categories.${k}`)}</span><b>{number(data.categories[k])}</b><i><span style={{width:`${data.categories[k]/catMax*100}%`,backgroundColor:colors[k]}}/></i>
      </button>)}</div>}
      {data.summary?.needs_classification>0&&<p className={styles.classificationNote}>{t("classificationHint")}</p>}
    </section>
  </div>;
}
export function CourseDetail({ course }) {
  const t=useTranslations("reports.curriculumStructure");
  const params=new URLSearchParams();for(const key of ["programme","department","batch"])if(course[`${key}_id`])params.set(key,course[`${key}_id`]);if(course.semester)params.set("semester",String(course.semester));
  const co=new URLSearchParams(params);co.set("search",(course.code || course.name || "").slice(0,150));
  return <div className={styles.detailContent}><h3>{course.name || t("unnamedCourse")}</h3><p>{course.code || t("notRecorded")}</p>
    <span className={styles.categoryBadge} style={{borderColor:colors[course.category]}}>{t(`categories.${course.category}`)}</span>
    <dl>{["programme","department","batch"].map(k=><div key={k}><dt>{t(k)}</dt><dd>{course[k] || t("unassigned")}</dd></div>)}
      <div><dt>{t("semester")}</dt><dd>{course.semester ?? t("unknownSemester")}</dd></div>
      <div><dt>{t("delivery")}</dt><dd>{course.delivery || t("notRecorded")}</dd></div>
      <div><dt>{t("credits")}</dt><dd>{course.credits===null || course.credits===undefined?t("unavailable"):course.credits}</dd></div>
      <div><dt>{t("savedCategory")}</dt><dd>{course.saved_category || t("notRecorded")}</dd></div>
      <div><dt>{t("categorySource")}</dt><dd>{t(course.category_source==="curriculum_category"?"dedicatedCategory":"courseType")}</dd></div>
    </dl>
    {course.needs_classification && <p className={styles.notice}>{t(`states.${course.classification_state}`)}</p>}
    {course.semester===null && <p className={styles.notice}>{t("missingSemesterHint")}</p>}
    <nav className={styles.related} aria-label={t("relatedReports")}><a href={`/admin/reports/credit-distribution?${params}`}>{t("viewCredits")} ↗</a><a href={`/admin/reports/course-outcome-register?${co}`}>{t("viewCos")} ↗</a></nav>
  </div>;
}
export function Explorer({ data, pager, onClassification, onMissingSemester }) {
  const t=useTranslations("reports.curriculumStructure");const [selected,setSelected]=useState(null),dialog=useRef(null);
  useEffect(()=>{if(selected&&!dialog.current?.open)dialog.current?.showModal();else if(!selected&&dialog.current?.open)dialog.current.close();},[selected]);
  const groups=data.curricula.items;
  return <>
    {data.attention.total>0 && <details className={styles.attention}><summary>{t("attention")} <b>{data.attention.total}</b></summary>
      <div className={styles.attentionActions}>
        <button onClick={onClassification}>{t("needsClassification")} <b>{data.summary.needs_classification}</b></button>
        <button onClick={onMissingSemester}>{t("missingSemester")} <b>{data.summary.missing_semester}</b></button>
      </div>
      <p className={styles.hint}>{t("attentionShown",{shown:data.attention.items.length,total:data.attention.total})}</p>
      <div className={styles.attentionList}>{data.attention.items.map(row=><button key={row.id} onClick={()=>setSelected(row)} aria-haspopup="dialog"><strong>{row.name || t("unnamedCourse")}</strong><span>{row.batch || t("unassigned")} · {row.needs_classification?t("needsClassification"):t("missingSemester")}</span></button>)}</div>
    </details>}
    <section className={styles.panel} aria-labelledby="curriculum-explorer"><h2 id="curriculum-explorer">{t("explorer")}</h2><p className={styles.hint}>{t("explorerHint")}</p>
      {pager}
      {!groups.length?<p className={styles.empty}>{t("noMatches")}</p>:<div className={styles.groups}>{groups.map(group=><details key={group.id} className={styles.batchGroup} open={groups.length===1 || undefined}>
        <summary><span><strong>{group.batch || t("unassigned")}</strong><small>{group.programme || t("unassigned")} · {group.department || t("unassigned")}</small></span><b>{t("courseCount",{count:group.total})} <span aria-hidden="true">⌄</span></b></summary>
        <div className={styles.semesters}>{group.semesters.map(sem=><details className={styles.semesterGroup} key={sem.semester ?? "missing"} open={group.semesters.length===1 || undefined}>
          <summary><strong>{sem.semester===null?t("unknownSemester"):t("semesterNumber",{number:sem.semester})}</strong><span>{t("courseCount",{count:sem.total})} <span aria-hidden="true">⌄</span></span></summary>
          <div className={styles.courseRows}>{sem.courses.map(row=><button key={row.id} onClick={()=>setSelected(row)} className={styles.courseRow} aria-haspopup="dialog">
            <span><strong>{row.name || t("unnamedCourse")}</strong><small>{row.code || t("notRecorded")}{row.delivery?` · ${row.delivery}`:""}</small></span><span className={styles.categoryBadge} style={{borderColor:colors[row.category]}}>{t(`categories.${row.category}`)}</span><span aria-hidden="true">↗</span>
          </button>)}</div>
        </details>)}</div>
      </details>)}</div>}
      {pager}
    </section>
    <dialog ref={dialog} className={styles.drawer} aria-labelledby="curriculum-course-title" onCancel={()=>setSelected(null)} onClose={()=>setSelected(null)}
      onClick={e=>{if(e.target===dialog.current){const r=dialog.current.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)setSelected(null);}}}>
      <div className={styles.drawerTop}><strong id="curriculum-course-title">{t("courseDetails")}</strong><button autoFocus aria-label={t("closeDetails")} onClick={()=>setSelected(null)}>×</button></div>
      {selected&&<CourseDetail course={selected}/>}
    </dialog>
  </>;
}
