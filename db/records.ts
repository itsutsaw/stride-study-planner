import {and,eq} from "drizzle-orm"
import type {getDb} from "./index"
import type {planners as Table} from "./schema"
import type {Plan} from "../app/engine"

// The caller supplies the owner from the Google identity verified for this request.
export function records(db:ReturnType<typeof getDb>,planners:typeof Table,owner:string){
  const owned=eq(planners.owner,owner)
  const revision=(v:number)=>and(owned,eq(planners.version,v))
  const returning={version:planners.version}
  return {
    load(){return db.select().from(planners).where(owned).get()},
    save(plan:Plan,version:number){
      const values={plan:JSON.stringify(plan),version:version+1}
      return version===0
        ?db.insert(planners).values({...values,owner}).onConflictDoNothing().returning(returning).get()
        :db.update(planners).set(values).where(revision(version)).returning(returning).get()
    },
    remove(version:number){return db.delete(planners).where(revision(version)).returning(returning).get()}
  }
}
