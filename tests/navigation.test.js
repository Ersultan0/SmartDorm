import {test} from 'node:test';
import assert from 'node:assert/strict';
import {finderMarkup} from '../public/guide.js';
test('map and assistant have separate render roots',()=>{
 const map=finderMarkup('map'),assistant=finderMarkup('assistant');
 assert.match(map,/id="dormMap"/);assert.doesNotMatch(map,/dormAssistant/);
 assert.match(assistant,/id="dormAssistant"/);assert.doesNotMatch(assistant,/dormMap/);
});
test('home cards open scoped filtered screens for admin, manager and student; registration has no IIN field',async()=>{
 // Minimal document shell executes the real SPA rendering/routing functions
 // without a browser dependency. Real visual/gesture checks are separate.
 const app={innerHTML:''},modal={open:false,addEventListener(){}};
 const events={};
 globalThis.document={querySelector:s=>s==='#app'?app:s==='#modal'?modal:null,addEventListener:(kind,handler)=>{events[kind]=handler},documentElement:{},body:{}};
 globalThis.window={scrollTo(){},addEventListener(){}};
 globalThis.location={hash:'',pathname:'/'};
 globalThis.history={pushState(_a,_b,url){location.hash=url.startsWith('#')?url:''},replaceState(){location.hash=''}};
 globalThis.requestAnimationFrame=fn=>fn();
 globalThis.MutationObserver=class{observe(){}};
 let role='admin',guest=false;
 const dorms=[{id:'one',name:'Alpha Residence',university:'Test U',address:'Test 1',capacity:4,occupied:1,free:3,monthly_fee:25000,rooms:[]},{id:'two',name:'Beta Residence',university:'Test U',address:'Test 2',capacity:1,occupied:1,free:0,monthly_fee:20000,rooms:[]}];
 const allApps=[{id:'a',user_id:'resident',student_name:'Resident Student',student_email:'resident@test.invalid',student_university:'Test U',dorm_id:'one',dorm_name:'Alpha Residence',room_number:'101',status:'checked_in',planned_start:'2026-12-01',planned_end:'2027-05-31'},{id:'b',user_id:'applicant',student_name:'Applicant Student',student_email:'applicant@test.invalid',student_university:'Test U',dorm_id:'one',dorm_name:'Alpha Residence',status:'pending',planned_start:'2027-01-01',planned_end:'2027-06-01'}];
 const students=[{id:'resident',name:'Resident Student',email:'resident@test.invalid',university:'Test U',course:1,created_at:'2026-12-01'},{id:'applicant',name:'Applicant Student',email:'applicant@test.invalid',university:'Test U',course:2,created_at:'2026-12-02'}];
 const tickets=[{id:'open',title:'Open Service Request',description:'Test',status:'open',created_at:'2026-12-01'},{id:'closed',title:'Closed Service Request',description:'Test',status:'closed',created_at:'2026-12-01'}];
 const user=()=>guest?null:{id:'role',name:'Test User',role,email:'test@test.invalid',course:1,university:'Test U'};
 globalThis.fetch=async url=>({ok:true,json:async()=>url==='/api/public'?{demo:false,dorms,dbType:'SQLite'}:url==='/api/me'?{user:user(),demo:false}:url==='/api/dashboard'?{user:user(),dorms:role==='manager'?[dorms[0]]:dorms,apps:role==='student'?[]:allApps,students:role==='student'?[]:students,tickets:role==='student'?tickets:[],payments:[],history:[],accounts:[],demo:false,dbType:'SQLite'}:{}});
 await import('../public/app.js');
 const click=async(act,id='',filter='all')=>events.click({target:{closest:()=>({dataset:{act,id,filter}})},preventDefault(){}});
 const settle=async()=>{for(let i=0;i<12;i++)await new Promise(r=>setImmediate(r))};
 await settle();
 for(const r of ['admin','manager','student']){
  role=r;await click('retry');await settle();await click('navigate','overview');
  assert.equal((app.innerHTML.match(/class="stat stat-action"/g)||[]).length,4,r);
  assert.match(app.innerHTML,/class="mobile-bottom"/);
  assert.match(app.innerHTML,/data-id="map"/);assert.match(app.innerHTML,/data-id="assistant"/);
  await click('stat-nav','dorms','free');assert.match(app.innerHTML,/Alpha Residence/);assert.doesNotMatch(app.innerHTML,/Beta Residence/);
  if(r!=='student'){
   await click('stat-nav','applications','pending');assert.match(app.innerHTML,/value="pending" selected/);assert.match(app.innerHTML,/Applicant Student/);assert.doesNotMatch(app.innerHTML,/Resident Student/);
   await click('stat-nav','students','checked_in');assert.match(app.innerHTML,/Resident Student/);assert.doesNotMatch(app.innerHTML,/Applicant Student/);
  }else{
   await click('stat-nav','tickets','unclosed');assert.match(app.innerHTML,/Open Service Request/);assert.doesNotMatch(app.innerHTML,/Closed Service Request/);
  }
  await click('navigate','map');assert.match(app.innerHTML,/id="dormMap"/);assert.doesNotMatch(app.innerHTML,/id="dormAssistant"/);
  await click('navigate','assistant');assert.match(app.innerHTML,/id="dormAssistant"/);assert.doesNotMatch(app.innerHTML,/id="dormMap"/);
 }
 guest=true;await click('retry');await settle();await click('public-view','map');assert.match(app.innerHTML,/id="dormMap"/);assert.doesNotMatch(app.innerHTML,/id="dormAssistant"/);
 await click('public-view','assistant');assert.match(app.innerHTML,/id="dormAssistant"/);assert.doesNotMatch(app.innerHTML,/id="dormMap"/);
 await click('register');assert.match(app.innerHTML,/name="email"/);assert.doesNotMatch(app.innerHTML,/name="iin"/i);
});
