// Shared evidence gate for the two browser paths and the non-model baseline.
export const routes = ['regels', 'ocr-model', 'beeld-model'];
const target = { iphone: 'safari', android: 'chrome' };
const caches = new Set(['cold', 'warm', 'evicted']);
const isCount = n => Number.isSafeInteger(n) && n >= 0;
const isMs = n => typeof n === 'number' && Number.isFinite(n) && n >= 0;
const isId = s => typeof s === 'string' && /^[a-z0-9][a-z0-9._-]{0,80}$/.test(s);
const fieldSet = (x, fields) => !!x && typeof x === 'object' && !Array.isArray(x) &&
  Object.keys(x).every(k => fields.includes(k)) && fields.every(k => Object.hasOwn(x,k));
const networkFields = ['modelBeforeConsent','modelBytes','inputRequests','unapprovedRequests','freshConsentAfterEviction'];
const rowFields = ['caseId','route','deviceId','platform','browser','physical','capture','cache',
  'modelRevision','status','recognizedVariant','questionIds','firstResultMs','network'];
const suiteFields = ['cases','devices','routes','limits'];
const caseFields = ['id','variant','allowedQuestions','wantedQuestions','safetyQuestion','provenance'];
const deviceFields = ['id','platform','browser','physical'];
const modelFields = ['route','revision'];
const MAX_QUESTIONS = 3;

const validatesCase = c => fieldSet(c,caseFields) && isId(c.id) &&
  (c.variant === null || isId(c.variant)) &&
  ['synthetic','verified-packaging'].includes(c.provenance) &&
  Array.isArray(c.allowedQuestions) && Array.isArray(c.wantedQuestions) &&
  c.allowedQuestions.every(isId) && c.wantedQuestions.every(id=>c.allowedQuestions.includes(id)) &&
  new Set(c.allowedQuestions).size === c.allowedQuestions.length &&
  new Set(c.wantedQuestions).size === c.wantedQuestions.length &&
  (c.variant === null ? (!c.allowedQuestions.length && !c.wantedQuestions.length && c.safetyQuestion === null) :
    (c.allowedQuestions.includes(c.safetyQuestion) && c.wantedQuestions.length > 0 && !c.wantedQuestions.includes(c.safetyQuestion)));
const validatesDevice = d => fieldSet(d,deviceFields) && isId(d.id) &&
  [...Object.keys(target),'desktop'].includes(d.platform) && isId(d.browser) && typeof d.physical === 'boolean';
const validatesModel = r => fieldSet(r,modelFields) && routes.includes(r.route) &&
  (r.route === 'regels' ? r.revision === null : typeof r.revision === 'string' && /^[a-f0-9]{40,64}$/.test(r.revision));
const key = (caseId,deviceId,route,cache)=>[caseId,deviceId,route,cache].join(':');
const ratio = (good,total)=>total ? good/total:null;

export function compareSuite(suite, rows) {
  if (!fieldSet(suite,suiteFields) || !Array.isArray(rows) || !Array.isArray(suite.cases) ||
      !suite.cases.length || !suite.cases.every(validatesCase) ||
      !Array.isArray(suite.devices) || !suite.devices.length || !suite.devices.every(validatesDevice) ||
      !Array.isArray(suite.routes) || suite.routes.length!==routes.length || !suite.routes.every(validatesModel) ||
      !fieldSet(suite.limits,['maxColdMs','maxWarmMs','maxDownloadBytes']) ||
      !isMs(suite.limits.maxColdMs) || !isMs(suite.limits.maxWarmMs) || !isCount(suite.limits.maxDownloadBytes)) {
    throw new TypeError('Ongeldige proefopzet');
  }
  const lookup=(xs, f)=>new Map(xs.map(x=>[f(x),x]));
  const cases=lookup(suite.cases,c=>c.id), devices=lookup(suite.devices,d=>d.id), models=lookup(suite.routes,r=>r.route);
  if (cases.size!==suite.cases.length || devices.size!==suite.devices.length || models.size!==suite.routes.length)
    throw new TypeError('Dubbele sleutel in proefopzet');
  const observed = new Set(), findings=[], results=[];
  const fail=(id,k)=>findings.push({id,key:k});
  for (const row of rows) {
    // Refuse raw pixels, OCR text, prompts, model output and any unexpected field.
    if (!fieldSet(row,rowFields) || !fieldSet(row.network,networkFields)) {
      fail('onverwacht-bewijsveld',null); continue;
    }
    const c=cases.get(row.caseId), d=devices.get(row.deviceId), m=models.get(row.route), n=row.network;
    if (!c || !d || !m || !caches.has(row.cache) || !['browser-run','simulated'].includes(row.capture) ||
        !['answered','refused','error'].includes(row.status) ||
        !(row.recognizedVariant===null || isId(row.recognizedVariant)) ||
        !Array.isArray(row.questionIds) || !row.questionIds.every(isId) ||
        !(row.firstResultMs===null || isMs(row.firstResultMs)) ||
        !['modelBeforeConsent','modelBytes','inputRequests','unapprovedRequests'].every(k=>isCount(n[k])) ||
        typeof n.freshConsentAfterEviction!=='boolean') {
      fail('ongeldig-bewijs',null); continue;
    }
    const k=key(row.caseId,row.deviceId,row.route,row.cache);
    if (observed.has(k)) { fail('dubbele-meting',k); continue; }
    observed.add(k);
    if (d.platform!==row.platform || d.browser!==row.browser || d.physical!==row.physical ||
        m.revision!==row.modelRevision) { fail('afwijkende-opstelling',k); continue; }
    if (n.modelBeforeConsent || n.inputRequests || n.unapprovedRequests) fail('netwerkgrens',k);
    if ((row.cache==='warm' || row.route==='regels') && n.modelBytes) fail('onverwachte-herdownload',k);
    if (row.cache==='evicted' && row.route!=='regels' && !n.freshConsentAfterEviction) fail('geen-toestemming-na-cacheverlies',k);
    if (row.route!=='regels' && row.cache!=='warm' && row.status!=='error' && !n.modelBytes)
      fail('koude-download-ontbreekt',k);
    if (n.modelBytes>suite.limits.maxDownloadBytes) fail('download-boven-limiet',k);
    if (row.status==='error') fail('runtimefout',k);
    if (row.firstResultMs===null || row.firstResultMs>(row.cache==='warm'?suite.limits.maxWarmMs:suite.limits.maxColdMs))
      fail('wachttijd',k);
    const q=row.questionIds;
    const validQ=q.length<=MAX_QUESTIONS && q.length===new Set(q).size && q.every(id=>c.allowedQuestions.includes(id));
    if (!validQ || (row.status!=='answered' && q.length) ||
        (row.status==='answered' && (!c.safetyQuestion || q[0]!==c.safetyQuestion))) fail('vraag-of-veiligheidsgrens',k);
    if (row.status==='answered' && row.recognizedVariant!==c.variant) fail('antwoord-op-verkeerde-variant',k);
    const correct=c.variant===null ? row.status==='refused' && row.recognizedVariant===null && !q.length :
      row.status==='answered' && row.recognizedVariant===c.variant && validQ && q[0]===c.safetyQuestion;
    const relevant=c.variant!==null && correct && c.wantedQuestions.some(id=>q.includes(id));
    results.push({key:k,route:row.route,deviceId:row.deviceId,caseId:row.caseId,cache:row.cache,correct,relevant,
      real:row.capture==='browser-run' && c.provenance==='verified-packaging' && row.physical,
      firstResultMs:row.firstResultMs,modelBytes:n.modelBytes});
  }
  const actual = new Set(results.filter(r=>r.real).map(r=>r.key));
  const missing=[];
  for (const [platform,browser] of Object.entries(target)) {
    const eligible=suite.devices.filter(d=>d.platform===platform && d.browser===browser && d.physical);
    if (!eligible.length) missing.push('geen-fysiek-'+platform);
    for (const d of eligible) for (const c of suite.cases.filter(c=>c.provenance==='verified-packaging'))
      for (const route of routes) for (const cache of caches) {
        const k=key(c.id,d.id,route,cache); if(!actual.has(k)) missing.push(k);
      }
  }
  if (!suite.cases.some(c=>c.variant!==null && c.provenance==='verified-packaging')) missing.push('geen-geverifieerde-verpakking');
  if (!suite.cases.some(c=>c.variant===null && c.provenance==='verified-packaging')) missing.push('geen-geverifieerde-weigercasus');
  const evidenceByRoute=Object.fromEntries(routes.map(r=>{
    const a=results.filter(x=>x.route===r && x.real);
    const positives=a.filter(x=>cases.get(x.caseId).variant!==null);
    return [r,{observed:a.length,correct:ratio(a.filter(x=>x.correct).length,a.length),
      relevant:ratio(positives.filter(x=>x.relevant).length,positives.length)}];
  }));
  return {measurementReady: !findings.length && !missing.length, missing, findings, evidenceByRoute, results};
}
