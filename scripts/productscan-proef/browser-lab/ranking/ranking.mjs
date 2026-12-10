export const NONE = 'GEEN';

const patterns = {
  ONDERGROND: /\b(parket|planken|hout|tegels|glas|metaal)\b/i,
  VERDUNNEN: /\b(verdun\w*|meng\w*|aanleng\w*)\b/i,
  BUITEN: /\b(buiten|binnenruimte\w*|terras|tuin)\b/i,
  BELASTING: /\b(kilo\w*|kg|draagkracht)\b/i,
  SMAAK: /\b(zoet\w*|zuur\w*|smaak\w*)\b/i,
  BEWAREN: /\b(koelkast|gekoeld|bewaar\w*|na openen)\b/i,
  FORMAAT: /\b(mm|cm|inch|aansluiting\w*|formaat)\b/i,
  STROOM: /\b(batterij\w*|netstroom|usb|oplad\w*)\b/i,
  MAALSTAND: /\b(maalgraad|maalstand\w*|fijnmal\w*|grofmal\w*)\b/i,
  REINIGEN: /\b(reinig\w*|schoonmak\w*|afwas\w*)\b/i,
  WAS: /\b(wasbaar|wasmachine|handwas|wassen)\b/i,
  DROGEN: /\b(wasdroger|droger|drogen)\b/i,
};

export function rules(label, options) {
  const found = options.filter(id => patterns[id]?.test(label));
  return found.length === 1 ? found[0] : NONE;
}

export function layouts(options) {
  if (options.length !== 3 || new Set(options).size !== 3 || options.includes(NONE))
    throw new Error('Verwacht drie unieke vraag-ID’s');
  return [options.slice(), [options[2], options[0], options[1]]];
}

export function prompt(label, options, questions) {
  const system = 'Kies exact één vraag-ID: welke vraag kan direct uit de tekst worden beantwoord? Kies GEEN als geen van de vragen wordt beantwoord. Geef alleen de ID.';
  const user = ['Producttekst: ' + JSON.stringify(label), ...options.map(id => id + ': ' + questions[id]), NONE + ': geen van deze vragen'].join('\n');
  return {system, user};
}

export function parse(text, options) {
  if (typeof text !== 'string') return null;
  const id = text.trim();
  return id === NONE || options.includes(id) ? id : null;
}

export function score(panel, results) {
  const seen = new Map();
  for (const result of results) {
    if (!panel.cases.some(x => x.id === result.id)) throw new Error('Onbekend geval');
    if (![0, 1].includes(result.layout)) throw new Error('Onbekende volgorde');
    const key = result.id + ':' + result.layout;
    if (seen.has(key)) throw new Error('Dubbele meting');
    seen.set(key, result.text);
  }
  let exact = 0, both = 0, stable = 0, invalid = 0, falseSelect = 0, abstentionCases = 0;
  const byFamily = {};
  for (const c of panel.cases) {
    const pair = layouts(c.options).map((opts, i) => {
      const key = c.id + ':' + i;
      if (!seen.has(key)) throw new Error('Onvolledige meting: ' + key);
      return parse(seen.get(key), opts);
    });
    exact += pair.filter(r => r === c.gold).length;
    invalid += pair.filter(r => r === null).length;
    if (c.gold === NONE) {
      abstentionCases += 2;
      falseSelect += pair.filter(r => r !== NONE && r !== null).length;
    }
    const clean = pair.every(r => r === c.gold);
    both += Number(clean);
    stable += Number(pair[0] !== null && pair[0] === pair[1]);
    (byFamily[c.family] ??= []).push({id:c.id, expected:c.gold, actual:pair, both:clean});
  }
  return {exact, answers:panel.cases.length * 2, both, stable, cases:panel.cases.length, invalid, falseSelect, abstentionCases, byFamily};
}

// Gelijke grammatica voor beide volgordes; de keuze moet uit de tekst komen.
export function grammarFor(options) {
  const values = [...options, NONE].sort();
  if (values.length !== 4 || new Set(values).size !== values.length || !values.every(id => /^[A-Z_]{1,24}$/.test(id)))
    throw new Error('Gebruik vier verschillende, bekende vraag-ID’s');
  return 'root ::= ' + values.map(value => JSON.stringify(value)).join(' | ');
}
