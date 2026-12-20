"use client"
import {createContext,useContext,useEffect,useRef,type ReactNode} from "react"
import {CodeXml,Database,Monitor,Network,BrainCircuit,GraduationCap,Shapes,BookOpen,Plus,Check,X,BriefcaseBusiness,CalendarDays,ChevronDown} from "lucide-react"
import {key,now,freshTask,subjects,subjectsOf,subjectIndex,subjectNames,shift,wd} from "./data"
import {nextSlot,type Plan,type Task,type Mock,type Weak,type EventItem,type Block} from "./engine"

export type View="Daily plan"|"Weekly overview"|"Interview prep"|"Backlog"|"Analytics"
export type Overlay={type:"task",task:Task}|{type:"event",item:EventItem}|{type:"mock",item:Mock}|{type:"weak",item:Weak}|{type:"settings"|"plan"|"revision"|"alerts"|"profile"|"clear"|"student"|"backup"|"delete"}
export type State={
  p:Plan, date:string, today:string,view:View,
  go:(v:View,k?:string)=>void,open:(m:Overlay|null)=>void,
  save:(p:Plan,msg?:string)=>void, warn:(msg:string)=>void,
  add:(opts?:Partial<Task>,k?:string)=>void,toggle:(t:Task)=>void
}
export const Context=createContext<State>(null!)
export const useApp=()=>useContext(Context)
export function upsert<T extends {id:string}>(items:T[],item:T){
  return items.some(i=>i.id===item.id)?items.map(i=>i.id===item.id?item:i):[item,...items]
}
export function timeFor(p:Plan,t:Task,k:string){
  if(!k)return {...t,date:""}
  const earliest=k===key()?Math.ceil(now()/15)*15:0
  const start=nextSlot(p,t,k,earliest)
  return {...t,date:k,start:start<0?p.days[wd(k)].start:start}
}
export function prepareTask(p:Plan,opts:Partial<Task>,k:string){
  const t={...freshTask(),subject:subjectsOf(p)[0],...opts}
  if(!k)return t
  const a=timeFor(p,t,k)
  if(k===key()&&a.start<now()){
    for(let i=1;i<=7;i++){
      const date=shift(k,i),start=nextSlot(p,t,date,0)
      if(start>=0)return {...t,date,start}
    }
    return t
  }
  return a
}
export function IconButton({label,children,onClick,className=""}:{label:string,children:ReactNode,onClick:()=>void,className?:string}){
  return <button type="button" className={"icon "+className} title={label} aria-label={label} onClick={onClick}>{children}</button>
}
export function Tick({t}:{t:Task}){
  const {toggle}=useApp()
  return <button type="button" className={"tick "+(t.done?"checked":"")} role="checkbox" aria-checked={t.done} aria-label={(t.done?"Reopen ":"Complete ")+t.title} onClick={()=>toggle(t)}><Check size={15} strokeWidth={3}/></button>
}
export function Color({sub,children,className=""}:{sub:string,children:ReactNode,className?:string}){
  return <span className={"tone c"+subjectIndex(sub)+" "+className}>{children}</span>
}
export const Tag=({sub}:{sub:string})=><Color sub={sub} className="tag">{sub}</Color>
export function TopicIcon({sub}:{sub:string}){
  const Icon=[CodeXml,Database,Monitor,Network,BrainCircuit,GraduationCap,Shapes,BookOpen][subjects.indexOf(sub)]||BookOpen
  return <Color sub={sub} className="subjectIcon"><Icon size={21}/></Color>
}
export function Company({item}:{item:EventItem}){
  const name=item.title.toLowerCase()
  return <span className="company">{name==="microsoft"?<svg width="24" height="24" viewBox="0 0 23 23">{["#f35325","#81bc06","#05a6f0","#ffba08"].map((v,i)=><rect key={v} x={i%2*12} y={Math.floor(i/2)*12} width="11" height="11" fill={v}/>)}</svg>:name==="google"?<svg width="25" height="25" viewBox="0 0 24 24">
  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.76h3.57c2.09-1.93 3.28-4.77 3.28-8.08z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.67l-3.57-2.76c-.99.66-2.25 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.16v2.84C3.97 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.1a6.64 6.64 0 0 1 0-4.2V7.06H2.16a11 11 0 0 0 0 9.88z"/><path fill="#EA4335" d="M12 5.37c1.62 0 3.06.56 4.2 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1a11 11 0 0 0-9.84 6.06L5.84 9.9C6.71 7.3 9.14 5.37 12 5.37z"/></svg>:item.kind==="Course assessment"?<GraduationCap/>:<BriefcaseBusiness/>}</span>
}
export function Empty({text,action,label}:{text:string,action?:()=>void,label?:string}){
  return <div className="empty"><p>{text}</p>{action&&<button type="button" className="link" onClick={action}><Plus size={16}/>{label}</button>}</div>
}
export function Modal({title,children,wide=false}:{title:string,children:ReactNode,wide?:boolean}){
  const {open}=useApp()
  const ref=useRef<HTMLDialogElement>(null)
  useEffect(()=>{
    const el=ref.current!
    el.showModal()
    document.body.style.overflow="hidden"
    return ()=>{el.close();document.body.style.overflow=""}
  },[])
  return <dialog className={wide?"wide":""} ref={ref} aria-label={title} onCancel={()=>open(null)} onClick={e=>{if(e.target===ref.current)open(null)}}>
    <div className="modalInside">
    <div className="modalHead"><h2>{title}</h2><IconButton label="Close" onClick={()=>open(null)}><X size={21}/></IconButton></div>
    {children}</div></dialog>
}
export function Field({label,children,full=false}:{label:string,children:ReactNode,full?:boolean}){
  return <label className={"field "+(full?"full":"")}><span>{label}</span>{children}</label>
}
export function Pick({value,items,change,label}:{value:string,items:string[],change:(v:string)=>void,label?:string}){
  return <select aria-label={label} value={value} onChange={e=>change(e.target.value)}>{items.map(v=><option key={v} value={v}>{v}</option>)}</select>
}
export function Subject({value,change}:{value:string,change:(v:string)=>void}){
  const {p}=useApp()
  const list=Array.from(new Set([...subjectsOf(p),value]))
  return <Field label="Subject"><select value={value} onChange={e=>change(e.target.value)}>{list.map(s=>{
    const long=subjectNames[subjects.indexOf(s)]
    return <option key={s} value={s}>{!long||s===long?s:s+" · "+long}</option>
  })}</select></Field>
}
export function DateField({value,change,label="Date",min,max}:{value:string,change:(v:string)=>void,label?:string,min?:string,max?:string}){
  return <Field label={label}><input type="date" required min={min||"1900-01-01"} max={max||"9999-12-31"} value={value} onChange={e=>{if(e.target.value)change(e.target.value)}}/></Field>
}
