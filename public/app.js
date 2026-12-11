import {cities,points,edge,adjacent} from './map.js'
const $=id=>document.getElementById(id)
const query=new URLSearchParams(location.search)
let code=query.get('room')||'', spectator=query.has('tv')
let token=spectator?null:localStorage.getItem('seat'+code)
let board,me,order,mode='build',path=[],busy=false,timer,offline=false
const map=$('map'),box=$('windowMap')
function toast(s){
 $('notice').textContent=s
 $('notice').hidden=false
 clearTimeout(timer)
 timer=setTimeout(()=>$('notice').hidden=true,2400)
}
async function send(op){
 if(busy&&op==='read')return
 if(op!=='read'&&busy==='action')return
 const action=op!=='read'
 if(action)busy='action'
 try{
   const res=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},
     body:JSON.stringify({op,code,token,name:$('who').value,path,version:board?.version}),signal:AbortSignal.timeout(5000)})
   const data=await res.json()
   if(data.error)throw Error(data.error)
   offline=false
   if(board&&data.board.version<=board.version){statusLine();return}
   const first=!board
   if(first){
     if(!spectator&&data.me<0)throw Error('Seat unavailable. Join again.')
     me=data.me
     order=data.order
     code=data.board.code
     token=data.token
     if(token)localStorage.setItem('seat'+code,token)
     const link='?room='+code
     history.replaceState(null,'',link+(spectator?'&tv':''))
     $('invite').textContent='Room '+code
     $('tv').href=link+'&tv'
     $('tv').hidden=spectator
     document.body.classList.toggle('tv',spectator)
     $('lobby').hidden=true
     $('game').hidden=false
     setInterval(()=>send('read'),400)
   }
   board=data.board
   path=[]
   if(op==='build')mode='move'
   if(op==='end'||!mine())mode='build'
   render()
   if(first)fit()
 }catch(e){
   if(board&&op==='read'){offline=true;statusLine()}
   else toast(e.message)
 }finally{if(action)busy=false}
}
$('room').value=code
$('create').onclick=()=>{spectator=false;send('create')}
for(const id of ['join','watch'])$(id).onclick=()=>{
 code=$('room').value.trim().toUpperCase()
 spectator=id==='watch'
 token=spectator?null:localStorage.getItem('seat'+code)
 send(spectator||token?'read':'join')
}
$('invite').onclick=async()=>{
 const url=location.origin+'/?room='+code
 try{await navigator.clipboard.writeText(url);toast('Invite copied')}catch{prompt('Copy invite',url)}
}
if(code&&(token||spectator))send('read')
const mine=()=>me===board.active
function statusLine(){
 $('status').textContent=offline?'Reconnecting…':'Turn '+board.turn+'  ·  '+(mine()?'Your turn':board.players[board.active].name+'’s turn')+'  ·  '+board.moves+' moves left'
}
function render(){
 statusLine()
 const p=board.players[me]
 $('players').replaceChildren(...board.players.map((v,i)=>{
   const el=document.createElement('span')
   el.style.borderColor=v.color
   el.textContent=(i===board.active?'▶ ':'')+v.name+(i===me?' (you)':'')+' · $'+v.cash+' · '+(v.cargo||'Empty')
   return el
 }))
 $('controls').hidden=!p
 if(p){
   $('order').textContent=(p.done?'Delivered':p.cargo?'On board':'Private order')+' · '+order.goods+'  /  '+cities[order.from]+' → '+cities[order.dest]+'  +$'+order.payout
   for(const id of ['build','move','load','deliver','end']){
     $(id).disabled=!mine()||!!({load:p.cargo||p.done||p.at!==order.from,deliver:!p.cargo||p.at!==order.dest,end:board.players.length<2}[id])
     $(id).classList.toggle('selected',mode===id)
   }
   const n=path.length-1
   $('decision').hidden=n<1
   $('confirm').textContent=mode==='build'?'Build for $'+n*board.cost:'Move '+n+' steps'
   $('hint').textContent=!mine()?'Waiting for '+board.players[board.active].name:board.players.length===1?'Share the room code to invite a second player.':mode==='build'?'Drag from your train or tap neighboring dots · $'+board.cost+' per segment':'Tap a destination on your track or drag from your train.'
 }
 draw()
}
function draw(){
 let s=''
 function line(a,b,color,dash=false){
   const u=points[a],v=points[b]
   s+='<path d="M'+u.x+' '+u.y+' L'+v.x+' '+v.y+'" stroke="'+color+'" stroke-width="9" stroke-linecap="round" '+(dash?'stroke-dasharray="10 10"':'style="filter:url(#rough)"')+'/>'
 }
 for(const [k,i] of Object.entries(board.tracks))line(...k.split('-'),board.players[i].color)
 path.slice(1).forEach((v,i)=>line(path[i],v,mode==='build'?'#e88600':'#fff',true))
 points.forEach(({x,y,name},i)=>{
   const selected=path.includes(i)
   s+='<circle data-id="'+i+'" cx="'+x+'" cy="'+y+'" r="'+(name?14:selected?10:6)+'" fill="'+(selected?'#ffaf22':name?'#fff0c9':'#65472f')+'" stroke="'+(name?'#392313':'#f9e0ac')+'" stroke-width="'+(name?4:1.5)+'"/>'
   if(name)s+='<text x="'+(i===29?1101:x)+'" y="'+(y+43)+'">'+name.toUpperCase()+'</text>'
 })
 board.players.forEach(({at,color},i)=>{
   const {x,y}=points[at]
   const offset=board.players.slice(0,i).filter(p=>p.at===at).length
   s+='<use href="#engine" color="'+color+'" x="'+(x-offset*48)+'" y="'+(y-16)+'"/>'
 })
 $('plot').innerHTML=s
}
for(const id of ['build','move'])$(id).onclick=()=>{mode=id;path=[];render()}
for(const id of ['load','deliver','end'])$(id).onclick=()=>send(id)
$('cancel').onclick=()=>{path=[];render()}
$('confirm').onclick=()=>send(mode)

// Breadth-first search only follows the current seat's rails.
function route(start,dest){
 const queue=[[start]],seen=new Set([start])
 for(const r of queue){
   if(r.at(-1)===dest)return r
   points.forEach((_,i)=>{
     if(!seen.has(i)&&board.tracks[edge(r.at(-1),i)]===me){
       seen.add(i);queue.push([...r,i])
     }
   })
 }
}
function visit(i){
 if(i<0||!mine()||busy)return
 const p=board.players[me]
 if(mode==='move'){
   const r=route(p.at,i)
   if(!r||r.length>board.moves+1)return
   path=r
 }else if(!path.length){
   if(p.at!==i&&!Object.entries(board.tracks).some(([k,v])=>v===me&&k.split('-').includes(String(i))))return
   path=[i]
 }else if(path.at(-2)===i)path.pop()
 else if(adjacent(path.at(-1),i)&&!path.includes(i)&&board.tracks[edge(path.at(-1),i)]===undefined)path.push(i)
 else return
 render()
}
let scale=1,x=0,y=0,min=1
function transform(){
 const clamp=(v,d)=>d>0?d/2:Math.max(d,Math.min(0,v))
 x=clamp(x,box.clientWidth-1200*scale)
 y=clamp(y,box.clientHeight-675*scale)
 map.style.width='1200px';map.style.height='675px'
 map.style.transform='translate('+x+'px,'+y+'px) scale('+scale+')'
}
function fit(){
 min=Math.min(box.clientWidth/1200,box.clientHeight/675)
 scale=spectator?min:Math.max(min,box.clientHeight/675)
 x=box.clientWidth/2-points[board.players[me]?.at??13].x*scale
 y=0;transform()
}
function zoom(r,a=box.clientWidth/2,b=box.clientHeight/2){
 const next=Math.min(min*6,Math.max(min,scale*r))
 x=a+(x-a)*next/scale;y=b+(y-b)*next/scale
 scale=next;transform()
}
$('fit').onclick=()=>{scale=min;transform()}
$('plus').onclick=()=>zoom(1.4)
$('minus').onclick=()=>zoom(1/1.4)
window.onresize=()=>board&&fit()
const fingers=new Map()
let drawing=false
function pos(e){const r=box.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]}
function hit([a,b]){
 let best=-1,d=26
 points.forEach((p,i)=>{
   const dist=Math.hypot(a-x-p.x*scale,b-y-p.y*scale)
   if(dist<d){best=i;d=dist}
 })
 return best
}
function distance(){const [a,b]=fingers.values();return Math.hypot(a[0]-b[0],a[1]-b[1])||1}
map.onpointerdown=e=>{
 map.setPointerCapture(e.pointerId)
 const a=pos(e),i=hit(a)
 fingers.set(e.pointerId,a)
 drawing=fingers.size===1&&mine()&&i>=0
 if(drawing)visit(i)
}
map.onpointermove=e=>{
 const old=fingers.get(e.pointerId)
 if(!old)return
 const a=pos(e),d=fingers.size===2?distance():0
 fingers.set(e.pointerId,a)
 if(d){const [u,v]=fingers.values();zoom(distance()/d,(u[0]+v[0])/2,(u[1]+v[1])/2)}
 else if(drawing)visit(hit(a))
 else{x+=a[0]-old[0];y+=a[1]-old[1];transform()}
}
map.onpointercancel=map.onpointerup=e=>fingers.delete(e.pointerId)
