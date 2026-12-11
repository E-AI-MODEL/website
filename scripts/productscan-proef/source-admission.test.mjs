import test from 'node:test';
import assert from 'node:assert/strict';
import {checkSourceAdmission} from './source-admission.mjs';
const gen=()=>({market:'NL',category:'wasmiddel',gtin:'02012345678903',label:'Fictief Kleur',
  pack:{kind:'physically-observed',market:'NL',gtin:'2012345678903',variant:'Fictief Kleur',observedOn:'2026-12-10',evidenceSha256:'a'.repeat(64),formulaRef:'fixture-1'},
  source:{market:'NL',gtin:'02012345678903',variant:'Fictief Kleur',snapshotSha256:'b'.repeat(64),formulaRef:'fixture-1',url:'https://manufacturer.example/bron'},
  review:{on:'2026-12-11',until:'2027-01-03',outcome:'approved',evidenceId:'review-1'},
  sections:[
    {id:'veiligheid',reference:'fixture-safety',basis:'formula',formulaLinkEvidenceId:'formula-match',match:'label-and-source',reuse:'approved-summary',reuseEvidenceId:'reuse-1'},
    {id:'kleurwas',reference:'fixture-colour',basis:'variant',match:'label-and-source',reuse:'approved-summary',reuseEvidenceId:'reuse-2'},
  ]});
const opts={today:'2026-12-11',allowedHosts:['manufacturer.example']};
test('synthetisch: exacte code, versie, bron en individuele hergebruikbewijzen',()=>{
  assert.deepEqual(checkSourceAdmission(gen(),opts),{eligible:true,reasons:[]});
});
for(const [name,mutate,why] of [
  ['webpagina vervangt geen fysieke waarneming',r=>delete r.pack,'verpakking'],
  ['andere markt',r=>{r.pack.market='EE';},'verpakking'],
  ['ander etiket',r=>{r.pack.variant='Fictief Wit';},'verpakking'],
  ['andere bronvariant',r=>{r.source.variant='Fictief Wit';},'fabrikantbron'],
  ['zelfde GTIN maar andere receptuur',r=>{r.source.formulaRef='fixture-2';},'formule'],
  ['website noemt receptuur, fysiek bewijs ontbreekt',r=>delete r.pack.formulaRef,'formule'],
  ['formulebewijs ontbreekt',r=>delete r.sections[0].formulaLinkEvidenceId,'formule'],
  ['bestaande veiligheidspoort',r=>{r.sections.shift();},'antwoordset'],
  ['veiligheid zonder versie',r=>{r.sections[0].basis='variant';},'veiligheidsbewijs'],
  ['geen toestemming voor hergebruik',r=>delete r.sections[1].reuseEvidenceId,'antwoordbewijs'],
  ['review verlopen',r=>{r.review.until=opts.today;},'bronreview'],
  ['onmogelijke datum',r=>{r.review.until='2027-02-31';},'bronreview'],
  ['niet gekozen bronhost',r=>{r.source.url='https://other.example/bron';},'fabrikantbron'],
]){
  test(name,()=>{const r=gen();mutate(r);const s=checkSourceAdmission(r,opts);assert.equal(s.eligible,false);assert.ok(s.reasons.includes(why));});
}
test('onvolledige record faalt gesloten',()=>assert.equal(checkSourceAdmission(null,opts).eligible,false));
