import assert from "node:assert/strict";
import { test } from "node:test";
import { generate, nextSlot, conflict } from "../app/engine.ts";

const monday = "2027-01-04";
const tuesday = "2027-01-05";
const sunday = "2027-01-10";
const nextMonday = "2027-01-11";
const previous = "2027-01-03";
const task = (id, rest = {}) => ({
  id: "sample-" + id, title: "Task " + id, duration: 60, subject: "OS", priority: "Medium", date: "",
  start: 0, done: false, event: "", kind: "Practice", notes: "", ...rest,
});
const event = (rest = {}) => ({
  id: "sample-interview", title: "OS Interview", kind: "Interview", subjects: ["OS"],
  date: monday, start: 720, duration: 120, ...rest,
});
const gym = (rest = {}) => ({id: "sample-gym", title:"Gym", days:[0], start:540, end:630, ...rest});
const plan = (count = 1, rest = {}) => ({
  days: Array.from({ length:7 }, () => ({start:480, end:1080, limit:240})),
  blocks: [], events: [], tasks: Array.from({ length:count }, (_,i) => task(i)),
  weak: [], mocks: [], sample:true, ...rest,
});

test("Manual conflict ignores existing position and allows exact boundaries", () => {
  const p = plan(0, {tasks:[task(1,{date:monday,start:480})], blocks:[gym()], events:[event()]});
  assert.equal(conflict(p,p.tasks[0]), "");
  assert.match(conflict(p,task(2,{date:monday,start:480})), /Task 1/);
  assert.match(conflict(p,task(2,{date:monday,start:540})), /Gym/);
  assert.match(conflict(p,task(2,{date:monday,start:720})), /OS Interview/);
  assert.equal(conflict(p,task(2,{date:monday,start:660})), "");
  assert.equal(conflict(p,task(2,{date:monday,start:840})), "");
  assert.equal(conflict(p,task(2,{date:tuesday,start:540})), "");
  assert.equal(conflict(p,task(2,{date:monday,start:840, event:"sample-interview"})).includes("before"), true);
  assert.equal(conflict(p,task(2,{date:tuesday,start:840, event:"sample-interview"})).includes("before"), true);
});

test("Daily limits include completed study but exclude routine events", () => {
  const p = plan(0,{tasks:[task(1,{date:monday,start:480,done:true})],blocks:[gym()]});
  p.days[0].limit=100;
  assert.match(conflict(p,task(2,{date:monday,start:675})), /daily study limit/);
  assert.equal(conflict(p,task(2,{date:monday,start:675,duration:40})), "");
  assert.equal(nextSlot(p,task(2),monday,480), -1);
  assert.equal(nextSlot(p,task(1),monday,480), 480);
  assert.equal(nextSlot(p,task(2,{duration:40}),monday,480),630);
  p.days[0].limit=0;
  assert.match(conflict(p,task(2,{date:monday,start:675})), /day off/);
  assert.equal(nextSlot(p,task(2),monday,480),-1);
});

test("Overlapping blocks, recurrent overnight blocks, and overnight interviews are reserved", () => {
  const p = plan(0,{blocks:[gym({start:450,end:510}),gym({start:505,end:630}),gym({start:1230,end:570, days:[6]})]});
  assert.equal(nextSlot(p,task(1),monday,480),630);
  p.blocks = [p.blocks[2]];
  assert.equal(nextSlot(p,task(1),monday,480),570);
  p.events=[event({date:previous,start:1400,duration:670})];
  assert.equal(nextSlot(p,task(1),monday,480),630);
});

test("Manual adjacency fallback when no buffered slot exists", () => {
  const p = plan(0,{tasks:[task(1,{date:monday,start:540}),task(2)]});
  p.days.forEach((d,i) => {d.end=600;if(i)d.limit=0});
  assert.equal(nextSlot(p,p.tasks[1],monday,480),480);
  assert.equal(nextSlot(p,p.tasks[1],monday,481),-1);
  assert.equal(generate(p,monday,480,false).remaining,1);
  p.days[0].start=470;
  assert.equal(generate(p,monday,470,false).tasks[1].start,470);
});

test("Balanced start dates, breaks, no jobs earlier than now", () => {
  const p=plan(14);
  const g=generate(p,monday,482,false);
  assert.equal(g.placed,14);
  assert.equal(g.remaining,0);
  assert.equal(g.tasks[0].date,monday);
  assert.equal(g.tasks[0].start,485);
  assert.equal(g.tasks[6].date,sunday);
  for(const task of g.tasks){
    const sameDay=g.tasks.filter(t=>t.date===task.date);
    assert.equal(sameDay.length,2);
    assert.equal(sameDay[1].start-sameDay[0].start,70);
    assert.equal(conflict({...p,tasks:g.tasks},task),"");
  }
});

test("Urgent deadlines take priority and missed deadlines stay in backlog", () => {
  const p=plan(0,{tasks:[
    task(1,{priority:"High"}),task(2,{event:"sample-interview",priority:"Low"}),
    task(3,{event:"missed",priority:"High"}),task(4,{event:"later",priority:"High"}),
  ], events:[event({start:540}),event({date:previous,id:"missed"}),event({date:tuesday,id:"later"})]});
  p.days.forEach(d => d.limit=60);
  const g=generate(p,monday,480,false);
  assert.equal(g.tasks[1].date,monday);
  assert.equal(g.tasks[3].date,tuesday);
  assert.equal(g.tasks[2].date,"");
  assert.equal(g.tasks[0].date,"2027-01-06");
  assert.equal(g.remaining,1);
});

test("Existing schedule is unchanged unless replan enabled, unaffected records persist", () => {
  const p=plan(0,{tasks:[
    task(1,{date:previous,start:770}),task(2,{date:previous,start:690,done:true}),
    task(3,{date:nextMonday,start:600}),task(4,{date:sunday,start:780}),
    task(5,{date:monday,start:480,done:true}),task(6)
  ]});
  const before=JSON.stringify(p);
  const first=generate(p,monday,500,false);
  assert.equal(first.placed,1);
  assert.deepEqual(first.tasks.slice(0,5),p.tasks.slice(0,5));
  const second=generate(p,monday,500,true);
  assert.equal(second.placed,3);
  for(const i of [1,2,4])assert.deepEqual(second.tasks[i],p.tasks[i]);
  for(const i of [0,3,5])assert.ok(second.tasks[i].date>=monday&&second.tasks[i].date<=sunday);
  assert.equal(before,JSON.stringify(p));
});

test("When capacity is limited, high priority wins without silently dropping tasks", () => {
  const p=plan(0,{tasks:[task(1,{priority:"Low"}),task(2,{priority:"Medium"}),task(3,{priority:"High"})]});
  p.days.forEach((d,i)=>d.limit=i?0:60);
  const g=generate(p,monday,480,true);
  assert.equal(g.placed,1);
  assert.equal(g.remaining,2);
  assert.equal(g.tasks[2].date,monday);
  assert.equal(g.tasks[0].date,"");
  assert.equal(g.tasks[1].date,"");
  assert.equal(g.tasks.length,3);
});

test("Cross year and leap date arithmetic", () => {
  assert.equal(generate(plan(7),"2027-12-29",480,false).tasks[6].date,"2028-01-04");
  assert.equal(generate(plan(7),"2028-02-27",480,false).tasks[2].date,"2028-02-29");
});

test("Randomized schedule invariants across 250 weeks", () => {
  let seed=98765;
  const random=n=>(seed=seed*48271%2147483647)%n;
  const days=[monday,tuesday,"2027-01-06","2027-01-07","2027-01-08","2027-01-09",sunday];
  for(let testNo=0;testNo<250;testNo++){
    const p=plan(40,{events:[event({date:days[random(7)],start:random(1200),duration:random(150)+15})]});
    const now=random(1440);
    p.days=p.days.map(()=>({start:random(680),end:750+random(600),limit:random(6)*60}));
    p.blocks=Array.from({length:12},(_,i)=>{
      const start=random(1200);
      return gym({id:"block"+i,start,end:start+random(170)+1,days:[random(7),random(7)]});
    });
    for(const t of p.tasks){
      t.duration=15+random(120);
      if(random(3)===0)t.event="sample-interview";
      if(random(3)===0)t.date=days[random(7)];
      if(t.date)t.start=random(1200);
    }
    const before=JSON.stringify(p);
    const g=generate(p,monday,now,true);
    assert.equal(JSON.stringify(p),before);
    assert.equal(g.placed+g.remaining,p.tasks.length);
    assert.equal(g.tasks.filter(t=>t.date).length,g.placed);
    for(const task of g.tasks){
      if(!task.date)continue;
      assert.ok(days.includes(task.date));
      if(task.date===monday)assert.ok(task.start>=now);
      assert.equal(conflict({...p,tasks:g.tasks},task),"");
      for(const other of g.tasks){
        if(task.id===other.id || task.date!==other.date)continue;
        assert.ok(task.start+task.duration+10<=other.start || other.start+other.duration+10<=task.start);
      }
    }
  }
});

test("Selecting a future week leaves upcoming tasks before it untouched",()=>{
 const p=plan(0,{tasks:[task(1,{date:tuesday,start:600}), task(2,{date:previous,start:540}),task(3)]})
 const r=generate(p,nextMonday,0,true,monday)
 assert.deepEqual(p.tasks[0],r.tasks[0])
 assert.equal(r.placed,2)
 assert.ok(r.tasks[1].date>=nextMonday)
})
