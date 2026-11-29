import {useState} from 'react';
import {Button,Field} from './UI';
import {t} from './i18n';

const choices=[['accept','Согласиться'],['decline','Отказаться'],['neutral','Уточнить условия'],['custom','Свой ответ']] as const;
export const roomChoiceLabel=(choice:string)=>t(choices.find(([id])=>id===choice)?.[1]||'Свой ответ');
const checks=[['strength','Сила'],['dexterity','Ловкость'],['constitution','Телосложение'],['intelligence','Интеллект'],['wisdom','Мудрость'],['charisma','Харизма']] as const;
type Offer={id:string;targetId:string;targetName:string;fromName:string;prompt:string;priceGold?:number;options?:Record<string,string>};
type Actor={id:string;name:string;player:boolean;hp:number;online?:boolean};
type Act=(request:Record<string,string|boolean>)=>Promise<boolean>;

function Reply({offer,mine,enabled,act}:{offer:Offer;mine:boolean;enabled:boolean;act:Act}){
 const [choice,setChoice]=useState(''),[text,setText]=useState(''),[check,setCheck]=useState(''),[pay,setPay]=useState(false);
 return <article className="room-dialogue-offer">
  <div className="room-dialogue-heading"><strong>{offer.fromName} → {offer.targetName}</strong>{!enabled&&mine&&<small>{t('Ответ доступен в ваш ход')}</small>}</div>
  <blockquote>{offer.prompt}</blockquote>
  {mine&&<form onSubmit={e=>{e.preventDefault();void act({action:'dialogueReply',offerId:offer.id,choice,text,checkType:check,payGold:pay&&choice==='accept'&&!check});}}>
   <div className="room-choice-grid" role="group" aria-label={t('Варианты ответа')}>{choices.map(([id,label])=><button type="button" className="room-choice" key={id} aria-pressed={choice===id} disabled={!enabled} onClick={()=>{setChoice(id);setText(offer.options?.[id]||'');setPay(false);}}><span>{t(label)}</span>{offer.options?.[id]&&<small>{offer.options[id]}</small>}</button>)}</div>
   {choice&&<div className="room-choice-editor"><Field label={t('Слова или действие персонажа')}><textarea disabled={!enabled} value={text} onChange={e=>setText(e.target.value)} rows={2} maxLength={1200}/></Field>
    <Field label={t('Проверка ответа')}><select value={check} onChange={e=>{setCheck(e.target.value);setPay(false);}} disabled={!enabled}><option value="">{t('Без броска')}</option>{checks.map(([id,label])=><option key={id} value={id}>{t(label)}</option>)}</select></Field>
    {choice==='accept'&&!check&&!!offer.priceGold&&<label><input type="checkbox" checked={pay} onChange={e=>setPay(e.target.checked)} disabled={!enabled}/> {t('Оплатить из инвентаря: {0} золотых',[offer.priceGold])}</label>}
    <Button primary type="submit" disabled={!enabled||choice==='custom'&&!text.trim()}>{t('Отправить ответ')}</Button>
   </div>}
  </form>}
 </article>;
}

export function RoomDialogue({offers,actors,selfId,enabled,act}:{offers:Offer[];actors:Actor[];selfId:string;enabled:boolean;act:Act}){
 const [target,setTarget]=useState(''),[prompt,setPrompt]=useState('');
 const targets=actors.filter(a=>a.player&&a.id!==selfId&&a.hp>0&&a.online!==false);
 return <section className="room-dialogue" aria-label={t('Диалог и решения')}>
  {offers.map(offer=><Reply key={offer.id} offer={offer} mine={offer.targetId===selfId} enabled={enabled} act={act}/>)}
  {!!targets.length&&<details><summary>{t('Обратиться к другому персонажу')}</summary>
   <form onSubmit={async e=>{e.preventDefault();if(await act({action:'dialogueOffer',targetId:target,prompt}))setPrompt('');}}>
    <Field label={t('Кому')}><select value={target} onChange={e=>setTarget(e.target.value)} disabled={!enabled}><option value="">{t('Выберите персонажа')}</option>{targets.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>
    <Field label={t('Вопрос или предложение')}><textarea value={prompt} maxLength={500} rows={2} onChange={e=>setPrompt(e.target.value)} disabled={!enabled}/></Field>
    <Button type="submit" disabled={!enabled||!target||!prompt.trim()}>{t('Отправить обращение')}</Button>
   </form>
  </details>}
 </section>;
}
