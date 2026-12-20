import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {catalog} from '../server/catalog.js';
import {t,setLang} from '../public/i18n.js';
test('public catalog and translations',async()=>{
 assert.equal(catalog.length,63);assert.equal(new Set(catalog.map(x=>x.id)).size,63);
 for(const d of catalog){assert.equal(d.name.length,3);assert.equal(d.address.length,3);assert.ok(d.source.startsWith('https://'))}
 setLang('ru');assert.equal(t('Құпиясөзді көрсету'),'Показать пароль');assert.equal(t('Жатақхана аккаунттары'),'Аккаунты общежитий');
 setLang('en');assert.equal(t('Құпиясөзді көрсету'),'Show password');assert.equal(t('Жатақхана аккаунттары'),'Dormitory accounts');
 setLang('kk');
});
test('production-style fresh catalog seeding and authentication isolation',async()=>{
 const port=17432,base='http://127.0.0.1:'+port;
 const child=spawn(process.execPath,['server/index.js'],{env:{...process.env,PORT:String(port),DEMO_MODE:'0',NODE_ENV:'test',DATABASE_URL:'',SQLITE_PATH:':memory:',ADMIN_EMAIL:'root@smartdorm.invalid',ADMIN_PASSWORD:'RootDemoPassword!'},stdio:['ignore','pipe','pipe']});
 let error='';child.stderr.on('data',d=>error+=d);
 try{
  let ok=false;for(let i=0;i<150;i++){try{ok=(await fetch(base+'/api/health')).ok;if(ok)break}catch{}if(child.exitCode!==null)throw Error(error);await new Promise(r=>setTimeout(r,100))}assert.ok(ok,error);
  const data=await (await fetch(base+'/api/public')).json();
  assert.equal(data.dorms.length,63);assert.ok(data.dorms.every(d=>d.catalog&&d.capacity===0&&!('login' in d.catalog)));
  assert.ok(data.dorms.every(d=>d.catalog.university.length===3));
  assert.equal(data.dorms.filter(d=>d.catalog.ownership==='private').length,10);
  assert.ok(data.dorms.filter(d=>d.catalog.location).length>=35);
  const ask=async (question,language='kk',context={})=>(await fetch(base+'/api/assistant',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question,language,context})})).json();
  const guide=await ask('Өтінішті қалай беремін?');assert.equal(guide.intent,'apply');assert.equal(guide.engine,'database');
  const answer=await ask('When will a bed free up at Jastar Apartments?','en');assert.equal(answer.dormIds[0],'private-jastar');assert.match(answer.answer,/No planned checkout/);
  const follow=await ask('What is the price?','en',answer.context);assert.deepEqual(follow.dormIds,['private-jastar']);
  const priv=await ask('Частное общежитие','ru');assert.equal(priv.dormIds.length,5);assert.ok(priv.dormIds.every(id=>id.startsWith('private-')));
  const privacy=await ask('000000000001');assert.equal(privacy.intent,'privacy');
  const budget=await ask('Dorm under 50,000','en');assert.ok(budget.dormIds.every(id=>data.dorms.find(d=>d.id===id).monthly_fee<=50000));
  const lr=await fetch(base+'/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'root@smartdorm.invalid',password:'RootDemoPassword!'})});assert.equal(lr.status,200);
  const dash=await(await fetch(base+'/api/dashboard',{headers:{Cookie:lr.headers.get('set-cookie').split(';')[0]}})).json();
  assert.equal(dash.accounts.length,63);assert.ok(dash.accounts.every(a=>a.enabled===0&&!a.password&&!a.password_hash));
 }finally{child.kill();await new Promise(r=>child.once('exit',r))}
});
