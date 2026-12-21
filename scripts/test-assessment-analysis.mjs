import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import vm from 'node:vm';
const require=createRequire(import.meta.url),React=require('react'),{renderToStaticMarkup}=require('react-dom/server'),{transformSync}=require('next/dist/compiled/babel/core');
const source=file=>readFileSync(new URL(`../src/app/admin/reports/${file}`,import.meta.url),'utf8');
const compile=file=>transformSync(source(file),{filename:file,babelrc:false,configFile:false,presets:[['next/babel',{'preset-env':{modules:'commonjs'},'preset-react':{runtime:'automatic'}}]]}).code;
const module={exports:{}};
vm.runInNewContext(compile('assessmentAnalysisUi.js'),{module,exports:module.exports,require:name=>name.endsWith('.css')?{__esModule:true,default:new Proxy({},{get:(_,k)=>String(k)})}:require(name)});
const {InstrumentWeights,MethodologyPanel,ContinuousPanel,InstrumentDetails}=module.exports,render=(C,props)=>renderToStaticMarkup(React.createElement(C,props));
const instrument=(id,name,status='ready',average=55)=>({id,name,instrument:'Assignment',component:'internal',weight:20,date:'',category:'Assignment',performance:{status,students:10,average,issues:[],cos:[{code:'CO1',average,students:10,meeting_comparison:6}]}});
const course={id:'c',instruments:[instrument('a','Assignment <script>'),{...instrument('e','End semester'),component:'external',weight:80,performance:null}],direct_weight:100,weights:{internal:20,external:80,indirect:0,unknown:0},comparison_percent:50,target:2,bands:[{min_percentage:70,max_percentage:100,level:3}],excluded_instruments:1,unknown_instruments:0};

test('methodology shows full-basis weights and keeps student comparison separate from cohort target',()=>{
 const markup=render(MethodologyPanel,{course});
 assert.match(markup,/Student comparison/);assert.match(markup,/CO target level/);assert.match(markup,/Category level × category weight/);assert.match(markup,/100%/);assert.match(markup,/Assignment &lt;script&gt;/);assert.doesNotMatch(markup,/<script>|NaN|Infinity/);
});
test('continuous chart uses separate instruments and selects CO evidence without implying a trend',()=>{
 const markup=render(ContinuousPanel,{course:{...course,instruments:course.instruments.slice(0,1)}});
 assert.match(markup,/55%/);assert.match(markup,/CO1/);assert.match(markup,/not a time trend/);assert.match(markup,/not final exam grades/);assert.match(markup,/aria-label="Instrument type"/);
});
test('missing, small-group and true-zero percentages remain distinguishable',()=>{
 const small=render(ContinuousPanel,{course:{...course,instruments:[instrument('a','Quiz','small_group',null)]}});
 assert.match(small,/smaller than 10/);assert.doesNotMatch(small,/>0%/);
 const empty=render(ContinuousPanel,{course:{...course,instruments:[]}});assert.match(empty,/No internal instruments/);assert.doesNotMatch(empty,/NaN|Infinity/);
 const zero=render(ContinuousPanel,{course:{...course,instruments:[instrument('a','Quiz','ready',0)]}});assert.match(zero,/0%/);assert.match(zero,/Results available/);
});
test('long lists stay compact but retain all-data controls and dates are not invented',()=>{
 const many={...course,instruments:Array.from({length:12},(_,i)=>instrument(String(i),`Test ${i}`))};
 assert.match(render(InstrumentWeights,{course:many}),/Show all 12 instruments/);
 const markup=render(InstrumentDetails,{course:many,kind:'continuous'});assert.match(markup,/Page 1 of 2/);assert.match(markup,/Not recorded/);assert.doesNotMatch(markup,/Test 11/);
});
test('pages compile and requests abort on scope changes; exports pin displayed snapshot and course',()=>{
 for(const file of ['assessmentAnalysisPage.js','assessment-methodology/page.js','continuous-assessment/page.js'])assert.ok(compile(file));
 const page=source('assessmentAnalysisPage.js');assert.match(page,/controller\.abort\(\)/);assert.match(page,/course:selected\.id,report_id:envelope\.report_id/);assert.match(page,/consolidated-co\/rebuild/);assert.match(page,/account,kind,params,attempt/);
 const overview=source('reportLibraryModel.js');assert.match(overview,/assessmentMethodologyName/);assert.match(overview,/continuousAssessmentName/);
 for(const lang of ['en','hi','bn']){
  const text=JSON.parse(readFileSync(new URL(`../src/messages/${lang}.json`,import.meta.url),'utf8')).reports.catalogue;
  for(const key of ['assessmentMethodologyName','assessmentMethodologyQuestion','continuousAssessmentName','continuousAssessmentQuestion'])assert.equal(typeof text[key],'string',`${lang}:${key}`);
 }
});

