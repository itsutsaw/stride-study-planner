import { z } from "zod"

const id=z.string().min(1).max(128)
const subject=z.string().trim().min(1).max(48)
const date=z.string().date().refine(v=>v>="1900-01-01"&&v<="9999-12-31")
const minute=z.number().int().min(0).max(1439)
const item={id,title:z.string().trim().min(1).max(160)}
const topic={...item,subject}
const session={...item,start:minute,duration:z.number().int().min(5).max(720),kind:z.string().min(1).max(80)}
const notes=z.string().max(3000)
const event=z.union([id,z.literal("")])
const names=z.array(subject).min(1).max(30).refine(a=>new Set(a.map(s=>s.toLowerCase())).size===a.length)
export const planSchema=z.object({
  profile:z.object({name:z.string().trim().min(1).max(64),goal:z.string().trim().min(1).max(80),subjects:names}).optional(),
  days:z.array(z.object({start:minute,end:minute,limit:minute}).refine(d=>!d.limit || d.limit<=d.end-d.start)).length(7),
  blocks:z.array(z.object({...item,start:minute,end:minute,days:z.array(z.number().int().min(0).max(6)).min(1).max(7)}).refine(b=>b.start<b.end)).max(100),
  events:z.array(z.object({...session,date,subjects:z.array(subject).max(60)}).refine(e=>e.start+e.duration<=1440)).max(1000),
  tasks:z.array(z.object({...topic,...session,date:z.union([date,z.literal("")]),done:z.boolean(),priority:z.enum(["High","Medium","Low"]),event,notes,weakId:id.optional()})).max(6000),
  weak:z.array(z.object({...topic,date,level:z.enum(["High","Medium","Low"])})).max(1000),
  mocks:z.array(z.object({...topic,date,score:z.number().finite().nonnegative(),total:z.number().finite().positive(),notes,event}).refine(m=>m.score<=m.total)).max(2000),
  sample:z.boolean()
}).refine(p=>[p.events,p.tasks,p.blocks,p.weak,p.mocks].every(list=>new Set(list.map(t=>t.id)).size===list.length))
export const saveSchema=z.object({plan:planSchema,version:z.number().int().nonnegative()})
export const backupSchema=z.object({format:z.literal("stride-backup"),version:z.literal(1),plan:planSchema})
export const byteLimit=1500000
