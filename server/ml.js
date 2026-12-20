// Reproducible synthetic research datasets; no claims about real institutions.
import {writeFileSync,mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
let seed=731;
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const noise=()=>Array.from({length:6},()=>rand()).reduce((a,b)=>a+b,0)-3;
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const periodFeatures=(year,month)=>[1,(year-2016)/10,Math.sin(2*Math.PI*(month-1)/12),Math.cos(2*Math.PI*(month-1)/12),Number(month===8||month===9),Number(month===1)];
const stayFeatures=(months,course,month)=>[1,months/12,course/4,Number(month===8||month===9),Number(month===1)];
function ridge(rows,features,target,lambda=.01){
 let n=features(rows[0]).length,a=Array.from({length:n},()=>Array(n+1).fill(0));
 for(const row of rows){const x=features(row);for(let i=0;i<n;i++){for(let j=0;j<n;j++)a[i][j]+=x[i]*x[j];a[i][n]+=x[i]*target(row)}}
 for(let i=1;i<n;i++)a[i][i]+=lambda;
 for(let i=0;i<n;i++){let k=i;for(let j=i+1;j<n;j++)if(Math.abs(a[j][i])>Math.abs(a[k][i]))k=j;[a[i],a[k]]=[a[k],a[i]];
 let p=a[i][i];if(Math.abs(p)<1e-10)throw Error('Singular model');a[i]=a[i].map(v=>v/p);
 for(let j=0;j<n;j++)if(i!==j){let d=a[j][i];a[j]=a[j].map((v,t)=>v-d*a[i][t])}}
 return a.map(r=>r[n]);
}
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const rm=(v)=>Math.round(v*100)/100;
function metrics(rows,actual,predict){
 const y=rows.map(actual),p=rows.map(predict),avg=y.reduce((a,b)=>a+b,0)/y.length;
 const errors=y.map((v,i)=>v-p[i]),sse=errors.reduce((s,e)=>s+e*e,0),sst=y.reduce((s,v)=>s+(v-avg)**2,0);
 return {mae:rm(errors.reduce((s,e)=>s+Math.abs(e),0)/y.length),rmse:rm(Math.sqrt(sse/y.length)),r2:rm(1-sse/sst)};
}
seed=731;
const monthly=[];
for(let y=2016;y<=2025;y++)for(let m=1;m<=12;m++){
 const x=periodFeatures(y,m);const demand=Math.max(4,Math.round(dot([43,29,-7,-10,86,22],x)+noise()*12));
 const accepted=Math.min(demand,Math.max(0,Math.round(demand*.76+noise()*7)));
 monthly.push({year:y,month:m,applications:demand,accepted});
}
const stays=[];
for(let i=0;i<1000;i++){const months=1+Math.floor(rand()*12),course=1+Math.floor(rand()*4),month=1+Math.floor(rand()*12);
 const days=clamp(Math.round(dot([7,345,-19,10,-8],stayFeatures(months,course,month))+noise()*30),15,400);
 stays.push({months,course,month,days});
}
const trainMonth=monthly.slice(0,96),testMonth=monthly.slice(96);
const trainStay=stays.slice(0,800),testStay=stays.slice(800);
const fx=r=>periodFeatures(r.year,r.month),sx=r=>stayFeatures(r.months,r.course,r.month);
const wDemand=ridge(trainMonth,fx,r=>r.applications),wAccepted=ridge(trainMonth,fx,r=>r.accepted),wStay=ridge(trainStay,sx,r=>r.days);
export const modelInfo={method:'Ridge linear regression',source:'synthetic',seed:731,monthly:{train:96,test:24,period:'2016–2025',demand:metrics(testMonth,r=>r.applications,r=>Math.max(0,dot(wDemand,fx(r)))),accepted:metrics(testMonth,r=>r.accepted,r=>Math.max(0,dot(wAccepted,fx(r))))},stay:{train:800,test:200,metrics:metrics(testStay,r=>r.days,r=>clamp(dot(wStay,sx(r)),15,400))}};
export function forecast(year){
 return Array.from({length:12},(_,i)=>{let f=periodFeatures(year,i+1),demand=Math.max(0,Math.round(dot(wDemand,f)));return {month:i+1,demand,accepted:clamp(Math.round(dot(wAccepted,f)),0,demand)}});
}
export function predictStay(months,course,month){return Math.round(clamp(dot(wStay,stayFeatures(months,course,month)),15,400))}
export function csvData(which){return which==='stay'?['planned_months,course,start_month,actual_days',...stays.map(r=>[r.months,r.course,r.month,r.days].join(','))].join('\n')+'\n':['year,month,applications,accepted',...monthly.map(r=>[r.year,r.month,r.applications,r.accepted].join(','))].join('\n')+'\n'}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){mkdirSync('data',{recursive:true});writeFileSync('data/synthetic_monthly.csv',csvData('monthly'));writeFileSync('data/synthetic_stays.csv',csvData('stay'));writeFileSync('data/model_metrics.json',JSON.stringify(modelInfo,null,2));console.log(modelInfo)}
