// Deterministic, database-grounded conversational recommendation engine.
// No question logs, external requests, or personal data in free mode.
const dict=(a,b,c)=>[a,b,c];
const texts={
 privacy:dict('ЖСН, телефон, email немесе құпиясөз жібермеңіз. Жатақхана туралы сұрақты жеке мәліметсіз жазыңыз.','Не отправляйте ИИН, телефон, email или пароль. Задайте вопрос об общежитии без персональных данных.','Do not send an IIN, phone, email, or password. Ask about housing without personal details.'),
 apply:dict('Өтініш беру: 1) SmartDorm-да сынақ аккаунтын тіркеңіз. 2) «Жатақханалар» бөлімінен жатақхананы таңдаңыз. 3) «Өтініш беру» түймесін басып, кіру және шығу күндерін жазыңыз. 4) Жіберіңіз және «Өтініштерім» бөлімінен күйін бақылаңыз. Бір уақытта бір белсенді өтінішке рұқсат беріледі. Бұл дипломдық прототип; нақты орналасу үшін ресми дереккөзге хабарласыңыз.','Подача заявки: 1) Создайте тестовый аккаунт SmartDorm. 2) Выберите общежитие. 3) Нажмите «Подать заявку» и укажите даты заезда и выезда. 4) Отправьте заявку и следите за статусом в разделе «Мои заявки». Допускается одна активная заявка. Это дипломный прототип; для реального заселения обратитесь к официальному источнику.','To apply: 1) Create a test SmartDorm account. 2) Select a dormitory. 3) Click Apply and enter move-in and move-out dates. 4) Submit and track the status in My applications. One active application is allowed. This is a thesis prototype; contact the official source for real accommodation.'),
 status:dict('Жеке кабинеттегі «Өтініштерім» бөлімін ашыңыз. Қаралуда — менеджер әлі шешім қабылдамаған; қабылданды — бөлме бөлінген; орналасқан — кіргізілген; бас тартылды — себебін толық мәліметтен қараңыз.','Откройте «Мои заявки». На рассмотрении — решение ещё не принято; принята — выделена комната; заселён — оформлен заезд; отклонена — причина в деталях.','Open My applications. Pending means no decision yet; approved means a room is assigned; checked in means arrival is recorded; rejected means the reason is available in details.'),
 nearest:dict('Картадағы «Маған жақын» батырмасын басыңыз немесе бастапқы нүктені картадан белгілеңіз. Телефон рұқсат берсе, жүйе расталған мекенжайлар бойынша түзу сызықпен қашықтықты есептейді. Жол қашықтығы бөлек болуы мүмкін.','Нажмите «Рядом со мной» на карте или задайте начальную точку. С разрешения телефона система рассчитает расстояние по прямой до известных адресов. Длина маршрута может отличаться.','Choose Near me on the map or select a starting point. With your permission, the phone calculates straight-line distance to known addresses. Travel distance may differ.'),
 help:dict('Жатақхана атауын, университетті, бюджетті немесе қалаған кіру уақытын жазыңыз. Мысалы: «ҚазҰУ-да бос орын бар ма?», «50 мыңға дейін жеке жатақхана», «Қашан босайды?», «Өтінішті қалай беремін?».','Напишите название общежития, вуз, бюджет или дату заезда. Например: «Есть места в КазНУ?», «Частное до 50 тысяч», «Когда освободятся места?», «Как подать заявку?».','Enter a dorm name, university, budget or move-in date. Try: “Any places at KazNU?”, “Private under 50,000”, “When will a bed free up?”, “How do I apply?”'),
 none:dict('Осы шарттарға сәйкес расталған нәтиже табылмады. Мүмкін болса, басқа университетті, бағаны немесе жатақхана түрін таңдаңыз.','Подтверждённых результатов по условиям нет. Попробуйте другой вуз, цену или тип общежития.','No confirmed results match those conditions. Try another university, price, or accommodation type.'),
 unknown:dict('Жүйеде бөлме дерегі жоқ, сондықтан бос орын саны белгісіз.','В системе нет данных о комнатах, поэтому число свободных мест неизвестно.','There are no room records in the system, so vacancies are unknown.'),
 noschedule:dict('Жоспарланған шығу күні тіркелмеген; нақты күнді жатақхана әкімшілігінен сұраңыз.','Планируемые даты выезда не зарегистрированы; уточните дату у администрации.','No planned checkout is registered; ask the dormitory administration for the date.'),
 caveat:dict('Бұл — тек SmartDorm базасының дерегі. Жоспарланған шығу орынның нақты босауына кепілдік бермейді. Ресми дереккөзден нақтылаңыз.','Это данные только базы SmartDorm. Запланированный выезд не гарантирует освобождение места. Уточните у официального источника.','These are SmartDorm records only. Scheduled checkouts do not guarantee a vacancy. Confirm with the official source.'),
 list:dict('Сұрағыңызға сәйкес жатақханалар:','Общежития по вашему запросу:','Dormitories matching your request:'),
 date:dict('Көрсетілген күнге дейін жоспарланған шығулар:','Запланированные выезды до указанной даты:','Planned checkouts by the specified date:'),
 nofee:dict('Бюджетке бағасы жарияланған жатақханалар ғана алынды; белгісіз бағалар есептелмеді.','В бюджетную выборку вошли только общежития с опубликованной ценой; неизвестные цены не учтены.','Budget matches include only dormitories with published prices; unknown prices were excluded.'),
 follow:dict('Көрсетілген жатақхананың бағасы, мекенжайы, бос орны немесе шығу күні туралы тағы сұрай аласыз.','Теперь можно спросить об адресе, цене, местах или дате выезда выбранного общежития.','You can now ask about the selected dorm’s address, price, beds or checkout dates.'),
 scope:dict('Жатақхана туралы сұрақтарға көмектесе аламын. Басқа тақырыптарды қолдамаймын.','Помогаю с вопросами об общежитиях. Другие темы не поддерживаются.','I can help with dormitory questions; other topics are outside my scope.')
};
const normalized=s=>String(s??'').toLowerCase().normalize('NFKC').replace(/[ё]/g,'е').replace(/\s+/g,' ').trim();
const match=(s,re)=>re.test(s);
const aliases=[
 [/қазұу|казну|kaznu|farabi|фараби/u,'kaznu'],[/satbayev|satpaev|сатпаев|сәтбаев|қазұту|казнту/u,'satbayev'],[/қазұму|казнму|kaznmu|asfendiyar|асфендияров/u,'kaznmu'],[/қазнару|казнау|казнару|kaznaru|аграр/u,'kaznaru'],[/қазұпу|казнпу|abai|абай|педагог/u,'abai'],[/қызпу|қыздар|женский|women.s|qyzpu/u,'qyzpu'],[/консерватор|conservatory|құрманғазы/u,'knc'],[/jastar|жастар апарт/u,'private-jastar'],[/mango|манго/u,'private-mango'],[/anu group|ану груп/u,'private-anu'],[/royal|роял/u,'private-royal'],[/maer|маер|dorm 32/u,'private-maer'],[/makeeva|макеева/u,'private-makeeva'],[/student point|студент поинт/u,'private-point'],[/student house|meta|мета/u,'private-meta'],[/нұржұман|нуржуман|nurzhuman/u,'private-nurzhuman'],[/қазақ-америка|казахско-американ|\bkau\b/u,'private-kau']
];
export function answerQuestion(b,all){
 const l=['kk','ru','en'].includes(b.language)?b.language:'kk',i=['kk','ru','en'].indexOf(l), T=k=>texts[k][i], v=(a,f)=>a?.[i]??f;
 const q=normalized(b.question);
 const requestedDate=q.match(/\b20\d{2}-\d{2}-\d{2}\b/)?.[0];
 const until=requestedDate&&!Number.isNaN(Date.parse(requestedDate))&&new Date(requestedDate).toISOString().slice(0,10)===requestedDate?requestedDate:null;
 const result=(answer,dormIds=[],intent='help',context={})=>({answer,dormIds,context,engine:'database',intent});
 if(/\b\d{12}\b|\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b|(?:\+?7|8)[\s(]*\d{3}[\s)\-]*\d{3}[\s\-]*\d{2}[\s\-]*\d{2}|password\s*[:=]|пароль\s*[:=]/iu.test(q))return result(T('privacy'),[],'privacy');
 const apply=match(q,/өтініш|отиниш|тіркел|заявк|подать|apply|application|register/u);
 const status=match(q,/статус|мәртеб|күйі|қарал|track|status|rejected|бас тарт/u);
 const nearest=match(q,/жақын|жакын|рядом|ближайш|near|closest|карт|map|distance|қашық/u);
 const vacancy=match(q,/бос|орын|свобод|мест[ао]?|vacan|availab|bed[s]?\b|occupan/u);
 const release=Boolean(until)||match(q,/қашан|кашан|когда|освобод|выезд|checkout|check.out|move.out|when|босай|шығу|шыг/u);
 const price=match(q,/баға|бага|тұрады|турады|теңге|тенге|₸|стоимост|цен[ауы]|бюджет|budget|price|cheap|арзан|дешев|\bunder\b|\bkzt\b|\bдо\s*\d/u);
 const addr=match(q,/мекенжай|адрес|address|где|қайда|where/u);
 const privateOnly=match(q,/жеке|жекеменшік|частн|private|часн/u), publicOnly=match(q,/мемлекетт|государств|\bpublic\b/u);
 const university=aliases.find(([re])=>re.test(q))?.[1];
 const num=q.match(/(?:№|номер|no\.?|жатақхана|общежитие|dorm(?:itory)?)\s*(\d{1,2})(?!\d)/u)?.[1]??q.match(/\b(\d{1,2})\s*[-–]?\s*(?:жатақхана|жатахана|общежитие|dorm(?:itory)?)/u)?.[1];
 const explicit=all.find(d=>d.id===b.dormId)?.id;
 const previous=all.find(d=>d.id===b.context?.dormId)?.id;
 const priorUni=typeof b.context?.university==='string'&&aliases.some(a=>a[1]===b.context.university)?b.context.university:null;
 const own=privateOnly?'private':publicOnly?'public':(!university&&!explicit&&!previous&&['public','private'].includes(b.context?.ownership)?b.context.ownership:null);
 const amount=q.match(/(\d{1,3}(?:[\s.,]\d{3})+|\d{4,6}|\d{1,3})\s*(мың|мын|тыс(?:яч)?|k\b|теңге|тенге|₸|kzt)?/iu);
 let budget=null;
 if(amount&&(price||amount[2])){const n=Number(amount[1].replace(/[\s.,]/g,''));if(Number.isFinite(n))budget=Math.min(1000000,n*(/мың|мын|тыс|^k$/iu.test(amount[2]||'')?1000:1));if(budget<1000)budget=null}
 const specific=explicit||(university||num||own?null:previous);
 let uni=university||(!specific&&!own&&(num||vacancy||release||price||addr)?priorUni:null);
 const context={...(specific?{dormId:specific}:{}),...(uni?{university:uni}:{}),...(own?{ownership:own}:{})};
 if(status&&apply)return result(T('status'),[],'status',context);
 if(apply&&!vacancy&&!price&&!addr&&!nearest&&(!release||/қашан.*өтініш|когда.*заявк|when.*apply/u.test(q)))return result(T('apply'),specific?[specific]:[],'apply',context);
 if(nearest)return result(T('nearest'),[],'nearest',context);
 const search=Boolean(university||num||specific||own||vacancy||release||price||addr||nearest||budget);
 if(!search)return result(T('help'),[],'help');
 let ds=all.filter(d=>(!specific||d.id===specific)&&(!uni||d.id.startsWith(uni.startsWith('private-')?uni:'public-'+uni+'-'))&&(!num||d.id.endsWith('-'+num))&&(!own||d.catalog?.ownership===own));
 if(budget!==null)ds=ds.filter(d=>(d.catalog?d.catalog.fee!==null:d.monthly_fee>0)&&Number(d.monthly_fee)<=budget);
 // Rank confirmed available beds before unknown inventory; for release requests
 // rank known checkout dates first. An unknown is never represented as zero.
 ds.sort((a,b)=>release?((a.releases?.[0]?.date||'9999').localeCompare(b.releases?.[0]?.date||'9999')||b.free-a.free):((b.capacity&&b.free>0?2:!b.capacity?1:0)-(a.capacity&&a.free>0?2:!a.capacity?1:0)||b.free-a.free));
 if(price&&!release)ds.sort((a,b)=>(a.catalog?.fee===null?Infinity:a.monthly_fee)-(b.catalog?.fee===null?Infinity:b.monthly_fee));
 if(!ds.length)return result(T('none')+(budget!==null?' '+T('nofee'):''),[],'search',context);
 const total=ds.length;ds=ds.slice(0,5);
 const lines=ds.map(d=>{
  const title=v(d.catalog?.name,d.name)+' · '+v(d.catalog?.university,d.university);
  const fee=d.catalog?.fee===null||(!d.catalog&&!d.monthly_fee)?dict('бағасы белгісіз','цена неизвестна','price unknown')[i]:Number(d.monthly_fee).toLocaleString(l)+' ₸/'+dict('ай','мес','month')[i];
  const beds=!d.capacity?T('unknown'):dict('Базада бос: ','Свободно по базе: ','Free in database: ')[i]+Math.max(0,d.free)+' / '+d.capacity;
  const dates=(d.releases||[]).filter(r=>!until||r.date<=until).slice(0,3).map(r=>r.date+' — '+r.count+' '+dict('жоспарланған шығу','план. выездов','planned checkout(s)')[i]);
  const schedule=release?'\n'+(dates.length?(until?T('date')+' ':'')+dates.join('; '):until&&d.releases?.length?dict('Көрсетілген күнге дейін жоспарланған шығу жоқ.','До указанной даты выезды не запланированы.','No planned checkouts by the specified date.')[i]:T('noschedule')):'';
  return title+'\n'+v(d.catalog?.address,d.address)+' · '+fee+'\n'+beds+schedule;
 });
 const next=ds.length===1?{...context,dormId:ds[0].id}:context;
 return result(T('list')+(total>5?' ('+dict('алғашқы','первые','first')[i]+' 5 / '+total+')':'')+'\n\n'+lines.join('\n\n')+'\n\n'+(budget!==null?T('nofee')+'\n':'')+T('caveat')+(ds.length===1?'\n'+T('follow'):''),ds.map(d=>d.id),release?'release':'search',next);
}
// Optional opt-in server-side integration. OFF unless the owner explicitly sets
// both env values. Only a predefined guidance response (not the user prompt,
// location, account data, application data or dorm names) can be sent to API.
// Database facts always remain deterministic and unchanged.
export async function maybeEnhance(a,language){
 if(!process.env.OPENAI_API_KEY||!process.env.OPENAI_MODEL||process.env.ENABLE_CLOUD_GUIDE!=='1'||!['apply','status','nearest','help'].includes(a.intent))return a;
 try{
  const r=await fetch('https://api.openai.com/v1/responses',{method:'POST',headers:{Authorization:'Bearer '+process.env.OPENAI_API_KEY,'Content-Type':'application/json'},signal:AbortSignal.timeout(5000),body:JSON.stringify({model:process.env.OPENAI_MODEL,store:false,max_output_tokens:500,instructions:'Rewrite the supplied fixed SmartDorm prototype guidance concisely in '+({kk:'Kazakh',ru:'Russian',en:'English'}[language]||'Kazakh')+'. Do not add facts, dates, guarantees, or requirements. Preserve that the system is a thesis prototype.',input:a.answer})});
  if(!r.ok)return a;const d=await r.json();const text=d.output?.flatMap(x=>x.type==='message'?x.content||[]:[]).filter(c=>c.type==='output_text').map(c=>c.text).join('\n');
  return text?{...a,answer:text,engine:'api-guide'}:a;
 }catch{return a}
}
