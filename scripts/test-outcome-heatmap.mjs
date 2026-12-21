import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import vm from 'node:vm';
const require=createRequire(import.meta.url),React=require('react'),{renderToStaticMarkup}=require('react-dom/server'),{transformSync}=require('next/dist/compiled/babel/core');
const read=file=>readFileSync(new URL(`../${file}`,import.meta.url),'utf8');
const compile=file=>transformSync(read(file),{filename:file,babelrc:false,configFile:false,presets:[['next/babel',{'preset-env':{modules:'commonjs'},'preset-react':{runtime:'automatic'}}]]}).code;
const module={exports:{}};
vm.runInNewContext(compile('src/app/admin/reports/outcome-attainment-heatmap/heatmapUi.js'),{module,exports:module.exports,require:name=>name.endsWith('.css')?{__esModule:true,default:new Proxy({},{get:(_,k)=>String(k)})}:name==='next/link'?{__esModule:true,default:({children,...p})=>React.createElement('a',p,children)}:require(name)});
const {Heatmap,CourseBars,CellDetail,SummaryCards,valueText}=module.exports,render=(C,props)=>renderToStaticMarkup(React.createElement(C,props));
const value={code:'CO1',statement:'Apply mechanics',value:0,scale:3,target:2,status:'below',label:'Below target',students:12};
const row={id:'course',name:'Physics <b>',code:'PHY1',batch:'2023-2027',semester:1,department:'Science',cells:{CO1:value},issues:[]};

test('summary separates stale verdicts from genuine zeroes and missing evidence',()=>{
 const data={total:37,scope_courses:37,summary:{met:0,below:0,stale:183,target_missing:2,unavailable:1,suppressed:3,unmapped:4}};
 const stale=render(SummaryCards,{data,stale:true});
 assert.match(stale,/Target met<\/span><strong>—<\/strong>/);
 assert.match(stale,/Below target<\/span><strong>—<\/strong>/);
 assert.match(stale,/Saved cells awaiting update<\/span><strong>183<\/strong>/);
 assert.match(stale,/Missing evidence \/ target <b>3<\/b>/);
 assert.match(stale,/Hidden coverage <b>3<\/b>/);
 const fresh=render(SummaryCards,{data,stale:false});
 assert.match(fresh,/Target met<\/span><strong>0<\/strong>/);
 assert.match(fresh,/Need evidence \/ target<\/span><strong>6<\/strong>/);
 assert.doesNotMatch(fresh,/Saved cells awaiting update/);
 const offline=render(SummaryCards,{data,stale:false,unverified:true});
 assert.match(offline,/Target met<\/span><strong>—<\/strong>/);
 assert.match(offline,/Saved verdict cells/);
});

test('heatmap distinguishes level/percentage units, real zero, hidden and not-defined cells',()=>{
 assert.equal(valueText(value,'CO'),'0 / 3');assert.equal(valueText({...value,scale:100},'PO'),'0%');
 assert.equal(valueText({...value,value:2.116},'CO'),'2.116 / 3');
 const markup=render(Heatmap,{data:{columns:[{code:'CO1',statement:'Local meaning'}],rows:[row,{...row,id:'hidden',cells:{CO1:{...value,value:null,status:'suppressed',label:'Small group'}}}]},family:'CO',onSelect:()=>{},selected:null});
 assert.match(markup,/0 \/ 3/);assert.match(markup,/Hidden/);assert.match(markup,/Physics &lt;b&gt;/);assert.doesNotMatch(markup,/NaN|Infinity|Physics <b>/);
 const offline=render(Heatmap,{data:{columns:[{code:'CO1'}],rows:[row]},family:'CO',unverified:true,onSelect:()=>{}});
 assert.match(offline,/data-status="stale"/);assert.match(offline,/latest state not verified/);
});

test('selected-course chart uses saved scale and an independent target marker',()=>{
 const markup=render(CourseBars,{course:row,family:'CO',selected:'CO1',onSelect:()=>{}});
 assert.match(markup,/width:0%/);assert.match(markup,/left:66.666/);assert.match(markup,/Bar = saved attainment/);
});

test('suppressed/stale detail has explicit reasons and links rather than invented attainment',()=>{
 const detail={family:'CO',stale:true,course:{...row,selected:{...value,value:null,status:'suppressed',label:'Small group'},evidence:[],formula:'Saved calculation'}};
 const markup=render(CellDetail,{detail,onSelect:()=>{},links:{register:'/register',mapping:'/mapping',attainment:'/attainment'}});
 assert.match(markup,/historical saved values/);assert.match(markup,/under 10/);assert.match(markup,/Mapping matrix/);assert.match(markup,/No calculation detail/);
});

test('page compiles with scope/account cancellation and source-pinned exports; catalogue locales agree',()=>{
 assert.ok(compile('src/app/admin/reports/outcome-attainment-heatmap/page.js'));
 const page=read('src/app/admin/reports/outcome-attainment-heatmap/page.js');
 assert.match(page,/expected_revision:envelope.current_revision/);assert.match(page,/report_id:envelope.report_id/);assert.match(page,/detailRequest.current\?\.abort/);assert.match(page,/controller.abort/);
 for(const lang of ['en','hi','bn']){const cat=JSON.parse(read(`src/messages/${lang}.json`)).reports.catalogue;assert.ok(cat.outcomeHeatmapName&&cat.outcomeHeatmapQuestion);}
 assert.match(read('src/app/admin/reports/reportLibraryModel.js'),/outcome-attainment-heatmap/);
});
