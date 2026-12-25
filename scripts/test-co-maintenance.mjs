import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
const require=createRequire(import.meta.url),React=require("react"),{renderToStaticMarkup}=require("react-dom/server");
const {transformSync}=require("next/dist/compiled/babel/core");
const labels=JSON.parse(readFileSync(new URL('../src/messages/en.json',import.meta.url),'utf8')).reports.coRegister;
const cache={};
function load(name){
 if(cache[name])return cache[name];const module={exports:{}};
 const code=transformSync(readFileSync(new URL(`../src/app/admin/reports/course-outcome-register/${name}.js`,import.meta.url),'utf8'),{filename:name+'.js',babelrc:false,configFile:false,presets:[['next/babel',{'preset-env':{modules:'commonjs'},'preset-react':{runtime:'automatic'}}]]}).code;
 vm.runInNewContext(code,{module,exports:module.exports,URLSearchParams,require:n=>{
  if(n.endsWith('.css'))return {__esModule:true,default:new Proxy({},{get:(_,key)=>String(key)})};
  if(n==='./registerUi')return load('registerUi');
  if(n==='next-intl')return {useLocale:()=> 'en',useTranslations:()=> (key,args={})=>{const text=key.split('.').reduce((o,k)=>o?.[k],labels);assert.equal(typeof text,'string',key);return text.replace(/\{(\w+)\}/g,(_,k)=>String(args[k]));}};
  return require(n);
 }});return cache[name]=module.exports;
}
const {compareOutcomes,Comparison,RelatedLinks,MaintenanceForm,History,CourseWorkspace}=load('maintenanceUi');
const render=(C,props)=>renderToStaticMarkup(React.createElement(C,props));
const course={id:'a'.repeat(24),programme_id:'b'.repeat(24),department_id:'c'.repeat(24),batch_id:'d'.repeat(24),semester:1,name:'Physics',status:'documented',outcomes:[{code:'CO1',statement:'Explain forces',issues:[]}]};
const data={course,token:'a'.repeat(64),settings:{metadata:[]},faculty:[],history:[],history_limit:20};
test('comparison preserves additions, removals, changes and duplicate-code entries',()=>{
 const rows=compareOutcomes([{code:'CO1',statement:'A'},{code:'CO1',statement:'B'},{code:'CO2',statement:'C'}],[{code:'co1',statement:'Changed'},{code:'CO1',statement:'B'},{code:'CO3',statement:'D'}]);
 assert.equal(rows.length,4);assert.equal(rows[0].state,'changed');assert.equal(rows[1].state,'same');assert.equal(rows[2].state,'removed');assert.equal(rows[3].state,'added');
 const html=render(Comparison,{left:[{code:'CO1',statement:'<script>unsafe</script>'}],right:[],leftTitle:'Before',rightTitle:'After'});
 assert.match(html,/&lt;script&gt;/);assert.doesNotMatch(html,/<script>/);
});
test('related links retain exact offering and scope without a duplicate report',()=>{
 const html=render(RelatedLinks,{course});assert.match(html,/course-po-matrix/);assert.match(html,/attainment/);
 assert.match(html,new RegExp('course='+course.id));assert.match(html,new RegExp('batch='+course.batch_id));
});
test('manage form has optional review dates and metadata without approval controls',()=>{
 const html=render(MaintenanceForm,{data,onSaved:()=>{}});assert.match(html,/CO owner/);assert.match(html,/type="date"/);
 assert.match(html,/Bloom level/);assert.match(html,/Topic/);assert.match(html,/Unit/);assert.match(html,/No email or approval steps/);
 assert.doesNotMatch(html,/<option[^>]*>Approved|Pending approval|<button[^>]*>Approve/);
});
test('existing records show no invented history and snapshots retain readable changes',()=>{
 assert.match(render(History,{data}),/No changes recorded yet/);
 const entry={version:1,at:'2026-12-03T06:00:00Z',by:'Admin',note:'Changed wording',before:{co:[{co_code:'CO1',description:'Old'}],settings:{}},after:{co:[{co_code:'CO1',description:'New'}],settings:{review_due:'2027-01-01'}}};
 const html=render(History,{data:{...data,history:[entry]}});assert.match(html,/Old/);assert.match(html,/New/);assert.match(html,/2027-01-01/);assert.match(html,/latest 20 changes/);
 assert.match(render(CourseWorkspace,{course}),/Loading course details/);
});
