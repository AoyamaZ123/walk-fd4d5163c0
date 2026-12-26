'use strict'
// Each issue can use a different shell at the same stable address.
// Only promote a shell to the offline slot after the user has saved its files.
const ref=new URL('./',self.registration.scope),index=new URL('index.html',ref)
const digest='e70fa61d12515aefc75074fbd6cf5d95379f54c9131861659f05efa6b1213fbd',issue='f94f79e1f025cada57f2f0d86b6914bd'
const cacheName='ivory-reader-'+digest.slice(0,20),pinned='ivory-pinned-shell-v2'
const idOf=async r=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await r.clone().arrayBuffer())),x=>x.toString(16).padStart(2,'0')).join('')
async function online(){
 const r=await fetch(index.href,{method:'GET',mode:'same-origin',credentials:'omit',cache:'no-cache',referrerPolicy:'no-referrer',redirect:'error'})
 if(!r.ok||!(r.headers.get('content-type')||'').includes('text/html'))throw Error('INDEX')
 const s=await r.clone().text()
 if(!s.includes('/*ivory-delivery-v1*/')||!s.trim().toLowerCase().endsWith('</html>'))throw Error('RETRY')
 return r
}
async function shell(){
 const store=await caches.open(cacheName)
 const found=await store.match(index.href)
 if(found)return found
 const r=await online()
 if(await idOf(r)!==digest)throw Error('INCOMPLETE')
 await store.put(index.href,r.clone())
 return r
}
const offline=async()=>{const p=await caches.open(pinned);return await p.match(index.href)}
async function navigation(){
 const backup=async()=>await offline()||await shell()
 if(self.navigator.onLine===false)return backup()
 // A saved issue stays usable across deployment and network failure.
 let timer
 try{return await Promise.race([online(),new Promise((ok,no)=>{timer=setTimeout(()=>no(Error('SLOW')),1450)})])}
 catch(_){return backup()}
 finally{clearTimeout(timer)}
}
self.addEventListener('install',e=>e.waitUntil(shell().then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('fetch',e=>{
 if(e.request.mode!=='navigate'||e.request.method!=='GET')return
 const u=new URL(e.request.url)
 if(u.origin!==ref.origin||!(u.pathname===ref.pathname||u.pathname===index.pathname))return
 e.respondWith(navigation().catch(()=>fetch(e.request)))
})
self.addEventListener('message',e=>{
 const port=e.ports[0],cmd=e.data
 if(!port||!['issue','pin','pinned'].includes(cmd?.type))return
 e.waitUntil((async()=>{
  if(cmd.type==='pinned'){
   const kept=await offline(),id=kept?.headers.get('X-Ivory-Issue')
   port.postMessage({ready:!!id,issue:id,saved:!!id})
   return
  }
  if(cmd.issue!==issue){port.postMessage({issue,ready:false});return}
  const r=await shell()
  if(await idOf(r)!==digest)throw Error('INCOMPLETE')
  const p=await caches.open(pinned)
  if(cmd.type==='pin'){
   const h=new Headers(r.headers)
   h.delete('content-encoding');h.delete('content-length');h.delete('transfer-encoding')
   h.set('X-Ivory-Issue',issue);h.set('Content-Type','text/html; charset=utf-8')
   await p.put(index.href,new Response(await r.clone().arrayBuffer(),{headers:h}))
  }
  const saved=await p.match(index.href)
  port.postMessage({ready:true,issue,saved:!!saved&&await idOf(saved)===digest})
 })().catch(()=>port.postMessage({ready:false,issue})))
})

