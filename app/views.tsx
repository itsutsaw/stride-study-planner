"use client"
import {useState,useEffect,type DragEvent,type ReactNode} from "react"
import {ListFilter,ChevronDown,Ellipsis,GripVertical,Clock3,LockKeyhole,Utensils,Dumbbell,CalendarClock,CalendarDays,Sparkles,Plus,Pencil,Archive,Trash2,Settings2,ChartNoAxesColumn,Target,NotebookTabs,Check,ChevronRight,AlarmClock,RotateCcw,BriefcaseBusiness} from "lucide-react"
import {uid,dateLabel,fmt,dur,span,wd,shift,countdown,sortedEvents,upcoming,tips,stats,subjectsOf,subjectIndex,weekdays,percent,now,type Tip} from "./data"
import {conflict,nextSlot,type EventItem,type Block,type Task,type Mock,type Weak} from "./engine"
import {useApp,IconButton,Empty,Pick,TopicIcon,Color,Tick,Tag,Company,prepareTask} from "./ui"

function newWeak():Weak{
  return {id:uid(),title:"",subject:"DSA",date:"",level:"High"}
}
export function newMock(k:string,id="",subject="DSA"):Mock{
  return {id:uid(),event:id,subject,title:"",date:k,score:0,total:100,notes:""}
}
function useDrag(){
  const {p,today,save,warn}=useApp()
  function start(e:DragEvent,t:Task){
    e.dataTransfer.setData("text/plain",t.id)
    e.dataTransfer.effectAllowed="move"
  }
  function over(e:DragEvent){
    e.preventDefault();e.dataTransfer.dropEffect="move";e.currentTarget.classList.add("over")
  }
  function leave(e:DragEvent){
    if(!e.currentTarget.contains(e.relatedTarget as Node))e.currentTarget.classList.remove("over")
  }
  function drop(e:DragEvent,k:string,to?:Task){
    e.preventDefault();e.currentTarget.classList.remove("over")
    const t=p.tasks.find(i=>i.id===e.dataTransfer.getData("text/plain"))
    if(!t||t.id===to?.id)return
    if(to){
      const a={...t,start:to.start,date:to.date},b={...to,start:t.start,date:t.date}
      const test={...p,tasks:p.tasks.map(i=>i.id===a.id?a:i.id===b.id?b:i)}
      const error=conflict(test,a)||conflict(test,b)
      if(error){warn(error);return}
      save(test,"Time slots swapped")
      return
    }
    if(k===t.date)return
    if(!k&&t.done){warn("Reopen the completed task before moving it to your backlog.");return}
    const earliest=k===today?Math.ceil(now()/5)*5:0
    const moved={...t,date:k,start:t.start||p.days[wd(k)]?.start||0}
    if(k&&(moved.start<earliest||conflict(p,moved)))moved.start=nextSlot(p,t,k,earliest)
    if(moved.start<0){warn("No available slot on "+dateLabel(k)+". Try another day or adjust study hours.");return}
    save({...p,tasks:p.tasks.map(i=>i.id===t.id?moved:i)},k?"Moved to "+dateLabel(k)+" at "+fmt(moved.start):"Moved to backlog")
  }
  return {start,over,leave,drop}
}
function TaskMenu({task:t}:{task:Task}){
  const {p,open,save,today}=useApp()
  const [shown,set]=useState(false)
  useEffect(()=>{
    if(!shown)return
    const close=()=>set(false)
    const key=(e:KeyboardEvent)=>{if(e.key==="Escape")close()}
    document.addEventListener("click",close)
    document.addEventListener("keydown",key)
    return ()=>{document.removeEventListener("click",close);document.removeEventListener("keydown",key)}
  },[shown])
  return <div className="menu">
    <button className="icon more" aria-expanded={shown} aria-label={"Options for "+t.title} onClick={e=>{if(!shown)e.stopPropagation();set(!shown)}}><Ellipsis size={20}/></button>
    {shown&&<div className="popup">
      <button onClick={()=>open({type:"task",task:t})}><Pencil/>Edit or reschedule</button>
      {t.date&&!t.done&&<button onClick={()=>save({...p,tasks:p.tasks.map(i=>i.id===t.id?{...i,date:""}:i)},"Moved to backlog")}><Archive/>Move to backlog</button>}
      <button onClick={()=>open({type:"weak",item:{...newWeak(),subject:t.subject,title:t.title,date:today}})}><Target/>Log weak area</button>
      <button onClick={()=>open({type:"mock",item:{...newMock(today,t.event,t.subject),title:t.title}})}><ChartNoAxesColumn/>Log mock score</button>
      <button className="red" onClick={()=>save({...p,tasks:p.tasks.filter(i=>i.id!==t.id)},"Task deleted")}><Trash2/>Delete task</button>
    </div>}
  </div>
}
function Time({start,end}:{start:number,end:number}){
  return <div className="time"><b>{fmt(start)}</b><span>{fmt(end)}</span></div>
}
function TaskRow({t,compact=false}:{t:Task,compact?:boolean}){
  const {open,p,today,view}=useApp(),drag=useDrag()
  const compactDate=t.date?dateLabel(t.date)+" · "+fmt(t.start):""
  const overdue=t.date&&t.date<today&&!t.done
  const edit=()=>open({type:"task",task:t})
  const rowDrag=!compact?{draggable:true,onDragStart:(e:DragEvent)=>drag.start(e,t),onDragOver:drag.over,onDragLeave:drag.leave,onDrop:(e:DragEvent)=>drag.drop(e,t.date,t)}:{}
  return <div className={"taskRow"+(compact?" compact":"")+(t.done?" done":"")} {...rowDrag}>
    {!compact&&<><GripVertical className="grip" size={18}/><Time start={t.start} end={t.start+t.duration}/></>}
    <Color sub={t.subject} className="rail"><i/></Color>
    <button className="taskText" onClick={edit}>
      <strong>{t.title}</strong>
      <span className="taskInfo"><Tag sub={t.subject}/><span><Clock3 size={14}/>{dur(t.duration)}</span><i/><span>{compact&&t.date?compactDate:t.kind}</span>{compact&&overdue&&<span className="red">Overdue</span>}</span>
    </button>
    {compact&&view==="Backlog"&&<small className={"priority "+t.priority}>{t.priority}</small>}
    {t.date?<Tick t={t}/>:<button className="link scheduleLink" onClick={()=>open({type:"task",task:prepareTask(p,t,today)})}><CalendarClock size={17}/>Schedule</button>}
    <TaskMenu task={t}/>
  </div>
}
function Fixed({block:b,event:e}:{block?:Block,event?:EventItem}){
  const {open}=useApp()
  const start=b?.start??e!.start,end=b?.end??start+e!.duration
  const title=b?.title||e?.title
  const Icon=e?BriefcaseBusiness:/gym|workout|exercise/i.test(title||"")?Dumbbell:/lunch|dinner|meal|breakfast/i.test(title||"")?Utensils:AlarmClock
  return <button className="taskRow fixed" onClick={()=>open(e?{type:"event",item:e}:{type:"settings"})}>
    <span className="grip"/><Time start={start} end={end}/>
    <span className="rail"><i/></span>
    <span className="fixedName"><Icon size={18}/>{title}{e?" · "+e.kind:""}</span><span className="fixedDuration">{dur((end-start+1440)%1440)}</span>
    <LockKeyhole size={16}/>
  </button>
}
export function TipList({limit=30}:{limit?:number}){
  const {p,today,add}=useApp()
  const suggestions=tips(p,today).slice(0,limit)
  return <div className="tipList">{suggestions.length?suggestions.map((t,i)=><div key={i} className="tip">
    <TopicIcon sub={t.subject}/><div className="flexText"><strong>{t.title}</strong><small>{t.subject} · {t.reason}</small></div>
    <IconButton label={"Add revision for "+t.title} className="plus" onClick={()=>add({title:t.title,subject:t.subject,kind:"Revision",duration:30,weakId:t.weakId,event:t.event||"",priority:"High"},today)}><Plus size={19}/></IconButton>
  </div>):<Empty text="Log a weak area or mock score to get suggestions. Completed topics return for review after three days."/>}</div>
}
function Revise(){
  const {open}=useApp()
  return <section className="card sideCard">
    <div className="sectionHead"><h2><Sparkles className="blue" size={21}/>Revise next</h2><button className="link" onClick={()=>open({type:"revision"})}>View all</button></div>
    <TipList limit={3}/>
  </section>
}
export function Upcoming({all=false}:{all?:boolean}){
  const {p,today,go,open}=useApp()
  const events=upcoming(p,today).slice(0,all?Infinity:3)
  return <section className="card sideCard">
    <div className="sectionHead"><h2><CalendarDays className="blue" size={20}/>Upcoming</h2><button className="link" onClick={()=>go("Interview prep")}>View all</button></div>
    {events.length?events.map(e=><button key={e.id} className="eventRow" onClick={()=>open({type:"event",item:e})}><Company item={e}/><div className="flexText"><strong>{e.title}</strong><small>{e.kind} · {dateLabel(e.date)}</small></div><span className={"countdown"+(e.date<=shift(today,3)?" soon":"")}>{countdown(e.date,today)}</span></button>):<Empty text="No upcoming interviews or assessments." action={()=>go("Interview prep")} label="Interview prep"/>}
  </section>
}
export function Daily(){
  const {p,date,today,add,open}=useApp()
  const [filter,setFilter]=useState("All")
  const tasks=p.tasks.filter(t=>t.date===date)
  const items=[...tasks.filter(t=>filter==="All"||filter==="Study only"||(filter==="Done"?t.done:!t.done)).map(t=>({start:t.start,id:t.id,node:<TaskRow key={t.id} t={t}/>})),
    ...filter==="All"?[
      ...p.blocks.filter(b=>b.days.includes(wd(date))).map(b=>({start:b.start,id:b.id,node:<Fixed key={b.id} block={b}/> })),
      ...p.events.filter(e=>e.date===date).map(e=>({start:e.start,id:e.id,node:<Fixed key={e.id} event={e}/> }))
    ]:[]].sort((a,b)=>a.start-b.start)
  return <div className="columns">
    <section className="card schedule">
      <div className="sectionHead">
        <h2>{date===today?"Today's schedule":"Schedule"}</h2>
        <label className="filter"><ListFilter size={17}/>{filter==="All"?"Filter":filter}<ChevronDown size={14}/>
          <Pick label="Filter schedule" value={filter} change={setFilter} items={["All","Study only","Pending","Done"]}/>
        </label>
      </div>
      {items.map(i=>i.node)}
      {!items.length?<Empty text={filter==="All"?"No sessions planned for this day.":"No matching tasks."} action={()=>filter==="All"?add({},date):setFilter("All")} label={filter==="All"?"Add a task":"Show all"}/>:<button className="addRow" onClick={()=>add({},date)}><Plus size={17}/>Add task</button>}
    </section>
    <aside><Revise/><Upcoming/><button className="card inlineAction" onClick={()=>open({type:"settings"})}><Settings2 size={19}/>Study hours & routines<ChevronRight size={17}/></button></aside>
  </div>
}
export function Weekly(){
  const {p,date,today,go,open,add}=useApp(),drag=useDrag()
  const days=Array.from({length:7},(_,i)=>shift(date,i))
  const backlog=p.tasks.filter(t=>!t.done&&!t.date)
  const [fixed,setFixed]=useState(true)
  function chip(t:Task){
    return <div key={t.id} className={"weekTask c"+subjectIndex(t.subject)+(t.done?" done":"")} draggable onDragStart={e=>drag.start(e,t)}>
      <button onClick={()=>open({type:"task",task:t})}><small>{t.date?fmt(t.start)+" · ":""}{dur(t.duration)}</small><strong>{t.title}</strong></button>
      <div><Tag sub={t.subject}/>{t.date&&<Tick t={t}/>}</div>
    </div>
  }
  return <section className="card week">
    <div className="sectionHead"><h2>Study schedule</h2><label className="check"><input type="checkbox" checked={fixed} onChange={e=>setFixed(e.target.checked)}/>Show routines</label></div>
    <div className="boardScroll"><div className="board">{days.map(k=>{
      const tasks=p.tasks.filter(t=>t.date===k), d=p.days[wd(k)]
      const list=[...tasks.map(t=>({start:t.start,node:chip(t)})),
        ...p.events.filter(e=>e.date===k).map(e=>({start:e.start,node:<button className="wkfixed eventChip" key={e.id} onClick={()=>open({type:"event",item:e})}>{fmt(e.start)} · {e.title}</button>})),
        ...fixed?p.blocks.filter(b=>b.days.includes(wd(k))).map(b=>({start:b.start,node:<button className="wkfixed" key={b.id} onClick={()=>open({type:"settings"})}>{fmt(b.start)} · {b.title}</button>})):[]].sort((a,b)=>a.start-b.start)
      return <div className={"dayCol"+(k===today?" current":"")} key={k} onDragOver={drag.over} onDragLeave={drag.leave} onDrop={e=>drag.drop(e,k)}>
        <button className="dayName" onClick={()=>go("Daily plan",k)}><strong>{dateLabel(k,"week")}</strong><small>{d.limit?span(stats(tasks).minutes)+" / "+span(d.limit):"Day off"}</small></button>
        {list.map(i=>i.node)}
        <button className="wkadd" onClick={()=>add({},k)} aria-label={"Add task on "+dateLabel(k)}><Plus size={16}/></button>
      </div>
    })}</div></div>
    <div className="pool" onDragOver={drag.over} onDragLeave={drag.leave} onDrop={e=>drag.drop(e,"")}><h3>Backlog · {backlog.length}</h3><small>Drag a task to a day, or select it to choose a time.</small><div>{backlog.map(chip)}</div></div>
  </section>
}
function WeakCard(){
  const {p,open,today}=useApp()
  const add=()=>open({type:"weak",item:{...newWeak(),date:today,subject:subjectsOf(p)[0]}})
  return <section className="card sideCard"><div className="sectionHead"><h2><Target size={20} className="blue"/>Weak areas</h2><button className="link" onClick={add}><Plus size={16}/>Add</button></div>{p.weak.length?p.weak.map(w=><button key={w.id} className="eventRow" onClick={()=>open({type:"weak",item:w})}><TopicIcon sub={w.subject}/><div className="flexText"><strong>{w.title}</strong><small>{w.subject} · {w.level} priority</small></div><Pencil size={16}/></button>):<Empty text="Keep track of topics that need more practice."/>}</section>
}
export function Backlog(){
  const {p,today,add}=useApp()
  const [subject,setSubject]=useState("All subjects"),[tab,setTab]=useState("Unscheduled")
  const options=["Unscheduled","Overdue","Scheduled","Completed"]
  const tasks=p.tasks.filter(t=>(subject==="All subjects"||t.subject===subject)&&tab===(t.done?"Completed":!t.date?"Unscheduled":t.date<today?"Overdue":"Scheduled"))
    .sort((a,b)=>a.date.localeCompare(b.date)||a.start-b.start)
  return <div className="columns"><section className="card backlog"><div className="sectionHead"><h2>Tasks ({tasks.length})</h2><Pick label="Subject filter" value={subject} items={["All subjects",...new Set([...subjectsOf(p),...p.tasks.map(t=>t.subject)])]} change={setSubject}/></div>
    <div className="seg">{options.map(v=><button key={v} className={tab===v?"selected":""} onClick={()=>setTab(v)}>{v}</button>)}</div>
    {tasks.length?tasks.map(t=><TaskRow key={t.id} t={t} compact/>):<Empty text={"No "+tab.toLowerCase()+" tasks here."} action={()=>add({subject:subject==="All subjects"?subjectsOf(p)[0]:subject},"")} label="Add to backlog"/>}
    </section><aside><WeakCard/><Revise/></aside></div>
}
export function Interviews(){
  const {p,open,add,today}=useApp()
  const events=sortedEvents(p), current=upcoming(p,today)
  const [selected,setEvent]=useState("")
  const ev=events.find(e=>e.id===selected)||current[0]||events[events.length-1]
  const tasks=ev?p.tasks.filter(t=>t.event===ev.id).sort((a,b)=>a.date.localeCompare(b.date)||a.start-b.start):[]
  const {pct,done,total}=stats(tasks)
  const mocks=p.mocks.slice().sort((a,b)=>b.date.localeCompare(a.date))
  const [only,setOnly]=useState(false)
  const results=mocks.filter(m=>!only||!ev||m.event===ev.id)
  return <div className="columns">
    <aside>
    <section className="card prep">
      <div className="sectionHead"><h2>Interviews & assessments</h2></div>
      {ev?<><div className="eventOptions">{[...current,...events.filter(e=>!current.includes(e))].map(e=><button key={e.id} className={ev===e?"selected":""} onClick={()=>setEvent(e.id)}>{e.title} · {dateLabel(e.date)}</button>)}</div>
      <div className="eventDetails">
        <div className="eventRow"><Company item={ev}/><div className="flexText"><strong>{ev.title}</strong><small>{ev.kind} · {dateLabel(ev.date,"year")} at {fmt(ev.start)} · {dur(ev.duration)}</small></div>
        <IconButton label="Edit event" onClick={()=>open({type:"event",item:ev})}><Pencil size={18}/></IconButton></div>
        <div className="tags">{ev.subjects.map(sub=><Tag key={sub} sub={sub}/>)}</div>
        <div className="prepStats"><span>{done} of {total} tasks completed</span><b>{pct}%</b></div><progress max={100} value={pct}/>
      </div>
      {tasks.map(t=><TaskRow key={t.id} t={t} compact/>)}
      {current.includes(ev)&&<button className="addRow" onClick={()=>add({subject:ev.subjects[0]||subjectsOf(p)[0],event:ev.id,priority:"High"},today)}><Plus size={17}/>Add prep task</button>}
      </>:<Empty text="Add an interview or assessment to start planning your preparation."/>}
    </section>
    <section className="card mocks">
      <div className="sectionHead"><h2>Mock tests</h2><button className="link" onClick={()=>open({type:"mock",item:newMock(today,ev?.id,ev?.subjects[0]||subjectsOf(p)[0])})}><Plus size={16}/>Log score</button></div>
      {ev&&<label className="check"><input type="checkbox" checked={only} onChange={e=>setOnly(e.target.checked)}/>Only show tests for {ev.title}</label>}
      {results.length?<><div className="average">{results.length} {results.length===1?"test":"tests"} · Average score <b>{Math.round(results.reduce((a,b)=>a+b.score/b.total,0)*100/results.length)}%</b></div>{results.map(m=><button key={m.id} className="eventRow" onClick={()=>open({type:"mock",item:m})}><TopicIcon sub={m.subject}/><div className="flexText"><strong>{m.title}</strong><small>{m.subject} · {dateLabel(m.date)} · {m.score} of {m.total}{m.notes?" · "+m.notes:""}</small></div><b>{percent(m.score,m.total)}%</b><ChevronRight size={17}/></button>)}</>:<Empty text="Log a mock test to track your scores."/>}
    </section>
    </aside>
    <aside><WeakCard/><Revise/></aside>
  </div>
}
