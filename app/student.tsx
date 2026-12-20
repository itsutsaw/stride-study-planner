"use client"

import { useEffect, useRef, useState } from "react"
import { BookOpen, BriefcaseBusiness, Check, Clock3, GraduationCap, Pencil, Plus, Target, X } from "lucide-react"
import type { Plan } from "./engine"

export type Profile = { name: string; goal: string; subjects: string[] }

const goals = [
  { name: "Placements", Icon: BriefcaseBusiness, subjects: ["DSA", "SQL", "OS", "CN", "Aptitude"], extra: ["ML", "M.Tech", "DBMS", "System design", "Communication"] },
  { name: "GATE", Icon: GraduationCap, subjects: ["Engineering mathematics", "Aptitude"], extra: ["DSA", "OS", "CN", "DBMS", "Digital logic", "Theory of computation", "Computer architecture"] },
  { name: "University exams", Icon: BookOpen, subjects: ["Coursework", "Lab work", "Projects"], extra: ["Research", "M.Tech", "ML", "Mathematics", "Statistics", "Economics", "Physics", "Chemistry"] },
  { name: "Competitive exams", Icon: Target, subjects: ["Quantitative aptitude", "Reasoning", "English"], extra: ["Current affairs", "General knowledge", "Mathematics", "Biology", "Chemistry", "Physics"] },
  { name: "My own goal", Icon: Pencil, subjects: [], extra: ["Reading", "Writing", "Projects", "Research", "Mathematics", "Programming", "Language practice"] },
]
const custom = goals.length - 1
const normal = (text: string) => text.trim().replace(/\s+/g, " ")
const key = (text: string) => normal(text).toLowerCase()
const steps = ["Your goal", "Subjects", "Study hours"]

type Hours = { from: string; to: string; minutes: string }
const parseTime = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3))
const toDay = (h: Hours) => ({ start: parseTime(h.from), end: parseTime(h.to), limit: Number(h.minutes) })
function invalidTime(h: Hours) {
  const d = toDay(h)
  return !h.from || !h.to || h.minutes === "" || !Number.isInteger(d.limit) || d.limit < 0 || d.start >= d.end || d.limit > d.end - d.start
}

function StudyWindow({ label, value, change }: {label: string; value: Hours; change: (v: Hours) => void}) {
  return <fieldset className="st-window">
    <legend>{label}</legend>
    <div>
      <label>From<input aria-label={label+" start"} type="time" value={value.from} required onChange={e=>change({...value, from:e.target.value})} /></label>
      <label>Until<input aria-label={label+" end"} type="time" value={value.to} required onChange={e=>change({...value,to:e.target.value})} /></label>
      <label>Minutes per day<input aria-label={label+" minutes per day"} type="number" min={0} max={1439} step={1} required value={value.minutes} onChange={e=>change({...value,minutes:e.target.value})} /></label>
    </div>
  </fieldset>
}

function useStudent(initial: Profile, onboarding: boolean) {
  const [name, setName] = useState(initial.name.slice(0,64))
  const matched = goals.findIndex(g=>g.name === initial.goal)
  const [index, setIndex] = useState(matched < 0 ? custom : matched)
  const [customText, setText] = useState(matched < 0 ? initial.goal : "")
  const [subjects, setSubjects] = useState(initial.subjects)
  const [draft, setDraft] = useState("")
  const [touched, setTouched] = useState(!onboarding)
  const [message, setMessage] = useState("")
  const subjectInput = useRef<HTMLInputElement>(null)
  const goal = goals[index]
  const goalName = index === custom ? normal(customText) : goal.name
  const basicsError = !normal(name) || normal(name).length>64 ? "Enter a display name of up to 64 characters." :
    !goalName || goalName.length>80 ? "Give your goal a name of up to 80 characters." : ""

  function choose(i:number) {
    setIndex(i)
    if (!touched) setSubjects(goals[i].subjects)
    setMessage("")
  }
  function found(s:string) { return subjects.some(v=>key(s)===key(v)) }
  function update(items:string[]) {
    setTouched(true)
    setSubjects(items)
    setMessage("")
  }
  function toggle(s:string) {
    if (found(s)) update(subjects.filter(v=>key(s)!==key(v)))
    else if (subjects.length>=30) setMessage("Remove a subject before adding another. You can choose up to 30.")
    else update([...subjects,s])
  }
  function draftList() {
    const value = normal(draft)
    if (!value || value.length>48) {setMessage("Enter a subject of up to 48 characters."); return null}
    if (found(value)) {setMessage("That subject is already selected."); return null}
    if (subjects.length>=30) {setMessage("You can choose up to 30 subjects."); return null}
    return [...subjects,value]
  }
  function add() {
    const items = draftList()
    if (items) {update(items); setDraft("")}
    subjectInput.current?.focus()
  }
  function finish(): Profile | null {
    if (basicsError) {setMessage(basicsError);return null}
    const selected = normal(draft) ? draftList() : subjects
    if (!selected) return null
    const final = selected.map(normal)
    if (!final.length || final.length>30 || final.some(s=>!s || s.length>48) || new Set(final.map(key)).size!==final.length) {
      setMessage("Choose 1 to 30 different subjects, each up to 48 characters.")
      return null
    }
    update(final)
    setDraft("")
    return {name:normal(name),goal:goalName,subjects:final}
  }
  const identity = <>
    <label className="st-input">Display name
      <input type="text" required autoComplete="nickname" placeholder="Your name" maxLength={64} value={name} onChange={e=>{setName(e.target.value);setMessage("")}}/>
    </label>
    {onboarding ? <fieldset className="st-goals"><legend>What are you studying for?</legend>
      <div>{goals.map(({name:title,Icon},i)=>
        <button type="button" key={title} aria-pressed={i===index} onClick={()=>choose(i)}><Icon size={19}/>{title}{i===index&&<Check className="st-mark" size={16}/>}</button>
      )}</div>
    </fieldset> : <label className="st-input">Study goal
      <select value={index} onChange={e=>choose(Number(e.target.value))}>{goals.map((g,i)=><option key={g.name} value={i}>{g.name}</option>)}</select>
    </label>}
    {index===custom && <label className="st-input">Goal name
      <input required type="text" maxLength={80} value={customText} placeholder="e.g. Learn Spanish" onChange={e=>{setText(e.target.value);setMessage("")}}/>
    </label>}
  </>
  const options = [...goal.subjects,...goal.extra].filter(s=>!found(s))
  const topics = <div className="st-topics">
    <div className="st-count"><b>Selected subjects</b><small>{subjects.length} / 30</small></div>
    <div className="st-chips">{subjects.map(s=><button type="button" key={s} aria-label={"Remove "+s} onClick={()=>toggle(s)}><span>{s}</span><X size={15}/></button>)}
      {!subjects.length&&<small>Choose a suggestion or add a subject below.</small>}
    </div>
    <div className="st-add"><input type="text" ref={subjectInput} aria-label="New subject" value={draft} maxLength={48} placeholder="Add a custom subject" onChange={e=>{setDraft(e.target.value);setMessage("")}}
      onKeyDown={e=>{if (e.key==="Enter" && !e.nativeEvent.isComposing) {e.preventDefault();add()}}}/>
      <button type="button" className="btn" disabled={!normal(draft)} onClick={add}><Plus size={17}/>Add</button>
    </div>
    {!!options.length && <><small>Suggested for {goalName||"your goal"}</small><div className="st-chips st-suggestions">
      {options.map(s=><button key={s} type="button" aria-label={"Add "+s} onClick={()=>toggle(s)}><Plus size={14}/>{s}</button>)}
    </div></>}
  </div>
  return {identity,topics,basicsError,message,setMessage,finish}
}

export function Welcome({name,onStart}:{name:string;onStart:(p:Plan)=>void}) {
  const [step,setStep] = useState(0)
  const [work,setWork] = useState<Hours>({from:"07:00",to:"22:00",minutes:"120"})
  const [rest,setRest] = useState<Hours>({from:"09:00",to:"21:00",minutes:"180"})
  const form = useStudent({name,goal:goals[0].name,subjects:goals[0].subjects},true)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(()=>{heading.current?.focus()},[step])
  const total=Number(work.minutes)*5 + Number(rest.minutes)*2
  const badTime = invalidTime(work) || invalidTime(rest)
  function next() {
    if (step===0) {
      if (form.basicsError) {form.setMessage(form.basicsError);return}
      form.setMessage("")
      setStep(1)
      return
    }
    const profile = form.finish()
    if (!profile) return
    if (step===1) {setStep(2);return}
    if (badTime) {form.setMessage("Choose a start before the end and keep study minutes inside that window.");return}
    if (!total) {form.setMessage("Choose some study time on weekdays or weekends.");return}
    onStart({profile,days:Array.from({length:7},(_,i)=>toDay(i<5?work:rest)),tasks:[],blocks:[],events:[],mocks:[],weak:[],sample:false})
  }
  return <main className="st-page">
    <div className="st-frame">
      <div className="st-banner"><div><img alt="" src="/favicon.svg"/>Stride</div></div>
      <div className="st-body">
        <ol aria-label="Planner setup" className="st-steps">{steps.map((s,i)=>
          <li key={s} aria-current={step===i?"step":undefined} className={step>=i?"st-reached":""}>
            <span>{step>i?<Check size={16}/>:i+1}</span>{s}
          </li>
        )}</ol>
        <div>
          <h1 key={step} tabIndex={-1} ref={heading}>{["Welcome to Stride","Choose your subjects","When can you study?"][step]}</h1>
          <p>{["Pick a goal to get subject suggestions. You can change it later.","Use these subjects to organize tasks, revision and mock tests.","Set the earliest and latest times you’re free and a study limit per day. Set the limit to zero for days off."][step]}</p>
        </div>
        <form className="st-form" onSubmit={e=>{e.preventDefault();next()}}>
          {step===0?form.identity:step===1?form.topics:<>
            <StudyWindow label="Weekdays" value={work} change={v=>{setWork(v);form.setMessage("")}}/>
            <StudyWindow label="Weekends" value={rest} change={v=>{setRest(v);form.setMessage("")}}/>
            {!badTime&&<div className="st-total"><Clock3 size={18}/><strong>{Math.floor(total/60)}h {total%60?total%60+"m ":""}per week</strong></div>}
            <small>Fine-tune individual days and block out meals, classes or gym sessions in Study settings.</small>
          </>}
          {form.message&&<div className="error" role="alert">{form.message}</div>}
          <div className="st-footer">
            {step>0&&<button type="button" className="btn" onClick={()=>{form.setMessage("");setStep(step-1)}}>Back</button>}
            <button key={step} type="submit" className="btn primary">{step===2?"Create my planner":"Continue"}</button>
          </div>
        </form>
      </div>
    </div>
  </main>
}

export function EditProfile({profile,onSave}:{profile:Profile;onSave:(profile:Profile)=>void}) {
  const form=useStudent(profile,false)
  return <form className="st-form st-edit" onSubmit={e=>{e.preventDefault();const updated=form.finish();if(updated)onSave(updated)}}>
    {form.identity}
    {form.topics}
    <small>Removing a subject keeps your existing tasks and results.</small>
    {form.message&&<div className="error" role="alert">{form.message}</div>}
    <div className="st-footer"><button type="submit" className="btn primary">Save profile</button></div>
  </form>
}
