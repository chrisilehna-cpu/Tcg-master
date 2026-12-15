/* TCG Master RC19 — visual scanner integration.
 * Visual identities and printing suggestions are kept separate; no speculative saving.
 */
let tcgVisionWorker=null,tcgVisionWarm=null,tcgVisionSeq=0;
const tcgVisionPending=new Map();
function tcgVisionInit(){
 if(tcgVisionWorker)return tcgVisionWorker;
 const w=new Worker(new URL('vision-worker.js?v=19',location.href));
 const fail=err=>{for(const {reject,timer} of tcgVisionPending.values()){clearTimeout(timer);reject(err)}tcgVisionPending.clear();w.terminate();if(tcgVisionWorker===w){tcgVisionWorker=null;tcgVisionWarm=null}};
 w.onerror=e=>fail(Error(e.message||'Bilderkennung nicht verfügbar'));
 w.onmessage=e=>{const d=e.data;if(d.type==='progress'){const el=document.getElementById('scVisionStatus');if(el)el.textContent=d.message;if(scanSession?.busy&&scanActive(scanSession))scanMsg(scanSession,d.message);return}
 const p=tcgVisionPending.get(d.id);if(!p)return;tcgVisionPending.delete(d.id);clearTimeout(p.timer);if(d.type==='error')p.reject(Error(d.message));else p.resolve(d.result)};
 tcgVisionWorker=w;return w
}
async function tcgVisionAsk(kind,canvas=null,codes=null){
 if(!('Worker' in window)||!('OffscreenCanvas' in window)||!('createImageBitmap' in window)||!('DecompressionStream' in window))throw Error('Browser unterstützt die neue Bilderkennung nicht');
 const w=tcgVisionInit(),id=++tcgVisionSeq,bitmap=canvas?await createImageBitmap(canvas):null;
 return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{if(tcgVisionWorker===w){w.terminate();tcgVisionWorker=null;tcgVisionWarm=null}for(const p of tcgVisionPending.values()){clearTimeout(p.timer);p.reject(Error('Bilderkennung hat zu lange gedauert'))}tcgVisionPending.clear()},kind==='warm'?150000:kind==='recognize'?150000:45000);tcgVisionPending.set(id,{resolve,reject,timer});try{w.postMessage({id,kind,bitmap,codes},bitmap?[bitmap]:[])}catch(e){clearTimeout(timer);tcgVisionPending.delete(id);bitmap?.close();reject(e)}})
}
function tcgVisionPrepare(){
 if(tcgVisionWarm){tcgVisionWarm.then(ok=>{const el=document.getElementById('scVisionStatus');if(ok&&el)el.textContent='Bilderkennung bereit · 45.351 Referenzausgaben'});return tcgVisionWarm;}
 tcgVisionWarm=tcgVisionAsk('warm').catch(e=>{tcgVisionWarm=null;const el=document.getElementById('scVisionStatus');if(el)el.textContent='Bilderkennung derzeit nicht verfügbar – Texterkennung bleibt aktiv.';return false});
 return tcgVisionWarm
}
function tcgVisionIdentity(db,hits){
 const result=new Map();
 for(const hit of hits){
  if(!hit.code||!hit.name||!Number.isFinite(hit.score))continue;
  const rows=db.codes.get(scset(hit.code))||[],hitName=scnorm(hit.name);
  // A known printing and the matching English name identify the local card;
  // the visual catalogue often appends printing/rarity labels.
  const ids=[...new Set(rows.map(r=>r.i))].filter(i=>{const n=scnorm(db.cards[i][2]||db.cards[i][1]);return n&&(hitName===n||hitName.startsWith(n))});
  if(ids.length!==1)continue;
  const i=ids[0];let entry=result.get(i);if(!entry){entry={i,score:hit.score,prints:new Map()};result.set(i,entry)}
  entry.score=Math.max(entry.score,hit.score);const k=scset(hit.code);entry.prints.set(k,Math.max(entry.prints.get(k)||0,hit.score));
 }
 return [...result.values()].sort((a,b)=>b.score-a.score)
}
function tcgVisionPlan(db,hits,language){
 const known=tcgVisionIdentity(db,hits),top=known[0],rival=known[1];
 // Low or contradictory matches are sent through the ordinary OCR workflow.
 if(!top||top.score<.64||(rival&&top.score-rival.score<.055)||(hits[0]?.score||0)>top.score+.02)return null;
 const card=db.cards[top.i],groups=new Map();
 for(const lang of language==='Auto'?['Deutsch','Englisch']:[language])for(const print of card[3]){
  const localized=ygoCatalogLocalizedCode(print[0],lang),key=localized.toUpperCase();
  if(!groups.has(key))groups.set(key,{number:localized,language:lang,prints:[],score:top.prints.get(scset(print[0]))||0});
  groups.get(key).prints.push(print)
 }
 return {top,card,groups:[...groups.values()].sort((a,b)=>b.score-a.score),rival}
}
function tcgVisionChooseNumber(plan,rank){
 const byNumber=new Map(rank.map(r=>[r.code,r.score]));
 const sorted=plan.groups.map(g=>({...g,numberScore:byNumber.get(g.number)||0})).sort((a,b)=>b.numberScore-a.numberScore||b.score-a.score);
 const first=sorted[0],other=sorted[1];
 const numberConfirmed=!!first&&first.numberScore>=.52&&(!other||first.numberScore-other.numberScore>=.045);
 const selected=numberConfirmed?first:plan.groups[0];
 return {selected,numberConfirmed,sorted:numberConfirmed?sorted:plan.groups.map(g=>({...g,numberScore:byNumber.get(g.number)||0}))}
}
function tcgVisionRows(db,s,plan,number,language,numberConfirmed){
 const p={...scanParse(''),lang:language==='Deutsch'?'de':language==='Englisch'?'en':'',language,numberOnly:true,names:[],codes:[]};
 return number.prints.map(print=>({...ygoCatalogRow(db,plan.top.i,print,p,{number:number.number,cost:0},true),visualRecognized:true,visualMatch:plan.top.score,numberTemplateConfirmed:numberConfirmed,exact:false,provisional:true,source:'Bilderkennung + lokaler YGOPRODeck-Katalog'}));
}
function tcgVisionDisplay(s,choiceIndex=0){
 if(!scanActive(s)||!s.visionChoice)return;
 const v=s.visionChoice,g=v.groups[choiceIndex];if(!g)return;
 const verified=v.numberConfirmed&&g.number===v.initialNumber;
 s.candidates=tcgVisionRows(v.db,s,v.plan,g,g.language||v.language,verified);
 document.getElementById('scName').value=s.candidates[0].name;document.getElementById('scNumber').value=g.number;s.detectedGame='Yu-Gi-Oh!';
 scanChoose(s,0);
 const result=document.querySelector('#scResult .sc-result');if(!result)return;
 const note=document.createElement('div');note.className='notice';
 note.textContent=verified?'✓ Kartenbild und gedruckte Setnummer abgeglichen. Bitte Ausgabe und Rarität bestätigen.':'✓ Kartenmotiv erkannt. Angezeigte Setnummer ist ein Bildvorschlag – bitte mit dem Aufdruck vergleichen.';
 result.insertBefore(note,result.firstChild);
 const numberPicker=document.createElement('div');numberPicker.className='field';
 const label=document.createElement('label');label.textContent='Gedruckte Setnummer / Ausgabe';const select=document.createElement('select');select.id='scVisionEditionChoice';
 for(let i=0;i<v.groups.length;i++){const a=v.groups[i],option=document.createElement('option');option.value=String(i);option.textContent=a.number+' · '+(v.db.meta.sets[a.prints[0][1]]?.[0]||'');select.append(option)}
 select.value=String(choiceIndex);select.onchange=()=>{if(!s.busy)tcgVisionDisplay(s,+select.value)};numberPicker.append(label,select);
 const firstToolbar=result.querySelector('.toolbar');result.insertBefore(numberPicker,firstToolbar);
 const diagnostics=document.getElementById('scDiagnostics');diagnostics.textContent='Bildvergleich · '+v.plan.card[languageIndex(g.language||v.language)]+' · '+v.plan.groups.length+' bekannte Setnummern';
 scanMsg(s,'Yu-Gi-Oh! · '+s.candidates[0].name+' · '+g.number+(verified?' · Nummer erkannt':' · Ausgabe bitte bestätigen'));
 document.getElementById('scMatches').textContent='';
}
function languageIndex(l){return l==='Englisch'?2:1}
async function tcgVisionAnalyze(s,canvas){
 if(!scanActive(s))return false;
 scanMsg(s,'Kartenmotiv wird erkannt …');
 const warm=await tcgVisionPrepare();if(!warm||!scanActive(s))return false;
 const [db,hits]=await Promise.all([ygoCatalogLoad(),tcgVisionAsk('recognize',scanResize(canvas,1200))]);if(!db||!scanActive(s))return false;
 const chosen=document.getElementById('scLang').value,language=chosen==='Englisch'?'Englisch':chosen==='Auto'?'Auto':'Deutsch',plan=tcgVisionPlan(db,hits,language);
 if(!plan)return false;
 const temp=scanTrimCard(canvas),edge=scanYgoArtEdge(temp),preview=scanYgoNumberCanvas(temp,edge);
 scanMsg(s,'Karte erkannt: '+(language!=='Englisch'?plan.card[1]||plan.card[2]:plan.card[2])+' · Setnummer wird optisch abgeglichen …');
 let rank=[];try{rank=await tcgVisionAsk('numbers',preview,plan.groups.map(g=>g.number))}catch(e){/* The model still recognized the identity. */}
 if(!scanActive(s))return false;
 const selection=tcgVisionChooseNumber(plan,rank);
 if(!selection.selected)return false;
 const groups=selection.sorted,initialIndex=Math.max(0,groups.findIndex(g=>g.number===selection.selected.number));
 s.visionChoice={db,plan,groups,language,initialNumber:selection.selected.number,numberConfirmed:selection.numberConfirmed};
 const detectedLanguage=selection.selected.language||language;s.parsed={...scanParse(''),codes:selection.numberConfirmed?[selection.selected.number]:[],names:[plan.card[languageIndex(detectedLanguage)]||plan.card[2]],visual:true,language:detectedLanguage,lang:detectedLanguage==='Deutsch'?'de':'en'};
 tcgVisionDisplay(s,initialIndex);return true
}
