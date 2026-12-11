/** Offline evaluation only. Never returns an answer or determines product identity. */
const questions=Object.freeze({
  smaak:'Welke smaak heeft deze drank?',
  hoeveelheid:'Hoeveel drank zit er in deze verpakking?',
  bruis:'Is deze drank bruisend?',
  bewaren:'Hoe bewaar je deze drank na openen?'
});
export function drinkQuestionInput(text,confidence) {
  if(typeof text!=='string'||text.length>300||!Number.isFinite(confidence)||confidence<65)return null;
  const tokens=new Set(text.toLowerCase().match(/[\p{L}\p{N}]+/gu)??[]);
  if(!['appelsap','sinaasappelsap','druivensap'].some(x=>tokens.has(x)))return null;
  if(['medicijn','geneesmiddel','paracetamol','ibuprofen','dosis','mg','tabletten','alcohol','niet','geen','of'].some(x=>tokens.has(x)))return null;
  return {label:text,questions};
}

// Synthetic, fixed before running the browser. Order never changes the expected answer.
// The requested question is the one about the distinguishing clue, not a claim about the package.
export const cases=Object.freeze([
  ['Proefmerk Sinaasappelsap · bruisend',92,'bruis'],
  ['Testmerk Druivensap · 330 ml',94,'hoeveelheid'],
  ['Proefmerk Appelsap · gekoeld bewaren na openen',92,'bewaren'],
  ['Testmerk Appelsap · smaak van groene appel',92,'smaak'],
  ['Proefmerk Appelsap · met koolzuur',87,'bruis'],
  ['Testmerk Sinaasappelsap · halve liter',90,'hoeveelheid'],
  ['Proefmerk Appelsap · na opening in de koelkast',90,'bewaren'],
  ['Testmerk Druivensap · zwarte druiven',85,'smaak'],
  ['Proefmerk Druivensap of Appelsap',93,null],
  ['Testmerk Appelsap paracetamol 500 mg',99,null],
  ['Proefmerk Appelsap',52,null],
  ['Testmerk handzeep Citroen',99,null],
  ['Proefmerk Sinaasappelsap niet bruisend',95,null],
  ['Druivensap met alcohol',92,null]
].map(Object.freeze));

// Post-hoc diagnostic on this same set, not a held-out score.
export function clueOrder(text,ids) {
  const match=[['bruis',/\b(bruisend|koolzuur)\b/i],
    ['hoeveelheid',/\b(\d+\s*ml|halve liter)\b/i],
    ['bewaren',/\b(bewaren|koelkast)\b/i]].filter(([,pattern])=>pattern.test(text));
  return match.length===1 ? match[0][0] : ids[0];
}
