"use client"
import {useState,useRef,useEffect} from "react"
import {CalendarCheck2,CalendarDays,BriefcaseBusiness,Layers3,Settings,Bell,ChevronDown,ChevronLeft,ChevronRight,Plus,WandSparkles,X,Undo2,Clock3,Flame,CalendarRange,ChartNoAxesColumn,Check} from "lucide-react"
import {subjectsOf,key,dateLabel,shift,stats,span,streak,upcoming,uid} from "./data"
import type {Plan,Task} from "./engine"
import {Context,IconButton,prepareTask,useApp,type State,type View,type Overlay} from "./ui"
import {Daily,Weekly,Interviews,Backlog} from "./views"
import {DialogContent} from "./forms"
import Analytics from "./analytics"
import {AccountDialog,headersFor,useAccount,exportPlan,LegalLinks} from "./account"
import {Renew} from "./gate"
const views:View[]=["Daily plan","Weekly overview","Interview prep","Backlog","Analytics"]
const icons=[CalendarCheck2,CalendarDays,BriefcaseBusiness,Layers3,ChartNoAxesColumn]
function Header({initials}:{initials:string}){
  const {p,view,go,today,open}=useApp()
  const count=upcoming(p,today).filter(e=>e.date<=shift(today,7)).length+p.tasks.filter(t=>!t.done&&t.date&&t.date<today).length
  return <header className="top"><div className="wrap bar">
    <button className="brand" onClick={()=>go("Daily plan",today)}><img src="/favicon.svg" alt=""/>Stride</button>
    <nav>{views.map((v,i)=>{
      const Icon=icons[i]
      return <button key={v} aria-label={v} className={v===view?"active":""} aria-current={v===view?"page":undefined} onClick={()=>go(v)}><Icon size={19}/><span className="navFull">{v}</span><span className="navShort">{["Daily","Weekly","Interviews","Backlog","Stats"][i]}</span></button>
    })}</nav>
    <div className="utilities">
      <IconButton label="Study settings" onClick={()=>open({type:"settings"})}><Settings size={21}/></IconButton>
      <IconButton label="Notifications" className="bell" onClick={()=>open({type:"alerts"})}><Bell size={21}/>{count>0&&<i/>}</IconButton>
      <span className="line"/><button className="profile" aria-label="Planner menu" onClick={()=>open({type:"profile"})}><span>{initials}</span><ChevronDown size={16}/></button>
    </div>
  </div></header>
}
function PageHead(){
  const {go,view,date,today,open,add,p}=useApp()
  const week=view===views[1],schedule=week||view===views[0]
  const jump=(by:number)=>go(view,shift(date,by*(week?7:1)))
  const ref=useRef<HTMLInputElement>(null)
  return <div className="pageHead">
    <div className="pageTitle"><h1>{view}</h1>
    {schedule&&<div className="daySelect">
      <IconButton label={week?"Previous week":"Previous day"} onClick={()=>jump(-1)}><ChevronLeft size={18}/></IconButton>
      <div className="date">
        <button aria-label="Choose a date" onClick={()=>ref.current?.showPicker?ref.current.showPicker():ref.current?.click()}>{week?dateLabel(date)+" – "+dateLabel(shift(date,6)):dateLabel(date,"long")}<ChevronDown size={15}/></button>
        <input ref={ref} type="date" value={date} tabIndex={-1} aria-label="Selected date" onChange={e=>{if(e.target.value)go(view,e.target.value)}}/>
      </div>
      <IconButton label={week?"Next week":"Next day"} onClick={()=>jump(1)}><ChevronRight size={18}/></IconButton>
      {date!==today&&<button className="link today" onClick={()=>go(view,today)}>Today</button>}
    </div>}
    </div>
    <div className="actions">{view===views[2]?<>
      <button className="btn" onClick={()=>open({type:"mock",item:{id:uid(),title:"",subject:subjectsOf(p)[0],date:today,score:0,total:100,event:"",notes:""}})}><ChartNoAxesColumn size={18}/>Log mock</button>
      <button className="btn primary" onClick={()=>open({type:"event",item:{id:uid(),title:"",kind:"Technical interview",date:shift(today,7),start:600,duration:60,subjects:[]}})}><Plus size={19}/>Add event</button>
    </>:<>
      <button className="btn" onClick={()=>open({type:"plan"})}><WandSparkles className="blue" size={18}/>Plan week</button>
      <button className="btn primary" onClick={()=>add()}><Plus size={20}/>Add task</button>
    </>}</div>
  </div>
}
function Progress(){
  const {p,today,date,view}=useApp()
  const week=view==="Weekly overview"
  const {done,total,pct,studied,minutes}=stats(p.tasks.filter(t=>t.date>=date&&t.date<=shift(date,week?6:0)))
  const n=streak(p,today)
  return <div className="hero">
    <div className="art"/>
    <div className="summary">
      <div className="ring">
        <svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" stroke="#d4e3ff"/><circle cx="50" cy="50" r="44" stroke="#3565f4" pathLength={100} strokeDasharray={pct+" 100"} strokeLinecap={pct?"round":"butt"}/></svg>
        <strong>{pct}%</strong>
      </div>
      <div className="progressText"><h2>{week?"Weekly progress":date===today?"Today's progress":"Daily progress"}</h2><p>{done} of {total} tasks completed</p></div>
      <span className="divider"/>
      <div className="metric"><div><Clock3 size={18} className="blue"/>Study time</div><b>{span(studied)} <em>/ {span(minutes)}</em></b></div>
      <span className="divider"/>
      <div className="metric"><div><Flame size={19} color="#ff791e" fill="#ff9839"/>Study streak</div><b>{n} {n===1?"day":"days"}</b></div>
    </div>
  </div>
}

export default function Planner({initial,version,initials}:{initial:Plan,version:number,initials:string}){
  const {user,demo,logout}=useAccount()
  const [plan,setPlan]=useState(initial)
  const [today,setToday]=useState("")
  const [date,setDate]=useState("")
  const [view,setView]=useState<View>("Daily plan")
  const [modal,open]=useState<Overlay|null>(null)
  const [toast,notify]=useState<{msg:string,prev?:Plan}|null>(null)
  const [issue,setIssue]=useState(0)
  const revision=useRef(version), queued=useRef<Plan|null>(null), busy=useRef(false), failed=useRef(false)
  useEffect(()=>{
    const k=key()
    setToday(k);setDate(k);setPlan(initial)
    const clock=setInterval(()=>{const next=key();setToday(prev=>{if(next!==prev)setDate(d=>d===prev?next:d);return next})},60000)
    function guard(e:BeforeUnloadEvent){if(busy.current||queued.current){e.preventDefault();e.returnValue=true}}
    window.addEventListener("beforeunload",guard)
    return ()=>{clearInterval(clock);window.removeEventListener("beforeunload",guard)}
  },[])
  useEffect(()=>{if(toast){const t=setTimeout(()=>notify(null),5500);return ()=>clearTimeout(t)}},[toast])
  async function persist(){
    if(busy.current||failed.current||demo)return
    busy.current=true
    while(queued.current){
      const data:Plan=queued.current
      queued.current=null
      let status=0
      try{
        const res=await fetch("/api/plan",{method:"PUT",headers:headersFor(user),body:JSON.stringify({plan:data,version:revision.current})})
        status=res.status
        if(!res.ok)throw new Error("save")
        revision.current=(await res.json() as {version:number}).version
      }catch{
        if(!queued.current)queued.current=data
        setIssue(status||1);if(status===401)open(null);failed.current=true;break
      }
    }
    busy.current=false
  }
  if(!plan||!today||!date)return <div className="loading"><img src="/favicon.svg" alt=""/>Stride</div>
  const p=plan
  function save(next:Plan,msg?:string){
    setPlan(next);if(!demo){queued.current=next;void persist()}open(null);notify(msg?{msg,prev:p}:null)
  }
  function go(v:View,k?:string){
    setView(v);if(k)setDate(k);open(null);window.scrollTo(0,0)
  }
  const add:State["add"]=(opts={},k=view==="Backlog"?"":date<today?today:date)=>open({type:"task",task:prepareTask(p,opts,k)})
  function toggle(t:Task){
    if(!t.date&&!t.done){open({type:"task",task:prepareTask(p,t,today)});return}
    save({...p,tasks:p.tasks.map(i=>i.id===t.id?{...i,done:!t.done}:i)},t.done?"Task reopened":"Task completed")
  }
  async function remove(){
    if(demo||busy.current||queued.current)return "Save all pending changes first."
    try{
      const res=await fetch("/api/plan",{method:"DELETE",headers:headersFor(user),body:JSON.stringify({version:revision.current,confirm:"DELETE"})})
      if(!res.ok)return "Could not delete this planner. Refresh and try again."
      try{localStorage.setItem("stride_signout",String(Date.now()))}catch{}
      location.replace("/")
      return ""
    }catch{return "Unable to reach the server. Please retry."}
  }
  const monogram=p.profile?.name.trim().split(/\s+/).map(s=>s.charAt(0)).slice(0,2).join("").toUpperCase()||initials.toUpperCase()
  return <Context.Provider value={{p,view,today,date,open,save,go,add,toggle,warn:msg=>notify({msg})}}>
    <Header initials={monogram}/>
    {demo&&<div className="demoBar"><span>Sample planner · Changes are temporary</span><button onClick={()=>void logout()}>Exit preview</button></div>}
    {issue===401?<Renew owner={user.account} retry={()=>{failed.current=false;setIssue(0);void persist()}} backup={()=>exportPlan(plan)}/>:issue!==0&&<div className="saveError" role="alert">{issue===409?"Your plan changed in another tab. Reload to use the saved version.":issue===413?"Storage limit reached. Export a backup and remove some older records.":issue===400?"A planner entry could not be saved. Check your recent changes.":"Your changes are not saved. Keep this tab open and retry."} <button onClick={()=>exportPlan(p)}>Back up changes</button>
      {issue===409?<button onClick={()=>{queued.current=null;location.reload()}}>Reload</button>:<button onClick={()=>{failed.current=false;setIssue(0);void persist()}}>Retry</button>}
    </div>}
    <main className="wrap">{view==="Analytics"?<Analytics/>:<><PageHead/>
      {(view===views[0]||view===views[1])&&<Progress/>}
      {view===views[0]?<Daily/>:view===views[1]?<Weekly/>:view===views[2]?<Interviews/>:<Backlog/>}</>}
      {p.sample&&<div className="sample">Your planner includes example entries. <button onClick={()=>open({type:"clear"})}>Clear examples</button></div>}
    </main><LegalLinks/>
    {modal&&(["profile","student","backup","delete"].includes(modal.type)?<AccountDialog key={modal.type} panel={modal.type} remove={remove}/>:<DialogContent key={modal.type} modal={modal}/>)}
    {toast&&<div className="toast" role="status">{toast.prev&&<Check size={18}/>}<span>{toast.msg}</span>{toast.prev&&<button onClick={()=>save(toast.prev!)}><Undo2 size={15}/>Undo</button>}<IconButton label="Dismiss" onClick={()=>notify(null)}><X size={16}/></IconButton></div>}
  </Context.Provider>
}
