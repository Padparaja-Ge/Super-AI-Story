export const roomDiceSizes=[4,6,8,10,12,20,100];

export function mountRoomDicePicker(container,{value=20,label,onChange}){
 const document=container.ownerDocument,trigger=document.createElement('button'),menu=document.createElement('div');
 trigger.type='button';trigger.className='room-dice-trigger';trigger.setAttribute('aria-haspopup','listbox');
 trigger.setAttribute('aria-expanded','false');
 menu.className='room-dice-menu';menu.popover='auto';menu.setAttribute('role','listbox');
 const setLabel=label=>{trigger.setAttribute('aria-label',label+' d'+value);menu.setAttribute('aria-label',label);};
 const options=roomDiceSizes.map(size=>{
  const button=document.createElement('button');button.type='button';button.textContent='d'+size;button.dataset.sides=String(size);
  button.setAttribute('role','option');button.tabIndex=-1;menu.append(button);
  button.onclick=()=>{setValue(size);menu.hidePopover();trigger.focus();onChange(size);};
  return button;
 });
 function setValue(next){
  value=roomDiceSizes.includes(next)?next:20;
  trigger.textContent='d'+value+' ▾';
  setLabel(label);
  options.forEach(button=>button.setAttribute('aria-selected',String(Number(button.dataset.sides)===value)));
 }
 const place=()=>{
  const rect=trigger.getBoundingClientRect(),viewport=document.documentElement.clientWidth;
  const left=Math.max(8,Math.min(rect.left,viewport-menu.offsetWidth-8));
  const top=rect.bottom+6+menu.offsetHeight<=document.documentElement.clientHeight?rect.bottom+6:Math.max(8,rect.top-menu.offsetHeight-6);
  Object.assign(menu.style,{left:left+'px',top:top+'px'});
 };
 const open=()=>{menu.showPopover();place();options.find(button=>Number(button.dataset.sides)===value)?.focus();};
 trigger.onclick=()=>menu.matches(':popover-open')?menu.hidePopover():open();
 trigger.onkeydown=event=>{if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();if(!menu.matches(':popover-open'))open();}};
 menu.addEventListener('toggle',event=>{trigger.setAttribute('aria-expanded',String(event.newState==='open'));});
 menu.onkeydown=event=>{
  if(event.key==='Escape'){event.preventDefault();menu.hidePopover();trigger.focus();return;}
  const index=options.indexOf(document.activeElement);
  const next=event.key==='ArrowDown'?(index+1)%options.length:event.key==='ArrowUp'?(index+options.length-1)%options.length:event.key==='Home'?0:event.key==='End'?options.length-1:-1;
  if(next>=0){event.preventDefault();options[next].focus();}
 };
 const close=()=>{if(menu.matches(':popover-open'))menu.hidePopover();};
 document.defaultView?.addEventListener('resize',close);
 container.replaceChildren(trigger,menu);setValue(value);
 return {setValue,setLabel:next=>{label=next;setLabel(next);},destroy(){close();document.defaultView?.removeEventListener('resize',close);container.replaceChildren();}};
}
