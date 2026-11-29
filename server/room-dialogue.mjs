import crypto from 'node:crypto';
import {countRoomGold,quotedGoldPrice,statedGold} from './room-gold.mjs';
import {abilities} from '../shared/srp.mjs';

const clean=(value,max)=>typeof value==='string'?value.trim().slice(0,max):'';
const active=actor=>actor?.player&&actor.hp>0&&actor.online!==false;
const choices={accept:'Соглашаюсь.',decline:'Отказываюсь.',neutral:'Прошу уточнить условия. Пока не принимаю решение.',custom:''};
const choiceMarker=/^[ \t]*[*_]*\[SAS_(DIALOGUE|OPTION)[ \t]*:[ \t]*([^\]\r\n]{1,80})\][ \t]*([^\r\n]*)$/gimu;
const nameKey=value=>value.trim().normalize('NFKC').toLowerCase().replace(/ё/gu,'е');
const realDecision=/(?:[?？]\s*$|(?:предлагаю|могу\s+предложить|могу\s+(?:дать|сказать|показать)|(?:дам|скажу|покажу|продам)[^.!?\r\n]{0,100}\sза))/iu;
const ask=/(?:[?？]\s*$|^(?:уточни|расскажите|скажите|прошу уточнить)(?!\p{L}))/iu;
const replyStarts={
 accept:/^(?:да|соглас(?:ен|на|ны|ен\s+я|имся)|соглашаюсь|принимаю|готов(?:а|ы)?|я\s+(?:соглас|принима|готов|берусь|помогу|пойду))(?!\p{L})|^я\s+(?:соглас\p{L}*|принима\p{L}*|готов\p{L}*|берусь|помогу|пойду)(?!\p{L})/iu,
 decline:/^(?:нет|отказываюсь|откажусь|не\s+(?:соглас|буду|готов|могу)|я\s+(?:отказываюсь|откажусь|не\s+(?:соглас|буду|готов|могу)))/iu,
 neutral:ask,
};
const cleanTail=value=>value.replace(/[*_]+\s*$/u,'').trim();
const guardedSuggestion=text=>!/(?:[<>\[\]\r\n]|\b(?:success|critical)\b|(?:уже|успешно)\s|(?:оплатил|купил|передал|заплатил|получил|убил)\p{L}*(?!\p{L}))/iu.test(text);
export function extractDialogue(text){
 const prompts=[];
 for(const [,kind,id,raw] of text.matchAll(choiceMarker)){
  const value=cleanTail(raw);
  if(kind.toUpperCase()==='DIALOGUE'&&value&&value.length<=500&&prompts.length<3)prompts.push({recipient:id.trim(),prompt:value,options:{}});
  else if(kind.toUpperCase()==='OPTION'&&prompts.length&&value.length>=3&&value.length<=180){
   const choice=id.trim().toLowerCase(),options=prompts.at(-1).options;
   if(Object.hasOwn(replyStarts,choice)&&!options[choice]&&replyStarts[choice].test(value)&&guardedSuggestion(value))options[choice]=value;
  }
 }
 return {text:text.replace(choiceMarker,'').trim(),prompts};
}

const speechVerb=/(?:ответил[аи]?|сказал[аи]?|спросил[аи]?|предложил[аи]?|добавил[аи]?|произн[её]с(?:ла|ли)?|говорит|спрашивает|отвечает|said|asked|replied|offered)/u.source;
const properName=String.raw`[\p{Lu}][\p{L}'’-]{1,39}(?:\s+[\p{Lu}][\p{L}'’-]{1,39})?`;
const namedBeforeSpeech=new RegExp(String.raw`(?:^|[.!?]\s+)(${properName})(?=[,:\s]).{0,70}?`+speechVerb,'u');
const namedAfterVerb=new RegExp(speechVerb+String.raw`\s+(${properName})(?!\p{L})`,'gu');
const quotedLines=text=>text.split(/\r?\n/u).flatMap(line=>{
 const cleanLine=cleanTail(line.trim().replace(/^[*_]+\s*/u,''));
 const dash=cleanLine.match(/^[—–-]\s+(.+)$/u)?.[1];
 if(dash){
  const withoutAttribution=dash.split(new RegExp(String.raw`[,!?\.]\s+[—–-]\s*(?=${speechVerb})`,'u'))[0];
  // Retain the question mark when it immediately precedes a speaker attribution.
  const spoken=withoutAttribution+(['?','!'].includes(dash[withoutAttribution.length])?dash[withoutAttribution.length]:'');
  return spoken.length<=500?[spoken.trim()]:[];
 }
 return [...cleanLine.matchAll(/«([^»]+)»|“([^”]+)”|"([^"]+)"/gu)].map(([,a,b,c])=>(a||b||c).trim()).filter(value=>value.length<=500);
});

function recentSpeaker(room,messageId,players){
 const messages=room.messages||[],index=messages.findIndex(message=>message.id===messageId);
 const earlier=messages.slice(0,index<0?messages.length:index);
 const boundary=earlier.findLastIndex(message=>message.role==='assistant'&&!message.kind&&!message.interrupted);
 const authors=new Set(earlier.slice(boundary+1).filter(message=>message.role==='user'&&!message.kind).map(message=>message.userId));
 return authors.size===1?players.find(player=>authors.has(player.id)):undefined;
}

function speakerName(text,prompt,players){
 const line=text.split(/\r?\n/u).find(line=>line.includes(prompt));
 const preceding=line?.slice(0,line.indexOf(prompt)).replace(/^[\s*_—–-]+/u,'')||'';
 const name=[...preceding.matchAll(namedAfterVerb)].at(-1)?.[1]||preceding.match(namedBeforeSpeech)?.[1]||preceding.match(new RegExp('^('+properName+'):','u'))?.[1];
 return name&&!players.some(player=>nameKey(name)===nameKey(player.name))?name:'AI Game Master';
}

function replyOptions(prompt,price,proposed={}){
 const defaults=price?{accept:'Соглашаюсь на эту цену.',decline:'Эта цена мне не подходит.',neutral:'Что именно я узнаю за эту цену?'}:
  /(?:помож\p{L}*|помочь|сопроводи\p{L}*|возьм[её]ш\p{L}*|присоедин\p{L}*|пойд[её]ш\p{L}*)/iu.test(prompt)?
   {accept:'Я готов помочь.',decline:'Я не берусь за это.',neutral:'Что от меня потребуется?'}:choices;
 const amounts=statedGold(prompt);
 return Object.fromEntries(['accept','decline','neutral'].map(key=>{
  const value=proposed[key];
  return [key,value&&statedGold(value).every(amount=>amounts.includes(amount))?value:defaults[key]];
 }));
}

export function recordGmDialogue(room,messageId,prompts,text){
 const existing=(room.dialogueOffers||[]).filter(o=>o.sourceMessageId!==messageId||o.replyId);
 const players=room.tactical.actors.filter(active);
 const speech=quotedLines(text);
 const vocative=(prompt,player)=>nameKey(prompt).startsWith(nameKey(player.name)+',');
 // The final utterance can be rendered with straight or curly quotes as well
 // as a dialog dash. It must be present in the actual approved narration.
 prompts=prompts.filter(({recipient,prompt})=>text.includes(prompt)&&(recipient==='*'||players.some(p=>nameKey(p.name)===nameKey(recipient))));
 if(!prompts.length){
  const prompt=speech.findLast(line=>realDecision.test(line)||quotedGoldPrice(line,text)>0);
  if(prompt)prompts=[{recipient:recentSpeaker(room,messageId,players)?.name||'*',prompt}];
 }
 for(const {recipient,prompt,options} of prompts){
  const directlyAddressed=players.filter(player=>vocative(prompt,player));
  const matched=players.filter(player=>nameKey(player.name)===nameKey(recipient));
  const addressed=directlyAddressed.length===1?directlyAddressed:recipient==='*'?players:matched.length===1?matched:[];
  const priceGold=addressed.length===1?quotedGoldPrice(prompt,text):0;
  for(const target of addressed){
   if(existing.some(o=>o.targetId===target.id&&o.sourceMessageId===messageId))continue;
   existing.push({id:crypto.randomUUID(),targetId:target.id,targetName:target.name,fromId:'',fromName:speakerName(text,prompt,players),prompt,
    options:replyOptions(prompt,priceGold,options),sourceMessageId:messageId,priceGold,round:room.tactical.round});
  }
 }
 room.dialogueOffers=existing.slice(-64);
}

export function offerPlayerDialogue(room,request,actorId){
 const sender=room.tactical.actors.find(a=>a.id===actorId);
 const target=room.tactical.actors.find(a=>a.id===request.targetId);
 const prompt=clean(request.prompt,500);
 if(!active(sender)||!active(target)||target.id===sender.id||!prompt)throw new Error('Выберите другого персонажа в комнате и напишите обращение.');
 const offers=room.dialogueOffers||[];
 if(offers.some(o=>o.round===room.tactical.round&&o.fromId===actorId&&o.targetId===target.id&&!o.replyId))throw new Error('Этот персонаж ещё не ответил на ваше обращение.');
 const offer={id:crypto.randomUUID(),targetId:target.id,targetName:target.name,fromId:actorId,fromName:sender.name,prompt,round:room.tactical.round};
 return offer;
}

export function resolveDialogue(room,request,actorId){
 const offer=(room.dialogueOffers||[]).find(o=>o.id===request.offerId&&o.targetId===actorId&&!o.replyId);
 if(!offer||offer.round<room.tactical.round-1)throw new Error('Этот выбор уже сделан, устарел или предназначен другому персонажу.');
 if(!Object.hasOwn(choices,request.choice))throw new Error('Выберите вариант ответа.');
 const text=clean(request.text,1200)||offer.options?.[request.choice]||choices[request.choice];
 if(!text)throw new Error('Напишите свой ответ.');
 const checkType=request.checkType||'';
 if(checkType&&!abilities.includes(checkType))throw new Error('Выберите характеристику для проверки.');
 let payGold=0;
 if(request.payGold===true){
  if(request.choice!=='accept'||checkType||!offer.priceGold||offer.fromId)throw new Error('Оплата доступна для принятого предложения NPC с установленной ценой и без броска.');
  const count=countRoomGold(room.tactical.actors.find(a=>a.id===actorId));
  if(count<offer.priceGold)throw new Error('В инвентаре '+count+' золотых. Для оплаты нужно '+offer.priceGold+'.');
  payGold=offer.priceGold;
 }
 return {offer,text,choice:request.choice,checkType,payGold};
}

export const pendingDialogue=room=>(room.dialogueOffers||[]).filter(o=>!o.replyId&&o.round>=(room.tactical?.round??1)-1).slice(-24);
