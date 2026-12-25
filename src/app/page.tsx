import {Workspace} from './Workspace'
import {current} from '@/lib/session'
import {demo} from '@/lib/db'
import {roles} from '@/lib/seed'
import Form from './Form'
export const dynamic='force-dynamic'
export default async function Home(){
const user=await current()
return <><section className="hero"><p>{user?user.name:'NEIGHBOURHOOD COLLECTION'}</p><h1>{user?user.role:'Reuse first. Recycle second.'}</h1>{!user&&<p>Get paid for sorted waste and follow each batch to its buyer.</p>}</section>
{demo()?<details open={!user}><summary>Demo only · Switch role</summary><Form op="switch">{roles.map(role=><button key={role} name="role" value={role}>{role}</button>)}</Form></details>:<p>Demo login disabled</p>}
{!user&&demo()&&<section><h2>Demo sign in</h2><Form op="login"><label>Phone<input name="phone" defaultValue="9000000001"/></label><label>Demo OTP · 123456<input name="otp" required/></label><button>Sign in</button></Form></section>}
{user&&<Workspace key={user.id} user={user}/>}{user&&<Form op="logout"><button>Sign out</button></Form>}</>
}

