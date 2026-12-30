cats.push('쇼핑')
symbols.push('Bookmark')
colors.push('#ca5481')
const today = new Date()
today.setMinutes(today.getMinutes()-today.getTimezoneOffset())
function readTrip(key){
 try{return JSON.parse(localStorage.getItem(key))}catch{return null}
}
function rememberTrip(){
 try{localStorage.setItem(storageKey,JSON.stringify(data));return true}catch{return false}
}
let data=readTrip('triplog1')||{
 title:'나의 여행',start:today.toISOString().slice(0,10),days:4,
 items:[],groups:[],links:[],scenes:[],expenses:[],limit:0
}

const endpoint='https://zgyrubqycytyhexmsuol.supabase.co/rest/v1/triplog_plans'
const publishable='sb_publishable_BhdzLDB-Lm1d3jYgmzrcrg_WQMIjHni'
const params=new URLSearchParams(location.search)
const owner=params.get('edit')==='1'
const isPersonal=owner||params.get('plan')==='1'||/^#[a-f0-9]{64}$/i.test(location.hash)
const storageKey=owner?'triplog.db.v1':isPersonal?'triplog.personal.1':'triplog1'
let access='',cipherKey,revision=0,writing=false,pending=false,conflict=false,refreshing=false,cloudStatus='',shareKey='',connected=false
const encode=s=>new TextEncoder().encode(s)
async function digest(s){return new Uint8Array(await crypto.subtle.digest('SHA-256',encode(s)))}
async function prepare(secret){
 if(!/^[0-9a-f]{64}$/.test(secret))throw Error('invalid')
 access=Array.from(await digest('trip-access:'+secret),b=>b.toString(16).padStart(2,'0')).join('')
 cipherKey=await crypto.subtle.importKey('raw',await digest('trip-data:'+secret),'AES-GCM',false,['encrypt','decrypt'])
}
let noteCipher,sharedNotes=[]
async function seal(str,key=cipherKey){
 const iv=crypto.getRandomValues(new Uint8Array(12))
 const bytes=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,encode(str)))
 let raw=String.fromCharCode(...iv)
 for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192))
 return btoa(raw)
}
async function unseal(payload,key=cipherKey){
 const bytes=Uint8Array.from(atob(payload),x=>x.charCodeAt(0))
 const result=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12)},key,bytes.slice(12))
 return JSON.parse(new TextDecoder().decode(result))
}
async function requestPlan(write,meta=false,feed){
 const headers={apikey:publishable,'x-triplog-access':access}
 const opts={headers,cache:'no-store',referrerPolicy:'no-referrer'}
 let filter='?select=revision'+(write||meta?'':',payload,note_key,note_feed')+'&slot=eq.'+(owner?'owner':'shared')
 if(write){
  filter+='&revision=eq.'+revision
  headers['Content-Type']='application/json'
  headers.Prefer='return=representation'
  opts.method='PATCH'
  opts.body=JSON.stringify({payload:write,note_feed:feed,revision:revision+1})
 }
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000)
 try{
  const res=await fetch(endpoint+filter,{...opts,signal:controller.signal})
  if(!res.ok)throw Error('db '+res.status)
  return (await res.json())[0]
 }finally{clearTimeout(timer)}
}
function showCloud(msg){
 cloudStatus=msg
 const el=$('#syncState')
 if(el)el.textContent=msg
 if($('#noteSync'))$('#noteSync').textContent=msg
}
function syncBar(){
 if(!isPersonal)return ''
 return `<div class="syncbar"><span id="syncState">${esc(cloudStatus)}</span>${owner?'<button onclick="syncMenu()">동기화 관리</button>':'<button onclick="openOwner()">본인용 연결</button>'}</div>`
}
function openOwner(){
 form.innerHTML='<h2>본인용 DB 연결</h2><p>본인용 링크 또는 동기화 코드를 입력하세요. 공유 링크만으로는 수정할 수 없습니다.</p><input type="password" required autocomplete="off"><div class="flex"><button type="button" onclick="modal.close()">취소</button><button class="primary push">연결</button></div>'
 form.onsubmit=e=>{
  e.preventDefault()
  const key=form.querySelector('input').value.trim().split('#').pop().split('.')[0]
  if(!/^[a-f0-9]{64}$/i.test(key)||key===shareKey)return alert('본인용 코드를 확인하세요.')
  location.href=location.pathname+'?edit=1&v=3'+(page===6?'&notes=1':'')+'#'+key+(shareKey?'.'+shareKey:'')
 }
 modal.showModal()
}
function cacheOwner(){
 try{localStorage.setItem(storageKey,JSON.stringify({revision,pending,data}));return true}catch{return false}
}
function queueSave(){
 pending=true
 cacheOwner()
 showCloud(conflict?'다른 기기 변경 확인 필요':'DB 저장 중…')
 if(!writing&&!conflict)flush()
}
async function flush(){
 if(!owner||!connected||writing||conflict||!pending)return
 writing=true
 try{
  while(pending){
   const snapshot=JSON.stringify(data)
   const notes=JSON.parse(snapshot).notes||[]
   const feed=await seal(JSON.stringify(notes.map(({title,body,url,pinned})=>({title,body,url,pinned}))),noteCipher)
   const row=await requestPlan(await seal(snapshot),false,feed)
   if(!row){conflict=true;showCloud('다른 기기 변경 확인 필요');return}
   revision=row.revision
   pending=JSON.stringify(data)!==snapshot
   cacheOwner()
  }
  showCloud('본인용 · DB 저장 완료')
 }catch{showCloud('DB 저장 대기 · 다시 시도')}
 finally{writing=false}
}
async function refreshCloud(){
 if(!owner||!connected||writing||refreshing||modal.open||conflict||document.hidden)return
 if(pending)return flush()
 refreshing=true
 try{
  const meta=await requestPlan(null,true)
  if(meta.revision>revision){
   const row=await requestPlan(),remote=await unseal(row.payload)
   if(writing||pending||modal.open||row.revision<=revision)return
   data=remote;revision=row.revision;file=null;day=Math.min(day,data.days-1)
   cacheOwner();render()
  }
  if(!pending&&!writing)showCloud('본인용 · DB 연결됨')
 }catch{showCloud('DB 연결 확인 필요')}
 finally{refreshing=false}
}
function syncMenu(){
 const old=readTrip('triplog.personal.1')
 form.innerHTML=`<h2 class="flex">DB 동기화 ${btn('X','modal.close()','','push')}</h2><p>${esc(cloudStatus)} · 버전 ${revision}</p>
 <p>일정, 항공, 숙소, 맛집, 쇼핑, 예산과 메모를 하나의 여행으로 저장합니다. 본인용 메모는 공유 링크에도 표시됩니다.</p>
 ${conflict?'<p>다른 기기에서 먼저 저장했습니다. 필요하면 파일 저장으로 백업 후 선택하세요.</p><button type="button" class="btn" onclick="resolveSync(false)">DB 내용 불러오기</button><button type="button" class="btn" onclick="resolveSync(true)">이 기기 내용으로 DB 교체</button>':'<button type="button" class="btn" onclick="modal.close();refreshCloud()">지금 동기화</button>'}
 ${old&&old.items&&!conflict?'<button class="btn" type="button" id="migrate">여행 전체 교체 · 메모 '+(old.notes?.length||0)+'개</button>':''}
 ${!conflict&&localNoteCandidates().length?'<button type="button" class="primary" onclick="modal.close();importDeviceNotes()">메모만 가져오기</button>':''}
 <button type="button" class="btn" onclick="modal.close();saveAs()">파일 저장</button>`
 if($('#migrate'))$('#migrate').onclick=()=>{
  if(!confirm('이 브라우저의 이전 여행 전체로 DB 내용을 교체할까요? 이전 저장본은 그대로 남습니다.'))return
  data=old;day=-1;page=0;modal.close();commit()
 }
 modal.showModal()
}
async function resolveSync(useLocal){
 if(!confirm(useLocal?'서버의 최신 변경을 덮어쓸까요?':'저장 대기 중인 이 기기 변경을 버릴까요?'))return
 try{
  const row=await requestPlan()
  if(!useLocal){data=await unseal(row.payload);file=null;day=-1;page=0}
  revision=row.revision;conflict=false;pending=useLocal
  modal.close();cacheOwner()
  if(useLocal)queueSave();else showCloud('본인용 · DB 연결됨')
  render()
 }catch{alert('연결 후 다시 시도하세요.')}
}
async function startTrip(){
 if(!isPersonal){render();return}
 const saved=readTrip(storageKey)
 let keys=location.hash.slice(1).trim().toLowerCase()
 if(owner&&!keys)try{keys=sessionStorage.getItem('trip-session')||''}catch{}
 const [secret,guest]=keys.split('.')
 shareKey=owner?(/^[a-f0-9]{64}$/.test(guest)?guest:''):secret
 $('main').innerHTML='<p class="box">여행 데이터를 불러오는 중입니다…</p>'
 try{
  if(!secret&&!owner&&saved){data=saved;showCloud('이 기기에 저장된 공유본')}
  else{
   await prepare(secret)
   const row=await requestPlan()
   if(!row)throw Error('key')
   const seed=await unseal(row.payload)
   noteCipher=await crypto.subtle.importKey('raw',await digest('notes:'+await unseal(row.note_key)),'AES-GCM',false,['encrypt','decrypt'])
   if(!owner&&row.note_feed)sharedNotes=await unseal(row.note_feed,noteCipher)
   revision=row.revision
   if(owner){
    data=seed;connected=true
    if(params.has("notes"))page=6
    if(saved?.pending&&saved.data){
     data=saved.data;pending=true;conflict=saved.revision!==revision
    }
    try{sessionStorage.setItem('trip-session',keys);history.replaceState(null,'',location.pathname+location.search)}catch{}
    cacheOwner()
    showCloud(conflict?'다른 기기 변경 확인 필요':'본인용 · DB 연결됨')
    if(pending&&!conflict)flush()
   }else{
    data=saved||seed
    if(saved){addMapPlaces(data,seed);mergeRoute(data,seed);mergeShopping(data,seed)}
    rememberTrip()
    showCloud('공유본 · 수정은 이 기기에만 저장')
   }
  }
  day=-1;render()
 }catch{
  $('main').innerHTML='<section class="box"><h2>여행을 열 수 없습니다</h2><p>연결을 확인하고 받은 링크 전체를 붙여넣거나 다시 시도해 주세요.</p><label>개인 링크 또는 코드<input id="privateCode" type="password" autocomplete="off"></label><button class="primary" onclick="recoverTrip()">일정 열기</button><button class="btn" onclick="location.reload()">다시 시도</button><p id="errorText"></p></section>'
 }
}
window.addEventListener('online',refreshCloud)
window.addEventListener('focus',refreshCloud)
document.addEventListener('visibilitychange',refreshCloud)
setInterval(refreshCloud,60000)
window.addEventListener('beforeunload',e=>{if(pending){e.preventDefault();e.returnValue=''}})
function addMapPlaces(trip,seed){
 if(!seed.mapPlaces||trip.mapRevision===1||trip.start!==seed.start&&!trip.links.some(o=>o.url===seed.links[0].url))return
 trip.mapPlaces=seed.mapPlaces
 trip.shops??=[]
 for(const p of trip.mapPlaces){
  const match=o=>o.name.trim().toLowerCase()===p.name.toLowerCase()||o.name===p.alias||o.url?.includes(p.id)
  const found=trip.items.filter(match)
  if(p.category==='쇼핑')found.push(...trip.shops.filter(match))
  if(!found.length&&p.category==='맛집'){
   const item={name:p.name,day:0,time:p.type===3?'08:30':'12:00',type:p.type,unscheduled:true,opt:'',note:''}
   trip.items.push(item);found.push(item)
  }else if(!found.length&&p.category==='쇼핑'){
   const shop={name:p.name,cat:'쇼핑몰·시장',query:p.name,done:false,note:p.kind}
   trip.shops.push(shop);found.push(shop)
  }
  for(const o of found){
   o.fromList=true
   o.mapId=p.id
   if(!o.url||o.url.startsWith('https://www.google.com/maps/search'))o.url=p.url
   if(p.category==='맛집')o.cuisine ||= p.cuisine
  }
 }
 trip.mapRevision=1
}
function placeOf(o){return o.mapId&&data.mapPlaces?.find(p=>p.id===o.mapId)}
function placeDetail(o){
 const p=placeOf(o)
 return p?`<small class="mapDetail">${esc(p.kind)} · ★ ${esc(p.rating)} (${esc(p.reviews)})<br>${esc(p.native||p.name)}</small>`:''
}
function sourceList(){
 if(!data.mapPlaces?.length)return ''
 return `<details class="sourceList"><summary>지도 원본 전체 · ${data.mapPlaces.length}곳</summary><p class="muted">2026년 12월 21일 수집 기준 · 이름을 누르면 Google 지도가 열립니다.</p>
 ${['맛집','쇼핑','숙소','관광'].map(c=>{
 const rows=data.mapPlaces.filter(p=>p.category===c)
 return `<h3>${c} · ${rows.length}</h3>${rows.map(p=>anchor({url:noteLink(p.url)||map(p.name)},'<span>'+esc(p.name)+'<small class="mapDetail">'+esc([p.native,p.kind,'★ '+p.rating+' ('+p.reviews+')'].filter(Boolean).join(' · '))+'</small></span>','link')).join('')}`
 }).join('')}</details>`
}

function recoverTrip(){
 const secret=$('#privateCode').value.trim().split('#').pop()
 if(!/^[a-f0-9]{64}(\.[a-f0-9]{64})?$/i.test(secret)){
  $('#errorText').textContent='링크 끝의 64자리를 모두 복사해 주세요.'
  return
 }
 if(secret.includes('.')&&!owner){location.href=location.pathname+'?edit=1&v=3#'+secret;return}
 history.replaceState(null,'',location.pathname+location.search+'#'+secret)
 startTrip()
}
function shareTrip(){
 const url=location.origin+location.pathname+'?plan=1&v=2#'+shareKey
 form.innerHTML=`<h2 class="flex">여행 링크 공유${btn('X','modal.close()','','push')}</h2><p>링크를 가진 사람은 여행 일정과 예산을 볼 수 있습니다. 본인용에서 저장한 메모도 볼 수 있습니다.</p><label>원본 여행 링크<input readonly id="copyUrl" value="${esc(url)}"></label><div class="flex"><button type="button" id="copyLink" class="primary">링크 복사</button>${navigator.share?'<button type="button" id="sendLink" class="btn">공유하기</button>':''}</div><p id="copyResult" role="status"></p>`
 form.onsubmit=e=>e.preventDefault()
 modal.showModal()
 $('#copyLink').onclick=async()=>{
  try{await navigator.clipboard.writeText(url);$('#copyResult').textContent='전체 링크를 복사했습니다.'}
  catch{$('#copyUrl').select();$('#copyResult').textContent='선택된 주소를 복사해 주세요.'}
 }
 if($('#sendLink'))$('#sendLink').onclick=()=>navigator.share({title:'여행 일정',url}).catch(()=>{})
}

function mergeRoute(local,seed){
 if(!seed.routeDiff||local.routeVersion===seed.routeVersion||local.start!==seed.start||local.days!==seed.days)return
 const group=seed.groups.at(-1)
 if(local.groups.some(g=>g.opts.some(v=>group.opts.includes(v))))return
 for(const patch of seed.routeDiff){
  const row=local.items.find(o=>o.name===patch.name&&o.day===patch.day&&o.opt===patch.opt)
  if(!row)continue
  for(const k of Object.keys(patch.before)){
   if(row[k]===patch.before[k])row[k]=seed.items[patch.i][k]
  }
  for(const k of ['mapId','mealSlot','cuisine','fromList']){
   const source=seed.items[patch.i]
   if(source[k]!==undefined&&row[k]===undefined&&row.name===source.name)row[k]=source[k]
  }
 }
 local.items.push(...seed.items.slice(seed.routeAdd,seed.shoppingPatch?.start))
 local.groups.push(group)
 if(local.groups[0]?.name===seed.groups[0].name&&local.groups[0].pick===0)local.groups[0].pick=1
 for(const scene of local.scenes){
  scene.p.push(0)
  if(scene.name==='정시 도착'&&scene.p[0]===0)scene.p[0]=1
 }
 if(!local.links.some(o=>o.url===seed.links.at(-1).url))local.links.push(seed.links.at(-1))
 local.routeVersion=seed.routeVersion
}

function mergeShopping(local,seed){
 if(!seed.shoppingPatch||(local.shoppingVersion||0)>=seed.shoppingVersion||local.start!==seed.start||local.days!==seed.days)return
 const {before,start}=seed.shoppingPatch
 if(!local.shoppingVersion)before.forEach((prev,k)=>{
  const o=local.items.find(x=>x.name===prev.name&&x.day===prev.day)
  if(!o)return
  const revised=seed.items.find(x=>x.day===prev.day&&(prev.mapId?x.mapId===prev.mapId:x.name===prev.name))
  if(!revised)return
  for(const key of Object.keys(revised))if(o[key]===prev[key])o[key]=revised[key]
 })
 // Only replace fields still matching the prior published itinerary.
 for(const prev of seed.shoppingPatch.previous||[]){
  const row=local.items.find(o=>o.name===prev.name&&o.day===prev.day&&o.opt===prev.opt)
  const next=seed.items.find(o=>o.name===prev.name&&o.opt===prev.opt)||seed.items.find(o=>o.name===prev.name)
  if(!row||!next)continue
  for(const key of ['time','day','opt','note']){
   if(row[key]===prev[key])row[key]=next[key]
  }
 }
 for(const item of seed.items.slice(start)){
  if(!local.items.some(o=>o.name===item.name&&o.day===item.day&&o.opt===item.opt))local.items.push(item)
 }
 local.shoppingVersion=seed.shoppingVersion
}
