export const standardCommit = 'c5bdfa7e3700bbb1b72bb458cfc7379a83b6b794';
export const inputKeys = Object.freeze(['lesson', 'goal', 'phase', 'ai']);
export const suggestionKeys = Object.freeze(['core', 'contribution', 'boundary', 'reason', 'alternative', 'evidence']);
const values = new Set(['overlap', 'support', 'none', 'unknown']);
const limits = { lesson: 1600, goal: 520, phase: 120, ai: 650 };
const clean = value => typeof value === 'string' ? value.trim() : '';

export function inputs(value = {}) {
  return Object.fromEntries(inputKeys.map(key => [key, clean(value[key]).slice(0, limits[key])]));
}

export function missingContext(value) {
  const curr = inputs(value);
  return inputKeys.filter(key => !curr[key] ||
    /^(?:(?:ai|chatgpt|copilot)\s+(?:helpt|ondersteunt)(?:\s+de\s+leerling)?[.!]?|n\.?v\.?t\.?|onbekend|nog niet duidelijk|weet ik niet)$/iu.test(curr[key]));
}

export function parseSuggestion(text) {
  // A local model's output remains text and cannot add or apply actions.
  const source = clean(text).replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  if (!source || source.length > 20000) throw new Error('Geen bruikbaar modelvoorstel.');
  let obj;
  try { obj = JSON.parse(source); } catch { throw new Error('Het model leverde geen bruikbaar formulier op.'); }
  if (!obj || Array.isArray(obj) || typeof obj !== 'object') throw new Error('Ongeldige voorstelstructuur.');
  const proposal = Object.fromEntries(suggestionKeys.map(key => [key, clean(obj[key]).slice(0, 700)]));
  if (!values.has(proposal.boundary)) proposal.boundary = 'unknown';
  if (!proposal.core || !proposal.reason) throw new Error('De leerstap of toelichting ontbreekt in het voorstel.');
  return proposal;
}

export function buildCase(value, decision, { reviewed = false } = {}) {
  const form = inputs(value);
  const review = Object.fromEntries(suggestionKeys.map(key => [key, clean(decision[key]).slice(0, 700)]));
  const missing = missingContext(form);
  if (!review.core) missing.push('core');
  if (missing.length) return { caseData: null, missing };
  const unknowns = [];
  if (!values.has(review.boundary) || review.boundary === 'unknown') unknowns.push('Of AI een deel van de kernhandeling overneemt is niet vastgesteld.');
  if (!review.evidence) unknowns.push('Er is nog geen onafhankelijke demonstratie ontworpen.');
  else unknowns.push('De geplande demonstratie is nog niet uitgevoerd of waargenomen.');
  const caseData = {
    id: 'lescheck-ontwerp',
    standard_version: '0.5.0-candidate',
    context: form.lesson,
    goal: form.goal,
    process_positions: [{ id: 'lesfase', label: form.phase, primary: true }],
    primary_process_position: 'lesfase',
    actors: [{ actor: 'learner', core_actions: [{
      id: 'leerstap', label: review.core, status: 'candidate',
      action_kind: 'core_learning_action', process_position_refs: ['lesfase']
    }] }],
    // This is a draft about intended behaviour, not a mastery claim.
    claim_type: 'none',
    unknowns,
    extensions: [{
      namespace: 'https://eaimodel.nl/tools/lescheck/',
      version: '1',
      data: {
        intended_ai_role: form.ai,
        proposed_ai_contribution: review.contribution || null,
        overlap_judgement: values.has(review.boundary) ? review.boundary : 'unknown',
        rationale: review.reason || null,
        design_alternative: review.alternative || null,
        planned_independent_demonstration: review.evidence || null,
        editor_reviewed_draft: Boolean(reviewed)
      }
    }]
  };
  return { caseData, missing };
}

export function designText(caseData) {
  const editor = caseData.extensions[0].data;
  const boundaryText = {overlap:'Mogelijke overname',support:'De leerling zet de stap zelf',none:'Geen AI in deze fase',unknown:'Nog niet duidelijk'};
  return [
    'EAI Lescheck · Lesontwerp',
    editor.editor_reviewed_draft ? 'Inhoud bekeken door de opsteller.' : 'Concept; inhoud nog niet bekeken.',
    '',
    'Opdracht: ' + caseData.context,
    'Leerdoel: ' + caseData.goal,
    'Fase: ' + caseData.process_positions[0].label,
    'Kernhandeling van de leerling: ' + caseData.actors[0].core_actions[0].label,
    'Beoogde AI-bijdrage: ' + editor.intended_ai_role,
    'Wat AI uit handen neemt: ' + (editor.proposed_ai_contribution || 'Nog onbekend.'),
    'Afweging: ' + boundaryText[editor.overlap_judgement],
    'Toelichting: ' + (editor.rationale || 'Nog in te vullen.'),
    'Aanpassing of behoud: ' + (editor.design_alternative || 'Nog in te vullen.'),
    'Geplande demonstratie zonder dezelfde AI-hulp: ' + (editor.planned_independent_demonstration || 'Nog in te vullen.'),
    '',
    'Dit is een lesontwerp. Een geplande demonstratie is geen waargenomen bewijs.',
    ''
  ].join('\n');
}

export const examples = Object.freeze({
  bron: {
    input: {
      lesson: 'Geschiedenis, 5 vwo. Leerlingen lezen twee bronnen over een staking. Ze vergelijken de invalshoeken en onderbouwen hun oordeel. AI zet vóór de opdracht de verschillen al voor hen op een rij.',
      goal: 'Zelf betekenisvolle verschillen tussen twee bronnen vinden en met tekstpassages onderbouwen.',
      phase: 'Zelfstandig toepassen',
      ai: 'AI vergelijkt de twee bronnen en levert vooraf een lijst met de belangrijkste verschillen.'
    },
    output: {
      core: 'De leerling kiest zelf relevante tekstpassages, leidt daar verschillen uit af en verantwoordt die.',
      contribution: 'AI selecteert en benoemt vooraf de verschillen die de leerling zelf moet vinden.',
      boundary: 'overlap',
      reason: 'De vergelijking is hier geen voorbereiding: zij is het leerdoel. Wie de AI-lijst gebruikt, hoeft die afweging niet meer zelf te maken.',
      alternative: 'Laat de leerling eerst passages kiezen en twee verschillen opschrijven. AI vraagt daarna om onderbouwing bij één verschil zonder een nieuw verschil voor te zeggen.',
      evidence: 'Geef twee nieuwe bronnen zonder AI. Laat de leerling minstens één betekenisvol verschil aanwijzen en met een passage uit beide bronnen onderbouwen.'
    }
  },
  oefen: {
    input: {
      lesson: 'Wiskunde. Na een eigen poging om een lineaire vergelijking op te lossen mag de leerling feedback op de aanpak vragen.',
      goal: 'Zelf een geldige volgende bewerking kiezen en uitleggen waarom beide kanten gelijk blijven.',
      phase: 'Begeleid oefenen na een eigen poging',
      ai: 'AI vraagt bij een fout: welke eigenschap moet je aan beide kanten behouden? AI noemt niet welke bewerking volgt en geeft geen uitwerking.'
    },
    output: {
      core: 'De leerling kiest zelf een geldige volgende bewerking en onderbouwt waarom die aan beide kanten mag.',
      contribution: 'AI wijst met een vraag op het behoud van gelijkheid zonder de bewerking te kiezen.',
      boundary: 'support',
      reason: 'Deze vraag kan ondersteunen zolang het antwoord de essentiële bewerking niet alsnog weggeeft. Dat geldt voor deze fase, niet als bewijs van zelfstandigheid.',
      alternative: 'Behoud deze vraag na de eigen poging. Als de voorkennis ontbreekt, geef apart instructie en geef daarna een andere opgave.',
      evidence: 'Geef zonder hint een nieuwe lineaire vergelijking en laat de leerling de gekozen bewerking en de reden noteren.'
    }
  },
  taalDoel: {
    input: {
      lesson: 'Engels. De leerling schrijft zelf een formele e-mail en gebruikt daarna een taalchecker bij de revisie.',
      goal: 'Een formele e-mail zelfstandig opbouwen en het register afstemmen op de ontvanger.',
      phase: 'Revisie na eigen eerste versie',
      ai: 'AI corrigeert spelling en grammatica in de eigen tekst.'
    },
    output: {
      core: 'De leerling kiest zelfstandig structuur, aanspreekvorm en register voor de ontvanger.',
      contribution: 'AI corrigeert spelling en grammatica; of daarbij het register of de opbouw verandert moet de docent controleren.',
      boundary: 'support',
      reason: 'Deze correctie kan ondersteunen als zij de opbouw en het register werkelijk ongemoeid laat. Een herschrijving die die keuzes maakt, zou wel aan het doel raken.',
      alternative: 'Vergelijk origineel en correcties. Laat AI geen zinnen verplaatsen of toon herschrijven.',
      evidence: 'Laat de leerling voor een andere ontvanger zonder tool een nieuwe formele e-mail structureren en de toonkeuze toelichten.'
    }
  },
  taalGrammatica: {
    input: {
      lesson: 'Engels. De leerling schrijft zelf een formele e-mail en gebruikt daarna een taalchecker bij de revisie.',
      goal: 'In een eigen e-mail zelfstandig grammaticale fouten vinden en verbeteren.',
      phase: 'Revisie na eigen eerste versie',
      ai: 'AI corrigeert spelling en grammatica in de eigen tekst.'
    },
    output: {
      core: 'De leerling vindt zelf een grammaticale fout, kiest een verbetering en motiveert de verandering.',
      contribution: 'AI corrigeert de grammatica en neemt daarmee het vinden en verbeteren mogelijk over.',
      boundary: 'overlap',
      reason: 'Dezelfde AI-handeling raakt nu wel direct aan het doel: zelfstandig grammatica toepassen.',
      alternative: 'Laat de leerling eerst zelf reviseren. Wil je daarna nog ondersteunen, laat AI hooguit een verdachte plek markeren en niet zeggen wat er moet staan.',
      evidence: 'Laat de leerling in een andere eigen tekst zonder taalchecker een grammaticale fout opsporen, verbeteren en toelichten.'
    }
  }
});
