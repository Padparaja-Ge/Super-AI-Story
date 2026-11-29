import {useEffect,useRef} from 'react';
import {mountRoomDicePicker} from '../shared/room-dice-picker.mjs';
import {t} from './i18n';

export function RoomDicePicker({value,onChange}:{value:number;onChange:(value:number)=>void}){
 const container=useRef<HTMLDivElement>(null),picker=useRef<ReturnType<typeof mountRoomDicePicker>|undefined>(undefined);
 const latest=useRef({value,onChange});latest.current={value,onChange};
 const label=t('Кубик');
 useEffect(()=>{
  if(!container.current)return;
  const mounted=mountRoomDicePicker(container.current,{value:latest.current.value,label,onChange:value=>latest.current.onChange(value)});
  picker.current=mounted;return ()=>{mounted.destroy();picker.current=undefined;};
 },[]);
 useEffect(()=>{picker.current?.setValue(value);picker.current?.setLabel(label);},[value,label]);
 return <div className="room-dice-picker" ref={container}/>;
}
