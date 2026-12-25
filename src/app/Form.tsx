'use client'
import {useState,ReactNode} from 'react'
import {useRouter} from 'next/navigation'
export default function Form({op,children,id}:{op:string,children:ReactNode,id?:string}){
const [msg,set]=useState(''), router=useRouter()
return <form onSubmit={async e=>{
e.preventDefault()
const el=e.currentTarget,data=new FormData(el,e.nativeEvent instanceof SubmitEvent?e.nativeEvent.submitter:null)
data.set('op',op);if(id)data.set('id',id)
set('Saving…')
try{const r=await fetch('/api',{method:'POST',body:data})
const result=await r.json()
if(!r.ok)return set(result.error)
el.reset();set('');router.refresh()
}catch{set('No connection, not saved')}
}}><fieldset disabled={msg==='Saving…'}>{children}</fieldset><output aria-live="polite">{msg}</output></form>
}
