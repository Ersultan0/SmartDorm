// Small dependency-free slippy map with OpenStreetMap tiles.
// Device position is transient, used for local distance calculations only.
import {getLang} from './i18n.js';
const tr=(k,r,e)=>({kk:k,ru:r,en:e})[getLang()]||k;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const distanceKm=(lat,lon,a,b)=>{
 const rad=Math.PI/180,d=(a-lat)*rad,e=(b-lon)*rad;
 const h=Math.sin(d/2)**2+Math.cos(lat*rad)*Math.cos(a*rad)*Math.sin(e/2)**2;
 return 6371*2*Math.asin(Math.sqrt(Math.min(1,h)));
};
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const point=d=>d.catalog?.location;
const title=d=>d.university+' · '+d.name;
const xy=(lat,lon,z)=>{const s=256*2**z,r=clamp(lat,-85,85)*Math.PI/180;return [(lon+180)/360*s,(1-Math.log(Math.tan(r)+1/Math.cos(r))/Math.PI)/2*s]};
const latlon=(x,y,z)=>{const s=256*2**z;return [Math.atan(Math.sinh(Math.PI*(1-2*y/s)))*180/Math.PI,x/s*360-180]};
const mapLink=d=>'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(d.catalog&&d.catalog.location?.precision==='approximate'?title(d)+' '+d.address:d.address+' '+d.name);
let origin=null, manual=false, currentCenter=[43.238,76.92], currentZoom=12;
export function clearMapLocation(){origin=null;manual=false;currentCenter=[43.238,76.92];currentZoom=12}
export function createMap(root,dorms,onApply,onAsk){
 let selected=null, type='all',search='',zoom=currentZoom,center=[...currentCenter],choose=false,near=false,drag=null,groups=[],destroyed=false,tileKey='',listLimit=10,pinch=null,ignoreGesture=false;
 const pointers=new Map();
 root.innerHTML=`<section class="finder panel"><div class="finder-heading"><div><div class="finder-kicker">SmartDorm Map</div><h2>${tr('Картадан жатақхана табыңыз','Найдите общежитие на карте','Find a dorm on the map')}</h2><p class="sub">${tr('Алматы · расталған мекенжайлар және кампустар','Алматы · известные адреса и кампусы','Almaty · known addresses and campuses')}</p></div><button type="button" class="btn primary find-near">◎ ${tr('Маған жақын','Рядом со мной','Near me')}</button></div>
 <div class="finder-controls"><input class="input map-search" type="search" placeholder="${tr('Жатақхана, ЖОО немесе мекенжай','Общежитие, вуз или адрес','Dorm, university or address')}" aria-label="${tr('Картадан іздеу','Поиск на карте','Search map')}"><select class="input map-type" aria-label="${tr('Жатақхана түрі','Тип общежития','Accommodation type')}"><option value="all">${tr('Барлық түрі','Все типы','All types')}</option><option value="public">${tr('Мемлекеттік ЖОО','Государственные вузы','Public universities')}</option><option value="private">${tr('Жекеменшік','Частные','Private')}</option><option value="other">${tr('Басқа','Другие','Other')}</option></select><button type="button" class="btn secondary map-origin">⌖ ${tr('Нүкте таңдау','Выбрать точку','Set starting point')}</button></div>
 <div class="map-layout"><div><div class="map-stage" role="region" aria-label="${tr('Алматы картасы','Карта Алматы','Almaty map')}" tabindex="0"><div class="map-tiles"></div><div class="map-pins"></div><div class="map-zoom"><button type="button" aria-label="${tr('Үлкейту','Увеличить','Zoom in')}" class="map-plus">+</button><button type="button" aria-label="${tr('Кішірейту','Уменьшить','Zoom out')}" class="map-minus">−</button><button type="button" title="${tr('Алматыға оралу','Вернуться в Алматы','Back to Almaty')}" class="map-reset">⌂</button></div><a class="map-attribution" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors</a></div><div class="map-meta"><small class="map-status" aria-live="polite"></small><small>${tr('Нүктелердің бір бөлігі — шамамен кампус мекенжайы. Қашықтық түзу сызықпен. Карта сервисі көрінетін аймақты алады.','Часть точек — примерное положение кампуса. Расстояние по прямой. Картографический сервис получает видимую область.','Some points are approximate campus locations. Straight-line distances. The map service receives the viewed area.')}</small></div></div><div class="map-results"><div class="map-result-heading"></div><div class="map-result-list"></div></div></div>
 <div class="map-legend"><span><i></i>${tr('Мемлекеттік ЖОО','Государственные вузы','Public universities')}</span><span><i class="private"></i>${tr('Жекеменшік','Частные','Private')}</span><span><i class="me"></i>${tr('Бастапқы нүкте','Начальная точка','Starting point')}</span></div></section>`;
 const $=s=>root.querySelector(s),stage=$('.map-stage'),tiles=$('.map-tiles'),pins=$('.map-pins'),list=$('.map-result-list'),heading=$('.map-result-heading'),msg=$('.map-status');
 const filtered=()=>dorms.filter(d=>(type==='all'||(d.catalog?.ownership||'other')===type)&&(!search||[d.name,d.university,d.address,...(d.catalog?.name||[]),...(d.catalog?.university||[])].some(x=>x.toLowerCase().includes(search))));
 const dist=d=>origin&&point(d)?distanceKm(origin[0],origin[1],point(d).lat,point(d).lon):null;
 function items(d){
  const p=point(d),km=dist(d),fee=d.catalog?.fee===null||!d.monthly_fee?tr('Бағасы белгісіз','Цена неизвестна','Price unknown'):Number(d.monthly_fee).toLocaleString()+' ₸';
  return '<article class="map-item '+(selected?.includes(d.id)?'selected':'')+'"><button class="map-item-name" type="button" data-focus="'+esc(d.id)+'"><b>'+esc(d.name)+'</b><small>'+esc(d.university)+'</small></button><small>'+esc(d.address)+'</small><div class="map-item-detail"><span>'+esc(fee)+'</span><span>'+(!d.capacity?tr('Орындар белгісіз','Места неизвестны','Vacancies unknown'):d.free+' '+tr('бос','свободно','free'))+'</span></div>'+(km!==null?'<b class="map-dist">'+(p.precision==='approximate'?'≈ ':'')+km.toFixed(1)+' km</b>':!p?'<small>'+tr('Координаты расталмаған','Координаты не подтверждены','Location not confirmed')+'</small>':'')+'<div class="map-item-actions">'+(p?'<a href="'+esc(mapLink(d))+'" target="_blank" rel="noopener noreferrer">'+tr('Бағыт','Маршрут','Directions')+' ↗</a>':'')+'<button type="button" data-ask="'+esc(d.id)+'">'+tr('Ассистенттен сұрау','Спросить помощника','Ask assistant')+'</button>'+(onApply?'<button type="button" data-apply="'+esc(d.id)+'">'+tr('Өтініш','Заявка','Apply')+'</button>':'')+'</div></article>'
 }
 function renderList(){
  let ds=filtered();if(near&&origin)ds.sort((a,b)=>(dist(a)??Infinity)-(dist(b)??Infinity));
  if(selected)ds.sort((a,b)=>Number(selected.includes(b.id))-Number(selected.includes(a.id)));
  const known=ds.filter(point).length;
  heading.innerHTML='<strong>'+ds.length+' '+tr('жатақхана','общежитий','dorms')+'</strong><small>'+known+' '+tr('картада','на карте','on map')+(near?' · '+tr('жақыны бірінші','сначала ближайшие','nearest first'):'')+'</small>';
  list.innerHTML=ds.length?ds.slice(0,listLimit).map(items).join('')+(ds.length>listLimit?'<button type="button" class="btn secondary map-more" data-more="1">'+tr('Тағы көрсету','Показать ещё','Show more')+' ('+Math.min(10,ds.length-listLimit)+')</button>':''):'<div class="empty">'+tr('Нәтиже жоқ','Нет результатов','No results')+'</div>';
 }
 function redraw(){
  if(destroyed||!stage.isConnected)return;
  const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;
  const [cx,cy]=xy(...center,zoom),left=cx-w/2,top=cy-h/2,limit=2**zoom;
  const key=[zoom,left,top,w,h].join('|');
  if(key!==tileKey){tileKey=key;tiles.replaceChildren();
  for(let x=Math.floor(left/256);x<=Math.floor((left+w)/256);x++)for(let y=Math.floor(top/256);y<=Math.floor((top+h)/256);y++){
    if(y<0||y>=limit)continue;const tile=document.createElement('img');tile.alt='';tile.draggable=false;tile.width=256;tile.height=256;tile.style.left=x*256-left+'px';tile.style.top=y*256-top+'px';tile.src='https://tile.openstreetmap.org/'+zoom+'/'+((x%limit+limit)%limit)+'/'+y+'.png';tiles.append(tile)
  }}
  pins.replaceChildren();
  const map=new Map();
  for(const d of filtered()){const p=point(d);if(!p)continue;const key=p.lat+','+p.lon;let g=map.get(key);if(!g){g=[];map.set(key,g)}g.push(d)}
  groups=[...map.values()];
  groups.forEach((g,i)=>{
    const p=point(g[0]),[px,py]=xy(p.lat,p.lon,zoom);if(px-left< -35||px-left>w+35||py-top< -35||py-top>h+35)return;
    const b=document.createElement('button');b.type='button';b.className='map-pin '+(g.every(d=>d.catalog?.ownership==='private')?'private':'')+(selected?.some(id=>g.some(d=>d.id===id))?' active':'');b.textContent=g.length>1?String(g.length):'⌂';b.title=g.map(title).join('; ');b.setAttribute('aria-label',b.title);b.dataset.group=i;b.style.left=px-left+'px';b.style.top=py-top+'px';pins.append(b);
  });
  if(origin){const [x,y]=xy(...origin,zoom),me=document.createElement('span');me.className='map-me';me.style.left=x-left+'px';me.style.top=y-top+'px';me.title=tr('Бастапқы нүкте','Начальная точка','Starting point');pins.append(me)}
  currentCenter=[...center];currentZoom=zoom;
 }
 function refresh(){renderList();redraw()}
 function setOrigin(a,b,isManual){origin=[a,b];manual=isManual;choose=false;stage.classList.remove('choosing');selected=null;listLimit=10;near=true;center=distanceKm(a,b,43.238,76.92)<50?[a,b]:[43.238,76.92];zoom=13;msg.textContent=tr('Қашықтық құрылғыда есептелді.','Расстояние рассчитано на устройстве.','Distance calculated on your device.');refresh()}
 $('.find-near').addEventListener('click',()=>{
  if(!navigator.geolocation){msg.textContent=tr('Геолокация қолжетімсіз. Нүктені таңдаңыз.','Геолокация недоступна. Выберите точку.','Geolocation unavailable. Set a starting point.');return}
  msg.textContent=tr('Телефоннан орналасуды анықтауға рұқсат беріңіз…','Разрешите доступ к местоположению…','Allow location access on your device…');
  navigator.geolocation.getCurrentPosition(p=>{if(!root.isConnected)return;setOrigin(p.coords.latitude,p.coords.longitude,false)},()=>{if(!root.isConnected)return;msg.textContent=tr('Орналасу анықталмады. Картадан нүкте таңдаңыз.','Не удалось определить местоположение. Выберите точку на карте.','Location unavailable. Select a point on the map.')},{enableHighAccuracy:false,timeout:12000,maximumAge:0})
 });
 $('.map-origin').addEventListener('click',()=>{choose=!choose;stage.classList.toggle('choosing',choose);msg.textContent=choose?tr('Картадан бастапқы нүктені басыңыз.','Нажмите на начальную точку на карте.','Tap a starting point on the map.'):''});
 $('.map-search').addEventListener('input',e=>{search=e.target.value.toLowerCase().trim();selected=null;listLimit=10;refresh()});
 $('.map-type').addEventListener('change',e=>{type=e.target.value;selected=null;listLimit=10;refresh()});
 function zoomBy(n){zoom=clamp(zoom+n,10,17);redraw()}
 $('.map-plus').onclick=()=>zoomBy(1);$('.map-minus').onclick=()=>zoomBy(-1);
 $('.map-reset').onclick=()=>{center=[43.238,76.92];zoom=12;selected=null;refresh()};
 stage.addEventListener('keydown',e=>{if(e.target!==stage)return;if(e.key==='+'||e.key==='=')zoomBy(1);if(e.key==='-')zoomBy(-1);if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();const [x,y]=xy(...center,zoom);center=latlon(x+(e.key==='ArrowRight'?100:e.key==='ArrowLeft'?-100:0),y+(e.key==='ArrowDown'?100:e.key==='ArrowUp'?-100:0),zoom);redraw()}});
 // Single finger pan, two-finger zoom; do not move the page while a map gesture is active.
 const resetTransforms=()=>{tiles.style.transform=pins.style.transform=''};
 const span=()=>{const [a,b]=[...pointers.values()];return a&&b?Math.hypot(b.x-a.x,b.y-a.y):0};
 stage.addEventListener('pointerdown',e=>{
  if(e.target.closest('button,a')||e.button!==0)return;
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});stage.setPointerCapture(e.pointerId);
  if(pointers.size===1){ignoreGesture=false;drag={id:e.pointerId,x:e.clientX,y:e.clientY}}
  else if(pointers.size===2){drag=null;ignoreGesture=true;pinch={initial:Math.max(1,span()),ratio:1};resetTransforms()}
 });
 stage.addEventListener('pointermove',e=>{
  if(!pointers.has(e.pointerId))return;
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pinch&&pointers.size>=2){pinch.ratio=clamp(span()/pinch.initial,.5,2.5);tiles.style.transform=pins.style.transform='scale('+pinch.ratio+')';return}
  if(!drag||ignoreGesture||drag.id!==e.pointerId)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.hypot(dx,dy)>5){tiles.style.transform='translate('+dx+'px,'+dy+'px)';pins.style.transform=tiles.style.transform}
 });
 stage.addEventListener('pointercancel',e=>{pointers.delete(e.pointerId);pinch=null;drag=null;ignoreGesture=true;resetTransforms()});
 stage.addEventListener('pointerup',e=>{
  if(!pointers.has(e.pointerId))return;pointers.delete(e.pointerId);
  if(pinch){const ratio=pinch.ratio;pinch=null;drag=null;resetTransforms();zoom=clamp(zoom+Math.round(Math.log2(ratio)),10,17);redraw();return}
  if(!drag||ignoreGesture){drag=null;resetTransforms();return}
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag=null;resetTransforms();const [x,y]=xy(...center,zoom);
  if(Math.hypot(dx,dy)>5){center=latlon(x-dx,y-dy,zoom);redraw()}else if(choose){const r=stage.getBoundingClientRect(),[a,b]=latlon(x+e.clientX-r.left-r.width/2,y+e.clientY-r.top-r.height/2,zoom);setOrigin(a,b,true)}
 });
 pins.addEventListener('click',e=>{const b=e.target.closest('[data-group]');if(!b)return;const g=groups[Number(b.dataset.group)];if(!g)return;selected=g.map(d=>d.id);listLimit=Math.max(10,g.length);renderList();redraw();list.scrollTop=0});
 list.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.more){listLimit+=10;renderList();return}const d=dorms.find(x=>x.id===(b.dataset.focus||b.dataset.ask||b.dataset.apply));if(!d)return;if(b.dataset.ask){onAsk(d);return}if(b.dataset.apply){onApply?.(d);return}if(point(d)){selected=[d.id];center=[point(d).lat,point(d).lon];zoom=15;refresh();list.scrollTop=0}else msg.textContent=tr('Бұл мекенжайдың координаты расталмаған.','Координаты этого адреса не подтверждены.','Coordinates for this address are not confirmed.')});
 const observer=new ResizeObserver(()=>redraw());observer.observe(stage);
 if(origin){near=true;msg.textContent=manual?tr('Бастапқы нүкте таңдалды.','Начальная точка выбрана.','Starting point selected.'):tr('Қашықтық құрылғыда есептеледі.','Расстояние рассчитано на устройстве.','Distance calculated on your device.')}
 refresh();return ()=>{destroyed=true;observer.disconnect()}
}
