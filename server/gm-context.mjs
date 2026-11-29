import {extractiveProtocol,roundMessages} from './room-memory.mjs';
import {checkContext} from './ability-checks.mjs';

const narrative=m=>['user','assistant'].includes(m.role)&&!m.kind&&!m.interrupted&&m.continuationStatus!=='incomplete'&&m.content?.trim();
// Retrieval supplements the current scene; it must never replace the last NPC
// answer. In particular this context works without embeddings or auto-summary.
export function recentGameContext(chat,{maxChars=4200}={}){
 const current=new Set(roundMessages(chat).map(m=>m.id));
 const recent=chat.messages.filter(m=>!current.has(m.id)&&narrative(m)).slice(-4);
 const share=Math.max(100,Math.floor(maxChars/Math.max(1,recent.length)));
 return recent.map(m=>({id:m.id,role:m.role,content:extractiveProtocol(m.content,share)}));
}
export function gameCheckContract(game,posts=[]){
 const names=new Map(game.actors.map(a=>[a.id,a.name])),ids=new Set(posts.map(m=>m.id));
 const unique=new Map([...(game.eventArchive||[]),...(game.log||[])].map(e=>[e.id,e]));
 const narrated=new Set(game.narratedEventIds||[]);
 const challengesByAction=new Map([...(game.challengeArchive||[]),...(game.challenges||[])].filter(c=>c.actionId).map(c=>[c.actionId,c]));
 const outcomes=[...unique.values()].filter(e=>e.round===game.round&&!narrated.has(e.id)&&['check','attack','grapple','escape'].includes(e.calculation?.kind)).map(e=>{
  const c=e.calculation;
  const challenge=challengesByAction.get(c.actionId);
  const inferredPlayer=c.kind==='check'&&challenge?.requestedTargetId===''&&game.actors.some(a=>a.player&&a.id===c.targetId);
  const targetId=inferredPlayer?'':c.targetId;
  return {eventId:e.id,actor:names.get(c.actorId),...c,targetId,target:names.get(targetId),
   applicable:c.kind!=='check'||!c.unbound&&(c.messageId?ids.has(c.messageId):!!c.intent)};
 });
 const {challenges,difficulties}=checkContext(game);
 const pending=challenges.filter(c=>!c.lastResultId&&(!c.messageId||ids.has(c.messageId)));
 return {outcomes,pending,difficulties,subjects:game.checkSubjects||[]};
}
export function checkNarrationInstruction(game,posts=[]){
 const contract=gameCheckContract(game,posts);
 return '[SAS_CHECK_OUTCOMES] '+JSON.stringify(contract.outcomes)+'\n[SAS_PENDING_CHECKS] '+JSON.stringify(contract.pending)+'\n'+
 'Отыграй каждый applicable=true: success достигает только заявленного, failure описывает неудачу. margin задаёт силу последствий; при социальном успехе с запасом 5+ цель явно идёт навстречу. critical отмечает крайний исход, impossible не преодолевается. Эти метки и числа бросков остаются за кадром. Отрази неуместный способ реакцией NPC, сохраняя итог. При успешном торге NPC уступает сразу, без нового условия. Если дана только исходная цена, не выдумывай встречную цену героя. Провал оставляет прежнюю цену. Торг не проводит оплату и передачу вещи. Не выдумывай свойства вещей, изменения ресурсов или повторные броски. Свободный кубик и инициатива не решают сюжет; нерешённая попытка остаётся открытой.';
}
