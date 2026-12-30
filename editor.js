let page=0
const field=(label,k,v='',type='text',attrs='required')=>`<label>${label}<input name="${k}" type="${type}" value="${esc(v)}" ${attrs}></label>`
const select=(label,k,opts,val)=>`<label>${label}<select name="${k}">${opts.map(([v,n])=>`<option value="${esc(v)}" ${v==val?'selected':''}>${esc(n)}</option>`).join('')}</select></label>`
function dialog(title,html,save,del){
 form.innerHTML=`<h2 class="flex">${title}${btn('X','modal.close()','','push')}</h2>${html}<div class="flex">${del?'<button type="button" id="delete" style="color:#be3333">삭제</button>':''}<button class="primary push">저장</button></div>`
 form.onsubmit=e=>{e.preventDefault();if(save(Object.fromEntries(new FormData(form)))!==false){modal.close();commit()}}
 if(del)$('#delete').onclick=()=>{if(confirm('삭제할까요?')&&del()!==false){modal.close();commit()}}
 modal.showModal()
}
function details(fresh=false){
 let d=fresh?{}:data
 dialog(fresh?'새 여행':'여행 정보',field('여행 이름','title',d.title)+field('시작일','start',d.start,'date')+field('여행 일수','days',d.days||4,'number','required min=1 max=90'),v=>{
 if(fresh){if(!confirm('현재 여행을 교체합니다. 필요한 경우 먼저 파일로 저장하세요.'))return false;file=null;data={items:[],links:[],groups:[],scenes:[],expenses:[]};day=0;page=0}
 if(data.items.some(o=>o.day>=+v.days||o.endDay>=+v.days)){alert('기간 밖의 일정을 먼저 옮겨 주세요.');return false}
 Object.assign(data,v,{days:+v.days});day=Math.min(day,data.days-1)})
}
function editEntry(link,i){
 if(!link&&data.items[i]?.flight)return editFlight(i)
 const arr=link?data.links:data.items,o=arr[i]||{day:day<0?0:day,type:[1,4,2,5][page]??1}
 let h=field(link?'링크 이름':'장소 / 일정','name',o.name)
 if(!link)h+=select('날짜','day',Array.from({length:data.days},(_,j)=>[j,date(j)]),o.day)+field('시간','time',o.time,'time')+select('분류','type',cats.map((c,j)=>[j,c]),o.type)+field('위치 / 주소','address',o.address,'text','')+field('기본 정보','info',o.info,'text','')+field('메모 / TIP','note',o.note,'text','')+field('비용 (원)','krw',o.krw,'number','min=0')+field('예상 비용 (엔)','cost',o.cost,'number','min=0')
 if(!link&&[2,3].includes(o.type))h+=categoryField(o)+select('일정 반영','unscheduled',[['0','일정에 포함'],['1','맛집 후보로만 보관']],o.unscheduled?'1':'0')
 h+=field('링크 URL','url',o.url,'url',(link?'required ':'')+'pattern="https?://.+"')+optionField(o)
 dialog(link?'링크 관리':'일정 관리',h,v=>{if(!link){if(o.fromList)v.fromList=true;if(Number.isInteger(o.mealSlot)&&v.time===o.time)v.mealSlot=o.mealSlot;if(o.mapId&&o.name===v.name)v.mapId=o.mapId;v.unscheduled=v.unscheduled==="1";v.day=+v.day;v.type=+v.type;v.cost=+v.cost}
 if(i==null)arr.push(v);else arr[i]=v},i!=null?()=>arr.splice(i,1):null)
}
function optionField(o){return select('포함 조건','opt',[['','항상 포함'],...data.groups.flatMap(g=>g.opts.map(v=>[v,g.name+' · '+v]))],o.opt)}
function group(i){
 let g=data.groups[i]
 const used=()=>[...data.items,...data.links,...data.expenses].map(o=>o.opt)
 function update(opts){
 if(g?.opts.some(o=>!opts.includes(o)&&used().includes(o))){alert('연결된 일정이나 링크, 비용의 포함 조건을 먼저 변경하세요.');return false}
 if(data.scenes.length&&(!g||String(opts)!==String(g.opts))){if(!confirm('선택지 구성이 바뀌면 저장한 시나리오가 초기화됩니다. 계속할까요?'))return false;data.scenes=[]}
 }
 dialog('옵션 그룹',field('그룹 이름','name',g?.name)+field('선택지 (쉼표로 구분)','opts',g?.opts.join(', ')),v=>{
 let opts=v.opts.split(',').map(s=>s.trim()).filter(Boolean),all=[...data.groups.filter(a=>a!==g).flatMap(a=>a.opts),...opts]
 if(opts.length<2||new Set(all).size!==all.length){alert('중복 없는 선택지를 2개 이상 입력하세요.');return false}
 if(update(opts)===false)return false
 data.groups[i??data.groups.length]={name:v.name,opts,pick:Math.max(0,opts.indexOf(g?.opts[g.pick]))}
 },g?()=>update([])===false?false:data.groups.splice(i,1):null)
}
function scene(i){
 let s=data.scenes[i]
 dialog('시나리오',field('이름','name',s?.name)+'<p>'+data.groups.map((g,j)=>esc(g.opts[s?s.p[j]:g.pick])).join(' · ')+'</p>',v=>{data.scenes[i??data.scenes.length]={...v,mealOptions:s?s.mealOptions:structuredClone(data.mealOptions||{}),meals:s?s.meals:structuredClone(data.meals||{}),p:s?.p||data.groups.map(g=>g.pick)}},s?()=>data.scenes.splice(i,1):null)
}
function restore(i){data.mealOptions=structuredClone(data.scenes[i].mealOptions||{});data.meals=structuredClone(data.scenes[i].meals||{});data.groups.forEach((g,j)=>g.pick=data.scenes[i].p[j]);commit()}
function commit(){
 const str=JSON.stringify(data,null,2),handle=file
 if(owner)queueSave()
 else try{localStorage.setItem(storageKey,str);status='브라우저 저장됨'}catch{status='저장 실패 · 파일로 저장하세요'}
 if(handle){status='저장 중';queue=queue.then(async()=>{const out=await handle.createWritable();await out.write(str);await out.close();if(handle===file){status='파일 자동 저장됨';render()}}).catch(()=>{if(handle===file){file=null;status='파일 저장 실패';render()}})}
 render()
}
async function saveAs(){
 if(window.showSaveFilePicker)try{file=await showSaveFilePicker({suggestedName:'trip.json'});commit();return}catch(e){if(e.name==='AbortError')return}
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.download='trip.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
async function openTrip(){
 if(!window.showOpenFilePicker)return $('#upload').click()
 try{let [handle]=await showOpenFilePicker({types:[{description:'여행 파일',accept:{'application/json':['.json']}}]});await loadTrip(await handle.getFile(),handle)}catch(e){if(e.name!=='AbortError')$('#upload').click()}
}
$('#upload').onchange=async e=>{if(e.target.files[0])await loadTrip(e.target.files[0]);e.target.value=''}
async function loadTrip(f,h){
 try{
 let d=JSON.parse(await f.text())
 if(!d.items.every(o=>Number.isInteger(o.day)&&o.day>=0&&o.day<d.days) || !Number.isInteger(d.days)||d.days<1||d.days>90||!Array.isArray(d.expenses)||!Array.isArray(d.scenes)||!d.groups.every(g=>Array.isArray(g.opts)&&g.opts.every(x=>typeof x==='string')&&g.opts[g.pick])||!d.items.every(o=>Number.isInteger(o.type)&&cats[o.type]&&typeof o.time==='string')||![...d.items,...d.links].every(o=>!o.url||/^https?:\/\//i.test(o.url))||typeof d.start!=='string'||!d.scenes.every(s=>Array.isArray(s.p)))throw Error()
 if(!confirm('현재 여행을 이 파일로 교체할까요?'))return
 file=h&&await h.requestPermission({mode:'readwrite'})==='granted'?h:null
 data=d;page=day=0;commit()
 }catch{alert('올바른 Triplog JSON 파일을 선택하세요.')}
}
const yen=n=>'¥'+Number(n||0).toLocaleString('ko-KR')
function expense(i){
 let o=data.expenses[i]||{}
 dialog('비용 관리',field('항목','name',o.name)+field('추가 예상 비용 (일정에 없는 비용만)','plan',o.plan,'number','min=0')+field('실제 지출 (엔)','spent',o.spent,'number','min=0')+optionField(o),v=>{data.expenses[i??data.expenses.length]=v},i!=null?()=>data.expenses.splice(i,1):null)
}
function setParty(){
 dialog('여행 인원 설정',field('전체 인원 (본인 포함)','travelers',data.travelers??'','number','required min="1" step="1" inputmode="numeric"')+
 field('100엔당 원화 환율 (선택)','yenRate',data.yenRate||'','number','min="0.01" step="any" inputmode="decimal" placeholder="환율 입력 시 원화로 합산"'),v=>{
  if(!Number.isSafeInteger(+v.travelers)||+v.travelers<1)return false
  data.travelers=+v.travelers
  data.yenRate=+v.yenRate
 })
}
function partyBudget(total,planned,spent){
 const n=data.travelers,rate=data.yenRate
 const ready=Number.isSafeInteger(n)&&n>0
 const heading=`<section class="box"><h2 class="flex">1인당 여행비 ${btn('Pencil','setParty()',ready?n+'명 · 변경':'인원 설정','primary push')}</h2>`
 if(!ready)return heading+'<p class="muted">본인을 포함한 인원을 설정하면 전체 여행비를 균등하게 나눠 보여드려요.</p></section>'
 const estimate=rate>0?won(Math.round((total+planned*rate/100)/n)):[won(Math.round(total/n)),yen(Math.round(planned/n))].join(' + ')
 const values=[['원화 비용',won(Math.round(total/n))],['현지 예상',yen(Math.round(planned/n))],['현지 실제 지출',yen(Math.round(spent/n))]]
 if(data.limit)values.push(['현지 예산',yen(Math.round(data.limit/n))])
 return heading+`<p>1인당 예상 합계</p><h2 class="green">${estimate}</h2>
 <div class="stats">${values.map(([label,value])=>`<div><small>${label}</small><h2>${value}</h2></div>`).join('')}</div>
 <small>전체 비용을 ${n}명으로 나눠 반올림했어요. 예상 합계에는 실제 지출을 중복해서 더하지 않아요. ${rate>0?'100엔당 '+won(rate)+' 적용':'인원 설정에서 환율을 입력하면 원화로 합산해요.'}</small></section>`
}
function budget(){
 let list=itinerary().filter(o=>+o.cost),extras=data.expenses.filter(active)
 let planned=list.reduce((s,o)=>s+Number(o.cost),0)+extras.reduce((s,o)=>s+Number(o.plan),0),spent=data.expenses.reduce((s,o)=>s+Number(o.spent),0)
 const rows=itinerary().filter(o=>+o.krw>0),total=rows.reduce((s,o)=>s+Number(o.krw),0)
 return partyBudget(total,planned,spent)+wonBudget(rows,total)+`<div class="box"><h2 class="flex">현지 예산 · 엔 ${btn('Pencil','setLimit()','','green')}${btn('Plus','expense()','비용 추가','primary push')}</h2><div class="stats">${[['총예산',data.limit?yen(data.limit):'미설정'],['선택 일정 예상',yen(planned)],['실제 지출',yen(spent)],['남은 예산',data.limit?yen(data.limit-spent):'—']].map(([n,v])=>`<div><small>${n}</small><h2>${v}</h2></div>`).join('')}</div><p class="muted">선택한 일정의 예상 비용과 추가 예상 비용을 합산합니다. 실제 지출은 선택과 관계없이 유지됩니다.</p>
 ${list.map(o=>`<div class="link flex">${esc(o.name)}<span class="push">예상 ${yen(o.cost)}</span>${btn('Pencil','editEntry(false,'+(o.sourceIndex??data.items.indexOf(o))+')')}</div>`).join('')}
 ${data.expenses.map((o,i)=>`<div class="link flex">${esc(o.name)}<span class="push">예상 ${active(o)?yen(o.plan):'제외'} · 지출 ${yen(o.spent)}</span>${btn('Pencil','expense('+i+')')}</div>`).join('')}</div>`
}
function setLimit(){dialog('총예산 설정',field('일본 엔 (JPY)','limit',data.limit,'number','min=0 required'),v=>data.limit=+v.limit)}

function directory(shopping){
 const entries=new Map()
 const add=(o,target,cat)=>{
 const key=o.name.trim().toLowerCase()
 const row=entries.get(key)||{name:o.name,targets:[],imported:false}
 row.imported||=!!o.fromList
 row.targets.push({target,cat})
 entries.set(key,row)
 }
 if(shopping)(data.shops||[]).forEach((o,i)=>add(o,'shop'+i,o.cat))
 data.items.forEach((o,i)=>{
 if(shopping&&o.type===5)add(o,'place'+i,'일정')
 if(!shopping&&food(o)&&!entries.has(o.name.trim().toLowerCase()))add(o,'food'+i,cuisine(o))
 })
 const list=[...entries.values()].sort((a,b)=>a.name.localeCompare(b.name,'ko'))
 const shared=data.links.find(o=>o.url?.includes('maps.app.goo.gl'))
 return `<section class="box directory"><div class="flex"><h2>전체 목록 · ${list.length}</h2>${btn('FolderOpen','importFoods('+shopping+')','목록 가져오기','btn push')}</div>
 ${shopping?'':btn('MapPin','addMapFood()','지도 링크로 추가','primary mapAdd')}
 <p class="muted">목록에서 가져온 항목 ${list.filter(o=>o.imported).length}개 · 공유 지도와 자동 동기화되지 않습니다.</p>
 ${shared?anchor(shared,esc(shared.name)+' · 지도 열기','chip'):''}
 ${sourceList()}<input type="search" placeholder="이름 또는 분류 검색" aria-label="전체 목록 검색" oninput="findPlace(this.value)">
 <div class="directoryList">${list.map(o=>`<div>${o.targets.map(t=>`<button onclick="showPlace('${t.target}')">${esc(o.name)}<small>${esc(t.cat)}</small></button>`).join('')}</div>`).join('')}</div>
 <small id="noMatch" ${list.length?'hidden':''}>표시할 항목이 없습니다.</small></section>`
}
function findPlace(value){
 let found=false
 for(const row of document.querySelectorAll('.directoryList>div')){
 row.hidden=!row.textContent.toLowerCase().includes(value.trim().toLowerCase())
 found||=!row.hidden
 }
 $('#noMatch').hidden=found
}
function showPlace(id){
 if(page===2&&foodFilter){foodFilter='';render()}
 const el=document.getElementById(id)
 if(!el)return
 el.scrollIntoView({block:'center'})
 el.animate([{outline:'3px solid #efb542'},{outline:'3px solid transparent'}],1450)
}

function shopList(){
 const shops=data.shops||[]
 const visits=itinerary().filter(o=>o.type===5)
 const route=visits.length?`<section class="box"><h2>날짜별 쇼핑 동선</h2>${[...new Set(visits.map(o=>o.day))].map(d=>`<h3>${d+1}일차</h3>${visits.filter(o=>o.day===d).map(o=>`<div class="link"><b>${esc(o.time)}　${esc(o.name)}</b><div class="muted">${esc(o.note||'')}</div></div>`).join('')}`).join('')}</section>`:''
 return route+directory(true)+`<div class="flex heading"><h2>쇼핑 체크리스트</h2><small>${shops.filter(o=>o.done).length} / ${shops.length} 완료</small>${btn('Plus','shopEdit()','추가','primary push')}</div>
 <p class="muted">지도에서 매장 위치를 확인하고 방문한 곳을 체크하세요.</p>
 <section class="shopgrid">${[...new Set(shops.map(o=>o.cat))].map(cat=>`<section class="box"><h2>${esc(cat)}</h2>${shops.map((o,i)=>o.cat===cat?`<div id="shop${i}" class="flex link"><label class="flex"><input type="checkbox" onchange="data.shops[${i}].done=this.checked;commit()" ${o.done?'checked':''}>${brand(o)}</label><div class="push">${anchor({url:noteLink(o.url)||map(o.query||o.name)},'지도')}</div>${btn('Pencil','shopEdit('+i+')','','muted')}</div>`:'').join('')}</section>`).join('')}</section>`
}
function shopEdit(i){
 const a=data.shops??=[],o=a[i]||{}
 dialog('쇼핑 목록',field('분류','cat',o.cat||'기타')+field('매장 이름','name',o.name)+field('지도 검색어','query',o.query,'text','')+field('추천 메모','note',o.note??marks[o.name]?.at?.(-1),'text',''),v=>{a[i??a.length]={...o,...v}},i!=null?()=>a.splice(i,1):null)
}
const cuisines=[
 ['스시·해산물',/스시|초밥|즈시|鮨|寿司|ずし|すし|sushi|해산물|海鮮|횟집/i],
 ['장어',/이나카안|장어|うなぎ|鰻|unagi/i],
 ['고기·철판',/야키니쿠|焼肉|고기|스테이크|오코노미|鉄板|철판|お好み|돈까스|돈카츠|とんかつ/i],
 ['술집·꼬치',/이자카야|居酒屋|야키토리|꼬치|오뎅|焼鳥|焼き鳥|선술집|술집|맥주집|酒場/i],
 ['카레·양식',/카레|커리|カレー|비어 하우스|베어 후르츠|양식|파스타|피자|이탈리아|curry/i],
 ['면류',/우동|라멘|라면|소바|うどん|そば|ラーメン|ramen/i],
 ['카페·디저트',/카페|커피|빵집|제과|베이커리|케이크|디저트|킷사텐|喫茶|カフェ|珈琲|パン屋|café|cafe|coffee|bakery/i],
 ['기타 식당',/식당|음식점|레스토랑|정식|일식|중식|食堂|restaurant/i],
 ['분류 확인',/$^/]
]
function cuisine(o){return o.cuisine||cuisines.find(([,r])=>r.test(o.name+' '+(o.kind||'')))?.[0]||(o.type===3?'카페·디저트':'분류 확인')}
function categoryField(o){return select('음식 종류','cuisine',[['','자동 분류'],...cuisines.map(([n])=>[n,n])],o.cuisine||'')}
let foodFilter=''
function foods(){
 const rows=data.items.filter(o=>[2,3].includes(o.type))
 const groups=new Map()
 for(const o of rows){
 const key=o.name.trim().toLowerCase()
 if(!groups.has(key))groups.set(key,[])
 groups.get(key).push(o)
 }
 const all=[...groups.values()]
 const counts=cuisines.map(([n])=>all.filter(g=>cuisine(g[0])===n).length)
 if(!counts[cuisines.findIndex(([n])=>n===foodFilter)])foodFilter=''
 const shared=data.links.find(o=>o.url?.includes('maps.app.goo.gl'))
 return directory(false)+`<div class="flex heading" style="flex-wrap:wrap"><h2>맛집과 카페</h2>${btn('Plus','editEntry(false)','추가','primary')}</div>
 <div class="flex" style="flex-wrap:wrap;margin:16px 0"><button class="${foodFilter?'btn':'primary'}" onclick="foodFilter='';render()">전체</button>${cuisines.map(([n],i)=>counts[i]?`<button class="${foodFilter===n?'primary':'btn'}" onclick="foodFilter=cuisines[${i}][0];render()">${n} ${counts[i]}</button>`:'').join('')}</div>
 <div class="places">${all.filter(g=>!foodFilter||foodFilter===cuisine(g[0])).sort((a,b)=>cuisine(a[0]).localeCompare(cuisine(b[0]),'ko')).map(g=>{
 const o=g[0]
 return `<section class="box" id="food${data.items.indexOf(o)}">${dish(o)}<small class="green">${esc(cuisine(o))}</small><h3>${esc(o.name)}</h3>${placeDetail(o)}${itinerary().filter(v=>v.assigned&&v.name===o.name).map(v=>'<small class="green">'+date(v.day)+' · '+esc(v.time)+' 선택됨</small>').join(' · ')}${g.map(v=>`<div class="flex link">${v.unscheduled?'방문 후보':date(v.day)+' · '+esc(v.time)+(itinerary().includes(v)?' · 선택됨':' · 후보')}${btn('Pencil','editEntry(false,'+data.items.indexOf(v)+')','','push')}</div>`).join('')}<p class="tip">${esc([o.address,o.info,o.note||o.kind||placeOf(o)?.kind].filter(Boolean).join(' · ')||'메모를 추가하세요')}</p>${anchor({url:o.url||map(o.name)},'지도 / 링크','chip')}</section>`
 }).join('')}</div>`
}
function selectPending(on){for(const el of document.querySelectorAll('#preview input'))el.checked=on}
function foodRows(s){
 const lines=s.split(/\r?\n/).map(x=>x.trim()).filter(Boolean)
 if(/^"?(?:title|제목|이름|장소명)"?,/i.test(lines[0]||'')){
 const result=[]
 for(const line of lines.slice(1)){
 const a=Array.from((','+line).matchAll(/,(?:"((?:[^"]|"")*)"|([^,]*))/g),m=>(m[1]||m[2]||'').replaceAll('""','"'))
 if(a[0])result.push({name:a[0],url:a.find(v=>/^https?:\/\//i.test(v))||'',kind:a[1]||''})
 }
 return result
 }
 const rating=/^[0-5][.,]\d\s*(?:\(|$)|^리뷰 없음/
 const results=[]
 if(lines.some(l=>rating.test(l))){
 lines.forEach((l,i)=>{if(i&&rating.test(l))results.push({name:lines[i-1],kind:lines[i+1]||''})})
 }else for(const l of lines){const [name,kind]=l.split(/\t|\s+·\s+/);if(name&&!/^https?:/i.test(name))results.push({name,kind})}
 return results
}
function parsePlace(text){
 const match=text.match(/https?:\/\/[^\s<>"]+/i)
 if(!match)return null
 try{
  const u=new URL(match[0])
  if(u.username||u.password||u.port)return null
  const short=u.hostname==='maps.app.goo.gl'||(u.hostname==='goo.gl'&&u.pathname.startsWith('/maps/'))
  const google=/^(?:(?:www|maps)\.)?google\.(?:com|co\.jp|co\.kr|com\.tw|co\.uk|de|fr|ca|com\.au)$/.test(u.hostname)
  if(short?!u.pathname.split('/').filter(Boolean).length:(!google||(!u.hostname.startsWith('maps.')&&!/^\/maps(?:\/|$)/.test(u.pathname))))return null
  if(/\/placelists\/|\/maps\/dir\/|!11m2!2s/.test(u.pathname)&&!u.pathname.includes('/place/'))return null
  const segment=u.pathname.match(/\/maps\/(?:place|search)\/([^/]+)/)?.[1]
  const hint=text.slice(0,match.index).trim().split('\n')[0].replace(/\s*[·|–-]\s*Google (Maps|지도).*$/i,'').trim()
  const label=segment?decodeURIComponent(segment.replace(/\+/g,' ')):u.searchParams.get('query')||u.searchParams.get('q')||''
  const name=hint||(/^(@|data=|place_id:|[-\d.]+,)/i.test(label)?'':label)
  const id=u.searchParams.get('query_place_id')||u.pathname.match(/!1s(0x[\da-f]+:0x[\da-f]+)/i)?.[1]
  return {url:u.href,name,key:id|| (short?u.hostname+u.pathname.replace(/\/$/,''):u.origin+u.pathname+'?'+label)}
 }catch{return null}
}
function addMapFood(){
 dialog('지도 링크로 맛집 추가',`<label>Google 지도 공유 링크<textarea name="link" rows="3" required placeholder="https://maps.app.goo.gl/…"></textarea></label>
 <div id="mapHint" aria-live="polite"></div>${field('가게 이름','name','','text','placeholder="나중에 입력해도 돼요"')}${categoryField({})}${field('메모','note','','text','')}
 <p class="muted">맛집 후보로 저장합니다. 끼니에서 선택하면 일정에 표시됩니다.</p>`,v=>{
  const p=parsePlace(v.link)
  const hint=$('#mapHint')
  if(!p){hint.textContent='Google 지도에서 장소 한 곳의 공유 링크를 붙여넣으세요.';return false}
  const name=v.name.trim()||p.name||'지도 맛집 · '+new URL(p.url).pathname.split('/').filter(Boolean).at(-1)?.slice(-8)
  const found=data.items.find(o=>food(o)&&(o.name.trim().toLowerCase()===name.toLowerCase()||parsePlace(o.url||'')?.key===p.key))
  if(found){hint.textContent='이미 등록된 맛집입니다 · '+found.name;return false}
  const entry={name,url:p.url,note:v.note.trim(),cuisine:v.cuisine,unscheduled:true,day:0,time:'12:00',type:2,opt:''}
  if(cuisine(entry)==='카페·디저트')entry.type=3
  const i=data.items.push(entry)-1
  foodFilter=''
  requestAnimationFrame(()=>showPlace('food'+i))
 })
 const {link,name}=form.elements
 let last=''
 link.oninput=()=>{
  const p=parsePlace(link.value)
  if(!name.value||name.value===last)name.value=last=p?.name||''
  $('#mapHint').innerHTML=p?anchor(p,'지도에서 확인','chip')+(p.name?'':'<p class="muted">상호가 없는 링크는 임시 이름으로 저장됩니다.</p>'):''
 }
 link.focus()
}

function importFoods(shopping=false){
 dialog(shopping?'쇼핑 목록 가져오기':'맛집 목록 가져오기','<p>Google 지도에서 복사한 목록이나 한 줄에 한 곳씩 적은 상호를 붙여넣으세요. Google Takeout의 저장됨 CSV도 사용할 수 있습니다.</p><input type="file" id="csv" accept=".csv"><textarea id="paste" rows="6" style="width:100%;margin-top:12px" placeholder="상호 · 음식 종류"></textarea><p class="muted">이름이 같은 곳은 건너뜁니다. 분류가 불분명한 곳은 선택해 주세요.</p><div id="preview"></div>',()=>{
 const selected=Array.from(form.querySelectorAll('input:checked'),el=>pending[+el.value])
 if(!selected.length){alert('가져올 장소를 선택하세요.');return false}
 if(shopping){
  data.shops??=[]
  data.shops.push(...selected.map(o=>({name:o.name,cat:'가져온 장소',query:o.name,url:o.url,done:false,fromList:true,note:o.kind||''})))
 }else data.items.push(...selected)
 foodFilter=''
 })
 let pending=[]
 function preview(){
 const seen=new Set((shopping?[...(data.shops||[]),...data.items.filter(o=>o.type===5)]:data.items.filter(food)).map(o=>o.name.trim().toLowerCase()))
 pending=[]
 for(const o of foodRows($('#paste').value)){
 const k=o.name.trim().toLowerCase()
 if(!k||seen.has(k))continue
 seen.add(k)
 pending.push({...o,fromList:true,url:o.url||map(o.name+' 北九州市'),unscheduled:true,type:2,day:0,time:'12:00',opt:'',note:o.kind||''})
 }
 $('#preview').innerHTML='<b>새 후보 '+pending.length+'곳</b><div class="flex"><button type="button" class="chip" onclick="selectPending(true)">전체 선택</button><button type="button" class="chip" onclick="selectPending(false)">선택 해제</button></div>'+pending.map((o,i)=>`<label class="flex"><input style="width:auto" type="checkbox" value="${i}" ${(shopping?/마트|쇼핑|잡화|백화점|의류|store|shop/i.test(o.kind):cuisine(o)!=='분류 확인')?'checked':''}>${esc(o.name)} · ${esc(shopping?o.kind||'분류 확인':cuisine(o))}</label>`).join('')
 }
 $('#paste').oninput=preview
 $('#csv').onchange=async e=>{if(e.target.files[0]){$('#paste').value=await e.target.files[0].text();preview()}}
}

function places(){
 if(page===2)return foods()
 return (page===3?shopList():"")+`<div class="heading flex"><h2>${['','숙소','맛집과 카페','쇼핑 장소'][page]}</h2>${btn('Plus','editEntry(false)','장소 추가','primary push')}</div><div class="places">`+data.items.filter(o=>[[],[4],[2,3],[5]][page].includes(o.type)).sort((a,b)=>a.day-b.day||a.time.localeCompare(b.time)).map(o=>`<div id="place${data.items.indexOf(o)}" class="box"><small class="flex green">Day ${o.day+1} · ${esc(o.time)} · ${active(o)?'일정 포함':'후보'}${btn('Pencil','editEntry(false,'+(o.sourceIndex??data.items.indexOf(o))+')','','push')}</small><h3>${esc(o.name)}</h3>${placeDetail(o)}${o.address?'<p>'+esc(o.address)+'</p>':''}${esc(o.info)}<p class="tip">TIP　${esc(o.note)||'메모를 추가하세요'}</p><div class="flex">${anchor({url:noteLink(placeOf(o)?.url)||map(o.address||o.name)},icon('MapPin')+'지도','chip')}${o.url?anchor(o,'관련 링크','chip'):''}<small class="push">${[+o.krw?won(o.krw):'',+o.cost?yen(o.cost):''].filter(Boolean).join(' · ')}</small></div></div>`).join('')+'</div>'
}

icons.Plane='<path d="M21 16v-2l-8-5V4a1 1 0 0 0-2 0v5l-8 5v2l8-2v5l-2 2v1l3-1 3 1v-1l-2-2v-5z"/>'
function flightSummary(o){
 return '<p class="green">'+esc([o.airline,o.number,o.depart&&o.depart+' 출발',o.arrive&&date(o.endDay)+' '+o.arrive+' 도착'].filter(Boolean).join(' · '))+'</p>'
}
function flights(){
 const sorted=data.items.filter(o=>o.flight).sort((a,b)=>a.day-b.day||a.time.localeCompare(b.time))
 const cards=sorted.map(o=>`<section class="box ticket">
 <h2 class="flex">${icon('Plane')}${esc(o.airline||o.kind)} ${esc(o.number)}${btn('Pencil','editFlight('+(o.sourceIndex??data.items.indexOf(o))+')','','push')}</h2>
 <p class="muted">${esc(o.kind)} · ${active(o)?'일정 포함':'후보'} · 현지 시각</p>
 <div class="route"><div>${date(o.day)}<strong>${esc(o.depart||'--:--')}</strong>${esc(o.from||'출발지 미정')}</div>
 ${icon('Plane')}<div>${date(o.endDay)}<strong>${esc(o.arrive||'--:--')}</strong>${esc(o.to||'도착지 미정')}</div></div>
 ${[['예약번호',o.booking],['좌석',o.seat],['수하물',o.bags],['메모',o.note],['예상 비용',[+o.krw?won(o.krw):'',+o.cost?yen(o.cost):''].filter(Boolean).join(' · ')]].filter(a=>a[1]).map(([k,v])=>'<p><small>'+k+'</small>　'+esc(v)+'</p>').join('')}
 ${o.url?anchor(o,'관련 링크','chip'):''}</section>`).join('')
 const moves=data.items.map((o,i)=>o.type===0&&!o.flight?`<button class="link" onclick="editFlight(${i})">${date(o.day)} · ${esc(o.name)} ${icon('Plus')}</button>`:'').join('')
 return `<div class="heading flex"><h2>항공편</h2>${btn('Plus','editFlight()','항공편 추가','primary push')}</div>
 <a class="chip" style="margin:0 0 16px" href="https://www.vjw.digital.go.jp/" target="_blank" rel="noopener noreferrer">일본 입국 준비 · Visit Japan Web ${icon('ExternalLink')}</a><div class="tickets">${cards||'<div class="box">가는 편과 오는 편을 등록하면 전체 일정에도 표시됩니다.</div>'}</div>
 ${moves?'<details class="box"><summary>기존 이동 일정을 항공편으로 변경</summary>'+moves+'</details>':''}
 <small>예약번호는 브라우저와 저장한 JSON 파일에 그대로 남습니다. 파일 공유 시 주의하세요.</small>`
}
function editFlight(i){
 const old=data.items[i], o=old||{}, d=o.day??Math.max(0,day)
 const dates=Array.from({length:data.days},(_,j)=>[j,date(j)])
 const arrivalOnly=!o.flight&&/도착$/.test(o.name||'')
 const [from,to]=(o.name||'').split('→').map(s=>s.trim())
 const optional=(label,key,v=o[key],type='text')=>field(label,key,v,type,'')
 let h=select('구간','kind',['가는 편','오는 편','경유 / 기타'].map(x=>[x,x]),o.kind||(d===data.days-1&&d?'오는 편':'가는 편'))
 h+='<div class="pair">'+optional('항공사','airline')+optional('편명','number')+'</div>'
 h+=optional('출발 공항 / 터미널','from',o.from??(to?from:''))+'<div class="pair">'+select('출발일','day',dates,d)+optional('출발 시각','depart',o.depart??(arrivalOnly?'':o.time),'time')+'</div>'
 h+=optional('도착 공항 / 터미널','to',o.to??(arrivalOnly?from.replace(/도착$/,'').trim():to))+'<div class="pair">'+select('도착일','endDay',dates,o.endDay??d)+optional('도착 시각','arrive',o.arrive??(arrivalOnly?o.time:o.note?.match(/(\d\d:\d\d).*도착/)?.[1]),'time')+'</div>'
 h+='<div class="pair">'+optional('예약번호','booking')+optional('좌석','seat')+'</div>'+optional('수하물','bags')+optional('메모','note',o.note??o.name)+field('관련 링크','url',o.url,'url','pattern="https?://.+"')+field('비용 (원)','krw',o.krw,'number','min=0')+field('예상 비용 (엔)','cost',o.cost,'number','min=0')+optionField(o)
 dialog('항공편 정보',h,v=>{
 if(!v.from&&!v.to&&!v.number){alert('공항 또는 편명을 입력하세요.');return false}
 if(+v.endDay<+v.day||(!v.depart&&+v.endDay!==+v.day)){alert('날짜를 확인하고 여러 날짜에 걸친 항공편은 출발 시각을 입력하세요.');return false}
 data.items[i??data.items.length]={...o,...v,flight:true,type:0,day:+v.day,endDay:+v.endDay,time:v.depart||v.arrive||'미정',cost:+v.cost,name:(v.from||'출발지 미정')+' → '+(v.to||'도착지 미정')}
 },o.flight?()=>data.items.splice(i,1):null)
}
const marks={
 '돈키호테':['DON<br>DONKI','#ffdc3c','#20222c','말차 과자 · 입욕제'],
 '다이소':['DAISO','#ec2473','여행용 소분통 · 주방 소품'],
 '스탠다드 프로덕츠':['Standard<br>Products','#e9e4dc','#32352e','나무 식기 · 수납 바구니'],
 '무인양품':['MUJI','#7c1025','바움쿠헨 · 휴대용 문구'],
 '로피아':['ロピア','#d82b35','제철 과일 · 현지 도시락'],
 '주변 마트':['MARKET','#317858','유자 후추 · 후리카케'],
 '몽벨':['mont•bell','#165b8c','등산 양말 · 경량 파우치'],
 '유니클로':['UNI<br>QLO','#ed171e','히트텍 · 기본 티셔츠'],
 'GU':['GU','#133b9d','#ffe632','와이드 팬츠 · 니트'],
 '프릭스스토어':["FREAK’S<br>STORE",'#1f2943','그래픽 티셔츠 · 볼캡'],
 '세컨드스트리트':['2nd<br>STREET','#2453a2','빈티지 데님 · 중고 아우터'],
 '포터':['PORTER','#262828','탱커 숄더백 · 카드지갑']
}
function brand(o){
 const a=Object.hasOwn(marks,o.name)?marks[o.name]:[icon('Bookmark'),'#368379','']
 return `<b class="mark" aria-hidden="true" style="background:${a[1]};color:${a.length===4?a[2]:'white'};font-size:${a[0].length<5?17:10}px">${a[0]}</b><div><span>${esc(o.name)}</span>${placeDetail(o)}<small>${esc(o.note??a.at(-1))}</small></div>`
}
function dish(o){
 const cat=cuisine(o),name=o.name
 const path=(d,c='none')=>`<path d="${d}" fill="${c}"/>`
 const oval=(x,y,w,h,c)=>`<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="${c}"/>`
 const rice='#fffdf0', gold='#ffc450', red='#ff785b',brown='#b55b35',mint='#87cfb5'
 let bg='#fff1de',art='',base=oval(60,66,47,13,'#fffdf7')+oval(60,65,37,8,'#e0f1ed')
 const face=(x,y)=>`<g transform="translate(${x} ${y})">${oval(-9,0,1,1,'#532f28')+oval(9,0,1,1,'#532f28')+path('M-3 2q3 4 6 0')}<g stroke="none">${oval(-14,3,3,2,'#ff9983')+oval(14,3,3,2,'#ff9983')}</g></g>`
 const steam=path('M52 23q-6-4 0-10M65 21q-5-4 0-10')
 if(cat.startsWith('스시')){
 bg='#ffe9e4'
 const piece=(x,y,c)=>`<g transform="translate(${x} ${y}) rotate(-7)">${path('M-24 0Q-33 21-19 23H19Q32 22 24 0Z',rice)+path('M-33 7Q-30-14-9-12H20Q34-11 33 7Q15 2-33 7Z',c)}<path d="M-18 2l10-12M-4 1L5-10M10 1l9-10" stroke="#ffdec0" stroke-width="3"/>${face(0,13)}</g>`
 art=piece(75,32,'#eb5457')+piece(44,47,red)
 }else if(cat.startsWith('카페')){
 bg='#faf0df'
 art=/빵/.test(name)?path('M32 64V43C12 24 44 8 56 22C77 3 105 24 88 43V64Q60 72 32 64Z',gold)+path('M40 59V39Q29 19 57 29Q86 17 80 41V59Z',rice)+face(60,47):oval(88,48,14,11,rice)+oval(88,48,8,5,bg)+path('M29 35Q30 72 59 70Q87 70 88 35Z',mint)+oval(58,35,30,8,rice)+oval(58,36,25,5,'#965238')+face(58,53)+steam
 }else if(cat.startsWith('술집')){
 bg='#fff4ca'
 art=oval(85,47,16,17,gold)+oval(85,47,10,11,bg)+path('M32 25L35 68Q59 76 83 68L85 25Z',gold)+path('M30 33Q19 18 39 18Q43 1 60 14Q75 4 80 19Q99 17 86 33Q77 28 74 40Q65 46 64 32Q47 27 30 33Z',rice)+face(57,49)+path('M42 57v6M73 57v6')
 }else if(cat==='장어'){
 bg='#ffe7c8'
 art=path('M16 30H104L97 68H23Z','#ae3934')+path('M16 30L34 14H88L104 30L94 51H25Z',rice)+[0,1,2].map(i=>`<g transform="translate(${32+i*22},19) skewX(-9)">${path('M0 0h20v26H0Z',brown)+path('M4 6h12M4 13h12M4 20h12')}</g>`).join('')+face(60,58)
 }else if(cat.startsWith('고기')&&!/오코노/.test(name)){
 bg='#ffe8d7'
 art=path('M24 61C3 34 48 14 78 20Q111 26 89 48Q76 79 24 61Z',red)+path('M28 51Q24 32 59 27Q100 22 76 46Q64 67 28 51Z','#f5946a')+oval(78,34,9,6,rice)+face(49,43)
 }else{
 bg='#e6f5ec'
 art=path('M18 40Q23 72 60 72Q98 72 102 40Z',mint)+oval(60,39,42,16,rice)+oval(60,38,38,12,/오코노/.test(name)?brown:'#db873b')+path('M39 39Q32 24 53 27Q76 15 83 35Q83 49 55 45Q42 47 39 39Z',rice)+oval(59,35,10,7,gold)+face(60,60)+steam
 }
 return `<div class="dish" style="background-color:${bg}"><svg viewBox="0 0 120 88" fill="none" stroke="#643d32" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${base+art+path('M12 25h10M17 20v10M99 13h7M102.5 9v8')} </svg></div>`
}

function noteLink(raw){
 if(!raw)return ''
 try{
  const url=new URL(raw)
  return ['http:','https:'].includes(url.protocol)?url.href:''
 }catch{return ''}
}
function noteKind(raw){
 const url=noteLink(raw)
 if(!url)return '메모'
 const h=new URL(url).hostname
 if(/(^|\.)instagram\.com$/.test(h))return 'Instagram'
 if(/(^|\.)(youtube\.com|youtu\.be)$/.test(h))return 'YouTube'
 return '웹 링크'
}
function noteHeading(n){
 return n.title||n.body?.split('\n')[0]?.slice(0,40)||noteKind(n.url)
}
let boardRev=-1,boardBusy=false,boardStatus='메모 연결 대기'
async function boardRequest(body={}){
 const res=await fetch(endpoint.replace(/triplog_plans$/,'rpc/triplog_memo_board'),{
  method:'POST',headers:{apikey:publishable,'x-triplog-access':access,'Content-Type':'application/json'},
  body:JSON.stringify(body),referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)})
 if(!res.ok)throw Error('memo')
 return res.json()
}
async function loadBoard(silent=false){
 if(!noteCipher||boardBusy)return
 boardBusy=true
 try{
  const row=await boardRequest()
  if(row.rev!==boardRev){
   const notes=row.ciphertext?await unseal(row.ciphertext,noteCipher):[]
   if(!Array.isArray(notes)||modal.open)return
   sharedNotes=notes;boardRev=row.rev
  }
  if(!silent)boardStatus='공유 메모 · DB 연결됨'
 }catch{boardStatus='메모 연결 실패 · 다시 불러오세요'}
 finally{boardBusy=false}
}
async function saveBoard(notes){
 if(boardBusy||boardRev<0){alert('먼저 메모를 다시 불러오세요.');return}
 boardBusy=true
 const buttons=[...form.querySelectorAll('button')]
 buttons.forEach(b=>b.disabled=true)
 try{
  const sealed=await seal(JSON.stringify(notes),noteCipher)
  const row=await boardRequest({expected:boardRev,sealed})
  if(row.ciphertext!==sealed)throw Error()
  sharedNotes=notes;boardRev=row.rev;boardStatus='공유 메모 · DB 저장 완료'
  modal.close();render()
 }catch{alert('메모를 저장하지 못했습니다. 연결을 확인하거나 작성 내용을 복사한 뒤 최신 메모를 불러오세요.')}
 finally{boardBusy=false;buttons.forEach(b=>b.disabled=false)}
}
function visibleNotes(){return noteCipher?sharedNotes:data.notes||[]}
function pinMemo(i){
 const notes=structuredClone(visibleNotes())
 notes[i].pinned=!notes[i].pinned
 if(noteCipher)return saveBoard(notes)
 data.notes=notes;commit()
}
function pinnedNotes(){
 const links=visibleNotes().map((n,i)=>n.pinned?(noteLink(n.url)?anchor({url:noteLink(n.url)},icon('Bookmark')+esc(noteHeading(n)),'chip'):`<button class="chip" onclick="${'editNote('+i+')'}">${icon('Bookmark')}${esc(noteHeading(n))}</button>`):'').join('')
 return links?`<div class="quick">${links}</div>`:''
}
function youtubePreview(raw){
 const value=raw?.trim()
 if(!value)return ''
 const href=noteLink(value.includes(':')?value:'https://'+value)
 if(!href)return ''
 const u=new URL(href)
 const [route,video]=u.pathname.split('/').filter(Boolean)
 let id
 if(['youtu.be','www.youtu.be'].includes(u.hostname))id=route
 else if(/^(www\.|m\.|music\.)?youtube\.com$/.test(u.hostname)){
  if(route==='watch')id=u.searchParams.get('v')
  if(['embed','shorts','live'].includes(route))id=video
 }
 if(!id||!/^[-\w]{11}$/.test(id))return ''
 return `<a class="ytPreview" href="${esc(href)}" target="_blank" rel="noopener noreferrer" aria-label="YouTube에서 영상 보기">
 <img loading="lazy" referrerpolicy="no-referrer" src="https://i.ytimg.com/vi/${id}/hqdefault.jpg" alt="" onerror="this.parentNode.classList.add('noImage');this.remove()">
 <span>▶</span><small>YouTube에서 보기 ↗</small></a>`
}
function localNoteCandidates(){
 const key=n=>JSON.stringify([n.title,n.body,n.url].map(s=>(s||'').trim()))
 const seen=new Set(visibleNotes().map(key)),result=[]
 for(const [store,label] of [['triplog.personal.1','공유본'],['triplog1','일반 화면'],...(owner?[['current','본인용']]:[])]){
  const source=store==='current'?data:readTrip(store)
  if(!Array.isArray(source?.notes))continue
  for(const row of source.notes){
   if(!row)continue
   const {title='',body='',url='',pinned}=row
   if(![title,body,url].every(s=>typeof s==='string')||!(title+body+url).trim())continue
   const note={title,body,url,pinned:!!pinned}
   if(seen.has(key(note)))continue
   seen.add(key(note))
   result.push({note,label})
  }
 }
 return result
}
function importDeviceNotes(){
 if(!noteCipher||boardRev<0)return
 const candidates=localNoteCandidates()
 if(!candidates.length)return alert('이 브라우저에서 새로 가져올 메모가 없습니다.')
 form.innerHTML=`<h2>기기 메모 가져오기</h2><p>선택한 메모는 링크를 가진 모두에게 공유됩니다. 기존 일정과 원본 메모는 유지됩니다.</p>
 ${candidates.map(({note,label},i)=>`<label class="link" style="overflow-wrap:anywhere"><input type="checkbox" name="pick" value="${i}" style="width:auto"> ${label} · ${esc(noteHeading(note))}<br><small>${esc(note.body)} ${esc(note.url)}</small></label>`).join('')}
 <button type="button" class="btn" onclick="form.querySelectorAll('[name=pick]').forEach(c=>c.checked=true)">전체 선택</button><div class="flex"><button type="button" onclick="modal.close()">취소</button><button class="primary push">선택한 메모 저장</button></div>`
 form.onsubmit=e=>{
  e.preventDefault()
  const picked=new FormData(form).getAll('pick')
  if(!picked.length)return alert('가져올 메모를 선택하세요.')
  page=6
  saveBoard([...sharedNotes,...picked.map(i=>candidates[i].note)])
 }
 modal.showModal()
}
function noteStorage(){
 if(!noteCipher)return '<p>이 브라우저에만 저장됩니다. 기존 여행 링크에서 기기 메모를 가져올 수 있어요.</p>'
 const count=localNoteCandidates().length
 return `<section class="box"><div class="flex"><b>${esc(boardStatus)}</b><button class="btn push" onclick="loadBoard().then(render)">다시 불러오기</button></div>
 <p>링크를 가진 사람은 모두 메모를 추가·수정·삭제할 수 있어요.</p>
 ${count&&boardRev>=0?`<button class="primary" onclick="importDeviceNotes()">기기 메모 ${count}개 가져오기</button>`:''}</section>`
}
function notePage(){
 const notes=visibleNotes()
 const cards=notes.map((n,i)=>({n,i})).sort((a,b)=>Number(b.n.pinned)-Number(a.n.pinned)||b.i-a.i)
 return `<div class="heading flex"><h2>메모</h2><small>${notes.length}개</small>${btn('Plus','editNote()','메모 추가','primary push')}</div>
 ${noteStorage()}<p class="muted"> 고정한 메모는 일정표 위에도 표시됩니다. 공동 메모는 여행 일정과 별도로 저장됩니다.</p>
 ${cards.length?'<input class="noteSearch" type="search" placeholder="제목, 메모, 링크 검색" aria-label="메모 검색" oninput="filterNotes(this.value)">':''}
 <div class="places notes">${cards.map(({n,i})=>{
 const url=noteLink(n.url),kind=noteKind(url),preview=youtubePreview(url)
 return `<section class="box" data-note="${i}"><div class="flex"><b class="noteKind" data-kind="${kind}">${icon(kind==='Instagram'?'Camera':url?'Link':'Pencil')}${kind}</b>
 <button class="push ${n.pinned?'fixedNote':'muted'}" onclick="pinMemo(${i})">${icon('Bookmark')}${n.pinned?'고정 해제':'고정'}</button>${btn('Pencil','editNote('+i+')','','muted')}</div>
 ${preview}${n.title?'<h3>'+esc(n.title)+'</h3>':''}<p>${esc(n.body)}</p>
 ${url&&!preview?anchor({url},esc(n.title?new URL(url).hostname:url),'chip'):''}</section>`
 }).join('')}</div>
 <div class="box noteEmpty" ${cards.length?'hidden':''}>${cards.length?'검색 결과가 없습니다.':'인스타그램 릴스, 유튜브 영상이나 여행 중 기억할 내용을 저장하세요.'}</div>`
}
function filterNotes(q){
 let visible=0
 for(const el of document.querySelectorAll('[data-note]')){
 const n=visibleNotes()[el.dataset.note]
 el.hidden=![n.title,n.url,n.body,noteKind(n.url)].join(' ').toLowerCase().includes(q.trim().toLowerCase())
 if(!el.hidden)visible++
 }
 $('.noteEmpty').hidden=visible>0
}
function editNote(i){
 const notes=structuredClone(visibleNotes()),n=notes[i]||{}
 dialog('메모',(noteCipher?'<p>공유 링크를 가진 모두가 읽고 수정할 수 있습니다.</p>':'')+field('링크','url',n.url,'text','inputmode="url" placeholder="인스타그램, 유튜브 등 URL 붙여넣기"')+'<div id="notePreview"></div>'+field('제목','title',n.title,'text','')+
 `<label>메모<textarea name="body" rows="5" placeholder="기억할 내용이나 영상의 시간대">${esc(n.body)}</textarea></label>
 <label class="flex"><input style="width:auto;margin:0" type="checkbox" name="pinned" ${n.pinned?'checked':''}>일정표 위에 고정</label>`,v=>{
 const title=v.title.trim(),body=v.body.trim(),raw=v.url.trim()
 const url=noteLink(raw&&!raw.includes(':')?'https://'+raw:raw)
 if(raw&&!url){alert('http 또는 https 링크를 입력하세요.');return false}
 if(!title&&!body&&!url){alert('링크, 제목, 메모 중 하나를 입력하세요.');return false}
 notes[i??notes.length]={title,body,url,pinned:!!v.pinned}
 if(noteCipher){saveBoard(notes);return false}
 data.notes=notes
 },i!=null?()=>{if(noteCipher){saveBoard(notes.filter((_,k)=>k!==i));return false}notes.splice(i,1);data.notes=notes}:null)
 const input=form.elements.url
 input.oninput=()=>{$('#notePreview').innerHTML=youtubePreview(input.value)}
 input.oninput()
}

setInterval(async()=>{
 if(page!==6||!noteCipher||boardBusy||modal.open||document.hidden||document.activeElement?.classList.contains('noteSearch'))return
 const prev=boardRev
 await loadBoard(true)
 if(prev!==boardRev&&page===6&&!modal.open)render()
},20000)
startTrip()

function won(value){return Number(value).toLocaleString('ko-KR')+'원'}
function wonBudget(rows,total){
 return `<section class="box"><h2 class="flex">원화 비용 <span class="push green">${won(total)}</span></h2>
 <p class="muted">선택한 일정의 원화 금액만 합산합니다. 왕복 항공료는 한 편에만 입력하세요.</p>
 ${rows.map(o=>`<div class="link flex"><span>${esc(o.flight?'항공 · '+o.name:o.name)}</span><b class="push" style="white-space:nowrap">${won(o.krw)}</b>${btn('Pencil','editEntry(false,'+(o.sourceIndex??data.items.indexOf(o))+')')}</div>`).join('')}</section>`
}
