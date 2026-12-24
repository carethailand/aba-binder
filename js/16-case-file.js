// ── CASE FILE: the Everything archive, full Load back, Close / Reopen a case, Delete a mistake case ──
// One system: showArchiveModal (js/15) offers Everything / 1:1 only / School only; Load back reads all three; Clean up reads all three.
// The Everything file (scope 'all', v:3) = every database row of ONE client as it is stored (D.raw, with saved times and past cover days) + the same
// converted lists the other archives have (so the offline viewer and Clean up work the same way). No date limits.
// CLOSING ORDER (never change it): lock the case -> make the file -> the person saves it, then chooses it again -> the file must match the database
// row by row and must be able to rebuild the case -> type CLOSE -> only the ids that are in the file are deleted -> read again -> the case is blanked.
const _CF_ROLES=['supervisor','director','admin'];
const _CF_TABLES=['sessions','behaviors','abc_data','toilet_trips','lessons','bips','case_cover'];
const _CF_NAMES={sessions:'sessions',behaviors:'behavior logs',abc_data:'ABC entries',toilet_trips:'toilet trips',lessons:'lessons',bips:'BIPs',case_cover:'cover days',clients:'case info, notes and School days'};
const _CF_REASONS=['Finished therapy','Moved away','Stopped','Moved to another service','Other'];
function _cfIsClosed(c){return !!(c&&c.closed&&c.closed.stage==='closed');}
function _cfIsClosing(c){return !!(c&&c.closed&&c.closed.stage==='closing');}
function _cfCanClose(c){return !!(currentUser&&c)&&['supervisor','director'].includes(currentUser.role)&&(_cvCanManage(c)||((c.closed||{}).supId||'')===currentUser.id);}
function _cfClone(x){return x===undefined?undefined:JSON.parse(JSON.stringify(x));}
function _cfPlural(n,one,many){return n+' '+(n===1?one:many);}
function _cfRunning(){const a=getSessState(),b=getSupState();return !!((a&&a.started)||(b&&b.started));}
function _cfStop(title,msg,extra){modal('<div style="max-width:480px"><h3 style="margin-bottom:10px">'+esc(title)+'</h3><p style="font-size:.88rem;margin-bottom:8px">'+esc(msg)+'</p>'+(extra?'<p style="font-size:.78rem;color:var(--muted);margin-bottom:8px">'+esc(extra)+'</p>':'')+'<div style="display:flex;justify-content:flex-end;margin-top:16px"><button class="btn btn-primary" onclick="closeModal()">OK</button></div></div>');}
const _CF_INP='style="padding:6px 8px;border:1px solid var(--border);border-radius:6px;font-size:.85rem;width:100%;box-sizing:border-box"';

// ── 1. THE EVERYTHING FILE ──
// Reads every row fresh. null = any read failed: no file, nothing is erased.
async function _cfCollect(cid){
  const e=encodeURIComponent(cid),q='select=*&client_id=eq.'+e;let r;
  try{r=await Promise.all([
    sbFetch('clients','GET',null,'select=*&id=eq.'+e),
    _sbFetchAll('sessions',q+'&order=date.asc,id.asc'),_sbFetchAll('behaviors',q+'&order=date.asc,id.asc'),_sbFetchAll('abc_data',q+'&order=date.asc,id.asc'),
    _sbFetchAll('toilet_trips',q+'&order=trip_date.asc,id.asc'),_sbFetchAll('lessons',q+'&order=id.asc'),_sbFetchAll('bips',q+'&order=id.asc'),
    _sbFetchAll('case_cover',q+'&order=cover_date.asc,id.asc'),sbFetch('users','GET',null,'select=id,name,role,active,assigned_clients')
  ]);}catch(x){return null;}
  if(r.some(function(x){return !Array.isArray(x);})||r[0].length!==1)return null;
  const crow=_cfClone(r[0][0]);if(crow.sup_notif&&crow.sup_notif._closed)delete crow.sup_notif._closed;
  const client=rowToClient(crow),staff={},assigned=[];delete client.closed;
  r[8].forEach(function(u){staff[u.id]=u.name;if(_asParseAc(u.assigned_clients).indexOf(cid)>=0)assigned.push({id:u.id,name:u.name,role:u.role});});
  const D={kind:'care-binder-archive',v:3,scope:'all',app:APP_VERSION,made:_todayLocal(),madeBy:(currentUser&&currentUser.name)||'',from:'',to:'',fromDate:'',toDate:'',
    staff:staff,assigned:assigned,schoolDays:0,client:client,lessons:r[5].map(rowToLesson),bips:r[6].map(rowToBIP),
    sessions:r[1].map(rowToSession),sessOther:0,dbSess:r[1].length,behaviors:r[2].map(rowToBehavior),abc:r[3].map(rowToABC),toilet:r[4].map(rowToToilet),cover:r[7].map(_cvRow),
    raw:{clients:[crow],sessions:r[1],behaviors:r[2],abc_data:r[3],toilet_trips:r[4],lessons:r[5],bips:r[6],case_cover:r[7]}};
  const ss=client.schoolShadow||{},days=Object.keys(ss.log||{}).concat(Object.keys(ss.netLog||{})),ok=function(d){return /^\d{4}-\d\d-\d\d$/.test(d);};
  D.schoolDays=new Set(days).size;
  // the period shown on the file = the first and last date found anywhere in the record (nothing is left out because of a date)
  const js=JSON.stringify([client,D.lessons,D.bips,D.sessions,D.behaviors,D.abc,D.toilet]),all=days.filter(ok);let m;const re=/"date":"(\d{4}-\d\d-\d\d)/g;while((m=re.exec(js)))all.push(m[1]);
  all.push(D.made);all.sort();D.from=D.fromDate=all[0];D.to=D.toDate=all[all.length-1];
  const rec=D.sessions.concat(D.behaviors,D.abc,D.toilet).map(function(x){return String(x.date||'').slice(0,10);}).concat(days).filter(ok).sort();
  D.firstRecord=rec[0]||'';D.lastRecord=rec[rec.length-1]||'';
  return D;
}
function _cfSave(D){
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([buildOfflineArchiveHTML(D)],{type:'text/html'}));
  a.download=String(D.client.name||'client').replace(/[^a-z0-9]/gi,'_')+'_archive_everything_'+D.made+'.html';D.file=a.download;document.body.appendChild(a);a.click();a.remove();return a.download;
}
function _cfCountTxt(D){
  const p=[_cfPlural(D.sessions.length,'session','sessions'),_cfPlural(D.behaviors.length,'behavior log','behavior logs'),_cfPlural(D.abc.length,'ABC entry','ABC entries'),_cfPlural(D.lessons.length,'lesson','lessons'),_cfPlural(D.bips.length,'BIP','BIPs')];
  if(D.toilet.length)p.push(_cfPlural(D.toilet.length,'toilet trip','toilet trips'));if(D.schoolDays)p.push(_cfPlural(D.schoolDays,'school day','school days'));if(D.cover.length)p.push(_cfPlural(D.cover.length,'cover day','cover days'));
  return p.join(', ')+', all notes and the case setup';
}
async function _cfArchive(cid){
  toast('Collecting everything for this client…');
  const D=await _cfCollect(cid);
  if(!D){toast('⚠ Could not read all of this client’s records, so no archive was made. Please check your connection and try again.','error',9000);return;}
  const f=_cfSave(D);
  modal('<div style="max-width:480px"><h3 style="margin-bottom:10px">'+ic('archive',18)+' Archive file made</h3>'+_arcPcNote()
    +'<p style="font-size:.88rem;margin-bottom:8px">It is in your Downloads as <strong>'+esc(f)+'</strong>. Please open it, check it, and move it to the CARE drive.</p>'
    +'<p style="font-size:.82rem;color:var(--muted);margin-bottom:6px">In the file: '+esc(_cfCountTxt(D))+'.</p>'
    +'<p style="font-size:.82rem;color:var(--muted);margin-bottom:6px"><strong>Nothing has been removed from the binder.</strong> To clear old records later, use <em>Clean up from an archive file…</em> with this file.</p>'
    +'<div style="display:flex;justify-content:flex-end;margin-top:16px"><button class="btn btn-primary" onclick="closeModal()">OK</button></div></div>');
}

// ── 2. CLEAN UP FROM AN EVERYTHING FILE: choose the part and the dates, then the normal Clean up runs on that slice of the file ──
let _cfCleanF=null;
function _cfSlice(F,part,from,to){
  const sch=part==='school',inR=function(x){const d=String(x.date||'').slice(0,10);return d>=from&&d<=to;};
  const o=Object.assign({},F,{v:2,scope:part,fromDate:from,toDate:to,from:sch?from:from.slice(0,7),to:sch?to:to.slice(0,7)});delete o.raw;
  o.sessions=F.sessions.filter(inR).filter(function(x){return _arcSessIsSchool(x)===sch;});
  ['behaviors','abc'].forEach(function(k){o[k]=F[k].filter(inR).filter(function(x){return _arcIsSchool(x)===sch;});});
  o.toilet=sch?[]:(F.toilet||[]).filter(inR).filter(function(x){return !_arcIsSchool(x);});
  return o;
}
function _cfCleanPick(F,cid,fname,part){
  const bad=_cfValid(F);if(bad){_arcCleanStop(bad);return;}
  if(cid&&cid!==F.client.id){_arcCleanStop('This archive belongs to another client. Open Clean up from the page of the client the file is for, or from Admin.');return;}
  _cfCleanF={F:F,cid:cid,fname:fname};part=part==='school'?'school':'oneone';const sch=part==='school';
  modal('<div style="max-width:480px"><h3 style="margin-bottom:10px">'+ic('eraser',18)+' What do you want to clean up?</h3>'
    +'<p style="font-size:.83rem;color:var(--muted);margin-bottom:12px">This file holds everything for <strong>'+esc(F.client.name||'')+'</strong>, made '+esc(fmtDateShort(F.made))+'. Choose one part and its dates. You will see what would be removed before anything happens.</p>'
    +'<label style="display:block;font-size:.85rem;margin-bottom:10px">Part<select id="cf-part" onchange="_cfCleanPart(this.value)" '+_CF_INP+'><option value="oneone"'+(sch?'':' selected')+'>1:1 data (by month)</option><option value="school"'+(sch?' selected':'')+'>School Shadow (by term dates)</option></select></label>'
    +'<div class="form-row"><div class="fg-sm"><label>'+(sch?'Term start':'From')+'<input id="cf-from" type="'+(sch?'date':'month')+'" '+_CF_INP+'></label></div><div class="fg-sm"><label>'+(sch?'Term end':'To')+'<input id="cf-to" type="'+(sch?'date':'month')+'" '+_CF_INP+'></label></div></div>'
    +'<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:16px"><button class="btn btn-outline" onclick="closeModal()">Cancel</button><button class="btn btn-primary" onclick="_cfCleanGo()">Next</button></div></div>');
}
function _cfCleanPart(p){const x=_cfCleanF;if(x)_cfCleanPick(x.F,x.cid,x.fname,p);}
function _cfCleanGo(){
  const x=_cfCleanF;if(!x)return;const g=function(i){return ((document.getElementById(i)||{}).value)||'';};
  const part=g('cf-part')==='school'?'school':'oneone';let a=g('cf-from'),b=g('cf-to');
  if(!a||!b){toast('Fill in both dates.','error');return;}if(a>b){toast('The start must be before the end.','error');return;}
  if(part==='oneone'){a+='-01';b+='-31';}
  _cfCleanF=null;closeModal();_arcCleanPlanFile(_cfSlice(x.F,part,a,b),x.cid,x.fname,part);
}

// ── 3. CHECKS ON A FILE ── ('' = fine). Finish closing runs exactly the same check as Load back, so nothing is ever erased that could not be loaded.
function _cfWalk(x){
  if(!x||typeof x!=='object')return true;
  if(Array.isArray(x))return x.every(_cfWalk);
  return Object.keys(x).every(function(k){if(_ARC_BADKEY[k])return false;if(k==='id'&&typeof x[k]==='string'&&(x[k].length>120||/['"<>\\`]/.test(x[k])))return false;return _cfWalk(x[k]);});
}
function _cfValid(D){
  if(!D||D.kind!=='care-binder-archive'||!(D.v>=1&&D.v<=3)||!D.client||typeof D.client.id!=='string')return 'This is not a CARE archive file, or it was made by a newer version of the binder.';
  const id=D.client.id,BAD='This file does not look like an unchanged archive of this client.';
  const dOk=function(x){return /^\d{4}-\d\d-\d\d/.test(String(x||''));};
  const rowOk=function(r,cl){return r&&typeof r==='object'&&typeof r.id==='string'&&r.id&&r.id.length<=80&&cl===id;};
  if(D.toilet===undefined||D.scope==='school')D.toilet=[];
  if(D.lessons===undefined)D.lessons=[];if(D.bips===undefined)D.bips=[];
  if(!['sessions','behaviors','abc','toilet'].every(function(k){return Array.isArray(D[k])&&D[k].every(function(r){return r&&rowOk(r,r.clientId)&&dOk(r.date);});}))return BAD;
  if(!['lessons','bips'].every(function(k){return Array.isArray(D[k])&&D[k].every(function(r){return r&&rowOk(r,r.clientId);});}))return BAD;
  if(D.scope==='all'){
    if(D.v!==3||!D.raw||!Array.isArray(D.raw.clients)||D.raw.clients.length!==1||D.raw.clients[0].id!==id)return BAD;
    if(!_CF_TABLES.every(function(t){return Array.isArray(D.raw[t])&&D.raw[t].every(function(r){return r&&rowOk(r,r.client_id);});}))return BAD;
    const pair={sessions:'sessions',behaviors:'behaviors',abc_data:'abc',toilet_trips:'toilet',lessons:'lessons',bips:'bips'};
    if(!Object.keys(pair).every(function(t){return D.raw[t].length===D[pair[t]].length;}))return BAD;
  }
  if(!_cfWalk([D.client,D.lessons,D.bips,D.raw||0]))return BAD;
  return '';
}
function _cfSig(row){const r=clientToRow(rowToClient(row));if(r.sup_notif){delete r.sup_notif._closed;if(!Object.keys(r.sup_notif).length)r.sup_notif=null;}return _stableStr(r);}
// file against database, row by row: gone = only in the file, added = only in the binder, changed = different. Counts and table names only (safe to screenshot).
function _cfDiff(F,N,skipCover){
  const o={gone:0,added:0,changed:0,ids:[],p:[]};
  _CF_TABLES.forEach(function(t){
    if(skipCover&&t==='case_cover')return;
    const a={},b={};F.raw[t].forEach(function(r){a[r.id]=_stableStr(r);});N.raw[t].forEach(function(r){b[r.id]=_stableStr(r);});
    let g=0,n=0,c=0;Object.keys(a).forEach(function(i){if(!(i in b))g++;else if(a[i]!==b[i]){c++;o.ids.push(t+':'+i);}});Object.keys(b).forEach(function(i){if(!(i in a))n++;});
    o.gone+=g;o.added+=n;o.changed+=c;
    if(g||n||c)o.p.push(_CF_NAMES[t]+': '+[n?n+' new':'',c?c+' changed':'',g?g+' no longer in the binder':''].filter(Boolean).join(', '));
  });
  if(_cfSig(F.raw.clients[0])!==_cfSig(N.raw.clients[0])){o.changed++;o.client=true;o.p.push(_CF_NAMES.clients+': changed');}
  return o;
}

// ── 4. FILL: put back what is missing. ADD-ONLY: something that is in the binder now is never changed or replaced. Pure functions. ──
function _cfKey(x){return x&&typeof x==='object'&&x.id!=null?'i:'+x.id:'j:'+_stableStr(x);}
function _cfMissing(cur,file){const h={};(Array.isArray(cur)?cur:[]).forEach(function(x){h[_cfKey(x)]=1;});return (Array.isArray(file)?file:[]).filter(function(x){return x!=null&&!h[_cfKey(x)];});}
// missing items go back to their old place: right after the item that stood before them in the file
function _cfPlace(cur,file,miss){
  const o=cur.slice();miss.forEach(function(x){const i=file.indexOf(x);let at=0;for(let j=i-1;j>=0;j--){const k=_cfKey(file[j]),p=o.findIndex(function(y){return _cfKey(y)===k;});if(p>=0){at=p+1;break;}}o.splice(at,0,_cfClone(x));});return o;
}
function _cfAddList(o,k,file,isNotes){
  if(!Array.isArray(file))return 0;const had=Array.isArray(o[k])?o[k]:[],m=_cfMissing(had,file);
  if(!m.length)return 0;o[k]=had.length&&isNotes?_cfClone(m).concat(had).map(function(x,i){return {x:x,i:i};}).sort(function(a,b){
    return String((a.x||{}).date||'').localeCompare(String((b.x||{}).date||''))||String((a.x||{}).createdAt||'').localeCompare(String((b.x||{}).createdAt||''))||a.i-b.i;}).map(function(z){return z.x;}):_cfPlace(had,file,m);
  return m.length;
}
function _cfAddMap(o,k,file){
  if(!file||typeof file!=='object'||Array.isArray(file))return 0;const cur=(o[k]&&typeof o[k]==='object'&&!Array.isArray(o[k]))?o[k]:{};let n=0;
  Object.keys(file).forEach(function(i){if(cur[i]===undefined||cur[i]===null){cur[i]=_cfClone(file[i]);n++;}});if(n)o[k]=cur;return n;
}
// cur = the client now, F = the client in the file. on = {notes,setup,days}. blank = a closed (emptied) case: rebuild it exactly.
function _cfFillClient(cur,F,scope,on,blank){
  const c=_cfClone(cur),n={notes:0,setup:0,days:0},one=scope!=='school',sch=scope!=='oneone';
  if(one&&on.notes)['notes','commNotes','behaviorNotes','toiletNotes'].forEach(function(k){n.notes+=_cfAddList(c,k,F[k],true);});
  if(on.setup){
    if(one){
      ['dob','diagnosis','supervisor'].forEach(function(k){if(!c[k]&&F[k]){c[k]=F[k];n.setup++;}});
      ['reinforcers','toiletReinforcers'].forEach(function(k){n.setup+=_cfAddList(c,k,F[k]);});
      ['driveLinks','starred','breaks','toiletSched'].forEach(function(k){n.setup+=_cfAddMap(c,k,F[k]);});
      if(blank&&!c.supNotif&&F.supNotif)c.supNotif=_cfClone(F.supNotif);
    }
    if(F.schoolInfo&&typeof F.schoolInfo==='object'){
      if(!c.schoolInfo){c.schoolInfo=_cfClone(F.schoolInfo);if(!_ssIsEmptyish(F.schoolInfo))n.setup++;}
      else Object.keys(F.schoolInfo).forEach(function(k){if(_ssIsEmptyish(c.schoolInfo[k])&&!_ssIsEmptyish(F.schoolInfo[k])){c.schoolInfo[k]=_cfClone(F.schoolInfo[k]);n.setup++;}});
    }
  }
  const fs=F.schoolShadow;
  if(sch&&fs&&typeof fs==='object'){
    const s=(c.schoolShadow&&typeof c.schoolShadow==='object')?c.schoolShadow:{},fresh=!c.schoolShadow;
    const noTT=_ssIsEmptyish(s.slots)&&_ssIsEmptyish(s.grid),yrs=Object.keys(s.years||{}).map(function(k){return s.years[k];});
    Object.keys(fs).forEach(function(k){
      const v=fs[k];if(v==null)return;
      if(k==='log'||k==='netLog'){
        if(!on.days)return;const f=k==='log'?'cells':'data',o=(s[k]&&typeof s[k]==='object')?s[k]:{};
        Object.keys(v).forEach(function(d){if(o[d])return;let e=null;if(blank)e=_cfClone(v[d]);else{e=/^\d{4}-\d\d-\d\d$/.test(d)?_arcCleanDay(v[d],f,yrs,d):null;if(e&&!e.tt&&typeof v[d].tt==='string')e.tt=v[d].tt;}if(e){o[d]=e;n.days++;}});
        s[k]=o;return;}
      if(k==='notes'){if(on.notes){n.notes+=_cfAddList(s,k,v,true);if(!s[k])s[k]=[];}return;}
      if(k==='recs'||k==='snotes'||k==='tnotes'){if(on.notes){if(Array.isArray(v))n.notes+=_cfAddList(s,k,v,true);else n.notes+=_cfAddMap(s,k,v);if(!s[k])s[k]=_cfClone(v);}return;}
      if(!on.setup)return;
      if(k==='slots'||k==='grid'){if(noTT){s[k]=_cfClone(v);if(!_ssIsEmptyish(v))n.setup++;}return;} // two timetables are never mixed
      if(k==='targets'||k==='net'){n.setup+=_cfAddList(s,k,v);if(!s[k])s[k]=[];return;}
      if(k==='years'||k==='obsSubj'){if(Array.isArray(v))n.setup+=_cfAddList(s,k,v);else n.setup+=_cfAddMap(s,k,v);if(!s[k])s[k]=_cfClone(v);return;}
      if(_ssIsEmptyish(s[k])){if(!_ssIsEmptyish(v))n.setup++;s[k]=_cfClone(v);}
    });
    if(!fresh||Object.keys(s).length)c.schoolShadow=s;
  }
  return {c:c,n:n,total:n.notes+n.setup+n.days};
}
// one lesson that still exists: missing notes, and SDs / targets that are nowhere in the binder any more (have = ids in use, so a moved target is not doubled)
function _cfFillLesson(l,f,on,have){
  const n={notes:0,targets:0};
  if(on.notes)n.notes+=_cfAddList(l,'supNotes',f.supNotes,true);
  (f.sds||[]).forEach(function(fsd){
    const sd=(l.sds||[]).find(function(x){return x.id===fsd.id;});
    if(!sd){if(on.targets&&!have[fsd.id]){const a=_cfClone(fsd);a.targets=(a.targets||[]).filter(function(t){return !have[t.id];});l.sds=_cfPlace(l.sds||[],f.sds,[fsd]).map(function(y){return y.id===fsd.id?a:y;});n.targets+=1+a.targets.length;}return;}
    if(on.notes)n.notes+=_cfAddList(sd,'notes',fsd.notes,true);
    if(on.targets)(fsd.targets||[]).forEach(function(t){if(!have[t.id]){sd.targets=_cfPlace(sd.targets||[],fsd.targets,[t]);n.targets++;}});
  });
  return n;
}
function _cfTargetIds(lessons){const h={};(lessons||[]).forEach(function(l){(l.sds||[]).forEach(function(sd){h[sd.id]=1;(sd.targets||[]).forEach(function(t){h[t.id]=1;});});});return h;}

// ── 5. LOAD AN ARCHIVE BACK (all three kinds of file) ──
async function _arcLoadPlan(D,cid,fname){
  const bad=_cfValid(D);if(bad){_arcLoadStop(bad+' Nothing was loaded.');return;}
  const id=D.client.id,c=DB.clients.find(function(x){return x.id===id;});
  if(!c){_arcLoadStop('This archive belongs to a client who is not in the binder.');return;}
  if(cid&&cid!==id){_arcLoadStop('This archive belongs to another client ('+(D.client.name||'')+'). Open that client, or use Admin, and try again.');return;}
  if(_cfRunning()){_arcLoadStop('End & Save (or cancel) the session or visit running on this device first, then load the file.');return;}
  const reopen=_cfIsClosed(c)||(_cfIsClosing(c)&&!!c.closed.erasing);
  if(_cfIsClosing(c)&&!reopen){_arcLoadStop('This case is being closed and still has all its data. Cancel the closing first.');return;}
  if(reopen&&D.scope!=='all'){_arcLoadStop('This case is closed. Please choose its Everything file: a 1:1 or School file cannot rebuild a whole case.');return;}
  if(reopen&&!_cfCanClose(c)){_arcLoadStop('Only the case supervisor or a director can reopen a closed case.');return;}
  toast('Checking the archive against the binder…');
  const N=await _cfCollect(id);
  if(!N){_arcLoadStop('Could not read the binder just now, so nothing was loaded. Please check your connection and try again.');return;}
  const miss=function(list,now){const h={};now.forEach(function(x){h[x.id]=1;});return list.filter(function(x){return !h[x.id];});};
  const P={D:D,id:id,fname:fname||'',reopen:reopen,missS:miss(D.sessions,N.sessions),missB:miss(D.behaviors,N.behaviors),missA:miss(D.abc,N.abc),missT:miss(D.toilet,N.toilet),
    missL:miss(D.lessons,N.lessons),missP:miss(D.bips,N.bips),missC:D.scope==='all'?miss(D.cover||[],N.cover).filter(function(x){return x.date<_todayLocal();}):[],missF:_arcFtMissing(_arcFtWant(D),N.lessons)};
  // School days in a School file: only inside its dates (as before). An Everything file: every day.
  const fc=_cfClone(D.client);
  if(D.scope==='school'&&fc.schoolShadow)['log','netLog'].forEach(function(k){const v=fc.schoolShadow[k];if(v)Object.keys(v).forEach(function(d){if(d<D.fromDate||d>D.toDate)delete v[d];});});
  P.fc=fc;
  const all={notes:1,setup:1,days:1},fl=_cfFillClient(N.client,fc,D.scope,all,reopen).n;
  const nl=_cfClone(N.lessons),have=_cfTargetIds(nl),byId={};nl.forEach(function(l){byId[l.id]=l;});let ln=0,lt=0;
  if(D.scope!=='school')D.lessons.forEach(function(f){if(byId[f.id]){const n=_cfFillLesson(byId[f.id],f,{notes:1,targets:1},have);ln+=n.notes;lt+=n.targets;}});
  if(D.scope==='school')P.missL=[];
  const rec=[],sch=D.scope==='school',add=function(n,one,many){if(n)rec.push(_cfPlural(n,one,many));};
  add(P.missS.length,'session','sessions');add(P.missB.length,'behavior log','behavior logs');add(P.missA.length,'ABC entry','ABC entries');add(P.missT.length,'toilet trip','toilet trips');
  const nm=function(L){return L.slice(0,3).map(function(x){return x.name||'no name';}).join(', ')+(L.length>3?' and '+(L.length-3)+' more':'');};
  // k = part, on = ticked at first. Records come back by default; lessons, plans, notes and setup may have been removed on purpose, so the person ticks them.
  P.rows=[
    {k:'rec',n:P.missS.length+P.missB.length+P.missA.length+P.missT.length,t:rec.join(', '),on:1},
    {k:'days',n:fl.days,t:_cfPlural(fl.days,'School day entry','School day entries')+' (grid and NET)',on:1},
    {k:'ft',n:P.missF.n,t:_cfPlural(P.missF.n,'first-trial result','first-trial results')+' (the Data recorded strips)',on:1},
    {k:'lessons',n:P.missL.length,t:_cfPlural(P.missL.length,'lesson','lessons')+' not in the binder now: '+nm(P.missL)},
    {k:'targets',n:lt,t:_cfPlural(lt,'SD or target','SDs and targets')+' missing from lessons that are still here'},
    {k:'bips',n:P.missP.length,t:_cfPlural(P.missP.length,'BIP','BIPs')+' not in the binder now: '+nm(P.missP)},
    {k:'notes',n:fl.notes+ln,t:_cfPlural(fl.notes+ln,'note','notes')},
    {k:'setup',n:fl.setup,t:_cfPlural(fl.setup,'setup item','setup items')+' ('+(sch?'timetable, School targets, school info':'case info, reinforcers, links, breaks, toilet schedule'+(D.scope==='all'?', timetable, School targets':''))+'). Only empty places are filled.'},
    {k:'cover',n:P.missC.length,t:_cfPlural(P.missC.length,'past cover day','past cover days')}
  ].filter(function(r){return r.n>0;});
  _arcLoadPending=P;const any=P.rows.length;
  modal('<div style="max-width:500px"><h3 style="margin-bottom:10px">'+ic('folder',18)+(reopen?' Reopen this case from the file?':' Load this archive back?')+'</h3>'
    +'<p style="font-size:.85rem;margin-bottom:8px"><strong>'+esc(D.client.name||'')+'</strong> · '+(sch?'School Shadow':D.scope==='all'?'Everything':'1:1')+' archive · '+esc(D.from||'')+' to '+esc(D.to||'')+'<br><span style="color:var(--muted)">made '+esc(D.made||'')+(D.madeBy?' by '+esc(D.madeBy):'')+(fname?' · '+esc(fname):'')+'</span></p>'
    +(any?'<p style="font-size:.86rem;margin-bottom:6px">'+(reopen?'Everything in the file comes back:':'Tick what to bring back:')+'</p>'+P.rows.map(function(r){return '<label style="display:flex;gap:8px;align-items:flex-start;font-size:.85rem;padding:5px 0;border-top:1px solid var(--border)"><input type="checkbox" id="arc-lk-'+r.k+'" style="margin-top:3px;width:auto"'+(r.on||reopen?' checked':'')+(reopen?' disabled':'')+'><span>'+esc(r.t)+'</span></label>';}).join('')
      :'<p style="font-size:.88rem;margin-bottom:8px">Everything in this file is already in the binder. There is nothing to add.</p>')
    +'<p style="font-size:.8rem;color:var(--muted);margin:10px 0 6px">Anything already in the binder is not changed.'+(!reopen&&any?' If you removed a lesson, plan or note on purpose, leave it unticked.':'')+'</p>'
    +'<div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;margin-top:16px"><button class="btn btn-outline" onclick="_arcLoadPending=null;closeModal()">Cancel</button>'
    +(any||reopen?'<button class="btn btn-primary" onclick="_arcLoadRun()">'+(reopen?'Reopen the case':'Bring back')+'</button>':'<button class="btn btn-primary" onclick="_arcLoadPending=null;closeModal()">OK</button>')+'</div></div>');
}
// insert-only: an existing row is never changed; the database must confirm. Full stored row first, then only the columns this version knows.
function _cfCols(table,r){
  const f={sessions:function(){return sessionToRow(rowToSession(r));},behaviors:function(){return _bipRow(rowToBehavior(r));},abc_data:function(){return abcToRow(rowToABC(r));},toilet_trips:function(){return toiletToRow(rowToToilet(r));},
    lessons:function(){return Object.assign({phase_log:1},lessonToRow(rowToLesson(r)));},bips:function(){return bipToRow(rowToBIP(r));},case_cover:function(){return {id:1,client_id:1,user_id:1,cover_date:1,read_from:1,granted_by:1};}}[table]();
  const o={};Object.keys(r).forEach(function(k){if(k in f||k==='created_at')o[k]=r[k];});return o;
}
async function _cfPut(table,rows){
  const o={add:0,bad:0},g={};let streak=0;rows.forEach(function(r){const k=Object.keys(r).sort().join();(g[k]=g[k]||[]).push(r);});
  for(const k of Object.keys(g))for(let i=0;i<g[k].length;i+=20){
    const part=g[k].slice(i,i+20);if(streak>=3){o.bad+=part.length;continue;}
    const r=await sbUpsert(table,part,{ignoreDup:true,quiet:true});if(r!==null){o.add+=r.length;streak=0;continue;}
    for(const x of part){if(streak>=3){o.bad++;continue;}
      let y=await sbUpsert(table,x,{ignoreDup:true,quiet:true});if(y===null)y=await sbUpsert(table,_cfCols(table,x),{ignoreDup:true,quiet:true});
      if(y===null){o.bad++;streak++;}else{o.add+=y.length;streak=0;}}
  }
  return o;
}
// the rows to insert: from an Everything file exactly as they were stored; from a 1:1 / School file rebuilt (sessions keep their saved time)
function _cfRows(D,table,list){
  if(D.raw){const w={};list.forEach(function(x){w[x.id]=1;});return D.raw[table].filter(function(r){return w[r.id];});}
  const f={sessions:function(x){const r=sessionToRow(x);if(x.createdAt)r.created_at=x.createdAt;return r;},behaviors:_bipRow,abc_data:abcToRow,toilet_trips:toiletToRow,lessons:lessonToRow,bips:bipToRow}[table];
  return list.map(f);
}
async function _arcLoadRun(){
  if(_arcBusy)return;const P=_arcLoadPending;if(!P)return;
  const c=DB.clients.find(function(x){return x.id===P.id;});if(!c){toast('Client not found.','error');return;}
  if(_cfRunning()){toast('End & Save (or cancel) the session or visit running on this device first.','error',6000);return;}
  const on={};P.rows.forEach(function(r){const el=document.getElementById('arc-lk-'+r.k);on[r.k]=P.reopen||!!(el&&el.checked);});
  if(!P.reopen&&!P.rows.some(function(r){return on[r.k];})){toast('Tick at least one line, or press Cancel.','error');return;}
  _arcBusy=true;_arcLoadPending=null;closeModal();toast('Bringing the archived data back… please keep this page open.','info',8000);try{showSaveStatus('saving','Loading archive…');}catch(e){}
  const D=P.D,all1={notes:1,setup:1,days:1};let add=0,bad=0,ready=true,newer=0;
  try{
    // unsaved local edits first, then everything below works on the saved copy
    await flushSave();
    const put=async function(t,list){if(!list.length)return;const r=await _cfPut(t,_cfRows(D,t,list));add+=r.add;bad+=r.bad;};
    if(on.lessons)await put('lessons',P.missL);
    if(on.bips)await put('bips',P.missP);
    if(on.rec){await put('sessions',P.missS);await put('behaviors',P.missB);await put('abc_data',P.missA);await put('toilet_trips',P.missT);}
    if(on.cover&&D.raw)await put('case_cover',P.missC);
    // lessons that are still in the binder: one at a time on a FRESH copy
    if(on.ft||on.notes||on.targets){
      const byL={};P.missF.groups.forEach(function(g){(byL[g.lid]=byL[g.lid]||[]).push(g);});
      const now=D.scope==='school'?[]:await _sbFetchAll('lessons','select=*&client_id=eq.'+encodeURIComponent(P.id)+'&order=id.asc');
      if(!Array.isArray(now))bad++;
      else{const have=_cfTargetIds(now.map(rowToLesson)),had={};P.missL.forEach(function(x){had[x.id]=1;});
        for(const f of D.lessons){if(had[f.id]||!now.some(function(r){return r.id===f.id;}))continue;let k=0;
          const res=await _arcLessonEdit(f.id,function(srv){k=0;if(on.ft&&byL[f.id])k+=_arcFtApply(srv,byL[f.id]);const n=_cfFillLesson(srv,f,{notes:on.notes,targets:on.targets},have);k+=n.notes+n.targets;return k>0;});
          if(res==='ok')add+=k;else if(res==='fail')bad++;}}
    }
    // the client record: fresh copy, fill the empty places, normal merged save
    if(on.notes||on.setup||on.days){
      const r=await _cfClientEdit(P.id,function(srv){const f=_cfFillClient(srv,P.fc,D.scope,{notes:on.notes,setup:on.setup,days:on.days},P.reopen);return f.total||P.reopen?f:null;});
      if(r==='fail')bad++;else if(r!=='same')add+=r.total;
    }
    // reopening: only after the database shows every record of the file again
    if(P.reopen){
      const N=bad?null:await _cfCollect(P.id),df=N?_cfDiff(D,N,true):null;
      // nothing may be missing, and every row put back now must be identical. Something saved by an old device after closing stays as it is (newer).
      const put1={};[['sessions',P.missS],['behaviors',P.missB],['abc_data',P.missA],['toilet_trips',P.missT],['lessons',P.missL],['bips',P.missP]].forEach(function(z){z[1].forEach(function(x){put1[z[0]+':'+x.id]=1;});});
      ready=!!df&&!df.gone&&!df.ids.some(function(i){return put1[i];})&&!_cfFillClient(N.client,P.fc,'all',all1,true).total;
      if(ready)newer=df.ids.length;
      if(ready){const old=c.closed;ready=await _cfSetClosed(P.id,{stage:'open',reopened:{at:new Date().toISOString(),by:currentUser.name,how:'file'},last:Object.assign({},old,{erasing:undefined})});}
      else if(df)console.warn('reopen check',df.p.join(' · '));
    }
    const okLoad=await loadFromSupabase();if(okLoad&&P.reopen)await _ensureClientLoaded(P.id); // loaded before the staff pop-up, so a redraw cannot leave it behind
    try{showSaveStatus(bad||!ready?'error':'saved',bad||!ready?'Archive only partly loaded':'Archive loaded ✓');}catch(e){}
    if(bad||!ready)toast('⚠ Only partly loaded'+(P.reopen?', so the case is still closed':'')+'. Nothing that was already in the binder was changed. Please check your connection and load the same file again to finish.','error',14000);
    else if(!okLoad)toast('✓ Loaded. Please reload the page to see it.','success',8000);
    else toast(P.reopen?(newer?'✓ Case reopened. '+_cfPlural(newer,'item was','items were')+' changed after closing; the newer version stays.':'✓ Case reopened. Every record is back.'):'✓ Brought back '+_cfPlural(add,'item','items')+'.','success',8000);
  }finally{_arcBusy=false;}
  render();
  if(P.reopen&&ready)_cfStaffAsk(P.id,D.assigned||[]);
}
// change a client on a FRESH copy from the database, saved with the normal merge. fn(client) -> {c,...} or null when nothing to do
async function _cfClientEdit(cid,fn){
  const c=DB.clients.find(function(x){return x.id===cid;});if(!c)return 'fail';
  try{
    const key='clients:'+cid;
    if(_recBaseline[key]!==JSON.stringify(clientToRow(c))){if((await sbSaveClient(c))!==true)return 'fail';}
    const rows=await sbFetch('clients','GET',null,'select=*&id=eq.'+encodeURIComponent(cid));if(!Array.isArray(rows)||rows.length!==1)return 'fail';
    const srv=rowToClient(rows[0]);Object.assign(c,_cfClone(srv));_recBaseline[key]=JSON.stringify(clientToRow(c));
    const f=fn(srv);if(!f)return 'same';
    Object.assign(c,f.c);
    if((await sbSaveClient(c))!==true){Object.assign(c,rowToClient(rows[0]));return 'fail';}
    return f;
  }catch(e){return 'fail';}
}
async function _cfSetClosed(cid,o){const r=await _cfClientEdit(cid,function(srv){srv.closed=_cfClone(o);return {c:srv};});return r!=='fail'&&r!=='same';}

// ── 6. STAFF LISTS ── one column, latest server list first (same rule as Admin, v-CP)
async function _cfStaffSet(uid,cid,want){
  try{const r=await sbFetch('users','GET',null,'select=assigned_clients&id=eq.'+encodeURIComponent(uid));if(!Array.isArray(r)||r.length!==1)return false;
    const l=_asParseAc(r[0].assigned_clients),has=l.indexOf(cid)>=0;if(has===want)return true;
    const m=want?l.concat([cid]):l.filter(function(x){return x!==cid;});if(!(await _asPatchUser(uid,{assigned_clients:m})))return false;
    const u=DB.users.find(function(x){return x.id===uid;});if(u)u.assignedClients=m;if(currentUser&&currentUser.id===uid)currentUser.assignedClients=m;return true;
  }catch(e){return false;}
}
async function _cfUnassignAll(cid){
  let r;try{r=await sbFetch('users','GET',null,'select=id,assigned_clients');}catch(e){r=null;}if(!Array.isArray(r))return false;let ok=true;
  for(const u of r)if(_asParseAc(u.assigned_clients).indexOf(cid)>=0&&!(await _cfStaffSet(u.id,cid,false)))ok=false;return ok;
}
function _cfStaffAsk(cid,list){
  const L=list.filter(function(a){const u=DB.users.find(function(x){return x.id===a.id;});return u&&u.active!==false&&_asCanAssign(u);});
  if(!L.length){toast('Nobody is assigned to this case yet. Use Admin, Staff & Access to assign staff.','info',7000);return;}
  modal('<div style="max-width:440px"><h3 style="margin-bottom:10px">Who should have this case again?</h3><p style="font-size:.85rem;color:var(--muted);margin-bottom:8px">These people had it before it was closed. Nobody is assigned until you tick them.</p>'
    +L.map(function(a){return '<label style="display:flex;gap:8px;font-size:.88rem;padding:5px 0;border-top:1px solid var(--border)"><input type="checkbox" class="cf-st" value="'+esc(a.id)+'" style="width:auto"><span>'+esc(a.name)+' ('+esc(_asRoleLabel[a.role]||a.role)+')</span></label>';}).join('')
    +'<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:16px"><button class="btn btn-outline" onclick="closeModal()">Nobody yet</button><button class="btn btn-primary" onclick="_cfStaffSave(\''+cid+'\')">Assign</button></div></div>');
}
async function _cfStaffSave(cid){
  const ids=Array.from(document.querySelectorAll('.cf-st:checked')).map(function(x){return x.value;});closeModal();let bad=0;
  for(const i of ids)if(!(await _cfStaffSet(i,cid,true)))bad++;
  if(bad)toast('⚠ '+_cfPlural(bad,'person','people')+' could not be assigned. Please use Admin, Staff & Access.','error',8000);else if(ids.length)toast('Cases saved ✓');
  render();
}

// ── 7. CLOSE A CASE ──
function showCloseCase(cid){
  const c=DB.clients.find(function(x){return x.id===cid;});
  if(!_cfCanClose(c)){toast('Only the case supervisor or a director can close a case.','error');return;}
  if(c.closed&&c.closed.stage!=='open')return;
  if(_cfRunning()){toast('End & Save (or cancel) the session or visit running on this device first, then close the case.','error',6000);return;}
  modal('<div style="max-width:480px"><h3 style="margin-bottom:10px">'+ic('archive',18)+' Close this case</h3>'+_arcPcNote()
    +'<p style="font-size:.86rem;margin-bottom:8px">Use this when <strong>'+esc(c.name)+'</strong> is no longer with CARE. It has two steps:</p>'
    +'<ol style="font-size:.84rem;margin:0 0 10px 20px;line-height:1.55"><li>The case is locked and one file with everything is downloaded. <strong>Nothing is erased yet.</strong></li><li>You save the file to the CARE drive, then choose it here. The binder checks it and only then empties the case.</li></ol>'
    +'<p style="font-size:.82rem;color:#8a6410;margin-bottom:10px">Please make sure nobody is recording for this child now.</p>'
    +'<label style="display:block;font-size:.85rem;margin-bottom:8px">Last day with CARE<input type="date" id="cf-end" value="'+_todayLocal()+'" '+_CF_INP+'></label>'
    +'<label style="display:block;font-size:.85rem">Reason<select id="cf-reason" '+_CF_INP+'><option value="">Choose…</option>'+_CF_REASONS.map(function(r){return '<option>'+esc(r)+'</option>';}).join('')+'</select></label>'
    +'<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:16px"><button class="btn btn-outline" onclick="closeModal()">Cancel</button><button class="btn btn-primary" onclick="_cfCloseStart(\''+cid+'\')">Lock the case and make the file</button></div></div>');
}
async function _cfCloseStart(cid){
  if(_arcBusy)return;const c=DB.clients.find(function(x){return x.id===cid;});if(!_cfCanClose(c)||_cfRunning())return;
  const end=((document.getElementById('cf-end')||{}).value)||'',reason=((document.getElementById('cf-reason')||{}).value)||'';
  if(!end||!reason){toast('Please fill in the last day and the reason.','error');return;}
  _arcBusy=true;closeModal();toast('Locking the case and collecting everything…');
  try{
    await flushSave();const before=_cfClone(c.closed)||null;
    if(!(await _cfSetClosed(cid,{stage:'closing',end:end,reason:reason,by:currentUser.name,byId:currentUser.id,supId:c.supervisor||'',startedAt:new Date().toISOString()}))){_cfStop('The case was not closed','The binder could not save just now. Nothing was changed. Please check your connection and try again.');return;}
    const D=await _cfCollect(cid);
    if(!D){const back=await _cfSetClosed(cid,before||{stage:'open'});_cfStop('No file was made','The binder could not read all of the records, so no file was made and nothing was erased.'+(back?' The case is open again.':' The case is still locked: press Cancel closing on its page.'));return;}
    const f=_cfSave(D);
    _cfStop('Step 1 done: the file is made','Move '+f+' from your Downloads to the CARE drive, open it and check it. Then press Finish closing on this page. Nothing has been erased yet.','In the file: '+_cfCountTxt(D)+'.');
  }finally{_arcBusy=false;const m=document.getElementById('modal-area'),h=m&&m.innerHTML;render();const m2=document.getElementById('modal-area');if(h&&m2&&!m2.innerHTML)m2.innerHTML=h;}
}
async function _cfFileAgain(cid){
  if(_arcBusy)return;toast('Collecting everything…');const D=await _cfCollect(cid);
  if(!D){toast('⚠ Could not read all of the records, so no file was made. Please try again.','error',8000);return;}
  toast('✓ File made: '+_cfSave(D)+'. Use this newest file to finish.','success',9000);
}
async function _cfCloseCancel(cid){
  const c=DB.clients.find(function(x){return x.id===cid;});if(!c||!_cfIsClosing(c)||!_cfCanClose(c)||_arcBusy)return;
  if(c.closed.erasing){toast('Some records are already erased. Use Load the file back instead.','error',8000);return;}
  // the flag is read again from the database: another device may have started erasing
  let bad=false;const r=await _cfClientEdit(cid,function(srv){if((srv.closed||{}).erasing){bad=true;return null;}srv.closed={stage:'open'};return {c:srv};});
  if(bad)toast('Another device has started erasing this case. Use Load the file back instead.','error',8000);
  else if(r==='fail')toast('⚠ Could not save. The case is still locked. Please try again.','error',6000);else toast('The case is open again. Nothing was erased ✓','success');
  render();
}
function showCloseFinish(cid){
  modal('<div style="max-width:480px"><h3 style="margin-bottom:10px">Finish closing</h3>'+_arcPcNote()+'<p style="font-size:.86rem;margin-bottom:10px">Choose the Everything file <strong>from the CARE drive</strong>, so we know it was saved there. The binder compares it with every record first.</p>'
    +'<input type="file" accept=".html,.htm,.json" onchange="_cfFinishFile(this,\''+cid+'\')"><div style="display:flex;justify-content:flex-end;margin-top:16px"><button class="btn btn-outline" onclick="closeModal()">Cancel</button></div></div>');
}
function _cfFinishFile(inp,cid){
  const f=inp&&inp.files&&inp.files[0];if(!f)return;if(f.size>60*1024*1024){toast('This file is too big to be loaded back later, so it cannot be used to close the case.','error',8000);return;}
  const r=new FileReader();r.onerror=function(){toast('Could not read this file.','error');};r.onload=function(){_cfFinishCheck(_arcParse(r.result),cid,f.name);};r.readAsText(f);
}
let _cfPending=null;
// '' = the file is complete and matches; else the reason. erasing = an earlier try was cut off: rows already gone are fine, new or changed ones are not.
async function _cfFinishTest(F,cid){
  const bad=_cfValid(F);if(bad)return {msg:bad};
  if(F.scope!=='all')return {msg:'This is a 1:1 or School file. Closing a case needs its Everything file.'};
  if(F.client.id!==cid)return {msg:'This file belongs to another client.'};
  if(_cfSig(clientToRow(_cfFillClient({id:cid,name:F.client.name,notes:[],reinforcers:[]},F.client,'all',{notes:1,setup:1,days:1},true).c))!==_cfSig(F.raw.clients[0]))return {msg:'The binder could not rebuild this case from the file, so it will not erase anything. Please tell the person who looks after the binder.'};
  const N=await _cfCollect(cid);if(!N)return {msg:'The binder could not read all of the records just now. Please check your connection and try again.'};
  const row=await sbFetch('clients','GET',null,'select=*&id=eq.'+encodeURIComponent(cid)),cl=Array.isArray(row)&&row.length===1?rowToClient(row[0]).closed:null;
  if(!cl||cl.stage!=='closing')return {msg:'This case is not being closed any more. Please reload the page.'};
  const df=_cfDiff(F,N);
  if(df.changed||df.added||(df.gone&&!cl.erasing))return {msg:'The file does not match the binder. Records were added or changed after the file was made. Make the file again, save it to the drive, and use the new one.',more:df.p.join(' · ')};
  return {N:N,closed:cl};
}
async function _cfFinishCheck(F,cid,fname){
  const c=DB.clients.find(function(x){return x.id===cid;});if(!_cfCanClose(c)||_arcBusy)return;
  toast('Comparing the file with every record…');
  const T=await _cfFinishTest(F,cid);if(T.msg){_cfStop('Nothing was erased',T.msg,T.more);return;}
  _cfPending={F:F,cid:cid,fname:fname};
  modal('<div style="max-width:480px"><h3 style="margin-bottom:10px;color:#a3392b">Empty this case?</h3><p style="font-size:.88rem;margin-bottom:8px">✓ The file matches the binder, record by record.</p>'
    +'<p style="font-size:.88rem;margin-bottom:8px">This erases <strong>'+esc(_cfCountTxt(F))+'</strong> of <strong>'+esc(c.name)+'</strong> from the binder, for everyone. After this, <strong>the file is the only copy</strong>. Please keep it safe on the CARE drive.</p>'
    +'<p style="font-size:.82rem;color:var(--muted);margin-bottom:10px">The name, dates, reason and file name stay in Closed cases. The case can be rebuilt from the file.</p>'
    +'<label style="font-weight:600;font-size:.84rem">Type <strong>CLOSE</strong> to confirm<input id="cf-type" autocomplete="off" placeholder="CLOSE" '+_CF_INP+'></label>'
    +'<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px"><button class="btn btn-outline" onclick="_cfPending=null;closeModal()">Cancel</button><button class="btn" style="background:#a3392b;color:#fff" onclick="_cfFinishRun()">Empty and close the case</button></div></div>');
}
// deletes only the given ids, only of this client
async function _cfDel(table,cid,ids){
  for(let i=0;i<ids.length;i+=40){let ok=false;try{ok=(await sbFetch(table,'DELETE',null,'client_id=eq.'+encodeURIComponent(cid)+'&id=in.('+ids.slice(i,i+40).map(function(x){return encodeURIComponent('"'+x+'"');}).join(',')+')'))===true;}catch(e){}if(!ok)return false;}
  return true;
}
function _cfForget(cid){ // this device's copy
  ['sessions','behaviors','abcData','lessons','bips','cover'].forEach(function(k){(DB[k]||[]).forEach(function(x){if(x.clientId===cid)['lessons','bips','abc_data','toilet_trips'].forEach(function(t){delete _recBaseline[t+':'+x.id];});});if(Array.isArray(DB[k]))DB[k]=DB[k].filter(function(x){return x.clientId!==cid;});});
  if(Array.isArray(DB.sessSummary))DB.sessSummary=DB.sessSummary.filter(function(x){return x.client_id!==cid;});
  delete _clientLoaded[cid];if(typeof _tlReset==='function')_tlReset();
}
async function _cfFinishRun(){
  if(_arcBusy)return;const P=_cfPending;if(!P)return;
  if((((document.getElementById('cf-type')||{}).value)||'').trim().toUpperCase()!=='CLOSE'){toast('Type CLOSE to confirm.','error');return;}
  if(_cfRunning()){toast('End & Save (or cancel) the session or visit running on this device first.','error',6000);return;}
  _arcBusy=true;_cfPending=null;closeModal();toast('Closing the case… please keep this page open.','info',8000);const F=P.F,cid=P.cid;let fail='';
  try{
    const T=await _cfFinishTest(F,cid);if(T.msg){fail='x';_cfStop('Nothing was erased',T.msg,T.more);return;} // again, right before erasing
    if(!(await _cfSetClosed(cid,Object.assign({},T.closed,{erasing:true})))){fail='x';_cfStop('Nothing was erased','The binder could not save just now. Please check your connection and try again.');return;}
    for(const t of _CF_TABLES)if(!(await _cfDel(t,cid,F.raw[t].map(function(r){return r.id;})))){fail='del';break;}
    if(!fail){const N=await _cfCollect(cid);if(!N)fail='read';else if(_CF_TABLES.some(function(t){return N.raw[t].length;}))fail='left';}
    if(!fail){
      const cl=T.closed,rec={stage:'closed',at:new Date().toISOString(),end:cl.end,reason:cl.reason,by:currentUser.name,byId:currentUser.id,supId:cl.supId||'',start:F.firstRecord||'',file:P.fname||'',made:F.made};
      const r=await sbBlankClosedClient(cid,_cfSig(F.raw.clients[0]),rec);if(r!=='ok')fail=r;
    }
    if(!fail){_cfForget(cid);const u=await _cfUnassignAll(cid);
      toast(u?'✓ Case closed. It is now in Closed cases.':'✓ Case closed, but some staff lists still name it. Open the closed case to finish that.',u?'success':'error',9000);}
    else{_cfForget(cid);await loadFromSupabase();_cfStop('The case is only partly emptied',fail==='left'||fail==='changed'?'Something was recorded for this child while the case was being closed, so the binder stopped.':'The connection was lost part-way.','Your file is safe and complete. To finish, press Finish closing with the same file. To undo, press Load the file back.');}
  }finally{_arcBusy=false;const m=document.getElementById('modal-area'),h=m&&m.innerHTML;render();const m2=document.getElementById('modal-area');if(h&&m2&&!m2.innerHTML)m2.innerHTML=h;}
}

// ── 8. THE PAGE OF A CASE THAT IS BEING CLOSED OR IS CLOSED ──
let _cfLeft={};
function _cfPage(c){
  const x=c.closed||{},can=_cfCanClose(c),fd=function(d){return d?esc(fmtDateShort(String(d).slice(0,10))):'';},cid=c.id;
  const btn=function(cls,fn,t){return '<button class="btn '+cls+' unlock-exempt" onclick="'+fn+'(\''+cid+'\')">'+t+'</button>';};
  let h='<div class="card" style="max-width:640px;margin:16px auto;padding:20px"><h2 style="font-size:1.25rem;margin-bottom:10px">'+esc(c.name)+'</h2>';
  if(_cfIsClosing(c)){
    h+='<div class="alert alert-warn" style="margin-bottom:12px">'+(x.erasing?'<strong>This case is only partly emptied.</strong> Finish with the same file, or load the file back.':'<strong>This case is being closed.</strong> It is locked and nothing has been erased.')+'</div>'
      +'<p style="font-size:.88rem;margin-bottom:12px">Started by '+esc(x.by||'')+' on '+fd(x.startedAt)+'. Last day with CARE: '+fd(x.end)+'. Reason: '+esc(x.reason||'')+'.</p>'
      +(can?'<div style="display:flex;gap:8px;flex-wrap:wrap">'+btn('btn-primary','showCloseFinish','Finish closing…')+(x.erasing?btn('btn-outline','showLoadArchive','Load the file back…'):btn('btn-outline','_cfFileAgain','Make the file again')+btn('btn-outline','_cfCloseCancel','Cancel closing'))+'</div>':'<p style="font-size:.86rem;color:var(--muted)">Please ask the case supervisor or a director.</p>');
  }else{
    const L=_cfLeft[cid];if(L===undefined){_cfLeft[cid]=null;_cfLeftCheck(cid);}
    h+='<p style="margin-bottom:10px"><span class="badge badge-gray">Closed</span></p><table style="font-size:.88rem;margin-bottom:14px">'+[['First record',fd(x.start)],['Last day with CARE',fd(x.end)],['Reason',esc(x.reason||'')],['Closed by',esc(x.by||'')+(x.at?', '+fd(x.at):'')],['Archive file',esc(x.file||'')]].map(function(r){return '<tr><td style="color:var(--muted);padding:3px 16px 3px 0;white-space:nowrap">'+r[0]+'</td><td style="word-break:break-word">'+(r[1]||'-')+'</td></tr>';}).join('')+'</table>'
      +(L&&L.rows?'<div class="alert alert-warn" style="margin-bottom:12px">'+_cfPlural(L.rows,'record was','records were')+' saved for this child after the case was closed, and '+(L.rows===1?'is':'are')+' not in the file. Load the file back to see everything together.</div>':'')
      +(L&&L.staff&&can?'<p style="font-size:.86rem;margin-bottom:12px">'+_cfPlural(L.staff,'staff list still names','staff lists still name')+' this case. '+btn('btn-outline btn-sm','_cfUnassignBtn','Remove')+'</p>':'')
      +'<p style="font-size:.86rem;color:var(--muted);margin-bottom:12px">The data is in the archive file on the CARE drive. Open that file in a browser to read it.</p>'
      +(can?'<div style="display:flex;gap:8px;flex-wrap:wrap">'+btn('btn-primary','showLoadArchive','Reopen from the file…')+btn('btn-outline','_cfFreshAsk','Reopen empty…')+'</div>':'');
  }
  return h+'</div><div id="modal-area"></div>';
}
// notes or School days an old device put on an emptied case
function _cfExtra(c){if(!c)return 0;let n=0;['oneone','school'].forEach(function(s){_arcNoteLists(c,[],s).forEach(function(L){n+=L.items.length;});});const ss=c.schoolShadow||{};return n+Object.keys(ss.log||{}).length+Object.keys(ss.netLog||{}).length;}
async function _cfLeftCheck(cid){
  try{const e=encodeURIComponent(cid),r=await Promise.all(['sessions','behaviors','abc_data','toilet_trips','lessons','bips'].map(function(t){return _sbFetchAll(t,'select=id&client_id=eq.'+e+'&order=id.asc');})),u=await sbFetch('users','GET',null,'select=id,assigned_clients');
    if(r.some(function(x){return !Array.isArray(x);})||!Array.isArray(u))return;
    _cfLeft[cid]={rows:r.reduce(function(n,x){return n+x.length;},0)+_cfExtra(DB.clients.find(function(x){return x.id===cid;})),staff:u.filter(function(x){return _asParseAc(x.assigned_clients).indexOf(cid)>=0;}).length};
    if((_cfLeft[cid].rows||_cfLeft[cid].staff)&&currentView==='client'&&selectedClientId===cid&&!((document.getElementById('modal-area')||{}).innerHTML))render();
  }catch(e){}
}
async function _cfUnassignBtn(cid){const ok=await _cfUnassignAll(cid);delete _cfLeft[cid];toast(ok?'Removed ✓':'⚠ Could not change every list. Please try again.',ok?'success':'error');render();}
function _cfFreshAsk(cid){modal('<div style="max-width:440px"><h3 style="margin-bottom:10px">Reopen this case empty?</h3><p style="font-size:.88rem;margin-bottom:8px">The case opens with only the name. Old data stays in the archive file, and can still be loaded back later.</p><div style="display:flex;gap:8px;justify-content:flex-end;margin-top:16px"><button class="btn btn-outline" onclick="closeModal()">Cancel</button><button class="btn btn-primary" onclick="_cfFresh(\''+cid+'\')">Reopen empty</button></div></div>');}
async function _cfFresh(cid){
  const c=DB.clients.find(function(x){return x.id===cid;});if(!c||!_cfIsClosed(c)||!_cfCanClose(c)||_arcBusy)return;closeModal();
  const old=_cfClone(c.closed),r=await _cfClientEdit(cid,function(srv){srv.closed={stage:'open',reopened:{at:new Date().toISOString(),by:currentUser.name,how:'empty'},last:old};if(!srv.supervisor&&currentUser.role==='supervisor')srv.supervisor=currentUser.id;return {c:srv};});
  if(r==='fail'||r==='same')toast('⚠ Could not save. The case is still closed. Please try again.','error',6000);else toast('✓ Case reopened. Use Admin, Staff & Access to assign staff.','success',7000);
  render();
}
// the folded Closed cases group in the client list (not for therapists)
let _cfListOpen=false;
function _cfListHtml(){
  const L=DB.clients.filter(_cfIsClosed).sort(function(a,b){return (a.name||'').localeCompare(b.name||'');});if(!L.length)return '';
  const q=_clQuery.trim().toLowerCase(),hit=function(c){return !q||(c.name||'').toLowerCase().indexOf(q)>=0;},any=L.some(hit);
  return '<details class="cl-group cl-closed"'+(_cfListOpen||(q&&any)?' open':'')+(any?'':' style="display:none"')+' ontoggle="if(!_clQuery)_cfListOpen=this.open"><summary class="cl-gh" style="cursor:pointer"><span>Closed cases</span><span>'+L.length+'</span></summary><div class="cl-list">'
    +L.map(function(c){return '<div class="cl-item" role="button" data-q="'+esc((c.name||'').toLowerCase())+'"'+(hit(c)?'':' style="display:none"')+' onclick="selectClient(\''+c.id+'\')"><span class="cl-av" aria-hidden="true">'+esc((c.name||'?').trim().charAt(0).toUpperCase()||'?')+'</span><span class="cl-mid"><span class="cl-nm">'+esc(c.name)+'</span><span class="cl-sub"><span class="cl-dx">'+esc(c.closed.reason||'')+'</span></span></span><span class="cl-end"><span class="cl-ls">Closed '+esc(fmtDateShort(c.closed.end||String(c.closed.at||'').slice(0,10)))+'</span></span></div>';}).join('')+'</div></details>';
}

// ── 9. DELETE A CASE MADE BY MISTAKE ── director / admin; only when nothing was ever recorded; never a closed or reopened case
function _cfRecords(D){
  const p=[],add=function(n,a,b){if(n)p.push(_cfPlural(n,a,b));};
  add(D.sessions.length,'session','sessions');add(D.behaviors.length,'behavior log','behavior logs');add(D.abc.length,'ABC entry','ABC entries');add(D.toilet.length,'toilet trip','toilet trips');add(D.schoolDays,'school day','school days');
  let n=0;['oneone','school'].forEach(function(s){_arcNoteLists(D.client,D.lessons,s).forEach(function(L){n+=L.items.length;});});add(n,'note','notes');
  let f=0;D.lessons.forEach(function(l){(l.sds||[]).forEach(function(sd){(sd.targets||[]).forEach(function(t){f+=(t.firstTrialData||[]).length;});});});add(f,'first-trial result','first-trial results');
  return p;
}
let _cfDelPending=null;
async function showDeleteCase(cid){
  const c=DB.clients.find(function(x){return x.id===cid;});if(!c||!currentUser||!['director','admin'].includes(currentUser.role)){toast('Only a director or admin can delete a case.','error');return;}
  if(_cfRunning()){toast('End & Save (or cancel) the session or visit running on this device first.','error',6000);return;}
  toast('Checking this case…');const D=await _cfCollect(cid),row=D&&await sbFetch('clients','GET',null,'select=*&id=eq.'+encodeURIComponent(cid));
  if(!D||!Array.isArray(row)||row.length!==1){_cfStop('Nothing was deleted','The binder could not read this case just now. Please check your connection and try again.');return;}
  if((rowToClient(row[0]).closed||{}).stage&&!(rowToClient(row[0]).closed.stage==='open'&&!rowToClient(row[0]).closed.last)){_cfStop('This case cannot be deleted','This case was closed before, so it belongs to a real child. It stays in the binder.');return;}
  const has=_cfRecords(D);
  if(has.length){_cfStop('This case cannot be deleted','It has records: '+has.join(', ')+'. Delete is only for a case made by mistake with nothing recorded. Use Close case instead, so everything is kept in a file.');return;}
  _cfDelPending=D;const s=[];if(D.lessons.length)s.push(_cfPlural(D.lessons.length,'lesson','lessons'));if(D.bips.length)s.push(_cfPlural(D.bips.length,'BIP','BIPs'));if(D.cover.length)s.push(_cfPlural(D.cover.length,'cover day','cover days'));
  modal('<div style="max-width:460px"><h3 style="margin-bottom:10px;color:#a3392b">Delete this case?</h3><p style="font-size:.88rem;margin-bottom:8px"><strong>'+esc(c.name)+'</strong> has no records.'+(s.length?' These go with it: <strong>'+esc(s.join(', '))+'</strong>.':'')+' Case info and setup go too. <strong>This cannot be undone, and no file is made.</strong></p>'
    +'<label style="font-weight:600;font-size:.84rem">Type <strong>DELETE</strong> to confirm<input id="cf-dtype" autocomplete="off" placeholder="DELETE" '+_CF_INP+'></label>'
    +'<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px"><button class="btn btn-outline" onclick="_cfDelPending=null;closeModal()">Cancel</button><button class="btn" style="background:#a3392b;color:#fff" onclick="_cfDeleteRun()">Delete the case</button></div></div>');
}
async function _cfDeleteRun(){
  if(_arcBusy)return;const D=_cfDelPending;if(!D||!['director','admin'].includes(currentUser.role))return;
  if((((document.getElementById('cf-dtype')||{}).value)||'').trim().toUpperCase()!=='DELETE'){toast('Type DELETE to confirm.','error');return;}
  _arcBusy=true;_cfDelPending=null;closeModal();const cid=D.client.id;
  try{
    const N=await _cfCollect(cid),df=N&&_cfDiff(D,N);
    if(!N||df.gone||df.added||df.changed||_cfRecords(N).length){_cfStop('Nothing was deleted',N?'This case was changed a moment ago. Please look at it again.':'The binder could not read this case. Please try again.');return;}
    let ok=true;for(const t of ['bips','lessons','case_cover'])if(ok)ok=await _cfDel(t,cid,D.raw[t].map(function(r){return r.id;}));
    if(ok)ok=await _cfUnassignAll(cid);
    if(ok)ok=await _sbDel('clients',cid); // the case itself last, so a cut-off try can simply be repeated
    if(ok){const r=await sbFetch('clients','GET',null,'select=id&id=eq.'+encodeURIComponent(cid));ok=Array.isArray(r)&&!r.length;}
    _cfForget(cid);
    if(!ok){await loadFromSupabase();render();_cfStop('The case is not fully deleted','The connection was lost or the database refused. Please reload and delete it again.');return;}
    DB.clients=DB.clients.filter(function(x){return x.id!==cid;});delete _recBaseline['clients:'+cid];selectedClientId=null;toast('Case deleted ✓','success');showView('clients');
  }finally{_arcBusy=false;}
}
