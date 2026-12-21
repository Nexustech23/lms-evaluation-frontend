import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createRequire} from 'node:module';
import vm from 'node:vm';
const require=createRequire(import.meta.url),React=require('react'),{renderToStaticMarkup}=require('react-dom/server'),{transformSync}=require('next/dist/compiled/babel/core');
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const messages=JSON.parse(read('src/messages/en.json'));
const compile=p=>transformSync(read(p),{filename:p,babelrc:false,configFile:false,presets:[['next/babel',{'preset-env':{modules:'commonjs'},'preset-react':{runtime:'automatic'}}]]}).code;
function load(path,overrides={}){const module={exports:{}};vm.runInNewContext(compile(path),{module,exports:module.exports,URLSearchParams,require:n=>n in overrides?overrides[n]:require(n)});return module.exports;}
const m=load('src/app/admin/reports/reportLibraryModel.js');
const translate=namespace=>(key,args={})=>{const value=(namespace+'.'+key).split('.').reduce((o,k)=>o?.[k],messages);assert.equal(typeof value,'string',namespace+'.'+key);return value.replace(/\{(\w+)\}/g,(_,k)=>{assert.ok(k in args,k);return args[k];});};
const labels=Object.fromEntries(m.REPORTS.map(r=>[r.id,{name:r.id==='by-view'?messages.byView.title:r.id==='backlog-at-risk'?messages.reports.library.backlogName:messages.reports.catalogue[r.label],description:messages.reports.library.summaries[r.id]}]));
const plain=x=>JSON.parse(JSON.stringify(x));

test('all thirty existing destinations are unique, grouped and retain their academic scope',()=>{
 assert.equal(m.REPORTS.length,30);assert.equal(new Set(m.REPORTS.map(r=>r.path)).size,30);
 const counts=Object.fromEntries(m.CATEGORIES.slice(1).map(c=>[c,m.REPORTS.filter(r=>r.category===c).length]));assert.deepEqual(counts,{outcomes:13,students:7,curriculum:2,faculty:2,administration:6});
 for(const r of m.REPORTS){assert.equal(m.reportHref(r.id,'?programme=p1&batch=b1&semester=5'),`/admin/reports/${r.path}?programme=p1&batch=b1&semester=5`);assert.ok(['js','jsx','tsx'].some(ext=>existsSync(new URL(`../src/app/admin/reports/${r.path}/page.${ext}`,import.meta.url))),r.path);}
 for(const id of ['__proto__','constructor','https://bad.invalid','unknown'])assert.equal(m.reportHref(id),null);
});
test('search uses report names, localised descriptions and keywords; short codes match whole tokens',()=>{
 const state=m.libraryState(new URLSearchParams('reportQuery=faculty'));assert.equal(m.libraryRows(state,labels).length,4);
 const co=m.libraryRows({...state,search:'CO'},labels).map(r=>r.id);assert.ok(co.includes('course-outcome-register'));assert.ok(!co.includes('academic-performance-index'));
 assert.equal(m.libraryRows({...state,search:'évaluation-not-found'},labels).length,0);
 assert.equal(m.libraryRows({...state,category:'faculty'},labels).length,2);
 assert.ok(m.reportMatches(m.REPORTS[0],'छात्र',{name:'छात्र परिणाम',description:''}));
});
test('URL state rejects invalid selections and retains both academic scope and browsing state',()=>{
 const invalid=m.libraryState(new URLSearchParams('reportPage=-5&reportCategory=unknown&reportSort=evil&reportLayout=bad&libraryTab=bad'));
 assert.deepEqual(plain(invalid),{category:'all',search:'',page:1,sort:'recommended',layout:'cards',tab:'browse'});
 const query=m.libraryQuery('?programme=p1&batch=b1&semester=6&reportQuery=CO',{category:'outcomes',page:2,layout:'list',unknown:'ignored'}),p=new URLSearchParams(query);
 assert.equal(p.get('batch'),'b1');assert.equal(p.get('reportQuery'),'CO');assert.equal(p.get('unknown'),null);
 assert.equal(m.libraryState(p).page,2);assert.equal(m.libraryState(p).layout,'list');assert.equal(m.libraryState(new URLSearchParams('reportQuery='+'a'.repeat(500))).search.length,150);
});
test('pins and history accept only known IDs, enforce limits and isolate accounts and institutes',()=>{
 const values=m.cleanPreferences({pins:['__proto__','constructor','result-analysis','result-analysis',null,...m.REPORTS.map(r=>r.id)],recent:m.REPORTS.map(r=>r.id)});
 assert.equal(values.pins.length,6);assert.equal(values.recent.length,8);assert.ok(!values.pins.includes('__proto__'));
 assert.deepEqual(plain(m.cleanPreferences({pins:'bad',recent:null})),{pins:[],recent:[]});
 assert.notEqual(m.preferenceKey({id:'a',institute_id:'i1'}),m.preferenceKey({id:'b',institute_id:'i1'}));assert.notEqual(m.preferenceKey({id:'a',institute_id:'i1'}),m.preferenceKey({id:'a',institute_id:'i2'}));assert.equal(m.preferenceKey({email:'do-not-persist@example.com'}),null);
});
test('recommendations, recent filtering, alphabetical sorting and pagination do not lose reports',()=>{
 const state=m.libraryState(new URLSearchParams());const before=JSON.stringify(m.REPORTS),rows=m.libraryRows(state,labels);
 assert.equal(rows[0].id,'result-analysis');assert.equal(rows[2].id,'course-outcome-register');
 assert.deepEqual(plain(m.libraryRows({...state,tab:'recent'},labels,['direct-po','result-analysis']).map(r=>r.id)),['direct-po','result-analysis']);
 const all=[];for(let page=1;page<=5;page++)all.push(...m.pageRows(rows,page,6).rows.map(r=>r.id));assert.equal(new Set(all).size,30);
 assert.equal(m.pageRows(rows,99,4).page,8);assert.equal(m.pageRows([],99,4).start,0);assert.equal(m.pageRows([],99,4).pages,1);
 assert.equal(m.libraryRows({...state,sort:'alpha'},labels)[0].id,'academic-performance-index');assert.equal(JSON.stringify(m.REPORTS),before);
});
function render(query=''){
 const context=React.createContext({user:{id:'admin1',institute_id:'i1',role:2}});
 const module=load('src/app/admin/reports/reportLibrary.js',{
  'next/navigation':{usePathname:()=>'/admin/reports',useSearchParams:()=>new URLSearchParams(query)},
  'next-intl':{useLocale:()=> 'en',useTranslations:translate},
  'next/link':{__esModule:true,default:({href,children,prefetch,...props})=>React.createElement('a',{href,...props},children)},
  '@/app/AuthContext':{AuthContext:context},'./scope':{useScope:()=>({query:'?programme=p1&batch=b1&semester=6'})},'./reportLibraryModel':m,
  './reportLibrary.module.css':{__esModule:true,default:new Proxy({},{get:(_,key)=>String(key)})}
 });return renderToStaticMarkup(React.createElement(module.default));
}
test('the real library renders six compact cards, a search label, purpose categories and all thirty scoped destinations across pages',()=>{
 const html=render();assert.equal((html.match(/<article /g)||[]).length,6);assert.match(html,/Find a report/);assert.match(html,/Learning outcomes/);assert.match(html,/Suggested reports/);assert.doesNotMatch(html,/SAMPLE DATA|DESIGN PREVIEW|NaN|undefined/);
 const pages=Array.from({length:5},(_,i)=>render('reportPage='+(i+1))).join('');for(const r of m.REPORTS)assert.ok(pages.includes(`/admin/reports/${r.path}?programme=p1&amp;batch=b1&amp;semester=6`),r.id);
 assert.equal((render('reportCategory=faculty').match(/<article /g)||[]).length,2);assert.match(render('reportQuery=not-found-zz'),/No reports found/);assert.match(render('libraryTab=recent'),/No reports opened yet/);
});
test('English Hindi and Bengali provide the same labels, report purposes, types and interpolation fields',()=>{
 const paths=(o,p='')=>Object.entries(o).flatMap(([k,v])=>typeof v==='object'?paths(v,p+k+'.'):[p+k]);
 const master=messages.reports.library,keys=paths(master).sort();
 for(const lang of ['en','hi','bn']){
  const lib=JSON.parse(read(`src/messages/${lang}.json`)).reports.library;assert.deepEqual(paths(lib).sort(),keys);
  for(const path of keys){const value=path.split('.').reduce((o,k)=>o[k],lib),source=path.split('.').reduce((o,k)=>o[k],master);assert.ok(value.length);assert.deepEqual([...value.matchAll(/\{(\w+)\}/g)].map(m=>m[1]).sort(),[...source.matchAll(/\{(\w+)\}/g)].map(m=>m[1]).sort());}
  for(const r of m.REPORTS)assert.ok(lib.types[r.type]&&lib.summaries[r.id]);
 }
 assert.ok(compile('src/app/admin/reports/page.js'));
});
