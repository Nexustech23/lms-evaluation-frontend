import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),{transformSync}=require('next/dist/compiled/babel/core');
async function load(path){const text=readFileSync(new URL('../src/lib/'+path,import.meta.url),'utf8');return import(`data:text/javascript;base64,${Buffer.from(text).toString('base64')}`);}
const {editableCOs,normalizeMapping,mappingColumns,mappingDraft,changeMapping}=await load('coMappingEditor.js');
const {mergeCoImport}=await load('coImport.js');
const cos=[{co_code:'CO1',description:'Explain algorithms',threshold:60},{co_code:'CO2',description:'Apply tools'}];
const matrix={CO1:{PO1:3,PSO1:2},CO2:{PO1:0,PSO1:0}};
const po=[{po_code:'PO1',description:'General outcome'}],pso=[{pso_code:'PSO1',description:'Specialist outcome'},{pso_code:'PSO2',description:'Tools'}];

test('PO and PSO tabs use their own programme definitions and preserve unknown saved columns visibly',()=>{
 assert.deepEqual(mappingColumns(po,pso,matrix,'PO').map(c=>c.code),['PO1']);
 assert.deepEqual(mappingColumns(po,pso,matrix,'PSO').map(c=>c.code),['PSO1','PSO2']);
 assert.equal(mappingColumns(po,pso,{CO1:{PSO9:2}},'PSO').find(c=>c.code==='PSO9').declared,false);
 assert.deepEqual(mappingColumns(po,[],{CO1:{PO1:3}},'PSO'),[]);
});
test('PSO edits preserve PO values and distinguish zero from cleared blank',()=>{
 const changed=changeMapping(matrix,'CO1','PSO2','0');assert.equal(changed.CO1.PSO2,0);assert.equal(changed.CO1.PO1,3);
 const cleared=changeMapping(changed,'CO1','PSO2','');assert.ok(!('PSO2' in cleared.CO1));assert.deepEqual(matrix,{CO1:{PO1:3,PSO1:2},CO2:{PO1:0,PSO1:0}});
});
test('refreshing mapping rows never fills missing cells with zero or discards PSO values',()=>{
 const draft=mappingDraft(editableCOs(cos),matrix);assert.deepEqual(draft.matrix,matrix);
 assert.ok(!('PSO2' in draft.matrix.CO1));assert.ok(!('__mappingKey' in draft.coList[0]));
 assert.equal(draft.coList[0].threshold,60);
});
test('renaming a CO carries both mapping families and deleting a CO removes only that row',()=>{
 const rows=editableCOs(cos);rows[0].co_code='CO9';const renamed=mappingDraft(rows,matrix);
 assert.deepEqual(renamed.matrix.CO9,matrix.CO1);assert.ok(!('CO1' in renamed.matrix));
 assert.deepEqual(mappingDraft(rows.slice(1),matrix).matrix,{CO2:matrix.CO2});
 rows[0].co_code='co 2';assert.throws(()=>mappingDraft(rows,matrix),/unique/);
});
test('new CO rows start missing, retain existing mappings and require complete descriptions',()=>{
 const rows=[...editableCOs(cos),{co_code:'CO3',description:'New concept',__mappingKey:'new-draft'}];
 assert.deepEqual(mappingDraft(rows,matrix).matrix.CO3,{});
 rows[2].description='';assert.throws(()=>mappingDraft(rows,matrix),/description/);
});
test('PSO spreadsheet imports merge defined columns only and blanks preserve values',()=>{
 const rows=[['co_code','description','PSO1','PSO2'],['CO1','Updated','',0],['CO2','Apply tools',3,'']];
 const merged=mergeCoImport(rows,cos,matrix,po,pso);
 assert.deepEqual(merged.matrix,{CO1:{PO1:3,PSO1:2,PSO2:0},CO2:{PO1:0,PSO1:3}});
 assert.throws(()=>mergeCoImport([['code','description','PSO9'],['CO1','Updated',3]],cos,matrix,po,pso),/Unknown/);
 assert.throws(()=>mergeCoImport([['code','description','PSO1'],['CO1','Updated',3]],[],{},[],[]),/Unknown/);
});
test('saved aliases normalize without silently merging duplicates and page compiles',()=>{
 assert.deepEqual(normalizeMapping({'co 1':{'pso_1':0,PO1:3}}),{CO1:{PSO1:0,PO1:3}});
 assert.throws(()=>normalizeMapping({CO1:{PSO1:2,'pso 1':3}}),/duplicate/);
 const path='../src/app/faculty/subjects/co/page.js';assert.ok(transformSync(readFileSync(new URL(path,import.meta.url),'utf8'),{filename:'page.js',presets:['next/babel']}).code);
});
