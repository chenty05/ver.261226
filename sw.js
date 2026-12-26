// 《櫥窗裡的你》 keeps its pictures, music and lettering on the iPad.
// index.html carries a list of every file with its fingerprint (<script id="files">). A file is taken from the iPad as long as
// its fingerprint is unchanged; a new upload therefore only downloads what really changed.
const C='shopwindow-files-1',ROOT=new URL('./',self.location).href,LIST=ROOT+'__list';
let list=null;const busy={};
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function getList(){if(list)return list;const r=await(await caches.open(C)).match(LIST);if(r)list=await r.json();return list}
async function setList(html){const m=/<script type="application\/json" id="files">(\{[^<]*\})<\/script>/.exec(html);if(!m)return;
  list=JSON.parse(m[1]);const c=await caches.open(C);await c.put(LIST,new Response(m[1]));
  const ok=new Set(Object.entries(list).map(([f,h])=>ROOT+f+'?h='+h));
  for(const q of await c.keys())if(/\?h=/.test(q.url)&&!ok.has(new URL(q.url).href))await c.delete(q)}
const print=async b=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(x=>x.toString(16).padStart(2,'0')).join('').slice(0,10);
// one file: from the iPad, otherwise from the network (a few tries), and kept only when it is exactly the listed file
async function file(f,h){const key=ROOT+encodeURI(f)+'?h='+h,c=await caches.open(C),hit=await c.match(key);if(hit)return hit;
  if(busy[key])return (await busy[key]).clone();
  const job=busy[key]=(async()=>{let last;
    for(let k=0;k<4;k++){if(k)await wait(400*2**k);
      let r;try{r=await fetch(ROOT+f,k?{cache:'reload'}:{})}catch(e){last=e;continue}
      if(!r.ok){last=r;if(r.status===404)break;continue}
      const b=await r.arrayBuffer(),out=new Response(b,{headers:{'content-type':r.headers.get('content-type')||'','content-length':b.byteLength}});
      if(await print(b)===h){try{await c.put(key,out.clone())}catch(e){}return out}
      last=out;if(k)break}
    if(last instanceof Response)return last;throw last})();
  try{return (await job).clone()}finally{delete busy[key]}}
async function page(req){const c=await caches.open(C),key=ROOT+'index.html';
  const net=fetch(ROOT,{cache:'no-cache'}).then(async r=>{if(!r.ok)throw 0;const t=await r.clone().text();await setList(t);await c.put(key,r.clone());return r});
  const old=await c.match(key);if(!old)return net;
  return Promise.race([net,wait(6000).then(()=>old.clone())]).catch(()=>old)}
self.addEventListener('fetch',e=>{const q=e.request,u=new URL(q.url);
  if(q.method!=='GET'||!u.href.startsWith(ROOT)||q.headers.has('range'))return;
  const f=decodeURIComponent(u.href.slice(ROOT.length).split(/[?#]/)[0]);
  if(q.mode==='navigate'){if(f===''||f==='index.html')e.respondWith(page(q));return}
  if(!/^(a|q)\//.test(f)||/^a\/m\//.test(f))return;
  e.respondWith(getList().then(l=>l&&l[f]?file(f,l[f]):fetch(q)))});
self.addEventListener('message',e=>{const k=e.data&&e.data.keep;if(!k)return;
  e.waitUntil((async()=>{let l=await getList();if(!l){try{await page()}catch(x){}l=await getList()}if(!l)return;
    const q=k.filter(f=>l[f]);await Promise.all([0,1,2].map(async()=>{while(q.length){const f=q.shift();try{await file(f,l[f])}catch(x){}}}))})())});
