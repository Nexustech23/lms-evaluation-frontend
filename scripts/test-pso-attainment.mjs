import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createRequire} from 'node:module';import vm from 'node:vm';
const require=createRequire(import.meta.url),React=require('react'),{renderToStaticMarkup}=require('react-dom/server'),{transformSync}=require('next/dist/compiled/babel/core');
const reports=JSON.parse(readFileSync(new URL('../src/messages/en.json',import.meta.url),'utf8')).reports,labels=reports.psoAttainment;
const transform=(folder,name)=>transformSync(readFileSync(new URL(`../src/app/admin/reports/${folder}/${name}`,import.meta.url),'utf8'),{filename:name,babelrc:false,configFile:false,presets:[['next/babel',{'preset-env':{modules:'commonjs'},'preset-react':{runtime:'automatic'}}]]}).code;
function load(folder,name){const module={exports:{}};vm.runInNewContext(transform(folder,name),{module,exports:module.exports,URLSearchParams,require:dependency=>{
 if(dependency.endsWith('.css'))return {__esModule:true,default:new Proxy({},{get:(_,k)=>String(k)})};
 if(dependency==='next/link')return {__esModule:true,default:({children,...props})=>React.createElement('a',props,children)};
 if(dependency==='next-intl')return {useTranslations:ns=>(key,args={})=>{const value=ns.split('.').slice(1).reduce((obj,k)=>obj?.[k],reports)?.[key];assert.equal(typeof value,'string',ns+':'+key);return value.replace(/\{(\w+)\}/g,(_,k)=>{assert.ok(k in args,key);return args[k];});}};
 return require(dependency);
}});return module.exports;}
const {OutcomeReportContext,OverviewCharts,CourseHeatmap,CourseEvidence}=load('direct-po','directUi.js'),Target=load('pso-attainment','target.js').default;
const render=(C,props)=>renderToStaticMarkup(React.createElement(OutcomeReportContext.Provider,{value:{namespace:'reports.psoAttainment',api:'/api/reports/pso-attainment',family:'PSO'}},React.createElement(C,props)));
const cell=(code,percent,status='ready')=>({code,statement:code+' specialist outcome',percent,status,target:60,attained:percent===null||status==='partial'?null:percent>=60,attained_weight:3,total_weight:4,evidence:[]});
const group={id:'p',name:'B.Tech',columns:['PSO1','PSO2','PSO3'].map(code=>({code})),po:[cell('PSO1',75),cell('PSO2',0),cell('PSO3',null,'not_mapped')],
 heatmap:[{id:'course',name:'Specialist Physics <script>',code:'SP1',batch:'2026',semester:1,po:{PSO1:cell('PSO1',75),PSO2:cell('PSO2',0),PSO3:cell('PSO3',null,'not_mapped')}}],heatmap_total:12};
test('PSO page and target form compile while shared components use PSO labels',()=>{
 assert.ok(transform('pso-attainment','page.js'));assert.ok(transform('pso-attainment','target.js'));
 const html=render(OverviewCharts,{data:{groups:[group],target:60},onCourse:()=>{},onPo:()=>{},onAttention:()=>{}});
 assert.match(html,/programme-specific outcomes/);assert.match(html,/PSO1/);assert.match(html,/75%/);assert.match(html,/0%/);assert.match(html,/left:60%/);assert.doesNotMatch(html,/\bPO1\b|NaN|Infinity/);
});
test('missing PSO definitions are actionable and never rendered as a zero attainment',()=>{
 const html=render(OverviewCharts,{data:{groups:[{...group,columns:[],po:[]}],target:null}});assert.match(html,/No valid PSO definitions/);assert.match(html,/Target not set/);assert.doesNotMatch(html,/Target met/);
});
test('PSO partial results remain provisional even above the target',()=>{
 const html=render(OverviewCharts,{data:{groups:[{...group,po:[cell('PSO1',90,'partial')]}],target:60}});assert.match(html,/Provisional/);assert.doesNotMatch(html,/Target met/);
});
test('PSO heatmap retains offering context and safely escapes source labels',()=>{
 const html=render(CourseHeatmap,{group,onCourse:()=>{}});assert.match(html,/Showing 1 of 12/);assert.match(html,/Specialist Physics &lt;script&gt;/);assert.match(html,/2026/);assert.match(html,/0%/);assert.doesNotMatch(html,/<script>/);
});
test('PSO evidence links to the PSO register rather than the PO-only matrix',()=>{
 const course={...group.heatmap[0],programme:'B.Tech',programme_id:'p',department:'CSE',issues:[],po:{PSO1:{...cell('PSO1',75),evidence:[{code:'CO1',statement:'Specialise',score:3,target:2,weight:3,counted_weight:3,reason:'CO target met'}]}}};
 const html=render(CourseEvidence,{course,params:{programme:'p'},dependency:{report_id:'a'.repeat(32),calculated_at:'2026-12-04T00:00:00Z'}});
 assert.match(html,/Direct PSO attainment/);assert.match(html,/programme-outcome-register\?programme=p&amp;kind=PSO/);assert.match(html,/PSO definitions register/);assert.doesNotMatch(html,/course-po-matrix/);assert.match(html,/consolidated-co/);assert.match(html,/mobileCoCard/);
});
test('separate PSO target form starts blank and does not claim saved success',()=>{
 const html=render(Target,{onSaved:()=>{}});assert.match(html,/PSO percentage target/);assert.match(html,/Save PSO target/);assert.match(html,/value=""/);assert.doesNotMatch(html,/value="60"|PSO target saved\./);
});
test('all three PSO language namespaces have matching keys and interpolation',()=>{
 for(const lang of ['hi','bn']){const other=JSON.parse(readFileSync(new URL(`../src/messages/${lang}.json`,import.meta.url),'utf8')).reports.psoAttainment;
  assert.deepEqual(Object.keys(other).sort(),Object.keys(labels).sort());for(const key in labels)assert.deepEqual((other[key].match(/\{\w+\}/g)||[]).sort(),(labels[key].match(/\{\w+\}/g)||[]).sort());}
});
