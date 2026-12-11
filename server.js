import http from 'node:http'
import {readFileSync} from 'node:fs'
import {randomBytes} from 'node:crypto'
import {networkInterfaces} from 'node:os'
import rules from './rules.js'
import {adjacent,edge} from './public/map.js'

const rooms=new Map()
function check(ok,message='Invalid action'){if(!ok) throw Error(message)}
function handle({op,code,name,token,path,version}){
 if(op==='create'){
   do code=randomBytes(3).toString('hex').toUpperCase()
   while(rooms.has(code))
   rooms.set(code,{keys:[],board:{code,players:[],tracks:{},active:0,turn:1,version:0,cost:rules.cost,moves:rules.moves}})
   op='join'
 }
 const room=rooms.get(code)
 check(room,'Room unavailable')
 const {keys,board:b}=room
 const list=b.players
 if(op==='join'){
   const i=list.length
   check(i<6,'Room full')
   check(typeof name==='string'&&name.trim()&&name.length<=16,'Enter a name')
   token=randomBytes(24).toString('hex')
   keys.push(token)
   list.push({name:name.trim(),color:rules.colors[i],at:rules.starts[i],cash:rules.cash,cargo:null,done:false})
   b.version++
 }
 const me=keys.indexOf(token)
 const p=list[me]
 const [dest,goods]=rules.jobs[me]||[]
 if(!['join','read'].includes(op)){
   check(p&&me===b.active,'Wait for your turn')
   check(version===b.version,'Board changed. Try again.')
   if(op==='build'||op==='move'){
     check(Array.isArray(path)&&path.length>=2&&path.length<=51)
     const build=op==='build'
     const owned=k=>b.tracks[k]===me
     check(path[0]===p.at||build&&Object.keys(b.tracks).some(k=>owned(k)&&k.split('-').map(Number).includes(path[0])),'Start on your railroad')
     const edges=path.slice(1).map((v,i)=>{
       check(adjacent(path[i],v),'Choose neighboring dots')
       const k=edge(path[i],v)
       check(build?b.tracks[k]===undefined:owned(k),'Check track ownership')
       return k
     })
     if(build){
       check(new Set(edges).size===edges.length)
       const price=edges.length*b.cost
       check(p.cash>=price,'Insufficient funds')
       edges.forEach(k=>b.tracks[k]=me)
       p.cash-=price
     }else{
       check(edges.length<=b.moves,'No moves left')
       b.moves-=edges.length
       p.at=path.at(-1)
     }
   }else if(op==='load'){
     check(!p.done&&!p.cargo&&p.at===rules.starts[me])
     p.cargo=goods
   }else if(op==='deliver'){
     check(p.cargo&&p.at===dest)
     p.cash+=rules.payout
     p.cargo=null
     p.done=true
   }else if(op==='end'){
     check(list.length>1,'Waiting for another player')
     b.active=(me+1)%list.length
     b.turn++
     b.moves=rules.moves
   }else check(false)
   b.version++
 }
 // Only the authenticated seat receives its own freight order.
 return {board:b,me,...(p?{token,order:{from:rules.starts[me],dest,goods,payout:rules.payout}}:{})}
}
const files=new Map(['index.html','map.js','app.js','style.css','terrain.png'].map((f,i)=>['/'+f,[f,['text/html','text/javascript','text/javascript','text/css','image/png'][i]]]))
const port=Number(process.env.PORT||3000)
http.createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store')
 try{
   const url=req.url.split('?')[0]
   if(req.method==='GET'){
     const file=files.get(url==='/'?'/index.html':url)
     if(!file)return res.writeHead(404).end()
     const data=readFileSync(new URL('./public/'+file[0],import.meta.url))
     return res.writeHead(200,{'Content-Type':file[1]}).end(data)
   }
   check(url==='/api'&&req.method==='POST'&&req.headers['content-type']==='application/json')
   let body=''
   req.setEncoding('utf8')
   for await(const chunk of req){body+=chunk;check(body.length<4096)}
   const data=handle(JSON.parse(body))
   res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(data))
 }catch(e){res.writeHead(400).end(JSON.stringify({error:e.message}))}
}).listen(port,'0.0.0.0',()=>{
 console.log("http://localhost:"+port)
 try{
 for(const n of Object.values(networkInterfaces()).flat())if(n.family==='IPv4')console.log('http://'+n.address+':'+port)
 }catch{}
})
