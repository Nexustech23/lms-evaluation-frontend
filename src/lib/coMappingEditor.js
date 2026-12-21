export const normalOutcomeCode=value=>String(value??'').replace(/[\s_-]/g,'').toUpperCase();
export function editableCOs(rows=[]){return rows.map(row=>({...row,__mappingKey:normalOutcomeCode(row.co_code)}));}
export function normalizeMapping(raw={}){
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new Error('Saved mapping is malformed. Ask your administrator to review it.');
  const result=new Map();
  for(const [co,weights] of Object.entries(raw)){
    const key=normalOutcomeCode(co);
    if(result.has(key)||!weights||typeof weights!=='object'||Array.isArray(weights))throw new Error('Saved mapping contains duplicate codes or malformed rows.');
    const row=new Map();
    for(const [code,value] of Object.entries(weights)){
      const normalized=normalOutcomeCode(code);
      if(row.has(normalized))throw new Error('Saved mapping contains duplicate outcome codes.');
      row.set(normalized,value);
    }
    result.set(key,Object.fromEntries(row));
  }
  return Object.fromEntries(result);
}
export function mappingColumns(po=[],pso=[],matrix={},family='PO'){
  const declared=(family==='PSO'?pso:po).map(row=>({code:normalOutcomeCode(row.pso_code||row.po_code),description:row.description||'',declared:true}));
  const columns=new Map(declared.map(row=>[row.code,row]));
  for(const row of Object.values(matrix))for(const code of Object.keys(row||{})){
    if((code.startsWith('PSO')?'PSO':'PO')===family&&!columns.has(code))columns.set(code,{code,description:'Not defined in this programme',declared:false});
  }
  return [...columns.values()].sort((a,b)=>a.code.localeCompare(b.code,undefined,{numeric:true}));
}
export function changeMapping(matrix,co,outcome,value){
  const row={...(matrix[co]||{})};
  if(value==='')delete row[outcome];
  else{
    const number=Number(value);
    if(![0,1,2,3].includes(number))throw new Error('Use blank, 0, 1, 2 or 3.');
    row[outcome]=number;
  }
  return {...matrix,[co]:row};
}
export function mappingDraft(rows,matrix){
  const cos=[],output=new Map(),seen=new Set();
  for(const raw of rows){
    if(!String(raw.co_code||'').trim()&&!String(raw.description||'').trim())continue;
    const {__mappingKey,...co}=raw,code=normalOutcomeCode(co.co_code);
    if(!code||!String(co.description||'').trim())throw new Error('Every CO needs a code and description.');
    if(seen.has(code))throw new Error('CO codes must be unique.');
    seen.add(code);cos.push({...co,co_code:code,description:co.description.trim()});
    output.set(code,{...(matrix[__mappingKey||code]||{})});
  }
  if(!cos.length)throw new Error('Add at least one complete CO.');
  return {coList:cos,matrix:Object.fromEntries(output)};
}
