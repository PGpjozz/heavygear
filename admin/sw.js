// Shows alerts on the owner's phone, and opens the dashboard when one is tapped.
addEventListener('install',()=>skipWaiting());
addEventListener('activate',e=>e.waitUntil(clients.claim()));
addEventListener('push',e=>{let d={};try{d=e.data.json()}catch{}e.waitUntil(registration.showNotification(d.title||'HeavyGear',{body:d.body||'',icon:'/icon-192.png',badge:'/badge.png',data:d.url||'/admin'}))});
addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil((async()=>{const u=new URL(e.notification.data,location.origin).href;
 for(const c of await clients.matchAll({type:'window',includeUncontrolled:true}))if(new URL(c.url).pathname.startsWith('/admin')){c.postMessage({go:new URL(u).hash});return c.focus()}
 return clients.openWindow(u)})())});
