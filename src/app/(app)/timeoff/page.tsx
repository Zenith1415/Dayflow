"use client"
import { useState,useEffect } from "react"
export default function TimeoffPage(){
const [type,setType]=useState("VACATION")
const [start,setStart]=useState("")
const [end,setEnd]=useState("")
const [desc,setDesc]=useState("")
const [msg,setMsg]=useState("")
const [list,setList]=useState<any[]>([])
useEffect(()=>{
  fetch("/api/timeoff").then(r=>r.json()).then(d=>setList(d))
},[])
async function submit(){
setMsg("Submitting...")
const res=await fetch("/api/timeoff",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({type,startDate:start,endDate:end,description:desc})})
if(res.ok){setMsg("Submitted!");setStart("");setEnd("");setDesc("")}else{setMsg("Error "+await res.text())}
}
return(<div className="p-8 max-w-xl space-y-4"><h1 className="text-2xl font-bold">Time Off Request</h1><select value={type} onChange={e=>setType(e.target.value)} className="border p-2 w-full rounded"><option>VACATION</option><option>SICK</option><option>PERSONAL</option></select><input type="date" value={start} onChange={e=>setStart(e.target.value)} className="border p-2 w-full rounded"/><input type="date" value={end} onChange={e=>setEnd(e.target.value)} className="border p-2 w-full rounded"/><textarea value={desc} onChange={e=>setDesc(e.target.value)} placeholder="Reason" className="border p-2 w-full rounded"/><button onClick={submit} className="bg-black text-white px-4 py-2 rounded w-full">Request Time Off</button>{msg&&<p>{msg}</p>}</div>)
}
