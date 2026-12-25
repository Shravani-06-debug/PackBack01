import {Workspace} from './Workspace'
import {current} from '@/lib/session'
import {price,money} from '@/lib/prices'
import {demo,db} from '@/lib/db'
import {roles} from '@/lib/seed'
import Form from './Form'
export const dynamic='force-dynamic'
export default async function Home(){
const user=await current()
return <><section className="hero"><p>{user?user.name:'NEIGHBOURHOOD COLLECTION'}</p><h1>{user?user.role:'Reuse first. Recycle second.'}</h1>{!user&&<p>Get paid for sorted waste and follow each batch to its buyer.</p>}</section>
{demo()?<details open={!user}><summary>Demo only · Switch role</summary><Form op="switch">{roles.map(role=><button key={role} name="role" value={role}>{role}</button>)}</Form></details>:<p>Demo login disabled</p>}
{!user&&demo()&&<section><h2>Demo sign in</h2><Form op="login"><label>Phone<input name="phone" defaultValue="9000000001"/></label><label>Demo OTP · 123456<input name="otp" required/></label><button>Sign in</button></Form></section>}
{user&&<Workspace key={user.id} user={user}/>}{user&&<Form op="logout"><button>Sign out</button></Form>}<section><h2>Today’s rates</h2><p>What we accept · Resident payout</p><div className="grid sm:grid-cols-2 gap-x-4">{await Promise.all((await db.material.findMany()).map(async m=>{const p=await price(db,m.id);return <article key={m.id}><h3>{m.icon} {m.name}</h3><strong>{money(p.buyRate)} / {m.unit}</strong><p>{m.acceptanceRules}</p>{!!p.sponsor&&<p>Sponsor covers ₹15/kg</p>}{user?.role==='Admin'&&<details><summary>New price</summary><Form op="price" id={m.id}><label>Pay (paise)<input required type="number" name="buy" defaultValue={p.buyRate}/></label><label>Sale (paise)<input required type="number" name="sell" defaultValue={p.expectedSellRate}/></label><label>Start date<input required type="date" name="date"/></label><button>Add price</button></Form></details>}</article>}))}</div></section></>
}


