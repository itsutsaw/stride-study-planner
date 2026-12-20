import {test} from "node:test"
import assert from "node:assert/strict"
import {DatabaseSync} from "node:sqlite"
import {readFileSync} from "node:fs"
import {drizzle} from "drizzle-orm/d1"
import {planners} from "../db/schema.ts"
import {records} from "../db/records.ts"
import {backupSchema,saveSchema} from "../app/validation.ts"

const plan=name=>({profile:{name,goal:"GATE",subjects:["Aptitude","Discrete mathematics"]},
  days:Array.from({length:7},()=>({start:480,end:1260,limit:180})),
  tasks:[],mocks:[],weak:[],events:[],blocks:[],sample:false})
test("Two independent planners, stale-save handling, deletion and legacy data",async()=>{
  const sql=new DatabaseSync(":memory:")
  sql.exec(readFileSync(new URL("../drizzle/0000_simple_mindworm.sql",import.meta.url),"utf8"))
  const db=drizzle({prepare(query){
    return {bind(...args){return {async raw(){
      return sql.prepare(query).all(...args).map(row=>Object.values(row))
    }}}}
  }})
  const legacy=records(db,planners,"original")
  const a=records(db,planners,"google:student-one")
  const b=records(db,planners,"google:student-two")
  await legacy.save(plan("Original"),0)
  assert.equal(await a.load(),undefined)
  await a.save(plan("Alex"),0)
  await b.save(plan("Sam"),0)
  assert.equal((await a.save(plan("Taylor"),1)).version,2)
  assert.equal(await a.save(plan("Outdated"),1),undefined)
  assert.equal(await a.remove(1),undefined)
  assert.deepEqual(JSON.parse((await a.load()).plan),plan("Taylor"))
  assert.deepEqual(JSON.parse((await b.load()).plan),plan("Sam"))
  await a.remove(2)
  assert.equal(await a.load(),undefined)
  assert.deepEqual(JSON.parse((await b.load()).plan),plan("Sam"))
  assert.deepEqual(JSON.parse((await legacy.load()).plan),plan("Original"))
  sql.close()
})
test("Backups restore custom subjects without account identifiers",()=>{
  const p=plan("Avery")
  const backup=backupSchema.parse({format:"stride-backup",version:1,plan:{...p,owner:"not-a-planner-field"}})
  assert.deepEqual(backup.plan,p)
  assert.equal(saveSchema.safeParse({plan:p,version:0}).success,true)
  assert.equal(backupSchema.safeParse({...backup,plan:{...p,days:[]}}).success,false)
})
