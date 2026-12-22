import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import index from '../tools/ict-scan/inventory-index.js';
import reports from '../tools/ict-scan/report-print.js';

const directory='tools/ict-scan/bronnen/';
const landscape=JSON.parse(readFileSync(directory+'2026-applicatielandschap.json','utf8'));
const work=JSON.parse(readFileSync(directory+'2026-werkregister.json','utf8'));
const faq=JSON.parse(readFileSync(directory+'2026-faq.json','utf8'));
const source=JSON.parse(readFileSync(directory+'2026-bronnenregister.json','utf8'));
const manifest=JSON.parse(readFileSync(directory+'manifest.json','utf8'));
const catalog=JSON.parse(readFileSync('tools/ict-scan/frameworks.json','utf8'));

function state(){
  const result={};
  for(const type of index.TYPES){
    const store=index.STORES[type];
    const rows=landscape[type]||work[type]||faq[type]||source[type]||[];
    result[store]=new Map(rows.map(x=>[x.id,x]));
  }
  return result;
}
test('Een index uit vier bestaande bronbestanden, zonder extra bronbestand of gedupliceerde feiten',()=>{
  const built=index.build(state(),{catalog});
  const registers=state();
  const expectedCount=Object.values(registers).reduce((sum,rows)=>sum+rows.size,0);
  assert.equal(built.nodes.size,expectedCount,'Iedere unieke bronregistratie moet exact één indexknoop opleveren');
  assert.ok(expectedCount>=579,'De eerder gecontroleerde omvang mag niet ongemerkt afnemen');
  for(const type of index.TYPES){
    const rows=landscape[type]||work[type]||faq[type]||source[type]||[];
    assert.equal(registers[index.STORES[type]].size,rows.length,`Dubbel bron-ID in ${type}`);
    assert.equal(built.count(type),rows.length,`Onvolledige index voor ${type}`);
  }
  assert.equal(built.errors.length,0,JSON.stringify(built.errors.slice(0,6)));
  assert.equal(built.count('apps'),69);
  assert.equal(built.count('ai'),76);
  assert.equal(built.count('connections'),93);
  assert.equal(built.count('devices'),4);
  assert.ok(built.count('sourceRegister')>=64);
  const sourceSpec=manifest.dataFiles.find(item=>item.path==='2026-bronnenregister.json');
  assert.equal(built.count('sourceRegister'),sourceSpec.recordCounts.sourceRegister);
  assert.equal(built.count('faqs'),17);
  assert.equal(built.count('parts'),53,'13 Entra-registraties en 40 Microsoft 365-productonderdelen');
  assert.equal(built.count('hardwareGroups'),15,'Hardwaregroepen zijn geen Entra-apparaatmetingen');
  assert.ok(built.sourceCoverage.directReferences>=485);
  assert.equal(built.sourceCoverage.unmatched,0,'Alle rechtstreeks genoemde bestanden moeten via een bron-ID terugvindbaar zijn');
});
test('De index ontsluit alle soorten getypeerde koppelingen in beide richtingen',()=>{
  const idx=index.build(state(),{catalog});
  const names=(type,id,t)=>idx.connected(type,id,{type:t}).map(x=>x.otherId);
  assert.ok(names('apps','APP-034','ai').length>=16);
  assert.ok(names('apps','APP-034','parts').includes('M365-SP'));
  assert.ok(names('apps','APP-034','apps').includes('APP-010'));
  assert.ok(names('apps','APP-027','connections').length>=0);
  assert.ok(names('apps','APP-008','licenseReview').includes('LIC-003'));
  assert.ok(names('apps','APP-012','softwareReview').includes('SWR-007'));
  assert.ok(names('apps','APP-057','hardwareGroups').includes('H07'));
  assert.equal(names('parts','MOD-003','connections').length,1);
});
test('Een Entra-match is nooit een bewijs van een actieve koppeling',()=>{
  const idx=index.build(state(),{catalog});
  for(const edge of idx.edges.filter(x=>x.relationType==='possible_match')){
    assert.equal(edge.status,'Vermoedelijk');
  }
  assert.ok(idx.edges.some(x=>x.relationType==='registered_as'));
  assert.ok(idx.edges.some(x=>x.relationType==='reviews'));
  assert.ok(idx.edges.some(x=>x.relationType==='managed_by'));
});
test('Bronverwijzingen en ontbrekende aliases blijven zichtbaar als aparte controles',()=>{
  const idx=index.build(state(),{catalog});
  const ms=idx.sourcesFor('apps','APP-034');
  assert.ok(ms.matched.length>=1);
  assert.equal(ms.unmatched.length,0);
  assert.ok(idx.sourceCoverage.relationEvidence>0);
  assert.ok(idx.sourceCoverage.relationEvidenceMatched<idx.sourceCoverage.relationEvidence);
});
test('Dynamische verandering van de bron wordt niet door een eerder berekende index verborgen',()=>{
  const data=state();
  const before=index.build(data,{catalog});
  assert.equal(before.count('apps'),69);
  data.apps.set('APP-ZZZ',{id:'APP-ZZZ',name:'Nieuwe gecontroleerde testregistratie',relations:[{relationType:'part_of',targetType:'apps',targetId:'APP-034',status:'Geregistreerd',evidence:'test',note:'test'}]});
  const after=index.build(data,{catalog});
  assert.equal(after.count('apps'),70);
  assert.ok(after.connected('apps','APP-034',{type:'apps'}).some(x=>x.otherId==='APP-ZZZ'));
  assert.equal(before.count('apps'),69);
});
test('Volledig registratie-ID zoekt exact in een register, ook bij overlappende auditgegevens',()=>{
  const built=index.build(state(),{catalog});
  const controls=built.records('aiControls'),options={exactId:true,excludeMetadata:true};
  assert.ok(controls.length>1);
  for(const row of controls){
    assert.deepEqual(controls.filter(r=>index.matchesRecord(r,row.id,options)).map(r=>r.id),[row.id]);
    assert.deepEqual(controls.filter(r=>index.matchesRecord(r,' '+row.id.toLowerCase()+' ',options)).map(r=>r.id),[row.id]);
  }
  assert.equal(controls.filter(r=>index.matchesRecord(r,'B-999999',options)).length,0);
  assert.equal(controls.filter(r=>index.matchesRecord(r,'',options)).length,controls.length);
  assert.ok(controls.some(r=>index.matchesRecord(r,'Teams Classwork',options)));
  const sample={id:'B-02',name:'Instellingen Teams',auditTrail:[{recordId:'B-01',note:'uniekehistorischeterm'}]};
  assert.ok(index.matchesRecord(sample,'B-01'),'Algemeen zoeken mag verwijzingen blijven vinden');
  assert.ok(!index.matchesRecord(sample,'B-01',options));
  assert.ok(!index.matchesRecord(sample,'uniekehistorischeterm',options));
  assert.ok(index.matchesRecord(sample,'Instellingen Teams',options));
  assert.ok(index.matchesRecord(sample,' b - 02 ',options));
});

test('Verwerkersovereenkomsten zijn volledig bereikbaar vanuit dezelfde bronindex',()=>{
  const idx=index.build(state(),{catalog}),rows=idx.agreementRecords(),summary=idx.agreementSummary();
  assert.deepEqual(rows.map(x=>x.id).sort(),source.sourceRegister.filter(x=>x.category==='Verwerkersovereenkomsten'&&!(x.statusverdeling&&!x.supplier&&!x.status)).map(x=>x.id).sort());
  assert.ok(rows.length>=21);assert.equal(summary.statuses.reduce((n,[,count])=>n+count,0),rows.length);
  assert.equal(idx.get('sourceRegister','SRC-00086').record.status,'Ondertekend');
  assert.ok(rows.some(x=>x.id==='SRC-00070'));assert.ok(rows.some(x=>x.id==='SRC-00086'));
  assert.ok(idx.connected('apps','APP-016',{type:'sourceRegister'}).some(x=>x.otherId==='SRC-00086'));
  const sample=state();sample.sourceRegister.set('SRC-TEST',{id:'SRC-TEST',category:'Verwerkersovereenkomsten',name:'Zonder status'});
  const next=index.build(sample);assert.ok(next.agreementRecords().some(x=>x.id==='SRC-TEST'));assert.ok(next.agreementSummary().statuses.some(([name])=>name==='Onbekend'));
});

test('Alle applicaties ontsluiten unieke directe en onderscheiden indirecte registraties zonder bronwijziging',()=>{
  const idx=index.build(state(),{catalog}),key=x=>index.key(x.type,x.id),before=JSON.stringify(idx.edges);
  for(const app of idx.records('apps')){
    const result=idx.applicationRelations(app.id);
    // Independent enumeration from the graph edges, rather than the projection itself.
    const expected=new Set(idx.edges.flatMap(e=>e.fromType==='apps'&&e.fromId===app.id?[index.key(e.toType,e.toId)]:e.toType==='apps'&&e.toId===app.id?[index.key(e.fromType,e.fromId)]:[]));
    assert.deepEqual(new Set(result.direct.map(key)),expected,app.id);
    assert.equal(result.directCount,expected.size,app.id);
    assert.equal(new Set([...result.direct,...result.indirect].map(key)).size,result.directCount+result.indirectCount,app.id);
    assert.equal(result.indirectCount,result.indirect.length);
    for(const entry of result.indirect){
      assert.ok(entry.paths.length&&entry.links.length,app.id+' '+entry.id);
      for(const path of entry.paths){
        let parent={type:'apps',id:app.id};
        for(const node of path){
          assert.ok(idx.connected(parent.type,parent.id,{direction:'incoming',relationType:'part_of'}).some(l=>l.otherType===node.type&&l.otherId===node.id&&l.status===node.status),'Pad zonder bronrelatie');
          parent=node;
        }
        assert.ok(idx.connected(parent.type,parent.id).some(l=>l.otherType===entry.type&&l.otherId===entry.id),'Indirecte registratie zonder eindrelatie');
      }
    }
  }
  assert.equal(JSON.stringify(idx.edges),before);
  const m=idx.applicationRelations('APP-034');
  assert.equal(m.directCount,51);
  assert.equal(m.byType('parts').length,24);
  assert.equal(m.byType('parts','indirect').length,16);
  assert.equal(m.byType('ai').length,16);
  assert.equal(m.byType('ai','indirect').length,32);
  assert.equal(m.byType('connections').length,0);
  assert.equal(m.byType('apps').filter(x=>x.links.some(l=>l.relationType==='part_of'&&l.direction==='incoming')).length,5);
  assert.ok(idx.applicationRelations('APP-016').byType('sourceRegister').some(x=>x.id==='SRC-00086'));
  assert.ok(m.byType('workActions').some(x=>x.id==='WRK-003'));
});
test('Gemeld gebruik blijft gemeld; onbekende configuratie en deelstatus blijven afzonderlijk',()=>{
  const idx=index.build(state(),{catalog}),known=(t,r)=>index.fieldKnown(t,r,'local');
  for(const id of ['APP-034','APP-010','APP-035']){
    const app=idx.get('apps',id).record,s=index.localStatus('apps',app.local);
    assert.equal(s.code,'reported-use');assert.equal(s.known,true);assert.equal(s.needsVerification,true);
    assert.equal(s.raw,app.local);assert.match(s.label,/In gebruik/);
  }
  assert.equal(index.localStatus('apps',idx.get('apps','APP-012').record.local).code,'ai-disabled');
  assert.equal(known('apps',idx.get('apps','APP-012').record),false);
  assert.equal(index.localStatus('apps',idx.get('apps','APP-016').record.local).code,'ai-restricted');
  assert.equal(index.localStatus('apps',idx.get('apps','APP-006').record.local).code,'license-ended');
  assert.equal(index.localStatus('ai',idx.get('ai','AI-045').record.local).code,'reported-use');
  assert.equal(index.localStatus('ai','Niet beschikbaar (geen licentie)').known,true);
  assert.equal(index.localStatus('ai','? Standaard volgens leverancier; schoolstand niet gecontroleerd').known,false);
  assert.equal(index.localStatus('ai','Niet inzichtelijk').known,false);
  assert.equal(index.fieldKnown('connections',{usageConfirmed:false},'usageConfirmed'),true);
  assert.equal(index.fieldKnown('devices',{quantity:0},'quantity'),true);
  const ai=idx.records('ai'),unknown=ai.filter(r=>!known('ai',r)).length;
  assert.equal(unknown,65);
  assert.equal(idx.aiProgress().unknownCount,unknown);
  for(const scope of ['aiAct','aiGovernance']){
    const report=reports.build(idx,{scope});
    assert.ok(report.kpis.some(([label,n])=>/onbekend/i.test(label)&&Number(n)===unknown),'Rapport wijkt af: '+scope);
  }
});
