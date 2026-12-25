import Form from './Form'
import {db} from '@/lib/db'
import {price} from '@/lib/prices'
import type {User} from '@prisma/client'
export default async function Sales({user}:{user:User}){
const materials=await db.material.findMany()
function name(id:string){const m=materials.find(m=>m.id===id)!;return m.icon+' '+m.name}
if(user.role==='Admin'){
const lots=await db.lot.findMany({where:{status:'LISTED'}})
const buyers=await db.user.findMany({where:{role:'Buyer',active:true}})
return <><h2>Lots ready for sale</h2>{!lots.length&&'No lots ready.'}{await Promise.all(lots.map(async l=><article key={l.id}><h3>{name(l.materialId)} · {l.route}</h3><p>{l.grams} g {l.quantity?l.quantity+' pcs':''}</p><Form op="dispatch" id={l.id}><label>Buyer<select name="buyer">{buyers.map(b=><option value={b.id} key={b.id}>{b.name}</option>)}</select></label><label>Paise per {l.quantity?'piece':'kg'}<input type="number" required name="rate" defaultValue={(await price(db,l.materialId)).expectedSellRate}/></label><button>Dispatch sale</button></Form></article>))}</>
}
const sales=await db.sale.findMany({where:{buyerId:user.id,processed:false,status:{not:'REJECTED'}},orderBy:{id:'desc'}})
return <><h2>Deliveries</h2>{!sales.some(s=>s.status==='DISPATCHED')&&'No pending deliveries.'}{await Promise.all(sales.map(async s=>{
const l=await db.lot.findUniqueOrThrow({where:{id:s.lotId}})
return <article key={s.id}><h3>{name(l.materialId)} · {l.route} · {s.sentGrams} g</h3>
{s.status==='DISPATCHED'?<Form op="accept" id={s.id}><label>Accepted grams (0 to reject)<input required name="accepted" type="number" min="0" max={s.sentGrams} defaultValue={s.sentGrams}/></label><label>Reason if reduced<input name="reason"/></label><label>Receipt reference<input name="receipt"/></label><button>Confirm receipt</button></Form>:<details><summary>{s.acceptedGrams} g accepted</summary><Form op="process" id={s.id}><button>Confirm processing</button></Form></details>}</article>
}))}</>
}

