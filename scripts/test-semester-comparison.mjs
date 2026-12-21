import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import vm from 'node:vm';
const require=createRequire(import.meta.url),React=require('react'),{renderToStaticMarkup}=require('react-dom/server'),{transformSync}=require('next/dist/compiled/babel/core');
const read=file=>readFileSync(new URL(`../${file}`,import.meta.url),'utf8');
const compile=file=>transformSync(read(file),{filename:file,babelrc:false,configFile:false,presets:[['next/babel',{'preset-env':{modules:'commonjs'},'preset-react':{runtime:'automatic'}}]]}).code;
const module={exports:{}};
vm.runInNewContext(compile('src/app/admin/reports/result-analysis/semesterUi.js'),{module,exports:module.exports,require:name=>name.endsWith('.css')?{__esModule:true,default:new Proxy({},{get:(_,k)=>String(k)})}:require(name)});
const {chartSegments,TrendChart,GradeMix,CoverageTable,StudentHistory}=module.exports;
const render=(C,props)=>renderToStaticMarkup(React.createElement(C,props));
const row={semester:1,state:'ready',pass_pct:0,average_sgpa:0,students:12,sgpa_students:12,complete:12,records_available:12,roster:15,needs_review:1,grades:{F:24},grade_results:24};

test('line segments retain real zeros and split at unavailable semesters',()=>{
 const segments=chartSegments([row,{...row,semester:2,pass_pct:null},{...row,semester:3,pass_pct:90}],'pass_pct',100);
 assert.equal(segments.length,2);assert.equal(segments[0][0].value,0);assert.equal(segments[1][0].semester,3);
 const markup=render(TrendChart,{rows:[row],metric:'pass_pct',maximum:100,title:'Pass trend',description:'Complete records',selected:1,onSelect:()=>{}});
 assert.match(markup,/0%/);assert.match(markup,/n=12/);assert.doesNotMatch(markup,/NaN|Infinity/);
});

test('grade mix and coverage explain their denominators and suppressed gaps',()=>{
 const markup=render(GradeMix,{rows:[row,{...row,semester:2,grades:{},grade_results:null}],order:['A','F']});
 assert.match(markup,/course results/);assert.match(markup,/24 grades/);assert.match(markup,/Not available/);
 const table=render(CoverageTable,{rows:[row],selected:1,onSelect:()=>{}});
 assert.match(table,/12\/15/);assert.match(table,/0%/);assert.match(table,/valid SGPA records/);
});

test('student history escapes names and never calls historic failures outstanding backlogs',()=>{
 const markup=render(StudentHistory,{student:{name:'<img src=x>',roll:'R001',enrollment:'EN001',history:[{semester:1,sgpa:0,status:'failed',issues:[],subjects:[{id:'c',name:'Physics',code:'P1',credits:4,grade:'F',marks:0,required:true}]}]}});
 assert.match(markup,/&lt;img/);assert.doesNotMatch(markup,/<img/);assert.match(markup,/Roll R001/);assert.match(markup,/not verified outstanding backlogs/);assert.match(markup,/SGPA 0/);
});

test('entry and client compile, abort requests, preserve snapshot scope and open names only on demand',()=>{
 for(const f of ['page.js','semesterComparison.js'])assert.ok(compile(`src/app/admin/reports/result-analysis/${f}`));
 const code=read('src/app/admin/reports/result-analysis/semesterComparison.js');
 assert.match(code,/report_id:data.report_id/);assert.match(code,/if\(!showStudents/);assert.match(code,/controller.abort/);assert.match(code,/detailRequest.current\?\.abort/);assert.match(code,/user\?\.role===2/);
 assert.match(read('src/app/admin/reports/result-analysis/page.js'),/view=semesters/);
});
