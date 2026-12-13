export const labels=['','Drama','Poetry','Fiction & short story','Non-fictional prose','Language & linguistics','English in India','Cultural studies','Literary criticism','Literary theory','Research methods']
export const numerals=['','I','II','III','IV','V','VI','VII','VIII','IX','X']
export const types=['Verbatim','Conceptual','New','Baseline']
export const clean=s=>String(s).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim()
export const fmt=v=>v.toLocaleString('en-IN')
export const pct=(n,d)=>d?(100*n/d).toFixed(1)+'%':'—'
export function init(data){
 const ps=new Map(data.papers.map((p,i)=>[p.id,{...p,order:i}]))
 const last=new Map(),exact=new Map()
 const q=data.questions
 for(const x of q){
  let p=ps.get(x.p)
  x.y=p.year;x.name=p.name;x.live=x.p!=='2024a'
  x.hay=clean([x.t,x.context||'',...x.a,...x.w,...x.f,...x.l,...x.topics,x.name,labels[x.u],x.id].join(' '))
  x.links=[]
  if(!x.live){x.type='Cancelled';continue}
  let ids=new Set([...(exact.get(x.eq)||[]),...x.topics.flatMap(t=>last.get(t)||[])])
  x.links=Array.from(ids).filter(i=>q[i].p!==x.p).sort((a,b)=>b-a)
  x.type=x.p===data.papers[0].id?'Baseline':x.links.some(i=>q[i].eq===x.eq)?'Verbatim':x.links.length?'Conceptual':'New'
  for(const k of x.topics){if(!last.has(k))last.set(k,[]);last.get(k).push(x.i)}
  if(!exact.has(x.eq))exact.set(x.eq,[])
  exact.get(x.eq).push(x.i)
 }
 return {q,ps}
}
export function tally(xs){
 const c=Object.fromEntries(types.map(k=>[k,0]))
 for(const x of xs)if(x.live)c[x.type]++
 const linked=c.Verbatim+c.Conceptual
 return {...c,linked,n:linked+c.New}
}
export function coverage(xs,q,start=2024){
 const rows=xs.filter(x=>x.live&&x.y>=start), base=[], extra=[], none=[]
 for(const x of rows){
  if(x.links.some(i=>q[i].y>=2022&&q[i].y<start))base.push(x)
  else if(x.links.some(i=>q[i].y<=2020))extra.push(x)
  else none.push(x)
 }
 return {rows,base,extra,none,n:rows.length}
}
export function matches(x,f){
 return Object.entries(f).every(([k,v])=>!v||(
 k==='search'?x.hay.includes(clean(v)):
 k==='ids'?v.has(x.i):
 Array.isArray(x[k])?x[k].includes(v):String(x[k])===v))
}
export function rank(xs,key){
 const agg=new Map()
 for(const x of xs)for(const v of x[key]){
  if(!agg.has(v))agg.set(v,[])
  agg.get(v).push(x)
 }
 return Array.from(agg,([name,rows])=>{
  const years=[...new Set(rows.map(x=>x.y))],recent=rows.filter(x=>x.y>=2022).length
  return {name,rows,years,recent,score:3*years.length+2*recent+rows.length}
 }).sort((a,b)=>b.score-a.score||b.recent-a.recent||a.name.localeCompare(b.name))
}
