/* TCG Master RC18 — compact, local Yu-Gi-Oh! metadata index.
   Card metadata from YGOPRODeck API v7; no card artwork or rules text is included in the snapshot. */
const YGO_CATALOG_MANIFEST='ygo-catalog-manifest.json';
const YGO_CATALOG_CACHE='tcg-ygo-catalog-20261215';
let ygoCatalog=null,ygoCatalogPromise=null,ygoCatalogError='';
async function ygoCatalogueFile(path){
 const url=new URL(path,location.href).href;
 let cache=null,res=null;try{if(typeof caches!=='undefined'){cache=await caches.open(YGO_CATALOG_CACHE);res=await cache.match(url)}}catch(e){}
 if(!res){res=await fetch(url);if(!res.ok)throw Error('Katalogdatei '+res.status);if(cache)try{await cache.put(url,res.clone())}catch(e){}}
 const bytes=new Uint8Array(await res.arrayBuffer());
 if(bytes[0]===31&&bytes[1]===139){if(typeof DecompressionStream==='undefined')throw Error('Browser unterstützt noch keine Katalog-Kompression');const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));return JSON.parse(await new Response(stream).text())}
 return JSON.parse(new TextDecoder().decode(bytes));
}
function ygoCatalogGrams(s){
 const a=new Set();s=scnorm(s);if(s.length<3)return a;for(let i=0;i<=s.length-3;i++)a.add(s.slice(i,i+3));return a
}
function ygoCatalogBuild(meta,cards){
 const result={meta,cards,ids:new Map(),codes:new Map(),prefixes:new Map(),grams:new Map(),names:new Map()};
 function push(map,key,value){if(!map.has(key))map.set(key,[]);map.get(key).push(value)}
 for(let i=0;i<cards.length;i++){
  const c=cards[i];result.ids.set(String(c[0]),i);
  const names=[...new Set([c[1],c[2]].filter(Boolean).map(scnorm))];const g=new Set();
  for(const name of names){push(result.names,name,i);for(const gram of ygoCatalogGrams(name))g.add(gram)}
  for(const gram of g)push(result.grams,gram,i);
  for(const print of c[3]){
   const code=String(print[0]).toUpperCase(),key=scset(code);const item={i,print};push(result.codes,key,item);const prefix=code.split('-')[0];
   push(result.prefixes,prefix,item)
  }
 }
 return result
}
function ygoCatalogStatus(){
 const el=document.getElementById('scCatalogStatus');if(!el)return;
 el.textContent=ygoCatalog?'Yu-Gi-Oh!-Katalog bereit · '+ygoCatalog.cards.length.toLocaleString('de-AT')+' Karten · lokale Suche':ygoCatalogError?'Katalog nicht verfügbar – Online-Suche als Ersatz':'Kartenkatalog wird auf diesem Gerät vorbereitet …';
}
function ygoCatalogLoad(){
 if(ygoCatalog)return Promise.resolve(ygoCatalog);if(ygoCatalogPromise)return ygoCatalogPromise;ygoCatalogError='';ygoCatalogStatus();
 ygoCatalogPromise=(async()=>{const meta=await ygoCatalogueFile(YGO_CATALOG_MANIFEST);if(meta.schema!==1||!Array.isArray(meta.chunks))throw Error('Unbekannter Katalogtyp');const parts=await Promise.all(meta.chunks.map(ygoCatalogueFile));const cards=parts.flat();if(cards.length<10000)throw Error('Katalog unvollständig');ygoCatalog=ygoCatalogBuild(meta,cards);ygoCatalogStatus();return ygoCatalog})().catch(err=>{ygoCatalogError=err.message;ygoCatalogStatus();return null}).finally(()=>{ygoCatalogPromise=null});
 return ygoCatalogPromise
}
function ygoCatalogSerial(s){return String(s||'').toUpperCase().replace(/[OQU]/g,'0').replace(/[ILT|]/g,'1').replace(/Z/g,'2').replace(/S/g,'5').replace(/[GBC]/g,x=>x==='B'?'8':'6')}
function ygoCatalogAddRawCodes(p,text){
 const raw=String(text||'').toUpperCase().replace(/[–—−‐‑]/g,'-');
 const codes=[];
 for(const m of raw.matchAll(/\b([A-Z0-9]{2,8})[ \t-]+(DE|EN|FR|IT|PT|SP|ES|JP|KR)[ \t]*([A-Z0-9]{2,5})\b/g)){
  const s=m[3];if(!/[A-Z]/.test(m[1])||(!/\d/.test(m[1]+s)&&!m[0].includes('-')))continue;codes.push(m[1]+'-'+m[2]+s)
 }
 // Also recognise a missing separator in a short OCR number line.
 for(const line of raw.split('\n').map(x=>x.trim()).filter(x=>x.length<=18)){
  const m=line.replace(/\s/g,'').match(/^([A-Z0-9]{2,8})(DE|EN|FR|IT|PT|SP|ES|JP|KR)([A-Z0-9]{2,5})$/);
  if(m&&/\d/.test(m[1]+m[3]))codes.push(m[1]+'-'+m[2]+m[3])
 }
 p.codes=[...new Set([...(p.codes||[]),...codes])].slice(0,12);return p
}
function ygoCatalogLanguage(p,card){
 const language=p.language||((p.lang==='de')?'Deutsch':(p.lang==='en')?'Englisch':'');
 if(language)return language;
 const de=card[1]?scanYgoIdentitySimilarity(p,card[1]):0,en=card[2]?scanYgoIdentitySimilarity(p,card[2]):0;
 return de>en+.12?'Deutsch':en>de+.12?'Englisch':'Unbekannt'
}
function ygoCatalogLocalizedCode(code,language){
 const lang={Deutsch:'DE',Englisch:'EN',Französisch:'FR',Italienisch:'IT',Spanisch:'SP',Portugiesisch:'PT',Japanisch:'JP',Koreanisch:'KR'}[language];
 return lang?String(code).replace(/-(?:DE|EN|FR|IT|PT|SP|ES|JP|KR)([A-Z0-9]{2,5})$/,'-'+lang+'$1'):String(code)
}
function ygoCatalogNameScore(p,card){
 return Math.max(card[1]?scanYgoIdentitySimilarity(p,card[1]):0,card[2]?scanYgoIdentitySimilarity(p,card[2]):0)
}
function ygoCatalogNameCandidates(db,p){
 const votes=new Map(),texts=[...(p.trustedTitle||[]),...(p.titleNames||[]),...(p.selfNames||[]),...(p.names||[])].filter(Boolean).slice(0,18);
 const add=(id,v)=>votes.set(id,(votes.get(id)||0)+v);
 for(const t of new Set(texts)){
  const norm=scnorm(t);if(norm.length<4||norm.length>75)continue;
  for(const id of db.names.get(norm)||[])add(id,150);
  const grams=ygoCatalogGrams(norm);const per=new Map();
  for(const gram of grams){const ids=db.grams.get(gram)||[];const weight=1/Math.sqrt(Math.max(1,ids.length/10));for(const id of ids)per.set(id,(per.get(id)||0)+weight)}
  for(const [id,v] of [...per].sort((a,b)=>b[1]-a[1]).slice(0,90))add(id,v)
 }
 return [...votes].sort((a,b)=>b[1]-a[1]).slice(0,100).map(([i])=>({i,score:ygoCatalogNameScore(p,db.cards[i])})).sort((a,b)=>b.score-a.score).filter(x=>x.score>=.56).slice(0,12)
}
function ygoCatalogRow(db,i,print,p,match,identity){
 const card=db.cards[i],language=ygoCatalogLanguage(p,card),preferred=p.lang==='en'||language==='Englisch'?'en':'de',name=preferred==='de'&&card[1]?card[1]:card[2]||card[1],actual=print[0],number=match?.number||ygoCatalogLocalizedCode(actual,language),set=db.meta.sets[print[1]],rarity=db.meta.rarities[print[2]],similarity=ygoCatalogNameScore(p,card),passMatch=(p.passcodes||[]).includes(String(card[0]));
 return {game:'Yu-Gi-Oh!',name,number,readCode:match?.readCode,ocrCorrected:!!match?.corrected,ocrCost:match?.cost??99,set:set?.[0]||'',release:set?.[1]||'',rarity,text:'',type:'',details:'',catalogId:String(card[0]),language,textLanguage:card[1]&&preferred==='de'?'Deutsch':'Englisch',score:(match?40-12*(match.cost||0):0)+(passMatch?30:0)+Math.round(similarity*30),exact:!!match&&!match.corrected,numberMatch:!!match,identityMatch:identity||passMatch,passMatch,similarity,source:'Lokaler YGOPRODeck-Katalog',edition:p.edition||'',variants:[],image:'https://images.ygoprodeck.com/images/cards_small/'+card[0]+'.jpg',images:[],catalogLocal:true,catalogActual:actual,provisional:!match}
}
function ygoCatalogFind(db,p){
 const matched=new Map(),byCard=new Map(),identity=new Map();
 const remember=(i,print,match)=>{const key=i+'|'+print.join('|');const old=matched.get(key);if(!old||match.cost<old.match.cost)matched.set(key,{i,print,match})};
 const codes=(p.codes||[]).slice(0,12);
 for(const id of p.passcodes||[]){const i=db.ids.get(String(id));if(i!==undefined)identity.set(i,1.1)}
 for(const code of codes){
  const norm=scset(code);for(const {i,print} of db.codes.get(norm)||[]){const match=scanYgoPrintCode({...p,codes:[code]},print[0],!p.manual);if(match)remember(i,print,match)}
  if(p.manual)continue;
  const parts=scanYgoSplit(code);if(!parts)continue;
  const prefixes=[...db.prefixes.keys()].map(prefix=>({prefix,cost:scanYgoOcrDistance(parts.prefix,prefix,false)})).filter(x=>x.cost<=.90).sort((a,b)=>a.cost-b.cost).slice(0,10);
  for(const {prefix} of prefixes)for(const {i,print} of db.prefixes.get(prefix)||[]){const match=scanYgoPrintCode({...p,codes:[code]},print[0],true);if(match)remember(i,print,match)}
 }
 // The name can identify the card even when no set number was read at all.
 for(const {i,score} of ygoCatalogNameCandidates(db,p))if(score>=.62)identity.set(i,Math.max(score,identity.get(i)||0))
 // Cross-check all actual printings of independently identified cards.
 for(const [i,score] of identity){
  const card=db.cards[i];
  for(const print of card[3]){
   const match=scanYgoPrintCode(p,print[0],!p.manual);if(match)remember(i,print,match)
  }
 }
 let out=[];
 for(const {i,print,match} of matched.values()){
  const row=ygoCatalogRow(db,i,print,p,match,identity.has(i));out.push(row);byCard.set(i,true)
 }
 // If only the name/password is usable, keep all verified catalogue editions for selection.
 const bestIdentity=[...identity].sort((a,b)=>b[1]-a[1]).slice(0,5);
 for(const [i,score] of bestIdentity){
  if(byCard.has(i)||score<.62)continue;
  for(const print of db.cards[i][3])out.push(ygoCatalogRow(db,i,print,p,null,true))
 }
 return out.sort((a,b)=>b.score-a.score||String(b.release).localeCompare(String(a.release)))
}
async function scanYgoLocalFirst(p){
 const db=await ygoCatalogLoad();
 if(!db)return scanYgo(p);
 const local=ygoCatalogFind(db,p);
 // Do not fetch the full card list or search the network repeatedly for known cards.
 if(local.length)return local;
 // A brand new release can be absent from the bundled snapshot. Only invoke the slow
 // online fallback for a plausible full code or an explicit manual search.
 if(p.manual||(p.codes||[]).some(code=>{const x=scanYgoSplit(code);return x&&/^[A-Z]?\d{2,4}$/.test(x.serial)}))return scanYgo(p);return []
}
function ygoCatalogSetChoice(s,p,identityId){
 const result=document.getElementById('scResult'),rows=s.candidates.filter(c=>c.catalogId===identityId),card=rows[0];if(!card||!result)return;
 const grouped=new Map();
 for(const c of rows){const key=c.number+'|'+c.set;if(!grouped.has(key))grouped.set(key,c)}
 const hint=c=>Math.min(99,...(p.codes||[]).map(x=>{const a=scanYgoSplit(x),b=scanYgoSplit(c.number);return a&&b?scanYgoOcrDistance(a.prefix,b.prefix,false)+scanYgoOcrDistance(a.serial,b.serial,true):99}));
 const editions=[...grouped.values()].sort((a,b)=>Number(b.numberMatch)-Number(a.numberMatch)||a.ocrCost-b.ocrCost||hint(a)-hint(b)||String(b.release).localeCompare(String(a.release)));
 result.innerHTML='<section class="sc-result"><h3>'+esc(card.name)+'</h3><div class="sc-info">'+(card.image?'<img alt="Kartenreferenz" src="'+esc(card.image)+'">':'')+'<div><b>Karte im Katalog gefunden</b><p>Bitte die gedruckte Setnummer auswählen. Bei '+editions.length+' bekannten Ausgaben lässt sich das genaue Set nicht allein aus dem Namen ableiten.</p></div></div><div class="field"><label>Setnummer filtern (z. B. RA02)</label><input id="scLocalSetFilter" autocomplete="off" placeholder="Setkürzel oder Nummer"></div><div class="field"><label>Gedruckte Setnummer / Ausgabe</label><select id="scLocalEdition"></select></div><div class="toolbar"><button class="primary" id="scUseLocalEdition" type="button" disabled>Ausgabe übernehmen</button><button type="button" id="scBackCandidates">Andere Karte</button><button type="button" id="scRescan">Erneut scannen</button></div></section>';
 const field=document.getElementById('scLocalSetFilter'),select=document.getElementById('scLocalEdition'),use=document.getElementById('scUseLocalEdition');
 let visible=editions;
 function fill(){const q=scnorm(field.value);visible=editions.filter(c=>!q||scnorm(c.number).includes(q)||scnorm(c.set).includes(q));select.innerHTML='<option value="">Ausgabe auswählen ('+visible.length+')</option>'+visible.map((c,i)=>'<option value="'+i+'">'+esc(c.number+' · '+c.set)+'</option>').join('');use.disabled=true;if(visible.length===1){select.value='0';use.disabled=false}}
 fill();field.oninput=fill;select.onchange=()=>use.disabled=select.value==='';
 use.onclick=()=>{if(s.busy||select.value==='')return;const x=visible[+select.value];if(!x)return;s.candidates=rows.filter(c=>c.number===x.number&&c.set===x.set).map(c=>({...c,numberMatch:true,provisional:true}));document.getElementById('scNumber').value=x.number;document.getElementById('scName').value=x.name;scanChoose(s,0)};
 document.getElementById('scBackCandidates').onclick=()=>{document.getElementById('scName').value='';document.getElementById('scNumber').value='';document.getElementById('scName').focus();scanMsg(s,'Anderen Kartennamen eingeben und Erneut suchen antippen.')};
 document.getElementById('scRescan').onclick=()=>scanAgain(s);document.getElementById('scMatches').textContent='';
}
async function ygoCatalogHydrate(c){
 if(!c?.catalogLocal||c.hydrated)return c;
 if(c.hydratePromise)return c.hydratePromise;
 c.hydratePromise=(async()=>{try{const lang=c.textLanguage==='Deutsch'?'&language=de':'';const data=await scanFetch(SCAN_YGO+'cardinfo.php?id='+encodeURIComponent(c.catalogId)+lang);const row=data?.data?.[0];if(row){c.text=row.desc||'';c.type=row.type||'';c.details=[row.race,row.attribute,row.level!=null?'Stufe/Rang '+row.level:'',row.atk!=null?'ATK '+row.atk:'',row.def!=null?'DEF '+row.def:''].filter(Boolean).join(' · ');c.image=row.card_images?.[0]?.image_url_small||c.image;c.hydrated=true}}catch(e){}return c})().finally(()=>{delete c.hydratePromise});return c.hydratePromise
}
