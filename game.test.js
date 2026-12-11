import test from 'node:test'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import vm from 'node:vm'
import {readFileSync} from 'node:fs'
import * as mapData from './public/map.js'
const origin='http://127.0.0.1:3127'
const api=async body=>(await fetch(origin+'/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})).json()
const script=readFileSync('public/app.js','utf8').replace(/^import .*\n/,'')
function session(search='',localStorage=new Map()){
 const elements={}
 const get=id=>elements[id]??={value:'',style:{},classList:{toggle(){}},replaceChildren(){},clientWidth:390,clientHeight:371,getBoundingClientRect:()=>({left:0,top:0}),setPointerCapture(){}}
 localStorage.setItem=localStorage.set
 localStorage.getItem=localStorage.get
 const ctx=vm.createContext({...mapData,location:{search,origin},localStorage,history:{replaceState(){}},window:{},
 document:{getElementById:get,createElement:()=>({style:{}}),body:get('body')},
 URLSearchParams,fetch:(url,opt)=>fetch(origin+url,opt),AbortSignal,setInterval(){},setTimeout(){},clearTimeout(){}})
 const run=s=>vm.runInContext(s,ctx)
 run(script)
 return {run,get,localStorage,read:()=>run("send('read')")}
}
test('two controller clients and TV complete a turn',async t=>{
 const server=spawn(process.execPath,['server.js'],{env:{...process.env,PORT:3127}})
 t.after(()=>server.kill())
 await once(server.stdout,'data')
 const a=session(),b=session(),tv=session()
 a.get('who').value='Jesse'
 await a.run("send('create')")
 const code=a.run('code')
 b.get('who').value='Blair'
 b.get('room').value=tv.get('room').value=code
 b.get('join').onclick()
 tv.get('watch').onclick()
 const wait=async p=>{
   for(let i=0;i<100&&p.run('busy||!board');i++)await new Promise(r=>setTimeout(r,10))
   assert.ok(p.run('board'),p.get('notice').textContent)
 }
 await Promise.all([wait(b),wait(tv),a.read()])
 assert.equal(b.run('me'),1)
 assert.equal(tv.run('me'),-1)
 a.run("map.onpointerdown({pointerId:2,clientX:110,clientY:80});map.onpointerdown({pointerId:3,clientX:260,clientY:80});map.onpointermove({pointerId:3,clientX:330,clientY:80})")
 assert.ok(a.run("scale>0.75"))
 a.run("fingers.clear();path=[];fit()")
 assert.ok(tv.get('controls').hidden)
 const pub=await api({op:'read',code})
 assert.deepEqual(Object.keys(pub),['board','me'])
 assert.doesNotMatch(JSON.stringify(pub),/Timber|Mail|deck|hand|token/)
 for(const token of [undefined,b.run('token')])assert.ok((await api({op:'end',code,version:2,token})).error)
 assert.ok((await api({op:'build',code,version:2,token:a.run('token'),path:[13,35]})).error)
 a.run(`function finger(i,event){const p=points[i];map[event]({pointerId:1,clientX:x+p.x*scale,clientY:y+p.y*scale})}
 finger(13,'onpointerdown');finger(24,'onpointermove');finger(35,'onpointermove');finger(35,'onpointerup')`)
 assert.equal(a.get('confirm').textContent,'Build for $4')
 const sync=async op=>{
   await a.run("send('"+op+"')")
   await Promise.all([b.read(),tv.read()])
   for(const p of [b,tv])assert.equal(p.run('JSON.stringify(board)'),a.run('JSON.stringify(board)'))
 }
 await sync('build')
 assert.equal(tv.run('board.players[0].cash'),46)
 await sync('load')
 assert.equal(tv.run('board.players[0].cargo'),'Timber')
 a.run("finger(35,'onpointerdown')")
 await sync('move')
 assert.equal(tv.run('board.players[0].at'),35)
 await sync('deliver')
 assert.equal(tv.run('board.players[0].cash'),64)
 const resumed=session('?room='+code,a.localStorage)
 await wait(resumed)
 assert.equal(resumed.run('me'),0)
 assert.ok(resumed.run('board.players[0].done'))
 await sync('end')
 assert.match(b.get('status').textContent,/Your turn/)
 assert.match(tv.get('status').textContent,/Blair/)
 for(let i=2;i<6;i++)assert.equal((await api({op:'join',code,name:'extra'})).me,i)
 assert.equal((await api({op:'join',code,name:'extra'})).error,'Room full')
})
