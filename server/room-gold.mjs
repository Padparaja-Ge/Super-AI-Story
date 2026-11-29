const itemName=/^(?:золото|золот(?:ая|ые|ых)\s+монет\p{L}*|gold(?:\s+coins?)?)$/iu;
export const isGoldItem=item=>itemName.test(String(item.name||'').trim());
const goldItems=actor=>(actor?.inventory||[]).filter(isGoldItem);
export const countRoomGold=actor=>goldItems(actor).reduce((sum,item)=>sum+Math.max(0,Math.floor(Number(item.quantity??1)||0)),0);
const russianGoldNames={один:1,одну:1,две:2,три:3,пять:5,десять:10,двадцать:20,тридцать:30,сорок:40,пятьдесят:50,сто:100};
const pricePattern=/(?<![\p{L}\d])(\d{1,6}|пятьдесят|тридцать|сорок|двадцать|десять|сто|один|одну|две|три|пять)\s+(?:золот(?:ой|ая|ых|ые|ую|ыми)|gold)(?!\p{L})/giu;
const readAmount=value=>/^\d+$/u.test(value)?Number(value):russianGoldNames[value.toLowerCase()];
export const statedGold=value=>Array.from(String(value||'').matchAll(pricePattern),match=>readAmount(match[1]));

export function quotedGoldPrice(prompt,scene){
 // Only the exact quote of an explicit offer in the narration can create a
 // payable price. A player's message or a marker alone cannot name the price.
 if(/(?:^|\s)не\s+(?:продам|продаю|согласен|отдам|предлагаю|дам|стоит)|(?:только\s+если)|\b(?:won't|cannot|not selling)\b/iu.test(prompt))return 0;
 if(!scene.includes(prompt)||/[?？]/u.test(prompt)&&!/^(?:за\s+|цена|стоимость)/iu.test(prompt)&&!/\sза\s+/iu.test(prompt))return 0;
 if(!/(?:^|\s)(?:за|цена|стоимость|стоит|for|costs?)\s*[:—-]?\s+/iu.test(prompt))return 0;
 const amounts=statedGold(prompt);
 return amounts.length===1&&amounts[0]>0?amounts[0]:0;
}
export function spendRoomGold(actor,amount){
 const count=countRoomGold(actor);
 if(!Number.isSafeInteger(amount)||amount<=0)throw new Error('Не указана цена в золотых.');
 if(count<amount)throw new Error('В инвентаре '+count+' золотых. Для оплаты нужно '+amount+'.');
 let remaining=amount;
 for(const item of goldItems(actor)){
  const quantity=Math.max(0,Math.floor(Number(item.quantity??1)||0)),spent=Math.min(quantity,remaining);
  item.quantity=quantity-spent;remaining-=spent;
  if(!remaining)break;
 }
}
