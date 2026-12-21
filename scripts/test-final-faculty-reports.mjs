import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createRequire} from 'node:module';import vm from 'node:vm';
const require=createRequire(import.meta.url),React=require('react'),{renderToStaticMarkup}=require('react-dom/server'),{transformSync}=require('next/dist/compiled/babel/core');
const labels=JSON.parse(readFileSync(new URL('../src/messages/en.json',import.meta.url),'utf8')).reports;
const compile=path=>transformSync(readFileSync(new URL('../src/app/admin/reports/'+path,import.meta.url),'utf8'),{filename:path,babelrc:false,configFile:false,presets:[['next/babel',{'preset-env':{modules:'commonjs'},'preset-react':{runtime:'automatic'}}]]}).code;
function load(path){const module={exports:{}};vm.runInNewContext(compile(path),{module,exports:module.exports,URLSearchParams,require:name=>{
 if(name.endsWith('.css'))return {__esModule:true,default:new Proxy({},{get:(_,k)=>String(k)})};
 if(name==='next/link')return {__esModule:true,default:({children,...p})=>React.createElement('a',p,children)};
 if(name==='next-intl')return {useTranslations:ns=>(key,args={})=>{const value=labels[ns.split('.').at(-1)]?.[key];assert.equal(typeof value,'string',`${ns}.${key}`);return value.replace(/\{(\w+)\}/g,(_,k)=>args[k]);}};
 if(name==='../savedEvidencePage'||name==='./policy'||name==='../reportsFrame')return {__esModule:true,default:()=>null};
 if(name==='@/app/AuthContext')return {AuthContext:React.createContext({})};
 if(name==='@/institute/instituteKind')return {COLLEGE:'college',instituteTypeOf:()=>'college'};
 if(name==='../scope')return {useScope:()=>({}),useDownload:()=>({})};
 if(name==='next/navigation')return {useSearchParams:()=>new URLSearchParams()};
 if(name==='axios')return {__esModule:true,default:{get:async()=>({data:{}})}};
 if(name==='../indirect-po/surveyUi')return {percent:v=>typeof v==='number'?v+'%':'—',present:v=>typeof v==='number'&&Number.isFinite(v)};
 return require(name);
}});return module.exports;}
const {FinalCharts}=load('final-po/page.js'),{FacultyCharts}=load('faculty-performance/dashboard.js'),render=(C,p)=>renderToStaticMarkup(React.createElement(C,p));
const policy={id:'p',title:'B.Tech · 2026 · 2026-27',programme_id:'programme',batch_id:'batch',semester:1,period:'2026-27',direct_weight:80,indirect_weight:20,issues:[],po:[{code:'PO1',statement:'Solve problems',direct:80,indirect:60,percent:76,state:'ready',met:true,direct_courses:3,direct_state:'ready',surveys:[{survey_id:'s',survey:'Graduate survey',category:'graduate',weight:100,percent:60,state:'ready'}]}]};
test('final and faculty pages, policy editor and shared saved reader compile',()=>{for(const path of ['final-po/page.js','final-po/policy.js','faculty-performance/page.js','savedEvidencePage.js'])assert.ok(compile(path));});
test('final comparison exposes direct indirect final weights and source evidence',()=>{
 const html=render(FinalCharts,{data:{policies:{items:[policy]},target:70,dependencies:{direct:{report_id:'direct123'},indirect:{report_id:'indirect456'}}}});
 assert.match(html,/76%/);assert.match(html,/left:70%/);assert.match(html,/80%/);assert.match(html,/Graduate survey/);assert.match(html,/direct123/);assert.match(html,/semester=1/);assert.match(html,/Targets met/);
});
test('missing required component never masquerades as zero or final pass',()=>{
 const p={...policy,po:[{...policy.po[0],indirect:null,percent:null,state:'incomplete',met:null}]};const html=render(FinalCharts,{data:{policies:{items:[p]},target:null,dependencies:{}}});assert.match(html,/Required evidence unavailable/);assert.match(html,/Final PO target not set/);assert.doesNotMatch(html,/Targets met|left:0%/);
});
test('empty final cohort shows configuration steps without invented graph',()=>{const html=render(FinalCharts,{data:{policies:{items:[]}}});assert.match(html,/Set up a cohort blend/);assert.match(html,/default blend is not assumed/);});
const teacher={id:'f',name:'Dr. Anita <script>',employee_code:'EMP1',designation:'Professor',inactive:false,available:1,allocated:2,pass_pct:70,passed_results:14,classified_results:20,partial:true,courses:[{id:'c',name:'Physics',code:'PHY',programme:'B.Tech',department:'Physics',batch:'2026',semester:1,pass_pct:70,status:'available',appeared:20,passed:14,needs_review:false},{id:'d',name:'Maths',programme:'B.Tech',semester:1,pass_pct:null,status:'suppressed',appeared:null,passed:null}]};
test('faculty review shows partial coverage, course evidence and missing feedback honestly',()=>{
 const html=render(FacultyCharts,{data:{faculty:{items:[teacher]},allocation_gaps:{unassigned:1,unresolved:2},unresolved_transcript_entries:3}});assert.match(html,/70\.0%/);assert.match(html,/1 \/ 2<\/strong><span>offerings with results/);assert.match(html,/not a teaching-quality ranking/);assert.match(html,/Not collected/);assert.match(html,/Small group — hidden/);assert.match(html,/Dr. Anita &lt;script&gt;/);assert.doesNotMatch(html,/<script>|NaN|Infinity/);
});
test('all three language files contain matching final/faculty/saved-reader keys',()=>{for(const lang of ['hi','bn']){const other=JSON.parse(readFileSync(new URL(`../src/messages/${lang}.json`,import.meta.url),'utf8')).reports;for(const ns of ['finalPo','facultyPerformance','evidencePage']){assert.deepEqual(Object.keys(other[ns]).sort(),Object.keys(labels[ns]).sort());for(const key in labels[ns])assert.deepEqual((other[ns][key].match(/\{\w+\}/g)||[]).sort(),(labels[ns][key].match(/\{\w+\}/g)||[]).sort());}}});
test('recorded teaching feedback is shown as recorded, not as missing',()=>{
 const populated={...teacher,feedback_score:68.75,feedback_responses:80,feedback_courses:2,courses:teacher.courses.map(c=>({...c,feedback:{score:68.75,responses:40,period:'2026-27 (DEMO)',synthetic:true}}))};
 const html=render(FacultyCharts,{data:{faculty:{items:[populated]},allocation_gaps:{unassigned:0,unresolved:0},unresolved_transcript_entries:0}});
 assert.match(html,/68\.8%/);assert.match(html,/80 feedback responses across courses/);assert.match(html,/2 \/ 2 offerings covered/);assert.doesNotMatch(html,/Not collected/);assert.doesNotMatch(html,/Student teaching feedback and an overall teaching-quality score are not collected here/);
});
