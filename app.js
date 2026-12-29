{
const $=s=>document.querySelector(s),f=$('#ask');
if(f){
 const pick=id=>{const o=[...$('#course').options].find(o=>o.dataset.id===id);if(o){$('#course').value=o.value;$('#course').dispatchEvent(new Event('input',{bubbles:true}))}};
 pick(new URLSearchParams(location.search).get('machine'));
 document.addEventListener('click',e=>{const a=e.target.closest('[data-pick]');if(a)pick(a.dataset.pick)});
 const v=i=>$('#'+i).value.trim();
 f.addEventListener('submit',e=>{e.preventDefault();
  const text=`Hi HeavyGear, my name is ${v('who')}.\nMachine: ${v('course')}\nTown: ${v('town')}\nExperience: ${v('exp')}\nMy number: ${v('tel')}${v('msg')?'\nQuestion: '+v('msg'):''}\nI agree that you may contact me and, for lifting machines, pass my details to a training provider.`,n=f.dataset.whatsapp;
  $('#txt').textContent=text;$('#out').hidden=false;
  if(n)$('#send').href=`https://wa.me/${n}?text=${encodeURIComponent(text)}`;
  $('#out').scrollIntoView({block:'nearest'})});
 f.addEventListener('input',()=>{$('#out').hidden=true});
}
}
