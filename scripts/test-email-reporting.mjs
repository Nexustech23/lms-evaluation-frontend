import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import vm from 'node:vm';
const require=createRequire(import.meta.url),React=require('react');
const {renderToStaticMarkup}=require('react-dom/server');
const {transformSync}=require('next/dist/compiled/babel/core');
const source=readFileSync(new URL('../src/app/admin/reports/automated-email-reporting/page.js',import.meta.url),'utf8');
const compiled=transformSync(source,{filename:'page.js',babelrc:false,configFile:false,presets:[['next/babel',{'preset-env':{modules:'commonjs'},'preset-react':{runtime:'automatic'}}]]}).code;
const options={recipient:'a***@demo.example.com',delivery:{ready:false,smtp_configured:false},programmes:[],batches:[],reports:[{id:'direct-po',name:'Direct PO Attainment'}]};
const form={name:'Weekly <script>',reports:['direct-po'],programme:null,batch:null,semester:null,weekday:0,time:'09:00',timezone:'Asia/Kolkata',enabled:false};
function render({loaded=true,editor=false,preview=null,history={items:[],total:0},school=false}={}){
 const values=[loaded?options:null,[],history,1,editor?form:null,null,preview,'',false];
 const hooks={...React,useContext:()=>({user:{id:'admin',institute_type:school?'school':'college'}}),useRef:()=>({current:0}),useEffect:()=>{},useState:()=>[values.shift(),()=>{}]};
 const module={exports:{}};
 vm.runInNewContext(compiled,{module,exports:module.exports,setTimeout,clearTimeout,require:name=>{
  if(name==='react')return hooks;
  if(name==='next/navigation')return {useSearchParams:()=>new URLSearchParams()};
  if(name==='@/app/AuthContext')return {AuthContext:{}};
  if(name==='@/institute/instituteKind')return {COLLEGE:'college',instituteTypeOf:u=>u.institute_type};
  if(name==='../reportsFrame')return {__esModule:true,default:({children})=>React.createElement('main',null,children)};
  if(name.endsWith('.css'))return {__esModule:true,default:new Proxy({},{get:(_,k)=>String(k)})};
  if(name==='axios')return {__esModule:true,default:{}};
  return require(name);
 }});
 return renderToStaticMarkup(React.createElement(module.exports.default));
}
test('empty state explains how to start and honestly reports delivery configuration',()=>{
 const html=render();assert.match(html,/Automated Email Reporting System/);assert.match(html,/Your first report, on autopilot/);assert.match(html,/SMTP setup needed/);assert.match(html,/No scheduled deliveries yet/);assert.doesNotMatch(html,/undefined|NaN/);
});
test('editor has academic scope and weekly timezone without arbitrary recipient or send-now',()=>{
 const html=render({editor:true});for(const text of ['Programme','Batch','Semester','Local time','Timezone','Prepare preview','no email sent','Enable this weekly schedule'])assert.ok(html.includes(text),text);
 assert.match(html,/Weekly &lt;script&gt;/);assert.doesNotMatch(html,/type="email"|Send now|<script>/);
});
test('frozen preview escapes content and never claims inbox delivery',()=>{
 const html=render({preview:{state:'preview_ready',preview:{subject:'Snapshot',text:'<script>unsafe</script>'}}});assert.match(html,/Preview ready/);assert.match(html,/&lt;script&gt;unsafe/);assert.doesNotMatch(html,/<script>/);
 const history=render({history:{total:1,items:[{id:'x',name:'Weekly',state:'accepted',delivery_attempts:1}]}});assert.match(history,/Accepted by mail server/);assert.match(history,/Inbox delivery is not tracked/);
});
test('legacy bookmark points at the same page and catalogue labels match locales',()=>{
 assert.match(readFileSync(new URL('../src/app/admin/reports/weekly-summary/page.js',import.meta.url),'utf8'),/automated-email-reporting/);
 for(const lang of ['en','hi','bn']){const d=JSON.parse(readFileSync(new URL(`../src/messages/${lang}.json`,import.meta.url),'utf8'));assert.ok(d.reports.catalogue.digestName);}
});
test('restricted accounts and loading do not render schedules or previews',()=>{
 assert.match(render({school:true}),/Institute administrator access is required/);
 assert.match(render({loaded:false}),/Loading email reporting/);
});
