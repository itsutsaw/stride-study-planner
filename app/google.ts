import {createRemoteJWKSet,jwtVerify,errors} from "jose"
import {env} from "cloudflare:workers"


export function clientId(){
  const value=(env as Cloudflare.Env & {GOOGLE_CLIENT_ID?:string}).GOOGLE_CLIENT_ID?.trim()||""
  return /^[\da-zA-Z_-]+\.apps\.googleusercontent\.com$/.test(value)?value:""
}

const keys=createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"))
const prefix="__Host-Stride"
export const authKey=prefix+"Identity"
export const challengeKey=prefix+"Challenge"
export function setCookie(key:string,value:string,seconds:number){
  return key+"="+value+"; Max-Age="+seconds+"; Path=/; HttpOnly; SameSite=Strict; Secure"
}
export function readCookie(req:Request,key:string){
  return (req.headers.get("cookie")||"").split(";").map(part=>part.trim()).find(v=>v.startsWith(key+"="))?.slice(key.length+1)||""
}
export function guard(req:Request){
  const origin = req.headers.get("origin")
  return req.headers.get("x-stride-client")==="web" &&
    (!origin || origin===new URL(req.url).origin) &&
    (!req.headers.has("sec-fetch-site") || req.headers.get("sec-fetch-site")==="same-origin")
}
export async function verify(credential:string,nonce?:string){
  const audience=clientId()
  if(!audience||!credential||credential.length>3990)return null
  try{
    const {payload}=await jwtVerify(credential,keys,{
      algorithms:["RS256"],issuer:["https://accounts.google.com","accounts.google.com"],audience,
      requiredClaims:["sub","exp","iat","email","nonce"]
    })
    if(payload.email_verified!==true||typeof payload.email!=="string"||!payload.sub)return null
    if(nonce!==undefined&&(!nonce||payload.nonce!==nonce))return null
    const owner="google:"+payload.sub
    const name=typeof payload.given_name==="string"?payload.given_name:payload.email.split("@")[0]
    return {owner,name,email:payload.email,exp:payload.exp!}
  }catch(err){
    if(err instanceof errors.JWKSTimeout || !(err instanceof errors.JOSEError))throw new Error("Google verification is temporarily unavailable.")
    return null
  }
}
export async function current(req:Request){
  if(!guard(req))return null
  const user=await verify(readCookie(req,authKey))
  if(!user||user.owner!==req.headers.get("x-stride-account"))return null
  return user
}
export function reply(data:unknown,status=200){
  return Response.json(data,{status,headers:{"Cache-Control":"private, no-store","Vary":"Cookie"}})
}
