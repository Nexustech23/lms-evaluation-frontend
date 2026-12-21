export const bloom={1:'Remember',2:'Understand',3:'Apply',4:'Analyse',5:'Evaluate',6:'Create'};
export const number=value=>typeof value==='number'&&Number.isFinite(value)?Number(value.toFixed(2)).toString():'—';
export function questions(rows,search='',missing='all'){
 const needle=search.trim().toLowerCase();return rows.filter(r=>(!needle||(/^co\d+$/.test(needle)?r.cos.includes(needle.toUpperCase()):[r.label,r.text,r.section,...r.cos].join(' ').toLowerCase().includes(needle)))&&(missing==='all'||(missing==='issues'?r.issues.length>0:!r[missing]||(Array.isArray(r[missing])&&!r[missing].length))));
}
// Several offerings share a course name, so the list shows batch and semester, and flags courses without papers.
export function courseLabel(c){
 return [c.name,c.batch,c.semester?`Sem ${c.semester}`:null].filter(Boolean).join(' · ')+(c.has_papers===false?' (no papers)':'');
}
export const paperSource=source=>source==='exam'?'Uploaded exam':'Generated paper';
