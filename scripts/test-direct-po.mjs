import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createRequire} from 'node:module';import vm from 'node:vm';
const require=createRequire(import.meta.url),React=require('react'),{renderToStaticMarkup}=require('react-dom/server'),{transformSync}=require('next/dist/compiled/babel/core');
const labels=JSON.parse(readFileSync(new URL('../src/messages/en.json',import.meta.url),'utf8')).reports.directPo;
const compile=file=>transformSync(readFileSync(new URL(`../src/app/admin/reports/direct-po/${file}`,import.meta.url),'utf8'),{filename:file,babelrc:false,configFile:false,presets:[['next/babel',{'preset-env':{modules:'commonjs'},'preset-react':{runtime:'automatic'}}]]}).code;
const module={exports:{}};vm.runInNewContext(compile('directUi.js'),{module,exports:module.exports,URLSearchParams,require:name=>{
 if(name.endsWith('.css'))return {__esModule:true,default:new Proxy({},{get:(_,k)=>String(k)})};
 if(name==='next/link')return {__esModule:true,default:({children,...props})=>React.createElement('a',props,children)};
 if(name==='next-intl')return {useTranslations:()=> (key,args={})=>{assert.equal(typeof labels[key],'string',key);return labels[key].replace(/\{(\w+)\}/g,(_,k)=>{assert.ok(k in args,key);return args[k];});}};
 return require(name);
}});
const {OverviewCharts,CourseHeatmap,CourseExplorer,CourseEvidence}=module.exports;
const render=(C,props)=>renderToStaticMarkup(React.createElement(C,props));
const po=(code,percent,status='ready')=>({code,statement:code+' statement',percent,status,target:60,attained:status==='ready'&&percent!==null?percent>=60:null,attained_weight:3,total_weight:5,evidence:[]});
const group={id:'p',name:'B.Tech',columns:['PO1','PO2','PO3'].map(code=>({code})),po:[po('PO1',75),po('PO2',0),po('PO3',null,'not_mapped')],heatmap:[{id:'a',name:'Physics <script>',code:'P1',batch:'2026',semester:1,po:{PO1:po('PO1',75),PO2:po('PO2',0),PO3:po('PO3',null,'not_mapped')}}],heatmap_total:10};
test('page compiles and chart preserves real zero, target marker and programme context',()=>{
 assert.ok(compile('page.js'));const markup=render(OverviewCharts,{data:{groups:[group],target:60},onCourse:()=>{},onPo:()=>{},onAttention:()=>{}});
 assert.match(markup,/B.Tech/);assert.match(markup,/75%/);assert.match(markup,/0%/);assert.match(markup,/left:60%/);assert.match(markup,/No positive mapping weights/);assert.doesNotMatch(markup,/NaN|Infinity/);
});
test('provisional results never receive a target-met verdict; unknown target stays explicit',()=>{
 const markup=render(OverviewCharts,{data:{groups:[{...group,po:[po('PO1',90,'partial')]}],target:null},onCourse:()=>{},onPo:()=>{},onAttention:()=>{}});
 assert.match(markup,/Provisional/);assert.match(markup,/Target not set/);assert.doesNotMatch(markup,/Target met|left:0%/);
});
test('programme heatmap identifies offerings and distinguishes null from zero safely',()=>{
 const markup=render(CourseHeatmap,{group,onCourse:()=>{}});assert.match(markup,/Physics &lt;script&gt;/);assert.match(markup,/2026/);assert.match(markup,/0%/);assert.match(markup,/No positive mapping weights/);assert.match(markup,/Showing 1 of 10/);assert.doesNotMatch(markup,/<script>/);
});
test('empty scope has honest state',()=>{
 assert.match(render(OverviewCharts,{data:{groups:[]}}),/No consolidated levels|No direct PO/);
});
test('course evidence shows exact numerator denominator and reuses existing report links',()=>{
 const p={...po('PO1',75),evidence:[{code:'CO1',statement:'Apply physics',score:3,target:2,weight:3,counted_weight:3,reason:'CO target met'},{code:'CO2',score:1,target:2,weight:1,counted_weight:0,reason:'CO below target'}]};
 const course={...group.heatmap[0],programme:'B.Tech',department:'CSE',issues:[],po:{PO1:p}};
 const markup=render(CourseEvidence,{course,params:{programme:'p'},dependency:{report_id:'a'.repeat(32),calculated_at:'2026-12-04T00:00:00Z'}});
 assert.match(markup,/75%/);assert.match(markup,/3 \/ 5/);assert.match(markup,/CO below target/);assert.match(markup,/consolidated-co\?programme=p/);assert.match(markup,/course-po-matrix/);assert.match(markup,/subject_id=a/);
});
test('compact course list is paginated with clear status and full context',()=>{
 const markup=render(CourseExplorer,{data:{courses:{items:[{...group.heatmap[0],programme:'B.Tech',department:'CSE',status:'partial'}],total:20,page:1,pages:3}},params:{},onCourse:()=>{},onChange:()=>{}});
 assert.match(markup,/20 matching course offerings/);assert.match(markup,/Page 1 of 3/);assert.match(markup,/aria-haspopup="dialog"/);assert.match(markup,/Provisional \/ partial coverage/);assert.doesNotMatch(markup,/<table/);
});
test('English Hindi Bengali have matching scoped keys and interpolation',()=>{
 for(const lang of ['hi','bn']){const other=JSON.parse(readFileSync(new URL(`../src/messages/${lang}.json`,import.meta.url),'utf8')).reports.directPo;assert.deepEqual(Object.keys(other).sort(),Object.keys(labels).sort());
  for(const key in labels)assert.deepEqual((other[key].match(/\{\w+\}/g)||[]).sort(),(labels[key].match(/\{\w+\}/g)||[]).sort());}
});
