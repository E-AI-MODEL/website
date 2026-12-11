import {drinkQuestionInput} from './front-question-probe.mjs';

export const menu = Object.freeze(['smaak', 'hoeveelheid', 'bruis', 'bewaren']);
const clues = Object.freeze([
  ['bruis',/\b(bruisend|bubbels|bubbeltjes|koolzuur|mousserend)\b/i],
  ['hoeveelheid',/\b(\d+(?:[,.]\d+)?\s*(?:ml|cl|liter|l)|halve liter)\b/i],
  ['bewaren',/\b(bewaren|koelkast|geopend gekoeld|na openen gekoeld)\b/i],
  ['smaak',/\b(smaak|fruitig|aroma)\b/i]
]);
export function planMenu(label,confidence){
  const input=drinkQuestionInput(label,confidence);
  if(!input)return null;
  const exactType=label.toLowerCase().match(/\b(appelsap|druivensap|sinaasappelsap)\b/g)??[];
  if(new Set(exactType).size!==1)return null;
  const matches=clues.filter(([,p])=>p.test(label)).map(([id])=>id);
  return {input, matches};
}
export function questionMenu(plan,route,ranked=null){
  if(!plan)return [];
  if(route==='fixed')return [...menu];
  if(route==='rules')return [...plan.matches,...menu.filter(id=>!plan.matches.includes(id))];
  if(route!=='hybrid')throw TypeError('Onbekende variant');
  // No evidence of a preferred question on a plain label. Multiple cues leave
  // multiple useful choices, regardless of score. A separate trial may test
  // model ranking in those cases, but cannot infer intent from packaging alone.
  if(plan.matches.length!==1)return [...plan.matches,...menu.filter(id=>!plan.matches.includes(id))];
  const valid=Array.isArray(ranked)&&ranked.length===menu.length&&new Set(ranked).size===menu.length&&ranked.every(x=>menu.includes(x));
  return valid?[...ranked]:[...plan.matches,...menu.filter(id=>!plan.matches.includes(id))];
}
