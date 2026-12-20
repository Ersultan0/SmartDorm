// Public university directories, checked 2026-12-21. These are independent
// directory entries, not a claim of institutional participation in SmartDorm.
// No guessed room inventories, live availability, or rates.
const rows=[];
const institutions={
 kaznu:['Әл-Фараби атындағы ҚазҰУ','КазНУ имени аль-Фараби','Al-Farabi Kazakh National University','https://farabi.university/students/hostel'],
 satbayev:['Satbayev University','Satbayev University','Satbayev University','https://dormitory.satbayev.university/'],
 kaznmu:['С. Д. Асфендияров атындағы ҚазҰМУ','КазНМУ имени С. Д. Асфендиярова','Asfendiyarov Kazakh National Medical University','https://kaznmu.edu.kz/en/our-dormitories/'],
 kaznaru:['Қазақ ұлттық аграрлық зерттеу университеті','Казахский национальный аграрный исследовательский университет','Kazakh National Agrarian Research University','https://www.kaznaru.edu.kz/en/applicants/house-students'],
 abai:['Абай атындағы ҚазҰПУ','КазНПУ имени Абая','Abai Kazakh National Pedagogical University','https://abaiuniversity.edu.kz/ru/7651/notice/'],
 qyzpu:['Қазақ ұлттық қыздар педагогикалық университеті','Казахский национальный женский педагогический университет','Kazakh National Women’s Teacher Training University','https://qyzpu.edu.kz/ru/obshchezhitiya'],
 knc:['Құрманғазы атындағы Қазақ ұлттық консерваториясы','Казахская национальная консерватория имени Курмангазы','Kurmangazy Kazakh National Conservatory','https://www.conservatoire.edu.kz/upload/09-2025/putivoditel-2025-2026rus#page=26']
};
const unknown=['Мекенжайын ЖОО-дан нақтылаңыз','Адрес уточняйте в вузе','Confirm address with the university'];
const loc=(kk,ru,en)=>['Алматы, '+kk,'Алматы, '+ru,'Almaty, '+en];
export function addPublic(uni,key,name,address=unknown,fee=null,note=null){
 const [kk,ru,en,source]=institutions[uni];
 rows.push({id:'public-'+uni+'-'+key,login:uni+'.'+key+'@smartdorm.test',name,university:[kk,ru,en],address,fee,source,note});
}
const dorm=n=>['№'+n+' жатақхана','Общежитие №'+n,'Dormitory No. '+n];
const house=n=>['№'+n+' студенттер үйі','Дом студентов №'+n,'Student Residence No. '+n];
const campus=loc('ҚазҰУ кампусы (нақты корпусты нақтылаңыз)','кампус КазНУ (уточните корпус)','KazNU campus (confirm building)');
for(const n of [1,4,5,6,7,8,9,10,13,14,15,16,17,18])addPublic('kaznu',n,dorm(n),n===15?loc('Әл-Фараби даңғылы, 71/15','пр. Аль-Фараби, 71/15','71/15 Al-Farabi Ave.'):campus);
addPublic('kaznu','scientists',['Жас ғалымдар үйі','Дом молодых учёных','Young Researchers Residence'],unknown);
for(const n of [1,2,3,4])addPublic('satbayev',n,house(n),loc('Сәтбаев көшесі, 22В','ул. Сатпаева, 22В','22V Satbayev St.'),20000);
addPublic('satbayev',5,house(5),loc('Төле би көшесі, 124','ул. Толе би, 124','124 Tole Bi St.'),60000,['Ресми портал: жөндеуде','По порталу: на ремонте','Official portal: under renovation']);
addPublic('satbayev',6,house(6),loc('Ладыгин көшесі, 34','ул. Ладыгина, 34','34 Ladygin St.'),32500);
addPublic('satbayev','dos',['Дос-Мұқасан ұясы','Дос-Мұқасан ұясы','Dos-Mukasan Residence'],loc('Сәтбаев көшесі, 22Б','ул. Сатпаева, 22Б','22B Satbayev St.'),23000);
addPublic('satbayev','scientists',['Жас ғалымдар үйі','Дом молодых учёных','Young Researchers Residence'],loc('Байтұрсынов көшесі, 147Б','ул. Байтурсынова, 147Б','147B Baitursynov St.'));
const med=[['Құрманғазы көшесі, 119','ул. Курмангазы, 119','119 Kurmangazy St.'],['Ә. Шәріпов көшесі, 112','ул. Шарипова, 112','112 Sharipov St.'],['Ә. Шәріпов көшесі, 110','ул. Шарипова, 110','110 Sharipov St.'],['Шевченко көшесі, 128','ул. Шевченко, 128','128 Shevchenko St.'],['Шевченко көшесі, 128','ул. Шевченко, 128','128 Shevchenko St.'],['Шағабутдинов көшесі, 140','ул. Шагабутдинова, 140','140 Shagabutdinov St.'],['Шағабутдинов көшесі, 140','ул. Шагабутдинова, 140','140 Shagabutdinov St.'],['Құрманғазы көшесі, 113А','ул. Курмангазы, 113А','113A Kurmangazy St.'],['Радостовец көшесі, 74','ул. Радостовца, 74','74 Radostovets St.']];
med.forEach((a,i)=>addPublic('kaznmu',i+1,dorm(i+1),loc(...a)));
const agr=[ [1,'Болашақ','Болашак','Bolashak',loc('Абай даңғылы, 8','пр. Абая, 8','8 Abai Ave.')],[2,'Жас Орда','Жас Орда','Zhas Orda',loc('Абай даңғылы, 8','пр. Абая, 8','8 Abai Ave.')],[3,'Шаңырақ','Шанырак','Shanyrak',loc('Абай даңғылы, 8','пр. Абая, 8','8 Abai Ave.')],[4,'Жас ғалымдар үйі','Дом молодых учёных','Young Researchers Residence',loc('Наурызбай батыр көшесі, 125','ул. Наурызбай батыра, 125','125 Nauryzbay Batyr St.')],[5,'Жалын','Жалын','Zhalyn',loc('Сәтбаев көшесі, 5Б','ул. Сатпаева, 5Б','5B Satbayev St.')],[6,'Ақбұлақ','Акбулак','Akbulak',loc('Сейфуллин даңғылы, 540','пр. Сейфуллина, 540','540 Seifullin Ave.')],[9,'Ақбота','Акбота','Akbota',loc('Абай даңғылы, 28','пр. Абая, 28','28 Abai Ave.')],[10,'Ақ қайың','Ак кайын','Ak Kaiyn',loc('Сейфуллин даңғылы, 542','пр. Сейфуллина, 542','542 Seifullin Ave.')]];
for(const [n,k,r,e,a] of agr)addPublic('kaznaru',n,['№'+n+' '+k,'№'+n+' '+r,'No. '+n+' '+e],a);
for(const [n,...a] of [[1,'Төле би көшесі, 35','ул. Толе би, 35','35 Tole Bi St.'],[2,'Қонаев көшесі, 82','ул. Кунаева, 82','82 Kunaev St.'],[3,'Қазыбек би көшесі, 34','ул. Казыбек би, 34','34 Kazybek Bi St.'],[5,'Абай даңғылы, 56В','пр. Абая, 56В','56V Abai Ave.'],[8,'Уәлиханов көшесі, 61','ул. Валиханова, 61','61 Valikhanov St.']])addPublic('abai',n,dorm(n),loc(...a));
for(let n=1;n<=7;n++)addPublic('qyzpu',n,house(n),unknown);
addPublic('knc','main',['Студенттер жатақханасы','Студенческое общежитие','Student Dormitory'],loc('Абай даңғылы, 56','пр. Абая, 56','56 Abai Ave.'));
export const catalog=rows;

// Non-state accommodation directory. No implied affiliation or live inventory.
const privateUnknown=['Мекенжайын оператордан нақтылаңыз','Адрес уточняйте у оператора','Confirm address with the operator'];
const city='https://rsk.almaty.kz/ru/news/44738';
const independent=['Жекеменшік жатақхана','Частное общежитие','Private dormitory'];
const cityNote=['Қаланың 09.10.2026 хабарламасы; ағымдағы бос орындар белгісіз','Сообщение города от 09.10.2026; текущие места неизвестны','City notice of 2026-10-09; current vacancies unknown'];
const addPrivate=(key,name,address=privateUnknown,source=city,note=cityNote,university=independent)=>rows.push({id:'private-'+key,login:'private.'+key+'@smartdorm.test',name:Array.isArray(name)?name:[name,name,name],university,address,fee:null,source,note,ownership:'private'});
addPrivate('mango','Mango Residence');
addPrivate('anu','ANU Group');
addPrivate('royal','Royal House');
addPrivate('maer','Maer Trade / Dorm 32',privateUnknown,city,cityNote);
addPrivate('makeeva',['ИП Макеева жатақханасы','Общежитие ИП Макеева','Makeeva dormitory']);
addPrivate('jastar','Jastar Apartments',loc('Сәтбаев көшесі, 7А','ул. Сатпаева, 7А','7A Satbayev St.'),'https://dku.kz/ru/statya/informaciyu-po-zaseleniyu-v-obshchezhitie-jastar-apartment-26s',null);
addPrivate('meta','Student House',loc('Төле би көшесі, 106','ул. Толе би, 106','106 Tole Bi St.'),'https://meta.edu.kz/ru/student-house',null,['META University','META University','META University']);
addPrivate('point','Student Point',loc('Әбіш Кекілбайұлы көшесі, 28/2','ул. Абиша Кекилбайулы, 28/2','28/2 Abish Kekilbayuly St.'),'https://almau.edu.kz/ru/obshhezhitie/',null);
addPrivate('nurzhuman',['Студенттер үйі (НұрЖұман)','Дом студентов (НурЖуман)','Student House (NurZhuman)'],loc('Жандосов көшесі, 60','ул. Жандосова, 60','60 Zhandosov St.'),'https://dom.intermath-school.kz/public/contacts',null);
addPrivate('kau',['ҚАУ / №1 студенттер үйі','КАУ / Дом студентов №1','KAU / Student House No. 1'],loc('Торайғыров көшесі, 33/1','ул. Торайгырова, 33/1','33/1 Toraigyrov St.'),'https://kau.edu.kz/doma-studentov/',null,['Қазақ-Америка университеті','Казахско-Американский университет','Kazakh-American University']);

// Coordinates of published street addresses, rounded to ~10m. Nearby
// campus/address reference points are marked approximate, never exact.
const points={
 'satbayev-5':[43.2526,76.9194],'satbayev-6':[43.2060,76.8722],
 'satbayev-dos':[43.2373,76.9331],'satbayev-scientists':[43.2328,76.9312],
 'kaznmu-1':[43.2433,76.9239],'kaznmu-2':[43.2441,76.9238,'approximate'],'kaznmu-3':[43.2441,76.9238],
 'kaznmu-4':[43.2444,76.9244],'kaznmu-5':[43.2444,76.9244],'kaznmu-6':[43.2441,76.9221],'kaznmu-7':[43.2441,76.9221],
 'kaznmu-8':[43.2438,76.9251],
 'kaznaru-1':[43.2419,76.9519,'approximate'],'kaznaru-2':[43.2419,76.9519,'approximate'],'kaznaru-3':[43.2419,76.9519,'approximate'],
 'kaznaru-4':[43.2387,76.9380],'kaznaru-5':[43.2396,76.9536,'approximate'],'kaznaru-6':[43.2407,76.9349,'approximate'],
 'kaznaru-9':[43.2410,76.9368],
 'abai-1':[43.2556,76.9510],'abai-2':[43.2561,76.9506],'abai-3':[43.2568,76.9526,'approximate'],'abai-5':[43.2381,76.9106],
 'knc-main':[43.2396,76.9104],
 'private-jastar':[43.2382,76.9364],'private-meta':[43.2530,76.9229],'private-nurzhuman':[43.2298,76.8957],
 'private-kau':[43.2023,76.8709,'approximate']
};
for(const d of rows){
 d.ownership??='public';
 let p=points[d.id.replace(/^public-/,'')];
 if(d.id.startsWith('public-kaznu-')&&!d.id.endsWith('scientists'))p=[43.2252,76.9206,'approximate'];
 if(/^public-satbayev-[1-4]$/.test(d.id))p=[43.2358,76.9343,'approximate'];
 if(p)d.location={lat:p[0],lon:p[1],precision:p[2]||'address'};
}
