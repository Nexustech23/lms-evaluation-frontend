import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import vm from 'node:vm';
const require=createRequire(import.meta.url),React=require('react'),{renderToStaticMarkup}=require('react-dom/server'),{transformSync}=require('next/dist/compiled/babel/core');
const read=file=>readFileSync(new URL(`../${file}`,import.meta.url),'utf8');
const compile=file=>transformSync(read(file),{filename:file,babelrc:false,configFile:false,presets:[['next/babel',{'preset-env':{modules:'commonjs'},'preset-react':{runtime:'automatic'}}]]}).code;
const module={exports:{}};
vm.runInNewContext(compile('src/app/admin/reports/graduation-success/graduationUi.js'),{module,exports:module.exports,require:name=>name.endsWith('.css')?{__esModule:true,default:new Proxy({},{get:(_,k)=>String(k)})}:require(name)});
const {GraduationCharts,OutcomeBreakdown,CohortEditor}=module.exports,render=(C,props)=>renderToStaticMarkup(React.createElement(C,props));
const row={id:'batch',name:'Cohort <b>',programme:'B.Tech',department:'CSE',status:'ready',rate:0,deadline:'2026-06-30',admissions:2,expected_admissions:2,denominator:2,counts:{on_time:0,late:1,not_graduated:1,unknown:0,excluded:0},issues:[]};
test('cohort charts distinguish a real 0% from ongoing and missing rates',()=>{
 const markup=render(GraduationCharts,{rows:[row,{...row,id:'ongoing',status:'ongoing',rate:null}],selected:'batch',onSelect:()=>{}});
 assert.match(markup,/0%/);assert.match(markup,/Still studying/);assert.match(markup,/—/);assert.match(markup,/Cohort &lt;b&gt;/);assert.doesNotMatch(markup,/Cohort <b>|NaN|Infinity/);
});
test('outcome breakdown separates exclusions, missing evidence and denominator rules',()=>{
 const markup=render(OutcomeBreakdown,{row:{...row,status:'ongoing',rate:null,issues:['Evidence is incomplete']},onEdit:()=>{},onStudents:()=>{}});
 assert.match(markup,/not reached its completion deadline/);assert.match(markup,/dropped out still count/);assert.match(markup,/missing record is never counted as a failure/);assert.match(markup,/View students/);assert.match(markup,/Left with an exit certificate/);
});
test('editor does not infer an original admission count or outcomes from the current roster',()=>{
 const markup=render(CohortEditor,{context:{cohort:null,candidates:[],as_of:'2026-12-11'},onSave:()=>{},saving:false,error:''});
 assert.match(markup,/Students admitted \(from the admission register\)/);assert.match(markup,/Course completion deadline/);assert.match(markup,/change only the exceptions/);assert.match(markup,/Add a student/);
});
test('report compiles, aborts stale requests and pins named views and exports to a saved snapshot',()=>{
 assert.ok(compile('src/app/admin/reports/graduation-success/page.js'));
 const page=read('src/app/admin/reports/graduation-success/page.js');assert.match(page,/report_id:data.report_id/);assert.match(page,/modalRequest.current\?\.abort/);assert.match(page,/user\?\.role===2/);assert.match(page,/Larger batches count more/);
 for(const lang of ['en','hi','bn']){const x=JSON.parse(read(`src/messages/${lang}.json`)).reports.catalogue;assert.ok(x.graduationSuccessName&&x.graduationSuccessQuestion);}
});


test('bulk buttons only mark students whose every semester passed',()=>{
 const ui=read('src/app/admin/reports/graduation-success/graduationUi.js');
 assert.match(ui,/hints\[m\.student_id\]==='all_passed'\?\{\.\.\.m,outcome:'graduated',completed_on:f\.deadline/);
 assert.match(ui,/m\.outcome==='unknown'&&/);assert.match(ui,/form\.deadline>context\.as_of/);
});
