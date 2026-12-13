// No privileged credentials are used in the browser. Firebase Hosting supplies
// public web config automatically. Other static hosts use firebase-config.json.
export function unpackProgress(data,ids){
 const rows=new Map()
 if(!data||typeof data!=='object')throw new Error('Invalid data')
 for(const [question,value] of Object.entries(data.saved||{})){
  if(ids.has(question)&&value===true)rows.set(question,{question,saved:true})
 }
 for(const [question,value] of Object.entries(data.answers||{})){
  if(!ids.has(question)||!value||typeof value.pick!=='string'||!/^[a-d]$/.test(value.pick)||!Number.isSafeInteger(value.time))continue
  rows.set(question,{...rows.get(question),question,pick:value.pick,answered:value.time})
 }
 return [...rows.values()]
}
export function snapshot(bookmarks,records){
 return {saved:Object.fromEntries([...bookmarks].map(id=>[id,true])),answers:Object.fromEntries(records)}
}
export function changeFields(change){
 if(change.op==='save')return {saved:{[change.id]:!!change.value}}
 if(change.op==='pick')return {answers:{[change.id]:{pick:change.value,time:change.time}}}
 throw new Error('Unrecognised practice update')
}
export async function connectGoogle(){
 const auto=location.hostname.endsWith('.web.app')||location.hostname.endsWith('.firebaseapp.com')
 const config=await fetch(auto?'/__/firebase/init.json':'./firebase-config.json',{cache:'no-store',signal:AbortSignal.timeout(5500)}).then(r=>r.json())
 if(!config?.apiKey||!config?.authDomain||!config?.projectId||!config?.appId)return null
 const root='https://www.gstatic.com/firebasejs/12.6.0/'
 const [core,auth,store]=await Promise.all(['app','auth','firestore'].map(name=>import(root+'firebase-'+name+'.js')))
 const app=core.initializeApp(config)
 const identity=auth.getAuth(app)
 await auth.setPersistence(identity,auth.browserSessionPersistence)
 await identity.authStateReady()
 const db=store.getFirestore(app)
 const provider=new auth.GoogleAuthProvider()
 provider.setCustomParameters({prompt:'select_account'})
 function student(){return identity.currentUser?.uid||null}
 function ownDocument(uid){
  if(!uid||uid!==student())throw new Error('Account changed')
  return store.doc(db,'progress',uid)
 }
 return {
  student,
  subscribe:fn=>auth.onAuthStateChanged(identity,user=>fn(user?.uid||null)),
  login:()=>auth.signInWithPopup(identity,provider),
  logout:()=>auth.signOut(identity),
  async read(uid){
   const snap=await store.getDocFromServer(ownDocument(uid))
   if(student()!==uid)throw new Error('Account changed')
   return snap.exists()?snap.data():{}
  },
  async write(uid,change){
   const ref=ownDocument(uid)
   if(change.op==='clear')return store.deleteDoc(ref)
   return store.setDoc(ref,changeFields(change),{merge:true})
  }
 }
}
