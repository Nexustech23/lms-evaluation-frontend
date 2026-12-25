import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import vm from 'node:vm';
const require=createRequire(import.meta.url),React=require('react'),{renderToStaticMarkup}=require('react-dom/server'),{transformSync}=require('next/dist/compiled/babel/core');
const labels=JSON.parse(readFileSync(new URL('../src/messages/en.json',import.meta.url),'utf8')).reports.consolidatedCo;
const compile=file=>transformSync(readFileSync(new URL(`../src/app/admin/reports/consolidated-co/${file}`,import.meta.url),'utf8'),{filename:file,babelrc:false,configFile:false,presets:[['next/babel',{'preset-env':{modules:'commonjs'},'preset-react':{runtime:'automatic'}}]]}).code;
const modules={};
function load(file){
 const module={exports:{}};modules[file]=module;
 vm.runInNewContext(compile(file),{module,exports:module.exports,URLSearchParams,require:name=>{
 if(name.endsWith('.css'))return {__esModule:true,default:new Proxy({},{get:(_,k)=>String(k)})};
 if(name==='./studentUi')return (modules['studentUi.js']||load('studentUi.js')).exports;
 if(name==='../scope')return {useDownload:()=>({busy:'',failed:false,run:()=>{}})};
 if(name==='next/link')return {__esModule:true,default:({children,...props})=>React.createElement('a',props,children)};
 if(name==='next-intl')return {useTranslations:()=> (key,args={})=>{assert.equal(typeof labels[key],'string',key);return labels[key].replace(/\{(\w+)\}/g,(_,k)=>{assert.ok(k in args,key);return args[k];});}};
 return require(name);
 }});return module;
}
const module=load('coUi.js');
const {OverviewCharts,CoComparison,StudentHeatmap,CourseDetail,CourseExplorer}=module.exports;
const render=(C,props)=>renderToStaticMarkup(React.createElement(C,props));
const co=(score)=>({code:'CO1',description:'Apply physics',score,target:2,attained:score===null?null:score>=2,components:{internal:{level:3,contribution:1.2},external:{level:1,contribution:.6}}});
const course={id:'a',name:'Physics <script>',programme:'B.Tech',department:'CSE',batch:'2026',semester:1,status:'ready',met:0,assessed:1,scale:3,cos:[co(1.8)],issues:[],exams:[],bands:[]};
test('page compiles; overview graphs display within-course counts without averaging CO codes',()=>{
 assert.ok(compile('page.js'));
 const markup=render(OverviewCharts,{data:{chart:[{...course,met:0,assessed:1}],summary:{courses:2,usable:1,attention:1}},onCourse:()=>{},onAttention:()=>{}});
 assert.match(markup,/0 of 1 targets met/);assert.match(markup,/1 usable courses; 1 need attention/);assert.doesNotMatch(markup,/NaN|Infinity|<script>/);
});

test('student distribution graph shows range counts and keeps missing scores distinct',()=>{
 const {StudentDistributionChart,StudentScoreTable}=load('studentUi.js').exports;
 const bands=[{id:'under40',label:'0–<40%'},{id:'40to60',label:'40–<60%'},{id:'60to70',label:'60–<70%'},{id:'70plus',label:'70–100%'},{id:'not_assessed',label:'Not assessed'}];
 const data={bands,total:4,rows:[{code:'CO1',total:4,assessed:3,counts:{under40:1,'40to60':1,'60to70':0,'70plus':1,not_assessed:1}}]};
 const markup=render(StudentDistributionChart,{data,onSelect:()=>{},selectedCo:'CO1',selectedBand:'under40'});
 assert.match(markup,/CO1, 0–&lt;40%: 1 students/);assert.match(markup,/CO1, Not assessed: 1 students/);assert.match(markup,/width:25%/);assert.match(markup,/not programme cohort/);assert.doesNotMatch(markup,/NaN|Infinity/);
 const table=render(StudentScoreTable,{students:[{key:'1',name:'Student <b>',roll_no:'R01',enrollment_no:'E01',matched:false,distribution_values:{CO1:{percent:0,band:'under40'},CO2:{percent:null,band:'not_assessed'}}}],codes:['CO1','CO2'],onSelect:()=>{}});
 assert.match(table,/Student &lt;b&gt;/);assert.match(table,/R01/);assert.match(table,/E01/);assert.match(table,/0%/);assert.match(table,/Not assessed/);assert.match(table,/Roster unmatched/);
 const empty=render(StudentDistributionChart,{data:{...data,total:0,rows:[]},onSelect:()=>{}});assert.match(empty,/No eligible student evidence/);assert.doesNotMatch(empty,/NaN|Infinity/);
});
test('empty report has explicit empty graph state without fabricated bars',()=>{
 const markup=render(OverviewCharts,{data:{chart:[],summary:{courses:0,usable:0,attention:0}},onCourse:()=>{},onAttention:()=>{}});
 assert.match(markup,/No consolidated levels/);assert.doesNotMatch(markup,/NaN|Infinity/);
});
test('comparison separates levels, target markers, below target and missing assessments',()=>{
 let markup=render(CoComparison,{course});assert.match(markup,/Below target/);assert.match(markup,/configured scale, up to 3/);assert.match(markup,/1\.8/);assert.match(markup,/left:66\.66/);
 markup=render(CoComparison,{course:{...course,cos:[{...co(null),components:{internal:{level:null},external:{level:null}}}]}});assert.match(markup,/Not assessed/);assert.match(markup,/—/);assert.doesNotMatch(markup,/>0</);
});
test('student heatmap includes name, roll, enrollment and distinguishes zero from missing',()=>{
 const markup=render(StudentHeatmap,{students:[{key:'s',name:'Student <b>',roll_no:'R17',enrollment_no:'E17',matched:true,cos:{CO1:{percent:0},CO2:{percent:null}}}],codes:['CO1','CO2'],onSelect:()=>{}});
 assert.match(markup,/Student &lt;b&gt;/);assert.match(markup,/R17/);assert.match(markup,/E17/);assert.match(markup,/0%/);assert.match(markup,/Not assessed/);
});
test('course detail retains evidence and existing register/mapping links without showing student names initially',()=>{
 const markup=render(CourseDetail,{course,params:{programme:'p',batch:'b',semester:1},reportId:'snapshot'});
 assert.match(markup,/course-outcome-register\?programme=p/);assert.match(markup,/subject_id=a/);assert.match(markup,/course-po-matrix/);assert.match(markup,/Assessments, weights/);assert.doesNotMatch(markup,/Student 1/);
});
test('explorer is compact, paginated and preserves batch context',()=>{
 const markup=render(CourseExplorer,{data:{courses:{items:[course],total:20,page:1,pages:3}},params:{},reportId:'s',onCourse:()=>{}});
 assert.match(markup,/20 matching course offerings/);assert.match(markup,/Page 1 of 3/);assert.match(markup,/aria-haspopup="dialog"/);assert.match(markup,/2026/);assert.doesNotMatch(markup,/<table/);
});
test('scoped locale labels and interpolation keys remain in parity',()=>{
 for(const lang of ['hi','bn']){
  const other=JSON.parse(readFileSync(new URL(`../src/messages/${lang}.json`,import.meta.url),'utf8')).reports.consolidatedCo;
  assert.deepEqual(Object.keys(other).sort(),Object.keys(labels).sort());
  for(const key of Object.keys(labels))assert.deepEqual((labels[key].match(/\{\w+\}/g)||[]).sort(),(other[key].match(/\{\w+\}/g)||[]).sort());
 }
});
