import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import vm from 'node:vm';
const require=createRequire(import.meta.url),React=require('react'),{renderToStaticMarkup}=require('react-dom/server'),{transformSync}=require('next/dist/compiled/babel/core');
const read=file=>readFileSync(new URL(`../${file}`,import.meta.url),'utf8');
const compile=file=>transformSync(read(file),{filename:file,babelrc:false,configFile:false,presets:[['next/babel',{'preset-env':{modules:'commonjs'},'preset-react':{runtime:'automatic'}}]]}).code;
const module={exports:{}};
vm.runInNewContext(compile('src/app/admin/reports/student-projects/projectUi.js'),{module,exports:module.exports,require:name=>name.endsWith('.css')?{__esModule:true,default:new Proxy({},{get:(_,k)=>String(k)})}:require(name)});
const {ProjectChart,ProjectDetail,projectPayload,courseGroups,defaultCourse}=module.exports,render=(C,props)=>renderToStaticMarkup(React.createElement(C,props));
const project={id:'p',title:'Project <script>',kind:'project',team_name:'Team A',guide:'Guide',members:2,evaluated:1,team_mean:0,status:'in_progress',milestones:[],outcome_definitions:[],student_results:[{student_id:'s',name:'Student <b>',roll_no:'R01',enrollment_no:'E01',percent:0,cos:{CO1:0,CO2:null},milestones:[]},{student_id:'s2',name:'Student 2',percent:null,cos:{},milestones:[]}]};
test('team chart identifies partial coverage, true zero and missing results without inventing shared marks',()=>{
 const markup=render(ProjectChart,{rows:[project,{...project,id:'empty',team_mean:null}],onSelect:()=>{}});
 assert.match(markup,/1\/2 evaluated/);assert.match(markup,/0%/);assert.match(markup,/—/);assert.match(markup,/Mean of fully evaluated members/);assert.doesNotMatch(markup,/<script>|NaN|Infinity/);
});
test('individual detail shows name, roll, enrollment and outcome zeros distinctly from unknown',()=>{
 const markup=render(ProjectDetail,{project,reportId:'frozen',onEdit:()=>{}});
 assert.match(markup,/Student &lt;b&gt;/);assert.match(markup,/R01/);assert.match(markup,/E01/);assert.match(markup,/CO1: 0%/);assert.match(markup,/CO2: Not assessed/);assert.match(markup,/Snapshot frozen/);assert.match(markup,/Edit current record/);
});
test('removed allocation and rubric references are omitted while real zero marks survive',()=>{
 const marks=[{student_id:'s',milestone_id:'m',criterion_id:'c',marks:0},{student_id:'removed',milestone_id:'m',criterion_id:'c',marks:9},{student_id:'s',milestone_id:'m',criterion_id:'old',marks:7}];
 const payload=projectPayload({member_ids:['s'],milestones:[{id:'m',criteria:[{id:'c'}]}],marks},{context_token:'source'});
 assert.equal(payload.marks.length,1);assert.equal(payload.marks[0].marks,0);assert.equal(payload.context_token,'source');assert.equal(marks.length,3);
});
test('admin and faculty pages, editor and sidebar compile; downloads pin snapshots and modal requests abort',()=>{
 for(const file of ['src/app/admin/reports/student-projects/projectsPage.js','src/app/admin/reports/student-projects/page.js','src/app/faculty/projects/page.js','src/components/sidebar.js','src/components/constants/SidebarLinks.js'])assert.ok(compile(file));
 const page=read('src/app/admin/reports/student-projects/projectsPage.js');assert.match(page,/report_id:data.report_id/);assert.match(page,/requestRef.current\?\.abort/);
 const editor=read('src/app/admin/reports/student-projects/projectUi.js');assert.match(editor,/Blank means not assessed/);assert.match(editor,/Team marks are never copied/);
 for(const lang of ['en','hi','bn']){const x=JSON.parse(read(`src/messages/${lang}.json`)).reports.catalogue;assert.ok(x.studentProjectsName&&x.studentProjectsQuestion);}
});
test('the register opens on a course that has projects and lists those first',()=>{
 const courses=[{id:'a',name:'Basic Electrical Engineering',semester:1,projects:0},{id:'b',name:'Final Year Project',semester:8,projects:15},
  {id:'c',name:'Minor Project',semester:6,projects:15},{id:'d',name:'Mini Project',semester:4,projects:0}];
 assert.equal(JSON.stringify(courseGroups(courses).map(([title,list])=>[title,list.map(c=>c.id)])),JSON.stringify([['With projects',['c','b']],['Project courses',['d']],['Other courses',['a']]]));
 assert.equal(defaultCourse(courses),'c');
 assert.equal(defaultCourse(courses.filter(c=>!c.projects)),'d');          // none yet: a project course, not the first by name
 assert.equal(defaultCourse([courses[0]]),'a');assert.equal(defaultCourse([]),'');
});
