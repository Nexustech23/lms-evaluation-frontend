import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import vm from 'node:vm';
const require=createRequire(import.meta.url),React=require('react'),{renderToStaticMarkup}=require('react-dom/server'),{transformSync}=require('next/dist/compiled/babel/core');
const compile=file=>transformSync(readFileSync(new URL('../src/app/admin/reports/consolidated-co/'+file,import.meta.url),'utf8'),{filename:file,babelrc:false,configFile:false,presets:[['next/babel',{'preset-env':{modules:'commonjs'},'preset-react':{runtime:'automatic'}}]]}).code;
const module={exports:{}};
vm.runInNewContext(compile('coverageUi.js'),{module,exports:module.exports,URLSearchParams,setTimeout,clearTimeout,require:name=>{
 if(name.endsWith('.css'))return {__esModule:true,default:new Proxy({},{get:(_,key)=>String(key)})};
 if(name==='../scope')return {useDownload:()=>({})};
 return require(name);
}});
const {CoverageCharts}=module.exports;
const render=data=>renderToStaticMarkup(React.createElement(CoverageCharts,{data}));
const data={cos:[{code:'CO1',status:'covered',questions:3,marks:20},{code:'CO2',status:'not_found',questions:0,marks:0}],summary:{not_found:1,provisional:true,assessments:2,complete_assessments:1}};
test('coverage graph shows saved question counts and distinguishes provisional missing coverage',()=>{
 const markup=render(data);
 assert.match(markup,/CO1: 3 questions/);assert.match(markup,/CO2: 0 questions/);
 assert.match(markup,/Not found yet/);assert.match(markup,/not proof/);assert.match(markup,/not student scores/);
 assert.doesNotMatch(markup,/NaN|Infinity|attained/);
});
test('no assessments and no COs have honest empty states',()=>{
 const markup=render({cos:[],summary:{not_found:0,provisional:true,assessments:0,complete_assessments:0}});
 assert.match(markup,/No valid CO definitions/);assert.match(markup,/No saved assessments/);assert.doesNotMatch(markup,/100%/);
});
test('untrusted saved labels are escaped and long CO lists start compact',()=>{
 const cos=Array.from({length:20},(_,i)=>({code:`CO${i+1}<script>`,status:'covered',questions:i,marks:i}));
 const markup=render({...data,cos});assert.match(markup,/Show all 20 COs/);assert.match(markup,/&lt;script&gt;/);assert.doesNotMatch(markup,/<script>|CO20&lt;/);
});
test('coverage view compiles and bypasses the attainment request effect',()=>{
 assert.ok(compile('page.js'));assert.ok(compile('coUi.js'));
 const page=readFileSync(new URL('../src/app/admin/reports/consolidated-co/page.js',import.meta.url),'utf8');
 assert.match(page,/if\(!enabled\|\|coverageView\)return/);
 assert.match(page,/if\(coverageView\)return/);
 const ui=readFileSync(new URL('../src/app/admin/reports/consolidated-co/coverageUi.js',import.meta.url),'utf8');
 assert.match(ui,/report_id:data.report_id/);assert.match(ui,/controller.abort\(\)/);
});
