# SmartDorm v3 — Алматы

Студенттік жатақханаларды басқаруға арналған веб-жүйе. Бұл нұсқа өтініш жіберу, қолмен қабылдау, бөлме брондау, қоныстану/шығу, қызмет көрсету сұранысы, төлем есебі және ML зерттеуін бір жүйеге біріктіреді.

## Жергілікті іске қосу (Windows / VS Code)

Node.js 22.13+ немесе 24 LTS орнатыңыз. Жоба бумасын ашып, PowerShell терминалында:

```powershell
npm.cmd run dev
```

Сайт: http://localhost:4000. Жергілікті режимде npm install міндетті емес: сервер Node.js ішкі HTTP, SQLite және crypto модульдерін қолданады. SQLite деректері `data/smartdorm-v3.sqlite` файлында сақталады. PostgreSQL қолдану керек болса, `npm.cmd ci` орындаңыз.

Оқу аккаунттары (тек DEMO_MODE=1 немесе development):

| Рөл | Email | Құпиясөз |
| --- | --- | --- |
| Әкімші | admin@smartdorm.test | AdminDemo2026! |
| Студент | student@smartdorm.test | StudentDemo2026! |

Дерекқорды әдейі өшірмейінше, тіркелу, өтініш, төлем және басқа өзгерістер сақталады. Үлгі нысандары мен студенттер синтетикалық және шынайы Алматы ұйымдары емес.

## Сессияда көрсету сценарийі

1. Студент ретінде кіріп, жатақхана таңдаңыз және болашақ кіру/шығу күндерін енгізіңіз.
2. Әкімші кабинетінде жаңа өтінішті қабылдап, бос бөлме таңдаңыз. Брондау орын санын азайтады.
3. «Кіргізу» батырмасымен нақты кіру күнін белгілеңіз. «Шығару» нақты шығу күнін сақтап, орынды босатады.
4. Студент техникалық сұраныс жібереді, әкімші жауап беріп, мәртебесін өзгертеді.
5. Әкімші нақты алынған төлемді есепке алады. Бұл онлайн төлем шлюзі емес.
6. ML және аналитикада база көрсеткіштерін, айлық сұраныс/қабылдау болжамын, болжамдық тұру күнін, тест метрикаларын және CSV файлдарды көрсетіңіз.

## Render / PostgreSQL

Қолданыстағы Render Node Web Service үшін ұсынылатын параметрлер:

- Branch: алдымен `smartdorm-v3` (staging/preview service), тексерілген соң `main`.
- Build Command: `npm ci && npm run build`.
- Start Command: `npm start` (бұрынғы `npm run server` да қолданылады).
- Node: >=22.13; ұсынылады 24 LTS.
- Health Check Path: `/api/health`.
- `NODE_ENV=production`, `DEMO_MODE=0`, `DATABASE_URL` — Render PostgreSQL ішкі connection string.
- `ADMIN_EMAIL`, `ADMIN_PASSWORD` (кемінде 10 таңба, кездейсоқ күшті құпиясөз), `ADMIN_NAME`. Environment Variables арқылы енгізіңіз. Ешқашан GitHub-қа құпияларды жүктемеңіз.
- Әкімші аккаунты алғашқы іске қосылғанда осы конфигурациядан жасалады. Кейін сол қадам құпиясөзді автоматты түрде өзгертпейді.
- Егер оқуға арналған бөлек online орта қажет болса, жеке PostgreSQL дерекқорын және `DEMO_MODE=1` пайдаланыңыз. Бұл аккаунттар жалпыға белгілі, сондықтан нақты студент дерегін енгізбеңіз және сайтты жеке тестке ғана пайдаланыңыз.

V3 үшін `sd3_*` кестелері жасалады; бұрынғы кестелерге DROP/DELETE орындалмайды. Бұрынғы PostgreSQL студент аккаунттары, егер бұғатталмаған болса, ескі bcrypt құпиясөзімен кірген сәтте жаңа аккаунтқа көшіріледі. Ескі өтініштер, әкімшілер, чат тарихы және төлемдер автоматты көшірілмейді. Алғашқы іске қосу алдында дерекқордың сақтық көшірмесін жасаңыз. Бұрынғы «admin» тіркелімін жүйелік әкімшіге автоматты түрлендіру әдейі өшірілді.

## ML зерттеуі

`npm run train` — бірдей seed=731 арқылы жасанды CSV-ларды және метриканы қайта шығарады. Модель ridge linear regression, айлық дерек үшін уақыт бойынша бөлінген train 96 / test 24, тұру дерегі үшін train 800 / test 200. Тест метрикалары синтетикалық мақсат функциясының үйренілуін бағалайды, нақты әлемдегі сапаны дәлелдемейді. Модель жеке студентті қабылдау/қабылдамау шешімін шығармайды; әкімші брондауды орын сыйымдылығы мен нақты құжаттарға сүйеніп қолмен жүргізеді. `server/ml.js` функциялары сервер іске қосылған сайын дәл сол деректерден коэффициенттерді оқытады. Болашақта нақты анонимделген деректермен оқыту мен тәуелсіз валидация қажет.

## Тест

```powershell
npm.cmd test
npm.cmd run build
```

Тест SQLite режимінде рөлдік шектеулер, өтініштің қайталанбауы, сыйымдылық, кіргізу/шығару, төлем/сұраныс, сессия жабу, қайта іске қосқаннан кейінгі сақталу және ML метрикаларын тексереді. PostgreSQL және Render staging тесті бөлек орындалуы тиіс. Қолданыстағы сайтты ауыстырмас бұрын staging тексеріңіз.

## Шектеулер

Қазіргі интерфейс қазақша. Электрондық поштаны растау/құпиясөзді қалпына келтіру, төлем шлюзі және хабарландыру интеграциялары осы нұсқаға кірмейді. Тек студент өзі тіркеле алады; әкімші сервер конфигурациясынан беріледі. Интернетке ашық нақты қолдану алдында email verification, қосымша security review, резервтік көшіру, деректер құпиялығы және пайдалану ережелері қажет.

## v3.1 — Almaty public university directory and language support
- 53 listings from seven public/national university directories: KazNU (15), Satbayev (8), KazNMU (9), KazNARU (8), Abai (5), QyzPU (7), Kurmangazy Conservatory (1). The catalogue is an independent thesis directory, not a partnership, not an exhaustive official city register, not live inventory. Sources and translations are recorded in `server/catalog.js`. Unavailable addresses and prices are marked unknown, no rooms or availability are invented. Admins enter operating inventory and students can submit pending demo applications.
- KK/RU/EN switch for public and authenticated UI; user-generated text is not intended to be machine-translated.
- Each listed dormitory has a reserved SmartDorm-only login (`@smartdorm.test`), initially disabled. Superadmin may generate/reset a random temporary password, shown once. This invalidates sessions and requires a new password on first sign-in. Dormitory managers cannot access other dorms, general analytics, global accounts or technical tickets, or create other dormitories.
- The currently published Render database is in Oregon, USA. This thesis prototype must not collect actual student personal data. Since v3.3 registration no longer requires or accepts an IIN. Existing test accounts remain valid; legacy invented codes are no longer consulted or written. Before a real operational deployment, arrange Kazakhstan-based data hosting, consent, data retention and legally compliant security and identity verification.

## v3.2 — interactive map and smart guide
- The public directory contains 63 entries: 53 previously documented public-university directory entries plus 10 non-state/private accommodation entries, not a claim to cover every city dormitory. City notice: https://rsk.almaty.kz/ru/news/44738. The five named private providers without confirmed addresses remain searchable but are not given invented coordinates. Other private listings use institutional or operator pages. Current vacancy and price are not inferred from historic notices.
- The map uses OpenStreetMap raster tiles with attribution; location stays in memory on the device, never sent to SmartDorm. The tile service receives ordinary requests for the displayed area (https://operations.osmfoundation.org/policies/tiles/). Distances are Haversine straight-line estimates, not walking/driving routes. Coordinates are rounded street-address or approximate campus/reference points from public map directories; the UI distinguishes approximate pins in distance results and omits unconfirmed points. Examples: https://yandex.kz/maps/ru/162/almaty/house/qanysh_satbaev_koshesi_7a/Y08YfwRmSkABQFppfX5yeX1rZQ%3D%3D/ (Jastar); https://yandex.kz/maps/ru/162/almaty/house/Y08YfgBgQEYFQFppfX5xc35qYw%3D%3D/ (KAU nearby residence); https://almaty.damspravku.ru/9371531-obschezhitie_kaznau_4-company (KazNARU #4).
- Three-language database-grounded guide understands university/dormitory names, price constraints, dorm type, related follow-up questions, application guidance, availability and planned checkout dates. No real user data should be entered. Dates are aggregated from approved/checked-in records; unknown room inventory or checkout schedules are labeled unknown.
- Free mode requires no API key. Optional server-only OpenAI Responses API can rewrite fixed guidance (not raw questions, location or individual records) if the administrator explicitly sets ENABLE_CLOUD_GUIDE=1, OPENAI_API_KEY and OPENAI_MODEL. It remains off by default, falls back to deterministic output on API errors, and may incur API charges when enabled. To extend it to full generative conversations, design an explicit privacy and consent flow first. See https://developers.openai.com/api/docs/quickstart.
- Security: newly seeded manager accounts are disabled until the administrator issues temporary passwords. The new directory is additive; existing users, requests and rooms remain untouched.

## v3.3 — Separate screens, responsive dashboard, registration
- Separate map and assistant views, with public navigation and independent menu entries in all three account roles. Staff views are read-only for public dorm recommendations.
- Mobile bottom navigation, scrollable account menu, compact public navigation, mobile-friendly stacked tables, responsive map gestures and chat, and paginated dormitory lists.
- All home dashboard metric cards link to the corresponding page. Free beds, pending applications, checked-in students and open requests open prefiltered lists, respecting the signed-in role.
- Removed the IIN field, server requirement and writes. Existing accounts and applications are preserved; duplicate email remains disallowed.
