// Prices and the WhatsApp number set in the dashboard replace the ones built into the page.
fetch('/api/site').then(r=>r.ok?r.json():Promise.reject()).then(s=>{
 const rand=n=>'R'+n.toLocaleString('en-US'),all=q=>document.querySelectorAll(q);window.hgPhone=s.whatsapp;
 for(const a of all('[data-wa]')){a.href='https://wa.me/'+s.whatsapp;a.textContent=s.whatsapp.startsWith('27')?'0'+s.whatsapp.slice(2).replace(/(..)(...)(....)/,'$1 $2 $3'):'+'+s.whatsapp}
 for(const f of all('[data-whatsapp]'))f.dataset.whatsapp=s.whatsapp;
 for(const e of all('[data-price]')){const p=s.prices[e.dataset.price];if(!p)continue;e.querySelector('span,h2').textContent='Price';e.querySelector('b').textContent=p[0]===p[1]?rand(p[0]):`${rand(p[0])} to ${rand(p[1])}`}
 for(const e of all('[data-note]'))if(s.prices[e.dataset.note])e.replaceChildren(Object.assign(document.createElement('p'),{textContent:'We confirm the final price, date and place before you pay anything. Ask if the medical, licence card and VAT are included.'}));
 for(const e of all('[data-who]'))if(s.trains.includes(e.dataset.who))e.textContent='HeavyGear does this training.';
 for(const e of all('[data-soon]'))e.hidden=s.trains.includes(e.dataset.soon);
 for(const e of all('.hero [data-pick]'))if(s.trains.includes(e.dataset.pick))e.textContent='Book this course';
 if(s.allLifting)for(const e of all('[data-lifting]'))e.hidden=true;
}).catch(()=>{});
{
const $=s=>document.querySelector(s),f=$('#ask');
if(f){
 const pick=id=>{const o=[...$('#course').options].find(o=>o.dataset.id===id);if(o)$('#course').value=o.value};
 pick(new URLSearchParams(location.search).get('machine'));
 const v=i=>$('#'+i).value.trim(),btn=f.querySelector('.btn');
 f.addEventListener('submit',async e=>{e.preventDefault();btn.disabled=true;btn.textContent='Sending';
  let ref,msg;
  try{const r=await fetch('/api/enquiry',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:v('who'),phone:v('tel'),course:$('#course').selectedOptions[0].dataset.id,town:v('town'),experience:v('exp'),question:v('msg'),agree:$('#agree').checked})}),d=await r.json();
   if(r.ok)ref=d.ref;else msg=d.error}catch{}
  btn.disabled=false;btn.textContent='Send my enquiry';
  const text=`Hi HeavyGear, my name is ${v('who')}.${ref?` My reference is ${ref}.`:''}\nMachine: ${v('course')}\nTown: ${v('town')}\nExperience: ${v('exp')}\nMy number: ${v('tel')}${v('msg')?'\nQuestion: '+v('msg'):''}`;
  $('#done').textContent=ref?'We have your enquiry':'Your enquiry was not sent';
  $('#txt').textContent=ref?`Your reference is ${ref}. We will contact you on WhatsApp. For a faster answer, message us now.`:(msg||'Something went wrong.')+' You can also send it to us on WhatsApp.';
  $('#send').href=`https://wa.me/${f.dataset.whatsapp}?text=${encodeURIComponent(text)}`;
  $('#out').hidden=false;if(ref)f.hidden=true;$('#out').scrollIntoView({block:'nearest'})});
 f.addEventListener('input',()=>{$('#out').hidden=true});
}
}
