import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {layouts, prompt, rules, parse, score, grammarFor} from './ranking.mjs';
const panel = JSON.parse(readFileSync(new URL('./panel.json', import.meta.url)));
const baseline = () => panel.cases.flatMap(c => layouts(c.options).map((options, layout) => ({id:c.id, layout, text:rules(c.label,options)})));

test('bevroren corpus: zes families, twaalf gevallen en drie gevallen zonder bewijs', () => {
  assert.equal(panel.synthetic, true);
  assert.equal(new Set(panel.cases.map(c=>c.id)).size, 12);
  assert.equal(new Set(panel.cases.map(c=>c.family)).size, 6);
  assert.equal(panel.cases.filter(c=>c.gold==='GEEN').length, 3);
  assert(panel.cases.every(c => c.options.every(id=>id in panel.questions) && (c.gold==='GEEN' || c.options.includes(c.gold))));
});
test('zelfde vraag-ID’s in beide volgordes; prompts krijgen geen verwachtingsveld', () => {
  for (const c of panel.cases) {
    const [a,b] = layouts(c.options);
    assert.deepEqual([...a].sort(), [...b].sort());
    assert(a.every((id,i)=>b[i]!==id));
    const input=prompt(c.label,a,panel.questions);
    assert.deepEqual(Object.keys(input),['system','user']);
    assert(!input.user.includes('gold'));
  }
});
test('uitvoer bevat alleen een toegestane ID of GEEN', () => {
  const [c] = panel.cases;
  assert.equal(parse(c.gold+'\n', c.options), c.gold);
  assert.equal(parse('Antwoord: '+c.gold, c.options), null);
  assert.equal(parse(c.gold+' GEEN', c.options), null);
  assert.equal(parse('STROOM',c.options),null);
  assert.equal(parse('GEEN',c.options),'GEEN');
});
test('losse antwoorden, stabiele gevallen, missers en ongeldig apart', () => {
  const ideal=panel.cases.flatMap(c=>[0,1].map(layout=>({id:c.id,layout,text:c.gold})));
  assert.equal(score(panel,ideal).both,12);
  ideal.find(x=>x.id==='siroop-b'&&x.layout===0).text='SMAAK';
  ideal.find(x=>x.id==='lamp-b'&&x.layout===0).text='geen';
  const s=score(panel,ideal);
  assert.equal(s.exact,22);
  assert.equal(s.both,10);
  assert.equal(s.falseSelect,1);
  assert.equal(s.invalid,1);
  assert.throws(()=>score(panel,ideal.slice(1)),/Onvolledige/);
  assert.throws(()=>score(panel,[...ideal,ideal[0]]),/Dubbele/);
});
test('referentieregels: geen scorewinst door volgorde', () => {
  const s=score(panel,baseline());
  assert.equal(s.stable,12);
  assert.equal(s.invalid,0);
  assert.equal(s.abstentionCases,6);
  assert.equal(s.exact,16);
  assert.equal(s.both,8);
  assert.equal(s.falseSelect,0);
});
if (process.env.PRINT_BASELINE === '1') console.log(JSON.stringify(score(panel,baseline()),null,2));

test('uitvoergrammatica staat alleen de aangeboden ID’s en GEEN toe', () => {
  const [a,b]=layouts(['BUITEN','REINIGEN','WAS']);
  assert.equal(grammarFor(a), 'root ::= "BUITEN" | "GEEN" | "REINIGEN" | "WAS"');
  assert.equal(grammarFor(a), grammarFor(b));
  assert.throws(()=>grammarFor(['BUITEN','GEEN','WAS']),/verschillende/);
  assert.throws(()=>grammarFor(['BUITEN','" | .*','WAS']),/bekende/);
});
