import {clientId,challengeKey,authKey,verify,guard,readCookie,reply,setCookie} from "../../google"
import {getDb} from "../../../db"
import {planners} from "../../../db/schema"
import {records} from "../../../db/records"

export const dynamic="force-dynamic"
async function signedIn(user:NonNullable<Awaited<ReturnType<typeof verify>>>){
  const {owner,name,email}=user
  const record=await records(getDb(),planners,owner).load()
  return reply({account:owner,name,email,plan:record?JSON.parse(record.plan):null,version:record?.version||0})
}
export async function GET(req:Request){
  if(!guard(req))return reply(null,403)
  if(["localhost","127.0.0.1","[::1]"].includes(new URL(req.url).hostname))return reply({enabled:false})
  if(!clientId())return reply({enabled:false})
  if(!new URL(req.url).searchParams.has("renew")){
    const user=await verify(readCookie(req,authKey))
    if(user)return signedIn(user)
  }
  const nonce=crypto.randomUUID()
  const res=reply({enabled:true,clientId:clientId(),nonce})
  res.headers.append("Set-Cookie",setCookie(challengeKey,nonce,900))
  return res
}
export async function POST(req:Request){
  if(!guard(req)||req.headers.get("content-type")!=="application/json")return reply(null,403)
  if(Number(req.headers.get("content-length"))>5000)return reply(null,413)
  const data=await req.json().catch(()=>null) as {credential?:string}|null
  if(typeof data?.credential!=="string")return reply(null,400)
  const user=await verify(data.credential,readCookie(req,challengeKey))
  if(!user)return reply(null,401)
  if(req.headers.has("x-stride-account")&&req.headers.get("x-stride-account")!==user.owner)return reply(null,409)
  const response=await signedIn(user)
  response.headers.append("Set-Cookie",setCookie(authKey,data.credential,Math.max(0,user.exp-Math.floor(Date.now()/1000))))
  response.headers.append("Set-Cookie",setCookie(challengeKey,"",0))
  return response
}
export async function DELETE(req:Request){
  if(!guard(req))return reply(null,403)
  const res=reply({ok:true})
  res.headers.append("Set-Cookie",setCookie(authKey,"",0))
  res.headers.append("Set-Cookie",setCookie(challengeKey,"",0))
  return res
}
