import {test} from 'node:test';
import assert from 'node:assert/strict';
import {answerQuestion} from '../server/assistant.js';
import {distanceKm} from '../public/map.js';
test('schedule estimates and follow-ups use DB aggregates, not invented dates',()=>{
 const ds=[{id:'a',name:'Sample A',university:'Test',address:'Test address',capacity:4,free:0,monthly_fee:50000,releases:[{date:'2027-05-31',count:2}]}];
 const a=answerQuestion({question:'When will beds free up?',language:'en',dormId:'a'},ds);
 assert.match(a.answer,/2027-05-31 — 2 planned checkout/);assert.match(a.answer,/do not guarantee/);
 const b=answerQuestion({question:'What is the price?',language:'en',context:a.context},ds);assert.match(b.answer,/50,000/);assert.deepEqual(b.dormIds,['a']);
 const c=answerQuestion({question:'Когда освободятся места?',language:'ru'},[{...ds[0],capacity:0,releases:[]}]);assert.match(c.answer,/неизвестно/);assert.match(c.answer,/не зарегистрированы/);
});
test('distance calculation in browser is symmetric and zero at same point',()=>{
 assert.equal(distanceKm(43.2,76.9,43.2,76.9),0);
 const d=distanceKm(43.2,76.9,43.3,76.9);assert.ok(d>11&&d<11.2);
 assert.equal(d,distanceKm(43.3,76.9,43.2,76.9));
});
