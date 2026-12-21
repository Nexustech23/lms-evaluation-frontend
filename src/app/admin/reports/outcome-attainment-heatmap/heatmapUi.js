"use client";
import Link from 'next/link';
import c from './heatmap.module.css';

export const number=value=>typeof value==='number'&&Number.isFinite(value)?Number(value.toFixed(3)).toString():'—';
const short={met:'Met',below:'Below',target_missing:'No target',unavailable:'Unavailable',suppressed:'Hidden',unmapped:'N/A',stale:'Saved',not_defined:'—'};
export function valueText(cell,family){return cell.value==null?'—':family==='CO'?`${number(cell.value)} / ${number(cell.scale)}`:`${number(cell.value)}%`;}

export function SummaryCards({data,stale,unverified=false}) {
  const s=data.summary||{},missing=(s.target_missing||0)+(s.unavailable||0),hidden=s.suppressed||0;
  const unknown=stale||unverified;
  const cards=[
    ['Courses in view',data.total,`${data.scope_courses} offerings in the academic selection`],
    ['Target met',unknown?null:s.met||0,unknown?'Current verdict unavailable':'Outcome cells meeting their saved targets'],
    ['Below target',unknown?null:s.below||0,unknown?'Latest verification needed':'Outcome cells below their saved targets'],
    [stale?'Saved cells awaiting update':unverified?'Saved verdict cells':'Need evidence / target',stale?s.stale||0:unverified?(s.met||0)+(s.below||0)+(s.stale||0):missing+hidden,unknown?'Historical results remain available':'Missing evidence, missing target or hidden coverage'],
  ];
  return <><div className={c.metrics} data-stale={unknown?'true':undefined}>{cards.map(([label,value,hint])=><div key={label} className={c.metric}><span>{label}</span><strong>{value===null?'—':value}</strong><small>{hint}</small></div>)}</div>
    <div className={c.quality}><span>Missing evidence / target <b>{missing}</b></span><span>Hidden coverage <b>{hidden}</b></span><span>No positive mapping <b>{s.unmapped||0}</b></span><span>Counts refer to outcome cells, not students.</span></div></>;
}

export function Heatmap({data,family,onSelect,selected,unverified=false}){
  return <div className={c.matrixScroll} tabIndex={0} role="region" aria-label={`${family} attainment heatmap. Scroll horizontally for more outcomes.`}>
    <table className={c.matrix} role="table" aria-label={`${family} course attainment values`}><thead><tr><th scope="col">Course offering</th>{data.columns.map(col=><th scope="col" key={col.code} title={col.statement}>{col.code}</th>)}</tr></thead>
      <tbody>{data.rows.map(row=><tr key={row.id}><th scope="row"><b>{row.name}</b><small>{row.code||'Code not recorded'} · {row.batch} · S{row.semester??'—'}</small></th>{data.columns.map(col=>{
        const cell=row.cells[col.code],active=selected?.course===row.id&&selected?.code===col.code;
        const status=unverified&&['met','below'].includes(cell.status)?'stale':cell.status;
        const label=unverified?'Saved result; latest state not verified':cell.label;
        return <td key={col.code}><button disabled={cell.status==='not_defined'} className={c.cell} data-status={status} aria-pressed={active}
          aria-label={`${row.name}, ${col.code}, ${valueText(cell,family)}, ${label}`} title={`${col.code}: ${label}. Target ${number(cell.target)}. Open calculation evidence.`}
          onClick={()=>onSelect(row.id,col.code)}><strong>{valueText(cell,family)}</strong><span>{short[status]}</span></button></td>;
      })}</tr>)}</tbody>
    </table>
    {!data.rows.length&&<p className={c.empty}>No courses match these filters. Change the search or status selection.</p>}
    {data.rows.length>0&&!data.columns.length&&<p className={c.empty}>No declared {family} outcomes in this saved report. Check the programme outcome register.</p>}
  </div>;
}

export function CourseBars({course,family,selected,onSelect}){
  return <section className={c.bars}><h3>Compare this course’s {family} outcomes</h3><p className={c.muted}>Bar = saved attainment. Marker = saved target. {family==='CO'?'Levels use this course’s scale.':'Percentages use a 0–100 scale.'}</p>
    {Object.values(course.cells).filter(cell=>cell.status!=='not_defined').map(cell=><button className={c.barRow} key={cell.code} aria-pressed={selected===cell.code} onClick={()=>onSelect(course.id,cell.code)}>
      <b>{cell.code}</b><span className={c.track}><i data-status={cell.status} style={{width:`${cell.value==null||!cell.scale?0:cell.value/cell.scale*100}%`}}/>{cell.target!=null&&cell.scale>0&&<em style={{left:`${cell.target/cell.scale*100}%`}}/>}</span><span>{valueText(cell,family)}<small>{cell.label}</small></span>
    </button>)}
  </section>;
}

export function CellDetail({detail,onSelect,links}){
  const {course,family}=detail,cell=course.selected;
  return <><span className={c.eyebrow}>{family} · SAVED CALCULATION</span><h2>{course.name}</h2><p className={c.muted}>{course.code||'Code not recorded'} · {course.department} · {course.batch} · Semester {course.semester??'—'}</p>
    <section className={c.focus} data-status={cell.status}><div><span>{cell.code}</span><strong>{valueText(cell,family)}</strong><small>{cell.label}</small></div><div><span>Saved target</span><strong>{number(cell.target)}{family!=='CO'&&cell.target!=null?'%':''}</strong><small>{cell.students==null?'Assessed-student coverage not publishable':`${cell.students} ${family==='CO'?'eligible assessed students':'minimum assessed students across applicable COs'}`}</small></div></section>
    <p className={c.statement}>{cell.statement||'Outcome statement not recorded.'}</p>
    {cell.status==='unmapped'&&<p className={c.notice}>This outcome has no positive mapping weights. It is not a zero achievement result.</p>}
    {cell.status==='suppressed'&&<p className={c.notice}>A group under 10, or unknown assessed-student coverage, does not publish an attainment value. Individual student data is not shown here.</p>}
    {detail.stale&&<p className={c.notice}>Source records changed. These are historical saved values; target verdicts remain unavailable until a new source snapshot is published.</p>}
    <CourseBars course={course} family={family} selected={cell.code} onSelect={onSelect}/>
    <details className={c.evidence} open><summary>How was {cell.code} calculated?</summary>
      {family!=='CO'&&<p className={c.muted}>Attained mapping weight: {number(course.attained_weight)} / applicable mapping weight: {number(course.total_weight)}.</p>}
      <div className={c.evidenceScroll}><table><thead><tr>{(family==='CO'?['Assessment category','Component','Weight %','Level','Achievement %']:['CO','Mapping weight','CO level','CO target','Attained weight']).map(t=><th scope="col" key={t}>{t}</th>)}</tr></thead>
        <tbody>{course.evidence.map((e,i)=><tr key={i}>{(family==='CO'?[e.category,e.component,number(e.weight),number(e.level),number(e.achievement_percent)]:[e.code,number(e.weight),number(e.score),number(e.target),number(e.counted_weight)]).map((v,j)=><td key={j}>{v??'—'}</td>)}</tr>)}</tbody></table></div>
      {!course.evidence.length&&<p className={c.muted}>No calculation detail is available in this snapshot.</p>}
      <p className={c.muted}>{course.formula}</p>
    </details>
    {!!course.issues.length&&<details className={c.evidence}><summary>Source issues · {course.issues.length}</summary><ul>{course.issues.map((t,i)=><li key={i}>{t}</li>)}</ul></details>}
    <div className={c.links}><Link href={links.register}>Course outcomes ↗</Link><Link href={links.mapping}>{family==='PSO'?'PSO mapping evidence ↗':'Mapping matrix ↗'}</Link><Link href={links.attainment}>Full attainment report ↗</Link></div>
  </>;
}
