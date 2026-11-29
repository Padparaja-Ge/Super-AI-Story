import type {Lorebook} from '../src/types';
export {dndWorldTemplates} from './dnd-world-catalog.mjs';
export function dndWorldBookId(id:string):string;
export function makeDndWorldBook(id:string):Lorebook|null;
export function updateDndWorldBook(book:Lorebook,templateId:string):Lorebook;
export function dndWorldAdventureBrief(book:Lorebook):{name:string;worldFacts:string[];possibleOpenings:string[]};
