import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCase, designText, examples, missingContext, parseSuggestion} from '../assets/lescheck/core.mjs';
import validate from '../assets/lescheck/case-schema.generated.mjs';

test('alle openbare voorbeelden leveren een geldige EAI-kandidaatcasus', () => {
  for (const {input, output} of Object.values(examples)) {
    const {caseData, missing} = buildCase(input, output, {reviewed: true});
    assert.deepEqual(missing, []);
    assert.equal(validate(caseData), true, JSON.stringify(validate.errors));
    assert.equal(caseData.claim_type, 'none');
    assert.equal(caseData.evidence_items, undefined);
    assert.equal(caseData.actors[0].core_actions[0].status, 'candidate');
    assert.equal(caseData.extensions[0].data.planned_independent_demonstration, output.evidence);
    assert.equal(caseData.extensions[0].data.editor_reviewed_draft, true);
    assert.match(caseData.unknowns.join(' '), /nog niet uitgevoerd/);
  }
});
test('dezelfde taalcorrectie verschilt in betekenis bij een ander leerdoel', () => {
  assert.equal(examples.taalDoel.input.ai, examples.taalGrammatica.input.ai);
  assert.equal(examples.taalDoel.input.phase, examples.taalGrammatica.input.phase);
  assert.notEqual(examples.taalDoel.input.goal, examples.taalGrammatica.input.goal);
  assert.equal(examples.taalDoel.output.boundary, 'support');
  assert.equal(examples.taalGrammatica.output.boundary, 'overlap');
});
test('vage AI-inzet of onbekende fase leidt niet tot uitgeschreven casus', () => {
  const unknown = {lesson:'Een werkstuk', goal:'', phase:'onbekend', ai:'AI helpt'};
  assert.deepEqual(missingContext(unknown), ['goal', 'phase', 'ai']);
  assert.deepEqual(buildCase(unknown, {}).missing, ['goal', 'phase', 'ai', 'core']);
  assert.equal(buildCase(unknown, {}).caseData, null);
});
test('onbekende overlap en ontbrekende demonstratie worden niet opgewaardeerd', () => {
  const {caseData} = buildCase(examples.bron.input, {core:'Zelf bronnen vergelijken'});
  assert.equal(validate(caseData), true, JSON.stringify(validate.errors));
  assert.equal(caseData.extensions[0].data.overlap_judgement, 'unknown');
  assert.equal(caseData.extensions[0].data.editor_reviewed_draft, false);
  assert.equal(caseData.extensions[0].data.planned_independent_demonstration, null);
  assert.equal(caseData.unknowns.length, 2);
});
test('casusschema wijst een gewijzigde standaardversie of ontbrekend anker af', () => {
  const {caseData} = buildCase(examples.oefen.input, examples.oefen.output);
  assert.equal(validate({...caseData,standard_version:'0.6'}), false);
  assert.equal(validate({...caseData,process_positions:[]}), false);
  assert.equal(validate({...caseData,actors:[{...caseData.actors[0],actor:'teacher_professional'}]}), false);
});
test('modeltekst blijft data, onverwachte velden en sturende labels worden niet verwerkt', () => {
  const done = parseSuggestion(JSON.stringify({core:'Zelf afwegen',reason:'Afwegen is het doel',boundary:'approved',html:'<script>run()</script>'}));
  assert.equal(done.boundary,'unknown');
  assert.equal(Object.hasOwn(done,'html'),false);
  assert.throws(() => parseSuggestion('onbruikbare modeltekst'));
  assert.throws(() => parseSuggestion('{"reason":"Ik heb iets ingevuld"}'));
});

test('leesbare lesversie houdt geplande demonstratie los van waargenomen bewijs', () => {
  const {caseData} = buildCase(examples.taalGrammatica.input, examples.taalGrammatica.output);
  const txt = designText(caseData);
  assert.match(txt,/Concept; inhoud nog niet bekeken/);
  assert.match(txt,/Mogelijke overname/);
  assert(txt.includes(examples.taalGrammatica.output.evidence));
  assert.match(txt,/geen waargenomen bewijs/);
});
