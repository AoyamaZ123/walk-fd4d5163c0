'use strict'
// Covers only the addresses of the first reader, never its nested releases.
// Keep the encrypted classic shell on hand for someone who has saved it.
const scopeURL=new URL('./',self.registration.scope)
const digest='35309dc46ea12c0ba5702a1aedad19ee6b7f58995821d77b518bf9d6e1b7796d',bucket='walk-fd4d5163c0-nav-'+digest.slice(0,14)
const canonical=new URL('fast.html',scopeURL).href
async function cachedRoot(){
 const cache=await caches.open(bucket)
 const hit=await cache.match(canonical)
 if(hit)return hit
 const reply=await fetch(canonical,{cache:'reload',credentials:'omit',referrerPolicy:'no-referrer'})
 if(!reply.ok||!(reply.headers.get('content-type')||'').includes('text/html'))throw Error('Waiting for reader')
 const id=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await reply.clone().arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('')
 if(id!==digest)throw Error('Waiting for current reader')
 await cache.put(canonical,reply.clone())
 return reply
}
self.addEventListener('install',event=>event.waitUntil(cachedRoot().then(()=>self.skipWaiting())))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const old=await self.clients.matchAll({type:'window',includeUncontrolled:true})
 await self.clients.claim()
 // A pre-update worker may have served the original album on this very visit.
 // Refresh only a focused top-level entry, never a nested view or classic tab.
 for(const client of old){
  if(!client.focused||client.frameType!=='top-level'||client.visibilityState!=='visible')continue
  const url=new URL(client.url)
  if(url.origin!==scopeURL.origin||url.searchParams.has('classic')||!url.hash||self.navigator.onLine===false)continue
  if(!['','index.html','phone.html','fast.html'].some(file=>url.pathname===scopeURL.pathname+file))continue
  const live=await self.clients.get(client.id)
  // Do not block activation on a navigation whose fetch waits for activation.
  if(live?.url===client.url&&live.focused){
   // WebKit may coalesce the same path with a hash as a same-document visit.
   url.searchParams.set('rev',digest.slice(0,10))
   void live.navigate(url.href).catch(()=>{})
  }
 }
})()))
self.addEventListener('fetch',event=>{
 const req=event.request
 if(req.mode!=='navigate'||req.method!=='GET')return
 const url=new URL(req.url)
 if(url.origin!==scopeURL.origin||!['','index.html','phone.html','fast.html'].some(file=>url.pathname===scopeURL.pathname+file))return
 event.respondWith(cachedRoot().catch(()=>fetch(req)))
})

