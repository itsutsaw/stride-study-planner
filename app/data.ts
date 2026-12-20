import type { Plan, Task, EventItem, Weak, Mock } from "./engine"

export const subjects = ["DSA","SQL","OS","CN","ML","M.Tech","Aptitude","Other"]
export const subjectsOf=(p:Plan)=>p.profile?.subjects?.length?p.profile.subjects:subjects
export const subjectIndex=(subject:string)=>{
  const known=subjects.indexOf(subject)
  if(known>=0)return known
  return [...subject].reduce((n,c)=>(n*31+c.charCodeAt(0))%7,0)
}
export const weekdays = ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"]
export const subjectNames = ["Data structures & algorithms","SQL","Operating systems","Computer networks","Machine learning","M.Tech coursework","Aptitude","Other"]
export const pad=(n:number)=>String(n).padStart(2,"0")
export const time=(n:number)=>pad(Math.floor(n/60)%24)+":"+pad(n%60)
export const mins=(v:string)=>v?Number(v.slice(0,2))*60+Number(v.slice(3,5)):0
export const fmt=(n:number)=>((Math.floor(n/60)%12)||12)+":"+pad(n%60)+(n%1440>=720?" PM":" AM")
export const span=(n:number)=>n<60?n+"m":Math.floor(n/60)+"h"+(n%60?" "+(n%60)+"m":"")
export const dur=(n:number)=>n<60?n+" min":n%60===0?n/60+(n===60?" hr":" hrs"):span(n)
export const uid=()=>crypto.randomUUID()
export function key(d=new Date()){
  return [d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join("-")
}
export function now(){
  const d=new Date()
  return d.getHours()*60+d.getMinutes()
}
export const wd=(k:string)=>(new Date(k+"T12:00:00").getDay()+6)%7
export function shift(k:string,by:number){
  const d=new Date(k+"T12:00:00")
  d.setDate(d.getDate()+by)
  return key(d)
}
export function dateLabel(k:string,style="short"){
  const date=new Date(k+"T12:00:00")
  const opts:Intl.DateTimeFormatOptions = {month:style==="long"?"long":"short",day:"numeric"}
  if(style==="long") opts.weekday="long"
  if(style==="week") opts.weekday="short"
  if(style==="year"||date.getFullYear()!==new Date().getFullYear())opts.year="numeric"
  return date.toLocaleDateString("en-US",opts)
}
export const apart=(a:string,b:string)=>Math.round((Date.parse(a)-Date.parse(b))/86400000)
export function countdown(d:string,today:string){
  const n=apart(d,today)
  return n<0?"Past":n===0?"Today":n===1?"Tomorrow":"In "+n+" days"
}
export const percent=(n:number,d:number)=>d?Math.round(n/d*100):0
export function stats(tasks:Task[]){
  const done=tasks.filter(t=>t.done), sum=(a:Task[])=>a.reduce((acc,t)=>acc+t.duration,0)
  return {done:done.length,total:tasks.length,minutes:sum(tasks),studied:sum(done),pct:percent(done.length,tasks.length)}
}
export function streak(p:Plan,today:string){
  const dates=new Set(p.tasks.filter(t=>t.done&&t.date).map(t=>t.date))
  let k=dates.has(today)?today:shift(today,-1),n=0
  while(dates.has(k)){n++;k=shift(k,-1)}
  return n
}
export const sortedEvents=(p:Plan)=>p.events.slice().sort((a,b)=>a.date.localeCompare(b.date)||a.start-b.start)
export const upcoming=(p:Plan,today:string)=>sortedEvents(p).filter(e=>e.date>today||e.date===today&&e.start+e.duration>now())
export type Tip={title:string,subject:string,reason:string,weight:number,weakId?:string,event?:string}
export function tips(p:Plan,today:string){
  const events=upcoming(p,today), values:Tip[]=[]
  const prior=(a:string,b:string)=>b.localeCompare(a)
  const completed=p.tasks.filter(t=>t.done&&t.date&&t.date<=today).sort((a,b)=>prior(a.date,b.date))
  const waiting=p.tasks.filter(t=>!t.done)
  const latest=p.mocks.slice().sort((a,b)=>prior(a.date,b.date))
  function offer(t:Tip) {
    const match=(x:Task)=>x.subject===t.subject&&((t.weakId&&t.weakId===x.weakId)||x.title.toLowerCase()===t.title.toLowerCase())
    if(waiting.some(match))return
    const last=completed.find(match)
    if(last&&apart(today,last.date)<3)return
    const event=events.find(e=>e.subjects.includes(t.subject))
    if(event){
      t.event=event.id
      t.weight+=Math.max(0,10-apart(event.date,today))
    }
    values.push(t)
  }
  for(const w of p.weak){
    const effort=w.level==="High"?38:w.level==="Medium"?26:16
    offer({...w,weakId:w.id,weight:effort+Math.min(8,apart(today,w.date)),reason:"Weak area"})
  }
  for(const sub of new Set([...subjectsOf(p),...latest.map(m=>m.subject),...events.flatMap(e=>e.subjects)])){
    const m=latest.find(m=>m.subject===sub)
    if(m){
      const score=percent(m.score,m.total)
      if(score<85)offer({subject:sub,title:m.title,reason:score+"% in last mock",weight:10+(100-score)*.42})
    }
    const e=events.find(e=>e.subjects.includes(sub))
    if(e&&!waiting.some(t=>t.subject===sub&&t.event===e.id)&&!completed.some(t=>t.subject===sub&&t.event===e.id&&apart(today,t.date)<2))
      offer({subject:sub,title:sub+" fundamentals",reason:e.title+" · "+countdown(e.date,today).toLowerCase(),weight:16})
  }
  for(const t of completed){
    const age=apart(today,t.date)
    if(age>=3)offer({subject:t.subject,title:t.title,reason:"Last studied "+age+" days ago",weight:Math.min(age+4,22)})
  }
  const seen=new Set<string>()
  return values.sort((a,b)=>b.weight-a.weight).filter(t=>{
    const k=t.subject+t.title.trim().toLowerCase()
    if(seen.has(k))return false
    seen.add(k);return true
  })
}
export function freshTask():Task{
  return {id:uid(),subject:"DSA",title:"",date:"",start:480,duration:45,done:false,priority:"Medium",kind:"Practice",notes:"",event:""}
}
export function withoutExamples(p:Plan):Plan{
  const keep=(i:{id:string})=>!i.id.startsWith("sample-")
  const link=(i:{event:string})=>i.event.startsWith("sample-")?"":i.event
  return {...p,sample:false,tasks:p.tasks.filter(keep).map(t=>({...t,event:link(t)})),events:p.events.filter(keep),mocks:p.mocks.filter(keep).map(m=>({...m,event:link(m)})),weak:p.weak.filter(keep),blocks:p.blocks.filter(keep)}
}
export function example(k:string):Plan{
  const d=(n:number)=>shift(k,n)
  const ms="sample-ev1",g="sample-ev2"
  const events:EventItem[]=[
    {id:ms,title:"Microsoft",kind:"Technical interview",date:d(3),start:660,duration:60,subjects:["DSA","OS","CN"]},
    {id:g,title:"Google",kind:"Online assessment",date:d(6),start:900,duration:90,subjects:["DSA","SQL"]},
    {id:"sample-ev3",title:"Machine learning",kind:"Course assessment",date:d(10),start:600,duration:90,subjects:["ML"]}
  ]
  const days=weekdays.map(()=>({start:420,end:1320,limit:360}))
  const blocks=["Lunch","Gym","Dinner"].map((title,i)=>({id:"sample-b"+i,title,days:[0,1,2,3,4,5,6],start:[780,1050,1200][i],end:[825,1110,1245][i]}))
  const tasks:Task[]=[]
  function task(title:string,subject:string,day:number|null,start:number,duration:number,kind="Practice",done=false,event="",priority="Medium"){
    tasks.push({id:"sample-t"+tasks.length,title,subject,kind,start,duration,date:day===null?"":d(day),done,priority,event,notes:""})
  }
  task("Arrays & two pointers","DSA",0,480,60,"Practice",true,ms)
  task("Joins & subqueries","SQL",0,570,45,"Revision",true,g)
  task("Process synchronization","OS",0,660,60,"Revision",false,ms,"High")
  task("Linear regression assignment","ML",0,870,90,"Coursework")
  task("TCP vs UDP","CN",0,1125,45,"Practice",false,ms)
  task("Binary search trees","DSA",-1,480,60,"Practice",true)
  task("Research paper review","M.Tech",-2,525,60,"Coursework",true)
  task("CPU scheduling","OS",-3,600,45,"Revision",true)
  task("Indexing basics","SQL",-4,540,45,"Practice",true)
  task("Graph traversal","DSA",1,480,75,"Practice",false,ms,"High")
  task("Paging & segmentation","OS",1,660,60,"Revision",false,ms)
  task("Technical mock interview","DSA",2,600,60,"Mock test",false,ms)
  task("Model evaluation","ML",2,870,60,"Coursework")
  task("Normalization problems","SQL",3,900,45,"Practice",false,g)
  task("Timed coding set","DSA",4,480,90,"Mock test",false,g)
  task("SQL query optimization","SQL",5,570,60,"Revision",false,g)
  task("Kernel methods","ML",6,600,45,"Revision")
  task("Sliding window problems","DSA",null,0,60,"Practice",false,ms,"High")
  task("DNS resolution","CN",null,0,45,"Revision",false,ms)
  task("Group by & aggregation","SQL",null,0,30,"Practice",false,g)
  task("Review thesis outline","M.Tech",null,0,75,"Coursework")
  task("K-means clustering","ML",null,0,60,"Revision",false,"sample-ev3")
  task("Virtual memory","OS",null,0,45,"Revision",false,"","Low")
  const weak:Weak[]=[{id:"sample-w1",title:"Dynamic programming",subject:"DSA",level:"High",date:d(-2)},
    {id:"sample-w2",title:"Deadlocks",subject:"OS",level:"Medium",date:d(-1)}]
  const mocks:Mock[]=[{id:"sample-m1",title:"Window functions",subject:"SQL",date:d(-1),score:6,total:10,event:g,notes:"Compare ROW_NUMBER, RANK and DENSE_RANK."},
    {id:"sample-m2",title:"Coding round",subject:"DSA",date:d(-3),score:85,total:100,event:ms,notes:"Allow more time for edge cases."}]
  return {events,tasks,days,blocks,weak,mocks,sample:true}
}
