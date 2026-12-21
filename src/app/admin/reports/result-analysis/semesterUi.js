"use client";
import c from './semester.module.css';

export const display = value => typeof value === 'number' && Number.isFinite(value) ? Number(value.toFixed(2)).toString() : '—';
export const statusText = {passed:'Passed all enrolled credit courses',failed:'Has failed subjects',review:'Needs review',missing:'No result recorded'};

// A gap starts a new path. Missing or suppressed semesters never become zeros.
export function chartSegments(rows, metric, maximum) {
  const segments=[];
  let current=[];
  rows.forEach((row,index)=>{
    const value=row[metric];
    if(typeof value!=='number'||!Number.isFinite(value)) {
      if(current.length)segments.push(current);
      current=[];
    } else current.push({x:52+index*520/Math.max(1,rows.length-1),y:184-value/maximum*144,value,semester:row.semester});
  });
  if(current.length)segments.push(current);
  return segments;
}

export function TrendChart({rows,metric,maximum,title,description,selected,onSelect}) {
  const segments=chartSegments(rows,metric,maximum);
  return <section className={c.card}>
    <h2>{title}</h2><p className={c.muted}>{description}</p>
    <div className={c.chartScroll}>
      <svg viewBox="0 0 630 235" role="img" aria-label={`${title}. Missing semesters are gaps.`}>
        {[0,.25,.5,.75,1].map(t=><g key={t}><line x1="52" y1={184-t*144} x2="572" y2={184-t*144} stroke="#e3eaf0"/><text x="41" y={189-t*144} textAnchor="end">{display(t*maximum)}</text></g>)}
        {rows.map((r,i)=><text key={r.semester} x={52+i*520/Math.max(1,rows.length-1)} y="216" textAnchor="middle">S{r.semester}</text>)}
        {segments.map((points,i)=><g key={i}><polyline points={points.map(p=>`${p.x},${p.y}`).join(' ')} fill="none" stroke={metric==='pass_pct'?'#2e807b':'#456a96'} strokeWidth="3"/>
          {points.map(p=><g key={p.semester}><circle cx={p.x} cy={p.y} r={selected===p.semester?6:4} fill="white" stroke={metric==='pass_pct'?'#2e807b':'#456a96'} strokeWidth="3"/><text x={p.x} y={p.y-13} textAnchor="middle">{display(p.value)}{maximum===100?'%':''}</text></g>)}
        </g>)}
        {!segments.length&&<text x="315" y="112" textAnchor="middle">No publishable results in this selection</text>}
      </svg>
    </div>
    <div className={c.chips} aria-label={`${title} semester selection`}>{rows.map(r=><button key={r.semester} onClick={()=>onSelect(r.semester)} aria-pressed={selected===r.semester} title={r.projected?'This semester has not finished yet':undefined}>S{r.semester}{r.projected?'*':''}<small>{r[metric]==null?(r.state==='suppressed'?'Small group':'Unavailable'):`n=${display(metric==='average_sgpa'?r.sgpa_students:r.students)}`}</small></button>)}</div>
  </section>;
}

const palette=['#315d86','#3f7a99','#2d807a','#66a29c','#a1c6bc','#a6b8cc','#d1a66f','#b78357','#b85f61','#9e6a81','#8e8b99','#789087'];
const gradeColor=(grade,index)=>grade==='F'||grade==='U'?'#b85f61':palette[index%palette.length];
export function GradeMix({rows,order}) {
  const grades=[...new Set([...order,...rows.flatMap(r=>Object.keys(r.grades))])].filter(g=>rows.some(r=>r.grades[g]));
  return <section className={c.card}><h2>How did course grades change?</h2><p className={c.muted}>Each bar shows graded course results from complete student semesters. One student contributes several course grades.</p>
    {rows.map(r=><div className={c.gradeRow} key={r.semester}><b>S{r.semester}</b><div className={c.stack} aria-label={`Semester ${r.semester} grade mix`}>
      {r.grade_results?grades.map((g,i)=>r.grades[g]>0&&<span key={g} style={{width:`${r.grades[g]/r.grade_results*100}%`,background:gradeColor(g,i)}} title={`${g}: ${r.grades[g]} course results`}>{r.grades[g]/r.grade_results>.09?g:''}</span>):<span className={c.noGrade}>Not available</span>}
    </div><small>{r.grade_results==null?'—':`${r.grade_results} grades`}</small></div>)}
    <div className={c.legend}>{grades.map((g,i)=><span key={g}><i style={{background:gradeColor(g,i)}}/>{g}</span>)}</div>
    <details className={c.muted}><summary>Read exact grade counts</summary><div className={c.tableScroll}><table><thead><tr><th>Semester</th>{grades.map(g=><th key={g}>{g}</th>)}</tr></thead><tbody>{rows.map(r=><tr key={r.semester}><td>S{r.semester}{r.projected?' (projected)':''}</td>{grades.map(g=><td key={g}>{r.grade_results==null?'—':r.grades[g]||0}</td>)}</tr>)}</tbody></table></div></details>
  </section>;
}

export function CoverageTable({rows,selected,onSelect}) {
  return <div className={c.tableScroll}><table><thead><tr><th>Semester</th><th>Result coverage</th><th>Complete results</th><th>Needs review</th><th>Pass %</th><th>Average SGPA</th></tr></thead>
    <tbody>{rows.map(r=><tr key={r.semester} className={selected===r.semester?c.selectedRow:''}><td><button className={c.textButton} onClick={()=>onSelect(r.semester)}>Semester {r.semester}</button>{r.projected&&<small>Not finished yet · projected</small>}</td><td>{r.records_available}/{r.roster}<small>current roster with a result</small></td><td>{display(r.complete)}</td><td>{r.needs_review}</td><td>{r.pass_pct==null?'—':`${display(r.pass_pct)}%`}</td><td>{display(r.average_sgpa)}<small>{r.sgpa_students==null?'Not published':`${r.sgpa_students} valid SGPA records`}</small></td></tr>)}</tbody>
  </table></div>;
}

export function StudentHistory({student}) {
  return <><h3>{student.name}</h3><p className={c.muted}>Roll {student.roll||'not recorded'} · Enrollment {student.enrollment||'not recorded'}</p>
    <p className={c.notice}>These are semester outcomes. Historical failed subjects are not verified outstanding backlogs.</p>
    <div className={c.history}>{student.history.map(h=><details key={h.semester}><summary><span>Semester {h.semester}</span><b>SGPA {display(h.sgpa)}</b><span>{statusText[h.status]}</span></summary>
      {h.issues.length>0&&<ul className={c.issues}>{h.issues.map(t=><li key={t}>{t}</li>)}</ul>}
      <div className={c.tableScroll}><table><thead><tr><th>Course</th><th>Grade</th><th>Marks</th><th>Credits</th></tr></thead><tbody>{h.subjects.map(d=><tr key={d.id}><td>{d.name}<small>{d.code}{!d.required?' · outside credit-bearing enrolment':''}</small></td><td>{d.grade||'Not recorded'}</td><td>{display(d.marks)}</td><td>{display(d.credits)}</td></tr>)}</tbody></table></div>
    </details>)}</div>
  </>;
}
