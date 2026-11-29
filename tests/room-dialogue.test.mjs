import test from 'node:test';
import assert from 'node:assert/strict';
import {extractDialogue,recordGmDialogue,resolveDialogue} from '../server/room-dialogue.mjs';

const fixture=()=>({tactical:{round:2,actors:[
 {id:'host',name:'Лира',hp:12,player:true,inventory:[]},{id:'guest',name:'Марк',hp:10,player:true},
]},messages:[{id:'ask-price',role:'user',userId:'host',content:'Сколько стоит подсказка?'}]});

test('Approved model narration with adjacent quotes yields one exact priced offer and no automatic payment',()=>{
 const room=fixture(),sale='За подсказку о старом архиве я прошу 50 золотых. Это не так уж и много.';
 const text='"А, вот и любопытные наведались," - говорит Орен, оценивающе глядя на Лиру. "'+sale+'"\n\nОн добавляет: "Но если у тебя есть другие предложения, я всегда открыт для переговоров."';
 recordGmDialogue(room,'gm-speech',[],text);
 assert.equal(room.dialogueOffers.length,1);
 const [offer]=room.dialogueOffers;
 assert.deepEqual([offer.targetId,offer.fromName,offer.prompt,offer.priceGold],['host','Орен',sale,50]);
 assert.match(offer.options.neutral,/цену/u);
 assert.throws(()=>resolveDialogue(room,{offerId:offer.id,choice:'accept'},'guest'),/другому/u);
 assert.throws(()=>resolveDialogue(room,{offerId:offer.id,choice:'accept',payGold:true},'host'),/0 золотых/u);
 assert.equal(resolveDialogue(room,{offerId:offer.id,choice:'accept'},'host').payGold,0);
 assert.equal(resolveDialogue(room,{offerId:offer.id,choice:'neutral',text:'Сначала покажите карту.',checkType:'charisma'},'host').text,'Сначала покажите карту.');
});

test('Options preserve grounded model wording, reject invented payment and cannot switch the addressee',()=>{
 const room=fixture(),offerText='— Лира, поможешь мне найти проводника? — спросил Орен.';
 const plan=extractDialogue(offerText+'\n[SAS_DIALOGUE: Марк] Лира, поможешь мне найти проводника?\n[SAS_OPTION: accept] Я готов поискать проводника.\n[SAS_OPTION: decline] Я уже заплатил 20 золотых.\n[SAS_OPTION: neutral] Вы можете сказать, где искать?');
 assert.equal(plan.text,offerText);
 recordGmDialogue(room,'gm-speech',plan.prompts,plan.text);
 const [offer]=room.dialogueOffers;
 assert.equal(offer.targetId,'host');
 assert.equal(offer.options.accept,'Я готов поискать проводника.');
 assert.equal(offer.options.decline,'Я не берусь за это.');
 assert.equal(offer.options.neutral,'Вы можете сказать, где искать?');
 assert.equal(resolveDialogue(room,{offerId:offer.id,choice:'accept'},'host').text,offer.options.accept);
 recordGmDialogue(room,'other-speech',[],offerText);
 assert.equal(room.dialogueOffers.at(-1).prompt,'Лира, поможешь мне найти проводника?');
});
