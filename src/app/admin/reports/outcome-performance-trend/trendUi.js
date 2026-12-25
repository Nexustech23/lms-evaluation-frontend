export const shown=n=>typeof n==='number'&&Number.isFinite(n)?`${Number(n.toFixed(2))}%`:'-';
export const change=n=>typeof n==='number'&&Number.isFinite(n)?`${n>0?'+':''}${Number(n.toFixed(2))} points`:'-';
export const shortYear=y=>typeof y==='string'&&/^\d{4}-\d{4}$/.test(y)?`${y.slice(0,4)}-${y.slice(7)}`:'Year not known';
export function chartRows(data){
  const values=data.rows.map(r=>{const c=r.cells[data.selected_code]||{};return {...r,label:data.mode==='years'?r.academic_year:r.batch_label,actual:c.percent??null,target:c.target??null,status:c.status,delta:c.delta,note:c.comparison_note,statement:c.statement};});
  if(data.mode!=='years'||values.length<2)return values;
  const result=[];
  for(let year=Number(values[0].academic_year.slice(0,4));year<=Number(values.at(-1).academic_year.slice(0,4));year++){
    const label=`${year}-${year+1}`;result.push(values.find(r=>r.academic_year===label)||{label,actual:null,target:null,note:'No recorded period'});
  }
  return result;
}
export const canConnect=data=>data.rows.every((r,i)=>!i||r.cells[data.selected_code]?.delta!=null);

// Current results from the latest Direct PO / PSO report. A missing value stays empty, never 0.
const REASONS={no_report:'No Direct report yet',no_courses:'No courses in this semester',inconsistent:'Saved values do not add up; rebuild the report'};
export function liveLabel(cell,state){
  if(REASONS[state])return REASONS[state];
  if(!cell)return 'Not defined';
  if(cell.status==='suppressed')return 'Hidden: fewer than 10 students';
  if(cell.status==='not_mapped')return 'No course maps to it';
  if(cell.percent==null)return 'Not available';
  const partial=cell.status==='partial'?` · ${cell.included_courses} of ${cell.included_courses+cell.blocked_courses} courses`:'';
  if(cell.target==null)return `Target not set${partial}`;
  return `${cell.percent>=cell.target?'Above target':'Below target'}${partial}`;
}
export function liveRows(live,code,view){
  const rows=view==='journey'?live?.journey||[]:live?.batches||[];
  return rows.map(r=>{const cell=r.cells?.[code];return {key:`${r.batch}-${r.semester}`,semester:r.semester,label:view==='journey'?`S${r.semester}`:r.batch_label,
    sub:shortYear(r.academic_year),actual:cell?.percent??null,target:cell?.target??null,note:liveLabel(cell,r.state),state:r.state,synthetic:r.synthetic,generated:r.generated_at,courses:r.courses};});
}
export function latestLive(live,code){
  const rows=liveRows(live,code,'journey');
  return [...rows].reverse().find(r=>r.actual!=null)||null;
}

// The chosen batch's result in the chosen semester (not its latest semester), or null when there is none.
export function semesterLive(live,code,semester){
  return liveRows(live,code,'journey').find(r=>String(r.semester)===String(semester))||null;
}

// Which two saved years the change compares, in plain words, and whether the newest year was left out.
export function changeHint(summary){
  if(summary?.last_change==null)return 'Needs two comparable saved years';
  const from=summary.change_from,to=summary.change_to;
  if(!from||!to)return 'In percentage points';
  const who=summary.change_same_batch?`${to.batch_label} only`:`${from.batch_label} vs ${to.batch_label} (different batches)`;
  const left=summary.newest_not_compared?` · ${shortYear(summary.newest_not_compared.academic_year)} calculated differently, not compared`:'';
  return `${shortYear(from.academic_year)} → ${shortYear(to.academic_year)} · ${who}${left}`;
}

// The same, short enough for a tile: at most two brief lines. changeHint gives the full wording (hover text).
export function changeLines(summary){
  if(summary?.last_change==null)return ['Needs two comparable saved years',null];
  const from=summary.change_from,to=summary.change_to;
  if(!from||!to)return ['In percentage points',null];
  const left=summary.newest_not_compared?`${shortYear(summary.newest_not_compared.academic_year)} not compared`:null;
  return [`${shortYear(from.academic_year)} → ${shortYear(to.academic_year)} · ${summary.change_same_batch?'same batch':'different batches'}`,left];
}
