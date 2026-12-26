'use strict';
(() => {
const RAIDS=['Onyxia','Barrows Deep','Mount Hyjal'];
const $=id=>document.getElementById(id);
const norm=v=>String(v??'').trim().normalize('NFKC').toLowerCase();
let raid=RAIDS[0], batches=[];
function status(message,error=false){for(const id of ['publicStatus']){const el=$(id);if(el){el.textContent=message;el.className=error?'muted error':'muted ok';}}}
function events(which){
  const result=[];
  for(const b of batches.filter(b=>b.raid===which)){
    (b.entries||[]).forEach((e,i)=>{
      if(e.name&&e.item)result.push({type:b.type,name:e.name,item:e.item,date:b.type==='loot'?e.date:b.date,id:b.id,index:i});
    });
  }
  result.sort((a,b)=>a.date.localeCompare(b.date)||(a.type==='reserve'?0:1)-(b.type==='reserve'?0:1)||a.id.localeCompare(b.id)||a.index-b.index);
  return result;
}
function calculate(which){
  const ledger=new Map(),loot=[];
  for(const e of events(which)){
    const key=norm(e.name)+'\u0000'+norm(e.item);
    if(!ledger.has(key))ledger.set(key,{name:e.name,item:e.item,points:0,reserves:0,loot:0,last:'',history:[]});
    const v=ledger.get(key);v.name=e.name;v.item=e.item;v.last=e.date;
    if(e.type==='reserve'){v.points+=5;v.reserves++;}
    else{v.points=0;v.loot++;loot.push(e);}
    v.history.push({type:e.type,date:e.date,points:v.points});
  }
  return {members:Array.from(ledger.values()),loot};
}
function td(tr,value,cls){
 const cell=document.createElement('td');cell.textContent=value;if(cls)cell.className=cls;tr.appendChild(cell);return cell;
}

function renderActivity(){
 const root=$('recentUpdates');if(!root)return;
 root.replaceChildren();
 const history=batches.filter(b=>b.raid===raid).slice().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,5);
 if(!history.length){const li=document.createElement('li');li.textContent='No imports for this raid yet.';root.appendChild(li);return;}
 for(const b of history){
   const li=document.createElement('li'),strong=document.createElement('strong');
   strong.textContent=b.type==='reserve'?'📜 Reservations':'🎁 Loot awarded';
   li.appendChild(strong);
   li.appendChild(document.createTextNode(' · '+b.date+' · '+b.entries.length+' records'));
   root.appendChild(li);
 }
}
function render(){
 document.querySelectorAll('.raid').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.raid===raid)));
 $('raidTitle').textContent=raid;
 const result=calculate(raid),m=result.members,q=norm($('search').value);
 $('playersStat').textContent=new Set(m.map(x=>norm(x.name))).size;
 $('pointsStat').textContent=m.reduce((n,x)=>n+x.points,0);
 $('lootStat').textContent=result.loot.length;
 $('weeksStat').textContent=new Set(batches.filter(b=>b.raid===raid&&b.type==='reserve').map(b=>b.date)).size;
 const visible=m.filter(x=>norm(x.name).includes(q)||norm(x.item).includes(q)).sort((a,b)=>b.points-a.points||a.name.localeCompare(b.name));
 $('standings').replaceChildren();
 for(const v of visible){
   const tr=document.createElement('tr'),cell=td(tr,'');
   const det=document.createElement('details'),sum=document.createElement('summary');sum.textContent=v.name;det.appendChild(sum);
   const ul=document.createElement('ul');
   for(const h of v.history){const li=document.createElement('li');li.textContent=h.date+' · '+(h.type==='reserve'?'+5 reservation':'Item awarded; points reset')+' · Balance '+h.points;ul.appendChild(li);}
   det.appendChild(ul);cell.appendChild(det);td(tr,v.item);td(tr,v.points,'points');td(tr,v.reserves);td(tr,v.loot);td(tr,v.last);$('standings').appendChild(tr);
 }
 $('emptyStandings').hidden=visible.length>0;
 $('lootRows').replaceChildren();
 const awards=result.loot.filter(x=>norm(x.name).includes(q)||norm(x.item).includes(q)).reverse();
 for(const e of awards){const tr=document.createElement('tr');td(tr,e.date);td(tr,e.name);td(tr,e.item);td(tr,'0');$('lootRows').appendChild(tr);}
 $('emptyLoot').hidden=awards.length>0;renderActivity();
}
async function initialize(){
 const cfg=window.CABLE_RAIDERS_FIREBASE_CONFIG;
 if(!(cfg&&cfg.apiKey&&cfg.projectId&&cfg.appId)){
   $('mode').textContent='Shared standings are not configured.';
   status('Please contact a raid administrator.',true);render();return;
 }
 $('mode').textContent='Connecting to the shared guild ledger…';
 try{
   const [appLib,fireLib]=await Promise.all([
      import('https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js'),
      import('https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js')
   ]);
   const app=appLib.initializeApp(cfg),db=fireLib.getFirestore(app);
   fireLib.onSnapshot(fireLib.collection(db,'raiders_batches'),snap=>{
     batches=snap.docs.map(d=>({...d.data(),id:d.id})).filter(b=>RAIDS.includes(b.raid)&&['reserve','loot'].includes(b.type)&&Array.isArray(b.entries));
     $('mode').textContent='Shared guild ledger';
     $('sync').textContent=snap.metadata.fromCache?'Showing cached data':'Standings synchronized';
     status('');render();
   },e=>{$('mode').textContent='Data connection unavailable';$('sync').textContent='';status('Could not load shared standings: '+e.message,true);});
 }catch(e){$('mode').textContent='Data connection unavailable';status('Could not initialize Firebase: '+e.message,true);}
}
document.querySelectorAll('.raid').forEach(el=>el.addEventListener('click',()=>{raid=el.dataset.raid;render();}));
$('search').addEventListener('input',render);
render();initialize();
})();
