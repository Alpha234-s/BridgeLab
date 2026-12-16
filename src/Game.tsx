import {useEffect,useMemo,useState} from "react"
import {type Game,type Nav,historyOf,human,role} from "./model"
import {type State,controller,visible,step,reason,label,seats,result,contractName,vulText,side} from "./rules"
import {adviceText,advise,decide} from "./bot"
import {Table,BidBox,Calls,System} from "./Table"
export const signed=(n:number)=>n>0?"+"+n:String(n)
export function Settlement({s}:{s:State}){
 const {contract:c}=s
 if(!c)return <><h2>四家全不叫</h2><p>没有定约，不打牌。双方均为 0 分。</p></>
 const {delta,points,ns,items}=result(s)
 return <><h2>{contractName(c)} · {delta===0?"正成":delta>0?"超 "+delta+" 墩":"宕 "+(-delta)+" 墩"}</h2>
 <p>{seats[c.d]}家做庄 · {vulText[s.vul]} · 实得 {s.wins[side(c.d)]} 墩</p>
 {Object.entries(items).map(([k,v])=><div className="line" key={k}>{k}<b>{signed(v)}</b></div>)}
 <div className="line">庄家方 <b>{signed(points)}</b></div><div className="line">南北方 <b>{signed(ns)}</b></div></>
}
export function Match({g,nav,review,cursor}:{g:Game,nav:Nav,review:boolean,cursor:number}){
 const states=useMemo(()=>historyOf(g),[g])
 const end=states.length-1,pos=review?cursor:end,s=states[pos]
 const [msg,say]=useState(""),[fast,speed]=useState(false),[warning,warn]=useState("")
 const practice=g.mode==="练习"||g.mode==="分支"
 const mine=human(s),done=s.phase==="done"
 function commit(a:string){
 const t=performance.now()
 const error=reason(s,a)
 if(error){say(error);return}
 const after=step(s,a)
 performance.measure("rules",{start:t})
 let note=""
 if(mine&&practice&&s.phase==="bid"){
 const opt=advise(visible(s,2))
 if(opt.key&&a!==opt.a)note="叫品合法。按约定可叫 "+label(opt.a)+"。"+opt.why
 }
 if(mine)say(note)
 nav({}, {...g,version:g.version+1,actions:[...g.actions,a],done:after.phase==="done"})
 }
 useEffect(()=>{
 if(review||done||mine||g.paused)return
 const view=visible(s,controller(s))
 const {id,version}=g
 let worker:Worker|undefined,finished=false,display:number
 const begin=performance.now()
 function receive(a?:string){
 if(finished)return
 finished=true
 clearTimeout(timer)
 worker?.terminate()
 if(!a||reason(s,a)){
 warn("机器人响应异常或超时，已降级为本地策略。")
 a=decide(view).a
 }
 performance.measure("ai",{start:begin})
 const delay=fast?0:s.trick.length===0&&s.plays.length?950:480
 display=window.setTimeout(()=>commit(a),delay)
 }
 const timer=window.setTimeout(()=>receive(),1800)
 try{
 worker=new Worker(new URL("./worker.ts",import.meta.url),{type:"module"})
 worker.onmessage=({data})=>{if(data.id===id&&data.version===version)receive(data.a)}
 worker.onerror=()=>receive()
 worker.postMessage({id,version,view})
 }catch{receive()}
 return ()=>{finished=true;worker?.terminate();clearTimeout(timer);clearTimeout(display)}
 },[g,review,fast])
 const prior=states.findLastIndex((x,i)=>i<pos&&i>=(g.fork??0)&&human(x))
 const jump=(cursor:number)=>nav({page:"review",cursor})
 function fork(){
 const branch={...g,id:crypto.randomUUID(),time:Date.now(),origin:g.id,fork:pos,mode:"分支" as const,actions:g.actions.slice(0,pos),done:false,paused:false,version:0}
 nav({page:"table",active:branch.id},branch)
 }
 return <div className="desk"><Table s={s} act={!review&&mine?commit:undefined}/>
 <aside><small>{review?"原局回放":g.mode+"模式"}　·　{role(s)}</small>
 {review?<><h2>第 {pos} / {end} 步</h2>
 <div className="row"><button disabled={!pos} onClick={()=>jump(pos-1)}>上一步</button><button disabled={pos===end} onClick={()=>jump(pos+1)}>下一步</button></div>
 <button disabled={prior<0} onClick={()=>jump(prior)}>上个决策</button>
 {mine&&<button className="primary" onClick={fork}>从这里重打</button>}</>:!done&&<>
 <h2>{mine?s.phase==="bid"?"请选择叫品":s.turn===2?"轮到你出牌":"请为明手出牌":seats[s.turn]+"家思考中"}</h2>
 {mine&&s.phase==="bid"&&<BidBox key={pos} act={commit}/>}
 <p role="status">{msg}</p>{warning&&<p role="alert">{warning}</p>}
 {practice&&<div className="row">{mine&&<button onClick={()=>say(adviceText(visible(s,2)))}>决策提示</button>}
 <button disabled={prior<0} onClick={()=>{say("");nav({},{...g,paused:false,version:g.version+1,actions:g.actions.slice(0,prior)})}}>悔牌</button></div>}
 {s.contract?.d===0&&<button onClick={()=>nav({},{...g,paused:!g.paused,version:g.version+1})}>{g.paused?"继续观察":"暂停观察"}</button>}
 {!g.paused&&<button aria-pressed={fast} onClick={()=>speed(!fast)}>{fast?"恢复常速":s.contract?.d===0?"快速看完":"快速出牌"}</button>}
 </>}
 {done&&<><Settlement s={s}/>{!review&&<button className="primary" onClick={()=>jump(end)}>复盘本副</button>}</>}
 {g.origin&&<button onClick={()=>nav({page:"review",active:g.origin!,cursor:g.fork!})}>返回原局</button>}
 {s.contract&&<details><summary>竞叫过程</summary><Calls s={s}/></details>}
 <System/></aside></div>
}
