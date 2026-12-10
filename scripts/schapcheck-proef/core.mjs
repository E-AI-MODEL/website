const MONEY = /(?:€[ \t]*\d{1,5}(?:[.,]\d{2}|,-)?|\b\d{1,5}(?:[.,]\d{2}|,-)[ \t]*€?)/g;
const PER_UNIT = /(?:\/|per\s+)(?:\s*)(?:\d+\s*)?(?:kg|gram|g|liter|ltr|l|ml|cl|stuks?|stuk|fles)\b|(?:prijs\s+per|kiloprijs|literprijs)\b/i;
const ACTION = /\b(?:actie|aanbieding|bonus|voordeel(?:actie)?|combin(?:eer|atie)|gratis|korting|mix|multibuy)\b|\b\d+\s*\+\s*\d+|\b\d+\s+voor\b|\b\d+e\s+(?:halve\s+prijs|gratis)\b|%/i;
const CARD = /\b(?:bonuskaart|bonuspas|klantenkaart|klantenpas|voordeelpas|jumbo\s+extra.s|lidl\s+plus|pluskaart|pluspas)\b/i;
const UNSUPPORTED = /\b(?:mix|combin(?:eer|atie)|diverse\s+soorten|minimaal|maximaal|vanaf|geldig|t\/m|alleen\s+online|persoonlijk|coupon|voucher|leden|lidmaatschap|registratie|activatie|activeren|gratis|korting|statiegeld|zonder\s+(?:kaart|pas|bonuskaart))\b|\d+\s*%|\b\d+\s*\+\s*\d+/i;
const BUNDLE = /\b([2-9]|[1-9]\d)\s+(?:stuks?\s+)?voor\s+(€?\s*\d{1,5}(?:[.,]\d{2}|,-)?\s*€?)(?![\d.,])/i;
const NORMAL = (unit) => ({kg:['g',1000],kilo:['g',1000],g:['g',1],gram:['g',1],l:['ml',1000],ltr:['ml',1000],liter:['ml',1000],ml:['ml',1],milliliter:['ml',1],cl:['ml',10]})[unit];

function cents(token) {
  const match=token.trim().replace(/€/g,'').trim().match(/^(\d{1,5})(?:[,.](\d{2}|-))?$/);
  return match ? Number(match[1])*100 + Number(match[2]==='-'?0:match[2]??0) : null;
}

function moneyIn(line) {
  return [...line.matchAll(MONEY)].filter(m => {
    const before=line.slice(0,m.index), after=line.slice(m.index+m[0].length);
    if (/[\d.,€]$/.test(before) || /^(?:[.,]\d|\d)/.test(after)) return false;
    if (/^\s*(?:\/|per\b|kg\b|kilo\b|gram\b|g\b|liter\b|ltr\b|l\b|milliliter\b|ml\b|cl\b|%)/i.test(after)) return false;
    if (/(?:prijs\s+per\s+(?:kg|liter)|kiloprijs|literprijs)\s*:?\s*$/i.test(before)) return false;
    if (!m[0].includes('€') && !/^(?:\s*(?:stuks?prijs|normaal|prijs)\s*:?\s*)?$/i.test(before) && !/^(?:\s*[|;]\s*)?$/.test(before)) return false;
    return !/^\s*[.,]\s*$/.test(after);
  }).map(m => cents(m[0])).filter(n => n !== null);
}

function quantities(lines) {
  const out=[];
  const measurement = /\b(?:(\d{1,3})\s*[x×]\s*)?(\d{1,6}(?:[,.]\d{1,3})?)\s*(kg|kilo|milliliter|ml|cl|gram|g|liter|ltr|l)\b/gi;
  for (const line of lines) for (const m of line.matchAll(measurement)) {
    const before=line.slice(0,m.index);
    if (/[€.,\d]$/.test(before) || /(?:\/|\bper|\bprijs\s+per)\s*$/i.test(before)) continue;
    const [unit,factor]=NORMAL(m[3].toLowerCase());
    const [integer,fraction='']=m[2].split(/[,.]/);
    const denominator=10**fraction.length;
    const numerator=Number(integer)*denominator+Number(fraction);
    const amount=Number(m[1]??1)*numerator*factor/denominator;
    if(amount>0 && Number.isSafeInteger(amount)) out.push({quantity:amount,unit});
  }
  return [...new Map(out.map(x=>[x.unit+':'+x.quantity,x])).values()];
}

export function parseTag(text) {
  const source=String(text ?? '').normalize('NFKC').replaceAll('\u00a0',' ').slice(0,2000);
  const lines=source.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  const promoSignal=lines.some(line=>ACTION.test(line)||CARD.test(line)||UNSUPPORTED.test(line));
  const offerLines=lines.filter(line=>BUNDLE.test(line));
  const offers=offerLines.map(line=> {
    const match=line.match(BUNDLE);
    const remainder=line.replace(BUNDLE,'').replace(CARD,'').replace(/\b(?:alleen|met|uw|je|de|actie|aanbieding|bonus|voordeel|prijs)\b/gi,'').replace(/[\s\-:;!?|]/g,'');
    return {count:Number(match[1]), cents:remainder ? null : cents(match[2]), cardRequired:CARD.test(source)};
  });
  const unsupported=lines.some(line=>UNSUPPORTED.test(line)||/\b(?:alleen|mits|exclusief|enkel|met)\s+(?:bij|via|op|een|app|code|voorwaarden|leden)\b/i.test(line)) ||
    (/\bbonus\b/i.test(source) && !CARD.test(source));
  const loneAction=lines.some(line=>ACTION.test(line)&&!BUNDLE.test(line)&&/\d|%/.test(line));
  const promo=offers.length===1 && offers[0].cents!==null && offers[0].cents>0 && !unsupported && !loneAction ? offers[0] : null;
  const priceCandidates=[];
  for(const line of lines) {
    if(BUNDLE.test(line) || ACTION.test(line) || CARD.test(line) || UNSUPPORTED.test(line)) continue;
    const prices=moneyIn(line);
    if (PER_UNIT.test(line) && prices.length===1 && /^(?:prijs\s+)?per\s+|^kiloprijs\b|^literprijs\b/i.test(line)) continue;
    priceCandidates.push(...prices);
  }
  const unique=[...new Set(priceCandidates)];
  const sizes=quantities(lines);
  const issues=[];
  if(unique.length!==1||unique[0]<=0) issues.push('price');
  if(sizes.length!==1) issues.push('quantity');
  if(promoSignal&&!promo) issues.push('promo');
  return {priceCents: unique.length===1&&unique[0]>0?unique[0]:null,
    quantity:sizes.length===1?sizes[0].quantity:null, unit:sizes.length===1?sizes[0].unit:null,promo,issues};
}

function total(tag, count, card) {
  if(!tag || !Number.isSafeInteger(tag.priceCents) || tag.priceCents <= 0 ||
    tag.issues?.includes('price') || tag.issues?.includes('promo')) return null;
  const normal=tag.priceCents*count, promo=tag.promo;
  if (!promo || (promo.cardRequired && card===false) || count<promo.count) return normal;
  if (promo.cardRequired && card!==true) return null;
  if (!Number.isSafeInteger(promo.count)||promo.count<2||!Number.isSafeInteger(promo.cents)||promo.cents<=0) return null;
  // Only one promotional bundle is asserted by a tag; repeat caps are not inferred.
  if(count>promo.count) return null;
  return Math.min(normal,promo.cents);
}

export function compare(a,b,{count=1,card=false,basis='total'}={}) {
  if (!Number.isSafeInteger(count) || count<1 || count>99 || !['total','unit'].includes(basis)) return null;
  const ca=total(a,count,card), cb=total(b,count,card);
  if(ca===null || cb===null) return null;
  const winner=(x,y)=>x===y?'tie':x<y?'a':'b';
  if(basis==='total') return {a:ca,b:cb,winner:winner(ca,cb),unit:'total'};
  if(!a.unit || a.unit!==b.unit || !['g','ml'].includes(a.unit) || !Number.isSafeInteger(a.quantity) || !Number.isSafeInteger(b.quantity) || a.quantity<=0 || b.quantity<=0) return null;
  const left=BigInt(ca)*BigInt(b.quantity), right=BigInt(cb)*BigInt(a.quantity);
  return {a:Math.round(1000*ca/(a.quantity*count)),b:Math.round(1000*cb/(b.quantity*count)),winner:winner(left,right),unit:a.unit==='g'?'kg':'l'};
}
