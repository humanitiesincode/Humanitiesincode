import {connectGoogle,unpackProgress,snapshot} from './google.mjs'
import {parseChoices,evaluate} from './practice.mjs'
import {labels,numerals,types,fmt,clean,pct,init,tally,coverage,matches,rank} from './stats.mjs'
const paths={
 next:'M5 12h14m-6-6 6 6-6 6',
 grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 book:'M12 6C9 4 6 4 2 4v15c4 0 7 0 10 2 3-2 6-2 10-2V4c-4 0-7 0-10 2v15',
 stack:'m12 3 10 5-10 5L2 8z M2 12l10 5 10-5 M2 16l10 5 10-5',
 star:'M12 3l3 6 6.5.8-4.7 4.6 1.1 6.6-5.9-3-5.9 3 1.1-6.6-4.7-4.6L9 9z',
 lock:'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 15v2',
 calendar:'M4 5h16v16H4z M4 10h16 M8 3v4 M16 3v4 M8 14h2 M14 14h2 M8 17h2',
 chart:'M4 19V9 M10 19V4 M16 19v-7 M22 19V7',
 file:'M5 3h9l5 5v13H5z M14 3v6h5 M9 13h6 M9 17h6',
 down:'m6 9 6 6 6-6',
 close:'M6 6l12 12 M6 18 18 6',
 search:'M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 1 1 13 0 M15.5 15.5 21 21',
 save:'M6 3h12v18l-6-4-6 4z',
 download:'M12 3v12 M7 10l5 5 5-5 M4 16v5h16v-5',
 user:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 6 0 0 1 16 0',
 info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M12 11v6 M12 7v.4',
 tag:'M3 3h9l9 9-9 9-9-9z M8 8h.1',
 reset:'M4 11a8 8 0 1 1 2 7 M4 4v7h7',
 cap:'m2 9 10-5 10 5-10 5z M6 12v5q6 6 12 0v-5 M22 9v7',
 filter:'M4 7h6m4 0h6M4 17h10m4 0h2M10 4v6h4V4zM14 14v6h4v-6z',
 target:'M21 12a9 9 0 1 1-9-9 M17 12a5 5 0 1 1-5-5 M12 12l9-9m-1 5h-4V4',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 7v5l4 2',
 check:'m5 12 5 5L20 6',
}
function ic(k,s=18){return '<svg width="'+s+'" height="'+s+'" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[k]+'"/></svg>'}
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)]
const h=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const main=$('#main'),detail=$('#detail'),tip=$('#tooltip')
const pages={overview:['Overview','grid'],bank:['Question bank','book'],revision:['Revision priorities','target'],sources:['Sources & method','file']}
const fields={y:'Year',r:'Literary period',a:'Author',w:'Work',f:'Theory',l:'Linguistics',u:'Syllabus unit'}
const colors={Verbatim:'#48417d',Conceptual:'#85264a',New:'#e7b061',Baseline:'#c9cbd5'}
let db,q,ps,tab='overview',filters={},page=1,chart='rate',group='u',focus='topics',sort='Latest first',compare=2024,scope='live',idLabel='',marked=false,onlySaved=false,historyQ=[],cmode='',myList=new Set(),paperPractice=false,paperIndex=0
const progress=$('#progress')
let account=null, google=null, unavailable=false, records=new Map(), indexById, outgoing=[], sending=false, failed=false
function signLink(out,label,cls=''){
 return google?button(out?'logout':'login',label,cls||'textbtn'):''
}
function updateHeader(){
 $('#account').innerHTML=button('progress',ic(account?'user':'chart',17)+'<span>'+(account?'My progress':'Progress')+'</span>','profilebtn','aria-haspopup="dialog" aria-label="My progress"')+
 (account?'':signLink(false,'Sign in','signin'))
}
function loadRows(rows){
 records.clear();myList.clear()
 for(const item of rows){
  if(!indexById.has(item.question))continue
  if(item.saved)myList.add(item.question)
  if(item.pick)records.set(item.question,{pick:item.pick,time:item.answered})
 }
}
async function initStudent(){
 try{
  google=await connectGoogle()
  if(!google)return
  account=google.student()
  if(account)loadRows(unpackProgress(await google.read(account),indexById))
 }catch{unavailable=true}
}
function saveChange(change){
 if(!account||unavailable)return
 outgoing.push(change)
 flush()
}
function syncStatus(){
 for(const el of $$('.syncnotice')){
  el.hidden=!failed&&!unavailable
  el.innerHTML=unavailable?'Cloud sync is unavailable. This tab will keep your current practice until you reload. Download a copy in My progress.':failed?'Changes haven’t synced. '+button('resync','Retry saving','textbtn'):''
 }
 $('#account').classList.toggle('unsynced',failed||unavailable)
 const state=$('#syncstate')
 if(state)state.textContent=failed||unavailable?'Sync interrupted':outgoing.length?'Saving…':'Synced'
}
function endSession(){
 document.body.style.visibility='hidden'
 myList.clear();records.clear();outgoing=[];attempts.clear()
 location.reload()
}
async function flush(){
 if(sending||!account||unavailable)return
 failed=false;sending=true;syncStatus()
 try{
  while(outgoing.length){
   if(google.student()!==account){endSession();return}
   await google.write(account,outgoing[0])
   outgoing.shift()
  }
 }catch{failed=true}
 finally{sending=false;syncStatus()}
}
function observeIdentity(){
 if(google)google.subscribe(uid=>{if(uid!==account)endSession()})
 window.addEventListener('pageshow',e=>{if(e.persisted)endSession()})
 window.addEventListener('online',()=>{if(failed)flush()})
 window.addEventListener('offline',()=>{if(account){failed=true;syncStatus()}})
 document.addEventListener('change',e=>{if(e.target.id==='restorefile'&&e.target.files.length)restoreProgress(e.target.files[0])})
}
function message(text){
 if(!progress.open)showProgress()
 const el=$('#progressmsg')
 el.textContent=text
 el.hidden=false
 el.scrollIntoView({block:'nearest'})
}
async function changeAccount(action){
 if(!google)return
 try{
  if(action==='logout'){
   if(outgoing.length&&!failed){message('Saving your changes. Sign out again once syncing finishes.');return}
   await google.logout()
  }else{
   if((myList.size||records.size)&&!progress.open){showProgress();return}
   await google.login()
  }
 }catch(error){
  if(error.code!=='auth/popup-closed-by-user')message('Google sign-in could not finish. Allow pop-ups and try again. You can still practise as a guest.')
 }
}
function downloadProgress(){
 const body={format:'humanitiesincode-v1',...snapshot(myList,records)}
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify(body)],{type:'application/json'}))
 a.download='HumanitiesInCode-progress-'+new Date().toISOString().slice(0,10)+'.json'
 a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
async function restoreProgress(file){
 if(account)return
 try{
  if(file.size>800000)throw Error()
  const data=JSON.parse(await file.text())
  if(data.format!=='humanitiesincode-v1'||!data.saved||!data.answers)throw Error()
  const rows=unpackProgress(data,indexById)
  if(!rows.length)throw Error()
  for(const item of rows){
   if(item.saved)myList.add(item.question)
   if(item.pick&&(!records.has(item.question)||records.get(item.question).time<item.answered))records.set(item.question,{pick:item.pick,time:item.answered})
  }
  draw();showProgress();message('Restored your saved questions and latest answers in this tab.')
 }catch{message('Choose a valid HumanitiesInCode progress file.')}
}
function latestRows(){
 return [...records.entries()].filter(([k])=>indexById.has(k)).sort((a,b)=>b[1].time-a[1].time).map(([id,record])=>{
  const x=indexById.get(id)
  return {x,result:evaluate(x.solution.keys,record.pick).result}
 })
}
function showProgress(confirm=false){
 const latest=latestRows(), graded=latest.filter(r=>r.result!=='neutral'),incorrect=graded.filter(r=>r.result==='wrong')
 const right=graded.length-incorrect.length
 const saved=[...myList].map(k=>indexById.get(k)).filter(Boolean)
 const stat=(v,title)=>'<div><strong>'+v+'</strong><span>'+title+'</span></div>'
 const action=(k,count,title,icon)=>button(k,ic(icon,18)+'<span>'+title+'</span><b>'+fmt(count)+'</b>','paction',count?'':'disabled')
 progress.innerHTML='<div class="dtop"><span>'+ic(account?'lock':'user',17)+(account?' Signed in':' Guest practice')+'</span>'+button('leaveprogress',ic('close',22),'close','aria-label="Close progress"')+'</div>'+
 '<div class="mypanel"><h2 id="mytitle">My progress</h2>'+
 (account?'<p class="sub"><span id="syncstate">Synced</span> · Your account only</p>':'<p class="sub">'+(unavailable?'Account sync is unavailable. ':'')+'This tab only. Reloading or leaving clears guest practice.</p>')+
 '<p class="syncnotice" role="alert" hidden></p>'+
 '<div class="mystats">'+stat(fmt(latest.length),'Attempted')+stat(fmt(right),'Correct')+stat(graded.length?pct(right,graded.length):'—','Accuracy')+'</div>'+
 '<p class="sub">Your latest answer per question counts. Accuracy excludes unscored questions.</p>'+
 '<div class="myactions">'+action('mistakes',incorrect.length,'Review mistakes','reset')+action('savedwork',saved.length,'Saved questions','save')+action('recentwork',latest.length,'Attempted questions','clock')+'</div>'+
 (latest.length?'<h3>Last practised</h3>'+button('lastwork','<b>'+h(latest[0].x.name)+' · Q'+latest[0].x.n+'</b><span>'+h(latest[0].x.t.split('(a)')[0])+'</span>','lastwork'):'')+
 '<div class="fileactions">'+button('downloadprogress',ic('download',16)+'Save progress file','btn',records.size||myList.size?'':'disabled')+(account?'':button('restoreprogress','Restore file','btn')+'<input id="restorefile" type="file" accept=".json,application/json" hidden>')+'</div>'+
 '<p class="smallnote">The file contains your bookmarks and latest choices. Keep it private.'+(account?'':' Restore it on any device to continue.')+'</p><p id="progressmsg" role="status" class="smallnote" hidden></p>'+
 (account?'<p class="smallnote">Your results are linked to your Google account. Sign out when you finish on a shared device.</p>'+signLink(true,'Sign out','btn full'):google?signLink(false,'Sign in with Google','btn primary full')+'<p class="smallnote">Sign in before practising to sync across devices. Signing in clears this guest session, so save a file first.</p>':'')+
 ((saved.length||latest.length)?(confirm?'<div class="confirmclear"><p>Clear all your saved questions and results'+(account?' across your devices':' in this tab')+'? This cannot be undone.</p><div>'+button('progress','Cancel','btn')+button('erase','Clear my data','btn primary')+'</div></div>':button('confirmclear','Clear my practice data','clearlink')):'')+
 '</div>'
 if(!progress.open)progress.showModal()
 syncStatus()
 if(confirm)progress.querySelector('.confirmclear').scrollIntoView({block:'nearest'})
 else progress.scrollTop=0
}
function openPersonal(kind){
 const recent=latestRows()
 const rows=kind==='savedwork'?[...myList].map(k=>indexById.get(k)).filter(Boolean):kind==='mistakes'?recent.filter(r=>r.result==='wrong').map(r=>r.x):kind==='lastwork'?recent.slice(0,1).map(r=>r.x):recent.map(r=>r.x)
 if(!rows.length)return
 progress.close()
 reset()
 if(kind==='lastwork'){
  scope=rows[0].live?'live':'archive';filters.p=rows[0].p
  setTab('bank');question(rows[0].i);return
 }
 scope='personal'
 const title={mistakes:'My mistakes',savedwork:'Saved questions',recentwork:'My attempts'}[kind]
 if(kind==='savedwork'){onlySaved=true;setTab('bank')}
 else drill(rows,title)
}
function handleProgress(a){
 if(a==='progress'||a==='confirmclear')showProgress(a==='confirmclear')
 else if(a==='leaveprogress')progress.close()
 else if(a==='resync')flush()
 else if(a==='erase'){
  myList.clear();records.clear();attempts.clear()

  saveChange({op:'clear'})
  reset();draw();showProgress()
 }
 else if(a==='login'||a==='logout')changeAccount(a)
 else if(a==='downloadprogress')downloadProgress()
 else if(a==='restoreprogress')$('#restorefile').click()
 else if(['mistakes','savedwork','recentwork','lastwork'].includes(a))openPersonal(a)
 else return false
 return true
}
const years=()=>[...new Set(q.filter(x=>x.live).map(x=>x.y))]
const option=(x,value,name=x)=>'<option value="'+h(x)+'" '+(String(value)===String(x)?'selected':'')+'>'+h(name)+'</option>'
const select=(id,options,value,label)=>'<label class="select"><select aria-label="'+label+'" id="'+id+'">'+options.map(([v,t])=>option(v,value,t)).join('')+'</select>'+ic('down',15)+'</label>'
const button=(act,label,cls='btn',extra='')=>'<button type="button" class="'+cls+'" data-action="'+act+'" '+extra+'>'+label+'</button>'
const empty=(title,msg='Try a different year or clear a filter.')=>'<div class="empty"><strong>'+title+'</strong><span>'+msg+'</span></div>'
const unit=x=>numerals[x]+' · '+labels[x]
function setTab(t){
 if(tab==='bank'&&t==='bank'&&paperPractice)paperPractice=false
 if(t!=='bank')paperPractice=false
 tab=pages[t]?t:'overview'
 if(tab!=='bank'){cmode='';scope='live';onlySaved=false;delete filters.search; delete filters.ids; delete filters.p;delete filters.type;delete filters.topics}
 page=1
 if(location.hash!=='#'+tab)history.replaceState(null,'','#'+tab)
 draw();window.scrollTo(0,0)
}
function selected(){
 return q.filter(x=>(scope==='personal'||(scope==='live'?x.live:!x.live))&&(!onlySaved||myList.has(x.id))&&matches(x,filters))
}
function drill(rows,title,flag=''){
 if(!rows.length)return
 filters.ids=new Set(rows.map(x=>x.i));idLabel=title;cmode=flag
 setTab('bank')
}
function filterBar(){
 return '<div class="filters">'+Object.entries(fields).map(([k,v])=>button('filter',h(filters[k]?(k==='u'?unit(+filters[k]):filters[k]):v)+ic('down',15),'fbtn '+(filters[k]?'on':''),'data-key="'+k+'" aria-expanded="false" aria-label="Filter by '+v+'"')).join('')+button('reset',ic('reset',17)+'Reset','reset')+'</div><div id="picker" hidden></div><div class="chips">'+Object.entries(filters).filter(([k])=>k!=='search').map(([k,v])=>button('remove',h(k==='ids'?idLabel:k==='p'?ps.get(v).name:k==='u'?unit(+v):v)+ic('close',14),'chip','data-key="'+k+'"')).join('')+'</div>'
}
function closePicker(){
 $('#picker')?.setAttribute('hidden','')
 $$('.fbtn').forEach(b=>b.setAttribute('aria-expanded','false'))
}
function showPicker(b){
 const k=b.dataset.key,el=$('#picker'),was=b.ariaExpanded==='true';closePicker()
 if(was)return
 b.setAttribute('aria-expanded','true')
 const other={...filters};delete other[k]
 const possible=q.filter(x=>(scope==='personal'||(scope==='live'?x.live:!x.live))&&matches(x,other)&&(!onlySaved||myList.has(x.id)))
 const counts=new Map()
 for(const x of possible)for(const v of Array.isArray(x[k])?x[k]:[x[k]])counts.set(String(v),1+(counts.get(String(v))||0))
 let values=[...counts.keys()].sort((a,b)=>k==='y'?b-a:k==='u'?a-b:k==='r'?db.periods.indexOf(a)-db.periods.indexOf(b):a.localeCompare(b))
 el.hidden=false;el.style.top=b.offsetTop+b.offsetHeight+6+'px'
 el.style.left=Math.max(0,Math.min(b.offsetLeft,main.clientWidth-Math.min(345,main.clientWidth)))+'px'
 el.innerHTML='<div class="lookup">'+ic('search')+'<input id="find" aria-label="Find '+fields[k]+'" placeholder="Find '+fields[k].toLowerCase()+'…"></div><div id="choices"></div>'
 function choices(){
 const txt=clean($('#find').value),filtered=values.filter(v=>clean(k==='u'?unit(+v):v).includes(txt))
 $('#choices').innerHTML=button('remove','All '+fields[k].toLowerCase()+'s <small>'+fmt(possible.length)+'</small>','pick','data-key="'+k+'"').replace('theorys ','theories ').replace('linguisticss ','linguistics ')+filtered.map(v=>button('pick','<span>'+h(k==='u'?unit(+v):v)+'</span><small>'+fmt(counts.get(v))+'</small>','pick '+(v===filters[k]?'active':''),'data-key="'+k+'" data-value="'+h(v)+'"')).join('')+(filtered.length?'':'<div class="hint">No tags in this selection.</div>')
 }
 choices();$('#find').focus();$('#find').oninput=choices;$('#find').onkeydown=e=>{if(e.key==='Enter')$('#choices [data-action=pick]')?.click()}
}
function draw(){
 tip.hidden=true
 $('#nav').innerHTML=Object.entries(pages).map(([k,[name,i]])=>'<a href="#'+k+'" '+(tab===k?'aria-current="page"':'')+'>'+ic(i,17)+name+'</a>').join('')
 updateHeader()
 document.title=pages[tab][0]+' · HumanitiesInCode'
 const rows=selected()
 main.innerHTML='<div class="heading"><div><div class="eyebrow">UGC-NET ENGLISH <i></i> PAPER 2</div><h1>'+({overview:'PYQ overview',bank:'Question bank',revision:'Revision priorities',sources:'Sources & method'})[tab]+'</h1></div>'+(tab==='sources'?button('overview',ic('grid',16)+'Overview'):button('export',ic('download',17)+'Export CSV','btn','id="export" '+(!rows.length?'disabled':'')))+'</div>'+
 '<p class="syncnotice" hidden role="alert"></p>'+
 (tab==='sources'?sources():filterBar()+(tab==='overview'?overview(rows):tab==='revision'?revision(rows):bank(rows)))+
 '<footer><span>HumanitiesInCode &nbsp; / &nbsp; UGC-NET English · Paper 2</span><a href="#sources">Data quality & calculations</a></footer>'
 syncStatus()
 if(tab==='overview')paintTrend(rows)
 if(tab==='bank'&&!paperPractice)$('#search').oninput=e=>{const v=e.target.value;if(v)filters.search=v;else delete filters.search;page=1;const a=selected();$('#list').innerHTML=results(a);$('#export').disabled=!a.length}
}
const legend=k=>'<span class="dot" style="background:'+colors[k]+'"></span>'+k
function overview(rows){
 if(!rows.length)return empty('No questions match these filters.')
 let cov=coverage(rows,q,compare),recent=rows.filter(x=>x.y>=2022),rc=tally(recent)
 const nyrs=new Set(rows.map(x=>x.y)).size,nPaper=new Set(rows.map(x=>x.p)).size
 const cards=[['book','Questions',fmt(rows.length),'all'],['file','Papers',nPaper,'papers'],['calendar','Exam years',nyrs,'years'],['stack','Recurring topics',rank(rows,'topics').filter(r=>r.years.length>1).length,'priorities']]
 return '<div class="metrics">'+cards.map(([i,l,val,a])=>button(a,'<span class="ico">'+ic(i,21)+'</span><span><span class="mname">'+l+'</span><strong>'+val+'</strong></span>','metric')).join('')+'</div>'+
 '<div class="panels"><section class="panel trend"><div class="cardhead"><h2>Recurrence by year</h2><div class="switch">'+button('rate','Share',chart==='rate'?'active':'')+button('count','Count',chart==='count'?'active':'')+'</div></div><p class="sub">'+(chart==='rate'?'Share of questions linked to an earlier sitting':'Questions linked to an earlier sitting')+'</p><div class="plot" id="plot"></div><div class="legend"><span>'+legend('Conceptual').replace('Conceptual','Connected PYQs')+'</span><span class="key-dash">Missing year</span></div></section>'+
 '<section class="panel recent"><div class="cardhead"><h2>Recent PYQ connections</h2><a class="info" href="#sources" title="How connections are calculated">'+ic('info',18)+'</a></div><p class="sub">2022–2026 · '+fmt(recent.length)+(recent.length===1?' selected question':' selected questions')+'</p>'+ring(recent,rc)+(recent.length?'<div class="caption">New means no link detected. '+button('untagged',fmt(recent.filter(x=>!x.topics.length).length)+' checked for exact text only','textbtn',recent.some(x=>!x.topics.length)?'':'disabled')+'</div>':'')+'</section>'+
 '<section class="panel weights"><div class="cardhead"><h2>Topic weightage</h2>'+select('group',[['u','By unit'],['topics','By topic'],['a','By author'],['w','By work'],['r','By period']],group,'Group weightage')+'</div><p class="sub">'+(group==='u'?'One primary syllabus unit per question':'Top tags · one question may have several')+'</p>'+weights(rows)+'</section>'+
 '<section class="panel compare"><div class="cardhead"><h2>Do older papers help?</h2>'+select('test',[[2024,'2024–26'],[2025,'2025–26'],[2026,'2026']],compare,'Test years')+'</div>'+compareHtml(cov)+'</section></div>'
}
function ring(recent,c){
 if(!c.n)return empty('No recent questions selected','Choose a year from 2022 onwards to see connections.')
 let start=0,arc=''
 for(const k of ['Conceptual','Verbatim','New']){
 const p=100*c[k]/c.n
 if(p)arc+='<circle cx="85" cy="85" r="70" fill="none" stroke="'+colors[k]+'" stroke-width="18" pathLength="100" stroke-dasharray="'+p+' '+(100-p)+'" stroke-dashoffset="'+(-start)+'" transform="rotate(-90 85 85)" data-action="segment" data-key="'+k+'" data-tip="'+k+' · '+fmt(c[k])+' of '+fmt(c.n)+'" />'
 start+=p
 }
 return '<div class="donut"><svg viewBox="0 0 170 170" aria-label="Recent connections">'+arc+'</svg>'+button('linked','<strong>'+pct(c.linked,c.n)+'</strong><small>connected</small>','ringcenter')+'</div><div class="ringlist">'+['Verbatim','Conceptual','New'].map(k=>button('segment','<span>'+legend(k)+'</span><strong>'+fmt(c[k])+'</strong><span>'+pct(c[k],c.n)+'</span>','ringrow','data-key="'+k+'" '+(!c[k]?'disabled':''))).join('')+'</div>'
}
function paintTrend(rows){
 const el=$('#plot');if(!el)return
 const d=years().map(y=>({y,...tally(rows.filter(x=>x.y===y))})).filter(v=>v.n)
 if(!d.length){el.innerHTML=empty('Baseline sitting','No earlier sitting is available for comparison.');return}
 const W=Math.max(270,el.clientWidth),H=el.clientHeight||244,L=45,R=24,T=26,B=H-31,rate=chart==='rate'
 const max=Math.max(...d.map(v=>rate?100*v.linked/v.n:v.linked)),step=Math.max(1,Math.ceil(max/4/(max>20?5:1))*(max>20?5:1)),lim=rate&&step*4>100?100:step*4
 const first=d[0].y,last=d.at(-1).y,X=y=>first===last?(W+L-R)/2:L+(W-R-L)*(y-first)/(last-first),Y=v=>B-(B-T)*(rate?v.linked/v.n*100:v.linked)/lim
 let svg='<svg viewBox="0 0 '+W+' '+H+'" width="100%" height="100%" role="group" aria-label="Click a year for its connected questions"><defs><linearGradient id="wash" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="#a1325c" stop-opacity=".20"/><stop offset="100%" stop-color="#a1325c" stop-opacity=".015"/></linearGradient></defs>'
 for(let i=0;i<=4;i++){let y=B-(B-T)*i/4;svg+='<path d="M'+L+' '+y+'H'+(W-R)+'" stroke="#e8e6e7" stroke-dasharray="'+(i?'4 4':'none')+'"/><text x="'+(L-10)+'" y="'+(y+4)+'" text-anchor="end">'+(lim/4*i)+(rate?'%':'')+'</text>'}
 for(let i=0;i<d.length-1;i++){
 let v=d[i],w=d[i+1],x=X(v.y),y=Y(v),x2=X(w.y),y2=Y(w),path='M'+x+' '+y+'L'+x2+' '+y2
 if(w.y===v.y+1)svg+='<path d="'+path+'V'+B+'H'+x+'Z" fill="url(#wash)"/>'
 svg+='<path d="'+path+'" stroke="#85264a" stroke-width="2.8" stroke-linecap="round" '+(w.y===v.y+1?'':'stroke-dasharray="4 6" opacity=".5"')+'/>'
 }
 d.forEach((v,i)=>{
 let x=X(v.y),y=Y(v),value=rate?pct(v.linked,v.n):v.linked,show=(W-L-R)/Math.max(1,last-first)>42||i%2===0&&W>400&&i<d.length-2||i===d.length-1||i===0
 const hitWidth=Math.min(55,(W-L-R)/Math.max(1,last-first)*.95)
 let desc=v.y+' · '+v.linked+' of '+v.n+' linked ('+pct(v.linked,v.n)+')|'+v.Verbatim+' verbatim · '+v.Conceptual+' conceptual · '+v.New+' new'+(v.Baseline?'|'+v.Baseline+' baseline questions excluded':'')
 svg+='<g tabindex="0" role="button" data-action="point" data-key="'+v.y+'" data-tip="'+desc+'" aria-label="'+desc.replaceAll('|',', ')+'"><rect x="'+(x-hitWidth/2)+'" y="3" width="'+hitWidth+'" height="'+(H-4)+'" fill="transparent"/><circle cx="'+x+'" cy="'+y+'" r="9" fill="transparent"/><circle class="point" cx="'+x+'" cy="'+y+'" r="4.4" stroke="#85264a" stroke-width="2.5" fill="white"/>'+(show?'<text class="ptlabel" x="'+x+'" y="'+(y+(i>0&&Y(d[i-1])<y-30&&y+27<B?21:-13))+'" text-anchor="middle">'+value+'</text>':'')+((W>570||d.length<8||i%2===0||i===d.length-1)?'<text x="'+x+'" y="'+(H-6)+'" text-anchor="middle">'+(W<620&&d.length>=8?'’'+(''+v.y).slice(2):v.y)+'</text>':'')+'</g>'
 })
 el.innerHTML=svg+'</svg>'
}
function weights(rows){
 let groups=group==='u'?labels.slice(1).map((name,i)=>({name,rows:rows.filter(x=>x.u===i+1),k:i+1})).filter(v=>v.rows.length).sort((a,b)=>b.rows.length-a.rows.length):rank(rows,group).sort((a,b)=>b.rows.length-a.rows.length).slice(0,10)
 if(!groups.length)return empty('No tags in this group','Try grouping by syllabus unit.')
 return '<div class="bars">'+groups.map(({name,rows:a,k})=>button('weight','<span class="barname">'+h(name)+'</span><span class="track"><i style="width:'+100*a.length/groups[0].rows.length+'%"></i></span><b>'+fmt(a.length)+'</b><small>'+pct(a.length,rows.length)+'</small>','bar','data-key="'+h(k||name)+'" title="'+h(name)+'"')).join('')+'</div>'
}
function compareHtml(c){
 const {base,extra,n}=c,period='2022–'+String(compare-1).slice(2)
 if(!n)return empty('No test questions selected','Choose a year in the test range or reset your filters.')
 return '<p class="sub">'+fmt(n)+(n===1?' test question · ':' test questions · ')+(compare===2026?'2026':compare+'–2026')+'</p><div class="gain"><strong>+'+pct(extra.length,n).replace('%','')+' pp</strong><span>'+extra.length+' extra '+(extra.length===1?'question':'questions')+' linked by adding 2012–2020</span></div>'+
 [[period+' only',base.length,'base'],['With older papers',base.length+extra.length,'combined']].map(([l,v,k])=>button(k,'<span>'+l+' <small>'+v+'/'+n+'</small></span><b>'+pct(v,n)+'</b><span class="track"><i style="width:'+100*base.length/n+'%"></i>'+(k==='combined'?'<i style="background:#d99c49;width:'+100*extra.length/n+'%"></i>':'')+'</span>','combo',v?'':'disabled')).join('')+
 '<p class="smallnote">Both sets use the same test questions. The gain measures topic coverage in percentage points, not marks.</p>'+button('extra','Review '+extra.length+' extra matches','btn primary full',extra.length?'':'disabled')
}
function paperSelect(){
 const grouped=new Map()
 for(const p of [...ps.values()].filter(p=>scope==='archive'?p.id==='2024a':p.id!=='2024a').sort((a,b)=>b.year-a.year||b.order-a.order)){
  const count=q.reduce((n,x)=>n+(x.p===p.id),0)
  if(!count)continue
  if(!grouped.has(p.year))grouped.set(p.year,[])
  grouped.get(p.year).push([p,count])
 }
 return '<label class="select paperselect"><select id="paper" aria-label="Choose a paper sitting"><option value="">All papers · '+fmt(rowsTotal())+' questions</option>'+[...grouped].map(([year,papers])=>'<optgroup label="'+year+'">'+papers.map(([p,n])=>'<option value="'+h(p.id)+'" '+(filters.p===p.id?'selected':'')+'>'+h(p.name)+' · '+n+' questions</option>').join('')+'</optgroup>').join('')+'</select>'+ic('down',15)+'</label>'
}
function rowsTotal(){return q.filter(x=>scope==='archive'?!x.live:x.live).length}
function bank(rows){
 const guest=!account?'<p class="guestnote">'+ic('user',16)+'<span>Guest practice · '+(google?signLink(false,'Sign in with Google')+' to sync your practice.':'Use '+button('progress','My progress','textbtn')+' to save or restore a progress file.')+'</span></p>':''
 if(paperPractice)return guest+paperExam(rows)
 return guest+
 '<div class="toolbar"><div class="search">'+ic('search',20)+'<input type="search" aria-label="Search questions" id="search" placeholder="Search questions, options, authors or works…" value="'+h(filters.search||'')+'"></div>'+paperSelect()+select('sort',[['Latest first','Latest first'],['Oldest first','Oldest first'],['Most links','Most links']],sort,'Sort questions')+button('saved',ic('save')+'Saved ('+myList.size+')','btn saved '+(onlySaved?'on':''),'aria-pressed="'+onlySaved+'"')+'</div>'+
 '<p class="paperhint">Choose a paper by year and sitting to practise it with a numbered question navigator.</p>'+
 '<div class="tabs">'+[['','All questions'],...types.map(t=>[t,t]),['Cancelled','Cancelled paper']].map(([v,t])=>button('type',t,(v===(scope==='archive'?'Cancelled':filters.type||''))?'active':'','data-key="'+v+'"')).join('')+'</div>'+
 (scope==='archive'?'<p class="alert">This 18 June 2024 sitting was cancelled. Q60 is incomplete. Its 99 readable items are excluded from all statistics.</p>':'')+'<div id="list">'+results(rows)+'</div>'
}
function sortedRows(rows){return rows.slice().sort((a,b)=>sort==='Most links'?b.links.length-a.links.length||b.i-a.i:(sort==='Latest first'?-1:1)*(ps.get(a.p).order-ps.get(b.p).order)||a.n-b.n)}
function results(rows){
 if(!rows.length)return empty('No questions found',onlySaved?'Save questions using the bookmark icon, or switch off Saved.':'Try another search or clear your filters.')
 const arr=sortedRows(rows)
 const size=8,limit=Math.ceil(arr.length/size)
 page=Math.min(limit,page)
 const from=(page-1)*size
 const paper=filters.p?ps.get(filters.p):null
 return '<div class="resultmeta"><div class="startpractice">'+(paper?button('startpaper',ic('cap',17)+'Practise this paper','btn primary'):button('startpaper','Choose a sitting to practise','btn', 'disabled'))+'<b>'+fmt(rows.length)+(rows.length===1?' question':' questions')+'</b></div><span>'+(paper?h(paper.name)+' · ':'')+'Questions '+fmt(from+1)+'–'+fmt(Math.min(arr.length,from+size))+' of '+fmt(arr.length)+'</span></div><div class="banklist">'+arr.slice(from,from+size).map(x=>mcqCard(x)).join('')+'</div><div class="pagination">'+button('prev','Previous','btn',page<=1?'disabled':'')+'<span>Page '+page+' of '+limit+'</span>'+button('next','Next','btn',page>=limit?'disabled':'')+'</div>'
}
function passageMarkup(x){return x.context?'<details class="passage"><summary>Read the passage</summary><div>'+h(x.context)+'</div></details>':''}
function formatStem(stem){return h(stem).replace(/ +(?=List I{1,2} ·|Choose the (?:most appropriate|correct) answer)/g,'<br><br>').replace(/  (?=(?:[A-E]|I{1,3}|IV)\. )/g,'<br>')}
function mcqCard(x){
 const picked=attempts.has(x.i)?attempts.get(x.i):records.get(x.id)?.pick||''
 const {stem}=parseChoices(x.t)
 return '<article class="qcard mcq-card" id="qcard-'+x.i+'"><div class="mcq-head"><div class="qmeta"><b>'+h(x.name)+' · Q'+x.n+'</b>'+badge(x)+'<span>'+h(unit(x.u))+'</span></div>'+saveBtn(x)+'</div>'+passageMarkup(x)+'<p class="mcq-stem">'+formatStem(stem)+'</p><div class="mcq-options">'+mcqChoices(x,picked,'bankanswer')+'</div><div class="mcq-feedback" role="status" aria-live="polite">'+(picked?answerExplanation(x,picked)+button('retrybank',ic('reset',15)+'Try again','textbtn','data-key="'+x.i+'"'):'<p class="hint">Choose A, B, C or D to reveal the answer and explanation.</p>')+'</div><div class="mcq-foot">'+(x.links.length?'<span>'+linkCount(x)+' earlier match'+(linkCount(x)===1?'':'es')+'</span>':'<span>'+h(unit(x.u))+'</span>')+button('question','Source, tags & matches','textbtn','data-key="'+x.i+'"')+'</div></article>'
}
function mcqChoices(x,pick,action){
 const choices=parseChoices(x.t).choices,score=pick?evaluate(x.solution.keys,pick):null
 return choices.map(({key,label})=>{
  const mark=score?score.mark(key):'',chosen=key===pick
  const extra='data-key="'+x.i+'" data-choice="'+key+'" '+(pick?'disabled':'')
  const aria=pick?'aria-label="'+(chosen?'Your choice. ':'')+(mark==='right'?'Correct. ':mark==='wrong'?'Incorrect. ':'')+key.toUpperCase()+'. '+h(label)+'"':'aria-label="Choose '+key.toUpperCase()+'. '+h(label)+'"'
  return button(action,'<b>'+key.toUpperCase()+'</b><span>'+h(label)+(chosen?'<small>Your choice</small>':'')+'</span><i aria-hidden="true">'+(mark==='right'?ic('check',18):mark==='wrong'&&chosen?ic('close',18):'')+'</i>','choice mcq-choice '+(mark||''),extra+aria)
 }).join('')
}
function answerExplanation(x,pick){
 const score=evaluate(x.solution.keys,pick),origin=x.solution.origin
 const source={study:'2026 study answer · No verified official key',paper:'From the supplied solved paper',note:'Study note · Based on the supplied paper'}[origin]
 return '<section class="solution '+score.result+'"><div class="verdict">'+ic(score.result==='neutral'?'info':score.result==='right'?'check':'close',19)+'<strong>'+h(score.headline)+'</strong></div><h3>Explanation</h3><p>'+h(x.solution.why)+'</p><small>'+source+' · PDF p. '+x.pg+'</small></section>'
}
function paperExam(rows){
 const arr=q.filter(x=>x.p===filters.p).slice().sort((a,b)=>a.n-b.n),paper=filters.p?ps.get(filters.p):null
 if(!paper)return '<div class="alert">Choose a paper sitting before starting practice.</div>'
 const idx=Math.min(paperIndex,arr.length-1),x=arr[idx]
 if(!x)return empty('No questions found','Clear the topic filters to return to the complete paper.')
 const pick=attempts.has(x.i)?attempts.get(x.i):records.get(x.id)?.pick||''
 const counts={answered:0,right:0,wrong:0,neutral:0}
 for(const item of arr){const answer=attempts.has(item.i)?attempts.get(item.i):records.get(item.id)?.pick;if(answer){const result=evaluate(item.solution.keys,answer).result;counts.answered++;counts[result]++}}
 const {stem}=parseChoices(x.t)
 const passage=passageMarkup(x)
 const nav=arr.map((item,i)=>{const choice=attempts.has(item.i)?attempts.get(item.i):records.get(item.id)?.pick||'',status=choice?evaluate(item.solution.keys,choice).result:''
  return button('examnav',String(item.n),'exam-number '+(i===idx?'current ':'')+(status==='right'?'done ':status==='wrong'?'missed ':status==='neutral'?'unscored':''),'data-key="'+i+'" aria-label="Question '+item.n+(status?' · '+(status==='right'?'answered correctly':status==='wrong'?'answered incorrectly':'answered, unscored'):' · unanswered')+'" '+(i===idx?'aria-current="step"':''))
 }).join('')
 return '<div class="exam-tools">'+button('exitpaper',ic('book',16)+'Back to question bank','btn')+'<span>'+h(paper.name)+' · '+fmt(arr.length)+' questions</span></div><div class="exam-layout"><section class="exam-card"><div class="exam-meta"><span>Question '+fmt(x.n)+' of '+fmt(arr.length)+'</span><span>'+h(ps.get(x.p).filename)+' · PDF p. '+x.pg+'</span></div>'+passage+'<h2 class="exam-stem">'+formatStem(stem)+'</h2><div class="exam-options">'+mcqChoices(x,pick,'examanswer')+'</div><div class="exam-feedback" role="status" aria-live="polite">'+(pick?answerExplanation(x,pick):'<p class="hint">Choose A, B, C or D to see whether it is correct.</p>')+'</div><div class="exam-actions">'+button('examprev',ic('next',16)+'Previous','btn',idx===0?'disabled':'')+button('examretry',ic('reset',16)+'Try again','btn',pick?'':'disabled')+button('examnext','Next '+ic('next',16),'btn primary',idx>=arr.length-1?'disabled':'')+'</div></section><aside class="exam-nav"><h2>Questions</h2><p class="sub">'+fmt(counts.answered)+' of '+fmt(arr.length)+' answered</p><div class="exam-grid">'+nav+'</div><div class="exam-legend"><span><i class="active-key"></i>Current</span><span><i class="right-key"></i>Correct</span><span><i class="wrong-key"></i>Incorrect</span><span><i class="plain-key"></i>Unanswered</span></div><p class="sub">'+fmt(counts.right)+' correct · '+fmt(counts.wrong)+' incorrect'+(counts.neutral?' · '+fmt(counts.neutral)+' unscored':'')+'</p></aside></div>'
}
function linkCount(x){return x.links.filter(j=>cmode==='extra'?q[j].y<=2020:cmode==='base'?q[j].y>=2022&&q[j].y<compare:cmode==='combined'?q[j].y<compare:true).length}
function badge(x){return '<span class="badge '+x.type+'">'+x.type+'</span>'}
function saveBtn(x){let yes=myList.has(x.id);return button('bookmark',ic('save',19),'bookmark '+(yes?'marked':''),'data-key="'+x.i+'" aria-pressed="'+yes+'" title="'+(yes?'Remove bookmark':'Save question')+'" aria-label="'+(yes?'Remove bookmark':'Save question')+'"')}
let practiceSet=[],attempts=new Map()
function fullQ(x){
 const {stem,choices}=parseChoices(x.t)
 const opts=choices.map(({key,label})=>button('answer','<b>'+key.toUpperCase()+'</b><span>'+h(label)+'</span><i aria-hidden="true"></i>','choice','data-key="'+key+'"')).join('')
 const formatted=h(stem).replace(/ +(?=List I{1,2} ·|Choose the (?:most appropriate|correct) answer)/g,'<br><br>').replace(/  (?=(?:[A-E]|I{1,3}|IV)\. )/g,'<br>')
 return (x.context?'<details class="passage"><summary>Read the passage</summary><div>'+h(x.context)+'</div></details>':'')+
 '<p class="stem">'+formatted+'</p><div class="options" role="group" aria-label="Answer choices">'+opts+'</div>'+
 '<div class="feedback" role="status" aria-live="polite" aria-atomic="true"><p class="hint">Choose an option to see the answer and explanation.</p></div>'
}
function reveal(pick,scroll=true){
 const x=q[historyQ.at(-1)]
 const {keys,why,origin}=x.solution
 const score=evaluate(keys,pick)
 if(!score||detail.querySelector('.choice:disabled'))return
 attempts.set(x.i,pick)
 if(scroll){
  records.set(x.id,{pick,time:Date.now()})
  saveChange({op:'pick',id:x.id,value:pick,time:records.get(x.id).time})
 }
 for(const btn of detail.querySelectorAll('.choice')){
  const k=btn.dataset.key,mark=score.mark(k),chosen=k===pick
  btn.disabled=true
  if(mark){
   btn.classList.add(mark)
   btn.querySelector('i').innerHTML=mark==='neutral'?ic('info',20):ic(mark==='right'?'check':'close',21)
  }
  const label=(chosen?'Your choice. ':'')+(mark==='right'?'Correct. ':mark==='wrong'?'Incorrect. ':'')
  btn.setAttribute('aria-label',label+k.toUpperCase()+'. '+btn.querySelector('span').textContent)
  if(chosen)btn.querySelector('span').insertAdjacentHTML('beforeend','<small>Your choice</small>')
 }
 const source={study:'2026 study answer · No verified official key',paper:'From the supplied solved paper',note:'Study note · Based on the supplied paper'}[origin]
 const feedback=detail.querySelector('.feedback')
 feedback.innerHTML='<section class="solution '+score.result+'"><div class="verdict">'+ic(score.result==='neutral'?'info':score.result==='right'?'check':'close',19)+'<strong>'+h(score.headline)+'</strong></div><h3>Explanation</h3><p>'+h(why)+'</p><small>'+source+' · PDF p. '+x.pg+'</small></section>'
 detail.querySelector('.related').hidden=false
 const retry=detail.querySelector('[data-action=retry]')
 retry.hidden=false
 if(!scroll)return
 if(document.activeElement===document.body||detail.querySelector(':focus-visible'))retry.focus({preventScroll:true})
 // Reveal feedback without scrolling the user past the choices or the start of a long note.
 const start=detail.querySelector('.options').getBoundingClientRect().top
 const bottom=detail.querySelector('.practicenav').getBoundingClientRect().bottom
 const available=detail.clientHeight,offset=detail.querySelector('.dtop').offsetHeight+10
 const move=Math.min(bottom-available+14,Math.max(start-offset,feedback.getBoundingClientRect().top+134-available))
 if(move>0)detail.scrollBy({top:move,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
}
function practiceNav(pos){
 const next=pos<0?button('back','Return to question','btn primary'):pos+1<practiceSet.length?button('advance','Next question '+ic('next',17),'btn primary'):button('close','Back to bank','btn primary')
 return '<div class="practicenav">'+button('retry',ic('reset',16)+'Try again','btn','hidden')+next+'</div>'
}
function question(i,back=false){
 const x=q[i],p=ps.get(x.p)
 if(!detail.open){
  historyQ=[]
  attempts.clear()
  practiceSet=sortedRows(selected()).map(row=>row.i)
 }
 const pos=practiceSet.indexOf(i)
 if(!back)historyQ.push(i)
 let links=x.links.filter(j=>historyQ.length>1?true:cmode==='extra'?q[j].y<=2020:cmode==='base'?q[j].y>=2022&&q[j].y<compare:cmode==='combined'?q[j].y<compare:true)
 if(!links.length&&x.links.length)links=x.links
 links.sort((a,b)=>Number(q[b].eq===x.eq)-Number(q[a].eq===x.eq)||q[b].topics.filter(v=>x.topics.includes(v)).length-q[a].topics.filter(v=>x.topics.includes(v)).length)
 const tags=[['Syllabus unit',[unit(x.u)]],['Literary period',x.r],['Authors',x.a],['Works',x.w],['Theory',x.f],['Linguistics',x.l],['Match topics',x.topics]].filter(([k,v])=>v.length)
 detail.innerHTML='<div class="dtop">'+(historyQ.length>1?button('back','‹ Previous question','textbtn'):'<span>Practice</span>')+(pos>=0?'<small>'+fmt(pos+1)+' of '+fmt(practiceSet.length)+'</small>':'')+'<div>'+saveBtn(x)+button('close',ic('close',22),'close','aria-label="Close details"')+'</div></div><div class="inside"><div class="qmeta">'+badge(x)+'<span>'+h(unit(x.u))+'</span></div><h2>'+h(x.name)+' · Q'+x.n+'</h2><p class="sub">'+h(p.filename)+' · PDF p. '+x.pg+(x.y===2026?' · OCR transcription':'')+'</p>'+fullQ(x)+
 '<p class="syncnotice" role="alert" hidden></p>'+practiceNav(pos)+'<div class="related" hidden>'+
 '<h3>'+(links.length?'Earlier matches ('+links.length+')':'Match history')+'</h3>'+
 (links.length?'<p class="sub">'+(links.length!==x.links.length?'Showing comparison sources only. ':'')+'Open any earlier question to check the connection.</p><div class="earlier">'+links.map(j=>{let z=q[j];return button('question','<strong>'+h(z.name)+' · Q'+z.n+'</strong><span>'+h(z.eq===x.eq?'Verbatim · full question and choices':z.topics.filter(v=>x.topics.includes(v)).join(' · '))+'</span><p>'+h(z.t.slice(0,155))+(z.t.length>155?'…':'')+'</p>','earlierbtn','data-key="'+j+'"')}).join('')+'</div>':'<p class="sub">'+(x.type==='Baseline'?'First available sitting. No earlier paper is available.':x.type==='Cancelled'?'Excluded from analysis.':'No earlier match detected in this collection. '+(!x.topics.length?'No specific concept or title was indexed for matching.':''))+'</p>')+
 '<details class="tagdetail"><summary>Question tags</summary>'+tags.map(([k,v])=>'<p><b>'+k+'</b><br>'+h(v.join(' · '))+'</p>').join('')+(x.review.length?'<p>Manually connected to '+h(x.review.join(', '))+'</p>':'')+(x.keyed?'<p>Matched through the source key · '+h(x.keyed.join(', '))+'</p>':'')+'<p>Author, work and subject filters can include choices. Only match topics and identical text establish a connection.</p></details></div></div>'
 if(!detail.open)detail.showModal()
 else {detail.querySelector('h2').tabIndex=-1;detail.querySelector('h2').focus({preventScroll:true})}
 syncStatus()
 if(attempts.has(i))reveal(attempts.get(i),false)
 detail.scrollTop=0
}
function revision(rows){
 const table=rank(rows,focus)
 const yrs=years().filter(y=>rows.some(x=>x.y===y))
 return '<section class="panel revis"><div class="cardhead"><h2>What to revise first</h2>'+select('focus',[['topics','Concepts & works'],['a','Authors'],['w','Works'],['l','Linguistics'],['f','Theory']],focus,'Revision grouping')+'</div><p class="sub">Ranked by spread across years and frequency in recent papers. Select a row to practise its questions.</p><div class="formula"><b>Priority score</b> = 3 × distinct years + 2 × questions since 2022 + total questions</div>'+
 (table.length?'<p class="sub">'+fmt(table.length)+' groups · '+fmt(rows.filter(x=>x[focus].length).length)+' of '+fmt(rows.length)+' questions have these tags. Darker cells indicate more questions.</p><div class="tablewrap"><table class="priority"><thead><tr><th>Revision topic</th><th>Score</th><th>Total</th><th>Recent</th>'+yrs.map(y=>'<th title="'+y+'">'+String(y).slice(2)+'</th>').join('')+'</tr></thead><tbody>'+table.slice(0,100).map(({rows:a,score,recent,name})=>'<tr data-action="priority" data-key="'+h(name)+'"><td>'+button('priority',h(name),'textbtn','data-key="'+h(name)+'"')+'</td><td><b>'+score+'</b></td><td>'+a.length+'</td><td>'+recent+'</td>'+yrs.map(y=>{const n=a.filter(x=>x.y===y).length;return '<td><span title="'+y+' · '+n+' questions" class="heat h'+Math.min(n,4)+'">'+(n||'·')+'</span></td>'}).join('')+'</tr>').join('')+'</tbody></table></div>'+(table.length>100?'<p class="smallnote">Showing the top 100 groups. Use filters to narrow the list.</p>':''):empty('No matching tags'))+'<p class="smallnote">Scores are a study aid, not exam predictions. Author and work groups include options. Use My progress to save a personal copy of your practice results.</p></section>'
}
function sources(){
 const active=q.filter(x=>x.live),n=active.length
 const issue={
 '2012a':'Q32 has stray text after the choices. Table order restored and stray text omitted.',
 '2014b':'Q26 repeats option B. Third label restored to C.',
 '2018a':'Q91 statement labels aligned with the roman numerals in the choices.',
 '2023c':'Q58 and Q64 are identical. Q82 poem list renumbered for clarity.',
 '2016a':'Q17 repeats the C label. The fourth option is displayed as D.',
 '2019b':'Q75 and Q87 have identical text.',
 '2022a':'Combined Dec 2021 / Jun 2022 cycle.',
 '2022b':'Combined Dec 2021 / Jun 2022 cycle.',
 '2022c':'Held 1 Mar 2023. Q79 recurs in shift II.',
 '2022d':'Held 1 Mar 2023. Q82 matches shift I.',

 '2024a':'Cancelled. Q60 has no usable list or options. Q59 uses a reconstructed study explanation.',
 '2024b':'The last five are printed as Q146–150.',
 '2024e':'December cycle held 7 Jan 2025.',
 '2026a':'English Q51–150 only. OCR with table corrections. Study answers, without personal responses.'
 }
 return '<div class="sourcegrid"><section class="panel"><h2>What counts as a repeat?</h2><p>Each question is compared with all earlier included sittings, including earlier shifts in the same cycle. Filters change the target questions but keep the full earlier archive available.</p>'+
 '<h3>'+legend('Verbatim')+'</h3><p>The full prompt, options in order and any linked reading passage have the same sequence of words and numbers after Unicode normalisation, case folding and removal of punctuation and spacing differences. Verbatim takes precedence.</p>'+
 '<h3>'+legend('Conceptual')+'</h3><p>A different question shares an indexed work or concept, such as <em>Hamlet</em> or consonant articulation. This measures related material, even when a different fact is tested. We match named terms in the prompt and lists before the options, with a curated dictionary and manual additions for cases such as quoted lines. Bibliography prompts about the same named writer can match each other. For positive identification questions, we also index a title if it exactly matches the solved paper’s keyed choice. An author or unit alone cannot trigger a match.</p>'+
 '<h3>'+legend('New')+' &amp; baseline</h3><p>New means no match detected. It does not establish that a question has never been asked. Missing tags, spelling variants and unindexed passages can hide links. The first sitting (June 2012) has no earlier reference and is excluded from recurrence denominators. Each numbered position counts once. Duplicates in the same sitting never establish a link to each other.</p></section>'+
 '<section class="panel"><h2>How to read the numbers</h2><h3>Connected share</h3><p>100 × (verbatim + conceptual) ÷ (verbatim + conceptual + new). The trend aggregates by exam cycle year. The ring uses selected questions from 2022 onward. Percentages round to one decimal.</p><h3>Older-paper gain</h3><p>Test the selected questions from the chosen start year through 2026. First compare with the complete 2022 to pre-test-year papers. Add 2012–2020, keeping the test set fixed. The percentage-point gain is 100 × newly covered questions ÷ test questions. Earlier test years never enter either reference set.</p>'+
 '<h3>Topic weightage & revision</h3><p>Matching is conservative. Unindexed items are checked for verbatim repeats only. A unit’s share is its question count divided by all selected questions. Bars scale to the largest group. Other tags overlap. Recurring topics appear in at least two selected years. The revision score favours spread and recent practice. Differences in paper counts and growth of the reference pool also affect the yearly trend. It does not measure difficulty or predict marks.</p><h3>Tagging limits</h3><p>Units I–X are estimated study labels using wording, authors, genres and some solved explanations, with manual corrections. Older papers use the same labels retrospectively. Some questions cross units. A match can reflect one item in a list and does not imply the same answer. Periods use broad literary groupings. Author and work filters can include answer choices or inferred associations. Search also covers the raw wording.</p></section></div>'+
 '<section class="panel inventory"><h2>Answers and explanations</h2><p>Choose an option to see the result. A tick marks each accepted answer. A cross marks an incorrect selection. Where several options are accepted, any one earns a correct result. Try again clears that answer. Closing practice hides the answers again. My progress uses the latest answer for each question, including retries. Guest activity stays in the current tab and clears on reload. Use My progress to save your latest answers and bookmarks as a file. Where Google sign-in is enabled, students can sync their results to their own account. Sign out on shared devices.</p><p>The 2012–2025 solutions come from the supplied solved papers, with some explanations expanded for study. Corrections to conflicting keys are identified in the explanation. The September 2026 response sheet provides questions and choices. Its study answers were prepared separately, with a cross-check against <a href="https://englishfolio.com/previous-year-papers/ugc-net/english/june-2026/" target="_blank" rel="noreferrer noopener">EnglishFolio’s worked paper ↗</a>. These are practice aids and may differ from official NTA decisions.</p><p>'+fmt(active.filter(x=>x.solution.keys).length)+' included questions can be graded. The remaining '+active.filter(x=>!x.solution.keys).length+' have a dropped, disputed or missing key. They show an explanation without grading. A practice result never changes the recurrence charts.</p></section>'+
 '<section class="panel inventory"><h2>Paper inventory</h2><p>'+fmt(n)+' included questions · '+ps.size+' source sittings · one cancelled sitting excluded. The counts come from the source papers. Completeness checks compare readable numbered slots with the expected length of each supplied paper. They do not establish that every exam shift is available.</p><p class="alert">No separate 2021 paper or December 2025 cycle was found. The combined December 2021 / June 2022 papers are counted once under 2022. Earlier Paper III sections and the 2026 general paper are excluded. Only June 2025 and the September 2026 re-exam are available for those years.</p>'+
 '<p>Match topics are indexed for '+fmt(active.filter(x=>x.topics.length).length)+' of '+fmt(n)+' questions. Untagged questions are still checked for identical wording. OCR, printed typos and flattened matching tables can affect results. Open any row to inspect its questions and source pages.</p><div class="tablewrap"><table><thead><tr><th>Sitting</th><th>Source PDF</th><th>Pages</th><th>Extracted</th><th>Status</th><th>Notes</th></tr></thead><tbody>'+[...ps.values()].reverse().map(p=>'<tr><td>'+button('paper',h(p.name),'textbtn','data-key="'+p.id+'"')+'</td><td>'+p.filename+'</td><td>'+p.pages.join('–')+'</td><td>'+p.count+' / '+p.expected+'</td><td><span class="badge '+(p.count!==p.expected?'Cancelled':'Baseline')+'">'+(p.count!==p.expected?'Incomplete · excluded':p.year===2026?'OCR · all slots':'All slots')+'</span></td><td>'+h(issue[p.id]||'')+'</td></tr>').join('')+'</tbody></table></div></section>'
}
function exportCSV(rows){
 const val=v=>{let s=String(v??'');return '"'+(/^[=+@\-\t\r]/.test(s)?"'":'')+s.replaceAll('"','""')+'"'}
 const data=[['ID','Cycle year','Sitting','Number','Source PDF','Page','Passage','Question and choices','Unit','Periods','Authors','Works','Theory','Linguistics','Match topics','Classification','Earlier IDs','Shared topics by earlier ID','Test coverage ('+compare+' onwards)'],...rows.map(x=>[x.id,x.y,x.name,x.n,ps.get(x.p).filename,x.pg,x.context,x.t,unit(x.u),...[x.r,x.a,x.w,x.f,x.l,x.topics].map(v=>v.join(' | ')),x.type,x.links.map(i=>q[i].id).join(' | '),x.links.map(i=>q[i].id+' · '+(x.eq===q[i].eq?'Verbatim':x.topics.filter(k=>q[i].topics.includes(k)).join(', '))).join(' | '),x.y<compare||!x.live?'':coverage([x],q,compare).base.length?'Recent base':coverage([x],q,compare).extra.length?'Older only':'Unmatched'])]
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+data.map(r=>r.map(val).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8;'}));a.download='HumanitiesInCode-English-Paper-2-'+rows.length+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)
}
function reset(){filters={};scope='live';onlySaved=false;page=1;cmode='';group='u';compare=2024;paperPractice=false;paperIndex=0}
function handle(e){
 const b=e.target.closest('[data-action]');if(!e.target.closest('#picker,.fbtn'))closePicker()
 if(!b)return
 const a=b.dataset.action,k=b.dataset.key,rows=selected()
 if(handleProgress(a))return
 if(a==='filter'){showPicker(b);return}
 if(a==='pick'){filters[k]=b.dataset.value;page=1}
 else if(a==='remove'){delete filters[k];if(k==='ids'){cmode='';if(scope==='personal')scope='live'};page=1}
 else if(a==='reset')reset()
 else if(a==='export'){exportCSV(rows);return}
 else if(a==='overview'||a==='papers'||a==='priorities'){setTab(a==='papers'?'sources':a==='priorities'?'revision':'overview');return}
 else if(a==='years'){$('.fbtn').click();return}
 else if(a==='all'){setTab('bank');return}
 else if(a==='rate'||a==='count')chart=a
 else if(a==='untagged'){drill(rows.filter(x=>x.y>=2022&&!x.topics.length),'Recent · Exact text check only');return}
 else if(a==='segment'||a==='linked'){drill(rows.filter(x=>x.y>=2022&&(a==='linked'?x.links.length:x.type===k)),a==='linked'?'Recent · Connected':'Recent · '+k);return}
 else if(a==='point'){const yr=rows.filter(x=>x.y===+k&&x.links.length);drill(yr.length?yr:rows.filter(x=>x.y===+k),k+(yr.length?' · Connected':' · All'));return}
 else if(a==='weight'||a==='priority'){filters[a==='weight'?group:focus]=k;setTab('bank');return}
 else if(['base','combined','extra'].includes(a)){const c=coverage(rows,q,compare);drill(a==='combined'?[...c.base,...c.extra]:c[a],{base:'Recent reference',combined:'Expanded reference',extra:'Older papers only'}[a]+' · Test '+(compare===2026?'2026':compare+'–26'),a);return}
 else if(a==='prev'||a==='next'){page+=a==='prev'?-1:1;window.scrollTo(0,0)}
 else if(a==='startpaper'){paperPractice=true;paperIndex=0;draw();window.scrollTo(0,0);return}
 else if(a==='exitpaper'){paperPractice=false;draw();window.scrollTo(0,0);return}
 else if(a==='examnav'){paperIndex=+k;draw();window.scrollTo(0,0);return}
 else if(a==='examprev'){paperIndex=Math.max(0,paperIndex-1);draw();window.scrollTo(0,0);return}
 else if(a==='examnext'){paperIndex=Math.min(q.filter(x=>x.p===filters.p).length-1,paperIndex+1);draw();window.scrollTo(0,0);return}
 else if(a==='examretry'){const row=q.filter(x=>x.p===filters.p).slice().sort((x,y)=>x.n-y.n)[paperIndex];if(row)attempts.set(row.i,'');draw();return}
 else if(a==='retrybank'){attempts.set(+k,'');draw();return}
 else if(a==='bankanswer'||a==='examanswer'){
  const x=q[+k],pick=b.dataset.choice
  if(!x||(records.has(x.id)&&(!attempts.has(x.i)||attempts.get(x.i))))return
  attempts.set(x.i,pick)
  records.set(x.id,{pick,time:Date.now()})
  saveChange({op:'pick',id:x.id,value:pick,time:records.get(x.id).time})
  draw()
  return
 }
 else if(a==='question'){question(+k);return}
 else if(a==='answer'){reveal(k);return}
 else if(a==='retry'){
  const i=historyQ.at(-1),open=detail.querySelector('.passage')?.open
  attempts.delete(i);question(i,true)
  if(open)detail.querySelector('.passage').open=true
  const first=detail.querySelector('.choice');first.focus({preventScroll:true})
  if(first.getBoundingClientRect().bottom>detail.clientHeight)first.scrollIntoView({block:'center'})
  return
 }
 else if(a==='advance'){
  const i=practiceSet.indexOf(historyQ.at(-1))
  if(i>=0&&i+1<practiceSet.length)question(practiceSet[i+1])
  return
 }
 else if(a==='close'){detail.close();return}
 else if(a==='back'){historyQ.pop();question(historyQ.at(-1),true);return}
 else if(a==='paper'){reset();scope=k==='2024a'?'archive':'live';filters.p=k;setTab('bank');return}
 else if(a==='bookmark'){
  let id=q[+k].id
  if(myList.has(id))myList.delete(id);else myList.add(id)
  saveChange({op:'save',id,value:myList.has(id)})
  if(detail.open){b.outerHTML=saveBtn(q[+k])}
  if(onlySaved)page=1
 }else if(a==='saved'){onlySaved=!onlySaved;if(!onlySaved&&scope==='personal'&&!filters.ids)scope='live';page=1}
 else if(a==='type'){
  if(scope!=='live'||k==='Cancelled')reset()
  if(k==='Cancelled')scope='archive'
  else {scope='live';if(k)filters.type=k;else delete filters.type}
  page=1
 }else return
 draw()
}
function tooltip(e){
 const a=e.target.closest('[data-tip]')
 if(!a){tip.hidden=true;return}
 tip.innerHTML=a.dataset.tip.split('|').map((t,i)=>i?'<span>'+h(t)+'</span>':'<b>'+h(t)+'</b>').join('')
 tip.hidden=false
 const r=(a.querySelector('.point')||a).getBoundingClientRect()
 tip.style.top=Math.max(8,r.top-tip.offsetHeight-5)+'px';tip.style.left=Math.max(8,Math.min(innerWidth-tip.offsetWidth-8,r.x+r.width/2-tip.offsetWidth/2))+'px'
}
async function run(){
 db=await fetch('./data.json').then(r=>r.json());({q,ps}=init(db))
 indexById=new Map(q.map(x=>[x.id,x]))
 await initStudent()
 observeIdentity()
 tab=location.hash.slice(1);if(!pages[tab])tab='overview'
 draw()
 window.addEventListener('hashchange',()=>setTab(location.hash.slice(1)))
 document.addEventListener('click',handle)
 document.addEventListener('keydown',e=>{if(e.key==='Escape')closePicker();if(['Enter',' '].includes(e.key)&&e.target.matches('g[data-action]')){e.preventDefault();handle(e)}})
 document.addEventListener('pointerover',tooltip)
 document.addEventListener('focusin',tooltip)
 window.addEventListener('scroll',()=>tip.hidden=true,{passive:true})
 window.addEventListener('resize',()=>{closePicker();if(tab==='overview')paintTrend(selected())})
 detail.addEventListener('click',e=>{if(e.target===detail&&e.clientX<detail.getBoundingClientRect().left)detail.close()})
 document.addEventListener('change',e=>{if(e.target.id==='paper'){paperPractice=false;paperIndex=0;if(e.target.value){filters.p=e.target.value;scope=e.target.value==='2024a'?'archive':'live'}else{delete filters.p;scope='live'}page=1}else if(e.target.id==='group')group=e.target.value;else if(e.target.id==='focus')focus=e.target.value;else if(e.target.id==='test')compare=+e.target.value;else if(e.target.id==='sort'){sort=e.target.value;page=1}else return;draw()})
}
run().catch(err=>{main.innerHTML='<p class="alert">The question archive could not load. Refresh to retry.</p>';console.error(err)})
