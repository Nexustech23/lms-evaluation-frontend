import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import vm from 'node:vm';
const require=createRequire(import.meta.url),{transformSync}=require('next/dist/compiled/babel/core');
const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const compile=file=>transformSync(read(file),{filename:file,babelrc:false,configFile:false,presets:[['next/babel',{'preset-env':{modules:'commonjs'},'preset-react':{runtime:'automatic'}}]]}).code;
const module={exports:{}};vm.runInNewContext(compile('src/app/admin/reports/outcome-performance-trend/trendUi.js'),{module,exports:module.exports,require});
const {shown,change,chartRows,canConnect,liveRows,liveLabel,latestLive,semesterLive,changeHint,changeLines}=module.exports;
const row=(year,value,delta=null)=>({academic_year:year,batch_label:'DS',cells:{PO1:{percent:value,target:70,status:'ready',delta}}});
test('chart preserves real zero, inserts missing year gaps and never supplies invented target values',()=>{
 const d={mode:'years',selected_code:'PO1',rows:[row('2023-2024',0),row('2025-2026',85)]};
 const chart=chartRows(d);assert.equal(chart.length,3);assert.equal(chart[0].actual,0);assert.equal(chart[1].actual,null);assert.equal(chart[1].target,null);assert.equal(chart[2].actual,85);assert.equal(shown(0),'0%');assert.equal(shown(null),'-');
});
test('incompatible comparisons cannot draw a continuous attainment line; cohorts retain their own labels',()=>{
 const d={mode:'years',selected_code:'PO1',rows:[row('2024-2025',70),row('2025-2026',85,15)]};
 assert.equal(canConnect(d),true);d.rows[1].cells.PO1.delta=null;assert.equal(canConnect(d),false);
 d.mode='batches';assert.equal(chartRows(d)[0].label,'DS');
});
test('page compiles and catalogue translations include the report',()=>{
 assert.ok(compile('src/app/admin/reports/outcome-performance-trend/page.js'));
 for(const lang of ['en','hi','bn']){const cat=JSON.parse(read(`src/messages/${lang}.json`)).reports.catalogue;assert.ok(cat.outcomeTrendsName&&cat.outcomeTrendsQuestion);}
});

const liveRow=(batch,semester,year,cell,state='ready')=>({batch,batch_label:batch,semester,academic_year:year,state,courses:6,synthetic:false,generated_at:'2026-12-07T18:36:00',cells:cell?{PO1:cell}:{}});
test('current results keep missing values empty and explain why',()=>{
 const live={focus_batch:'DS',batches:[liveRow('DS 2021',6,'2023-2024',null,'no_courses'),liveRow('DS 2023',6,'2025-2026',{percent:97.2,target:70,status:'ready',included_courses:6,blocked_courses:0})],
  journey:[liveRow('DS',1,'2023-2024',{percent:0,target:70,status:'ready',included_courses:6,blocked_courses:0}),liveRow('DS',2,'2023-2024',{percent:null,target:70,status:'suppressed'}),liveRow('DS',3,'2024-2025',{percent:80,target:null,status:'partial',included_courses:4,blocked_courses:2})]};
 const compare=liveRows(live,'PO1','batches');
 assert.equal(compare[0].actual,null);assert.equal(compare[0].note,'No courses in this semester');assert.equal(compare[1].note,'Above target');assert.equal(compare[1].sub,'2025-26');
 const journey=liveRows(live,'PO1','journey');
 assert.equal(journey[0].actual,0);assert.equal(journey[0].note,'Below target');assert.equal(journey[0].label,'S1');
 assert.equal(journey[1].actual,null);assert.match(journey[1].note,/fewer than 10 students/);
 assert.equal(journey[2].note,'Target not set · 4 of 6 courses');
 assert.equal(latestLive(live,'PO1').label,'S3');assert.equal(latestLive({journey:[]},'PO1'),null);
 assert.equal(liveLabel(undefined,'ready'),'Not defined');
});
test('changes show a sign and unknown change is a dash, never zero',()=>{
 assert.equal(change(2.5),'+2.5 points');assert.equal(change(-1),'-1 points');assert.equal(change(0),'0 points');assert.equal(change(null),'-');
});
test('the semester tile shows the chosen semester, not the batch latest one',()=>{
 const live={journey:[{batch:'B',semester:6,academic_year:'2025-2026',state:'ready',cells:{PO2:{percent:74.6,target:70,status:'ready'}}},
   {batch:'B',semester:8,academic_year:'2026-2027',state:'ready',cells:{PO2:{percent:100,target:70,status:'ready'}}}]};
 assert.equal(semesterLive(live,'PO2',6).actual,74.6);assert.equal(semesterLive(live,'PO2','6').sub,'2025-26');
 assert.equal(semesterLive(live,'PO2',3),null);assert.equal(semesterLive({journey:[]},'PO2',6),null);
});
test('the change tile names its two years and says when the batches differ',()=>{
 const from={academic_year:'2023-2024',batch_label:'DS 2021-2025'},to={academic_year:'2024-2025',batch_label:'DS 2022-2026'};
 assert.equal(changeHint({last_change:-12,change_from:from,change_to:to,change_same_batch:false}),'2023-24 → 2024-25 · DS 2021-2025 vs DS 2022-2026 (different batches)');
 assert.equal(changeHint({last_change:3,change_from:from,change_to:{...to,batch_label:'DS 2021-2025'},change_same_batch:true}),'2023-24 → 2024-25 · DS 2021-2025 only');
 assert.match(changeHint({last_change:-12,change_from:from,change_to:to,change_same_batch:false,newest_not_compared:{academic_year:'2025-2026'}}),/2025-26 calculated differently, not compared$/);
 assert.equal(changeHint({last_change:null}),'Needs two comparable saved years');assert.equal(changeHint(undefined),'Needs two comparable saved years');
});
test('the change tile stays short: two brief lines at most',()=>{
 const from={academic_year:'2023-2024',batch_label:'DS 2021-2025'},to={academic_year:'2024-2025',batch_label:'DS 2022-2026'};
 assert.equal(JSON.stringify(changeLines({last_change:-12.7,change_from:from,change_to:to,change_same_batch:false,newest_not_compared:{academic_year:'2025-2026'}})),JSON.stringify(['2023-24 → 2024-25 · different batches','2025-26 not compared']));
 assert.equal(JSON.stringify(changeLines({last_change:3,change_from:from,change_to:to,change_same_batch:true})),JSON.stringify(['2023-24 → 2024-25 · same batch',null]));
 assert.equal(JSON.stringify(changeLines({last_change:null})),JSON.stringify(['Needs two comparable saved years',null]));
 for(const line of changeLines({last_change:-1,change_from:from,change_to:to,change_same_batch:false,newest_not_compared:{academic_year:'2025-2026'}}))assert.ok(line.length<=40);
});
