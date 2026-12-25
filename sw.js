// Bailey's Island offline cache: keeps the game, models, textures and the 3D library so it plays with no internet.
// Game files come fresh from the internet when it's there (so updates show up right away) and from the cache when it isn't.
const V='bi-v46';
const CORE=['./','index.html','game.js','models.js','textures.js','manifest.json','icon-192.png','icon-512.png','apple-touch-icon.png','assets/models/bolt.glb','assets/models/missionary1.glb','assets/models/missionary2.glb','assets/models/car.glb','assets/models/heli.glb','assets/models/plane.glb','assets/models/boat.glb',
 'assets/textures/earth_atmos_2048.jpg','assets/textures/earth_lights_2048.jpg',
 'assets/textures/earth_clouds_1024.jpg','assets/textures/earth_specular_2048.jpg',
 'assets/textures/moon_1024.jpg'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(CORE.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);
 if(u.origin===location.origin){const key=u.origin+u.pathname;
  e.respondWith(caches.open(V).then(async c=>{const hit=await c.match(key);
   const net=fetch(r,{cache:'no-cache'}).then(res=>{if(res&&res.ok)c.put(key,res.clone());return res});
   if(!hit)return net.catch(()=>c.match(new URL('index.html',location.href).href));
   const wait=new Promise(ok=>setTimeout(()=>ok(null),3500));
   const fresh=await Promise.race([net.catch(()=>null),wait]);return fresh||hit}));return}
 e.respondWith(caches.open(V).then(async c=>{const hit=await c.match(r);if(hit)return hit;
  return fetch(r).then(res=>{if(res&&(res.ok||res.type==='opaque'))c.put(r,res.clone());return res})}))});
