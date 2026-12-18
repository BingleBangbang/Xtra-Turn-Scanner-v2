const $=s=>document.querySelector(s);
const DBKEY='xtra-turn-mtg-stock-v1';
let stock=loadStock(), stream=null, deferredInstall=null, scanImage=null;
function loadStock(){try{return JSON.parse(localStorage.getItem(DBKEY)||'[]')}catch{return []}}
function persist(){localStorage.setItem(DBKEY,JSON.stringify(stock));render()}
function money(v){return '£'+Number(v||0).toFixed(2)}
function esc(s=''){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function id(){return crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random()}
function tab(name){if(window.xtraTurnShowTab){window.xtraTurnShowTab(name);return;}document.querySelectorAll('.tab').forEach(b=>b.classList.toggle('active',b.dataset.tab===name));document.querySelectorAll('.panel').forEach(p=>{const active=p.id===name;p.classList.toggle('active',active);p.hidden=!active;p.style.display=active?'block':'none';});}
document.querySelectorAll('.tab').forEach(b=>b.addEventListener('click',()=>tab(b.dataset.tab)));
window.addEventListener('error',e=>{const status=document.querySelector('#scanStatus');if(status)status.textContent='App error: '+(e.message||'An unexpected error occurred')+'. Navigation should remain available.';});
function render(){
 const total=stock.reduce((a,c)=>a+Number(c.quantity||0),0), value=stock.reduce((a,c)=>a+Number(c.quantity||0)*Number(c.price||0),0);
 $('#uniqueCount').textContent=stock.length;$('#totalCount').textContent=total;$('#totalValue').textContent=money(value);
 const q=$('#search').value.toLowerCase(), foil=$('#foilFilter').value, sort=$('#sort').value;
 let rows=stock.filter(c=>(foil==='all'||c.finish===foil)&&[c.name,c.set,c.number].join(' ').toLowerCase().includes(q));
 rows.sort((a,b)=>sort==='quantity'?b.quantity-a.quantity:sort==='value'?b.price-a.price:sort==='recent'?b.created-a.created:a.name.localeCompare(b.name));
 $('#cards').innerHTML=rows.length?rows.map(c=>`<article class="card">
 <img class="thumb" src="${esc(c.image||'')}" onerror="this.style.visibility='hidden'" alt="">
 <div><h3>${esc(c.name)}</h3><div class="meta">${esc(c.set||'Set unknown')} · #${esc(c.number||'—')} · ${esc(c.finish||'nonfoil')}</div>
 <div class="meta">${c.priceSource==='manual'?'Manual price':c.priceSource==='scryfall'?'Scryfall reference (not UK listing)':'Price not set'}</div>
 <div class="card-actions"><button class="mini" data-edit="${c.id}">Edit</button><button class="mini" data-plus="${c.id}">+1</button><a class="mini" target="_blank" rel="noopener" href="${esc(c.cardmarket||'https://www.cardmarket.com/en/Magic/Products/Search?searchString='+encodeURIComponent(c.name))}">Cardmarket</a></div></div>
 <div><div class="price">${money(c.price)}</div><div class="qty">Qty ${c.quantity}</div></div></article>`).join(''):'<div class="empty">No cards match your search.</div>';
 document.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>editCard(b.dataset.edit));
 document.querySelectorAll('[data-plus]').forEach(b=>b.onclick=()=>{let c=stock.find(x=>x.id===b.dataset.plus);c.quantity++;persist()});
}
$('#search').oninput=render;$('#sort').onchange=render;$('#foilFilter').onchange=render;
function addCard(c){
 const key=[c.scryfallId||'',c.name.toLowerCase(),c.setCode||'',c.number||'',c.finish||'nonfoil'].join('|');
 const existing=stock.find(x=>x.key===key);
 if(existing){existing.quantity+=Number(c.quantity||1)}else stock.push({...c,id:id(),key,quantity:Number(c.quantity||1),price:Number(c.price||0),created:Date.now()});
 persist();tab('collection');
}
function editCard(cardId){
 const c=stock.find(x=>x.id===cardId), f=$('#editForm');if(!c)return;
 for(const k of ['id','name','set','number','quantity','price','finish'])f.elements[k].value=k==='set'?c.set||'':c[k]??'';
 $('#priceNote').textContent=c.priceSource==='scryfall'?'Reference price only. It is not verified as the lowest UK seller listing.':'Prices are stored in GBP and can be edited manually.';
 $('#editDialog').showModal();
}
$('#closeDialog').onclick=()=>$('#editDialog').close();
$('#editForm').onsubmit=e=>{e.preventDefault();const f=e.target,c=stock.find(x=>x.id===f.elements.id.value);if(c){c.name=f.elements.name.value.trim();c.set=f.elements.set.value;c.number=f.elements.number.value;c.quantity=Number(f.elements.quantity.value);c.price=Number(f.elements.price.value||0);c.finish=f.elements.finish.value;c.priceSource='manual';c.key=[c.scryfallId||'',c.name.toLowerCase(),c.setCode||'',c.number||'',c.finish].join('|');persist()}$('#editDialog').close()};
$('#deleteCard').onclick=()=>{const cardId=$('#editForm').elements.id.value;if(confirm('Remove this printing from your stock?')){stock=stock.filter(x=>x.id!==cardId);persist();$('#editDialog').close()}};
$('#exportBtn').onclick=()=>{
 const headers=['Card Name','Set','Card Number','Finish','Number in stock','Price GBP','Cardmarket Link','Stock Value GBP','Price Source'];
 const rows=stock.map(c=>[c.name,c.set,c.number,c.finish,c.quantity,c.price,c.cardmarket||'',(c.quantity*c.price).toFixed(2),c.priceSource||'manual']);
 const csv=[headers,...rows].map(r=>r.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(',')).join('\r\n');
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));a.download='Xtra-Turn-MTG-Stock.csv';a.click();URL.revokeObjectURL(a.href);
};
async function lookup(name,target){
 if(!name.trim())return;target.innerHTML='<div class="status">Searching card catalogue…</div>';
 try{
  const res=await fetch('https://api.scryfall.com/cards/search?q='+encodeURIComponent('!"'+name.trim()+'"')+'&unique=prints&order=released');
  if(!res.ok)throw Error('No exact result. Try a shorter card name.');
  const data=await res.json();showMatches(data.data.slice(0,12),target);
 }catch(e){
  try{const r=await fetch('https://api.scryfall.com/cards/named?fuzzy='+encodeURIComponent(name.trim()));if(!r.ok)throw e;showMatches([await r.json()],target)}
  catch{target.innerHTML='<div class="empty">No match found. Check the spelling or add the card manually.</div>'}
 }
}
function showMatches(cards,target){
 target.innerHTML=cards.map(c=>`<div class="match"><img src="${esc(c.image_uris?.small||c.card_faces?.[0]?.image_uris?.small||'')}" alt=""><div><strong>${esc(c.name)}</strong><small>${esc(c.set_name)} · ${esc(c.collector_number)} · ${esc(c.lang||'en')}</small><small>${esc(c.finishes?.join(', ')||'finish unknown')}</small></div><button class="primary" data-select="${esc(c.id)}">Select</button></div>`).join('')||'<div class="empty">No results.</div>';
 target.querySelectorAll('[data-select]').forEach(b=>b.onclick=()=>{const c=cards.find(x=>x.id===b.dataset.select);choosePrinting(c)});
}
function choosePrinting(c){
 const finishes=c.finishes||['nonfoil'];const finish=finishes.includes('nonfoil')?'nonfoil':finishes[0];
 const priceObj=c.prices?.eur?{price:Number(c.prices.eur)*0.86,source:'scryfall'}:c.prices?.usd?{price:Number(c.prices.usd)*0.79,source:'scryfall'}:{price:0,source:'manual'};
 const cardmarket=c.purchase_uris?.cardmarket||'https://www.cardmarket.com/en/Magic/Products/Search?searchString='+encodeURIComponent(c.name);
 addCard({name:c.name,set:c.set_name,setCode:c.set,number:c.collector_number,finish,quantity:1,price:priceObj.price,priceSource:priceObj.source,scryfallId:c.id,image:c.image_uris?.normal||c.card_faces?.[0]?.image_uris?.normal||'',cardmarket,oracleId:c.oracle_id});
 alert(priceObj.price?'Added. Imported price is a rough GBP conversion of Scryfall's EUR/USD reference, not a live Cardmarket UK price. Please verify/edit it.':'Added without a price. Enter a GBP price manually.');
 $('#matches').innerHTML='';$('#manualMatches').innerHTML='';
}
$('#manualLookup').onclick=()=>lookup($('#manualName').value,$('#manualMatches'));
$('#manualName').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();lookup(e.target.value,$('#manualMatches'))}});
$('#customForm').onsubmit=e=>{e.preventDefault();const f=e.target;addCard({name:f.elements.name.value.trim(),set:f.elements.set.value,number:f.elements.number.value,quantity:Number(f.elements.quantity.value),price:Number(f.elements.price.value),finish:f.elements.finish.value,priceSource:'manual'});f.reset();f.elements.quantity.value=1};
async function startCamera(){
 try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});$('#video').srcObject=stream;$('#cameraPlaceholder').classList.add('hidden');$('#capture').disabled=false;$('#scanStatus').textContent='Camera active. Position one card in the frame and capture.'}
 catch{$('#scanStatus').textContent='Camera access was blocked or unavailable. Use “Choose photo” instead. Make sure the app is served over HTTPS.'}
}
$('#startCamera').onclick=startCamera;
function processPhoto(file){
 const url=URL.createObjectURL(file);scanImage=url;$('#capturedImage').src=url;$('#scanPreview').classList.remove('hidden');$('#scanStatus').textContent='Reading card text…';
 runOCR(url);
}
$('#capture').onclick=()=>{const v=$('#video'),can=$('#canvas');can.width=v.videoWidth;can.height=v.videoHeight;can.getContext('2d').drawImage(v,0,0);can.toBlob(b=>processPhoto(b),'image/jpeg',.92)};
$('#photoInput').onchange=e=>{if(e.target.files[0])processPhoto(e.target.files[0])};
async function runOCR(url){
 if(!window.Tesseract){$('#scanStatus').textContent='Text recognition library did not load. Enter the card name below.';return}
 try{
  const result=await Tesseract.recognize(url,'eng',{logger:m=>{if(m.status==='recognizing text')$('#scanStatus').textContent='Reading card text… '+Math.round(m.progress*100)+'%'}});
  const lines=result.data.text.split('\n').map(x=>x.trim()).filter(x=>x.length>2);
  const candidate=lines.slice(0,5).sort((a,b)=>b.length-a.length)[0]||'';
  $('#ocrName').value=candidate.replace(/[^A-Za-z0-9 ',\-:]/g,'').trim();
  $('#scanStatus').textContent='Text captured. Check the recognised name, then tap Find card. Recognition is a suggestion, not a confirmed match.';
 }catch{$('#scanStatus').textContent='Could not read text clearly. Type the card name manually.'}
}
$('#lookupBtn').onclick=()=>lookup($('#ocrName').value,$('#matches'));
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredInstall=e;$('#installBtn').classList.remove('hidden')});
$('#installBtn').onclick=async()=>{if(!deferredInstall)return;deferredInstall.prompt();await deferredInstall.userChoice;deferredInstall=null;$('#installBtn').classList.add('hidden')};
if('serviceWorker'in navigator && location.protocol.startsWith('http'))navigator.serviceWorker.register('./sw.js').catch(()=>{});
render();
