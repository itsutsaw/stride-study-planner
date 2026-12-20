"use client"
import {useState} from "react"
import {Plus,Trash2} from "lucide-react"
import {time,mins,weekdays,uid} from "./data"
import {type Block,type Day} from "./engine"
import {IconButton,Modal,useApp} from "./ui"
import {ConflictNote,resolveConflicts} from "./forms"

export default function Preferences(){
  const {p,today,save,open}=useApp()
  const [days,setDays]=useState(p.days),[blocks,setBlocks]=useState(p.blocks)
  const [tab,change]=useState("Study hours")
  const patch=(i:number,u:Partial<Day>)=>setDays(days.map((d,j)=>j===i?{...d,...u}:d))
  const edit=(i:number,u:Partial<Block>)=>setBlocks(blocks.map((b,j)=>i===j?{...b,...u}:b))
  const error=days.some(d=>d.limit&&(d.start>=d.end||d.limit>d.end-d.start))?"On each study day, the limit must fit between the start and end times.":blocks.some(b=>!b.title.trim()||!b.days.length||b.start>=b.end)?"Each routine needs a name, at least one day and an end time after the start.":""
  const {plan,count}=resolveConflicts({...p,days,blocks},today)
  return <Modal title="Study settings" wide>
    <form className="prefs" onSubmit={e=>{e.preventDefault();if(!error)save(plan,"Settings saved"+(count?" · "+count+" moved to backlog":""))}}>
      <div className="seg">{["Study hours","Routines"].map(s=><button type="button" className={s===tab?"selected":""} key={s} onClick={()=>change(s)}>{s}</button>)}</div>
      {tab==="Study hours"?<>
        <p>Set your available window and maximum study minutes for each day. Use zero for a day off.</p>
        <div className="dayInput labels"><span>Day</span><span>Start</span><span>End</span><span>Limit (min)</span></div>
        {days.map((d,i)=><div className="dayInput" key={i}>
          <b>{weekdays[i].slice(0,3)}</b>
          <input type="time" aria-label={weekdays[i]+" start"} required value={time(d.start)} onChange={e=>{if(e.target.value)patch(i,{start:mins(e.target.value)})}}/>
          <input type="time" aria-label={weekdays[i]+" end"} required value={time(d.end)} onChange={e=>{if(e.target.value)patch(i,{end:mins(e.target.value)})}}/>
          <input type="number" aria-label={weekdays[i]+" limit in minutes"} min={0} max={1440} required value={d.limit} onChange={e=>patch(i,{limit:+e.target.value})}/>
        </div>)}
        <button type="button" className="link" onClick={()=>setDays(days.map(()=>({...days[0]})))}>Apply Monday to all days</button>
      </>:<>
        <p>Block time for meals, gym, classes or travel. Select the days each routine repeats.</p>
        {blocks.map((b,i)=><div className="routine" key={b.id}>
          <div><input aria-label="Routine name" placeholder="Routine name" value={b.title} maxLength={70} onChange={e=>edit(i,{title:e.target.value})}/>
            <input aria-label="Routine start" type="time" value={time(b.start)} onChange={e=>{if(e.target.value)edit(i,{start:mins(e.target.value)})}}/>
            <input aria-label="Routine end" type="time" value={time(b.end)} onChange={e=>{if(e.target.value)edit(i,{end:mins(e.target.value)})}}/>
            <IconButton label={"Remove "+b.title} onClick={()=>setBlocks(blocks.filter(a=>a.id!==b.id))}><Trash2 size={17}/></IconButton></div>
          <div className="multi">{weekdays.map((day,j)=><button type="button" key={j} aria-pressed={b.days.includes(j)} onClick={()=>edit(i,{days:b.days.includes(j)?b.days.filter(x=>x!==j):[...b.days,j]})}>{day.slice(0,3)}</button>)}</div></div>)}
        <button type="button" className="link" onClick={()=>setBlocks([...blocks,{id:uid(),title:"",start:780,end:840,days:[0,1,2,3,4,5,6]}])}><Plus size={16}/>Add routine</button>
      </>}
      {error?<div className="error">{error}</div>:<ConflictNote n={count}/>}
      <div className="formFoot">{p.sample&&<button type="button" className="link" onClick={()=>open({type:"clear"})}>Clear examples</button>}<span/><button type="button" className="btn" onClick={()=>open(null)}>Cancel</button><button disabled={!!error} className="btn primary">Save settings</button></div>
    </form>
  </Modal>
}
