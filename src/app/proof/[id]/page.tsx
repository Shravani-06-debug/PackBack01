import {db} from '@/lib/db'
import {verify} from '@/lib/log'
import QR from 'qrcode'
import {notFound} from 'next/navigation'
import {z} from 'zod'
export default async function Proof({params}:{params:Promise<{id:string}>}){
const id=z.string().regex(/^[a-zA-Z0-9-]{10,64}$/).safeParse((await params).id)
if(!id.success)notFound()
const d=await db.deposit.findFirst({where:{id:id.data,status:'CONFIRMED'}})
if(!d)notFound()
const events=await db.event.findMany({orderBy:{id:'asc'}})
const lines=await db.depositLine.findMany({where:{depositId:d.id}})
return <><section className="hero"><p>BATCH RECORD</p><h1>Proof of Recovery</h1><strong>{verify(events)?'Valid hash chain':'Event history failed verification'}</strong></section>
<p>Once materials are mixed, we compare the weight entering and leaving each batch and cannot track individual items.</p>
{await Promise.all(lines.map(async l=>{
const m=await db.material.findUniqueOrThrow({where:{id:l.materialId}})
const link=await db.depositBag.findUnique({where:{lineId:l.id}})
if(!link)return <article key={l.id}>{m.icon} {m.name} · Rejected at deposit</article>
const b=await db.bag.findUniqueOrThrow({where:{id:link.bagId}})
const intake=await db.intake.findUnique({where:{bagId:b.id}})
const source=await db.lotSource.findUnique({where:{bagId:b.id}})
const lot=source&&await db.lot.findUnique({where:{id:source.lotId}})
const sale=lot&&await db.sale.findUnique({where:{lotId:lot.id}})
const status=sale?.processed?'Processed':sale?.status==='REJECTED'?'Rejected by buyer':sale?.acceptedGrams?'Received by buyer':sale?'Sent to buyer':intake?'At sorting centre':'Collected'
const steps=[
['Deposit',d.id,'CONFIRMED',l.grams+' g'],
['Bag',b.id,'OPEN',b.code],
['Pickup',b.id,'PICKED_UP',b.grams+' g'],
['Intake',b.id,'RECEIVED',intake?.receivedGrams+' g · '+intake?.rejectGrams+' g rejected'],
['Lot',lot?.id,'LISTED',lot?.route+' · '+lot?.grams+' g'],
['Sale',sale?.id,'DISPATCHED',sale?.sentGrams+' g'],
['Buyer confirmation',sale?.id,sale?.status==='DISPATCHED'?'':sale?.status,sale?.acceptedGrams+' g accepted'],
['Processing',sale?.id,'PROCESSED','Buyer confirmed']
]
return <article key={l.id}><small>{status}</small><h2>{m.icon} {m.name}</h2><ol>{steps.map(([label,key,action,info])=>{
const e=events.find(e=>e.entityId===key&&e.action===action)
return e?<li key={label} className="border-l-4 border-emerald-600 pl-4 py-2"><strong>{label}</strong> · {info}<p className="text-sm">{e.createdAt.toLocaleString('en-IN')}</p></li>:null})}</ol></article>
}))}<img width={180} alt="Public proof QR" src={await QR.toDataURL((process.env.APP_URL||'http://127.0.0.1:3000')+'/proof/'+d.id)}/><a href="/">Back to PackBack</a></>
}
