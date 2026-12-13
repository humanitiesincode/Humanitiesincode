// Keep the printed letters as identifiers. A few two-column scans were read A, C, B, D.
export function parseChoices(text){
 const [stem,...parts]=text.split(/\(([a-d])\)\s*/g)
 const choices=[]
 for(let i=0;i<parts.length;i+=2)choices.push({key:parts[i],label:parts[i+1].trim()})
 choices.sort((a,b)=>a.key.localeCompare(b.key))
 return {stem:stem.trim(),choices}
}
export function evaluate(keys,pick){
 if(!/^[a-d]$/.test(pick))return null
 const result=!keys?'neutral':keys.includes(pick)?'right':'wrong'
 const letters=keys.toUpperCase().split('').join(' or ')
 const headline=keys?(result==='right'?'Correct':'Incorrect')+' · '+(keys.length>1?'Accepted answers ':'Answer ')+letters:'Unscored · Review the explanation'
 const mark=key=>keys.includes(key)?'right':key===pick?result:''
 return {result,headline,mark}
}
