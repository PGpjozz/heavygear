// Local server: npm run build, then DATABASE_URL=... APP_SECRET=... npm run dev
import http from 'node:http';
import {readFile} from 'node:fs/promises';
import app from './api/index.mjs';
const types={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml',jpg:'image/jpeg'};
http.createServer(async(q,s)=>{
 const u=new URL(q.url,'http://'+q.headers.host);
 if(u.pathname.startsWith('/api/')){const c=[];for await(const x of q)c.push(x);
  const r=await app.fetch(new Request(u,{method:q.method,headers:q.headers,...(c.length?{body:Buffer.concat(c)}:{})}));
  s.writeHead(r.status,Object.fromEntries(r.headers));return s.end(Buffer.from(await r.arrayBuffer()))}
 const p=u.pathname==='/'?'/index.html':u.pathname==='/admin'?'/admin.html':u.pathname;
 try{if(p.includes('..'))throw 0;const b=await readFile('dist'+p);s.writeHead(200,{'content-type':types[p.split('.').pop()]||'application/octet-stream'});s.end(b)}catch{s.writeHead(404);s.end('Not found')}
}).listen(process.env.PORT||3000,'127.0.0.1');
