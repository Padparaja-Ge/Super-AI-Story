import {createRoot} from 'react-dom/client';
import {AdventureRoster} from '../../src/AdventureTable';
import {RoomDialogue} from '../../src/RoomDialogue';
import {RoomDicePicker} from '../../src/RoomDicePicker';
import '../../src/multiplayer.css';
const qa=window as any,root=createRoot(document.getElementById('root')!);
qa.checkActions=[];
qa.renderAdventure=()=>root.render(<AdventureRoster game={qa.game} selfId="host" host={true} actorId={qa.selectedActor||'host'} setActorId={(id:string)=>{qa.selectedActor=id;qa.renderAdventure();}} disabled={!!qa.locked} act={(value:any)=>{qa.checkActions.push(value);return qa.delayAction?new Promise(resolve=>{qa.finishAction=resolve;}):Promise.resolve(true);}}/>);
qa.renderDialogue=()=>root.render(<>
 <RoomDialogue selfId="host" enabled actors={qa.game.actors}
  offers={[{id:'offer-1',targetId:'host',targetName:'Герой',fromName:'Торговец',prompt:'Возьмёшь карту за 12 золотых?',priceGold:12,
   options:{accept:'Соглашаюсь взять карту.',decline:'Отказываюсь.',neutral:'Куда она ведёт?'}}]}
  act={async value=>{qa.dialogueReply=value;return true;}}/>
 <RoomDicePicker value={20} onChange={value=>{qa.diceValue=value;}}/>
</>);
qa.adventureReady=true;
