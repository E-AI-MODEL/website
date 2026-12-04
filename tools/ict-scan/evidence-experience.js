'use strict';
/* One visible purpose per screen, with the supplied source records as the only evidence. */
(function(){
  viewNames.devices='Apparaten';
  viewTitles.devices='Apparaten en beheer';
  sectionTexts.devices='Apparaatregistraties, meetdekking en wat nog niet vaststaat.';
  const byId=id=>document.getElementById(id);
  const items=map=>Array.from(map.values());
  const fmt=n=>Number(n).toLocaleString('nl-NL');
  const safe=x=>esc(x==null?'':String(x));
  const unknown=v=>!String(v||'').trim()||/^\?|niet vastgesteld|onbekend|niet gecontroleerd|niet inzichtelijk/i.test(String(v));
  const digits=s=>Number(String(s||'').match(/\d+/)?.[0]||0);
  const openCard=(type,id)=>window.EmmausRecordCards?.open(type,id);
  const action=(label,fn,cls='monitor-button subtle')=>{
    const b=document.createElement('button');b.type='button';b.className=cls;b.textContent=label;b.addEventListener('click',fn);return b;
  };
  const note=(label,text)=>'<div class="evidence-fact"><small>'+safe(label)+'</small><span>'+safe(text||'Niet vastgesteld')+'</span></div>';
  function deviceData(){
    const rows=items(state.devices);
    const total=rows.find(x=>/entra apparaatrecords/i.test(x.name))||null;
    const compliance=rows.find(x=>/compliancevelden/i.test(x.name))||null;
    const macs=rows.find(x=>/mac.records/i.test(x.name))||null;
    const test=rows.find(x=>/getest apparaat/i.test(x.name))||null;
    const amount=digits(total?.quantity),match=String(compliance?.quantity||'').match(/(\d+)\s*True\s*\/\s*(\d+)\s*False/i);
    const yes=match?Number(match[1]):0,no=match?Number(match[2]):0;
    const missing=amount-(yes+no);
    const complete=amount>0&&yes+no<=amount;
    return {rows,total,amount,yes,no,missing,complete,macs,test};
  }
  function renderDevices(){
    const d=deviceData(),cardRoot=byId('deviceStats'),bars=byId('deviceCoverage');
    if(!cardRoot||!bars)return;
    if(!d.rows.length){
      cardRoot.innerHTML='<div class="no-results">Er zijn nog geen apparaatmetingen ingelezen.</div>';
      bars.innerHTML='<div class="no-results">Meetgegevens ontbreken.</div>';
      byId('deviceRecords').replaceChildren();return;
    }
    const period=d.total?.measurementDate||'Periode nog onbekend';
    byId('deviceStamp').textContent='Peildatum '+period;
    cardRoot.innerHTML=[
      ['Apparaten in Entra',d.amount?fmt(d.amount):'Onbekend','Niet het totaal aantal apparaten op school'],
      ['Status apparaatbeleid bekend',d.complete?fmt(d.yes+d.no):'Onbekend','Volgens de beschikbare export'],
      ['Status apparaatbeleid ontbreekt',d.complete?fmt(d.missing):'Onbekend','Geen status in de export'],
      ['Mac-registraties',d.macs?String(d.macs.quantity):'Onbekend','Aantal volgens de bron']
    ].map(([label,num,sub])=>'<div class="evidence-stat"><small>'+safe(label)+'</small><strong>'+safe(num)+'</strong><span>'+safe(sub)+'</span></div>').join('');
    if(d.complete){
      const parts=[{n:d.yes,label:'Voldoet (Entra)',cls:'yes'},{n:d.no,label:'Voldoet niet (Entra)',cls:'no'},{n:d.missing,label:'Niet ingevuld',cls:'missing'}];
      bars.innerHTML='<div class="device-headline"><strong>'+fmt(d.yes+d.no)+' / '+fmt(d.amount)+'</strong><span>records met een ingevulde waarde</span></div>'+
        '<div class="device-meter" role="img" aria-label="'+parts.map(p=>p.n+' '+p.label).join(', ')+'">'+parts.filter(p=>p.n).map(p=>'<span class="device-meter-'+p.cls+'" style="width:'+(p.n/d.amount*100).toFixed(3)+'%"></span>').join('')+'</div>'+
        '<div class="device-legend">'+parts.map(p=>'<div><i class="device-dot '+p.cls+'"></i><span>'+p.label+'</span><strong>'+fmt(p.n)+'</strong><small>'+Math.round(p.n/d.amount*100)+'%</small></div>').join('')+'</div>';
      byId('deviceCoverageNote').textContent=fmt(d.yes)+' voldoen en '+fmt(d.no)+' voldoen niet volgens de export. Bij '+fmt(d.missing)+' ontbreekt de status. Dit is geen volledige beveiligingsbeoordeling.';
    }else{
      bars.innerHTML='<div class="no-results">De totalen van deze bron sluiten niet op elkaar aan. Geen verdeling getoond.</div>';
      byId('deviceCoverageNote').textContent='Controleer de bronwaarden voordat percentages worden gebruikt.';
    }
    byId('deviceGaps').innerHTML=[
      ['Actuele schoolpopulatie','De export uit september bevestigt niet hoeveel fysieke apparaten er nu zijn.'],
      ['Eigenaar en gebruik','Voor iedere apparaatgroep ontbreken hier volledige rol-, locatie- en gebruiksgegevens.'],
      ['Beheer en beveiliging','De exportstatus alleen is onvoldoende om de beveiliging te beoordelen.'],
      ['Actuele gegevens','Controleer de aantallen en beheerstatus in de systemen van de school.']
    ].map(([name,desc])=>'<div class="device-gap"><span class="device-gap-line"></span><strong>'+safe(name)+'</strong><p>'+safe(desc)+'</p></div>').join('');
    const host=byId('deviceRecords');host.replaceChildren();
    for(const row of d.rows){
      const box=document.createElement('div');box.className='device-record';
      box.innerHTML='<div><small>'+safe(row.id)+' · '+safe(row.type)+' · '+safe(row.measurementDate)+'</small><strong>'+safe(row.name)+'</strong><p>'+safe(row.description)+'</p><span>Beperking: '+safe(row.limitation)+'</span></div>';
      box.append(action('Bronkaart',()=>openCard('devices',row.id),'evidence-link'));
      host.append(box);
    }
  }
  function filterAiControls(){
    const query=byId('aiControlSearch')?.value||'',host=byId('privacyControls');
    if(!host)return;
    let shown=0;
    for(const group of host.querySelectorAll('.evidence-group')){
      let count=0;
      for(const row of group.querySelectorAll('.evidence-row')){
        const id=row.querySelector('[data-card-id]')?.dataset.cardId,record=state.aiControls.get(id);
        const visible=!!record&&IctInventoryIndex.matchesRecord(record,query,{exactId:true,excludeMetadata:true});
        row.hidden=!visible;if(visible)count++;
      }
      group.hidden=!count;shown+=count;
      if(query.trim()){group.open=count>0;group.dataset.searchOpened='true';}
      else if(group.dataset.searchOpened){group.open=false;delete group.dataset.searchOpened;}
      const label=group.querySelector('summary > span');if(label)label.textContent=fmt(count)+(count===1?' beheerpunt':' beheerpunten');
    }
    const status=byId('aiControlCount');if(status)status.textContent=fmt(shown)+' van '+fmt(state.aiControls.size)+' beheerpunten';
    if(byId('aiControlEmpty'))byId('aiControlEmpty').hidden=shown>0||state.aiControls.size===0;
  }
  byId('aiControlSearch')?.addEventListener('input',filterAiControls);
  byId('aiControlClear')?.addEventListener('click',()=>{byId('aiControlSearch').value='';filterAiControls();byId('aiControlSearch').focus();});
  const priorPrivacy=renderPrivacy;
  renderPrivacy=function(){
    priorPrivacy();
    const dpia=items(state.dpia),controls=items(state.aiControls);
    const external=dpia.filter(x=>/bevestigd/i.test(x.evidence||'')).length;
    byId('privacySummary').innerHTML=[
      ['DPIA-bronitems',dpia.length,'Geen uitgevoerde DPIAs of FG-oordelen'],
      ['Externe bronstatus',external,'Bronnen met vastgelegde externe onderbouwing'],
      ['FG-advies','Niet aangeleverd','Niet opgenomen in deze inventarisatie'],
      ['Besluit bevoegd gezag','Niet aangeleverd','Geen besluit in de aangeleverde bronnen']
    ].map(([name,n,caption])=>'<div class="evidence-stat"><small>'+safe(name)+'</small><strong>'+(typeof n==='number'?fmt(n):safe(n))+'</strong><span>'+safe(caption)+'</span></div>').join('');
    const grouped=new Map();
    for(const record of controls){const group=record.domain||'Overige beheerpunten';if(!grouped.has(group))grouped.set(group,[]);grouped.get(group).push(record);}
    byId('privacyControls').innerHTML=[...grouped].map(([name,records],i)=>
      '<details class="evidence-group"><summary><strong>'+safe(name)+'</strong><span>'+fmt(records.length)+' beheerpunten</span></summary><div class="evidence-group-list">'+
      records.map(r=>'<details class="evidence-row"><summary><span><small>'+safe(r.id)+'</small><strong>'+safe(r.name)+'</strong></span><span class="evidence-chevron">Toelichting</span></summary><div class="evidence-row-body">'+
        note('Advies',r.advice)+note('Waar wordt dit beheerd?',r.managementLocation)+note('Wat moet worden nagegaan?',r.action)+note('Uitvoering',r.execution)+note('Nuance',r.nuance)+note('Bron',Array.isArray(r.sources)?r.sources.join('; '):'')+
        '<button class="evidence-record-open" type="button" data-card-type="aiControls" data-card-id="'+safe(r.id)+'">Open volledige gegevenskaart</button></div></details>').join('')+
      '</div></details>').join('')||'<div class="no-results">Geen AI-beheerpunten gevonden.</div>';
    byId('privacyDpia').innerHTML=dpia.map(r=>{
      const status=String(r.assessment||'Niet beoordeeld');
      const level=/^GROEN/i.test(status)?'partial':/^ORANJE/i.test(status)?'caution':'unknown';
      return '<details class="evidence-row dpia-evidence"><summary><span><small>'+safe(r.id)+' · '+safe(r.type||'Beoordeling')+'</small><strong>'+safe(r.name)+'</strong></span><span class="evidence-status '+level+'">'+safe(status)+'</span></summary><div class="evidence-row-body">'+
        note('Wat is beoordeeld?',r.description)+note('Aandachtspunt volgens aangeleverde bron',r.local)+note('Status van de bronvermelding',r.evidence)+note('Bronpeildatum',r.sourceDate)+note('Bron',Array.isArray(r.sources)?r.sources.join('; '):'')+
        '<button class="evidence-record-open" type="button" data-card-type="dpia" data-card-id="'+safe(r.id)+'">Open volledige gegevenskaart</button></div></details>';
    }).join('')||'<div class="no-results">Geen DPIA-onderwerpen gevonden.</div>';
    filterAiControls();
    for(const node of document.querySelectorAll('#privacyDpia [data-card-id],#privacyControls [data-card-id]')){
      node.addEventListener('click',()=>openCard(node.dataset.cardType,node.dataset.cardId));
    }
  };
  // No second copy of DPIA or AI management inside the AI-functions view.
  const previouslyRenderedAi=renderAi;
  renderAi=function(){previouslyRenderedAi();byId('aiSchoolPanels')?.classList.toggle('evidence-organisational',state.aiMode==='school');};

  const relationLabels={apps:'Applicaties',parts:'Onderdelen',ai:'AI-functies',connections:'Entra-matches',aiControls:'AI-beheer',dpia:'DPIA-bronnen',hardwareGroups:'Hardwaregroepen',licenseReview:'Licentiecontroles',softwareReview:'Softwarecontroles',workActions:'Werkacties',sourceRegister:'Bronnen en overeenkomsten',checks:'Controles',devices:'Apparaatmetingen',additionalCandidates:'Overige software',faqs:'FAQ'};
  function relationSets(summary){
    const group=(key,name,type,scope,note)=>({key,name,type,scope,items:summary.byType(type,scope),note});
    return [
      group('ai','AI-functies','ai','direct','Rechtstreeks beschreven functies; gebruik per functie niet automatisch vastgesteld.'),
      group('parts','Onderdelen','parts','direct','Rechtstreeks gekoppelde onderdelen; beschikbaarheid en gebruik zijn aparte vragen.'),
      group('entra','Entra-matches','connections','direct','Directe mogelijke matches; geen bewijs van actieve koppelingen.'),
      group('controls','AI-beheer','aiControls','all','Directe en via onderliggende registraties bereikbare beheercontroles; geen bewijs van afgeronde beoordeling.'),
      group('dpia','DPIA-beoordelingen','dpia','direct','Directe bronrelaties; geen automatisch privacyoordeel.')
    ].filter(g=>g.key==='dpia'?window.EmmausRoles?.isEnabled('fg')===true&&g.items.length>0:
      ['ai','controls'].includes(g.key)?window.EmmausRoles?.isEnabled('ai')!==false:true);
  }
  let relationTab='ai',relationApp='';
  function renderRelations(){
    const select=byId('familyApp'),root=byId('relationshipExplorer');
    if(!root)return;
    const app=state.apps.get(select?.value)||items(state.apps)[0];
    if(!app){root.innerHTML='<p>Geen toepassingen ingelezen.</p>';return;}
    if(relationApp!==app.id){relationApp=app.id;relationTab='ai';}
    const index=window.IctInventoryIndex.build(state),summary=index.applicationRelations(app.id);
    const sets=relationSets(summary);
    const browse=[...sets,{key:'all-direct',name:'Alle directe registraties',items:summary.direct,note:'Unieke registraties, ongeacht functieweergave; iedere bronrelatie blijft behouden.'},{key:'all-indirect',name:'Overige registraties via onderdelen en AI-functies',items:summary.indirect,note:'Via geregistreerde productindeling (ook vermoedelijke relaties), niet rechtstreeks gekoppeld; geen bewijs van actieve gegevensuitwisseling.'}];
    if(!browse.some(x=>x.key===relationTab))relationTab=(sets.find(x=>x.items.length)||sets[0]).key;
    const positions=sets.length===5?[[230,105],[765,110],[847,242],[725,373],[228,369]]:
      sets.length===4?[[234,112],[765,112],[765,372],[234,372]]:
      sets.length===3?[[245,122],[775,230],[245,365]]:
      sets.length===2?[[245,230],[765,230]]:[[500,95]];
    const connectors=sets.map((group,i)=>{
      const [x,y]=positions[i]||[500,90],active=group.key===relationTab;
      return '<path class="'+(group.items.length?'linked':'empty')+(active?' selected':'')+'" d="M500 240 Q'+Math.round((500+x)/2)+' '+Math.round((240+y)/2-12)+' '+x+' '+y+'"/>'+
      '<circle class="'+(active?'selected':'')+'" cx="'+x+'" cy="'+y+'" r="'+(active?7:4)+'"/>';
    }).join('');
    const orbit='<svg class="relation-orbit-lines" viewBox="0 0 1000 480" preserveAspectRatio="none" aria-hidden="true">'+
      '<circle class="orbit-trace orbit-trace-a" cx="500" cy="240" r="119"/>'+
      '<ellipse class="orbit-trace orbit-trace-b" cx="500" cy="240" rx="302" ry="181"/>'+
      connectors+'</svg>';
    root.innerHTML='<div class="relation-overview" data-node-count="'+sets.length+'">'+orbit+
      '<div class="relation-center"><small>'+safe(app.id)+' · '+safe(app.kind)+'</small><strong>'+safe(app.name)+'</strong><span>'+safe(index.localStatus('apps',app.local).label)+'</span></div>'+
      '<div class="relation-spokes">'+sets.map((group,i)=>{
         const [x,y]=positions[i]||[500,95];
         return '<button type="button" data-relation="'+group.key+'" style="--node-x:'+x/10+'%;--node-y:'+y/4.8+'%;" class="relation-spoke '+(relationTab===group.key?'active':'')+'" aria-pressed="'+(relationTab===group.key?'true':'false')+'"><small>'+safe(group.name)+'</small><strong>'+fmt(group.items.length)+'</strong><span>'+safe(group.items.length?(group.scope==='all'?'Direct en via registraties':'Directe registraties'):'Geen directe relatie geregistreerd')+'</span></button>';
      }).join('')+'</div><span class="orbit-axis-label" aria-hidden="true">VERBANDEN UIT BRONNEN · NIET AUTOMATISCH BEVESTIGD</span></div>'+
      '<div class="relation-detail" id="relationDetail"></div>';
    for(const b of root.querySelectorAll('[data-relation]'))b.addEventListener('click',()=>{relationTab=b.dataset.relation;renderRelations();});
    const chosen=browse.find(x=>x.key===relationTab),rows=chosen.items,box=byId('relationDetail');
    const head=document.createElement('div');head.className='relation-detail-head';
    const title=document.createElement('strong');title.textContent=fmt(summary.directCount)+' unieke directe registraties · '+fmt(summary.indirectCount)+' via onderdelen/AI';
    title.dataset.directCount=summary.directCount;title.dataset.indirectCount=summary.indirectCount;
    const hint=document.createElement('span');hint.textContent='AI- en FG-weergaven kunnen de diagramcategorieën beperken; hieronder blijven alle registraties bereikbaar.';
    head.append(title,hint);box.append(head);
    const selectGroup=document.createElement('select');selectGroup.id='relationBrowse';selectGroup.setAttribute('aria-label','Welke registraties tonen');
    for(const g of browse){const o=new Option(g.name+' ('+fmt(g.items.length)+')',g.key);selectGroup.append(o);}
    selectGroup.value=relationTab;selectGroup.addEventListener('change',()=>{relationTab=selectGroup.value;renderRelations();byId('relationBrowse')?.focus();});box.append(selectGroup);
    const note=document.createElement('p');note.className='viz-caption';note.textContent=chosen.note;box.append(note);
    if(!rows.length){box.insertAdjacentHTML('beforeend','<p class="no-results">Geen registratie in deze selectie. Dat sluit een bestaande relatie niet uit.</p>');return;}
    const list=document.createElement('div');list.className='relation-items';
    for(const entry of rows){
      const rec=entry.record,item=document.createElement('div');item.className='relation-item';item.dataset.relatedKey=entry.type+':'+entry.id;
      const label=document.createElement('span'),meta=document.createElement('small'),name=document.createElement('strong'),proof=document.createElement('small');
      meta.textContent=(relationLabels[entry.type]||entry.type)+' · '+entry.id;
      name.textContent=rec.name||rec.id;
      proof.textContent=(entry.paths.length?'Via '+entry.paths.map(p=>p.map(x=>x.name+' ('+x.status+')').join(' → ')).join('; ')+' · ':'Direct · ')+entry.links.map(x=>x.relationType+' · '+x.status).join('; ');
      label.append(meta,name,proof);item.append(label);
      const store=entry.type==='additionalCandidates'?'candidates':entry.type;
      if(state[store] instanceof Map&&state[store].has(entry.id))item.append(action('Bekijk',()=>openCard(entry.type,entry.id),'evidence-link'));
      list.append(item);
    }
    box.append(list);
  }

  const family=byId('familyVisual');
  if(family){
    const relation=document.createElement('div');relation.id='relationshipExplorer';relation.className='relationship-explorer';
    family.parentNode.insertBefore(relation,family.nextSibling);
    byId('familyApp')?.addEventListener('change',renderRelations);
  }
  function renderAgreements(index=window.IctInventoryIndex.build(state)){
    const host=byId('agreementList'),status=byId('agreementStatus'),search=byId('agreementSearch');
    if(!host||!status||!search)return;
    const rows=index.agreementRecords(),summary=index.agreementSummary(),selection=status.value;
    status.replaceChildren(new Option('Alle statussen',''));
    for(const [name,count] of summary.statuses)status.append(new Option(name+' ('+fmt(count)+')',name));
    status.value=summary.statuses.some(([name])=>name===selection)?selection:'';
    byId('agreementSummary').textContent=fmt(summary.total)+' overeenkomstregistraties · '+fmt(summary.suppliers)+' leveranciers · '+summary.statuses.map(([name,count])=>fmt(count)+' '+name.toLocaleLowerCase('nl-NL')).join(' · ')+' · '+fmt(summary.unlinked)+' zonder vastgelegde productkoppeling';
    const shown=rows.filter(r=>(!status.value||(String(r.status||'').trim()||'Onbekend')===status.value)&&window.IctInventoryIndex.matchesRecord(r,search.value));
    byId('agreementResultCount').textContent=fmt(shown.length)+' van '+fmt(rows.length)+' registraties';
    host.replaceChildren();
    for(const r of shown){
      const linked=index.connected('sourceRegister',r.id).filter(x=>['apps','parts','additionalCandidates'].includes(x.otherType));
      const button=action('',()=>openCard('sourceRegister',r.id),'overview-count-row');
      button.dataset.agreementId=r.id;
      const title=document.createElement('span');title.className='overview-count-label';title.textContent=r.name||r.id;
      const stateLabel=document.createElement('strong');stateLabel.className='kpi-value';stateLabel.textContent=String(r.status||'').trim()||'Onbekend';stateLabel.style.fontSize='inherit';
      const detail=document.createElement('span');detail.className='overview-count-detail';detail.textContent=[r.id,r.supplier||'Leverancier onbekend',r.laatstGewijzigd?'Laatst gewijzigd: '+r.laatstGewijzigd:'Laatste wijziging onbekend',linked.length?linked.map(x=>x.other.name||x.otherId).join(', '):'Geen productkoppeling'].join(' · ');
      button.append(title,stateLabel,detail);host.append(button);
    }
    if(!shown.length){const empty=document.createElement('p');empty.className='no-results';empty.textContent=rows.length?'Geen overeenkomsten bij deze selectie.':'Geen overeenkomstregistraties in de geladen bron.';host.append(empty);}
  }
  byId('agreementStatus')?.addEventListener('change',()=>renderAgreements());
  byId('agreementSearch')?.addEventListener('input',()=>renderAgreements());
  const earlierOverview=renderOverview;
  function renderOverviewMetrics(){
    // Count source records by type, not all graph nodes or inferred relationships.
    const index=window.IctInventoryIndex.build(state);
    const registered=type=>index.records(type).filter(r=>index.get(type,r.id)?.derived===false);
    const apps=registered('apps'),candidates=registered('additionalCandidates'),ai=registered('ai');
    const connections=registered('connections'),hardware=registered('hardwareGroups'),parts=registered('parts');
    const appIds=new Set(apps.map(r=>r.id));
    const aiWithParent=ai.filter(r=>appIds.has(r.parentId));
    const appsWithAi=new Set(aiWithParent.map(r=>r.parentId)).size;
    const directMatches=connections.filter(r=>appIds.has(r.matchedId)).length;
    const totalRecords=[...index.nodes.values()].filter(n=>!n.derived).length;
    const d=deviceData(),rawAmount=String(d.total?.quantity??'').trim();
    const measurement=/^\d+$/.test(rawAmount)&&Number.isSafeInteger(Number(rawAmount))?fmt(Number(rawAmount)):null;
    const cards=[
      {key:'software',label:'Softwarevermeldingen',value:apps.length+candidates.length,detail:fmt(apps.length)+' applicatieregistraties · '+fmt(candidates.length)+' overige vermeldingen',context:'Overlap mogelijk. '+fmt(parts.length)+' onderdelen worden apart geteld.',view:'apps',link:'Bekijk software'},
      {key:'ai',label:'Beschreven AI-functies',value:ai.length,detail:'Bij '+fmt(appsWithAi)+' van '+fmt(apps.length)+' applicatieregistraties'+(aiWithParent.length<ai.length?' · '+fmt(ai.length-aiWithParent.length)+' functies zonder geregistreerde bovenliggende applicatie':''),context:'Aantal daadwerkelijk ingeschakelde functies niet vastgesteld.',view:'ai',link:'Bekijk AI-functies'},
      {key:'entra',label:'Entra-appregistraties',value:connections.length,detail:fmt(directMatches)+' mogelijke directe appmatches · '+fmt(connections.length-directMatches)+' zonder directe appmatch',context:'Actuele technische koppelingen niet vastgesteld.',view:'connections',link:'Bekijk Entra-registraties'},
      {key:'hardware',label:'Hardwaregroepen',value:hardware.length,detail:measurement!==null?measurement+' Entra-apparaatrecords · '+(d.total.measurementDate||'peildatum onbekend'):'Geen Entra-apparaattelling beschikbaar.',context:'Schoolbreed aantal fysieke apparaten niet vastgesteld.',view:'devices',link:'Bekijk hardware en metingen'}
    ].filter(row=>row.view!=='ai'||window.EmmausRoles?.isEnabled('ai')!==false);
    const navigation={
      software:['Applicaties en software','M3 3h7l2 3h9v14H3z M3 9h18'],
      ai:['AI-functies','M12 3v4 M12 17v4 M3 12h4 M17 12h4 M6 6l3 3 M15 15l3 3 M6 18l3-3 M15 9l3-3 M9 9h6v6H9z'],
      entra:['Entra en toegang','M8 11V7a4 4 0 0 1 8 0v4 M5 11h14v10H5z M12 15v3'],
      hardware:['Hardware en apparaten','M3 4h18v12H3z M12 16v4 M7 20h10']
    };
    const grid=byId('kpiGrid');
    grid.replaceChildren();
    for(const row of cards){
      const [name,path]=navigation[row.key];
      const b=document.createElement('button');
      b.type='button';b.className='overview-category kpi';b.dataset.metric=row.key;
      b.setAttribute('aria-label','Bekijk '+name);
      b.innerHTML='<span class="overview-category-icon"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg></span><strong>'+safe(name)+'</strong><svg class="overview-category-arrow" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg>';
      b.addEventListener('click',()=>selectView(row.view));grid.append(b);
    }
    // These counts are intentionally separate from the navigation. The
    // unit, denominator and limitations remain alongside every value.
    const host=byId('overviewCounts');
    if(host){
      host.replaceChildren();
      for(const row of cards){
        const b=document.createElement('button');
        b.type='button';b.className='overview-count-row';b.dataset.countMetric=row.key;
        b.innerHTML='<span class="overview-count-label">'+safe(row.label)+'</span><strong class="kpi-value">'+safe(fmt(row.value))+'</strong><span class="overview-count-detail"><span class="kpi-desc">'+safe(row.detail)+'</span><span class="evidence-kpi-context">'+safe(row.context)+'</span></span>';
        b.addEventListener('click',()=>selectView(row.view));host.append(b);
      }
    }
    if(host){
      const a=index.agreementSummary(),b=document.createElement('button');
      b.type='button';b.className='overview-count-row';b.dataset.countMetric='agreements';
      b.innerHTML='<span class="overview-count-label">Verwerkersovereenkomsten</span><strong class="kpi-value">'+safe(fmt(a.total))+'</strong><span class="overview-count-detail"><span class="kpi-desc">'+safe(a.statuses.map(([name,n])=>fmt(n)+' '+name.toLowerCase()).join(' · '))+'</span><span class="evidence-kpi-context">Uit het bronregister; geen telling van actieve contracten.</span></span>';
      b.addEventListener('click',()=>window.EmmausScenes?.show('overview',4,false));host.append(b);
    }
    renderAgreements(index);
    const countNote=byId('overviewRegisterCount');
    if(countNote)countNote.textContent=fmt(totalRecords)+' records in alle ingelezen registers. Geen telling van unieke systemen.';
    const sub=byId('inventoryPopulation');
    if(sub)sub.textContent='';

  }
  renderOverview=function(){earlierOverview();if(state.ready){renderOverviewMetrics();renderRelations();}};
  const oldCandidates=renderCandidates;
  renderCandidates=function(){
    oldCandidates();
    const info=byId('candidateInfo');
    if(info)info.textContent='Niet opgenomen bij de applicaties. Gebruik en overlap nog niet gecontroleerd.';
  };
  // Record population and status instead of suggesting every recorded item is in use.
  const sourceLabels={studio:'Dashboard op maat',overview:'Overzicht',apps:'Applicaties',connections:'Koppelingen vanuit Entra',devices:'Apparaten',ai:'AI-functies',privacy:'Privacybronnen',findings:'Controles',reports:'Rapporten',sources:'Bronnen'};
  function updatePath(view){
    let path=byId('evidencePath');
    if(!path){path=document.createElement('div');path.id='evidencePath';path.className='evidence-path';byId('sectionEyebrow').insertAdjacentElement('afterend',path);}
    const current=byId('view'+view[0].toUpperCase()+view.slice(1));
    const selected=current?.querySelector('.scene-tab.active');
    path.textContent=(sourceLabels[view]||view)+(selected?' / '+selected.textContent:'');
  }
  const beforeSelect=selectView;
  selectView=function(view){beforeSelect(view);if(view==='devices')renderDevices();if(viewNames[view])updatePath(view);};
  document.addEventListener('click',e=>{
    const tab=e.target.closest('.scene-tab');
    if(tab||e.target.closest('[data-ai-inspect],.ai-summary-head button'))queueMicrotask(()=>updatePath(state.view));
    const deviceLink=e.target.closest('#viewDevices [data-open]');
    if(deviceLink){e.preventDefault();selectView(deviceLink.dataset.open);}
  });
  const earlierAll=renderAll;
  renderAll=function(){earlierAll();if(state.ready)renderDevices();updatePath(state.view);};
  // Keep the useful report builder as the one place for exports.
  const duplicateExport=byId('exportExcel')?.closest('.panel');
  if(duplicateExport)duplicateExport.classList.add('duplicate-source-export');
  const candidate=byId('candidatePanel');
  if(candidate)candidate.querySelector('summary')?.setAttribute('title','Software buiten de huidige applicatielijst. Gebruik en dubbele vermeldingen nog te controleren.');
  // Golden path: one starting point for viewing, searching, checking, editing and reporting.
  // This is a navigation layer; source records and permissions never change.
  const nav=byId('sections');
  const overviewNav=nav?.querySelector('[data-view="overview"]');
  const studioNav=nav?.querySelector('[data-view="studio"]');
  if(overviewNav&&studioNav)nav.insertBefore(overviewNav,studioNav);
  const overview=byId('viewOverview');
  if(overview&&!byId('overviewQuickActions')){
    const actions=document.createElement('nav');
    actions.id='overviewQuickActions';
    actions.className='overview-quick-actions';
    actions.setAttribute('aria-label','Direct naar');
    const destinations=[
      ['Applicatie zoeken',()=>{selectView('apps');byId('appsSearch')?.focus();}],
      ['Controles bekijken',()=>{selectView('findings');window.EmmausScenes?.show('findings',1,false);}],
      ['Verbanden onderzoeken',()=>window.EmmausRelationAtlas?.openNetwork()],
      ['Dashboard aanpassen',()=>{selectView('studio');window.EmmausDashboardStudio?.setEditing(true);}],
      ['Registratie bewerken',()=>window.EmmausRecordCards?.launch()],
      ['Rapport maken',()=>{selectView('reports');window.EmmausScenes?.show('reports',0,false);}]
    ];
    for(const [label,action] of destinations){
      const button=document.createElement('button');
      button.type='button';
      button.className='overview-quick-action';
      button.textContent=label;
      if(label==='Registratie bewerken')button.classList.add('overview-edit-action');
      if(label==='Dashboard aanpassen')button.classList.add('overview-layout-action');
      button.addEventListener('click',action);
      actions.append(button);
    }
    const start=byId('viewOverviewScene0');if(start)start.append(actions);else overview.insertBefore(actions,overview.firstChild);
  }
  // Rapporten blijven bereikbaar via de navigatie en de overzichtsactie.
  // Het submenu hoeft dezelfde downloadmogelijkheden niet opnieuw te tonen.
  byId('topReports')?.closest('.rail-drawer-section')?.setAttribute('hidden','');
  const registerRoot=byId('viewAppsScene0');
  if(registerRoot){
    const tabs=document.createElement('div');tabs.className='app-register-switch';
    const buttons=[
      action('Applicaties',()=>chooseApps('registered'),'app-register-tab active'),
      action('Overige software',()=>chooseApps('candidates'),'app-register-tab')
    ];
    buttons.forEach(b=>tabs.append(b));registerRoot.prepend(tabs);
    function chooseApps(mode){
      const candidates=mode==='candidates';
      byId('appsList').hidden=candidates;
      registerRoot.querySelector(':scope > .list-tools').hidden=candidates;
      byId('candidatePanel').hidden=!candidates;
      if(candidates)byId('candidatePanel').open=true;
      buttons.forEach((b,i)=>{const active=(i===1)===candidates;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));});
    }
    chooseApps('registered');
  }
})();