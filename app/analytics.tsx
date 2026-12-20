"use client"

import { useState } from "react"
import { CalendarCheck2, ChevronLeft, ChevronRight, CircleCheck, Clock3, Gauge, Plus } from "lucide-react"
import { useApp, Color, IconButton, TopicIcon } from "./ui"
import { apart, dateLabel, key, percent, shift, span, stats, uid, wd, weekdays } from "./data"
import type { Plan, Task } from "./engine"

function monthStart(day: string, offset: number) {
  const date = new Date(day.slice(0, 7) + "-01T12:00:00")
  date.setMonth(date.getMonth() + offset)
  return key(date)
}

function report(p: Plan, anchor: string, monthly: boolean, subject: string) {
  const from = monthly ? monthStart(anchor, 0) : shift(anchor, -wd(anchor))
  const end = monthly ? shift(monthStart(anchor, 1), -1) : shift(from, 6)
  const days = apart(end, from) + 1
  const inScope = (row: {date:string, subject:string}) =>
    row.date >= from && row.date <= end && (!subject || row.subject === subject)
  const work = p.tasks.filter(inScope)
  const mocks = p.mocks.filter(inScope).sort((a, b) => b.date.localeCompare(a.date))
  const average = mocks.length ? Math.round(100 * mocks.reduce((sum, m) => sum + m.score / m.total, 0) / mocks.length) : null
  const totals = stats(work)
  const active = new Set(work.filter(t => t.done).map(t => t.date)).size
  const bySubject = new Map<string, Task[]>()
  const slices = Array.from({length: monthly ? Math.ceil(days / 7) : 7}, () => [] as Task[])
  for (const task of work) {
    const group = bySubject.get(task.subject) || []
    group.push(task)
    bySubject.set(task.subject, group)
    slices[Math.floor(apart(task.date, from) / (monthly ? 7 : 1))].push(task)
  }
  const subjects = Array.from(bySubject, ([name, rows]) => ({name, ...stats(rows)}))
    .sort((a,b) => b.studied - a.studied || b.minutes - a.minutes || a.name.localeCompare(b.name))
  const points = slices.map((slice, index) => {
    const first = monthly ? index * 7 : index
    const last = monthly ? Math.min(first + 6, days - 1) : index
    const date = shift(from, first)
    const through = shift(from, last)
    const label = monthly ? (first + 1) + (last > first ? "–" + (last + 1) : "") : weekdays[wd(date)].slice(0, 3)
    const title = dateLabel(date) + (last > first ? " – " + dateLabel(through) : "")
    return {date, through, title, label, ...stats(slice)}
  })
  return {from, end, days, mocks, average, totals, active, subjects, points}
}

export default function Analytics() {
  const {p, today, go, open} = useApp()
  const [anchor, setAnchor] = useState(today)
  const [monthly, setMonthly] = useState(false)
  const [subject, setSubject] = useState("")
  const available = Array.from(new Set([...p.tasks, ...p.mocks].map(t => t.subject))).sort()
  const filter = available.includes(subject) ? subject : ""
  const {from, end, days, mocks, average, totals, active, subjects, points} = report(p, anchor, monthly, filter)
  const current = today >= from && today <= end
  const period = monthly ? "month" : "week"
  const range = monthly
    ? new Date(from + "T12:00:00").toLocaleDateString("en-US", {month:"long", year:"numeric"})
    : dateLabel(from) + " – " + dateLabel(end)
  const jump = (by: number) => setAnchor(monthly ? monthStart(from, by) : shift(from, by * 7))
  const maximum = Math.max(1, ...points.map(d => d.minutes))
  const metrics = [
    {title:"Study time", value:span(totals.studied), detail:span(totals.minutes) + " scheduled", icon:Clock3},
    {title:"Task completion", value:totals.total ? totals.pct + "%" : "—", detail:totals.done + " of " + totals.total + " tasks done", icon:CircleCheck},
    {title:"Study days", value:active, detail:"Out of " + days + " days", icon:CalendarCheck2},
    {title:"Average mock score", value:average === null ? "—" : average + "%", detail:mocks.length + (mocks.length === 1 ? " mock test" : " mock tests"), icon:Gauge}
  ]
  const logMock = () => open({type:"mock", item:{
    id:uid(), title:"", score:0, total:100, event:"", notes:"",
    subject:filter || p.profile?.subjects[0] || "DSA", date:end < today ? end : today
  }})
  return <div className="insights">
    <div className="in-head">
      <h1>Analytics</h1>
      <div className="in-range">
        <IconButton label={"Previous " + period} onClick={() => jump(-1)}><ChevronLeft size={18}/></IconButton>
        <span aria-live="polite">{range}</span>
        <IconButton label={"Next " + period} onClick={() => jump(1)}><ChevronRight size={18}/></IconButton>
        {!current && <button className="link" onClick={() => setAnchor(today)}>This {period}</button>}
      </div>
      <div className="in-options">
        {available.length > 0 && <select aria-label="Filter analytics by subject" value={filter} onChange={e => setSubject(e.target.value)}>
          <option value="">All subjects</option>
          {available.map(name => <option key={name}>{name}</option>)}
        </select>}
        <div className="seg" aria-label="Period" role="group">
          {["Weekly", "Monthly"].map((label, i) =>
            <button aria-pressed={monthly === !!i} key={label} className={monthly === !!i ? "selected" : ""} onClick={() => setMonthly(!!i)}>{label}</button>
          )}
        </div>
      </div>
    </div>
    <div className="card in-metrics">
      {metrics.map(({title, value, detail, icon:Icon}) => <div key={title}>
        <span><Icon size={18}/>{title}</span>
        <strong>{value}</strong>
        <small>{detail}</small>
      </div>)}
    </div>
    <section className="card in-chart">
      <div className="in-title">
        <h2>Study activity</h2>
        <div className="in-key"><span>Completed</span><span>Remaining</span></div>
      </div>
      {totals.total ? <>
        <div className="in-bars">
          {points.map(point => {
            const desc = point.title + ", " + span(point.studied) + " completed of " + span(point.minutes) + " scheduled"
            return <button key={point.date} className={"in-bar" + (today >= point.date && today <= point.through ? " in-today" : "")}
              title={desc} aria-label={desc + ". Open " + (monthly ? "week" : "day") + " starting " + dateLabel(point.date)}
              onClick={() => go(monthly ? "Weekly overview" : "Daily plan", point.date)}>
              <span className="in-value">{span(point.studied)}</span>
              <span className="in-track">
                <i style={{height:100 * point.minutes / maximum + "%"}}>
                  <b style={{height:point.minutes ? 100 * point.studied / point.minutes + "%" : 0}}/>
                </i>
              </span>
              <span className="in-x">{point.label}</span>
            </button>
          })}
        </div>
        <small>Study time uses the scheduled length of completed tasks. Select a {monthly ? "date range" : "day"} to see the plan.</small>
      </> : <div className="in-empty">
        <strong>No tasks scheduled {current ? "this" : "for that"} {period}{filter && " for " + filter}.</strong>
        <p>Schedule tasks and mark them complete to see your study time here.</p>
        <button className="btn" onClick={() => go("Weekly overview", current ? today : from)}>Open weekly overview</button>
      </div>}
    </section>
    <div className="in-bottom">
      <section className="card">
        <div className="in-title"><h2>Time by subject</h2></div>
        {subjects.length ? subjects.map(s => <div key={s.name} className="in-row">
          <TopicIcon sub={s.name}/>
          <div className="in-copy">
            <div className="in-pair"><strong>{s.name}</strong><small>{span(s.studied)} / {span(s.minutes)}</small></div>
            <Color sub={s.name} className="in-share"><i style={{width:percent(s.studied, s.minutes) + "%"}}/></Color>
            <small>{s.done} of {s.total} tasks done</small>
          </div>
        </div>) : <p className="in-note">Subject totals appear when you schedule tasks for this period.</p>}
      </section>
      <section className="card">
        <div className="in-title">
          <h2>Mock tests</h2>
          {from <= today && <button className="link" onClick={logMock}><Plus size={16}/>Log score</button>}
        </div>
        {mocks.length ? mocks.map(m => <button className="in-row" key={m.id} onClick={() => open({type:"mock", item:m})}>
          <TopicIcon sub={m.subject}/>
          <span className="in-copy"><strong>{m.title}</strong><small>{m.subject} · {dateLabel(m.date)}</small></span>
          <span className="in-score"><strong>{percent(m.score, m.total)}%</strong><small>{m.score}/{m.total}</small></span>
        </button>) : <p className="in-note">{from > today ? "Scores appear after you log a test." : "No mock tests recorded for this period. Log a score to start tracking your average."}</p>}
      </section>
    </div>
  </div>
}
