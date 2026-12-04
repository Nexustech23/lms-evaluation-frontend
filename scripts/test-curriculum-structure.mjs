import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createRequire} from "node:module";
import vm from "node:vm";
const require=createRequire(import.meta.url),React=require('react'),{renderToStaticMarkup}=require('react-dom/server'),{transformSync}=require('next/dist/compiled/babel/core');
const labels=JSON.parse(readFileSync(new URL('../src/messages/en.json',import.meta.url),'utf8')).reports.curriculumStructure;
function compile(name){return transformSync(readFileSync(new URL(`../src/app/admin/reports/curriculum-structure/${name}`,import.meta.url),'utf8'),{filename:name,babelrc:false,configFile:false,presets:[['next/babel',{'preset-env':{modules:'commonjs'},'preset-react':{runtime:'automatic'}}]]}).code;}
const module={exports:{}};
vm.runInNewContext(compile('structureUi.js'),{module,exports:module.exports,URLSearchParams,require:name=>{
 if(name.endsWith('.css'))return {__esModule:true,default:new Proxy({},{get:(_,key)=>String(key)})};
 if(name==='next-intl')return {useLocale:()=> 'en',useTranslations:()=> (key,args={})=>{const value=key.split('.').reduce((o,k)=>o?.[k],labels);assert.equal(typeof value,'string',key);return value.replace(/\{(\w+)\}/g,(_,k)=>{assert.ok(k in args,key);return String(args[k]);});}};
 return require(name);
}});
const {Composition,CourseDetail,Explorer,categories}=module.exports;
const render=(C,props)=>renderToStaticMarkup(React.createElement(C,props));
const counts=Object.fromEntries(categories.map(k=>[k,k==='core'?2:k==='project'||k==='unclassified'?1:0]));
const fixture=()=>({categories:counts,semesters:[{semester:1,total:3,categories:{...counts,unclassified:0}},{semester:null,total:1,categories:Object.fromEntries(categories.map(k=>[k,k==='unclassified'?1:0]))}],summary:{courses:4,semesters:1,needs_classification:1,missing_semester:1},attention:{total:0,items:[]},courses:{total:4},curricula:{total:0,items:[],page:1,pages:1}});
test('curriculum page compiles and charts retain real counts and missing-semester state',()=>{
 assert.ok(compile('page.js'));
 const html=render(Composition,{data:fixture(),category:'all',onCategory:()=>{},onSemester:()=>{}});
 assert.match(html,/How are courses spread/);assert.match(html,/What makes up the curriculum/);assert.match(html,/Semester not recorded/);
 assert.match(html,/Semester 1, Programme core: 2 courses/);assert.doesNotMatch(html,/NaN|Infinity|Attainment/);
});
test('empty scope does not fabricate graphs or category values',()=>{
 const html=render(Composition,{data:{categories:Object.fromEntries(categories.map(k=>[k,0])),semesters:[]},category:'all',onCategory:()=>{},onSemester:()=>{}});
 assert.match(html,/No course offerings/);assert.doesNotMatch(html,/NaN|Infinity|width:100%/);
});
test('detail keeps delivery separate, preserves zero credits, escapes saved labels and reuses related reports',()=>{
 const course={id:'course',name:'Physics <script>',code:'P1',programme_id:'p',department_id:'d',batch_id:'b',programme:'B.Tech',department:'CSE',batch:'2025',semester:1,category:'core',category_source:'curriculum_category',saved_category:'<script>',delivery:'Lab',credits:0,needs_classification:false};
 const html=render(CourseDetail,{course});assert.match(html,/Programme core/);assert.match(html,/Lab/);assert.match(html,/<dd>0<\/dd>/);
 assert.match(html,/&lt;script&gt;/);assert.doesNotMatch(html,/<script>/);assert.match(html,/credit-distribution\?programme=p/);assert.match(html,/course-outcome-register/);assert.match(html,/batch=b/);
});
test('batch explorer preserves separate contexts and full course names without a long global table',()=>{
 const course={id:'x',name:'Shared Physics',code:'P',category:'unclassified',semester:1};
 const groups=[{id:'a',programme:'B.Tech',department:'CSE',batch:'2025-2029',total:1,semesters:[{semester:1,total:1,courses:[course]}]},{id:'b',programme:'B.Tech',department:'ECE',batch:'2026-2030',total:1,semesters:[{semester:1,total:1,courses:[{...course,id:'y'}]}]}];
 const html=render(Explorer,{data:{...fixture(),curricula:{items:groups}},pager:null});
 assert.match(html,/2025-2029/);assert.match(html,/2026-2030/);assert.match(html,/Shared Physics/);assert.match(html,/aria-haspopup="dialog"/);assert.doesNotMatch(html,/<table/);
 assert.match(render(Explorer,{data:fixture(),pager:null}),/No courses match/);
});
test('all three languages have identical keys and interpolation fields',()=>{
 const flatten=(o,p='')=>Object.entries(o).flatMap(([k,v])=>typeof v==='object'?flatten(v,p+k+'.'):[[p+k,v]]);
 const en=Object.fromEntries(flatten(labels));
 for(const loc of ['hi','bn']){
  const other=Object.fromEntries(flatten(JSON.parse(readFileSync(new URL(`../src/messages/${loc}.json`,import.meta.url),'utf8')).reports.curriculumStructure));
  assert.deepEqual(Object.keys(other).sort(),Object.keys(en).sort());
  for(const key of Object.keys(en))assert.deepEqual((other[key].match(/\{\w+\}/g)||[]).sort(),(en[key].match(/\{\w+\}/g)||[]).sort());
  assert.ok([...other.title].some(c=>c.codePointAt(0)>127));
 }
});
