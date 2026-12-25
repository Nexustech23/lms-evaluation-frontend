import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import vm from 'node:vm';
const require=createRequire(import.meta.url),{transformSync}=require('next/dist/compiled/babel/core');
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const compile=p=>transformSync(read(p),{filename:p,babelrc:false,configFile:false,presets:[['next/babel',{'preset-env':{modules:'commonjs'},'preset-react':{runtime:'automatic'}}]]}).code;
function load(p){const module={exports:{}};vm.runInNewContext(compile(p),{module,exports:module.exports,require});return module.exports;}
const ui=load('src/app/admin/reports/question-paper-quality/qualityUi.js');
const meta=load('src/lib/question-paper/qualityMetadata.js');
const rows=[{id:'1',label:'1',text:'Force',section:'Section A',marks:0,cos:['CO1'],bloom:1,difficulty:'easy',topic:'Force',unit:'I',issues:[]},
 {id:'2',label:'2',text:'Energy',section:'Section B',marks:null,cos:[],bloom:null,difficulty:null,topic:null,unit:null,issues:['Missing marks']}];
test('question explorer preserves unknowns, exact fields and literal zero rendering',()=>{
 assert.equal(ui.number(0),'0');assert.equal(ui.number(null),'—');
 assert.equal(ui.questions(rows,'co1').length,1);assert.equal(ui.questions(rows,'','cos').length,1);
 assert.equal(ui.questions(rows,'','issues')[0].id,'2');assert.equal(ui.questions(rows,'energy','difficulty').length,1);
});
test('saved generation metadata retains its own source anchor when current editor changes',()=>{
 const source={blueprint:{sections:[]},sourceHtml:'<p>Original</p>',plannedSections:[]};
 assert.equal(meta.qualityPayload(source).sourceHtml,'<p>Original</p>');
 assert.equal(meta.qualityPayload({blueprint:{sections:[]},content_hash:'saved-hash'}).contentHash,'saved-hash');
 assert.equal(meta.qualityPayload(null),null);assert.equal(meta.qualityPayload({...source,sourceHtml:'x'.repeat(1000001)}),null);
});
test('dashboard and existing generation editor compile; report catalogue locales agree',()=>{
 assert.ok(compile('src/app/admin/reports/question-paper-quality/page.js'));
 assert.ok(compile('src/app/faculty/create-question-paper/prompt/page.js'));
 for(const lang of ['en','hi','bn']){const c=JSON.parse(read(`src/messages/${lang}.json`)).reports.catalogue;assert.ok(c.paperQualityName&&c.paperQualityQuestion);}
});
test('course list tells same-name offerings apart and flags courses without papers',()=>{
 assert.equal(ui.courseLabel({name:'Basic Electrical Engineering',batch:'DS 2021-2025',semester:1,has_papers:true}),'Basic Electrical Engineering · DS 2021-2025 · Sem 1');
 assert.equal(ui.courseLabel({name:'Physics',batch:null,semester:null,has_papers:false}),'Physics (no papers)');
 assert.equal(ui.courseLabel({name:'Physics'}),'Physics');
 assert.equal(ui.paperSource('exam'),'Uploaded exam');assert.equal(ui.paperSource('saved'),'Generated paper');
});
const tags=load('src/app/faculty/question-tags/tagsUi.js');
test('faculty tag editor round-trips values, spots changes and filters papers',()=>{
 const q=[{id:'A:1',bloom:2,difficulty:'easy',topic:'Force',unit:null},{id:'A:2',bloom:null,difficulty:null,topic:null,unit:null}];
 const rows=tags.editable(q);const J=v=>JSON.stringify(v);assert.equal(J(tags.payload(rows)),J([{id:'A:1',bloom_level:2,difficulty:'easy',topic:'Force',unit:null},{id:'A:2',bloom_level:null,difficulty:null,topic:null,unit:null}]));
 assert.equal(tags.changed(rows,rows),false);const edited=rows.map((r,i)=>i?{...r,bloom_level:'4',topic:'  '}:r);
 assert.equal(tags.changed(edited,rows),true);assert.equal(tags.payload(edited)[1].bloom_level,4);assert.equal(tags.payload(edited)[1].topic,null);
 assert.equal(J(tags.progress(rows)),J({done:1,total:2}));
 const papers=[{name:'Mid Term',course:'Physics',tagged_by:'faculty'},{name:'Quiz',course:'Maths',tagged_by:'demo_fill'},{name:'End Sem',course:'Maths',tagged_by:null}];
 assert.equal(tags.filterPapers(papers,'maths').length,2);assert.equal(tags.filterPapers(papers,'','untagged').length,2);assert.equal(tags.filterPapers(papers,'','tagged').length,1);
 assert.equal(J(papers.map(tags.statusLabel)),J(['Tagged by you','Auto-tagged','Not tagged']));
 assert.ok(compile('src/app/faculty/question-tags/page.js'));
});
