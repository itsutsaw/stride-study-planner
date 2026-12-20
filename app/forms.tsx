"use client"
import {useState,type FormEvent,type ReactNode} from "react"
import {Plus,Trash2,Settings2,Clock3,CalendarClock,Sparkles,Target,ChevronRight,ChartNoAxesColumn,Check,CalendarDays,WandSparkles,RotateCcw} from "lucide-react"
import {generate,nextSlot,conflict,type Plan,type Block,type Task,type Mock,type Weak,type EventItem} from "./engine"
import {key,now,uid,subjectsOf,weekdays,wd,time,mins,shift,dur,fmt,span,stats,dateLabel,upcoming,sortedEvents,withoutExamples} from "./data"
import {IconButton,DateField,Field,Pick,Subject,Modal,useApp,upsert,timeFor,type Overlay,Empty} from "./ui"
import {newMock,TipList} from "./views"
import Preferences from "./preferences"

function TimeInput({value,onChange,label="Start time"}:{value:number,onChange:(v:number)=>void,label?:string}){
  return <Field label={label}><input type="time" required value={time(value)} onChange={e=>{if(e.target.value)onChange(mins(e.target.value))}}/></Field>
}
function Duration({value,change}:{value:number,change:(v:number)=>void}){
  return <Field label="Duration (minutes)"><input type="number" min={5} max={720} required value={value||""} onChange={e=>change(+e.target.value)}/></Field>
}
function Text({label,value,change,hint}:{label:string,value:string,change:(v:string)=>void,hint?:string}){
  return <Field label={label} full><input autoComplete="off" type="text" placeholder={hint} value={value} maxLength={120} pattern=".*\S.*" required onChange={e=>change(e.target.value)}/></Field>
}
function Notes({value,change}:{value:string,change:(v:string)=>void}){
  return <Field label="Notes (optional)" full><textarea maxLength={3000} rows={2} value={value} onChange={e=>change(e.target.value)}/></Field>
}
function EventPick({value,change}:{value:string,change:(v:string)=>void}){
  const {p}=useApp()
  return <Field label="Linked event" full><select value={value} onChange={e=>change(e.target.value)}><option value="">None</option>{sortedEvents(p).map(e=><option key={e.id} value={e.id}>{e.title} · {e.kind} · {dateLabel(e.date)}</option>)}</select></Field>
}
function Footer({label,del,disabled=false}:{label:string,del?:()=>void,disabled?:boolean}){
  const {open}=useApp()
  return <div className="formFoot full">{del&&<button type="button" className="link red" onClick={del}><Trash2 size={16}/>Delete</button>}<span/><button type="button" className="btn" onClick={()=>open(null)}>Cancel</button><button type="submit" disabled={disabled} className="btn primary">{label}</button></div>
}
function TaskForm({task}:{task:Task}){
  const {p,save,date,today,view}=useApp()
  const [t,set]=useState(task)
  const [message,show]=useState("")
  const patch=(opts:Partial<Task>)=>{set({...t,...opts});show("")}
  const editing=p.tasks.some(x=>x.id===t.id),error=conflict(p,t)
  function submit(e:FormEvent){
    e.preventDefault()
    if(error){show(error);return}
    const item={...t,title:t.title.trim(),done:t.date?t.done:false}
    save({...p,tasks:upsert(p.tasks,item)},!item.date?"Saved to backlog":(item.done?"Completed":"Scheduled")+" · "+dateLabel(item.date)+" at "+fmt(t.start))
  }
  function find(){
    for(let i=0;i<14;i++){
      const k=shift(t.date||today,i)
      const start=nextSlot(p,t,k,k===today?Math.ceil(now()/5)*5:0)
      if(start>=0){patch({date:k,start});return}
    }
    show("No slot is available in the next 14 days. Try a shorter session or save it to the backlog.")
  }
  return <Modal title={editing?"Edit task":"Add task"}>
  <form onSubmit={submit} className="fields">
    <Text label="Task name" value={t.title} change={title=>patch({title})} hint="e.g. Practice graph traversal"/>
    <Subject value={t.subject} change={subject=>patch({subject})}/>
    <Field label="Task type"><Pick value={t.kind} items={["Practice","Revision","Coursework","Mock test","Project","Reading"]} change={kind=>patch({kind})}/></Field>
    <Duration value={t.duration} change={duration=>patch({duration})}/>
    <Field label="Priority"><Pick value={t.priority} items={["High","Medium","Low"]} change={priority=>patch({priority})}/></Field>
    {p.events.length>0&&<EventPick value={t.event} change={event=>patch({event})}/>}
    <div className="seg full">
      <button type="button" className={t.date?"selected":""} onClick={()=>{if(!t.date)set(timeFor(p,t,date<today?today:date));show("")}}>Set date & time</button>
      <button type="button" className={!t.date?"selected":""} onClick={()=>patch({date:"",done:false})}>Backlog</button>
    </div>
    {t.date&&<>
      <DateField value={t.date} change={k=>{set(timeFor(p,t,k));show("")}}/>
      <TimeInput value={t.start} onChange={start=>patch({start})}/>
      <div className="full findRow"><small>{t.start+t.duration<=1440?"Ends at "+fmt(t.start+t.duration):"Ends after midnight"}</small><button type="button" className="link" onClick={find}><CalendarClock size={16}/>Find a free slot</button></div>
      {(message||error)&&<div className="full error" role="alert">{message||error}</div>}
    </>}
    <Notes value={t.notes} change={notes=>patch({notes})}/>
    {t.date&&<label className="check full"><input type="checkbox" checked={t.done} onChange={e=>patch({done:e.target.checked})}/>Completed</label>}
    <Footer label={editing?"Save changes":t.date?"Add task":"Add to backlog"} del={editing?()=>save({...p,tasks:p.tasks.filter(x=>x.id!==t.id)},"Task deleted"):undefined}/>
  </form></Modal>
}
export function resolveConflicts(p:Plan,today:string){
  const tasks=p.tasks.filter(t=>t.done||!t.date||t.date<today)
  let count=0
  for(const t of p.tasks.filter(t=>!t.done&&t.date>=today).sort((a,b)=>a.start-b.start)){
    if(conflict({...p,tasks},t)){count++;tasks.push({...t,date:"",start:0})}
    else tasks.push(t)
  }
  return {plan:{...p,tasks},count}
}
export function ConflictNote({n}:{n:number}){
  return n?<div className="error full">{n} unfinished {n===1?"task conflicts":"tasks conflict"} with this change and will move to the backlog.</div>:null
}
function EventForm({item}:{item:EventItem}){
  const {p,save,today}=useApp()
  const [ev,set]=useState(item)
  const editing=p.events.some(i=>i.id===ev.id)
  const update=(u:Partial<EventItem>)=>set({...ev,...u})
  const {plan,count}=resolveConflicts({...p,events:upsert(p.events,{...ev,title:ev.title.trim()})},today)
  const overlap=p.events.find(i=>i.id!==ev.id&&i.date===ev.date&&i.start<ev.start+ev.duration&&i.start+i.duration>ev.start)
  function remove(){
    save({...p,events:p.events.filter(i=>i.id!==ev.id),tasks:p.tasks.map(t=>t.event===ev.id?{...t,event:""}:t),mocks:p.mocks.map(m=>m.event===ev.id?{...m,event:""}:m)},"Event removed. Tasks and mock scores kept.")
  }
  return <Modal title={editing?"Edit event":"Add event"}><form className="fields" onSubmit={e=>{e.preventDefault();save(plan,"Event saved"+(count?" · "+count+" moved to backlog":""))}}>
    <Text label="Company or assessment name" value={ev.title} change={title=>update({title})} hint="e.g. Microsoft or ML midterm"/>
    <Field label="Event type"><Pick value={ev.kind} items={["Technical interview","HR interview","Online assessment","Course assessment","Interview","Mock interview","Project review"]} change={kind=>update({kind})}/></Field>
    <DateField value={ev.date} change={date=>update({date})}/>
    <TimeInput value={ev.start} onChange={start=>update({start})}/>
    <Duration value={ev.duration} change={duration=>update({duration})}/>
    <div className="full"><h3>Subjects to prepare</h3><div className="multi">{[...new Set([...subjectsOf(p),...ev.subjects])].map(s=><button type="button" key={s} aria-pressed={ev.subjects.includes(s)} onClick={()=>update({subjects:ev.subjects.includes(s)?ev.subjects.filter(v=>s!==v):[...ev.subjects,s]})}>{ev.subjects.includes(s)&&<Check size={14}/>}{s}</button>)}</div></div>
    <small className="full">Link tasks to this event to schedule them before it starts.</small>
    {overlap&&<div className="error full">This event overlaps with {overlap.title}.</div>}
    {ev.start+ev.duration>1440&&<div className="error full">Choose a session that ends by midnight.</div>}
    <ConflictNote n={count}/>
    <Footer disabled={!!overlap||ev.start+ev.duration>1440} label={editing?"Save changes":"Add event"} del={editing?remove:undefined}/>
  </form></Modal>
}
function WeakForm({item}:{item:Weak}){
  const {p,save,today}=useApp()
  const [w,set]=useState(item)
  const editing=p.weak.some(i=>i.id===w.id)
  const remove=()=>save({...p,weak:p.weak.filter(i=>i.id!==w.id)},"Weak area removed")
  return <Modal title={editing?"Edit weak area":"Log weak area"}><form className="fields" onSubmit={e=>{e.preventDefault();save({...p,weak:upsert(p.weak,{...w,title:w.title.trim(),date:today})},"Weak area saved")}}>
    <Text label="Topic" value={w.title} change={title=>set({...w,title})} hint="e.g. Deadlock prevention"/>
    <Subject value={w.subject} change={subject=>set({...w,subject})}/>
    <Field label="Revision priority"><Pick value={w.level} items={["High","Medium","Low"]} change={level=>set({...w,level})}/></Field>
    {editing&&<button type="button" className="link full" onClick={remove}><Check size={17}/>Mark as mastered</button>}
    <Footer label="Save topic" del={editing?remove:undefined}/>
  </form></Modal>
}
function MockForm({item}:{item:Mock}){
  const {p,save,today}=useApp()
  const [m,set]=useState(item)
  const editing=p.mocks.some(i=>i.id===m.id)
  const patch=(u:Partial<Mock>)=>set({...m,...u})
  return <Modal title={editing?"Edit mock test":"Log mock test"}><form className="fields" onSubmit={e=>{e.preventDefault();save({...p,mocks:upsert(p.mocks,{...m,title:m.title.trim()})},"Mock score saved")}}>
    <Text label="Test or topic" value={m.title} change={title=>patch({title})} hint="e.g. Graph algorithms"/>
    <Subject value={m.subject} change={subject=>patch({subject})}/>
    <DateField max={today} value={m.date} change={date=>patch({date})}/>
    <Field label="Score"><input type="number" required step="any" min={0} max={m.total} defaultValue={editing?m.score:""} onChange={e=>patch({score:+e.target.value})}/></Field>
    <Field label="Out of"><input type="number" step="any" min={0.01} required defaultValue={m.total} onChange={e=>patch({total:+e.target.value})}/></Field>
    {p.events.length>0&&<EventPick value={m.event} change={event=>patch({event})}/>}
    <Notes value={m.notes} change={notes=>patch({notes})}/>
    <Footer label="Save score" del={editing?()=>save({...p,mocks:p.mocks.filter(i=>i.id!==m.id)},"Mock score removed"):undefined}/>
  </form></Modal>
}
function PlanForm(){
  const {p,date,today,open,save,go,add}=useApp()
  const [from,setFrom]=useState(date<today?today:date)
  const [replan,set]=useState(true)
  const result=generate(p,from,from===today?now():0,replan,today)
  const {placed,remaining}=result
  return <Modal title="Plan your week">
    <form className="fields" onSubmit={e=>{e.preventDefault();save({...p,tasks:result.tasks},placed+" scheduled · "+remaining+" in backlog");go("Weekly overview",from)}}>
      <DateField value={from} min={today} change={setFrom} label="Start date"/>
      <Field label="End date"><input readOnly value={dateLabel(shift(from,6),"year")}/></Field>
      <button type="button" className="settingRow full" onClick={()=>open({type:"settings"})}><Clock3 size={19}/><div><strong>Study hours & routines</strong><small>{span(p.days.reduce((n,d)=>n+d.limit,0))} weekly limit · {p.blocks.length} fixed routines</small></div><ChevronRight/></button>
      <label className="check full"><input type="checkbox" checked={replan} onChange={e=>set(e.target.checked)}/>Reschedule unfinished tasks, including overdue work</label>
      <small className="full">{replan?"Includes backlog tasks, overdue work and open tasks in the selected week.":"Only backlog tasks will move."} Completed work stays in place. Linked deadlines come first, with 10-minute breaks between study sessions.</small>
      <div className="preview full">
        <h3>Schedule preview</h3>
        <div>{Array.from({length:7},(_,i)=>{
          const k=shift(from,i),minutes=stats(result.tasks.filter(t=>t.date===k)).minutes
          return <div key={k}><small>{weekdays[wd(k)].slice(0,3)}</small><div className="meter"><i style={{height:Math.min(100,minutes/Math.max(1,p.days[wd(k)].limit)*100)+"%"}}/></div><small>{span(minutes)}</small></div>
        })}</div>
        <p>{placed} {placed===1?"task":"tasks"} can be scheduled. {remaining?remaining+" will stay in the backlog.":""}</p>
      </div>
      {remaining>0&&<small className="full">Tasks without a slot before their deadline stay in the backlog. Try increasing study time or shortening long tasks.</small>}
      {placed===0&&remaining===0&&<button type="button" className="link full" onClick={()=>add({},"")}><Plus size={16}/>Add a backlog task</button>}
      <Footer label="Generate schedule" disabled={!placed}/>
    </form>
  </Modal>
}
export function DialogContent({modal:m}:{modal:Overlay}){
  const {p,today,save,open,go}=useApp()
  const logWeak=()=>open({type:"weak",item:{title:"",date:today,subject:subjectsOf(p)[0],id:uid(),level:"High"}})
  const logMock=()=>open({type:"mock",item:newMock(today,"",subjectsOf(p)[0])})
  if(m.type==="event")return <EventForm item={m.item}/>
  if(m.type==="task")return <TaskForm task={m.task}/>
  if(m.type==="mock")return <MockForm item={m.item}/>
  if(m.type==="weak")return <WeakForm item={m.item}/>
  if(m.type==="settings")return <Preferences/>
  if(m.type==="plan")return <PlanForm/>
  if(m.type==="revision")return <Modal title="Revise next"><div className="dialogBody">
    <p>Priorities reflect weak areas, recent mock scores, nearby events and time since your last review.</p>
    <div className="actions"><button className="btn" onClick={logWeak}><Target size={17}/>Log weak area</button><button className="btn" onClick={logMock}><ChartNoAxesColumn size={17}/>Log mock</button></div>
    <TipList/></div></Modal>
  if(m.type==="clear")return <Modal title="Clear examples?"><div className="dialogBody">
    <p>This removes the original sample tasks, events, routines, weak areas and mock results, including edits to those examples. New entries and your study hours will stay.</p>
    <div className="formFoot"><span/><button className="btn" onClick={()=>open(null)}>Cancel</button><button className="btn primary" onClick={()=>save(withoutExamples(p),"Examples cleared")}>Clear examples</button></div>
  </div></Modal>
  if(m.type==="alerts"){
    const overdue=p.tasks.filter(t=>t.date&&t.date<today&&!t.done)
    const events=upcoming(p,today).filter(e=>e.date<=shift(today,7))
    return <Modal title="Notifications"><div className="dialogBody alerts">
      {overdue.length>0&&<button className="settingRow" onClick={()=>open({type:"plan"})}><RotateCcw/><div><strong>{overdue.length} overdue</strong><small>Plan a new time for unfinished work</small></div><ChevronRight/></button>}
      {events.map(e=><button key={e.id} className="settingRow" onClick={()=>open({type:"event",item:e})}><CalendarDays/><div><strong>{e.title} · {e.kind}</strong><small>{dateLabel(e.date,"week")} at {fmt(e.start)}</small></div><ChevronRight/></button>)}
      {!overdue.length&&!events.length&&<Empty text="No overdue tasks or events in the next week."/>}
    </div></Modal>
  }
  return <Modal title="My planner"><div className="dialogBody alerts">
    <button className="settingRow" onClick={()=>open({type:"settings"})}><Settings2/>Study hours & routines<ChevronRight/></button>
    <button className="settingRow" onClick={logWeak}><Target/>Log weak area<ChevronRight/></button>
    <button className="settingRow" onClick={logMock}><ChartNoAxesColumn/>Log mock test<ChevronRight/></button>
    {p.sample&&<button className="settingRow" onClick={()=>open({type:"clear"})}><Trash2/>Clear examples<ChevronRight/></button>}
  </div></Modal>
}
