// Kayıtları bu cihazın tarayıcısında (IndexedDB) tutar. Hiçbir yere veri göndermez.
// Dışarı açtığı arayüz: Depo.ac() -> {collection, doc}, Depo.yedek(), Depo.yukle(nesne), Depo.denetle(nesne)
{
const AD='antrenman-defteri',KUTU='kayit';let vt=null,M=null,acan=null;const dinleyen=new Set();
const kanal='BroadcastChannel'in self?new BroadcastChannel(AD):null;
const istek=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const bitti=t=>new Promise((ok,no)=>{t.oncomplete=()=>ok();t.onabort=t.onerror=()=>no(t.error)});
const kopya=x=>JSON.parse(JSON.stringify(x));
const haber=yollar=>{for(const d of [...dinleyen])if(yollar.some(d.ilgili))d.ver()};
async function ac(){return acan??=(async()=>{const r=indexedDB.open(AD,1);r.onupgradeneeded=()=>r.result.createObjectStore(KUTU);vt=await istek(r);vt.onversionchange=()=>vt.close();
 const k=vt.transaction(KUTU).objectStore(KUTU),[a,v]=await Promise.all([istek(k.getAllKeys()),istek(k.getAll())]);M=new Map(a.map((x,i)=>[x,v[i]]));navigator.storage?.persist?.().catch(()=>{});return{doc,collection}})()}
// degisen: [[yol, veri | null], ...] tek işlemde yazılır
async function yaz(degisen,uzaktan){if(!uzaktan){const t=vt.transaction(KUTU,'readwrite'),k=t.objectStore(KUTU);for(const[y,v]of degisen)v===null?k.delete(y):k.put(v,y);await bitti(t);kanal?.postMessage(degisen)}for(const[y,v]of degisen)v===null?M.delete(y):M.set(y,v);haber(degisen.map(x=>x[0]))}
if(kanal)kanal.onmessage=e=>{if(M)yaz(e.data,true)};
const anlik=y=>({id:y.split('/').pop(),exists:M.has(y),data:()=>M.get(y),metadata:{fromCache:false}});
const abone=(ilgili,ver)=>{const d={ilgili,ver};dinleyen.add(d);queueMicrotask(ver);return()=>dinleyen.delete(d)};
const doc=y=>({id:y.split('/').pop(),get:async()=>anlik(y),set:d=>yaz([[y,kopya(d)]]),update:d=>yaz([[y,{...M.get(y),...kopya(d)}]]),delete:()=>yaz([[y,null]]),onSnapshot:f=>abone(x=>x===y,()=>f(anlik(y)))});
const yeniId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const collection=(p,alan,yon,n)=>({doc:i=>doc(p+'/'+(i||yeniId())),add:d=>doc(p+'/'+yeniId()).set(d),orderBy:(a,y)=>collection(p,a,y,n),limit:m=>collection(p,alan,yon,m),
 onSnapshot:f=>abone(x=>x.startsWith(p+'/'),()=>{let L=[...M.keys()].filter(x=>x.startsWith(p+'/'));if(alan){const z=yon==='desc'?-1:1;L.sort((a,b)=>{const u=M.get(a)[alan],v=M.get(b)[alan];return u===v?0:u>v?z:-z})}f({docs:L.slice(0,n||L.length).map(anlik),metadata:{fromCache:false}})})});

// ---- yedek
const metin=x=>typeof x==='string',dizi=Array.isArray,gunMu=x=>metin(x)&&/^\d{4}-\d\d-\d\d$/.test(x),nesne=x=>x&&typeof x==='object'&&!dizi(x),sayi=x=>x==null||typeof x==='number'&&isFinite(x);
const setler=L=>dizi(L)&&L.every(x=>nesne(x)&&metin(x.ad)&&dizi(x.sets)&&x.sets.every(nesne));
const BICIM=[[/^ben\/ayar$/,d=>(d.vit==null||dizi(d.vit)&&d.vit.every(metin))&&['k','p','c','f','su','uyku'].every(k=>sayi(d[k]))],
 [/^ben\/program$/,d=>dizi(d.dongu)&&d.dongu.every(metin)&&dizi(d.gunler)&&d.gunler.every(g=>nesne(g)&&metin(g.ad)&&dizi(g.ex)&&g.ex.every(x=>nesne(x)&&metin(x.ad)&&metin(x.kas)&&metin(x.tek)&&sayi(x.set)))],
 [/^ben\/diyet$/,d=>dizi(d.ogunler)&&d.ogunler.every(o=>nesne(o)&&metin(o.ne)&&metin(o.ogun)&&sayi(o.k))],
 [/^ben\/yiyecek$/,d=>dizi(d.liste)&&d.liste.every(x=>dizi(x)&&metin(x[0])&&x.length===5&&x.slice(1).every(n=>typeof n==='number'&&isFinite(n)))],
 [/^ben\/lists\/gun\/\d{4}-\d\d-\d\d$/,d=>gunMu(d.date)&&['uyku','su','kilo','nabiz','hrv'].every(k=>sayi(d[k]))&&(d.vit==null||dizi(d.vit))],
 [/^ben\/lists\/ogun\/[\w-]+$/,d=>gunMu(d.date)&&metin(d.ne)&&['k','p','c','f'].every(k=>sayi(d[k]))],
 [/^ben\/lists\/ant\/[\w-]+$/,d=>gunMu(d.date)&&metin(d.ad)&&setler(d.ex)&&d.ex.every(x=>x.sets.every(s=>sayi(s.w)&&sayi(s.r)))],
 [/^ben\/lists\/taslak\/[\w-]+$/,d=>metin(d.gun)&&setler(d.ex)]];
function denetle(y){if(!nesne(y)||y.tur!==AD||!nesne(y.kayitlar))throw Error('Bu dosya bir Antrenman defteri yedeği değil.');const L=Object.entries(y.kayitlar);for(const[p,d]of L){const b=BICIM.find(x=>x[0].test(p));if(!b||!nesne(d)||!b[1](d))throw Error('Yedek dosyası bozuk görünüyor, hiçbir şey yüklenmedi.')}return L}
self.Depo={ac,yedek:()=>({tur:AD,surum:1,tarih:new Date().toISOString(),kayitlar:Object.fromEntries(M)}),denetle,yukle:y=>yaz(denetle(y).map(([p,d])=>[p,kopya(d)]))};
}
