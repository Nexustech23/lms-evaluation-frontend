import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import vm from 'node:vm';
const require=createRequire(import.meta.url),{transformSync}=require('next/dist/compiled/babel/core');
function compile(file){return transformSync(readFileSync(new URL('../src/'+file,import.meta.url),'utf8'),{filename:file,babelrc:false,configFile:false,presets:[['next/babel',{'preset-env':{modules:'commonjs'},'preset-react':{runtime:'automatic'}}]]}).code;}
const module={exports:{}};
vm.runInNewContext(compile('lib/loginFlow.js'),{module,exports:module.exports,require,fetch,AbortController,setTimeout,clearTimeout});
const {dashboardForRole,requestLogin,loadCurrentSession,beginLoginNavigation}=module.exports;
test('all seven roles have fixed local destinations and numeric string roles work',()=>{
 assert.equal(dashboardForRole('2'),'/admin/dashboard');
 for(let role=1;role<=7;role++)assert.match(dashboardForRole(role),/^\/[\w-]+\/dashboard$/);
 for(const role of [0,8,'https://evil.example','bad',null])assert.throws(()=>dashboardForRole(role));
});
test('login accepts only a successful JSON user and shows FastAPI errors',async()=>{
 let seen;
 const fetcher=async(url,options)=>{seen={url,options};return new Response(JSON.stringify({user:{role:2}}),{headers:{'content-type':'application/json'}});};
 assert.equal((await requestLogin('demo@example.com','test-only',{fetcher})).role,2);
 assert.equal(seen.options.credentials,'include');assert.equal(seen.url,'/api/login');
 await assert.rejects(requestLogin('x','x',{fetcher:async()=>new Response(JSON.stringify({detail:'Invalid email or password'}),{status:401,headers:{'content-type':'application/json'}})}),/Invalid email or password/);
 await assert.rejects(requestLogin('x','x',{fetcher:async()=>new Response('Proxy unavailable',{status:502})}),/Unable to sign in/);
 await assert.rejects(requestLogin('x','x',{fetcher:async()=>new Response('{}',{headers:{'content-type':'application/json'}})}),/incomplete response/);
});
test('an unresponsive login is aborted with an actionable message',async()=>{
 const fetcher=(_,options)=>new Promise((resolve,reject)=>options.signal.addEventListener('abort',()=>reject(new Error('aborted'))));
 await assert.rejects(requestLogin('x','x',{fetcher,timeout:5}),/Login took too long/);
});
test('strict session failure is surfaced and never returns an authenticated user',async()=>{
 const users=[],loading=[],state={generation:0};let options;
 await assert.rejects(loadCurrentSession(state,{strict:true,get:async(_,o)=>{options=o;throw new Error('401');},setUser:u=>users.push(u),setLoading:v=>loading.push(v)}),/session could not be verified/);
 assert.deepEqual(users,[null]);assert.deepEqual(loading,[false]);assert.equal(options.timeout,8000);
});
test('an older initial session failure cannot erase a newer successful login',async()=>{
 const state={generation:0},users=[],loading=[];let rejectOld;
 const callbacks={setUser:u=>users.push(u),setLoading:v=>loading.push(v)};
 const old=loadCurrentSession(state,{...callbacks,get:()=>new Promise((resolve,reject)=>{rejectOld=reject;})});
 const previous=state.controller;
 const user={id:'current',role:2};
 assert.equal(await loadCurrentSession(state,{...callbacks,strict:true,get:async()=>({data:{user}})}),user);
 assert.equal(previous.signal.aborted,true);
 rejectOld(new Error('stale 401'));await old;
 assert.deepEqual(users,[user]);assert.deepEqual(loading,[false]);
});
function navigation(){let pending,delay,assigned=null,cleared=false;const location={pathname:'/',assign:path=>{assigned=path;}};return {environment:{location,setTimeout:(fn,ms)=>{pending=fn;delay=ms;return 1;},clearTimeout:()=>{cleared=true;}},fire:()=>pending(),get assigned(){return assigned;},get delay(){return delay;},get cleared(){return cleared;}};}
test('stalled navigation falls back after four seconds; completed navigation does not reload',()=>{
 const nav=navigation(),calls=[];const cancel=beginLoginNavigation({replace:path=>calls.push(path)},'/admin/dashboard',nav.environment);
 assert.deepEqual(calls,['/admin/dashboard']);assert.equal(nav.delay,4000);nav.fire();assert.equal(nav.assigned,'/admin/dashboard');cancel();assert.ok(nav.cleared);
 const completed=navigation();beginLoginNavigation({replace:()=>{}},'/admin/dashboard',completed.environment);completed.environment.location.pathname='/admin/dashboard';completed.fire();assert.equal(completed.assigned,null);
 assert.throws(()=>beginLoginNavigation({replace:()=>{}},'https://evil.example',completed.environment));
});
test('failed router transition cancels its fallback and both login entry points compile',()=>{
 const nav=navigation();assert.throws(()=>beginLoginNavigation({replace:()=>{throw new Error('router');}},'/admin/dashboard',nav.environment));assert.ok(nav.cleared);
 for(const path of ['app/AuthContext.js','components/landing-page/Login.js','app/mycareerguru/login/page.js','lib/useLoginRedirect.js'])assert.ok(compile(path));
});
