const dir=new URL('./',self.location.href)
const ns='walk-fd4d5163c0-nav-v2'
const canonical=dir.href+'fast.html'
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const c=await caches.open(ns)
 const r=await fetch(dir.href+'phone.html',{cache:'no-store',credentials:'omit'})
 if(!r.ok||!(r.headers.get('Content-Type')||'').includes('text/html'))throw Error('Waiting for first site delivery')
 if(!(await r.clone().text()).includes('data-walk-speed="2"'))throw Error('Mobile version pending'); await c.put(canonical,r)
 await self.skipWaiting()
})()))
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('fetch',e=>{
 if(e.request.mode!=='navigate'||e.request.method!=='GET')return
 const u=new URL(e.request.url)
 if(u.origin!==dir.origin||![dir.pathname,dir.pathname+'index.html',dir.pathname+'fast.html',dir.pathname+'phone.html'].includes(u.pathname))return
 const previous=caches.open(ns).then(c=>c.match(canonical))
 const latest=fetch(canonical,{cache:'no-cache',credentials:'omit'}).then(async r=>{
   if(r.ok&&(r.headers.get('content-type')||'').includes('text/html')){
      const next=await r.clone().text()
      if(next.includes('data-walk-speed="2"')&&next.trim().endsWith('</html>'))await (await caches.open(ns)).put(canonical,r.clone())
   }
   return r
 })
 e.waitUntil(latest.then(()=>{},()=>{}))
 e.respondWith(previous.then(r=>r||latest))
})

