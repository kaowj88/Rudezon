const http=require('http'),fs=require('fs'),{WebSocketServer}=require('ws');
const srv=http.createServer((q,r)=>{r.writeHead(200,{'content-type':'text/html; charset=utf-8'});r.end(fs.readFileSync(__dirname+'/rubezh.html'))});
const wss=new WebSocketServer({server:srv,maxPayload:16384});let id=0;
const lots=new Map(),sold=new Map(),users=new Map();
const put=(w,m)=>w&&w.readyState===1&&w.send(JSON.stringify(m));
const market=w=>put(w,{t:'market',lots:[...lots.values()].slice(-60)});
const lot=(ws,l)=>{if(l&&!sold.has(l.k)&&String(l.k).startsWith(ws.uid+'-')&&l.p>0)lots.set(l.k,{k:l.k,i:l.i|0,p:l.p|0,uid:ws.uid,n:ws.info.n})};
const pay=uid=>{const list=[...sold.values()].filter(l=>l.uid===uid);if(list.length)put(users.get(uid),{t:'sold',list})};
wss.on('connection',ws=>{ws.id=++id;put(ws,{t:'hi',you:ws.id});
ws.on('message',d=>{try{const m=JSON.parse(d);
if(m.t==='hello'){ws.uid=+m.uid;ws.info={n:String(m.n).slice(0,14),ic:m.ic|0,img:String(m.img||'').slice(0,2000),fr:m.fr|0,st:String(m.st).slice(0,40)};users.set(ws.uid,ws);(m.lots||[]).slice(0,20).forEach(l=>lot(ws,l));pay(ws.uid);return market(ws)}
if(ws.uid){
if(m.t==='who')return put(ws,{t:'who',list:(m.ids||[]).slice(0,50).filter(u=>users.has(u)).map(u=>({uid:u,...users.get(u).info}))});
if(m.t==='inv')return put(users.get(+m.to),{t:'inv',from:ws.uid,n:ws.info.n,mode:m.mode,map:m.map|0});
if(m.t==='ack')return (m.ks||[]).forEach(k=>sold.get(k)?.uid===ws.uid&&sold.delete(k));
const l=lots.get(m.k);
if(m.t==='list')lot(ws,m.lot);
if(m.t==='unlist'&&l?.uid===ws.uid){lots.delete(m.k);put(ws,{t:'unlisted',k:m.k})}
if(m.t==='buy'&&l&&l.uid!==ws.uid){lots.delete(m.k);sold.set(l.k,l);put(ws,{t:'bought',l});pay(l.uid)}
for(const w of users.values())market(w);return}
m.id=ws.id;for(const c of wss.clients)if(c!==ws&&!c.uid)put(c,m)}catch{}});
ws.on('error',()=>{});ws.on('close',()=>{if(ws.uid){if(users.get(ws.uid)===ws)users.delete(ws.uid)}else for(const c of wss.clients)if(!c.uid)put(c,{t:'bye',id:ws.id})})});
srv.listen(process.env.PORT||3000);
