const {test} = require('node:test');
const assert = require('node:assert/strict');
const {key, duration, check, select, week} = require('../dist/tracker.js');
const now = 1800000000;
const servers = [3600,180,86400,week,3600*6, 60,-120].map((age,i)=>({
  region:'na',id:'US-0 '+(i+1234),name:'State '+i,opened:now-age,type:i%2?'veterans':'first-timers',
  occupancy: i===1 ? null : i%3
}));
function query(extra={},rows=servers) {
  return select(rows,{saved:new Set(),region:'all',type:'all',page:1,hours:0,sort:'age',direction:1,q:'',...extra}, now);
}
test('newest first, excludes wiped and future starts',()=>{
  const view=query();
  assert.equal(view.active,5);
  assert.equal(view.newest,60);
  assert.equal(view.fresh,3);
  assert.deepEqual(view.rows.map(s=>now-s.opened),[60,180,3600,21600,86400]);
});
test('opening windows are rolling, with an exclusive cutoff',()=>{
  assert.deepEqual([1,6,24].map(hours=>query({hours}).count),[2,3,4]);
  assert.equal(query({type:'first-timers',hours:6}).count,1);
  assert.equal(query({type:'veterans',hours:1}).count,2);
});
test('search by digits, game ID with and without region index, or name',()=>{
  for(const q of ['1235','US-0 1235','us 1235','state 1']){
    assert.equal(query({q}).rows[0].name,'State 1');
  }
  assert.equal(query({q:'not present'}).count,0);
});
test('saved servers belong to one wipe cycle',()=>{
  const saved=new Set([key(servers[1]), key({...servers[0],opened:now-week})]);
  assert.deepEqual(query({favorites:true,saved}).rows,[servers[1]]);
});
test('earliest wipe first and unknown population always last',()=>{
  assert.equal(query({sort:'wipe'}).rows[0].opened,now-86400);
  for(const direction of [1,-1]) assert.equal(query({sort:'occupancy',direction}).rows.at(-1).occupancy,null);
});
test('paging clamps on filter changes',()=>{
  const rows=Array.from({length:45},(_,i)=>({...servers[1],opened:now-i*60}));
  const latest=query({page:9},rows);
  assert.equal(latest.page,3); assert.equal(latest.rows.length,5);
});
test('valid snapshot, bad region, and display units',()=>{
  const snapshot={servers,source:'MetaForge',updated:now,fetched:now};
  assert.equal(check(snapshot),snapshot);
  assert.throws(()=>check({...snapshot,servers:[{...servers[0],id:'EU-0 1234'}]}));
  assert.deepEqual([30,119,3660,week-60].map(duration),['<1m','1m','1h 1m','6d 23h']);
});
const example = {id:'EU-0 2422',region:'eu',name:'Dusty Laguna',opened:now-1320,
  type:'first-timers',occupancy:1};
const mixed=[...servers,example];
test('EU server 2422 is found by number, pasted ID, alias and name',()=>{
  for(const q of ['2422','#2422','EU 2422','EU-0 2422','EU-02422','eu2422','Dusty Laguna','EU-0 2422 ']){
    assert.deepEqual(query({q},mixed).rows,[example],q);
  }
  assert.equal(query({q:'NA 1235'},mixed).rows[0].id,'US-0 1235');
});
test('region filters update counts, ages and saved views',()=>{
  assert.deepEqual(query({},mixed).counts,{all:6,na:5,eu:1});
  assert.equal(query({region:'na'},mixed).count,5);
  assert.equal(query({region:'eu'},mixed).newest,1320);
  assert.equal(query({region:'eu',hours:1,type:'first-timers'},mixed).count,1);
  assert.equal(query({region:'eu',hours:1,type:'veterans'},mixed).count,0);
  assert.equal(query({region:'eu',page:5},mixed).page,1);
});
test('an exact ID hidden by region, pool or age has a working suggestion',()=>{
  for(const change of [{region:'na'},{type:'veterans'},{favorites:true},{q:'NA 2422'},{q:'US-0 2422'}]){
    const view=query({q:'2422',...change},mixed);
    assert.equal(view.count,0);
    assert.deepEqual(view.alternative,example);
  }
  const older={...example,opened:now-3660};
  assert.equal(query({q:'2422',hours:1},[older]).alternative,older);
  assert.equal(query({q:'9001'},mixed).alternative,null);
  assert.equal(query({q:'2422'},[{...example,opened:now-week}]).alternative,null);
});
test('matching numbers in different regions remain distinct',()=>{
  const other={...example,id:'US-0 2422',region:'na',name:'Fixture'};
  const rows=[other,example];
  assert.equal(query({q:'2422'},rows).count,2);
  assert.deepEqual(query({q:'na 2422'},rows).rows,[other]);
  assert.deepEqual(query({q:'2422',region:'eu'},rows).rows,[example]);
  assert.deepEqual(query({favorites:true,saved:new Set([key(example)])},rows).rows,[example]);
  assert.equal(query({q:'2422'},[{...other,id:'US-0 24221'}]).count,0);
});

const {changes,session,timer} = require('../dist/tracker.js');
test('automatic refresh follows one session and separates list changes by region',()=>{
  const current={...example,occupancy:2,reported:now};
  const old={servers:[servers[0],example]}, next={servers:[current,servers[2]]};
  assert.deepEqual(changes(old,next,'na'),{added:[servers[2]],removed:[servers[0]],updated:[]});
  assert.deepEqual(changes(old,next,'eu'),{added:[],removed:[],updated:[
    {server:current,fields:['Population changed from Medium to High']}]});
  assert.deepEqual(session(next,example,now),{server:current,listed:true,expired:false});
  assert.deepEqual(changes(next,next),{added:[],removed:[],updated:[]});
});
test('missing or reused ID never silently switches the open panel',()=>{
  const later={...example,opened:now,name:'Other State'};
  const prev={servers:[example]}, next={servers:[later]};
  assert.deepEqual(changes(prev,next),{added:[later],removed:[example],updated:[]});
  assert.deepEqual(session(next,example,now),{server:example,listed:false,expired:false});
  assert.equal(session({servers:[]},example,now).listed,false);
  assert.deepEqual(session(prev,example,week+example.opened),{server:example,listed:false,expired:true});
});
test('missing fields from the backup are not reported as changes',()=>{
  const first={servers:[{...example,scheduled:true}]};
  const second={servers:[{...example,occupancy:null,type:'unknown'}]};
  assert.deepEqual(changes(first,second).updated,[]);
  assert.deepEqual(changes(second,first).updated,[]);
});
test('timers roll over correctly and never show negative time',()=>{
  assert.deepEqual([-50,61,86400,week-1].map(timer),['00:00:00','00:01:01','1d 00:00:00','6d 23:59:59']);
});
