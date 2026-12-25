import {db} from '@/lib/db'
import {leaderboard} from '@/lib/community'
import Form from './Form'
export default async function Community({resident}:{resident?:string}){
const requests=await db.event.findMany({where:{entityType:'Doorstep',...(resident?{actorId:resident}:{})},orderBy:{id:'desc'}})
return <details><summary>Doorstep pickup{resident?' & society leaderboard':' requests'}</summary>
{resident&&<Form op="door"><input type="hidden" name="key" value={crypto.randomUUID()}/><label>Grams (above 10 kg)<input required name="grams" type="number" min="10001"/></label><label>Demo address<input required name="address" minLength={3} maxLength={150}/></label><button>Request pickup</button></Form>}
{!requests.length&&'No requests yet.'}
{await Promise.all(requests.map(async r=>{const info=JSON.parse(r.data);return <p key={r.id}>Requested · {info.grams/1000} kg · {info.address} {!resident&&(await db.user.findUnique({where:{id:r.actorId}}))?.phone}</p>}))}
{resident&&<><h3>Accepted kg per participating household</h3><ol>{(await leaderboard()).map((row,i)=><li key={row.society}>{i+1}. {row.society} · {row.kg.toFixed(2)} kg</li>)}</ol></>}</details>
}
