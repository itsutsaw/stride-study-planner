"use client"
import {useEffect,useState,useRef} from "react"
import {CalendarCheck2,ChevronRight,LockKeyhole,RotateCw,Play,LogOut} from "lucide-react"
import Planner from "./planner"
import {AccountContext,Theme,LegalLinks,headersFor,type Account} from "./account"
import {Welcome} from "./student"
import type {Plan} from "./engine"
import {key,example} from "./data"

type Challenge={enabled:boolean;nonce?:string;clientId?:string}
type Gsi={initialize:(options:{client_id:string,nonce:string,auto_select:boolean,ux_mode:"popup",callback:(r:{credential:string})=>void})=>void, renderButton:(el:HTMLElement,options:Record<string,string|number>)=>void}
const endpoint="/api/identity"
const headers={"X-Stride-Client":"web","Content-Type":"application/json"}
export function GoogleButton({challenge,accept,owner}:{challenge:Challenge,accept:(account:Account)=>void,owner?:string}){
  const slot=useRef<HTMLDivElement>(null)
  const [error,setError]=useState("")
  const [busy,setBusy]=useState(false)
  useEffect(()=>{
    if(!challenge.enabled||!challenge.clientId||!challenge.nonce)return
    let live=true
    const client=challenge.clientId, nonce=challenge.nonce
    const source=document.createElement("script")
    function attach(){
      if(!live||!slot.current)return
      const id=(window as Window & {google?:{accounts?:{id:Gsi}}}).google?.accounts?.id
      if(!id){setError("Google sign-in could not load. Please try again.");return}
      id.initialize({client_id:client,nonce,auto_select:false,ux_mode:"popup",callback:async({credential})=>{
        if(!live)return
        setBusy(true);setError("")
        try{
          const res=await fetch(endpoint,{method:"POST",headers:{...headers,...(owner?{"X-Stride-Account":owner}:{})},body:JSON.stringify({credential})})
          if(res.status===409){setError("Choose the Google account you were using.");return}
          if(!res.ok)throw Error()
          const account=await res.json() as Account
          if(live)accept(account)
        }catch{setError("Sign-in could not finish. Refresh the sign-in window and try again.")}finally{setBusy(false)}
      }})
      slot.current.replaceChildren()
      id.renderButton(slot.current,{type:"standard",size:"large",theme:"outline",text:"signin_with",shape:"rectangular",width:Math.min(348,slot.current.clientWidth||320),locale:"en"})
    }
    if((window as Window & {google?:{accounts?:{id:Gsi}}}).google?.accounts?.id)attach()
    else{
      source.src="https://accounts.google.com/gsi/client";source.async=true;source.defer=true;source.onload=attach
      source.onerror=()=>{if(live)setError("Google sign-in could not load. Check your connection.")}
      document.head.appendChild(source)
    }
    return ()=>{live=false;source.remove()}
  },[challenge,owner])
  if(!challenge.enabled)return <p className="unavailable">Google sign-in is available on the live site. Try a sample planner to preview changes here.</p>
  return <div className="signBox"><div ref={slot}/>{busy&&<p>Signing in…</p>}{error&&<><p role="alert" className="error">{error}</p>{!owner&&<button className="link" onClick={()=>location.reload()}>Refresh sign-in</button>}</>}</div>
}
export function Renew({owner,retry,backup}:{owner:string,retry:()=>void,backup:()=>void}){
  const [challenge,set]=useState<Challenge|null>(null)
  const [failure,failed]=useState(false)
  function refresh(){
    failed(false);set(null)
    fetch(endpoint+"?renew=1",{headers,cache:"no-store"}).then(async r=>{if(!r.ok)throw Error();set(await r.json() as Challenge)}).catch(()=>failed(true))
  }
  useEffect(refresh,[])
  return <div className="renew"><section className="card"><h2>Sign in to keep saving</h2><p>Your changes are still in this tab. Sign in with the same Google account to save them.</p>
    {challenge&&<GoogleButton challenge={challenge} owner={owner} accept={retry}/>}
    {failure&&<p className="error">Unable to reach Google sign-in.</p>}
    <button className="link" onClick={refresh}>Refresh sign-in</button><button className="link" onClick={backup}>Download unsaved plan</button></section></div>
}
export default function Gate(){
  const [user,setUser]=useState<Account|null>(null)
  const [challenge,set]=useState<Challenge|null>(null)
  const [error,setError]=useState("")
  const [demo,setDemo]=useState(false)
  const [waiting,wait]=useState(false)
  const entry=async()=>{
    setError("")
    try{
      const r=await fetch(endpoint,{headers,cache:"no-store"})
      if(!r.ok)throw Error()
      const data=await r.json() as Challenge|Account
      if("account" in data)setUser(data)
      else set(data)
    }catch{setError("Could not reach Stride. Check your connection and try again.")}
  }
  useEffect(()=>{
    try{document.documentElement.dataset.theme=localStorage.getItem("stride_theme")||"light"}catch{}
    void entry()
    const changed=(e:StorageEvent)=>{if(e.key==="stride_signout")location.reload()}
    const restored=(e:PageTransitionEvent)=>{if(e.persisted)location.reload()}
    window.addEventListener("storage",changed);window.addEventListener("pageshow",restored)
    return ()=>{window.removeEventListener("storage",changed);window.removeEventListener("pageshow",restored)}
  },[])
  async function logout(){
    if(!demo){
      const res=await fetch(endpoint,{method:"DELETE",headers})
      if(!res.ok)throw Error()
      try{localStorage.setItem("stride_signout",String(Date.now()))}catch{}
    }
    location.replace("/")
  }
  async function start(plan:Plan){
    if(!user||waiting)return
    wait(true);setError("")
    try{
      if(demo){setUser({...user,plan});return}
      const r=await fetch("/api/plan",{method:"PUT",headers:headersFor(user),body:JSON.stringify({version:0,plan})})
      if(!r.ok)throw Error()
      setUser({...user,plan,version:1})
    }catch{setError("Setup could not be saved. Check that cookies are allowed, then sign in again.")}finally{wait(false)}
  }
  if(user)return <AccountContext.Provider value={{user,demo,logout,resetDemo:()=>{if(demo)setUser({...user,plan:null})}}}>
    {user.plan?<Planner initial={user.plan} version={user.version} initials={user.name[0]||"S"}/>:<>
      <div className="setupBar">{demo&&<span>Preview · Changes are temporary</span>}<Theme simple/><button className="link" onClick={()=>logout().catch(()=>setError("Please retry sign-out."))}><LogOut size={16}/>{demo?"Exit preview":"Sign out"}</button></div>
      <Welcome name={user.name} onStart={start}/>
      {(waiting||error)&&<div className="toast" role="status">{waiting?"Saving your plan…":error}</div>}
      <LegalLinks/></>}
  </AccountContext.Provider>
  return <div className="entrance">
    <header className="wrap"><div className="brand"><img src="/favicon.svg" alt=""/>Stride</div><Theme simple/></header>
    <main className="wrap landing">
      <div className="vista"><h1>Find your<br/>study rhythm.</h1><p>Plan your week around classes, exams and the rest of your life.</p></div>
      <section className="login">
        <div className="signSymbol"><CalendarCheck2 size={27}/></div>
        <h2>Your study planner</h2>
        <p>Sign in to build a schedule, track your progress and see what to revise next.</p>
        {error?<><p role="alert" className="error">{error}</p><button className="link" onClick={entry}><RotateCw size={16}/>Try again</button></>:challenge?<GoogleButton challenge={challenge} accept={setUser}/>:<p>Opening Stride…</p>}
        {(challenge||error)&&<button className="btn previewBtn" onClick={()=>{setDemo(true);setError("");setUser({account:"preview",name:"Student",email:"",version:0,plan:example(key())})}}><Play size={16}/>Try a sample planner</button>}
        <small><LockKeyhole size={14}/>Your planner is private to your account.</small>
      </section>
    </main>
    <footer><LegalLinks/></footer>
  </div>
}
