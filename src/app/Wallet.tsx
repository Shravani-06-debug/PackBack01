import {db} from '@/lib/db'
import {money} from '@/lib/prices'
import type {User} from '@prisma/client'
import Form from './Form'
export default async function Wallet({user}:{user:User}){
const rows=await db.ledgerEntry.findMany({where:{userId:user.id},orderBy:{createdAt:'desc'}})
const grams=(await db.depositLine.aggregate({where:{depositId:{in:rows.map(r=>r.referenceId)},grade:{not:'Reject'}},_sum:{grams:true}}))._sum.grams??0
return <><section className="hero"><p>WALLET BALANCE</p><h2 className="text-4xl">{money(rows.reduce((s,r)=>s+r.amountPaise,0))}</h2><p>{grams/1000} kg deposited · {money(rows.reduce((s,r)=>s+Math.max(0,r.amountPaise),0))} earned</p></section>
<Form op="withdraw"><input type="hidden" name="key" value={crypto.randomUUID()}/><label>UPI · Simulated (₹50 minimum)<input name="rupees" min="50" type="number" required/></label><button>Withdraw</button></Form>
<h3>Wallet history</h3>{!rows.length&&<p>No activity yet</p>}{rows.map(r=><article key={r.id}><strong>{money(r.amountPaise)}</strong> · {r.type} · {r.createdAt.toLocaleDateString('en-IN')} {r.type==='Deposit'&&<a href={'/proof/'+r.referenceId}>Proof of Recovery</a>}</article>)}</>
}

