'use strict';
(() => {
const KEY = 'cable-street-raiders-v2';
const RAIDS = ['Onyxia','Barrows Deep','Mount Hyjal'];
const $ = id => document.getElementById(id);
const clean = v => String(v ?? '').trim();
const norm = v => clean(v).normalize('NFKC').toLowerCase();
const cfg = window.CABLE_RAIDERS_FIREBASE_CONFIG;
const configured = !!(cfg && cfg.apiKey && cfg.projectId && cfg.appId);
const blank = () => ({version:2,batches:[]});
function load() {try {const v=JSON.parse(localStorage.getItem(KEY));if(v && v.version===2 && Array.isArray(v.batches))return v;}catch{}return blank();}
let data=load(), raid=RAIDS[0], pending={reserve:null,loot:null}, remote=null, isAdmin=!configured;
function status(message,error=false){for(const id of ['status','publicStatus']){const el=$(id);if(el){el.textContent=message;el.className=error?'muted error':'muted ok';}}}
function save(){try{localStorage.setItem(KEY,JSON.stringify(data));return true;}catch{status('Local storage failed. Download a backup before leaving.',true);return false;}}
function validDate(s){if(!/^\d{4}-\d\d-\d\d$/.test(s))return false;const d=new Date(s+'T12:00:00Z');return !isNaN(d) && d.toISOString().slice(0,10)===s;}

function parseDelimited(s,delimiter){
  s=s.replace(/^\uFEFF/,'');const lines=[];let row=[],cell='',quoted=false;
  for(let i=0;i<s.length;i++){
    const c=s[i];
    if(c==='"'){if(quoted&&s[i+1]==='"'){cell+='"';i++;}else if(!cell.trim()||quoted)quoted=!quoted;else cell+=c;}
    else if(c===delimiter&&!quoted){row.push(cell);cell='';}
    else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&s[i+1]==='\n')i++;row.push(cell);if(row.some(v=>clean(v)))lines.push(row);row=[];cell='';}
    else cell+=c;
  }
  if(quoted)throw Error('The CSV contains an unclosed quoted field.');
  row.push(cell);if(row.some(v=>clean(v)))lines.push(row);
  return lines;
}
function csv(s){
  const first=s.slice(0,12000);
  const guesses=[',',';','\t','|'].map(delim=>{
    try{const rows=parseDelimited(first,delim);const counts=rows.slice(0,15).map(r=>r.length).filter(n=>n>1);
      const common=counts.length?Math.max(...counts.map(n=>counts.filter(x=>x===n).length)):0;
      return {delim,score:common*10+(counts.length?Math.max(...counts):0),rows};
    }catch{return {delim,score:0};}
  }).sort((a,b)=>b.score-a.score);
  const delim=guesses[0].score>0?guesses[0].delim:',';
  return {rows:parseDelimited(s,delim),delimiter:delim};
}
const aliases={
  name:['name','character','character name','charactername','character names','player','player name','playername','player names','recipient','winner','looted by','looter','reserver','reserved by','player character','character realm','character / realm','character-realm'],
  item:['item','item name','itemname','item names','loot','loot item','loot name','lootname','item title','item link','itemlink','item id / name','softres','soft reserve','soft reservation','reserved item','reserved items','reservation','reserve','item reserved','reserved loot','reserves','softres item','softres item name','itemname/id'],
  date:['date','award date','timestamp','time','received at','awarded at','loot date','date awarded']
};
const normalizeHeader=h=>norm(h).replace(/[\uFEFF\u00A0]/g,' ').replace(/[_./\\-]+/g,' ').replace(/\s+/g,' ').replace(/[^a-z0-9 ]/g,'').trim();
function head(headers,key){
  const normalized=headers.map(normalizeHeader),list=aliases[key].map(normalizeHeader);
  let index=normalized.findIndex(h=>list.includes(h));
  if(index>=0)return index;
  const patterns=key==='name'?[/(?:^| )(?:character|player|reserver|recipient|winner|looter)(?: |$)/]:
    key==='item'?[/(?:^| )(?:item|loot|softres|reserve|reservation)(?: |$)/]:
    [/(?:^| )(?:date|awarded at|received at)(?: |$)/];
  const excluded=key==='name'?/guild|class|account|discord|note|realm only|id$/:
    key==='item'?/count|quantity|number|amount|total|status|points|limit|boss|chance|id$/:
    /time zone|timezone/;
  index=normalized.findIndex(h=>!excluded.test(h)&&patterns.some(p=>p.test(h)));
  return index;
}
function detectHeader(rows,type){
  let found=null;
  for(let offset=0;offset<Math.min(16,rows.length-1);offset++){
    const headers=rows[offset],n=head(headers,'name'),i=head(headers,'item'),d=head(headers,'date');
    if(n>=0&&i>=0&&n!==i){found={offset,headers,name:n,item:i,date:d};break;}
  }
  return found;
}
function getDate(v,fallback){v=clean(v);if(!v)return fallback;const m=v.match(/^(\d{4}-\d{2}-\d{2})(?:$|[T ])/);if(m&&validDate(m[1]))return m[1];const d=v.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/);if(d){const iso=d[3]+'-'+d[2].padStart(2,'0')+'-'+d[1].padStart(2,'0');if(validDate(iso))return iso;}throw Error('Invalid loot date: '+v+'. Use YYYY-MM-DD or DD/MM/YYYY.');}
function candidateRows(rows){
  let index=0,score=-1;
  for(let j=0;j<Math.min(16,rows.length-1);j++){
    const line=rows[j];const filled=line.filter(x=>clean(x)).length;
    const value=(filled>=2?filled:0)+(head(line,'name')>=0?5:0)+(head(line,'item')>=0?5:0);
    if(value>score){index=j;score=value;}
  }
  return index;
}
function prepare(s,type,date,mapping){
  if(s.length>350000)throw Error('CSV exceeds 350 KB. Split into smaller files.');
  const parsed=csv(s),rows=parsed.rows;
  if(rows.length<2)throw Error('The file has too few rows to import.');
  const auto=detectHeader(rows,type);
  const offset=mapping?Number(mapping.offset):auto?.offset;
  if(offset==null)throw Error('Cannot identify the character and item columns automatically. Choose them using the column selectors below.');
  const n=mapping?Number(mapping.name):auto.name,i=mapping?Number(mapping.item):auto.item;
  const d=mapping?(mapping.date===''?-1:Number(mapping.date)):auto.date;
  if(!Number.isInteger(offset)||!Number.isInteger(n)||!Number.isInteger(i)||n<0||i<0||n===i)throw Error('Select different Character and Item columns.');
  const headers=rows[offset]||[];
  let entries=[],skipped=0,duplicates=0,seen=new Set();
  for(const line of rows.slice(offset+1)){
    const name=clean(line[n]),item=clean(line[i]);
    if(!name||!item||name.length>150||item.length>350){skipped++;continue;}
    if(normalizeHeader(name)===normalizeHeader(headers[n])&&normalizeHeader(item)===normalizeHeader(headers[i])){skipped++;continue;}
    const k=norm(name)+'|'+norm(item);
    if(type==='reserve'){
      if(seen.has(k)){duplicates++;continue;}seen.add(k);entries.push({name,item});
    }else entries.push({name,item,date:getDate(d>=0?line[d]:'',date)});
  }
  if(!entries.length||entries.length>1000)throw Error('Import must contain between 1 and 1000 valid character/item records. Check the detected columns.');
  if(entries.length<Math.max(1,Math.floor((rows.length-offset-1)*.25)))throw Error('Too many incomplete records. Check the selected Character and Item columns.');
  return {entries,skipped,duplicates,headers,delimiter:parsed.delimiter,offset,name:n,item:i,date:d,automatic:!mapping};
}
function mappingUI(type,raw){
  const root=$(type+'Mapping');root.replaceChildren();
  const parsed=csv(raw),rows=parsed.rows,auto=detectHeader(rows,type);
  const offset=auto?.offset??candidateRows(rows),headers=rows[offset]||[];
  if(headers.length<2){root.textContent='The file does not look like a column-based CSV. Please export a table with character and reserved item information.';return;}
  const title=document.createElement('p');title.className='muted';title.textContent='Column matching · If the preview is incorrect, choose the columns manually:';
  root.appendChild(title);
  const group=document.createElement('div');group.className='formgrid';
  function selector(labelText,choices,selected){
    const label=document.createElement('label');label.textContent=labelText;
    const select=document.createElement('select');select.setAttribute('aria-label',labelText);
    for(const choice of choices){const option=document.createElement('option');option.value=String(choice.value);option.textContent=choice.label;select.appendChild(option);}
    select.value=String(selected);label.appendChild(select);group.appendChild(label);return select;
  }
  const opts=headers.map((value,i)=>({value:i,label:(i+1)+': '+(clean(value)||'(unnamed column)')}));
  const detectedName=auto?.name??head(headers,'name');
  const n=selector('Character / player',opts,detectedName>=0?detectedName:0);
  const itemIndex=auto?.item??head(headers,'item');
  const it=selector('Reserved item / awarded item',opts,itemIndex>=0?itemIndex:Math.min(1,headers.length-1));
  let dt=null;
  if(type==='loot')dt=selector('Award date (optional)',[{value:'',label:'Use selected default date'},...opts],auto?.date>=0?auto.date:'');
  const btn=document.createElement('button');btn.type='button';btn.className='btn';btn.textContent='Preview selected columns';
  btn.addEventListener('click',()=>fileChange(type,{offset,name:n.value,item:it.value,date:dt?.value??''}));
  root.appendChild(group);root.appendChild(btn);
}
function events(which){const result=[];for(const b of data.batches.filter(b=>b.raid===which)){b.entries.forEach((e,i)=>{if(e.name&&e.item)result.push({type:b.type,name:e.name,item:e.item,date:b.type==='loot'?e.date:b.date,id:b.id,index:i});});}result.sort((a,b)=>a.date.localeCompare(b.date)||(a.type==='reserve'?0:1)-(b.type==='reserve'?0:1)||a.id.localeCompare(b.id)||a.index-b.index);return result;}
function calculate(which){const ledger=new Map(),loot=[];for(const e of events(which)){const key=norm(e.name)+'\u0000'+norm(e.item);if(!ledger.has(key))ledger.set(key,{name:e.name,item:e.item,points:0,reserves:0,loot:0,last:'',history:[]});const v=ledger.get(key);v.name=e.name;v.item=e.item;v.last=e.date;if(e.type==='reserve'){v.points+=5;v.reserves++;}else{v.points=0;v.loot++;loot.push(e);}v.history.push({type:e.type,date:e.date,points:v.points});}return {members:Array.from(ledger.values()),loot};}
function td(tr,value,cls){const t=document.createElement('td');t.textContent=value;if(cls)t.className=cls;tr.appendChild(t);return t;}

function renderActivity(){
 const root=$('recentUpdates');if(!root)return;
 root.replaceChildren();
 const history=data.batches.filter(b=>b.raid===raid).slice().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,5);
 if(!history.length){const li=document.createElement('li');li.textContent='No imports for this raid yet.';root.appendChild(li);return;}
 for(const b of history){
   const li=document.createElement('li'),strong=document.createElement('strong');
   strong.textContent=b.type==='reserve'?'📜 Reservations':'🎁 Loot awarded';
   li.appendChild(strong);
   li.appendChild(document.createTextNode(' · '+b.date+' · '+b.entries.length+' records'));
   root.appendChild(li);
 }
}
function render(){document.querySelectorAll('.raid').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.raid===raid)));$('raidTitle').textContent=raid;const result=calculate(raid),m=result.members,q=norm($('search').value);$('playersStat').textContent=new Set(m.map(x=>norm(x.name))).size;$('pointsStat').textContent=m.reduce((n,x)=>n+x.points,0);$('lootStat').textContent=result.loot.length;$('weeksStat').textContent=new Set(data.batches.filter(b=>b.raid===raid&&b.type==='reserve').map(b=>b.date)).size;const visible=m.filter(x=>norm(x.name).includes(q)||norm(x.item).includes(q)).sort((a,b)=>b.points-a.points||a.name.localeCompare(b.name));$('standings').replaceChildren();for(const v of visible){const tr=document.createElement('tr');const cell=td(tr,'');const det=document.createElement('details');const sum=document.createElement('summary');sum.textContent=v.name;det.appendChild(sum);const ul=document.createElement('ul');for(const h of v.history){const li=document.createElement('li');li.textContent=h.date+' · '+(h.type==='reserve'?'+5 reservation':'Item awarded; points reset')+' · Balance '+h.points;ul.appendChild(li);}det.appendChild(ul);cell.appendChild(det);td(tr,v.item);td(tr,v.points,'points');td(tr,v.reserves);td(tr,v.loot);td(tr,v.last);$('standings').appendChild(tr);}$('emptyStandings').hidden=visible.length>0;$('lootRows').replaceChildren();const awards=result.loot.filter(x=>norm(x.name).includes(q)||norm(x.item).includes(q)).reverse();for(const e of awards){const tr=document.createElement('tr');td(tr,e.date);td(tr,e.name);td(tr,e.item);td(tr,'0');$('lootRows').appendChild(tr);}$('emptyLoot').hidden=awards.length>0;renderBatches();renderActivity();}
function renderBatches(){const root=$('batchList');root.replaceChildren();const batches=data.batches.filter(b=>b.raid===raid).slice().reverse();if(!batches.length){root.textContent='No imports for this raid.';return;}for(const b of batches){const p=document.createElement('p');p.className='muted';p.append(b.date+' · '+(b.type==='reserve'?'Reservations':'Loot')+' · '+b.entries.length+' entries · '+(b.source||'Import')+' ');if(isAdmin){const btn=document.createElement('button');btn.className='smallbtn';btn.textContent='Remove import';btn.addEventListener('click',async()=>{if(!confirm('Remove this import? All points will be recalculated.'))return;btn.disabled=true;try{if(remote)await remote.remove(b.id);else{const old=data.batches;data.batches=old.filter(x=>x.id!==b.id);if(!save()){data.batches=old;return;}render();}status('Import removed.');}catch(e){status('Deletion failed: '+e.message,true);}finally{btn.disabled=false;}});p.appendChild(btn);}root.appendChild(p);}}

let maintenanceBusy=false;
const maintenanceBox=()=> $('maintenanceStatus');
function maintenanceStatus(message,error=false){
  const el=maintenanceBox();if(!el)return;
  el.textContent=message;el.className=error?'muted error':'muted ok';
}
function maintenanceTargets(){
  const target=$('wipeScope')?.value||'record',character=clean($('wipeCharacter')?.value),item=clean($('wipeItem')?.value);
  if(target==='all')return {scope:target,label:'ALL raids, characters, reservations, and loot records',batches:data.batches.map(b=>({...b,entries:b.entries.slice()})),character,item};
  if(target==='raid')return {scope:target,label:'all records in '+raid,batches:data.batches.filter(b=>b.raid===raid),character,item};
  if(!character)return {scope:target,label:'',batches:[],character,item};
  const match=e=>norm(e.name)===norm(character)&&(target==='character'||norm(e.item)===norm(item));
  const affected=data.batches.filter(b=>b.raid===raid&&b.entries.some(match));
  return {scope:target,label:character+(target==='record'?' / '+item:' (all items)')+' in '+raid,batches:affected,character,item,match};
}
function maintenancePreview(){
  const el=$('wipePreview');if(!el)return;
  const scope=$('wipeScope').value,details=$('wipeDetails');
  details.hidden=scope==='all'||scope==='raid';
  $('wipeItemLabel').hidden=scope!=='record';
  const t=maintenanceTargets();
  if((scope==='character'||scope==='record')&&!t.character){el.textContent='Enter the exact character name to see matching records.';return;}
  if(scope==='record'&&!t.item){el.textContent='Enter the exact item name as shown in the ledger.';return;}
  const count=t.match?t.batches.reduce((n,b)=>n+b.entries.filter(t.match).length,0):t.batches.reduce((n,b)=>n+b.entries.length,0);
  el.textContent=count+' matching reservation/loot events across '+t.batches.length+' import batches. Removing them recalculates points from the remaining history.';
}
async function deleteMatching(){
  if(!isAdmin||maintenanceBusy)return;
  const t=maintenanceTargets();
  if((t.scope==='record'&&!t.item)||(t.scope!=='raid'&&t.scope!=='all'&&!t.character))return maintenanceStatus('Enter an exact character and item before proceeding.',true);
  if(!t.batches.length)return maintenanceStatus('No matching records found.',true);
  const eventCount=t.match?t.batches.reduce((n,b)=>n+b.entries.filter(t.match).length,0):t.batches.reduce((n,b)=>n+b.entries.length,0);
  const phrase=t.scope==='all'?'DELETE ALL':t.scope==='raid'?'DELETE '+raid:'DELETE '+t.character;
  const typed=prompt('DANGER: This will permanently remove '+eventCount+' records from '+t.label+'.\nA backup will download automatically.\nType exactly "'+phrase+'" to continue:');
  if(typed!==phrase){maintenanceStatus('Deletion cancelled; no records changed.');return;}
  if(!confirm('Final confirmation: delete '+eventCount+' events? Points and loot history will be recalculated. This cannot be undone automatically.'))return;
  maintenanceBusy=true;$('wipeApply').disabled=true;
  const backup={version:2,batches:data.batches.map(b=>({...b,entries:b.entries.map(e=>({...e}))}))};
  const stamp=new Date().toISOString().replace(/[:.]/g,'-');
  download('cable-street-backup-before-deletion-'+stamp+'.json',JSON.stringify(backup,null,2));
  maintenanceStatus('Backup downloaded. Processing deletion…');
  try{
    if(remote){
      // Rules protect administrator writes, but intentionally disallow updates.
      // To keep unrelated events, delete an affected batch and recreate its surviving entries.
      // Each batch is restored best-effort if recreation fails.
      for(const b of t.batches){
        const surviving=t.match?b.entries.filter(e=>!t.match(e)):[];
        const replacement={type:b.type,raid:b.raid,date:b.date,source:b.source||'Import',entries:surviving,createdAt:b.createdAt||new Date().toISOString()};
        await remote.remove(b.id);
        if(surviving.length){
          try{await remote.add(b.id,replacement);}
          catch(error){
            try{await remote.add(b.id,{type:b.type,raid:b.raid,date:b.date,source:b.source||'Import',entries:b.entries,createdAt:b.createdAt||new Date().toISOString()});}
            catch(restoreError){throw Error('Could not restore batch '+b.id+'. Use the downloaded backup. Original error: '+error.message+'; rollback error: '+restoreError.message);}
            throw Error('Could not rewrite batch '+b.id+'. The original batch was restored. '+error.message);
          }
        }
      }
    }else{
      const changed=data.batches.flatMap(b=>{
        if(!t.batches.some(a=>a.id===b.id))return [b];
        const remain=t.match?b.entries.filter(e=>!t.match(e)):[];
        return remain.length?[{...b,entries:remain}]:[];
      });
      const previous=data;data={version:2,batches:changed};
      if(!save()){data=previous;throw Error('Could not save local changes.');}
    }
    maintenanceStatus('Deleted '+eventCount+' events. The remaining points and loot history will reflect the change.');
    $('wipeCharacter').value='';$('wipeItem').value='';render();maintenancePreview();
  }catch(error){maintenanceStatus('Deletion stopped: '+error.message+' Review the backup and remaining records before retrying.',true);}
  finally{maintenanceBusy=false;$('wipeApply').disabled=!isAdmin;}
}
async function fileChange(type,mapping){
  pending[type]=null;$(type+'Apply').disabled=true;
  const file=$(type+'File').files[0];
  if(!file){$(type+'Mapping')?.replaceChildren();return;}
  try{
    const date=$(type+'Date').value;
    if(!validDate(date))throw Error('Select a valid YYYY-MM-DD raid date.');
    const raw=await file.text();
    if(!mapping)mappingUI(type,raw);
    const p=prepare(raw,type,date,mapping||null);
    pending[type]={type,date,raid,source:file.name.slice(0,180),entries:p.entries};
    const example=p.entries.slice(0,8).map(x=>x.name+' → '+x.item).join('; ');
    $(type+'Preview').textContent='Ready to review: '+p.entries.length+' character/item records. '+(type==='reserve'?'+5 per unique character/item':'Only the awarded item is reset')+'. Skipped incomplete: '+p.skipped+'. Deduplicated: '+p.duplicates+'. Detected separator: '+(p.delimiter==='\t'?'tab':p.delimiter)+'. Sample: '+example;
    $(type+'Apply').disabled=!isAdmin;
  }catch(e){$(type+'Preview').textContent=e.message;status(e.message,true);}
}
async function documentId(p){if(p.type==='reserve')return 'reserve_'+p.raid.toLowerCase().replace(/[^a-z0-9]+/g,'-')+'_'+p.date;const canonical=JSON.stringify({raid:p.raid,type:p.type,date:p.date,entries:p.entries.map(x=>({name:norm(x.name),item:norm(x.item),date:x.date})).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)))});if(!crypto?.subtle)throw Error('HTTPS required for loot import hashing.');const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical));return 'loot_'+Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');}
async function apply(type){const p=pending[type];if(!p||!isAdmin)return;if(p.type==='reserve'&&data.batches.some(b=>b.raid===p.raid&&b.type==='reserve'&&b.date===p.date)){status('A reservation import already exists for this raid and date. Remove it before replacing.',true);return;}const button=$(type+'Apply');button.disabled=true;try{const id=await documentId(p);if(data.batches.some(b=>b.id===id))throw Error('Duplicate import.');if(remote)await remote.add(id,p);else{data.batches.push({...p,id});if(!save()){data.batches.pop();return;}render();}pending[type]=null;$(type+'File').value='';$(type+'Mapping')?.replaceChildren();$(type+'Preview').textContent='Import complete.';status('Imported '+p.entries.length+' records.');}catch(e){status('Import failed: '+e.message,true);button.disabled=false;}}
function download(name,contents){const u=URL.createObjectURL(new Blob([contents],{type:'application/json'}));const a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),2000);}
async function restore(){const f=$('restoreFile').files[0];if(!f)return;try{if(remote)throw Error('Shared-database restore is disabled to prevent duplicate records.');const v=JSON.parse(await f.text());if(v.version!==2||!Array.isArray(v.batches)||v.batches.length>10000||!v.batches.every(b=>RAIDS.includes(b.raid)&&['reserve','loot'].includes(b.type)&&validDate(b.date)&&Array.isArray(b.entries)&&b.entries.length>0&&b.entries.length<=1000&&b.entries.every(e=>typeof e.name==='string'&&typeof e.item==='string'&&e.name.length>0&&e.item.length>0&&(b.type==='reserve'||validDate(e.date)))))throw Error('Invalid v2 Raiders backup.');if(!confirm('Replace ALL local Raiders records?'))return;const old=data;data=v;if(!save()){data=old;return;}render();status('Backup restored.');}catch(e){status(e.message,true);}finally{$('restoreFile').value='';}}
function setAdmin(v){isAdmin=v;if($('wipeApply'))$('wipeApply').disabled=!v||maintenanceBusy;$('manage').hidden=!v;$('adminAuth').hidden=!configured;$('adminTools').hidden=!v;for(const t of ['reserve','loot'])$(t+'Apply').disabled=!v||!pending[t];render();}
async function initFirebase(){if(!configured){$('mode').textContent='Local prototype · Changes only visible in this browser';$('adminAuth').hidden=true;setAdmin(true);return;}setAdmin(false);$('mode').textContent='Connecting to shared Firebase database…';try{const [appLib,fireLib,authLib]=await Promise.all([import('https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js'),import('https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js'),import('https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js')]);const app=appLib.initializeApp(cfg),db=fireLib.getFirestore(app),auth=authLib.getAuth(app);remote={add:(id,p)=>fireLib.setDoc(fireLib.doc(db,'raiders_batches',id),{...p,createdAt:new Date().toISOString()}),remove:id=>fireLib.deleteDoc(fireLib.doc(db,'raiders_batches',id))};data=blank();render();fireLib.onSnapshot(fireLib.collection(db,'raiders_batches'),snap=>{data={version:2,batches:snap.docs.map(d=>({...d.data(),id:d.id})).filter(b=>RAIDS.includes(b.raid)&&['reserve','loot'].includes(b.type)&&Array.isArray(b.entries))};render();$('sync').textContent=snap.metadata.fromCache?'Showing cached data':'Standings synchronized';},e=>{status('Shared standings unavailable: '+e.message,true);$('sync').textContent='Synchronization error';});$('loginForm').addEventListener('submit',async e=>{e.preventDefault();$('loginBtn').disabled=true;try{await authLib.signInWithEmailAndPassword(auth,$('adminEmail').value,$('adminPassword').value);$('adminPassword').value='';}catch(err){status('Login failed: '+err.message,true);}finally{$('loginBtn').disabled=false;}});$('logoutBtn').addEventListener('click',()=>authLib.signOut(auth));authLib.onAuthStateChanged(auth,async user=>{if(!user){setAdmin(false);$('loginForm').hidden=false;$('signedIn').hidden=true;return;}let canAdmin=false;try{const d=await fireLib.getDoc(fireLib.doc(db,'raiders_admins',user.uid));canAdmin=d.exists()&&d.data().enabled===true;}catch(e){status('Cannot verify administrator rights: '+e.message,true);}setAdmin(canAdmin);$('loginForm').hidden=true;$('signedIn').hidden=false;$('signedInMessage').textContent=canAdmin?'Administrator: '+user.email:'Signed in without administrator privileges';});}catch(e){setAdmin(false);$('mode').textContent='Firebase not connected';status('Firebase initialization failed: '+e.message,true);}}
const now=new Date(),today=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0');$('reserveDate').value=today;$('lootDate').value=today;document.querySelectorAll('.raid').forEach(el=>el.addEventListener('click',()=>{raid=el.dataset.raid;pending={reserve:null,loot:null};for(const t of ['reserve','loot']){$(t+'File').value='';$(t+'Preview').textContent='Select a CSV file to preview it.';$(t+'Mapping')?.replaceChildren();$(t+'Apply').disabled=true;}maintenancePreview();render();}));$('search').addEventListener('input',render);for(const t of ['reserve','loot']){$(t+'File').addEventListener('change',()=>fileChange(t));$(t+'Date').addEventListener('change',()=>{if($(t+'File').files[0])fileChange(t);});$(t+'Apply').addEventListener('click',()=>apply(t));}$('exportBtn').addEventListener('click',()=>download('cable-street-raiders-v2-backup.json',JSON.stringify(data,null,2)));$('restoreFile').addEventListener('change',restore);if($('wipeScope')){$('wipeScope').addEventListener('change',maintenancePreview);$('wipeCharacter').addEventListener('input',maintenancePreview);$('wipeItem').addEventListener('input',maintenancePreview);$('wipeApply').addEventListener('click',deleteMatching);maintenancePreview();}render();initFirebase();
})();