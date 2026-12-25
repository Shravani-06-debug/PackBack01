import {Tx} from './db'
import {User} from '@prisma/client'
import {integer,positive,price} from './prices'
import {z} from 'zod'
import {log} from './log'
export type Fields=Record<string,string>
export function check(ok:unknown):asserts ok{if(!ok)throw Error('Invalid operation')}
export async function act(t:Tx,u:User,f:Fields){
const role=(r:string)=>check(u.active&&u.role===r)
if(f.op==='price'){
role('Admin')
const material=await t.material.findUniqueOrThrow({where:{id:f.id}})
const data={materialId:material.id,buyRate:integer.parse(f.buy),expectedSellRate:integer.parse(f.sell),validFrom:z.coerce.date().parse(f.date),sponsor:material.stream==='sponsored'?1500:0}
await t.price.create({data});await log(t,u.id,'Material',material.id,'PRICE',data);return
}
throw Error()
}
