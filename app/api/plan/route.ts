import {records} from "../../../db/records"
import {getDb} from "../../../db"
import {planners} from "../../../db/schema"
import {authKey,current,reply,setCookie} from "../../google"
import {saveSchema,byteLimit} from "../../validation"

export async function PUT(request: Request){
  const user=await current(request)
  if(!user)return reply(null,401)
  if(request.headers.get("content-type")!=="application/json")return reply(null,415)
  if(Number(request.headers.get("content-length"))>byteLimit)return reply(null,413)
  const data=await request.arrayBuffer()
  if(data.byteLength>byteLimit)return reply(null,413)
  let parsed:unknown
  try{parsed=JSON.parse(new TextDecoder().decode(data))}catch{return reply(null,400)}
  const result=saveSchema.safeParse(parsed)
  if(!result.success)return reply(null,400)
  const {plan,version}=result.data
  const saved=await records(getDb(),planners,user.owner).save(plan,version)
  return saved?reply(saved):reply(null,409)
}
export async function DELETE(req:Request){
  const user=await current(req)
  if(!user)return reply(null,401)
  const data=await req.json().catch(()=>null) as {confirm?:string;version?:number}|null
  if(data?.confirm!=="DELETE"||typeof data.version!=="number")return reply(null,400)
  const removed=await records(getDb(),planners,user.owner).remove(data.version)
  if(!removed)return reply(null,409)
  const response=reply({ok:true})
  response.headers.append("Set-Cookie",setCookie(authKey,"",0))
  return response
}
