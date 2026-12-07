import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import vm from 'node:vm';
const require=createRequire(import.meta.url),React=require('react'),{renderToStaticMarkup}=require('react-dom/server'),{transformSync}=require('next/dist/compiled/babel/core');
const labels=JSON.parse(readFileSync(new URL('../src/messages/en.json',import.meta.url),'utf8')).reports.indirectPo;
function compile(name){return transformSync(readFileSync(new URL(`../src/app/admin/reports/indirect-po/${name}`,import.meta.url),'utf8'),{filename:name,babelrc:false,configFile:false,presets:[['next/babel',{'preset-env':{modules:'commonjs'},'preset-react':{runtime:'automatic'}}]]}).code;}
const module={exports:{}};
vm.runInNewContext(compile('surveyUi.js'),{module,exports:module.exports,require:name=>{
 if(name.endsWith('.css'))return {__esModule:true,default:new Proxy({},{get:(_,key)=>String(key)})};
 if(name==='next-intl')return {useTranslations:()=> (key,args={})=>{assert.equal(typeof labels[key],'string',key);return labels[key].replace(/\{(\w+)\}/g,(_,k)=>args[k]);}};
 return require(name);
}});
const {Heatmap,SurveyCharts,Evidence}=module.exports,render=(C,p)=>renderToStaticMarkup(React.createElement(C,p));
const survey={id:'s1',title:'Exit <script>',programme:'B.Tech',batch:'2026',period:'2026-27',category:'graduate',state:'ready',issues:[],valid_responses:40,submitted_responses:40,eligible_count:50,response_rate:80,exclusions:{missing_item:2},scoring:{minimum_responses:10,minimum_response_rate:50},po:[{code:'PO1',statement:'Apply knowledge',percent:0,state:'ready',met:false,responses:40},{code:'PO2',statement:'Solve problems',percent:92,state:'provisional',met:null,low_number:true}],questions:[{id:'Q1',text:'I can apply knowledge',minimum:1,maximum:5,step:1,reverse:false,po_weights:{PO1:3},responses:40,percent:0,distribution:[{rating:1,count:40},{rating:2,count:0}]}]};
test('report page and evidence compile',()=>{assert.ok(compile('page.js'));assert.ok(compile('surveyUi.js'));});
test('heatmap distinguishes genuine zero, provisional and absent data safely',()=>{
 const html=render(Heatmap,{surveys:[survey,{...survey,id:'s2',po:[{code:'PO1',percent:null,state:'suppressed'}]}],selected:'s1',onSelect:()=>{}});
 assert.match(html,/0%/);assert.match(html,/Provisional/);assert.match(html,/Unavailable/);assert.match(html,/Exit &lt;script&gt;/);assert.doesNotMatch(html,/<script>|NaN|Infinity/);
});
test('selected survey bars have target marker and no false provisional verdict',()=>{
 const html=render(SurveyCharts,{survey,target:60});assert.match(html,/left:60%/);assert.match(html,/Below target/);assert.match(html,/Provisional/);assert.match(html,/Low number/);assert.doesNotMatch(html,/Target met/);
});
test('missing target is not rendered at zero and missing scores do not become zero',()=>{
 const html=render(SurveyCharts,{survey:{...survey,po:[{code:'PO1',percent:null,state:'suppressed'}]},target:null});assert.match(html,/Target not set/);assert.match(html,/Hidden: small group/);assert.doesNotMatch(html,/left:0%/);
});
test('question evidence renders rating histogram and explicitly hidden distribution',()=>{
 const html=render(Evidence,{survey});assert.match(html,/Rating distribution/);assert.match(html,/Missing question answers/);assert.match(html,/40/);
 const hidden=render(Evidence,{survey:{...survey,questions:[{...survey.questions[0],responses:null,percent:null,distribution:null}]}});assert.match(hidden,/Distribution hidden/);assert.doesNotMatch(hidden,/class="histogram"/);
});
test('all locales have matching indirect report keys and interpolation',()=>{
 for(const lang of ['hi','bn']){const other=JSON.parse(readFileSync(new URL(`../src/messages/${lang}.json`,import.meta.url),'utf8')).reports.indirectPo;assert.deepEqual(Object.keys(other).sort(),Object.keys(labels).sort());for(const key in labels)assert.deepEqual((other[key].match(/\{\w+\}/g)||[]).sort(),(labels[key].match(/\{\w+\}/g)||[]).sort());}
});
