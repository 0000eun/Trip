const $=s=>document.querySelector(s), modal=$('dialog'), form=$('form')
const icon=n=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${icons[n]}</svg>`
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const btn=(n,action,title='',cls='')=>`<button type="button" class="${cls}" onclick="${action}" aria-label="${title||({Pencil:'편집',Plus:'추가',Ellipsis:'수정 및 삭제',X:'닫기'}[n])}">${icon(n)}${title?'<span>'+title+'</span>':''}</button>`
const cats=['이동','관광','식사','카페','숙소'], symbols=['TrainFront','Camera','Utensils','Coffee','Bed'], colors=['#407ac8','#128878','#dc7b28','#a86545','#8257c6']
const map=name=>'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(name)
const item=(day,time,name,type,note,opt='')=>({day,time,name,type,note,opt,url:map(name)})
let day=0,file,queue=Promise.resolve(),status='브라우저 저장'
const active=o=>!o.unscheduled&&(!o.opt||data.groups.some(g=>g.opts[g.pick]===o.opt))
const date=i=>{let d=new Date(data.start+'T12:00:00');d.setDate(d.getDate()+i);return d.getMonth()+1+'.'+String(d.getDate()).padStart(2,'0')+' ('+'일월화수목금토'[d.getDay()]+')'}
const anchor=(o,label,cls='')=>`<a class="${cls}" target="_blank" rel="noopener noreferrer" href="${esc(o.url)}">${label}${icon('ExternalLink')}</a>`
function render(){
let d=data
const now=japanNow()
currentDateIndex=now.index
if(autoFocus&&now.index>=0)day=now.index
if(now.index<0)autoFocus=false
$('#topbar').innerHTML=`<div class="flex logo">${icon('Send')}Triplog</div><div class="push"></div><small class="flex">${icon('CloudCheck')}${status}</small>${btn('FolderOpen','openTrip()','열기','btn')}${btn('Download','saveAs()','파일 저장','primary')}`
let rows=itinerary().filter(o=>day<0||o.day===day)
$('main').innerHTML=`<section class="hero"><small class="flex">${icon('MapPin')} ${d.demo?'예시 여행':'나의 여행'} · ${d.days-1}박 ${d.days}일</small><h1 class="flex">${esc(d.title)} ${btn('Pencil','details()')}</h1><div class="flex">${icon('CalendarDays')}${esc(d.start.slice(0,4))}.${date(0)} — ${date(d.days-1)}</div>${isPersonal&&/^[0-9a-f]{64}$/i.test(shareKey)?btn('Link','shareTrip()','여행 링크 공유','shareTrip'):''}</section>
${syncBar()}<div class="tabs">${['전체 일정','숙소','맛집','쇼핑','예산','항공','개인 메모'].map((n,i)=>`<button class="${page===i?'current':''}" onclick="foodFilter='';page=${i};render()">${n}</button>`).join('')}</div>
${page===0?pinnedNotes():''}
${page===6?notePage():page===5?flights():page===4?budget():page?places():`<div class="grid"><section>${rail(rows)}<nav><button class="${day<0?'on':''}" onclick="followClock=false;day=-1;render()">전체<small>${d.days}일</small></button>${Array.from({length:d.days},(_,i)=>`<button class="${i===day?'on':''}" onclick="followClock=false;day=${i};render()">Day ${i+1}<small>${date(i)}</small></button>`).join('')}</nav>
<div class="flex heading"><h2>${day<0?'전체 일정':'하루 일정'}</h2><small>${rows.length}개</small>${now.index>=0?'<button class="clock" onclick="jumpNow()">지금으로</button>':''}${btn('Plus','editEntry(false)','일정 추가','primary push')}</div>
<p class="muted">이동 시간은 지역별 계획용 여유 시간입니다. 길찾기에서 실제 경로를 확인하세요.</p>${rows.map((o,k)=>`${day<0&&rows.find(a=>a.day===o.day)===o?'<h3>Day '+(o.day+1)+' · '+date(o.day)+'</h3>':''}${leg(rows[k-1],o)}<div class="row" id="stop${k}"><div class="time">${esc(o.time)}</div><div class="dot"></div><article><div class="badge" style="color:${colors[o.type]};background:${colors[o.type]}17">${icon(o.flight?'Plane':symbols[o.type])}</div><div class="content"><b>${esc(o.name)}</b> ${o.opt?'<small class="green"> · '+esc(o.opt)+'</small>':''}${o.flight?flightSummary(o):''}<p>${esc(o.note)}</p>${o.url?anchor(o,icon('MapPin')+' 지도 / 링크','chip'):''}${mealChoices(o)}</div>${btn('Ellipsis','editEntry(false,'+(o.sourceIndex??d.items.indexOf(o))+')')}</article></div>`).join('')||'<p class="box">선택한 조합에 일정을 추가해 보세요.</p>'}</section>
<aside><div class="box"><h2 class="flex">${icon('GitFork')}끼니 · 일정 조합 <button class="toggle muted" onclick="document.body.classList.toggle('expanded');this.textContent=document.body.classList.contains('expanded')?'접기':'펼치기'">${document.body.classList.contains('expanded')?'접기':'펼치기'}</button> ${btn('Plus','group()','옵션 추가','push green muted')}</h2>
${meals()}
${d.groups.map((g,i)=>!g.showWithMeals&&g.opts.some(v=>d.items.some(o=>o.opt===v&&mealKey(o)))?'':`<div class="flex" style="margin:20px 0 4px"><b>${esc(g.name)}</b>${btn('Pencil','group('+i+')','','muted push')}</div><div class="flex">${g.opts.map((v,j)=>`<button class="choice ${g.pick===j?'selected':''}" onclick="data.groups[${i}].pick=${j};commit()"><span class="radio" style="flex:none"></span>${esc(v)}</button>`).join('')}</div>`).join('')}
<div class="flex" style="border-top:1px solid #eee;padding-top:17px;margin-top:20px"><b>시나리오</b>${btn('Bookmark','scene()','현재 조합 저장','green push muted')}</div>
${d.scenes.map((s,i)=>`<div class="flex link"><button onclick="restore(${i})">${esc(s.name)}</button>${btn('Ellipsis','scene('+i+')','','push')}</div>`).join('')}</div>
<div class="box"><h2 class="flex">${icon('Link')}링크 모음 ${btn('Plus','editEntry(true)','','push green')}</h2>${d.links.filter(active).map(o=>`<div class="flex link">${anchor(o,icon('Bookmark')+esc(o.name))}${btn('Ellipsis','editEntry(true,'+d.links.indexOf(o)+')','','muted')}</div>`).join('')}</div></aside></div>`}<footer class="flex"><small>${status}</small>${btn('FilePlus','details(true)','새 여행','btn push')}</footer><small>영업시간과 교통편은 여행 메모 기준이며 방문 전 확인이 필요합니다.</small><p><small><a href="https://commons.wikimedia.org/wiki/File:Night_Views_from_Mount_Sarakura_20170527-4.jpg">사진 © Suicasmo · CC BY-SA 4.0 · 크기 조정</a></small></p>`
if($("nav"))$("nav").scrollLeft=$("nav .on").offsetLeft-$("nav").offsetLeft-80
railSize.disconnect()
if(page===0){
 alignStops()
 if($('.rail'))railSize.observe($('.rail').parentElement)
 tickRail()
}
}
function japanNow(){
 const d=new Date(Date.now()+9*3600000).toISOString()
 const index=(Date.parse(d.slice(0,10))-Date.parse(data.start))/86400000
 return {index:index>=0&&index<data.days?index:-1,time:d.slice(11,16)}
}
const mins=t=>Number(t.slice(0,2))*60+Number(t.slice(3,5))
let autoFocus=true,followClock=true,lastStop=''
function jumpNow(){
 const n=japanNow()
 if(n.index<0)return
 day=n.index;page=0;autoFocus=followClock=true;render()
}
function goStop(id){
 const el=document.getElementById(id)
 if(!el)return
 followClock=false
 el.scrollIntoView({block:'center',behavior:'smooth'})
 el.animate([{background:'#ffe8b5'},{background:'transparent'}],1000)
}
function rail(rows){
 const list=rows.filter(o=>/^\d\d:\d\d$/.test(o.time))
 if(!list.length)return ''
 return `<div class="rail" aria-label="일정 노선"><div class="track">${list.map((o,i)=>`<button type="button" style="top:${100*i/Math.max(1,list.length-1)}%" data-day="${o.day}" data-time="${o.time}" data-id="stop${rows.indexOf(o)}" onclick="goStop(this.dataset.id)" title="${date(o.day)} ${o.time} ${esc(o.name)}" aria-label="${o.time} ${esc(o.name)}"></button>`).join('')}<div class="train" hidden>${icon('TrainFront')}</div></div></div>`
}
function tickRail(){
 if(page!==0||document.querySelector('dialog[open]'))return
 const n=japanNow()
 if(n.index<0)return
 const stops=[...document.querySelectorAll('.track button')].filter(b=>+b.dataset.day===n.index)
 const clock=$('.clock')
 if(clock)clock.textContent='지금으로 · '+n.time
 if(!stops.length)return
 const m=mins(n.time),i=stops.findLastIndex(b=>mins(b.dataset.time)<=m)
 const a=stops[Math.max(0,i)],b=stops[i+1]
 const progress=i>=0&&b?(m-mins(a.dataset.time))/(mins(b.dataset.time)-mins(a.dataset.time)):0
 const train=$('.train')
 train.hidden=false
 train.style.top=(parseFloat(a.style.top)+(b?progress*(parseFloat(b.style.top)-parseFloat(a.style.top)):0))+'%'
 for(const [j,stop] of stops.entries()){
  const el=document.getElementById(stop.dataset.id)
  stop.classList.toggle('past',j<=i)
  el.classList.toggle('currentStop',j===i)
  el.classList.toggle('nextStop',j===i+1)
 }
 const target=document.getElementById(a.dataset.id)
 if(autoFocus||followClock&&lastStop&&lastStop!==a.dataset.id){
  target.scrollIntoView({block:'center'})
 }
 autoFocus=false;lastStop=a.dataset.id
}
let currentDateIndex=-2
function updateClock(){
 if(isPersonal&&!$(".hero"))return
 const n=japanNow()
 if(n.index!==currentDateIndex&&page===0&&!modal.open){
  currentDateIndex=n.index
  if(followClock&&n.index>=0){autoFocus=true;day=n.index}
  render()
 }else tickRail()
}
setInterval(updateClock,15000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)updateClock()})
for(const event of ['wheel','touchmove'])addEventListener(event,()=>followClock=false,{passive:true})
let mealDay=0
const food=o=>o.type===2||o.type===3
function mealKey(o){
 if(!food(o)||o.unscheduled)return ''
 if(Number.isInteger(o.mealSlot))return o.day+'-'+o.mealSlot
 const h=mins(o.time)
 return o.day+'-'+(h<600?0:h<735?1:h<840?(o.type===3?2:1):h<1020?2:h<1200?3:4)
}
function menuItems(){
 const seen=new Set()
 return data.items.filter(o=>food(o)&&!seen.has(o.name)&&seen.add(o.name))
}
function slots(d){
 const original=data.items.filter(o=>o.day===d&&mealKey(o))
 const hasFlights=data.items.filter(o=>o.flight&&o.day===d)
 return ['아침 · 킷사텐','점심','카페 · 간식','저녁','이자카야'].flatMap((label,j)=>{
  const key=d+'-'+j,pool=original.filter(o=>mealKey(o)===key)
  const base=pool.find(active),custom=data.meals?.[key],time=custom?.time||base?.time||pool[0]?.time||['08:30','12:00','15:00','18:30','21:00'][j]
  if(!pool.length&&!custom&&hasFlights.some(o=>o.kind==='가는 편'&&time<o.arrive||o.kind==='오는 편'&&time>=o.depart))return []
  const pick=custom?(pool.find(o=>o.name===custom.name)||data.items.find(o=>food(o)&&o.name===custom.name)):base
  return [{key,label,j,pool,time,pick,custom}]
 })
}
function itinerary(){
 const result=data.items.filter(o=>active(o)&&!mealKey(o)&&!(/이나카안.*대기/.test(o.name)&&data.meals?.[o.day+'-1']&&!/이나카안/.test(data.meals[o.day+'-1'].name)))
 for(let d=0;d<data.days;d++){
  for(const s of slots(d)){
   if(!s.custom)result.push(...s.pool.filter(active))
   else if(s.pick)result.push({...s.pick,time:s.time,day:d,opt:'',sourceIndex:data.items.indexOf(s.pick),assigned:s.key})
  }
 }
 return result.sort((a,b)=>a.day-b.day||a.time.localeCompare(b.time)||Number(!!a.opt)-Number(!!b.opt))
}
function pickMeal(key,value,time){
 data.meals??={}
 if(value==='komeda'||value==='doutor'){
  const [name,q]=value==='komeda'?['코메다 커피 · 가쓰야마공원','コメダ珈琲店 北九州勝山公園店']:['도토루 · 우오마치','ドトールコーヒーショップ 小倉魚町店']
  value=data.items.push({day:0,name,type:3,unscheduled:true,note:'아침 후보 · 방문 전 지점과 영업시간 확인',time:'08:30',url:map(q),opt:''})-1
 }
 const slot=choiceSlot(key)
 if(value!=='skip'&&slot){
  const next=value==='reset'?slot.pool.find(active):data.items[+value]
  const names=mealAlternatives(slot).map(o=>o.name)
  const index=names.indexOf(next?.name)
  if(index>=0&&slot.pick)names[index]=slot.pick.name
  else if(index>=0)names.splice(index,1)
  data.mealOptions??={}
  data.mealOptions[key]=names
 }
 if(value==='reset')delete data.meals[key]
 else data.meals[key]={name:value==='skip'?'':data.items[+value].name,time}
 followClock=false
 commit()
}
function meals(){
 const d=mealDay=day>=0?day:Math.min(mealDay,data.days-1)
 return `<div class="mealpanel"><div class="flex"><b>끼니별 선택</b>${day<0?'<select aria-label="끼니 날짜" onchange="mealDay=+this.value;render()">'+Array.from({length:data.days},(_,i)=>'<option value="'+i+'" '+(i===d?'selected':'')+'>'+date(i)+'</option>').join('')+'</select>':''}</div>
 ${slots(d).map(s=>{
 const menu=menuItems().sort((a,b)=>score(b)-score(a))
 function score(o){return s.pool.some(p=>p.name===o.name)?5:([0,2].includes(s.j)?o.type===3:s.j===4?cuisine(o).startsWith('술집'):o.type===2)?2:0}
 return `<div class="meal"><div class="flex"><b>${s.label}</b><input aria-label="${s.label} 시간" type="time" value="${esc(s.time)}" onchange="if(this.value)pickMeal('${s.key}',this.parentNode.nextElementSibling.value,this.value)"></div>
 <select aria-label="${s.label}" onchange="pickMeal('${s.key}',this.value,'${/^\d\d:\d\d$/.test(s.time)?s.time:'12:00'}')"><option value="skip">건너뛰기</option>${menu.map(o=>`<option value="${data.items.indexOf(o)}" ${o.name===s.pick?.name?'selected':''}>${esc(o.name)}</option>`).join('')}${s.j===0&&data.title.includes('기타큐슈')?(['코메다 커피 · 가쓰야마공원','도토루 · 우오마치'].map((name,i)=>menu.some(o=>o.name===name)?'':'<option value="'+(i?'doutor':'komeda')+'">'+name+' (확인 필요)</option>').join('')):''}<option value="reset">기본 조합으로 복원</option></select>
 ${s.j===0?anchor({url:map((d===data.days-1?'門司港駅':'小倉駅')+' 喫茶店 モーニング')},'근처 킷사텐 찾기','chip'):''}</div>`
 }).join('')}<p class="muted">맛집 탭에 후보를 추가하면 모든 끼니에서 선택할 수 있어요.</p></div>`
}
function locationName(o){
 if(placeOf(o))return placeOf(o).coords.join(",")
 if(o.flight)return o.to
 if(/체크아웃 → 고쿠라|공항 리무진 탑승/.test(o.name))return '小倉駅 福岡'
 if(/JR 고쿠라역/.test(o.name))return '門司港駅'
 if(o.address&&!o.url)return o.address
 if(/^https?:\/\/www\.google\.com\/maps\/search/.test(o.url))return new URL(o.url).searchParams.get('query')||o.name
 return o.name+' 北九州市'
}
function area(o){
 if(placeOf(o))return placeOf(o).coords[0]>33.92?5:1
 const n=o.name
 if(/아뮤플라자|도토루|체크아웃 → 고쿠라|세인트시티|스시로|시로야|아카즈시|마츠모토|쿄우스시|우오마치|공항 리무진/.test(n))return 1
 if(/리가로열|호텔 근처|짐 보관/.test(n))return 2
 if(/고쿠라성|리버워크|몽벨|가쓰야마공원/.test(n))return 3
 if(/이나카안/.test(n))return 4
 if(/모지코|베어 후르츠|UZU/.test(n))return 5
 return 0
}
function leg(a,b){
 if(!a||a.day!==b.day||b.flight||a.flight)return ''
 const x=area(a),y=area(b),train=x&&y&&x!==y&&(x===5||y===5)
 if(/JR 고쿠라역/.test(b.name))return ''
 const pa=placeOf(a),pb=placeOf(b)
 const meters=pa&&pb?Math.round(Math.hypot((pa.coords[0]-pb.coords[0])*111000,(pa.coords[1]-pb.coords[1])*92400)):null
 const duration=/세인트시티/.test(a.name)&&/아뮤플라자/.test(b.name)?5:a.walkBuffer||b.walkBuffer?15:meters!==null&&!train?Math.max(5,Math.ceil(meters*1.3/70/5)*5):!x||!y?0:train?45:x===y?10:x===2&&y===4||y===2&&x===4?15:20
 const link='https://www.google.com/maps/dir/?api=1&origin='+encodeURIComponent(locationName(a))+'&destination='+encodeURIComponent(locationName(b))+'&travelmode='+(train?'transit':'walking')
 const leave=mins(b.time)-duration
 const label=duration&&Number.isFinite(leave)&&leave>=0?(train?'JR 포함 ':'도보 ')+duration+'분 여유 · '+(leave<mins(a.time)?'시간 조정 필요':String(Math.floor(leave/60)).padStart(2,'0')+':'+String(leave%60).padStart(2,'0')+' 출발 권장'):'이동 시간 확인'
 return `<div class="leg">${anchor({url:link},(meters!==null?'직선 '+(meters>=1000?(meters/1000).toFixed(1)+'km':meters+'m')+' · ':'')+label+' ↗','')}</div>`
}

const railSize=new ResizeObserver(()=>{alignStops();tickRail()})
function alignStops(){
 const rail=$('.rail')
 if(!rail)return
 const stops=[...rail.querySelectorAll('button')]
 const top=rail.parentElement.getBoundingClientRect().top
 const positions=stops.map(stop=>{
  const time=document.getElementById(stop.dataset.id).querySelector('.time')
  return time.getBoundingClientRect().top-top+parseFloat(getComputedStyle(time).paddingTop)+10
 })
 const first=positions[0],length=positions.at(-1)-first
 rail.style.top=first+'px'
 rail.style.height=Math.max(1,length)+'px'
 stops.forEach((stop,i)=>stop.style.top=100*(positions[i]-first)/Math.max(1,length)+'%')
}

function mealAlternatives(slot){
 const options=data.mealOptions?.[slot.key]??slot.pool.map(o=>o.name)
 const others=new Set(options)
 others.delete(slot.pick?.name)
 return [...others].map(name=>menuItems().find(o=>o.name===name)).filter(Boolean).slice(0,2)
}
function mealChoices(row){
 if(!food(row))return ''
 const key=row.assigned||mealKey(row)
 const slot=slots(row.day).find(s=>s.key===key)
 if(!slot||slot.pick?.name!==row.name)return ''
 const choices=mealAlternatives(slot)
 return `<div class="alternatives"><button type="button" class="altEdit" onclick="editChoices('${key}')">${icon(choices.length?'Pencil':'Plus')}${choices.length?'후보 편집':'식사 후보 추가'} · ${choices.length}/2</button>
 ${choices.map((o,i)=>`<div class="altRow"><button type="button" onclick="chooseAlt('${key}',${i})"><small>후보 ${i+1}</small><b>${esc(o.name)}</b><span>선택</span></button>${anchor({url:noteLink(o.url)||map(o.name)},icon('MapPin')+'지도')}</div>`).join('')}</div>`
}
function choiceSlot(key){
 return slots(currentSlotDay(key)).find(s=>s.key===key)
}
function editChoices(key){
 const slot=choiceSlot(key)
 const current=slot.pick
 const previous=mealAlternatives(slot)
 const options=menuItems().filter(o=>o.name!==current.name)
 const rank=o=>slot.pool.some(p=>p.name===o.name)?0:cuisine(o)===cuisine(current)?1:o.type===current.type?2:3
 options.sort((a,b)=>rank(a)-rank(b)||a.name.localeCompare(b.name,'ko'))
 const menu=[['','후보 없음'],...options.map(o=>[o.name,o.name+' · '+cuisine(o)])]
 dialog('식사 후보 편집',`<p>${date(currentSlotDay(key))} · ${esc(slot.time)} · ${slot.label}</p><b>현재 선택　${esc(current.name)}</b>`+
 select('후보 1','first',menu,previous[0]?.name)+select('후보 2','second',menu,previous[1]?.name)+
 '<p class="muted">후보는 맛집 탭에서 추가할 수 있어요. 일정과 예상 비용에는 선택한 한 곳만 반영됩니다.</p>',v=>{
  const names=[v.first,v.second].filter(Boolean)
  if(new Set(names).size!==names.length){alert('서로 다른 후보를 선택하세요.');return false}
  data.mealOptions??={}
  data.mealOptions[key]=names
  followClock=false
 })
}
function currentSlotDay(key){return Number(key.split('-')[0])}
function chooseAlt(key,i){
 const s=choiceSlot(key),candidate=mealAlternatives(s)[i]
 if(candidate)pickMeal(key,String(data.items.indexOf(candidate)),s.time)
}
