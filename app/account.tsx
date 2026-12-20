"use client"
import {createContext,useContext,useEffect,useRef,useState,type ChangeEvent} from "react"
import {ArrowUpFromLine,Download,UserRound,Settings2,Sun,Moon,LogOut,Trash2,Target,ChartNoAxesColumn,BookOpen,NotebookPen} from "lucide-react"
import {Modal,useApp} from "./ui"
import {newMock} from "./views"
import {EditProfile} from "./student"
import {key,uid,subjectsOf} from "./data"
import type {Plan} from "./engine"
import {backupSchema,byteLimit} from "./validation"
export type Account={account:string;name:string;email:string;version:number;plan:Plan|null}
export const AccountContext=createContext<{user:Account,logout:()=>Promise<void>,demo:boolean,resetDemo:()=>void}>(null!)
export const useAccount=()=>useContext(AccountContext)
export const headersFor=(user:Account)=>({"Content-Type":"application/json","X-Stride-Client":"web","X-Stride-Account":user.account})
export function Theme({simple=false}:{simple?:boolean}){
  const [dark,setDark]=useState(false)
  useEffect(()=>{setDark(document.documentElement.dataset.theme==="dark")},[])
  return <button aria-label={dark?"Use light mode":"Use dark mode"} className={simple?"icon":"settingRow"} onClick={()=>{
    const next=dark?"light":"dark"
    document.documentElement.dataset.theme=next
    try{localStorage.setItem("stride_theme",next)}catch{}
    setDark(!dark)
  }}>{dark?<Sun size={19}/>:<Moon size={19}/>}{!simple&&(dark?"Use light mode":"Use dark mode")}</button>
}
export function LegalLinks(){
  return <div className="legalLinks"><a href="/privacy" target="_blank" rel="noopener">Privacy policy</a><a href="/terms" target="_blank" rel="noopener">Terms of use</a></div>
}
export function exportPlan(plan:Plan){
  const blob=new Blob([JSON.stringify({format:"stride-backup",version:1,exported:new Date().toISOString(),plan})],{type:"application/json"})
  const url=URL.createObjectURL(blob), a=document.createElement("a")
  a.href=url;a.download="Stride-"+key()+".json";document.body.appendChild(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(url),15000)
}
function Backup(){
  const {p,save}=useApp()
  const [error,setError]=useState("")
  const [selected,setSelected]=useState<Plan|null>(null)
  async function choose(e:ChangeEvent<HTMLInputElement>){
    const file=e.target.files?.[0]
    setError("");setSelected(null)
    if(!file)return
    try{
      if(file.size>byteLimit*2)throw Error()
      const record=backupSchema.parse(JSON.parse(await file.text()))
      if(new Blob([JSON.stringify(record.plan)]).size>byteLimit-1000)throw Error()
      setSelected({...record.plan,profile:record.plan.profile||p.profile})
    }catch{setError("Choose a valid Stride JSON backup. The planner must fit within 1.5 MB.")}
  }
  return <Modal title="Backup & restore"><div className="dialogBody">
    <p>Download your subjects, timetable, routines, tasks, mock scores and revision history. Keep this file private.</p>
    <button className="btn primary" onClick={()=>exportPlan(p)}><Download size={18}/>Download backup</button>
    <label className="field"><span>Restore from a Stride backup</span><input type="file" accept="application/json,.json" onChange={choose}/></label>
    {error&&<div className="error" role="alert">{error}</div>}
    {selected&&<><p>{selected.tasks.length} tasks · {selected.events.length} events · {selected.mocks.length} mock tests</p><div className="error">Restoring replaces your current planner. Download a copy of it first if you want to keep it.</div>
      <button className="btn primary" onClick={()=>save(selected,"Backup restored")}><ArrowUpFromLine size={16}/>Replace planner with backup</button></>}
  </div></Modal>
}
export function AccountDialog({panel,remove}:{panel:string;remove:()=>Promise<string>}){
  const {p,open,save,today}=useApp()
  const {user,demo,logout,resetDemo}=useAccount()
  const [phrase,setPhrase]=useState(""), [error,setError]=useState(""), [busy,setBusy]=useState(false)
  const profile=p.profile||{name:user.name,goal:"Placements",subjects:subjectsOf(p)}
  if(panel==="student")return <Modal title="Profile & subjects" wide><EditProfile profile={profile} onSave={next=>save({...p,profile:next},"Profile updated")}/></Modal>
  if(panel==="backup")return <Backup/>
  if(panel==="delete")return <Modal title="Delete Stride account?"><div className="dialogBody"><p>This permanently removes your Stride profile and all saved planner data for <strong>{user.email}</strong>. Your Google account and downloaded backups are unaffected.</p>
    <button className="link" onClick={()=>exportPlan(p)}><Download size={17}/>Download a backup first</button>
    <label className="field"><span>Type DELETE to confirm</span><input autoComplete="off" value={phrase} onChange={e=>setPhrase(e.target.value)}/></label>
    {error&&<p className="error">{error}</p>}
    <div className="formFoot"><span/><button className="btn" onClick={()=>open(null)}>Cancel</button><button disabled={phrase!=="DELETE"||busy||demo} className="btn destructive" onClick={async()=>{setBusy(true);setError(await remove());setBusy(false)}}>Delete my account</button></div></div></Modal>
  const sub=subjectsOf(p)[0]
  return <Modal title="My planner"><div className="dialogBody alerts account">
    <div className="identity"><strong>{profile.name}</strong><small>{profile.goal} · {demo?"Preview session":user.email}</small></div>
    <button className="settingRow" onClick={()=>open({type:"student"})}><UserRound size={19}/>Profile & subjects</button>
    <button className="settingRow" onClick={()=>open({type:"settings"})}><Settings2 size={19}/>Study hours & routines</button>
    <div className="quick"><button className="settingRow" onClick={()=>open({type:"weak",item:{id:uid(),subject:sub,title:"",date:today,level:"High"}})}><Target size={19}/>Log weak area</button>
    <button className="settingRow" onClick={()=>open({type:"mock",item:newMock(today,"",sub)})}><ChartNoAxesColumn size={19}/>Log mock test</button></div>
    <Theme/>
    <button className="settingRow" onClick={()=>open({type:"backup"})}><Download size={19}/>Backup & restore</button>
    {demo&&<button className="settingRow" onClick={resetDemo}><NotebookPen size={19}/>Try new student setup</button>}
    {p.sample&&<button className="settingRow" onClick={()=>open({type:"clear"})}><Trash2 size={19}/>Clear examples</button>}
    {error&&<p className="error">{error}</p>}
    <div className="formFoot">{!demo&&<button className="link red" onClick={()=>open({type:"delete"})}>Delete account</button>}<span/><button className="btn" onClick={async()=>{try{await logout()}catch{setError("Sign-out could not finish. Please retry.")}}}><LogOut size={17}/>{demo?"Exit preview":"Sign out"}</button></div>
    <LegalLinks/>
  </div></Modal>
}
