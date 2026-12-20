import {createServer} from 'node:http';
import {randomUUID,randomBytes,scryptSync,timingSafeEqual,createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {db,dbType,initDB,transaction} from './db.js';
import {catalog} from './catalog.js';
import {answerQuestion, maybeEnhance} from './assistant.js';
import {forecast,predictStay,modelInfo,csvData} from './ml.js';

const PORT=Number(process.env.PORT||4000), production=process.env.NODE_ENV==='production';
const demo=process.env.DEMO_MODE==='1'||(!production&&process.env.DEMO_MODE!=='0');
const mode=Number(demo), root=resolve(dirname(fileURLToPath(import.meta.url)),'../public');
if(production&&!process.env.DATABASE_URL&&process.env.ALLOW_SQLITE_PRODUCTION!=='1')throw Error('Set DATABASE_URL to persistent PostgreSQL for production.');
const now=()=>new Date().toISOString(), today=()=>now().slice(0,10),uuid=randomUUID;
const hash=s=>createHash('sha256').update(s).digest('hex');
const makePassword=p=>{const salt=randomBytes(16).toString('hex');return 'scrypt:'+salt+':'+scryptSync(p,salt,64).toString('hex')};
async function checkPassword(p,h){
 try{if(h.startsWith('scrypt:')){const [,s,k]=h.split(':');return timingSafeEqual(scryptSync(p,s,64),Buffer.from(k,'hex'))}
 if(h.startsWith('$2'))return (await import('bcryptjs')).default.compare(p,h);
 return false}catch{return false}
}
function fail(code,message){throw Object.assign(new Error(message),{code})}
function requireText(v,min,max,label){if(typeof v!=='string'||v.trim().length<min||v.trim().length>max)fail(400,label+' дұрыс толтырыңыз.');return v.trim()}
function integer(v,min,max,label){const x=Number(v);if(v===''||!Number.isInteger(x)||x<min||x>max)fail(400,label+' дұрыс енгізіңіз.');return x}
function date(v,label){if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v)||Number.isNaN(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v)fail(400,label+' дұрыс енгізіңіз.');return v}
const days=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/86400000);
function email(v){const e=requireText(v,5,180,'Email').toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))fail(400,'Email форматы қате.');return e}
function password(v){if(typeof v!=='string'||v.length<10||v.length>128)fail(400,'Құпиясөз 10–128 таңбадан тұруы керек.');return v}
const clean=u=>({id:u.id,name:u.name,email:u.email,role:u.scope_dorm?'manager':u.role,dormId:u.scope_dorm||null,mustChange:Number(u.account_state)===1,university:u.university,course:u.course,phone:u.phone,isDemo:!!u.is_demo});
const statusActive="('pending','approved','checked_in')";
const baseApp=`SELECT a.*,u.name AS student_name,u.email AS student_email,u.university AS student_university,u.course,d.name AS dorm_name,d.monthly_fee,r.number AS room_number FROM sd3_applications a JOIN sd3_users u ON u.id=a.user_id JOIN sd3_dorms d ON d.id=a.dorm_id LEFT JOIN sd3_rooms r ON r.id=a.room_id`;
async function addUser(q,{name,email,password,role='student',university='',course=1,phone='',isDemo=mode}){
 const id=uuid();await q.run('INSERT INTO sd3_users(id,name,email,password_hash,role,university,course,phone,created_at,is_demo) VALUES(?,?,?,?,?,?,?,?,?,?)',id,name,email,makePassword(password),role,university,course,phone,now(),isDemo);return id
}
async function audit(q,u,action,target){await q.run('INSERT INTO sd3_audit VALUES(?,?,?,?,?)',uuid(),u.id,action,target,now())}
async function ensureDormAccount(q,dormId,login,name){
 const exists=await q.one('SELECT user_id FROM sd3_dorm_accounts WHERE dorm_id=?',dormId);if(exists)return;
 if(await q.one('SELECT id FROM sd3_users WHERE email=?',login))login='dorm.'+uuid()+'@smartdorm.test';
 const userId=await addUser(q,{name,email:login,password:randomBytes(32).toString('hex'),role:'admin'});
 await q.run('INSERT INTO sd3_dorm_accounts(dorm_id,user_id,enabled) VALUES(?,?,0)',dormId,userId);
}
async function seedCatalog(q){
 for(const d of catalog){
  if(!await q.one('SELECT id FROM sd3_dorms WHERE id=?',d.id)){
   if(demo)continue;
   await q.run('INSERT INTO sd3_dorms VALUES(?,?,?,?,?,?,?)',d.id,d.name[0],d.university[0],d.address[0],d.fee??0,0,now());
  }
  if(!await q.one('SELECT dorm_id FROM sd3_catalog WHERE dorm_id=?',d.id))
   await q.run('INSERT INTO sd3_catalog VALUES(?,?)',d.id,JSON.stringify(d));
  else await q.run('UPDATE sd3_catalog SET metadata=? WHERE dorm_id=?',JSON.stringify(d),d.id);
  if(!demo)await ensureDormAccount(q,d.id,d.login,d.university[0]+' · '+d.name[0]);
 }
}
async function dorms(q){
 const list=await q.rows('SELECT d.*,c.metadata FROM sd3_dorms d LEFT JOIN sd3_catalog c ON c.dorm_id=d.id WHERE d.is_demo=? ORDER BY d.university,d.name',mode);
 const releases=await q.rows("SELECT a.dorm_id,a.planned_end,COUNT(*) AS count FROM sd3_applications a WHERE a.is_demo=? AND a.status IN ('approved','checked_in') AND a.planned_end>=? GROUP BY a.dorm_id,a.planned_end ORDER BY a.planned_end",mode,today());
 const rooms=await q.rows(`SELECT r.*, (SELECT COUNT(*) FROM sd3_applications a WHERE a.room_id=r.id AND a.status IN ('approved','checked_in')) AS occupied FROM sd3_rooms r JOIN sd3_dorms d ON d.id=r.dorm_id WHERE d.is_demo=? ORDER BY r.floor,r.number`,mode);
 return list.map(d=>{let rs=rooms.filter(r=>r.dorm_id===d.id).map(r=>({...r,occupied:Number(r.occupied),free:r.capacity-Number(r.occupied)}));let capacity=rs.reduce((s,r)=>s+r.capacity,0),occupied=rs.reduce((s,r)=>s+r.occupied,0);const {metadata,...record}=d;const c=metadata?JSON.parse(metadata):null;return {...record,catalog:c?{name:c.name,university:c.university,address:c.address,source:c.source,note:c.note,fee:c.fee,ownership:c.ownership||'public',location:c.location||null}:null,rooms:rs,capacity,occupied,free:capacity-occupied,releases:releases.filter(r=>r.dorm_id===d.id).slice(0,5).map(r=>({date:String(r.planned_end).slice(0,10),count:Number(r.count)}))}})
}
async function seed(){
 await transaction(async q=>{
  if(process.env.ADMIN_EMAIL&&process.env.ADMIN_PASSWORD){
    const e=email(process.env.ADMIN_EMAIL),p=password(process.env.ADMIN_PASSWORD);
    const old=await q.one('SELECT * FROM sd3_users WHERE email=?',e);
    if(!old)await addUser(q,{name:process.env.ADMIN_NAME||'SmartDorm әкімшісі',email:e,password:p,role:'admin',isDemo:mode});
    else if(old.role!=='admin'||old.is_demo!==mode)throw Error('ADMIN_EMAIL is already registered in a different role or mode.');
  }
  await seedCatalog(q);
  if(!demo){for(const d of await q.rows('SELECT id,name FROM sd3_dorms WHERE is_demo=0'))await ensureDormAccount(q,d.id,'dorm.'+d.id+'@smartdorm.test',d.name);return;}
  const e='admin@smartdorm.test';
  if(await q.one('SELECT id FROM sd3_users WHERE email=?',e))return;
  await addUser(q,{name:'Айдана Қасым',email:e,password:'AdminDemo2026!',role:'admin'});
  const student=await addUser(q,{name:'Ержан Сапар',email:'student@smartdorm.test',password:'StudentDemo2026!',university:'Алматы IT университеті (үлгі)',course:2,phone:'+7 700 000 00 01'});
  const list=[['Campus Residence','Алматы IT университеті (үлгі)','Алматы, кампус A (үлгі)',45000],['Alatau Student House','Жеке жатақхана (үлгі)','Алматы, кампус B (үлгі)',55000],['Green Campus','Алматы университеті (үлгі)','Алматы, кампус C (үлгі)',38000]];
  let j=0;for(const [name,univ,address,fee] of list){const id='demo-dorm-'+(++j);await q.run('INSERT INTO sd3_dorms VALUES(?,?,?,?,?,?,?)',id,name,univ,address,fee,1,now());for(let f=1;f<=3;f++)for(let k=1;k<=4;k++)await q.run('INSERT INTO sd3_rooms VALUES(?,?,?,?,?)',id+'-'+f+k,id,String(f*100+k),f,k%2?4:2)}
  for(let i=1;i<=18;i++){
    const uid=await addUser(q,{name:'Үлгі студент '+String(i).padStart(2,'0'),email:'sample'+i+'@smartdorm.test',password:randomBytes(16).toString('hex'),university:'Алматы университеті (үлгі)',course:1+i%4});
    const d='demo-dorm-'+(1+i%3),r=d+'-1'+(1+i%4),s=i<=9?'checked_in':i<=12?'approved':i<=15?'pending':'checked_out';
    const start='2026-09-01',end='2027-05-31',created='2026-08-'+String(10+i).padStart(2,'0')+'T10:00:00.000Z';
    await q.run('INSERT INTO sd3_applications VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',uuid(),uid,d,s==='pending'?null:r,s,start,end,'Үлгі өтініш','',created,created,s==='pending'?null:created,s==='checked_in'||s==='checked_out'?start:null,s==='checked_out'?'2026-11-30':null,1);
  }
  await q.run('INSERT INTO sd3_tickets VALUES(?,?,?,?,?,?,?,?)',uuid(),student,'Интернетке қосылу','Кампус желісіне қалай қосыламын?','open','',now(),now());
 })
}
await initDB();await seed();

async function getUser(q,req){
 const token=(req.headers.cookie||'').match(/(?:^|;\s*)sd_session=([a-f0-9]{64})(?:;|$)/)?.[1];
 if(!token)return null;
 return q.one('SELECT u.*,da.dorm_id AS scope_dorm, da.enabled AS account_state FROM sd3_sessions s JOIN sd3_users u ON u.id=s.user_id LEFT JOIN sd3_dorm_accounts da ON da.user_id=u.id WHERE s.token=? AND s.expires_at>? AND u.is_demo=? AND (da.enabled IS NULL OR da.enabled>0)',hash(token),now(),mode);
}
function cookie(t,age=604800){return 'sd_session='+t+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+age+(production?'; Secure':'')}
function userRequired(u,role){if(!u)fail(401,'Алдымен жүйеге кіріңіз.');if(role&&(u.role!==role||(role==='admin'&&u.scope_dorm)))fail(403,'Бұл әрекетке рұқсат жоқ.')}
function staffRequired(u,dormId){userRequired(u);if(u.role!=='admin'||(u.scope_dorm&&u.scope_dorm!==dormId))fail(403,'Бұл әрекетке рұқсат жоқ.')}
const loginAttempts=new Map(),assistantAttempts=new Map();
function rate(req,buckets=loginAttempts){const key=req.socket.remoteAddress||'unknown', t=Date.now();let x=buckets.get(key);if(!x||x.until<t)x={n:0,until:t+60000};if(++x.n>25)fail(429,'Тым көп сұраныс. 1 минуттан кейін қайталаңыз.');buckets.set(key,x);if(buckets.size>1000)for(const [k,v] of buckets)if(v.until<t)buckets.delete(k)}
async function login(q,req,b,res){
 rate(req);const e=email(b.email),p=requireText(b.password,1,128,'Құпиясөз');
 let u=await q.one('SELECT u.*,da.dorm_id AS scope_dorm,da.enabled AS account_state FROM sd3_users u LEFT JOIN sd3_dorm_accounts da ON da.user_id=u.id WHERE u.email=? AND u.is_demo=?',e,mode);
 // Legacy student accounts on PostgreSQL: import only after checking the old hash and block status.
 if(!u&&!demo&&dbType==='PostgreSQL'){
   const exists=await q.one("SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_name='users'");
   if(exists){
     const legacy=await q.one("SELECT u.*,s.university,s.course FROM users u LEFT JOIN student_profiles s ON s.user_id=u.id WHERE LOWER(u.email)=? AND u.role='student' AND COALESCE(u.is_blocked,FALSE)=FALSE",e);
     if(legacy&&await checkPassword(p,legacy.password_hash)){
       const id=uuid();await q.run('INSERT INTO sd3_users VALUES(?,?,?,?,?,?,?,?,?,?)',id,legacy.full_name,e,makePassword(p),'student',legacy.university||'',legacy.course||1,legacy.phone||'',now(),0);
       u=await q.one('SELECT * FROM sd3_users WHERE id=?',id);
     }
   }
 }
 if(!u||Number(u.account_state)===0&&u.scope_dorm||!(await checkPassword(p,u.password_hash)))fail(401,'Email немесе құпиясөз дұрыс емес.');
 const token=randomBytes(32).toString('hex');await q.run('DELETE FROM sd3_sessions WHERE expires_at<?',now());
 await q.run('INSERT INTO sd3_sessions VALUES(?,?,?)',hash(token),u.id,new Date(Date.now()+604800000).toISOString());
 res.setHeader('Set-Cookie',cookie(token));return clean(u);
}
async function appData(q,u){
 const allDorms=await dorms(q),scope=u.scope_dorm,admin=u.role==='admin',list=scope?allDorms.filter(d=>d.id===scope):allDorms;
 const apps=await q.rows(baseApp+' WHERE a.is_demo=?'+(scope?' AND a.dorm_id=?':admin?'':' AND a.user_id=?')+' ORDER BY a.created_at DESC',...(scope?[mode,scope]:admin?[mode]:[mode,u.id]));
 const tickets=scope?[]:await q.rows('SELECT t.*,u.name AS student_name FROM sd3_tickets t JOIN sd3_users u ON u.id=t.user_id WHERE u.is_demo=?'+(admin?'':' AND t.user_id=?')+' ORDER BY t.created_at DESC',...(admin?[mode]:[mode,u.id]));
 const payments=await q.rows('SELECT p.*,u.name AS student_name,d.name AS dorm_name FROM sd3_payments p JOIN sd3_users u ON u.id=p.user_id JOIN sd3_applications a ON a.id=p.application_id JOIN sd3_dorms d ON d.id=a.dorm_id WHERE u.is_demo=?'+(scope?' AND a.dorm_id=?':admin?'':' AND p.user_id=?')+' ORDER BY p.created_at DESC',...(scope?[mode,scope]:admin?[mode]:[mode,u.id]));
 const students=scope?await q.rows("SELECT DISTINCT u.id,u.name,u.email,u.university,u.course,u.created_at FROM sd3_users u JOIN sd3_applications a ON a.user_id=u.id WHERE a.dorm_id=? AND u.is_demo=? ORDER BY u.created_at DESC",scope,mode):admin?await q.rows("SELECT id,name,email,university,course,created_at FROM sd3_users WHERE role='student' AND is_demo=? ORDER BY created_at DESC",mode):[];
 const history=admin&&!scope?await q.rows('SELECT l.*,u.name AS actor_name FROM sd3_audit l JOIN sd3_users u ON u.id=l.actor WHERE u.is_demo=? ORDER BY l.created_at DESC LIMIT 30',mode):[];
 const accounts=admin&&!scope?await q.rows('SELECT da.dorm_id,da.enabled,u.email,u.name FROM sd3_dorm_accounts da JOIN sd3_users u ON u.id=da.user_id WHERE u.is_demo=? ORDER BY u.email',mode):[];
 return {user:clean(u),dorms:list,apps,tickets,payments,students,history,accounts,demo,dbType};
}
async function route(q,req,res,url,b){
 const p=url.pathname,m=req.method;const u=await getUser(q,req);
 if(m==='GET'&&p==='/api/health')return {ok:true,version:'3.2.0',database:dbType,demo};
 if(m==='GET'&&p==='/api/public')return {demo,dorms:(await dorms(q)).map(({rooms,...d})=>d),dbType};
 if(m==='GET'&&p==='/api/me')return {user:u?clean(u):null,demo};
 if(m==='POST'&&p==='/api/login')return {user:await login(q,req,b,res)};
 if(m==='POST'&&p==='/api/register'){
  rate(req);
  // The public diploma instance is hosted outside Kazakhstan. Accept only invented
  // codes explicitly invalid as national IDs. Never receive or retain real IINs.
  const demoIin=typeof b.iin==='string'?b.iin.trim():'';
  if(!/^000000[0-9]{6}$/.test(demoIin))fail(400,'Тек сынақ ЖСН: 000000 және 6 сан. Нақты ЖСН енгізбеңіз.');
  if(await q.one('SELECT user_id FROM sd3_iin_demo WHERE demo_code=?',demoIin))fail(409,'Бұл сынақ ЖСН тіркелген.');
  const e=email(b.email);if(e.endsWith('@smartdorm.test'))fail(400,'Логин резервтелген.');if(await q.one('SELECT id FROM sd3_users WHERE email=?',e))fail(409,'Бұл email тіркелген.');
  if(!demo&&dbType==='PostgreSQL'){
    const t=await q.one("SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_name='users'");
    if(t&&await q.one('SELECT id FROM users WHERE LOWER(email)=?',e))fail(409,'Email бұрын тіркелген. Жүйеге кіріңіз.');
  }
  const id=await addUser(q,{name:requireText(b.name,2,100,'Аты-жөні'),email:e,password:password(b.password),university:requireText(b.university,2,150,'Университет'),course:integer(b.course,1,6,'Курс'),phone:requireText(b.phone,7,30,'Телефон')});await q.run('INSERT INTO sd3_iin_demo VALUES(?,?)',id,demoIin);return {message:'Тіркелу аяқталды. Жүйеге кіріңіз.'}
 }
 if(m==='POST'&&p==='/api/logout'){
  const t=(req.headers.cookie||'').match(/sd_session=([a-f0-9]{64})/)?.[1];if(t)await q.run('DELETE FROM sd3_sessions WHERE token=?',hash(t));res.setHeader('Set-Cookie',cookie('',0));return {ok:true}
 }
 userRequired(u);
 if(m==='POST'&&p==='/api/password'){
  if(!u.scope_dorm)fail(403,'Бұл әрекетке рұқсат жоқ.');
  const next=password(b.password);if(await checkPassword(next,u.password_hash))fail(400,'Жаңа құпиясөз таңдаңыз.');
  await q.run('UPDATE sd3_users SET password_hash=? WHERE id=?',makePassword(next),u.id);
  await q.run('UPDATE sd3_dorm_accounts SET enabled=2 WHERE user_id=?',u.id);
  await q.run('DELETE FROM sd3_sessions WHERE user_id=?',u.id);res.setHeader('Set-Cookie',cookie('',0));return {ok:true};
 }
 if(Number(u.account_state)===1)fail(403,'Алдымен құпиясөзді ауыстырыңыз.');
 if(m==='POST'&&p==='/api/dorm-accounts/reset'){
  userRequired(u,'admin');const a=await q.one('SELECT da.*,u.email FROM sd3_dorm_accounts da JOIN sd3_users u ON u.id=da.user_id WHERE da.dorm_id=? AND u.is_demo=?',String(b.dormId),mode);if(!a)fail(404,'Аккаунт табылмады.');
  const temporaryPassword='SD!'+randomBytes(18).toString('base64url');
  await q.run('UPDATE sd3_users SET password_hash=? WHERE id=?',makePassword(temporaryPassword),a.user_id);
  await q.run('UPDATE sd3_dorm_accounts SET enabled=1 WHERE user_id=?',a.user_id);
  await q.run('DELETE FROM sd3_sessions WHERE user_id=?',a.user_id);
  await audit(q,u,'dorm_password_reset',a.dorm_id);
  return {login:a.email,temporaryPassword};
 }
 if(m==='GET'&&p==='/api/dashboard')return appData(q,u);
 if(m==='GET'&&p==='/api/ml'){userRequired(u,'admin');const year=integer(url.searchParams.get('year')||String(new Date().getFullYear()),2026,2030,'Жыл');return {year,forecast:forecast(year),model:modelInfo}}
 if(m==='POST'&&p==='/api/ml/stay'){userRequired(u,'admin');return {days:predictStay(integer(b.months,1,12,'Ай'),integer(b.course,1,6,'Курс'),integer(b.month,1,12,'Басталу айы')),source:'synthetic'}}
 if(m==='GET'&&p==='/api/dataset'){userRequired(u,'admin');const name=url.searchParams.get('type')==='stay'?'stay':'monthly';return {csv:csvData(name),name:'synthetic_'+name+'.csv'}}
 if(m==='POST'&&p==='/api/applications'){
   userRequired(u,'student');const dorm=await q.one('SELECT * FROM sd3_dorms WHERE id=? AND is_demo=?',String(b.dormId),mode);if(!dorm)fail(404,'Жатақхана табылмады.');
   if(await q.one('SELECT id FROM sd3_applications WHERE user_id=? AND status IN '+statusActive,u.id))fail(409,'Сізде белсенді өтініш бар.');
   const start=date(b.start,'Кіру күні'),end=date(b.end,'Шығу күні');if(start<today()||days(start,end)<1||days(start,end)>400)fail(400,'Кіру күні бүгіннен кейін, мерзім 1–400 күн болуы керек.');
   const id=uuid();await q.run('INSERT INTO sd3_applications VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',id,u.id,dorm.id,null,'pending',start,end,requireText(b.notes||' ',0,1000,'Ескертпе'),'',now(),now(),null,null,null,mode);await audit(q,u,'application_created',id);return {ok:true,id}
 }
 if(m==='POST'&&p==='/api/applications/action'){
   const a=await q.one('SELECT * FROM sd3_applications WHERE id=? AND is_demo=?',String(b.id),mode);if(!a)fail(404,'Өтініш табылмады.');
   const action=b.action;let next=null,room=a.room_id,decision=a.decided_at,ci=a.check_in,co=a.check_out,note=a.decision_note;
   if(action==='cancel'){if(u.role!=='student'||a.user_id!==u.id)fail(403,'Рұқсат жоқ.');if(!['pending','approved'].includes(a.status))fail(409,'Өтінішті кері қайтаруға болмайды.');next='cancelled';decision=now();}
   else{
    staffRequired(u,a.dorm_id);
    if(action==='approve'&&a.status==='pending'){
      const r=await q.one('SELECT * FROM sd3_rooms WHERE id=? AND dorm_id=?',String(b.roomId),a.dorm_id);if(!r)fail(400,'Дұрыс бөлмені таңдаңыз.');
      const occupied=Number((await q.one("SELECT COUNT(*) AS n FROM sd3_applications WHERE room_id=? AND status IN ('approved','checked_in')",r.id)).n);
      if(occupied>=r.capacity)fail(409,'Бөлмеде бос орын жоқ.');next='approved';room=r.id;decision=now();
    }else if(action==='reject'&&a.status==='pending'){next='rejected';note=requireText(b.note,2,500,'Себеп');decision=now()}
    else if(action==='checkin'&&a.status==='approved'){next='checked_in';ci=today()}
    else if(action==='checkout'&&a.status==='checked_in'){next='checked_out';co=today()}
    else fail(409,'Бұл күйде әрекет жасауға болмайды.');
   }
   await q.run('UPDATE sd3_applications SET status=?,room_id=?,decision_note=?,decided_at=?,check_in=?,check_out=?,updated_at=? WHERE id=?',next,room,note,decision,ci,co,now(),a.id);await audit(q,u,'application_'+action,a.id);return {ok:true}
 }
 if(m==='POST'&&p==='/api/dorms'){
   userRequired(u,'admin');const id=uuid();await q.run('INSERT INTO sd3_dorms VALUES(?,?,?,?,?,?,?)',id,requireText(b.name,2,100,'Атауы'),requireText(b.university,2,150,'Университет'),requireText(b.address,3,200,'Мекенжай'),integer(b.fee,0,1000000,'Бағасы'),mode,now());await ensureDormAccount(q,id,'dorm.'+id+'@smartdorm.test',requireText(b.name,2,100,'Атауы'));await audit(q,u,'dorm_created',id);return {id}
 }
 if(m==='POST'&&p==='/api/rooms'){
   staffRequired(u,String(b.dormId));const d=await q.one('SELECT * FROM sd3_dorms WHERE id=? AND is_demo=?',String(b.dormId),mode);if(!d)fail(404,'Жатақхана жоқ.');const n=requireText(b.number,1,20,'Бөлме');if(await q.one('SELECT id FROM sd3_rooms WHERE dorm_id=? AND number=?',d.id,n))fail(409,'Бөлме бұрын қосылған.');const id=uuid();await q.run('INSERT INTO sd3_rooms VALUES(?,?,?,?,?)',id,d.id,n,integer(b.floor,0,30,'Қабат'),integer(b.capacity,1,12,'Орын саны'));await audit(q,u,'room_created',id);return {id}
 }
 if(m==='POST'&&p==='/api/tickets'){
   userRequired(u,'student');const id=uuid();await q.run('INSERT INTO sd3_tickets VALUES(?,?,?,?,?,?,?,?)',id,u.id,requireText(b.title,3,100,'Тақырып'),requireText(b.description,5,1500,'Сипаттама'),'open','',now(),now());await audit(q,u,'ticket_created',id);return {id}
 }
 if(m==='POST'&&p==='/api/tickets/action'){
   userRequired(u,'admin');const t=await q.one('SELECT t.* FROM sd3_tickets t JOIN sd3_users u ON u.id=t.user_id WHERE t.id=? AND u.is_demo=?',String(b.id),mode);if(!t)fail(404,'Сұраныс табылмады.');if(!['open','in_progress','closed'].includes(b.status))fail(400,'Күй қате.');await q.run('UPDATE sd3_tickets SET status=?,reply=?,updated_at=? WHERE id=?',b.status,requireText(b.reply||' ',0,1000,'Жауап'),now(),t.id);await audit(q,u,'ticket_updated',t.id);return {ok:true}
 }
 if(m==='POST'&&p==='/api/payments'){
   const a=await q.one("SELECT * FROM sd3_applications WHERE id=? AND is_demo=? AND status IN ('checked_in','checked_out')",String(b.appId),mode);if(!a)fail(400,'Орналасу жазбасын таңдаңыз.');staffRequired(u,a.dorm_id);
   const period=requireText(b.period,7,7,'Ай');if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(period))fail(400,'Ай дұрыс емес.');
   if(await q.one('SELECT id FROM sd3_payments WHERE application_id=? AND period=?',a.id,period))fail(409,'Бұл айға төлем тіркелген.');
   const id=uuid();await q.run('INSERT INTO sd3_payments VALUES(?,?,?,?,?,?,?)',id,a.user_id,a.id,integer(b.amount,1,10000000,'Сома'),period,requireText(b.method,2,50,'Төлем тәсілі'),now());await audit(q,u,'payment_recorded',id);return {id}
 }
 fail(404,'Мұндай сұраныс жоқ.');
}
async function body(req){
 if(!['POST','PUT','PATCH'].includes(req.method))return {};
 if(!(req.headers['content-type']||'').startsWith('application/json'))fail(415,'JSON сұраныс қажет.');
 if(req.headers['sec-fetch-site']==='cross-site')fail(403,'Сыртқы сұраныс қабылданбайды.');
 if(req.headers.origin){const host=(req.headers['x-forwarded-host']||req.headers.host);if(new URL(req.headers.origin).host!==host)fail(403,'Origin сәйкес емес.')}
 let s='';for await(const chunk of req){s+=chunk;if(s.length>16000)fail(413,'Сұраныс тым үлкен.')}
 try{const b=JSON.parse(s||'{}');if(!b||typeof b!=='object'||Array.isArray(b))fail(400,'JSON нысаны қажет.');return b}catch(e){fail(400,'JSON форматы қате.')}
}
const files={'/map.js':'map.js','/guide.js':'guide.js','/':'index.html','/index.html':'index.html','/app.js':'app.js','/styles.css':'styles.css','/i18n.js':'i18n.js','/favicon.svg':'favicon.svg'};
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{
 res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');res.setHeader('X-Frame-Options','DENY');res.setHeader('Permissions-Policy','geolocation=(self)');res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://tile.openstreetmap.org; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
 try{
  const url=new URL(req.url,'http://localhost');
  if(url.pathname.startsWith('/api/')){
   res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store');
   const b=await body(req);
   if(req.method==='POST'&&url.pathname==='/api/assistant'){
    rate(req,assistantAttempts);requireText(b.question,1,500,'Сұрақ');
    const answer=await transaction(async q=>answerQuestion(b,await dorms(q)));
    res.end(JSON.stringify(await maybeEnhance(answer,b.language)));return;
   }
   const result=await transaction(q=>route(q,req,res,url,b));res.end(JSON.stringify(result));return
  }
  if(req.method!=='GET'&&req.method!=='HEAD')fail(405,'Method not allowed.');
  const file=files[url.pathname];if(!file)fail(404,'Бет табылмады.');
  res.setHeader('Content-Type',mime[file.slice(file.lastIndexOf('.'))]);res.setHeader('Cache-Control','no-cache');res.end(req.method==='HEAD'?undefined:readFileSync(resolve(root,file)));
 }catch(e){
  if(!e.code||typeof e.code!=='number')console.error('Request failed:', e.code||e.name);
  res.statusCode=typeof e.code==='number'?e.code:500;res.setHeader('Content-Type','application/json; charset=utf-8');res.end(JSON.stringify({message:res.statusCode===500?'Сервер қатесі. Қайталап көріңіз.':e.message}));
 }
});
server.listen(PORT,'0.0.0.0',()=>console.log('SmartDorm v3 http://localhost:'+PORT+' | '+dbType+' | '+(demo?'DEMO':'PRODUCTION')));
