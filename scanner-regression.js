const fs=require('fs'),vm=require('vm'),assert=require('assert'),{performance}=require('perf_hooks'),path=require('path'),zlib=require('zlib');
const root=__dirname;
const s=fs.readFileSync(path.join(root,'index.html'),'utf8'),code=fs.readFileSync(path.join(root,'catalog.js'),'utf8');
const scanner=s.slice(s.indexOf('const SCAN_YGO'),s.indexOf('function scanPokemonText'));
const corrections=s.slice(s.indexOf('function scanYgoSplit'),s.indexOf('// Remove a uniform background'));
const context=vm.createContext({console,AbortController,setTimeout,clearTimeout,performance});
vm.runInContext(scanner+'\n'+corrections+'\n'+code,context);
const data=JSON.parse(fs.readFileSync(path.join(root,'ygo-catalog-manifest.json')));data.cards=data.chunks.flatMap(name=>JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(root,name)))));context.data=data;
const t=performance.now();vm.runInContext('ygoCatalog=ygoCatalogBuild(data,data.cards)',context);console.log('Index initialized in',Math.round(performance.now()-t),'ms');
const cases=[
 {codes:'RA02-DE006',title:'',expected:94145021},
 {codes:'RAO2-DEOOC',title:'KAUZ 6 ScHBBssvoce:',expected:94145021},{codes:'RAQ2-DEOCG',title:'KAUZ 6 ScHBBssvoce:',expected:94145021},
 {codes:'',title:'Kauz & Schlossvogel',expected:94145021},
 {codes:'',title:'KAUZ 6 ScHBBssvoce:',expected:94145021},
 {codes:'',title:'KAUFE SCHBDssyc, GEL',expected:94145021},
 {codes:'FLY-DE011\nTLEDS-DE011',title:'Cok UME ATT TARETOMBORS',expected:53932291},
 {codes:'LEDS-DEU111',title:'Geschwindigkeitsroid Taketomborg',expected:53932291},
 {codes:'LED8-DE011',title:'',expected:53932291},
 {codes:'RA02-DE006',title:'',expected:94145021,manual:true},
];
for(const item of cases){
 context.item=item;const start=performance.now();const r=vm.runInContext(`(()=>{const p=scanParse(item.codes,item.title);p.names=p.titleNames;p.trustedTitle=p.titleNames;p.numberOnly=!p.names.length;p.manual=!!item.manual;const results=ygoCatalogFind(ygoCatalog,p);return {p,results,decision:scanYgoResolve(results,p)}})()`,context);
 const top=[...new Map(r.results.slice().reverse().map(c=>[c.catalogId,c])).values()].reverse().slice(0,5).map(c=>[c.name,c.number,Math.round(c.similarity*100),c.numberMatch,c.ocrCost]);
 console.log(JSON.stringify(item),'ms',Math.round(performance.now()-start),'codes',r.p.codes,'results',top,'selected',r.decision.choice?.name,r.decision.choice?.number,'editions',r.results.filter(c=>c.catalogId===String(item.expected)).length);
 assert(r.results.some(c=>c.catalogId===String(item.expected)), 'Expected card missing');
 if(item.codes==='RA02-DE006'||item.codes==='LED8-DE011')assert.equal(r.decision.choice?.catalogId,String(item.expected));
 if(item.codes.includes('TLEDS'))assert.equal(r.decision.choice?.catalogId,String(item.expected));
 if(!item.codes){assert.equal(r.decision.choice,null);assert(r.results.some(c=>c.catalogId===String(item.expected)&&c.identityMatch));}
}
// Verify a spread of different actual numbers. Explicit manual searches must never substitute another edition.
let checked=0;
for(let i=11;i<data.cards.length&&checked<250;i+=53){
 const card=data.cards[i],print=card[3][0];if(!print||!/-EN[A-Z]?\d{2,4}$/.test(print[0]))continue;
 context.item={codes:print[0].replace('-EN','-DE'),expected:card[0]};
 const r=vm.runInContext(`(()=>{const p=scanParse(item.codes);p.manual=true;p.numberOnly=true;p.names=[];return ygoCatalogFind(ygoCatalog,p)})()`,context);
 assert(r.some(c=>c.catalogId===String(card[0])&&c.numberMatch), 'Missing exact catalogue printing: '+print[0]);assert(r.every(c=>!c.ocrCorrected));
 checked++
}
console.log('CATALOG TESTS PASSED: '+checked+' additional real print codes');
