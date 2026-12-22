// ── Archive / Restore ────────────────────────────────────────────────────────
// v-DT: TWO separate archives. scope 'oneone' = 1:1 data by care period (whole months); scope 'school' = School Shadow by
// school term (exact dates). They never share records: the 1:1 archive (and its Remove) never touches School Shadow
// sessions / BIP logs / ABC rows (setting 'shadow' or 'school'), and the School archive never touches 1:1 rows.
function _arcPcNote(){return '<p style="font-size:.78rem;color:#8a6410;background:#fff7e0;border:1px solid #f0d58a;border-radius:6px;padding:4px 8px;margin-bottom:10px">'+ic('info-circle',14)+' Please use a computer for this, not a phone.</p>';}
function _arcIsSchool(x){return !!x&&(x.setting==='shadow'||x.setting==='school');}
// v-EI: for SESSIONS the split is the one the Program Checklist already uses. A session marked 'school' that HOLDS lesson data is a 1:1 session recorded at school
// (it shows on the checklist), so it belongs to the 1:1 archive and Clean up. Only 'shadow' sessions, and 'school' sessions with no lesson data, belong to School Shadow.
// (Behavior and ABC rows keep _arcIsSchool: their 'school' setting is School BIP data.)
function _arcSessIsSchool(x){if(!x)return false;if(x.setting==='shadow')return true;if(x.setting==='school')return !(Array.isArray(x.lessonData)&&x.lessonData.length>0);return false;}
function showArchiveModal(scope,cid){
  // Build client list
  const canArchive=['supervisor','director','admin'].includes(currentUser.role);
  if(!canArchive){toast('Only supervisors, directors, and admins can archive data.','error');return;}
  scope=scope==='school'?'school':'oneone';const sch=scope==='school';
  const pick=cid||selectedClientId||'';
  const clientOpts=DB.clients.map(c=>'<option value="'+c.id+'"'+(c.id===pick?' selected':'')+'>'+esc(c.name)+'</option>').join('');
  const inp='style="padding:5px 8px;border:1px solid var(--border);border-radius:6px;font-size:.85rem"';
  modal('<div>'
    +'<h3 style="margin-bottom:12px">'+(sch?ic('school',18)+' Archive School Shadow':ic('archive',18)+' Archive 1:1 data')+'</h3>'+_arcPcNote()
    +(sch
      ?'<p style="font-size:.83rem;color:var(--muted);margin-bottom:14px">Downloads one read-only file with the School Shadow data of this client for one school term: timetable, targets, every school day, NET, all notes, School sessions, School behavior and ABC, and the complete record. Nothing is removed from the binder in this step.</p>'
      :'<p style="font-size:.83rem;color:var(--muted);margin-bottom:14px">Downloads one read-only file with the 1:1 data of this client for these months: every tab, all notes and graphs, and the complete record. School Shadow has its own archive and is not touched here. Nothing is removed in this step; Clean up is its own button, used later with the file.</p>')
    +'<input type="hidden" id="arch-scope" value="'+scope+'">'
    +'<div class="form-row">'
    +'<div class="fg"><label>Client<select id="arch-client">'+clientOpts+'</select></label></div>'
    +'</div>'
    +'<div class="form-row">'
    +'<div class="fg-sm"><label>'+(sch?'Term start':'From')+'<input type="'+(sch?'date':'month')+'" id="arch-from" '+inp+'></label></div>'
    +'<div class="fg-sm"><label>'+(sch?'Term end':'To')+'<input type="'+(sch?'date':'month')+'" id="arch-to" '+inp+'></label></div>'
    +'</div>'
    +'<div style="display:flex;gap:8px;margin-top:16px;justify-content:flex-end">'
    +'<button class="btn btn-outline" onclick="closeModal()">Cancel</button>'
    +'<button class="btn btn-primary" onclick="runArchive()">'+ic('archive',16)+' Generate & Archive</button>'
    +'</div>'
    +'</div>');
}

async function runArchive(){
  const clientId=(document.getElementById('arch-client')||{}).value;
  const fromVal=(document.getElementById('arch-from')||{}).value;
  const toVal=(document.getElementById('arch-to')||{}).value;
  const scope=((document.getElementById('arch-scope')||{}).value)==='school'?'school':'oneone';
  if(!clientId||!fromVal||!toVal){toast('Fill in all fields.','error');return;}
  if(fromVal>toVal){toast(scope==='school'?'Term start must be before term end.':'From date must be before To date.','error');return;}
  const client=DB.clients.find(c=>c.id===clientId);
  if(!client){toast('Client not found.','error');return;}
  closeModal();
  toast('Collecting everything for this client…');
  // v-DC: everything is read fresh from the database; if any read fails, no file is made (never a half archive)
  const D=await _arcCollect(clientId,fromVal,toVal,scope);
  if(!D){toast('⚠ Could not read all of this client’s records, so no archive was made. Please check your connection and try again.','error',9000);return;}
  if(!D.sessions.length&&!D.behaviors.length&&!D.abc.length&&!D.schoolDays&&!(D.toilet||[]).length){toast(scope==='school'?'No School Shadow data found for that term.':'No session, behavior, or ABC data found for that period.','error');return;}
  const html=buildOfflineArchiveHTML(D);
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([html],{type:'text/html'}));
  const fname=(client.name.replace(/[^a-z0-9]/gi,'_'))+'_archive_'+(scope==='school'?'school':'1to1')+'_'+fromVal+'_to_'+toVal+'.html';
  a.download=fname;document.body.appendChild(a);a.click();a.remove();
  D.file=fname;
  _arcAfter(D,fname);
}

// v-DC: read EVERYTHING for one client fresh from the database (not the screen copy). null = a read failed.
// v-DT: scope 'oneone' keeps only 1:1 rows, scope 'school' only School Shadow rows (+ counts the School days in the term).
async function _arcCollect(cid,fromVal,toVal,scope){
  scope=scope==='school'?'school':'oneone';const sch=scope==='school';
  const e=encodeURIComponent(cid),q='client_id=eq.'+e+'&order=date.asc,id.asc';
  let r;
  try{r=await Promise.all([
    sbFetch('clients','GET',null,'select=*&id=eq.'+e),
    sbFetch('lessons','GET',null,'select=*&client_id=eq.'+e),
    sbFetch('bips','GET',null,'select=*&client_id=eq.'+e),
    _sbFetchAll('sessions','select=*&'+q),
    _sbFetchAll('behaviors','select=*&'+q),
    _sbFetchAll('abc_data','select=*&'+q)
  ]);}catch(x){return null;}
  if(r.some(function(x){return !Array.isArray(x);})||!r[0].length)return null;
  const fromDate=sch?fromVal:fromVal+'-01',toDate=sch?toVal:toVal+'-31';
  const inR=function(x){var d=String(x.date||'').slice(0,10);return d>=fromDate&&d<=toDate;};
  const mine=function(x){return sch?_arcIsSchool(x):!_arcIsSchool(x);};
  const mineS=function(x){return sch?_arcSessIsSchool(x):!_arcSessIsSchool(x);};
  const inS=r[3].map(rowToSession).filter(inR);
  const staff={};(DB.users||[]).forEach(function(u){staff[u.id]=u.name;});
  const client=rowToClient(r[0][0]);
  // v-FH: toilet trips (1:1 archive only). Read fresh; if the read fails and this child has toilet training set up, NO file (never a half archive).
  // A child without toilet training is never blocked by it.
  let tl=[];
  if(!sch){
    let tr=null;try{tr=await _sbFetchAll('toilet_trips','select=*&client_id=eq.'+e+'&order=trip_date.asc,id.asc');}catch(x){tr=null;}
    if(!Array.isArray(tr)){if(_tlSchedList(client).length)return null;}
    else tl=tr.map(rowToToilet).filter(inR).filter(function(x){return !_arcIsSchool(x);});
  }
  let schoolDays=0;
  if(sch){const ss=(client&&client.schoolShadow)||{},ds={};Object.keys(ss.log||{}).concat(Object.keys(ss.netLog||{})).forEach(function(d){if(inR({date:d}))ds[d]=1;});schoolDays=Object.keys(ds).length;}
  return {kind:'care-binder-archive',v:2,scope:scope,app:APP_VERSION,made:_todayLocal(),madeBy:(currentUser&&currentUser.name)||'',
    from:fromVal,to:toVal,fromDate:fromDate,toDate:toDate,staff:staff,schoolDays:schoolDays,
    client:client,lessons:r[1].map(rowToLesson),bips:r[2].map(rowToBIP),
    sessions:inS.filter(mineS),sessOther:inS.filter(function(x){return !mineS(x);}).length,dbSess:r[3].length,behaviors:r[4].map(rowToBehavior).filter(inR).filter(mine),abc:r[5].map(rowToABC).filter(inR).filter(mine),toilet:tl};
}

// v-FM: the Toilet success graph in the offline viewer uses the SAME code as the binder (_svgChart and the _tlGraph... functions of js/94),
// copied into the page as text, so the graph looks and counts the same everywhere. The viewer has no breaks list of its own for it
// (_arcBrk is filled by the viewer). If any piece is missing the viewer simply shows no graph (the Day by day table is always there).
function _arcChartJs(){
  try{
    const fns=[esc,_mmmD,_brkTxt,_brkApply,_svgChart,_tlAddDays,_tlSum,_tlSchedList,_tlGraphLab,_tlPhaseMarks,_tlGraphCols,_tlGraphHtml];
    return 'var _arcBrk=[];function _brkList(){return _arcBrk;}function ic(){return "";}\n'+fns.map(function(f){return f.toString();}).join('\n')+'\n';
  }catch(e){return '';}
}
// v-DC: the archive file = the complete record (as data) + a read-only viewer that shows every tab, offline.
function buildOfflineArchiveHTML(D){
  const json=JSON.stringify(D).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
  const title=esc((D.client&&D.client.name)||'')+' — '+(D.scope==='school'?'School Shadow archive ':'1:1 archive ')+esc(D.from)+' to '+esc(D.to);
  return '<!DOCTYPE html>\n<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+'</title></head><body>'
    +'<div id="arc-root"><p style="font-family:sans-serif;padding:20px">Opening the archive… If nothing appears, open this file in Safari or Chrome.</p></div>'
    +'<script type="application/json" id="arc-data">'+json+'<\/script>'
    +'<script>'+_arcChartJs()+_arcViewer.toString()+'\ntry{_arcViewer(JSON.parse(document.getElementById("arc-data").textContent));}catch(e){document.getElementById("arc-root").innerHTML="<p style=\\"font-family:sans-serif;color:#b23a2a;padding:20px\\">This archive could not be shown ("+String(e&&e.message||e).replace(/</g,"&lt;")+"). The complete record is still saved inside this file.</p>";}<\/script>'
    +'</body></html>';
}

// v-DC: after the download: Keep (default) or Clean up, inside the app. Never a browser pop-up (it can close by itself).
// v-DU: Clean up works for BOTH archives (1:1 and School Shadow). It removes only RECORD data that is in the file and always keeps the last days.
let _arcPending=null,_arcBusy=false;
function _arcAfter(D,fname){
  _arcPending=D;if(fname&&fname!=='the archive file')D.file=fname;
  const sch=D.scope==='school',n=D.sessions.length,b=D.behaviors.length,a=D.abc.length,tn=(D.toilet||[]).length;
  modal('<div><h3 style="margin-bottom:10px">'+(sch?ic('school',18)+' School Shadow archive made':ic('archive',18)+' Archive file made')+'</h3>'+_arcPcNote()
    +'<p style="font-size:.88rem;margin-bottom:8px">It is in your Downloads as <strong>'+esc(D.file||'the archive file')+'</strong>. Please open it and check it shows '+(sch?'this client’s School Shadow tab and the All notes tab.':'this client’s tabs and the All notes tab.')+'</p>'
    +'<p style="font-size:.82rem;color:var(--muted);margin-bottom:6px">In the file: '+(sch?D.schoolDays+' school day'+(D.schoolDays===1?'':'s')+', '+n+' School session'+(n===1?'':'s')+', '+b+' School behavior log entr'+(b===1?'y':'ies')+', '+a+' School ABC entr'+(a===1?'y':'ies')+', plus the timetable, targets and all notes.':n+' 1:1 session'+(n===1?'':'s')+', '+b+' behavior log entr'+(b===1?'y':'ies')+', '+a+' ABC entr'+(a===1?'y':'ies')+(tn?', '+tn+' toilet trip'+(tn===1?'':'s'):'')+', plus the case info, every lesson and BIP and all notes. School Shadow has its own archive.')+'</p>'
    +(D.sessOther?'<p style="font-size:.8rem;color:#8a6410;margin-bottom:6px">'+D.sessOther+' more session'+(D.sessOther===1?'':'s')+' in these dates '+(D.sessOther===1?'belongs':'belong')+' to '+(sch?'the 1:1 archive':'School Shadow')+' and '+(D.sessOther===1?'is':'are')+' not in this file.</p>':'')
    +((!n&&D.dbSess)?'<p style="font-size:.8rem;color:#a3392b;margin-bottom:6px">⚠ This client has '+D.dbSess+' session'+(D.dbSess===1?'':'s')+' in the binder in total, but none that belong to this archive inside these dates. Please check the dates before you clean up.</p>':'')
    +'<p style="font-size:.82rem;color:var(--muted);margin-bottom:6px"><strong>Nothing has been removed from the binder.</strong> When you have opened the file and checked it, use <em>Clean up from an archive file…</em> (client menu or Admin) and choose this file.</p>'
    +'<div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;margin-top:16px">'
    +'<button class="btn btn-primary" onclick="_arcKeep()">OK</button></div></div>');
}
function _arcKeep(){_arcPending=null;closeModal();toast('✓ Archive saved — everything is still in the binder.');}

// v-EC: CLEAN UP is its own button. It works from an archive FILE you choose (made earlier, already checked), so it can be done days later.
// The file is only read as data. Before anything is removed the binder reads the same client and dates again and keeps every row (and School day)
// that is not exactly as it is in the file (changed or added since), so a later clean-up can never remove something newer than the archive.
function showCleanUpFile(cid,scope){
  scope=scope==='school'?'school':'oneone';
  if(!['supervisor','director','admin'].includes(currentUser.role)){toast('Only supervisors, directors, and admins can clean up.','error');return;}
  modal('<div><h3 style="margin-bottom:10px">'+ic('eraser',18)+' Clean up '+(scope==='school'?'School Shadow':'1:1 data')+' from an archive file</h3>'+_arcPcNote()
    +'<p style="font-size:.83rem;color:var(--muted);margin-bottom:12px">Choose the '+(scope==='school'?'School Shadow':'1:1')+' archive file you made earlier and have opened and checked (the .html file). You will see what would be removed before anything happens. Only records and notes that are in the file, and unchanged since, can be removed. The last days and the newest 2 notes of every notes list always stay.</p>'
    +'<input type="file" id="arc-cfile" accept=".html,.htm,.json" onchange="_arcCleanFile(this,\''+(cid||'')+'\',\''+scope+'\')">'
    +'<div style="display:flex;gap:8px;margin-top:16px;justify-content:flex-end"><button class="btn btn-outline" onclick="closeModal()">Cancel</button></div></div>');
}
function _arcCleanFile(inp,cid,scope){
  const f=inp&&inp.files&&inp.files[0];if(!f)return;
  if(f.size>60*1024*1024){toast('This file is too big to be an archive.','error');return;}
  const r=new FileReader();
  r.onerror=function(){toast('Could not read this file.','error');};
  r.onload=function(){_arcCleanPlanFile(_arcParse(r.result),cid||'',f.name,scope);};
  r.readAsText(f);
}
function _arcCleanStop(msg){modal('<div><h3 style="margin-bottom:10px">Nothing was removed</h3><p style="font-size:.88rem;margin-bottom:8px">'+esc(msg)+'</p><div style="display:flex;justify-content:flex-end;margin-top:16px"><button class="btn btn-primary" onclick="closeModal()">OK</button></div></div>');}
// v-EH: WHY rows count as "changed since the archive". Counts and FIELD NAMES only (never values), so a screenshot of the pop-up is safe to share.
// For every row of the file: gone = not in the binder any more (or outside the dates), differs = same id but not identical (field names listed).
function _arcChgInfo(F,N,D,changedDays){
  const same=function(a,b){try{return JSON.stringify(a)===JSON.stringify(b);}catch(e){return false;}};
  const part=function(label,fileRows,nowRows){
    const m={};(nowRows||[]).forEach(function(x){m[x.id]=x;});let gone=0,diff=0;const fc={};
    (fileRows||[]).forEach(function(x){if(!x||typeof x.id!=='string')return;const y=m[x.id];if(!y){gone++;return;}if(same(x,y))return;diff++;
      Object.keys(Object.assign({},x,y)).forEach(function(k){if(!same(x[k],y[k]))fc[k]=(fc[k]||0)+1;});});
    if(!gone&&!diff)return '';
    const f=Object.keys(fc).sort(function(a,b){return fc[b]-fc[a];}).slice(0,4).map(function(k){return k+' ×'+fc[k];});
    return label+': '+(diff?diff+' differ'+(f.length?' ('+f.join(', ')+')':''):'')+(diff&&gone?', ':'')+(gone?gone+' no longer there':'');
  };
  const p=[part('sessions',F.sessions,N.sessions),part('behavior logs',F.behaviors,N.behaviors),part('ABC',F.abc,N.abc),part('toilet trips',F.toilet,N.toilet)].filter(Boolean);
  if(changedDays)p.push('school days: '+changedDays);
  if(D.noteRem&&D.noteRem.changed)p.push('notes: '+D.noteRem.changed);
  if(D.ftRem&&D.ftRem.changed)p.push('first-trial results: '+D.ftRem.changed);
  return p.join(' · ');
}
function _arcChgDetail(D){return D.chg?'<p style="font-size:.74rem;color:var(--muted);margin:0 0 8px">Detail: '+esc(D.chg)+'</p>':'';}
async function _arcCleanPlanFile(F,cid,fname,scope){
  const isD=function(x){return typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x);};
  if(!F||F.kind!=='care-binder-archive'||F.v!==2||(F.scope!=='oneone'&&F.scope!=='school')||!F.client||typeof F.client.id!=='string'||!isD(F.fromDate)||!isD(F.toDate)||F.fromDate>F.toDate
    ||!Array.isArray(F.sessions)||!Array.isArray(F.behaviors)||!Array.isArray(F.abc)||(F.toilet!==undefined&&!Array.isArray(F.toilet))){_arcCleanStop('This is not a CARE archive file made by this version of the binder (older archives cannot be used for clean-up).');return;}
  if(scope&&F.scope!==scope){_arcCleanStop(F.scope==='school'?'This is a School Shadow archive. Use "Clean up School Shadow from a file…" for it.':'This is a 1:1 archive. Use "Clean up 1:1 data from a file…" for it.');return;}
  if(cid&&cid!==F.client.id){_arcCleanStop('This archive belongs to another client. Open Clean up from the page of the client the file is for, or from Admin.');return;}
  const c=DB.clients.find(function(x){return x.id===F.client.id;});
  if(!c){_arcCleanStop('The client of this archive is not in the binder.');return;}
  const st=getSessState();if(st&&st.started){_arcCleanStop('End & Save (or cancel) the session running on this device first, then clean up.');return;}
  toast('Checking the file against the binder…');
  // read the same client and dates again, fresh from the database
  const fromVal=F.scope==='school'?F.fromDate:F.fromDate.slice(0,7),toVal=F.scope==='school'?F.toDate:F.toDate.slice(0,7);
  const N=await _arcCollect(F.client.id,fromVal,toVal,F.scope);
  if(!N){_arcCleanStop('The binder could not read this client’s records just now, so nothing was removed. Please check your connection and try again.');return;}
  const same=function(a,b){try{return JSON.stringify(a)===JSON.stringify(b);}catch(e){return false;}};
  const keepSame=function(fileRows,nowRows){const m={};(nowRows||[]).forEach(function(x){m[x.id]=x;});return (fileRows||[]).filter(function(x){return x&&typeof x.id==='string'&&m[x.id]&&same(x,m[x.id]);});};
  const D=Object.assign({},F);
  D.sessions=keepSame(F.sessions,N.sessions);D.behaviors=keepSame(F.behaviors,N.behaviors);D.abc=keepSame(F.abc,N.abc);
  D.toilet=F.scope==='oneone'?keepSame(F.toilet||[],N.toilet||[]):[];   // v-FH: only trips that are in the file and exactly the same now
  const changed=(F.sessions.length-D.sessions.length)+(F.behaviors.length-D.behaviors.length)+(F.abc.length-D.abc.length)+((F.toilet||[]).length-D.toilet.length);
  // School days: only days that are exactly the same in the file and in the binder now
  const fs=(F.client.schoolShadow&&typeof F.client.schoolShadow==='object')?F.client.schoolShadow:{},ns=(N.client&&N.client.schoolShadow)||{};
  const eqDays=function(a,b){const o={};Object.keys(a||{}).forEach(function(d){if(b&&b[d]&&same(a[d],b[d]))o[d]=a[d];});return o;};
  const logEq=eqDays(fs.log,ns.log),netEq=eqDays(fs.netLog,ns.netLog);
  const changedDays=(Object.keys(fs.log||{}).filter(function(d){return d>=F.fromDate&&d<=F.toDate;}).length-Object.keys(logEq).filter(function(d){return d>=F.fromDate&&d<=F.toDate;}).length)
    +(Object.keys(fs.netLog||{}).filter(function(d){return d>=F.fromDate&&d<=F.toDate;}).length-Object.keys(netEq).filter(function(d){return d>=F.fromDate&&d<=F.toDate;}).length);
  D.client={id:F.client.id,schoolShadow:{log:logEq,netLog:netEq}};   // (notes are planned separately in D.noteRem)
  D.lessons=N.lessons;   // the mastery rule that decides how many last days stay is read from the lessons as they are now
  D.noteRem=_arcNotePlan(F,N,F.scope,F.fromDate,F.toDate);
  D.ftRem={total:0,groups:[],changed:0};
  if(F.scope==='oneone'){const P0=_arcPlan(D);D.ftRem=_arcFtPlan(F,N,F.fromDate,F.toDate,P0.keep,P0.K);}   // the days that stay are read from the plan of the records
  D.file=fname;D.changed=changed+changedDays+(D.noteRem.changed||0)+(D.ftRem.changed||0);
  D.chg=D.changed?_arcChgInfo(F,N,D,changedDays):'';
  _arcPending=D;_arcCleanAsk();
}


// v-DU: what stays and what goes. K = 5 days, or the longest "N independent in a row" set on any lesson of this child if that is bigger
// (the mastery check needs the last N sessions). Counted by DAY, not per target.
// v-EG: only lessons still being taught (acquisition / DT) can raise it. Maintenance, on-hold and archived lessons do not: staff set a high
// "sessions in a row" on a maintenance lesson to keep it on the Maintenance list, not because the mastery check needs that many days.
function _arcKeepInfo(D){var n=5,who=[];(D.lessons||[]).forEach(function(l){if(!l||l.phase==='maintenance'||l.phase==='hold'||l.phase==='archived')return;var x=parseInt(l.masteryRule&&l.masteryRule.sessions,10);if(x>n){n=x;who=[String(l.name||'')];}else if(x===n&&n>5)who.push(String(l.name||''));});return {n:n,who:who};}
function _arcKeepN(D){return _arcKeepInfo(D).n;}
function _arcKeepWhy(D){const I=_arcKeepInfo(D);if(I.n<=5)return '';const nm=I.who.slice(0,3).map(function(x){return '“'+esc(x||'a lesson')+'”';}).join(', ')+(I.who.length>3?' and '+(I.who.length-3)+' more':'');return ', because '+(I.who.length===1?'the lesson ':'the lessons ')+nm+(I.who.length===1?' needs ':' need ')+I.n+' sessions in a row';}
function _arcLastDates(dates,K){var u=Array.from(new Set(dates.filter(Boolean))).sort();return u.slice(Math.max(0,u.length-K));}
// v-ED: NOTES. Clean up also removes old notes, but every notes list keeps its newest _ARC_NOTE_KEEP (2) notes, so there are always some on screen.
// A "list" is one Sup Notes / Team Notes / Behavior notes list, one lesson's supervisor notes, one SD's notes (1:1 clean-up), or the School notes,
// the recommendations, the notes of ONE subject, the notes of ONE school target (School Shadow clean-up). A note can go only if: it is dated inside the archive
// dates, it is in the archive file AND exactly the same in the database now (not edited since), and it is not among the newest 2 of its list now (all dates).
// Notes are matched by their full content, so old notes without an id work too. Notes outside the dates, newer notes and the newest 2 always stay.
const _ARC_NOTE_KEEP=2;
const _ARC_TL_KEEP=14;   // v-FH: toilet trips: the last 14 days that have trips always stay (Songg, 19 Dec 2026)
function _arcNoteLists(client,lessons,scope){
  const out=[],cl=client||{};
  const mapList=function(m){if(!m||typeof m!=='object')return [];if(Array.isArray(m))return m.filter(Boolean);return Object.keys(m).map(function(k){return {k:k,n:m[k]};}).filter(function(x){return x.n&&typeof x.n==='object';});};
  const arr=function(a){return Array.isArray(a)?a.filter(function(x){return x&&typeof x==='object';}):[];};
  if(scope==='oneone'){
    out.push({key:'gen',label:'Sup Notes',items:arr(cl.notes).map(function(n){return {n:n};})});
    out.push({key:'comm',label:'Team Notes',items:arr(cl.commNotes).map(function(n){return {n:n};})});
    out.push({key:'beh',label:'Behavior notes',items:arr(cl.behaviorNotes).map(function(n){return {n:n};})});
    out.push({key:'tln',label:'Toilet program notes',items:arr(cl.toiletNotes).map(function(n){return {n:n};})});   // v-FH
    (lessons||[]).forEach(function(l){
      out.push({key:'lsn',lid:l.id,label:'Lesson notes',items:arr(l.supNotes).map(function(n){return {n:n};})});
      (l.sds||[]).forEach(function(sd){out.push({key:'sd',lid:l.id,sid:sd.id,label:'SD notes',items:arr(sd.notes).map(function(n){return {n:n};})});});
    });
  }else{
    const ss=(cl.schoolShadow&&typeof cl.schoolShadow==='object')?cl.schoolShadow:{};
    out.push({key:'ssn',label:'School notes',items:arr(ss.notes).map(function(n){return {n:n};})});
    out.push({key:'ssr',label:'Recommendations',items:mapList(ss.recs).map(function(x){return {n:x.n,k:x.k};})});
    const bySubj={};mapList(ss.snotes).forEach(function(x){const g=String(x.n.subj||'');(bySubj[g]=bySubj[g]||[]).push({n:x.n,k:x.k});});
    Object.keys(bySubj).forEach(function(g){out.push({key:'sss',grp:g,label:'Subject notes',items:bySubj[g]});});
    const byT={};mapList(ss.tnotes).forEach(function(x){const g=(x.n.scope||'school')+':'+String(x.n.tid||'');(byT[g]=byT[g]||[]).push({n:x.n,k:x.k});});
    Object.keys(byT).forEach(function(g){out.push({key:'sst',grp:g,label:'Target notes',items:byT[g]});});
  }
  return out;
}
function _arcNoteListId(L){return [L.key,L.lid||'',L.sid||'',L.grp||''].join('|');}
// newest first: date, then saved time, then position in the list (later = newer)
function _arcNoteOrder(items){
  return items.map(function(x,i){return {x:x,i:i};}).sort(function(a,b){
    const da=String(a.x.n.date||'').slice(0,10),db=String(b.x.n.date||'').slice(0,10);
    if(da!==db)return da<db?1:-1;
    const ca=String(a.x.n.createdAt||''),cb=String(b.x.n.createdAt||'');
    if(ca!==cb)return ca<cb?1:-1;
    return b.i-a.i;}).map(function(o){return o.x;});
}
// F = the file's record, N = the same client read again now, from/to = archive dates. Returns {total, lists:[{key,lid,sid,grp,go:[{n,k}]}]}
function _arcNotePlan(F,N,scope,from,to){
  const same=function(a,b){try{return JSON.stringify(a)===JSON.stringify(b);}catch(e){return false;}};
  const fl={};_arcNoteLists(F.client,F.lessons,scope).forEach(function(L){fl[_arcNoteListId(L)]=L;});
  const lists=[];let total=0,changed=0;
  _arcNoteLists(N.client,N.lessons,scope).forEach(function(L){
    const ordered=_arcNoteOrder(L.items),older=ordered.slice(_ARC_NOTE_KEEP),FL=fl[_arcNoteListId(L)];
    if(!FL||!older.length)return;
    const go=older.filter(function(x){
      const d=String(x.n.date||'').slice(0,10);if(!d||d<from||d>to)return false;
      if(FL.items.some(function(y){return same(y.n,x.n);}))return true;
      changed++;return false;   // in the dates and old enough, but edited or added after the archive file was made: it stays
    });
    if(go.length){lists.push({key:L.key,lid:L.lid,sid:L.sid,grp:L.grp,label:L.label,go:go});total+=go.length;}
  });
  return {total:total,lists:lists,changed:changed};
}
// remove the planned notes from one list (matched by full content, first match each); true if at least one was found
function _arcNoteCut(list,go){let any=false;go.forEach(function(x){const j=JSON.stringify(x.n),i=list.findIndex(function(y){return JSON.stringify(y)===j;});if(i>=0){list.splice(i,1);any=true;}});return any;}

// v-EE: FIRST-TRIAL RESULTS. Each target keeps its results (the "Data recorded" strip on the lesson card) INSIDE the lesson record, not in the
// session rows, so a clean-up of sessions left them behind. Clean up now also trims them: per target, a result goes only if it is dated inside the
// archive dates, is NOT on one of the days that stay (the last K days), is not among the newest K results of THAT target (so the mastery check still
// has what it needs), and is in the archive file and exactly the same now. Matched by full content. Plans changes of the lesson record only.
function _arcFtPlan(F,N,from,to,keep,K){
  const same=function(a,b){try{return JSON.stringify(a)===JSON.stringify(b);}catch(e){return false;}};
  const fileT={};
  (F.lessons||[]).forEach(function(l){(l.sds||[]).forEach(function(sd){(sd.targets||[]).forEach(function(t){fileT[l.id+'|'+sd.id+'|'+t.id]=Array.isArray(t.firstTrialData)?t.firstTrialData:[];});});});
  const groups=[];let total=0,changed=0;
  (N.lessons||[]).forEach(function(l){(l.sds||[]).forEach(function(sd){(sd.targets||[]).forEach(function(t){
    const arr=Array.isArray(t.firstTrialData)?t.firstTrialData.filter(function(x){return x&&typeof x==='object';}):[];
    const FL=fileT[l.id+'|'+sd.id+'|'+t.id];if(!FL||arr.length<=K)return;
    const older=arr.map(function(x,i){return {x:x,i:i};}).sort(function(a,b){const da=String(a.x.date||'').slice(0,10),db=String(b.x.date||'').slice(0,10);return da!==db?(da<db?1:-1):b.i-a.i;}).slice(K);
    const go=older.filter(function(o){
      const d=String(o.x.date||'').slice(0,10);if(!d||d<from||d>to||keep[d])return false;
      if(FL.some(function(y){return same(y,o.x);}))return true;
      changed++;return false;
    }).map(function(o){return {n:o.x};});
    if(go.length){groups.push({lid:l.id,sid:sd.id,tid:t.id,go:go});total+=go.length;}
  });});});
  return {total:total,groups:groups,changed:changed};
}
// change one lesson on a FRESH copy read from the database (same safe pattern as _lessonNoteEdit); fn(lesson) returns false when it found nothing to do
async function _arcLessonEdit(lid,fn){
  const l=DB.lessons.find(function(x){return x.id===lid;});if(!l)return 'gone';
  const adopt=function(srv){const k=DB.lessons.findIndex(function(x){return x.id===srv.id;});if(k>=0)DB.lessons[k]=srv;_recBaseline['lessons:'+srv.id]=JSON.stringify(lessonToRow(srv));};
  try{
    if(_recBaseline['lessons:'+l.id]!==JSON.stringify(lessonToRow(l))){const f=await sbSaveLesson(l);if(f===null)return 'fail';}
    const rows=await sbFetch('lessons','GET',null,'select=*&id=eq.'+encodeURIComponent(l.id));
    if(!Array.isArray(rows)||rows.length!==1)return 'fail';
    const srv=rowToLesson(rows[0]);
    if(fn(srv)===false){adopt(srv);return 'gone';}
    const res=await sbSaveLesson(srv);if(res===null)return 'fail';
    adopt(srv);return 'ok';
  }catch(e){return 'fail';}
}
// Only rows that are IN the archive file (D) can ever be removed. Returns the rows / days to remove and the days that stay.
function _arcPlan(D){
  const K=_arcKeepN(D),sch=D.scope==='school',ss=(D.client&&D.client.schoolShadow)||{};
  const dd=function(x){return String(x.date||'').slice(0,10);};
  const inR=function(d){return d>=D.fromDate&&d<=D.toDate;};
  const logDays=sch?Object.keys(ss.log||{}).filter(inR):[],netDays=sch?Object.keys(ss.netLog||{}).filter(inR):[];
  // 1:1: the last K session dates stay. School: the last K dates among the school days (grid, NET, School sessions).
  const kept=_arcLastDates(D.sessions.map(dd).concat(logDays,netDays),K),keep={};kept.forEach(function(d){keep[d]=1;});
  const remS=D.sessions.filter(function(x){return !keep[dd(x)];});
  const byBip={};D.behaviors.forEach(function(x){(byBip[x.bipId||'']=byBip[x.bipId||'']||[]).push(dd(x));});
  const bKeep={};Object.keys(byBip).forEach(function(k){const m={};_arcLastDates(byBip[k],K).forEach(function(d){m[d]=1;});bKeep[k]=m;});
  const remB=D.behaviors.filter(function(x){return !bKeep[x.bipId||''][dd(x)];});
  const aKeep={};_arcLastDates(D.abc.map(dd),K).forEach(function(d){aKeep[d]=1;});
  const remA=D.abc.filter(function(x){return !aKeep[dd(x)];});
  const remLog=logDays.filter(function(d){return !keep[d];}),remNet=netDays.filter(function(d){return !keep[d];});
  const nN=(D.noteRem&&D.noteRem.total)||0,nF=(D.ftRem&&D.ftRem.total)||0;
  // v-FH: toilet trips (1:1 only): the last _ARC_TL_KEEP days that have trips stay
  const tList=sch?[]:(D.toilet||[]),tKept=_arcLastDates(tList.map(dd),_ARC_TL_KEEP),tKeep={};tKept.forEach(function(d){tKeep[d]=1;});
  const remT=tList.filter(function(x){return !tKeep[dd(x)];});
  return {K:K,kept:kept,keep:keep,remS:remS,remB:remB,remA:remA,remT:remT,tKept:tKept,remLog:remLog,remNet:remNet,remN:nN,remF:nF,total:remS.length+remB.length+remA.length+remT.length+remLog.length+remNet.length+nN+nF};
}
function _arcCleanAsk(){
  const D=_arcPending;if(!D){closeModal();return;}
  const P=_arcPlan(D),sch=D.scope==='school',fd=function(d){return esc(fmtDateShort(d));};
  const back='<button class="btn btn-outline" onclick="_arcKeep()">Cancel</button>';
  if(!P.total){
    modal('<div><h3 style="margin-bottom:10px">Nothing to clean up</h3><p style="font-size:.88rem;margin-bottom:8px">These dates hold only the last '+P.K+' day'+(P.K===1?'':'s')+' of records'+_arcKeepWhy(D)+', and those always stay in the binder.'+(D.changed?' '+D.changed+' record'+(D.changed===1?' was':'s were')+' changed or added after the archive was made, so they stay too.':'')+' Everything is still in the binder.</p>'+_arcChgDetail(D)+'<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:16px"><button class="btn btn-primary" onclick="_arcKeep()">OK</button></div></div>');return;
  }
  const rm=[];
  if(P.remS.length)rm.push(P.remS.length+(sch?' School session':' 1:1 session')+(P.remS.length===1?'':'s'));
  if(P.remB.length)rm.push(P.remB.length+(sch?' School ':' ')+'behavior log entr'+(P.remB.length===1?'y':'ies'));
  if(P.remA.length)rm.push(P.remA.length+(sch?' School ':' ')+'ABC entr'+(P.remA.length===1?'y':'ies'));
  if(P.remT.length)rm.push(P.remT.length+' toilet trip'+(P.remT.length===1?'':'s'));
  if(P.remLog.length)rm.push(P.remLog.length+' school day'+(P.remLog.length===1?'':'s')+' of grid boxes');
  if(P.remNet.length)rm.push(P.remNet.length+' day'+(P.remNet.length===1?'':'s')+' of NET numbers');
  if(P.remN)rm.push(P.remN+' older note'+(P.remN===1?'':'s'));
  if(P.remF)rm.push(P.remF+' older first-trial result'+(P.remF===1?'':'s')+' (the “Data recorded” strips)');
  const inp='style="padding:5px 8px;border:1px solid var(--border);border-radius:6px;font-size:.85rem;width:100%"';
  modal('<div style="max-width:480px"><h3 style="margin-bottom:10px;color:#a3392b">Clean up the binder?</h3>'+_arcPcNote()
    +'<p style="font-size:.88rem;margin-bottom:8px">This removes <strong>'+rm.join(', ')+'</strong> ('+esc(D.from)+' to '+esc(D.to)+') from the database, for everyone. Everything removed is in the archive file. <strong>It cannot be undone.</strong></p>'
    +'<p style="font-size:.82rem;margin-bottom:6px">These days stay, so graphs and history carry on: <strong>'+(P.kept.length?P.kept.slice().reverse().map(fd).join(', '):'none')+'</strong> (the last '+P.K+_arcKeepWhy(D)+').</p>'
    +(!sch&&(D.toilet||[]).length?'<p style="font-size:.82rem;margin-bottom:6px">Toilet trips: the last '+_ARC_TL_KEEP+' days with trips stay'+(P.tKept.length?' (from '+fd(P.tKept[0])+')':'')+'.</p>':'')
    +(D.changed?'<p style="font-size:.82rem;margin-bottom:6px;color:#8a6410">'+D.changed+' record'+(D.changed===1?'':'s')+', note'+(D.changed===1?'':'s')+' or school day'+(D.changed===1?'':'s')+' '+(D.changed===1?'was':'were')+' changed or added after the archive file was made. '+(D.changed===1?'It stays':'They stay')+' in the binder; make a new archive to include '+(D.changed===1?'it':'them')+'.</p>'+_arcChgDetail(D):'')
    +'<p style="font-size:.82rem;color:var(--muted);margin-bottom:10px">Always stays: case info, lessons, SD and targets (also mastered and on hold), BIP plans'+(sch?', the timetable and School targets':'')+', the toilet schedule history and toilet reinforcer list, the newest '+_ARC_NOTE_KEEP+' notes of every notes list, the newest '+P.K+' first-trial results of every target, and everything dated outside these dates.</p>'
    +(sch?'<div style="background:#f5f6f8;border:1px solid #e6e9ee;border-radius:8px;padding:8px 10px;margin-bottom:10px;font-size:.84rem">'
      +'<div style="font-weight:700;margin-bottom:4px">What happens next?</div>'
      +'<label style="display:block;margin-bottom:4px"><input type="radio" name="arc-next" value="same" checked> Continue with the same schedule (next term of this academic year)</label>'
      +'<label style="display:block"><input type="radio" name="arc-next" value="new"> Start a new academic year. The old timetable is saved with the days that stay, and the timetable you see becomes a copy for you to edit.</label>'
      +'<input type="text" id="arc-name" maxlength="60" placeholder="Term name (optional), for example Term 2" '+inp.replace('width:100%','width:100%;margin-top:8px')+'></div>':'')
    +'<label style="font-weight:600;font-size:.82rem;display:block;margin-bottom:4px">Only after you have opened the archive file and checked it: type <strong>REMOVE</strong> to confirm</label>'
    +'<input type="text" id="arc-type" autocomplete="off" placeholder="REMOVE" '+inp+'>'
    +'<div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;margin-top:14px">'+back
    +'<button class="btn" style="background:#a3392b;color:#fff" onclick="_arcCleanRun()">Remove '+P.total+' record'+(P.total===1?'':'s')+'</button></div></div>');
}
async function _arcCleanRun(){
  if(_arcBusy)return;
  const D=_arcPending;if(!D)return;
  if((((document.getElementById('arc-type')||{}).value)||'').trim().toUpperCase()!=='REMOVE'){toast('Type REMOVE to confirm.','error');return;}
  const st=getSessState();if(st&&st.started){toast('End & Save (or cancel) the session running on this device first, then clean up.','error',6000);return;}
  const c=DB.clients.find(function(x){return D.client&&x.id===D.client.id;});if(!c){toast('Client not found.','error');return;}
  const next=(((document.querySelector('input[name="arc-next"]:checked')||{}).value)==='new')?'new':'same';
  const name=((((document.getElementById('arc-name')||{}).value)||'').trim()).slice(0,60);
  const P=_arcPlan(D),sch=D.scope==='school';
  _arcBusy=true;_arcPending=null;closeModal();
  toast('Removing archived records from the database…');try{showSaveStatus('saving','Cleaning up…');}catch(e){}
  try{
    // 1) record rows. Only rows that are in the file, only of this archive's side (1:1 or School); the database must confirm each one (v-CI).
    var kS={},kB={},kA={},bad=0;
    for(const x of P.remS){if(_arcSessIsSchool(x)!==sch){bad++;continue;}if(await _sbDel('sessions',x.id))kS[x.id]=1;else bad++;}
    for(const x of P.remB){if(_arcIsSchool(x)!==sch){bad++;continue;}if(await _sbDel('behaviors',x.id))kB[x.id]=1;else bad++;}
    for(const x of P.remA){if(_arcIsSchool(x)!==sch){bad++;continue;}if(await _sbDel('abc_data',x.id))kA[x.id]=1;else bad++;}
    // v-FH: toilet trips (1:1 only, setting therapy); the database must confirm each delete
    var kT={};
    for(const x of P.remT){if(sch||_arcIsSchool(x)){bad++;continue;}if(await _sbDel('toilet_trips',x.id))kT[x.id]=1;else bad++;}
    if(Object.keys(kT).length){const tc=D.client.id;if(_tlRows[tc])_tlRows[tc]=_tlRows[tc].filter(function(x){return !kT[x.id];});Object.keys(kT).forEach(function(i){delete _recBaseline['toilet_trips:'+i];});}
    DB.sessions=DB.sessions.filter(function(x){return !kS[x.id];});
    DB.behaviors=(DB.behaviors||[]).filter(function(x){return !kB[x.id];});
    DB.abcData=(DB.abcData||[]).filter(function(x){return !kA[x.id];});
    // 2) School only: the school days (grid + NET) leave the client record through the normal merged save, together with the term record.
    var gridBad=0,gridState='';
    if(sch&&c.schoolShadow&&typeof c.schoolShadow==='object'){
      const ss=c.schoolShadow,snap=JSON.stringify({log:ss.log||{},netLog:ss.netLog||{},years:ss.years||null,notes:ss.notes||[],recs:ss.recs||null,snotes:ss.snotes||null,tnotes:ss.tnotes||null});
      const nS=Object.keys(kS).length,nB=Object.keys(kB).length,nA=Object.keys(kA).length;
      if(!ss.log)ss.log={};if(!ss.netLog)ss.netLog={};
      P.remLog.forEach(function(d){delete ss.log[d];});P.remNet.forEach(function(d){delete ss.netLog[d];});
      // v-ED: old School Shadow notes leave in the SAME merged save (the newest 2 of each list stay); a real delete survives the merge
      (D.noteRem&&D.noteRem.lists||[]).forEach(function(L){
        if(L.key==='ssn'){const j=L.go.map(function(x){return JSON.stringify(x.n);});ss.notes=(ss.notes||[]).filter(function(n){const i=j.indexOf(JSON.stringify(n));if(i>=0){j[i]=null;return false;}return true;});}
        else{const m=L.key==='ssr'?ss.recs:L.key==='sss'?ss.snotes:ss.tnotes;if(m)L.go.forEach(function(x){if(x.k!=null&&m[x.k]&&JSON.stringify(m[x.k])===JSON.stringify(x.n))delete m[x.k];});}
      });
      const yid='yr-'+D.toDate+'-'+String(uid()).slice(-5);
      const rec={id:yid,name:name,kind:'term',from:D.from,to:D.to,at:new Date().toISOString(),by:currentUser.name,byId:currentUser.id,file:D.file||'',
        days:P.remLog.length,netDays:P.remNet.length,sessions:nS,behaviors:nB,abc:nA,notes:P.remN||0,kept:P.kept.slice(),next:next};
      if(next==='new'){
        // the old timetable travels with the days that stay (read by _ssTT); the live timetable is simply left as the starting copy
        rec.tt={slots:JSON.parse(JSON.stringify(ss.slots||[])),grid:JSON.parse(JSON.stringify(ss.grid||{}))};rec.checked=false;
        P.kept.forEach(function(d){if(ss.log[d])ss.log[d].tt=yid;if(ss.netLog[d])ss.netLog[d].tt=yid;});
      }
      ss.years=Object.assign({},ss.years||{});ss.years[yid]=rec;
      var ok=false;try{ok=(await sbSaveClient(c))===true;}catch(e){ok=false;}
      if(!ok){
        const old=JSON.parse(snap);ss.log=old.log;ss.netLog=old.netLog;if(old.years)ss.years=old.years;else delete ss.years;ss.notes=old.notes;['recs','snotes','tnotes'].forEach(function(k){if(old[k])ss[k]=old[k];else delete ss[k];});
        gridState='failed';
      }else{
        // check against the database: days that came back (someone recorded or edited them meanwhile) are reported, never hidden
        try{const fr=await sbFetch('clients','GET',null,'select=*&id=eq.'+encodeURIComponent(c.id));
          if(Array.isArray(fr)&&fr.length){const sv=(rowToClient(fr[0]).schoolShadow)||{};gridBad=P.remLog.filter(function(d){return (sv.log||{})[d];}).length+P.remNet.filter(function(d){return (sv.netLog||{})[d];}).length;}
          else gridState='unchecked';}catch(e){gridState='unchecked';}
      }
    }
    // v-ED: 1:1 notes. Each list is changed on a FRESH copy read from the database (the same safe path as deleting one note by hand: _clientListEdit / _lessonNoteEdit),
    // so a note added by someone else a moment ago is never lost. The newest 2 of each list stay.
    var noteFail=0;
    if(!sch&&D.noteRem&&D.noteRem.lists){
      for(const L of D.noteRem.lists){
        const fn=function(list){return _arcNoteCut(list,L.go);};
        let res='fail';
        try{
          if(L.key==='gen'||L.key==='comm'||L.key==='beh'||L.key==='tln')res=await _clientListEdit(c.id,{gen:'notes',comm:'commNotes',beh:'behaviorNotes',tln:'toiletNotes'}[L.key],fn);
          else if(L.key==='lsn')res=await _lessonNoteEdit({kind:'lsn',ctx:{lid:L.lid}},fn);
          else if(L.key==='sd')res=await _lessonNoteEdit({kind:'sd',ctx:{lid:L.lid,sid:L.sid}},fn);
        }catch(e){res='fail';}
        if(res==='fail')noteFail+=L.go.length;
      }
    }
    // v-EE: first-trial results inside the lessons (1:1 clean-up only), one lesson at a time on a FRESH copy
    var ftFail=0;
    if(!sch&&D.ftRem&&D.ftRem.groups&&D.ftRem.groups.length){
      const byL={};D.ftRem.groups.forEach(function(G){(byL[G.lid]=byL[G.lid]||[]).push(G);});
      for(const lid of Object.keys(byL)){
        const res=await _arcLessonEdit(lid,function(srv){let any=false;byL[lid].forEach(function(G){const sd=(srv.sds||[]).find(function(x){return x.id===G.sid;});const t=sd&&(sd.targets||[]).find(function(x){return x.id===G.tid;});if(t&&Array.isArray(t.firstTrialData)&&_arcNoteCut(t.firstTrialData,G.go))any=true;});return any;});
        if(res==='fail')ftFail+=byL[lid].reduce(function(n,G){return n+G.go.length;},0);
      }
    }
    // v-EC: ask the database again. A delete that was answered OK but removed nothing must never be reported as done.
    var stillN=0,verifyFail=false;
    try{const eid=encodeURIComponent(D.client.id);
      const vr=await Promise.all(['sessions','behaviors','abc_data'].map(function(t){return _sbFetchAll(t,'select=id&client_id=eq.'+eid+'&order=id.asc');}));
      if(vr.some(function(a){return !Array.isArray(a);}))verifyFail=true;
      else{const have={};vr.forEach(function(a){a.forEach(function(r){have[r.id]=1;});});
        if(P.remT.length){const tv=await _sbFetchAll('toilet_trips','select=id&client_id=eq.'+eid+'&order=id.asc');if(!Array.isArray(tv))verifyFail=true;else tv.forEach(function(r){have[r.id]=1;});}   // v-FH
        [kS,kB,kA,kT].forEach(function(m){Object.keys(m).forEach(function(i){if(have[i])stillN++;});});}
    }catch(e){verifyFail=true;}
    // v-ED / v-EE: read the client and lessons again and count planned notes and first-trial results that are still there
    var noteStill=0,ftStill=0;
    if((D.noteRem&&D.noteRem.total)||(D.ftRem&&D.ftRem.total)){
      try{
        const cr=await sbFetch('clients','GET',null,'select=*&id=eq.'+encodeURIComponent(D.client.id));
        const lr=sch?[]:await sbFetch('lessons','GET',null,'select=*&client_id=eq.'+encodeURIComponent(D.client.id));
        if(!Array.isArray(cr)||!cr.length||!Array.isArray(lr))verifyFail=true;
        else{
          const lessonsNow=lr.map(rowToLesson);
          const cur={};_arcNoteLists(rowToClient(cr[0]),lessonsNow,D.scope).forEach(function(L){cur[_arcNoteListId(L)]=L;});
          (D.noteRem.lists||[]).forEach(function(L){const CL=cur[_arcNoteListId(L)];if(!CL)return;
            L.go.forEach(function(x){const j=JSON.stringify(x.n);if(CL.items.some(function(y){return JSON.stringify(y.n)===j;}))noteStill++;});});
          ((D.ftRem&&D.ftRem.groups)||[]).forEach(function(G){const l=lessonsNow.find(function(x){return x.id===G.lid;});const sd=l&&(l.sds||[]).find(function(x){return x.id===G.sid;});const t=sd&&(sd.targets||[]).find(function(x){return x.id===G.tid;});
            if(t&&Array.isArray(t.firstTrialData))G.go.forEach(function(x){const j=JSON.stringify(x.n);if(t.firstTrialData.some(function(y){return JSON.stringify(y)===j;}))ftStill++;});});
        }
      }catch(e){verifyFail=true;}
    }
    const tot=Object.keys(kS).length+Object.keys(kB).length+Object.keys(kA).length+Object.keys(kT).length-stillN;
    if(bad||gridState==='failed'||gridBad||stillN||verifyFail||noteStill||noteFail||ftStill||ftFail){
      toast('⚠ Clean-up only partly done: '+(bad?bad+' record'+(bad>1?'s':'')+' could not be removed. ':'')+(gridState==='failed'?'The School days could not be removed (connection), nothing was changed there. ':'')+(gridBad?gridBad+' school day'+(gridBad>1?'s':'')+' came back or could not be removed. ':'')+(stillN?stillN+' record'+(stillN>1?'s are':' is')+' STILL in the database although the delete was accepted (it was not removed). ':'')+(noteStill||noteFail?(noteStill||noteFail)+' old note'+((noteStill||noteFail)>1?'s were':' was')+' NOT removed. ':'')+(ftStill||ftFail?(ftStill||ftFail)+' first-trial result'+((ftStill||ftFail)>1?'s were':' was')+' NOT removed. ':'')+(verifyFail?'The check afterwards could not read the database, so please reload and look. ':'')+'Your archive file is safe and complete. Please reload, then use Clean up from an archive file again with the same file to finish.','error',14000);
    }else{
      try{showSaveStatus('saved','Clean-up done ✓');}catch(e){}
      toast('✓ Clean-up done: '+tot+' record'+(tot===1?'':'s')+(P.remN?' and '+P.remN+' old note'+(P.remN===1?'':'s'):'')+(P.remF?' and '+P.remF+' first-trial result'+(P.remF===1?'':'s'):'')+(sch?' and '+(P.remLog.length+P.remNet.length)+' day-entr'+((P.remLog.length+P.remNet.length)===1?'y':'ies')+' of grid / NET':'')+' removed. The last '+P.K+' day'+(P.K===1?'':'s')+' stay'+(P.remT.length?' (toilet trips: the last '+_ARC_TL_KEEP+' days with trips)':'')+'.'+(sch&&next==='new'?' New academic year: please check the timetable.':''),'success',9000);
    }
  }finally{_arcBusy=false;}
  render();
}

// v-DC: FULL offline archive viewer. This function is copied (as text) into every archive file and runs there,
// offline, on the record saved inside the file. It must stay self-contained: no app helpers, no network.
function _arcViewer(D){
  var E=function(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');};
  var FD=function(d){if(!d)return'';var p=String(d).slice(0,10).split('-');return p.length<3?String(d):p[2]+'.'+p[1]+'.'+p[0].slice(2);};
  var C=D.client||{},from=D.fromDate||'',to=D.toDate||'9999';
  var inP=function(d){d=String(d||'').slice(0,10);return !!d&&d>=from&&d<=to;};
  var who=function(n){if(!n)return'';var st=D.staff||{};return n.authorName||st[n.authorId]||st[n.author]||n.author||n.by||n.byName||'';};
  var byDate=function(a,b){return String(a.date||'').localeCompare(String(b.date||''));};
  var newest=function(a,b){return String(b.date||'').localeCompare(String(a.date||''));};
  var mapList=function(m){if(!m)return[];if(Array.isArray(m))return m.filter(Boolean);return Object.keys(m).map(function(k){return m[k];}).filter(function(x){return x&&typeof x==='object';});};
  // v-EV: Sup Notes and BIP text may carry style tags [b] [u] [y] [g] (bold, underline, yellow, green): FMT(text,1) draws them
  // like the binder (self-contained copy of _rtParse / _rtFmt in js/85, archive look). Text without tags: the old FMT below.
  var RTF=function(text){var vis=[],st=[],nb=0,nu=0,hl=[],last=0,m,re=/\[(\/?)([bugy])\]/gi;text=String(text||'');
    var add=function(x){var h=hl.length?hl[hl.length-1]:'',k=(nb>0?1:0)|(nu>0?2:0)|(h==='y'?4:h==='g'?8:0);for(var i=0;i<x.length;i++){vis.push(x.charAt(i));st.push(k);}};
    while((m=re.exec(text))){add(text.slice(last,m.index));last=re.lastIndex;var cl=!!m[1],t=m[2].toLowerCase();
      if(t==='b')nb=Math.max(0,nb+(cl?-1:1));else if(t==='u')nu=Math.max(0,nu+(cl?-1:1));else if(!cl)hl.push(t);else{var q=hl.lastIndexOf(t);if(q>=0)hl.splice(q,1);}}
    add(text.slice(last));var T=vis.join(''),out=[],lr=/[^\n]+/g,lm;
    var sty=function(k){var a=[];if(k&1)a.push('font-weight:700');if(k&2)a.push('text-decoration:underline');if(k&12)a.push('background:'+(k&8?'#b9f6ca':'#fff176')+';border-radius:2px;-webkit-print-color-adjust:exact;print-color-adjust:exact');return a.join(';');};
    var seg=function(a,b){var o='',i=a;while(i<b){var k=st[i],j=i;while(j<b&&st[j]===k)j++;var tx=E(T.slice(i,j));o+=k?'<span style="'+sty(k)+'">'+tx+'</span>':tx;i=j;}return o;};
    while((lm=lr.exec(T))){var line=lm[0];if(!line.trim())continue;var o0=lm.index+(line.length-line.replace(/^\s+/,'').length);line=line.trim();
      var S=function(a,b){return seg(o0+a,o0+b);},bm=line.match(/^[-\u2022*]\s+/),mm,off;
      if(bm){out.push('<div class="bl"><span>\u25b8</span><span>'+S(bm[0].length,line.length)+'</span></div>');continue;}
      mm=line.match(/^([A-Za-z\u0e00-\u0e7f][^:]{0,50}?):(?:\s+(.+))?$/);
      if(mm){off=mm[2]?line.indexOf(mm[2],mm[1].length+1):0;out.push('<p><strong>'+S(0,mm[1].length)+':</strong>'+(mm[2]?' '+S(off,off+mm[2].length):'')+'</p>');continue;}
      out.push('<p>'+S(0,line.length)+'</p>');}
    return out.join('');};
  var FMT=function(text,rich){if(rich&&/\[\/?[bugy]\]/i.test(String(text||'')))return RTF(text);return String(text||'').split(/\n+/).filter(function(l){return l.trim();}).map(function(line){line=line.trim();
    if(/^[-•*]\s+/.test(line))return '<div class="bl"><span>▸</span><span>'+E(line.replace(/^[-•*]\s+/,''))+'</span></div>';
    var m=line.match(/^([A-Za-z฀-๿][^:]{0,50}?):(?:\s+(.+))?$/);
    if(m)return '<p><strong>'+E(m[1])+':</strong>'+(m[2]?' '+E(m[2]):'')+'</p>';
    return '<p>'+E(line)+'</p>';}).join('');};
  var box=function(title,body,sub){return '<section class="card"><h3>'+title+(sub?'<small>'+sub+'</small>':'')+'</h3><div class="cb">'+body+'</div></section>';};
  var none=function(t){return '<p class="muted">'+E(t)+'</p>';};
  var kv=function(rows){rows=rows.filter(function(r){return r[1]!=null&&String(r[1]).trim()!=='';});return rows.length?'<table class="kv">'+rows.map(function(r){return '<tr><th>'+E(r[0])+'</th><td>'+(r[2]?r[1]:E(r[1]))+'</td></tr>';}).join('')+'</table>':'';};
  var noteList=function(arr,extra,rich){arr=(arr||[]).slice().sort(newest);if(!arr.length)return none('No notes in this period.');
    return arr.map(function(n){var meta=[FD(n.date),who(n),n.type||'',n.kind||'',n.role||'',extra?extra(n):''].filter(Boolean).map(E).join(' · ');
      return '<div class="note"><div class="nm">'+meta+(n.editedDate?' <em>(edited '+E(FD(n.editedDate))+(n.editedBy?' by '+E(n.editedBy):'')+')</em>':'')+'</div>'+FMT(n.text,rich)+'</div>';}).join('');};
  var table=function(head,rows){if(!rows.length)return '';return '<div class="tw"><table class="grid"><thead><tr>'+head.map(function(h){return '<th>'+E(h)+'</th>';}).join('')+'</tr></thead><tbody>'+rows.map(function(r){return '<tr>'+r.map(function(c){return '<td>'+c+'</td>';}).join('')+'</tr>';}).join('')+'</tbody></table></div>';};
  // simple line graph: pts=[{l:label,v:number}], opts {suffix,color,max}
  var chart=function(pts,o){o=o||{};var n=pts.length;if(!n)return '';var _f=n>15?n/15:1;var W=Math.round(640*_f),H=170,pl=40,pr=12,pt=16,pb=46,iW=W-pl-pr,iH=H-pt-pb;
    var mx=o.max||Math.max.apply(null,pts.map(function(p){return p.v;}).concat([1]))*1.2;var col=o.color||'#1f8ec4',suf=o.suffix||'';
    var X=function(i){return pl+(n>1?i*iW/(n-1):iW/2);},Y=function(v){return pt+iH-(v/mx)*iH;};var g='';
    for(var i=0;i<=4;i++){var v=mx/4*i,y=Y(v);g+='<line x1="'+pl+'" y1="'+y+'" x2="'+(pl+iW)+'" y2="'+y+'" stroke="#e6e9ee"/><text x="'+(pl-4)+'" y="'+(y+3)+'" text-anchor="end" font-size="9" fill="#94a0ae">'+(Math.round(v*10)/10)+suf+'</text>';}
    var step=_f>1?1:Math.max(1,Math.ceil(n/24));var line=pts.map(function(p,i){return X(i)+','+Y(p.v);}).join(' ');
    pts.forEach(function(p,i){g+='<circle cx="'+X(i)+'" cy="'+Y(p.v)+'" r="3" fill="'+col+'"><title>'+E(p.l)+': '+p.v+suf+'</title></circle>';
      if(i%step===0||i===n-1){var lx=X(i),ly=pt+iH+8;g+='<text transform="rotate(-45,'+lx+','+ly+')" x="'+lx+'" y="'+ly+'" text-anchor="end" font-size="8.5" fill="#6b7280">'+E(p.l)+'</text>';}});
    (o.marks||[]).forEach(function(m){var idx=-1;pts.forEach(function(p,i){if(p.d<m.d)idx=i;});if(idx<0||idx>=n-1)return;var x=(X(idx)+X(idx+1))/2;g+='<line x1="'+x+'" y1="'+pt+'" x2="'+x+'" y2="'+(pt+iH)+'" stroke="#9ca3af" stroke-dasharray="4 3"/><text x="'+(x+3)+'" y="'+(pt+9)+'" font-size="8.5" fill="#6b7280">'+E(m.t)+'</text>';});
    var _sv='<svg viewBox="0 0 '+W+' '+H+'" class="chart"><polyline points="'+line+'" fill="none" stroke="'+col+'" stroke-width="2"/>'+g+'<line x1="'+pl+'" y1="'+pt+'" x2="'+pl+'" y2="'+(pt+iH)+'" stroke="#cdd3db"/><line x1="'+pl+'" y1="'+(pt+iH)+'" x2="'+(pl+iW)+'" y2="'+(pt+iH)+'" stroke="#cdd3db"/></svg>';if(_f===1)return _sv;var _ya='';for(var _q=0;_q<=4;_q++){var _v=mx/4*_q,_y=Y(_v);_ya+='<text x="'+(pl-4)+'" y="'+(_y+3)+'" text-anchor="end" font-size="9" fill="#94a0ae">'+(Math.round(_v*10)/10)+suf+'</text>';}
    return '<div class="chb"><div class="chs"><div style="width:'+(Math.round(_f*1000)/10)+'%">'+_sv+'</div></div><svg class="chart chy" viewBox="0 0 '+pl+' '+H+'" style="width:'+(Math.round(pl/640*10000)/100)+'%"><rect width="'+pl+'" height="'+H+'" fill="#fff"/>'+_ya+'</svg></div><p class="chh">Newest 15 of '+n+' shown, scroll back for older</p>';};
  var first=function(s){return String(s||'').split(' ')[0];};
  var SKIP={id:1,by:1,byId:1,authorId:1,txId:1,tid:1,sdId:1,targetId:1,lessonId:1,ts:1};
  var txt=function(v){if(v==null)return '';if(Array.isArray(v))return v.map(txt).filter(Boolean).join('; ');if(typeof v==='object')return Object.keys(v).filter(function(k){return !SKIP[k]&&v[k]!=null&&v[k]!=='';}).map(function(k){return k+': '+txt(v[k]);}).join(', ');return String(v);};
  var chg=function(m){return [E(FD(m.date)),E(m.label||m.text||m.change||m.reason||m.note||'Plan change'),E(m.byName||(D.staff||{})[m.by]||''),E(m.kind||'')];};
  var scaleTxt=function(sc){if(!sc||typeof sc!=='object')return '';var lb=sc.labels||{};var ks=Object.keys(lb).filter(function(k){return lb[k];});return (sc.min!=null?sc.min:1)+'\u2013'+(sc.max!=null?sc.max:5)+(ks.length?' ('+ks.map(function(k){return k+' '+lb[k];}).join(', ')+')':'');};
  var ST={in_progress:'In progress',mastered:'Mastered',hold:'On hold',archived:'Archived',active:'Active',maintenance:'Maintenance'};var stx=function(s){return ST[s]||s||'';};
  var lessons=(D.lessons||[]).slice().sort(function(a,b){return String(a.name).localeCompare(String(b.name));});
  var sessions=(D.sessions||[]).slice().sort(function(a,b){return String(a.date).localeCompare(String(b.date))||String(a.createdAt||'').localeCompare(String(b.createdAt||''));});
  var lessonById={},targetById={};lessons.forEach(function(l){lessonById[l.id]=l;(l.sds||[]).forEach(function(sd){(sd.targets||[]).forEach(function(t){targetById[t.id]=t;});});});
  var breaks=mapList(C.breaks).filter(function(b){return b.date;}).sort(byDate);
  var brkMarks=breaks.map(function(b){return {d:b.date,t:(b.label||'Break')+(b.days?' · '+b.days+' days':'')};});
  var SETTING={therapy:'1:1 Therapy',shadow:'School Shadow',school:'School visit'},STYPE={individual:'Session',maintenance:'Maintenance probes',overlap:'Overlap'};
  var stimName=function(t,k){var r=(t&&t.stimRename)||{},x=String(k||''),g=0;while(r[x.toLowerCase()]&&g++<20)x=r[x.toLowerCase()];return x;};
  // one recorded target -> readable result
  var val=function(te){if(te.na)return 'N/A';if(te._skipped)return 'skipped';var p=[];
    if(te.pct!=null)p.push(te.pct+'%'+(te.total!=null?' ('+(te.correct!=null?te.correct:'?')+'/'+te.total+')':''));
    if(te.rating!=null)p.push('rating '+te.rating);if(te.count!=null)p.push('count '+te.count);if(te.result)p.push(te.result);
    if(te.steps&&te.steps.length)p.push('steps: '+te.steps.map(function(s,i){return (s.name||s.step||('Step '+(i+1)))+' '+(s.result?(s.nr?'NR':(s.result==='P'&&s.pc?s.pc:s.result)):'–');}).join(', ')+(te.teachIdx!=null?' (teaching step '+(te.teachIdx+1)+')':''));
    if(te.firstTrial)p.push('first trial '+(te.firstNR?'NR':(te.firstTrial==='P'&&te.firstPrompt?te.firstPrompt:te.firstTrial)));if(te.lastTrial)p.push('last trial '+(te.lastNR?'NR':(te.lastTrial==='P'&&te.lastPrompt?te.lastPrompt:te.lastTrial)));return p.join(' · ')||'—';};
  var tVal=function(te,t,s){if(te.na||te._skipped)return null;if(te.pct!=null)return +te.pct;if(te.rating!=null)return +te.rating;if(te.count!=null)return (t&&t.dataType==='tally'&&s.sessTime)?Math.round(te.count/s.sessTime*10)/10:+te.count;
    if(te.steps&&te.steps.length)return Math.round(te.steps.filter(function(x){return x.result==='+';}).length/te.steps.length*100);return null;};
  var tabs=[];var add=function(id,label,html){tabs.push({id:id,l:label,h:html});};

  /* ── CASE INFO ── */
  (function(){var si=C.schoolInfo||{};var lab={schoolName:'School',academicYear:'Academic year',className:'Class / Room',grade:'Grade',teacher:'Teacher',ta:'TA',shadow:'Shadow',guardian:'Guardian',homeAddr:'Home address',schoolAddr:'School address',language:'Language',meds:'Medication',services:'Other services',daysHours:'Days / hours',breakTime:'Break time',notes:'Notes'};
    var lv=function(v){return Array.isArray(v)?v.map(function(x){return typeof x==='object'&&x?[x.name,x.freq,x.provider].filter(Boolean).join(' · ')||txt(x):String(x);}).filter(Boolean).join('\n'):v;};var rows=Object.keys(lab).map(function(k){return [lab[k],lv(si[k])];});Object.keys(si).forEach(function(k){if(!lab[k]&&typeof si[k]!=='object')rows.push([k,si[k]]);});
    var h=box('Client',kv([['Name',C.name],['Date of birth',C.dob],['Diagnosis',C.diagnosis],['Supervisor',(D.staff||{})[C.supervisor]||C.supervisor],['Archive of',D.scope==='school'?'School Shadow (one school term)':'1:1 data (care period)'],['Archive period',FD(from)+' → '+FD(to)],['Made',FD(D.made)+(D.madeBy?' by '+D.madeBy:'')],['Binder version',D.app]]));
    h+=box('Case Info',kv(rows.map(function(r){return [r[0],r[1]==null?'':FMT(r[1]),1];}))||none('No case info.'));
    var rf=(C.reinforcers||[]).map(function(r){return typeof r==='string'?[E(r),'','']:[E(r.name),E(r.type||''),E(r.note||'')];});
    h+=box('Reinforcers',table(['Reinforcer','Type','Note'],rf)||none('None listed.'));
    var dl=C.driveLinks||{};var dk=Object.keys(dl);
    if(dk.length)h+=box('Linked files',dk.map(function(k){var v=dl[k];var u=typeof v==='string'?v:(v&&v.url)||'';return '<p>'+(lessonById[k]?E(lessonById[k].name)+': ':'')+E(u)+'</p>';}).join(''));
    h+=box('Breaks (sick / absent / holiday)',table(['Date','Label','Days since last session','Added by'],breaks.map(function(b){return [E(FD(b.date)),E(b.label||''),E(b.days!=null?b.days:''),E(b.by||'')];}))||none('No breaks.'));
    var cnt=(D.scope==='school'?[['School days',D.schoolDays||0]]:[]).concat([['Sessions',sessions.length],['Behavior log entries',(D.behaviors||[]).length],['ABC entries',(D.abc||[]).length],['Toilet trips',(D.toilet||[]).length],['Lessons',lessons.length],['BIPs',(D.bips||[]).length]]);
    h+=box('What this archive holds',kv(cnt.map(function(r){return [r[0],String(r[1])];})));
    add('info','🗂 Case Info',h);})();

  /* ── CHECKLIST: every session, one table per month ── */
  (function(){if(!sessions.length){add('checklist','☑ Checklist',none('No sessions in this period.'));return;}
    var months={};sessions.forEach(function(s){var m=String(s.date).slice(0,7);(months[m]=months[m]||[]).push(s);});var h='';
    Object.keys(months).sort().forEach(function(m){var ss=months[m];
      var head='<tr><th class="sticky">Lesson</th>'+ss.map(function(s){return '<th>'+E(FD(s.date))+'<br><small>'+E(first(s.txName))+'</small></th>';}).join('')+'</tr>';
      var rows=lessons.map(function(l){return '<tr><td class="sticky">'+E(l.name)+'</td>'+ss.map(function(s){var ld=(s.lessonData||[]).find(function(x){return x.lessonId===l.id;});var v='';
        if(ld){var nm=(ld.targets||[]).filter(function(t){return t.dataType!=='maintenance';});if(nm.length)v=nm.every(function(t){return t.na;})?'<span class="na">N/A</span>':'<span class="ok">✓</span>';else if(ld.stim)v='<span class="ok">✓</span>';}
        return '<td class="c">'+v+'</td>';}).join('')+'</tr>';}).join('');
      h+=box(E(m),'<div class="tw"><table class="grid chk"><thead>'+head+'</thead><tbody>'+rows+'</tbody></table></div>');});
    add('checklist','☑ Checklist',h);})();

  /* ── SESSIONS: every session in full ── */
  (function(){var beh=D.behaviors||[],abc=D.abc||[],bipName={};(D.bips||[]).forEach(function(b){bipName[b.id]=b.name;});
    var h=sessions.slice().reverse().map(function(s){var body=kv([['Therapist',s.txName],['Hours',s.sessTime],['Type',STYPE[s.sessType]||s.sessType],['Setting',SETTING[s.setting]||s.setting],['Saved',s.createdAt?String(s.createdAt).replace('T',' ').slice(0,16):'']]);
      if(s.notes)body+='<h4>Session notes</h4>'+FMT(s.notes);if(s.parentNote)body+='<h4>Parent note</h4>'+FMT(s.parentNote);
      (s.lessonData||[]).forEach(function(ld){var l=lessonById[ld.lessonId];
        var rows=(ld.targets||[]).map(function(te){return [E(te.targetName||(targetById[te.targetId]||{}).name||''),E(te.dataType||''),E(val(te))];});
        body+='<h4>'+E(ld.lessonName||(l&&l.name)||'Lesson')+'</h4>'+(ld.note?'<div class="note">'+FMT(ld.note)+'</div>':'')+table(['Target','Type','Result'],rows);
        if(ld.stim)Object.keys(ld.stim).forEach(function(tid){var t=targetById[tid],m=ld.stim[tid]||{};var ks=Object.keys(m).filter(function(k){return m[k];});
          if(ks.length)body+='<p><strong>Stimuli – '+E((t&&t.name)||'')+':</strong> '+ks.map(function(k){return E(stimName(t,k))+' '+E(m[k]);}).join(', ')+'</p>';});});
      (s.bipData||[]).forEach(function(b){body+='<p><strong>BIP:</strong> '+E(txt(b))+'</p>';});
      (s.abcData||[]).forEach(function(a){body+='<p><strong>ABC:</strong> '+E(txt(a))+'</p>';});
      var bx=beh.filter(function(b){return b.date===s.date&&(!b.txId||!s.txId||b.txId===s.txId);});
      if(bx.length)body+='<h4>Behavior logged this day</h4>'+table(['Behavior','Count','Rate','Duration','Notes'],bx.map(function(b){return [E(bipName[b.bipId]||''),E(b.count!=null?b.count:''),E(b.rate!=null?b.rate+'/hr':''),E(b.duration!=null?b.duration+' min':''),FMT(b.notes)];}));
      var ax=abc.filter(function(a){return a.date===s.date&&(!a.txId||!s.txId||a.txId===s.txId);});
      if(ax.length)body+='<h4>ABC this day</h4>'+table(['A','B','C','Narrative'],ax.map(function(a){return [E(a.a),E(a.b),E(a.c),FMT(a.narrative)];}));
      return '<details class="card"><summary><strong>'+E(FD(s.date))+'</strong> · '+E(s.txName||'')+' · '+E(SETTING[s.setting]||s.setting||'')+(s.sessType&&s.sessType!=='individual'?' · '+E(STYPE[s.sessType]||s.sessType):'')+'</summary><div class="cb">'+body+'</div></details>';}).join('');
    add('sessions','📝 Sessions',(h?'<p class="muted">Newest first. Tap a session to open it. Printing opens them all.</p>'+h:none('No sessions in this period.')));})();

  /* ── PROGRAM: every lesson, its setup, notes, history and graphs ── */
  (function(){var PH={acquisition:'Acquisition',dt:'DT',maintenance:'Maintenance',hold:'On hold',archived:'Archived'};
    var h=lessons.map(function(l){var body=kv([['Phase',PH[l.phase]||l.phase],['Teaching style',l.teachingStyle],['Purpose',l.purpose],['Mastery rule',l.masteryRule?(l.masteryRule.pct+'% for '+l.masteryRule.sessions+' sessions, '+l.masteryRule.therapists+' therapists'):''],['Maintenance schedule',l.maintenanceSchedule],['DT step',l.phase==='dt'?String((l.dtStepIndex||0)+1):'']]);
      var pl=(l.phaseLog||[]).slice().sort(byDate);if(pl.length)body+='<h4>Lesson history</h4>'+table(['Date','From','To','By'],pl.map(function(e){return [E(FD(e.date)),E(PH[e.from]||e.from),E(PH[e.to]||e.to),E(e.byName||'')];}));
      var sn=(l.supNotes||[]).filter(function(n){return inP(n.date);});if(sn.length)body+='<h4>Supervisor notes</h4>'+noteList(sn);
      (l.sds||[]).forEach(function(sd){body+='<div class="sd"><h4>SD: '+E(sd.sd)+'</h4>'+kv([['Response',sd.response],['Teaching style',sd.teachingStyle],['Added',sd.addedDate?FD(sd.addedDate)+(sd.addedKind?' ('+sd.addedKind+')':''):''],['Teaching steps',(sd.teachingSteps||[]).map(function(x){return typeof x==='string'?x:(x.name||x.text||txt(x));}).join(' → ')]]);
        var sdn=(sd.notes||[]).filter(function(n){return inP(n.date);});if(sdn.length)body+='<h5>Target notes</h5>'+noteList(sdn);
        if((sd.modHistory||[]).length)body+='<h5>Changes</h5>'+table(['Date','Change','By','Visit'],sd.modHistory.slice().sort(byDate).map(chg));
        (sd.targets||[]).forEach(function(t){var dates=[['Introduced',t.introducedDate,t.introducedKind],['Mastered',t.masteredDate,t.masteredKind],['Put on hold',t.heldDate,t.heldKind],['Resumed',t.resumedDate,t.resumedKind],['Added',t.addedDate,t.addedKind],['Keep active until',t.keepActiveUntil]].filter(function(x){return x[1];}).map(function(x){return x[0]+' '+FD(x[1])+(x[2]?' ('+x[2]+')':'');}).join(' · ');
          var tb='<div class="tg"><div class="tn">'+E(t.name)+' <span class="pill">'+E(t.dataType)+'</span> <span class="pill">'+E(stx(t.status))+'</span></div>';
          tb+=kv([['Dates',dates],['Trials per session',t.trialCount],['Tally goal',t.tallyGoal!=null?t.tallyGoal+(t.tallyPeriod?' per '+t.tallyPeriod:''):''],['Rating scale',scaleTxt(t.ratingScale)],['TA steps',(t.taSteps||[]).join(' → ')],['Chaining',t.taSteps&&t.taSteps.length?t.chainingMode:''],['Teaching steps',(t.teachingSteps||[]).map(function(x){return typeof x==='string'?x:(x.name||x.text||txt(x));}).join(' → ')],['Note',t.note?t.note+(t.noteDate?' ('+FD(t.noteDate)+')':''):''],['Stimuli list',(t.stimuli||[]).map(function(x){return typeof x==='string'?x:(x.name||txt(x));}).join(', ')]]);
          if((t.dtStepChanges||[]).length)tb+='<h5>DT step changes</h5>'+table(['Date','Change','Reason','Sessions','By','Visit'],t.dtStepChanges.slice().sort(byDate).map(function(c){return [E(FD(c.date)),E(c.from!=null&&c.to!=null?('Step '+(+c.from+1)+' → '+(+c.to+1)):txt(c)),E(c.reason||''),E(c.sessionCount!=null?c.sessionCount:''),E(c.byName||(D.staff||{})[c.by]||''),E(c.kind||'')];}));
          var pts=[];sessions.forEach(function(s){(s.lessonData||[]).forEach(function(ld){if(ld.lessonId!==l.id)return;(ld.targets||[]).forEach(function(te){if(te.targetId!==t.id)return;var v=tVal(te,t,s);if(v!=null)pts.push({d:s.date,l:FD(s.date)+' '+first(s.txName),v:v});});});});
          if(pts.length&&t.dataType!=='checklist'&&t.dataType!=='maintenance')tb+=chart(pts,{suffix:t.dataType==='rating'?'':t.dataType==='tally'?'':'%',max:(t.dataType==='percent'||t.dataType==='ta')?100:null,color:t.dataType==='rating'?'#8b5cf6':t.dataType==='tally'?'#e6a71f':'#1f8ec4',marks:brkMarks});
          var ft=(t.firstTrialData||[]).filter(function(f){return inP(f.date);}).sort(byDate);
          if(ft.length)tb+='<h5>First trial ('+ft.length+')</h5><div class="ft">'+ft.map(function(f){var r=f.result==='+'?'C':f.result==='-'?'I':f.result;var lab=f.nr?'NR':(r==='P'&&f.pc?f.pc:r);return '<span class="d d'+E(r)+'" title="'+E(FD(f.date)+' '+(f.txName||''))+'">'+E(lab)+'<small>'+E(FD(f.date))+'<br>'+E(first(f.txName))+'</small></span>';}).join('')+'</div>';
          var sm=t.stepMasteryRecords||{};var smr=[];Object.keys(sm).forEach(function(k){var nm=(t.taSteps||[])[+k]!=null?(+k+1)+'. '+t.taSteps[+k]:(/^\d+$/.test(k)?'Step '+(+k+1):k);(Array.isArray(sm[k])?sm[k]:[sm[k]]).forEach(function(r){smr.push([E(nm),E(r&&r.date?FD(r.date):''),E(r&&r.result!=null?r.result:txt(r)),E(r&&((D.staff||{})[r.txId]||r.txName)||'')]);});});if(smr.length)tb+='<h5>Step mastery records</h5>'+table(['Step','Date','Result','Therapist'],smr);
          body+=tb+'</div>';});
        body+='</div>';});
      return '<details class="card"><summary><strong>'+E(l.name)+'</strong> · '+E(PH[l.phase]||l.phase)+'</summary><div class="cb">'+body+'</div></details>';}).join('');
    add('program','📋 Program',h?'<p class="muted">Every lesson, including on-hold, maintenance and archived ones.</p>'+h:none('No lessons.'));})();

  /* ── MAINTENANCE probes ── */
  (function(){var by={};sessions.forEach(function(s){(s.lessonData||[]).forEach(function(ld){(ld.targets||[]).forEach(function(te){if(te.dataType!=='maintenance')return;var k=ld.lessonId+'|'+te.targetId;(by[k]=by[k]||{l:ld.lessonName,t:te.targetName,rows:[]}).rows.push([E(FD(s.date)),E(s.txName||''),E(val(te))]);});});});
    var ks=Object.keys(by);add('maint','🔁 Maintenance',ks.length?ks.map(function(k){var x=by[k];return box(E(x.t),table(['Date','Therapist','Result'],x.rows),E(x.l));}).join(''):none('No maintenance probes in this period.'));})();

  /* ── STIMULI checklist ── */
  (function(){var h='';lessons.forEach(function(l){(l.sds||[]).forEach(function(sd){(sd.targets||[]).forEach(function(t){
      var rows=[];sessions.forEach(function(s){var ld=(s.lessonData||[]).find(function(x){return x.lessonId===l.id;});var m=ld&&ld.stim&&ld.stim[t.id];if(!m)return;Object.keys(m).forEach(function(k){if(m[k])rows.push([E(FD(s.date)),E(s.txName||''),E(stimName(t,k)),E(m[k])]);});});
      if(rows.length||(t.stimuli||[]).length)h+=box(E(t.name),(t.stimArchive?'<p class="muted">List cleared on '+E(FD(t.stimArchive.at))+'</p>':'')+(table(['Date','Therapist','Stimulus','Mark'],rows)||none('No marks in this period.')),E(l.name));});});});
    if(h)add('stim','🏷 Stimuli',h);})();

  /* ── BEHAVIOR (BIP) ── */
  (function(){var beh=D.behaviors||[];var lab={description:'Description',antecedent:'Antecedent strategies',competing:'Competing behavior',replacement:'Replacement behavior',teachingStrategy:'Teaching strategy',consequence:'Consequence strategies',extinction:'Extinction',safety:'Safety',goal:'Goal',baseline:'Baseline',supNote:'Supervisor note'};
    var h=(D.bips||[]).map(function(b){
      // v-EY: on the implemented date, logs saved after Implement (time in the log id) sit after the Plan implemented mark
      var ID=(b.phase!=='baseline'&&b.impl&&b.impl.date)?b.impl.date:'',IA=(ID&&b.impl.at)||0,TS=function(x){var t=parseInt(String(x.id||'').slice(7),36);return isNaN(t)?0:t;};
      var PD=function(x){if(!ID||x.date!==ID)return x.date;return (!IA||TS(x)>IA)?x.date+'~1':x.date;};
      var logs=beh.filter(function(x){return x.bipId===b.id;}).sort(function(a,c){var p=PD(a),q=PD(c);return p<q?-1:p>q?1:TS(a)-TS(c);});
      var body=kv([['Setting',SETTING[b.setting]||b.setting],['Shows in',(b.appearsIn||[]).join(', ')],['Functions',(b.functions||[]).join(', ')],['Measured by',(b.measurements||[b.measurement]).filter(Boolean).join(', ')],['Created',FD(b.createdDate)],['Phase',b.phase==='baseline'?'Baseline (plan not implemented yet)':(b.impl&&b.impl.date?'Plan implemented '+FD(b.impl.date)+(b.impl.byName?' by '+b.impl.byName:'')+(b.impl.note?' · '+b.impl.note:''):'')]]);
      Object.keys(lab).forEach(function(k){if(b[k]&&String(b[k]).trim())body+='<h5>'+lab[k]+'</h5>'+FMT(b[k],1);});
      if((b.breaks||[]).length)body+='<h5>Plan breaks</h5>'+table(['Date','Reason'],b.breaks.map(function(x){return [E(FD(x.date)),E(x.reason||'')];}));
      if((b.modHistory||[]).length)body+='<h5>Plan changes</h5>'+table(['Date','Change','By','Visit'],b.modHistory.slice().sort(byDate).map(chg));
      var mk=brkMarks.concat((b.breaks||[]).map(function(x){return {d:x.date,t:x.reason||'Plan change'};}));if(ID)mk=mk.concat([{d:ID+'~',t:'Plan implemented'}]);
      var pc=logs.filter(function(x){return x.count!=null;}).map(function(x){return {d:PD(x),l:FD(x.date)+' '+first(x.txName),v:+x.count};});
      var pr=logs.filter(function(x){return x.rate!=null;}).map(function(x){return {d:PD(x),l:FD(x.date)+' '+first(x.txName),v:+x.rate};});
      var pd=logs.filter(function(x){return x.duration!=null;}).map(function(x){return {d:PD(x),l:FD(x.date)+' '+first(x.txName),v:+x.duration};});
      if(pc.length)body+='<h5>Count</h5>'+chart(pc,{color:'#d84a3a',marks:mk});if(pr.length)body+='<h5>Rate (per hour)</h5>'+chart(pr,{color:'#c2410c',marks:mk});if(pd.length)body+='<h5>Duration (minutes)</h5>'+chart(pd,{color:'#e6a71f',suffix:'m',marks:mk});
      body+='<h5>All entries ('+logs.length+')</h5>'+(table(['Date','Setting','Count','Rate','Duration','Avg duration','Function','Therapist','Notes'],logs.map(function(x){return [E(FD(x.date)),E(SETTING[x.setting]||x.setting||''),E(x.count!=null?x.count:''),E(x.rate!=null?x.rate:''),E(x.duration!=null?x.duration:''),E(x.avgDuration!=null?x.avgDuration:''),E(x.function||''),E(x.txName||''),FMT(x.notes)];}))||none('No entries in this period.'));
      return '<details class="card" open><summary><strong>'+E(b.name)+'</strong></summary><div class="cb">'+body+'</div></details>';}).join('');
    var bn=(C.behaviorNotes||[]).filter(function(n){return inP(n.date);});
    h+=box('Behavior notes',noteList(bn));
    add('bip','🔔 Behavior',h);})();

  /* ── ABC ── */
  (function(){var a=(D.abc||[]).slice().sort(byDate);add('abc','🔠 ABC',table(['Date','Setting','Therapist','A','B','C','Freq','Duration','Narrative'],a.map(function(x){return [E(FD(x.date)),E(SETTING[x.setting]||x.setting||''),E(x.txName||''),E(x.a),E(x.b),E(x.c),E(x.frequency!=null?x.frequency:''),E(x.duration!=null?x.duration+' min':''),FMT(x.narrative)];}))||none('No ABC entries in this period.'));})();

  /* ── NOTES ── */
  // v-FO: a School Shadow file shows only School-side notes (made on a School visit / School session, kind 'school'); 1:1 notes stay in the 1:1 file
  var SCHF=D.scope==='school',SK=function(arr){arr=(arr||[]).filter(Boolean);return SCHF?arr.filter(function(n){return n.kind==='school';}):arr;};
  add('supnotes','💬 Sup Notes',noteList(SK(C.notes).filter(function(n){return inP(n.date);}),function(n){return n.cat==='parent'?'Parent':'';},1));
  add('team','🗨 Team Notes',noteList(SK(C.commNotes).filter(function(n){return inP(n.date);})));

  /* ── SCHOOL SHADOW (v-DT: term summary + graphs, every therapist of a day, edited-by, rating labels, NET graphs) ── */
  (function(){var ss=C.schoolShadow;if(!ss||typeof ss!=='object'){return;}var h='';var DAYS=['mon','tue','wed','thu','fri'],DL={mon:'Mon',tue:'Tue',wed:'Wed',thu:'Thu',fri:'Fri'};
    var tmin=function(t){var m=String(t||'').match(/(\d{1,2})[:.]?(\d{2})?/);return m?(+m[1])*60+(+(m[2]||0)):9999;};
    var slots=(ss.slots||[]).slice().sort(function(a,b){return tmin(a.time)-tmin(b.time);});var grid=ss.grid||{};
    var log=ss.log||{},nl=ss.netLog||{};
    var days=Object.keys(log).filter(inP).sort(),nd=Object.keys(nl).filter(inP).sort();
    var tn={},tById={};(ss.targets||[]).concat(ss.net||[]).forEach(function(t){tn[t.id]=t.name;});(ss.targets||[]).forEach(function(t){tById[t.id]=t;});
    var isoDay=function(x){return /^\d{4}-\d\d-\d\d/.test(String(x||''))?FD(x):'';};
    // everyone who recorded a day (two shifts = two names), like the app's "Recorded by A & B"
    var namesOf=function(e){if(!e||typeof e!=='object')return [];var a=Array.isArray(e.txs)?e.txs.slice():[];if(e.tx&&a.indexOf(e.tx)<0)a.push(e.tx);return a.filter(function(n,i){return n&&a.indexOf(n)===i;});};
    var isRt=function(t){return !!t&&t.kind==='rating';};
    var lab=function(t,v){var l=((t&&t.scale&&t.scale.labels)||{})[v];return l?String(l):'';};
    var cc=function(t,v,c){if(v==null||v==='')return '';if(v==='/')return '<span class="na">N/A</span>';if(v==='C')return '<span class="cc dC" title="Correct / independent">C</span>';if(v==='P')return '<span class="cc dP" title="Prompted">'+(c&&/^[A-Z]{2}$/.test(c)?E(c):'P')+'</span>';if(v==='-')return '<span class="cc dI" title="Incorrect / no response">'+(c==='NR'?'NR':'I')+'</span>';
      return '<span class="cc dR"'+(lab(t,v)?' title="'+E(lab(t,v))+'"':'')+'>'+E(v)+'</span>';};
    var dayTxt=function(t,vals){var sm=0,n=0,c=0,op=0;vals.forEach(function(v){if(isRt(t)){if(/^\d+$/.test(v||'')){sm+=+v;n++;}}else if(v==='C'){c++;op++;}else if(v==='P'||v==='-')op++;});
      if(isRt(t)){var hi=t.scale&&t.scale.max!=null?t.scale.max:5;return n?(Math.round(sm/n*10)/10)+' / '+hi:'–';}return op?Math.round(c/op*100)+'%':'–';};
    var sl={};slots.forEach(function(s){sl[s.id]=s.time;});
    // a day kept from an earlier academic year carries its own copy of the timetable (ss.years[..].tt); every other day uses the timetable above
    var ttOf=function(d){var e=log[d]||{},n=nl[d]||{},ref=e.tt||n.tt,y=ref&&ss.years&&ss.years[ref];
      if(y&&y.tt&&Array.isArray(y.tt.slots)&&y.tt.grid)return {slots:y.tt.slots.slice().sort(function(a,b){return tmin(a.time)-tmin(b.time);}),grid:y.tt.grid};return {slots:slots,grid:grid};};

    /* per-target numbers over the term */
    var perT={};days.forEach(function(d){var cells=(log[d]||{}).cells||{},by={};
      Object.keys(cells).forEach(function(k){var i=k.lastIndexOf('_'),tid=k.slice(0,i);(by[tid]=by[tid]||[]).push(cells[k]);});
      Object.keys(by).forEach(function(tid){var t=tById[tid],p=perT[tid]=perT[tid]||{pts:[],c:0,op:0,sm:0,n:0,days:0},dc=0,dop=0,dsm=0,dn=0;
        by[tid].forEach(function(v){if(v==='C'){dc++;dop++;}else if(v==='P'||v==='-')dop++;else if(/^\d+$/.test(v||'')){dsm+=+v;dn++;}});
        if(isRt(t)){if(dn){p.sm+=dsm;p.n+=dn;p.days++;p.pts.push({d:d,l:FD(d),v:Math.round(dsm/dn*10)/10});}}
        else if(dop){p.c+=dc;p.op+=dop;p.days++;p.pts.push({d:d,l:FD(d),v:Math.round(dc/dop*100)});}});});
    var perN={};nd.forEach(function(d){var data=(nl[d]||{}).data||{};Object.keys(data).forEach(function(id){var v0=data[id]||{},p=perN[id]=perN[id]||{pts:[],c:0,t:0,days:0},arr=(Array.isArray(v0.pts)&&v0.pts.length)?v0.pts:[v0],got=false;
      arr.forEach(function(v){var pct=v.pct!=null?+v.pct:(v.t?Math.round(v.c/v.t*100):null);if(v.c!=null&&v.t){p.c+=+v.c;p.t+=+v.t;}if(pct!=null&&!isNaN(pct)){got=true;p.pts.push({d:d,l:FD(d),v:pct});}});if(got)p.days++;});});
    var people={};days.forEach(function(d){namesOf(log[d]).forEach(function(n){people[n]=1;});});nd.forEach(function(d){namesOf(nl[d]).forEach(function(n){people[n]=1;});});

    h+=box('Term summary',kv([['Term',FD(from)+' → '+FD(to)],['School days recorded',String(days.length)],['NET days recorded',String(nd.length)],['Recorded by',Object.keys(people).join(', ')]])
      +'<p class="muted">Subject names in the grids come from the timetable as it was when this file was made.</p>');
    var yrs=mapList(ss.years).sort(function(a,b){return String(b.at||'').localeCompare(String(a.at||''));});
    if(yrs.length)h+=box('Archived terms (earlier clean-ups)',table(['Term','Dates','Archived','By','Next','School days removed','Days kept'],yrs.map(function(y){return [E(y.name||'Term'),E(FD(y.from)+' → '+FD(y.to)),E(FD(String(y.at||'').slice(0,10))),E(y.by||''),E(y.next==='new'?'new academic year':'same schedule'),E(y.days!=null?y.days:''),E((y.kept||[]).map(FD).join(', '))];})));
    var sRows=(ss.targets||[]).filter(function(t){return perT[t.id];}).map(function(t){var p=perT[t.id];
      var all=isRt(t)?(p.n?(Math.round(p.sm/p.n*10)/10)+' / '+(t.scale&&t.scale.max!=null?t.scale.max:5)+' average':'–'):(p.op?Math.round(p.c/p.op*100)+'% independent':'–');
      return [E(t.name),E(t.kind==='rating'?'rating '+scaleTxt(t.scale):'first trial'),E(stx(t.status)),E(p.days),E(all)];});
    var nRows=(ss.net||[]).filter(function(t){return perN[t.id];}).map(function(t){var p=perN[t.id];return [E(t.name),'NET',E(stx(t.status)),E(p.days),E(p.t?Math.round(p.c/p.t*100)+'% ('+p.c+'/'+p.t+')':'–')];});
    if(sRows.length||nRows.length)h+=box('Targets over the term',table(['Target','Type','Status','Days with data','Whole term'],sRows.concat(nRows)));
    var gr='';
    (ss.targets||[]).forEach(function(t){var p=perT[t.id];if(!p||!p.pts.length)return;
      gr+=box(E(t.name),chart(p.pts,isRt(t)?{max:(t.scale&&t.scale.max!=null?t.scale.max:5),color:'#8b5cf6',marks:brkMarks}:{suffix:'%',max:100,color:'#1f8ec4',marks:brkMarks}),isRt(t)?'average rating per day':'% independent per day');});
    (ss.net||[]).forEach(function(t){var p=perN[t.id];if(!p||!p.pts.length)return;gr+=box(E(t.name),chart(p.pts,{suffix:'%',max:100,color:'#2f8f5b',marks:brkMarks}),'NET % per day');});
    if(gr)h+='<h4>Graphs</h4>'+gr;

    if(slots.length)h+=box('Timetable',table(['Time'].concat(DAYS.map(function(d){return DL[d];})),slots.map(function(sl2){return [E(sl2.time)].concat(DAYS.map(function(d){return E((grid[d]||{})[sl2.id]||'');}));})));
    var tl=function(arr,netList){return table(['Target','SD','R','Type','Status','Added'],(arr||[]).map(function(t){return [E(t.name),E(t.sd||''),E(t.r||''),E(netList?'NET':t.kind==='rating'?('rating '+scaleTxt(t.scale)):'first trial'),E(stx(t.status)+(t.masteredDate?' '+FD(t.masteredDate):'')+(t.heldDate?' '+FD(t.heldDate):'')),E(t.addedDate?FD(t.addedDate):'')];}));};
    h+=box('School targets',tl(ss.targets)||none('None.'))+box('NET targets',tl(ss.net,true)||none('None.'));

    if(days.length)h+='<h4>School days (newest first)</h4>'+days.slice().reverse().map(function(d){var e=log[d]||{},cells=e.cells||{};var wd=['sun','mon','tue','wed','thu','fri','sat'][new Date(d+'T00:00').getDay()];var rowsByT={},codeBy={};
      Object.keys(cells).forEach(function(k){var i=k.lastIndexOf('_');var tid=k.slice(0,i),sid=k.slice(i+1);(rowsByT[tid]=rowsByT[tid]||{})[sid]=cells[k];codeBy[tid+'|'+sid]=(e.codes||{})[k]||'';});
      var tz=ttOf(d),gridD=tz.grid;var used=tz.slots.filter(function(s){return Object.keys(rowsByT).some(function(t){return rowsByT[t][s.id]!=null;});});
      var head=['Target'].concat(used.map(function(s){return s.time+((gridD[wd]||{})[s.id]?' '+(gridD[wd]||{})[s.id]:'');})).concat(['Day']);
      var rows=Object.keys(rowsByT).map(function(tid){var t=tById[tid];return [E(tn[tid]||tid)].concat(used.map(function(s){return cc(t,rowsByT[tid][s.id],codeBy[tid+'|'+s.id]);})).concat(['<strong>'+E(dayTxt(t,Object.keys(rowsByT[tid]).map(function(k){return rowsByT[tid][k];})))+'</strong>']);});
      var who2=namesOf(e).join(' & '),ed=e.edBy?' · edited by '+E(e.edBy)+(isoDay(e.edAt)?' '+E(isoDay(e.edAt)):''):'';
      return '<details class="card"><summary><strong>'+E(FD(d))+'</strong> · school day'+(who2?' · '+E(who2):'')+ed+'</summary><div class="cb">'+(table(head,rows)||none('No boxes filled.'))+'</div></details>';}).join('');

    if(nd.length)h+=box('NET records',table(['Date','Target','Correct','Trials','%','Recorded by'],[].concat.apply([],nd.slice().reverse().map(function(d){var x=nl[d]||{},data=x.data||{};return [].concat.apply([],Object.keys(data).map(function(id){var v0=data[id]||{},arr=(Array.isArray(v0.pts)&&v0.pts.length)?v0.pts:[v0];return arr.map(function(v){return [E(FD(d)),E(tn[id]||id),E(v.c!=null?v.c:''),E(v.t!=null?v.t:''),E(v.pct!=null?v.pct+'%':''),E((v.tx?v.tx:namesOf(x).join(' & '))+(x.edBy?' (edited by '+x.edBy+')':''))];});}));}))));
    h+=box('School notes',noteList((ss.notes||[]).filter(function(n){return inP(n.date);})));
    h+=box('Recommendations',noteList(mapList(ss.recs).filter(function(n){return inP(n.date);})));
    var subj={};mapList(ss.obsSubj).forEach(function(s){subj[s.id]=s.name;});
    h+=box('Observation notes by subject',noteList(mapList(ss.snotes).filter(function(n){return inP(n.date);}),function(n){return subj[n.subj]||n.subj||'';}));
    h+=box('Notes on school targets',noteList(mapList(ss.tnotes).filter(function(n){return inP(n.date);}),function(n){return tn[n.tid]||'';}));
    if(!days.length&&!nd.length&&!slots.length&&!(ss.targets||[]).length)return;
    add('school','🏫 School Shadow',h);})();

  /* ── TOILET (v-FH): only when the record holds toilet data ── */
  (function(){var tr=(D.toilet||[]).slice(),sch=mapList(C.toiletSched).filter(function(e){return e&&e.from;}).sort(function(a,b){return String(a.from).localeCompare(String(b.from))||String(a.ts||'').localeCompare(String(b.ts||''));});
    var tnotes=(C.toiletNotes||[]).filter(Boolean),trf=(C.toiletReinforcers||[]).filter(Boolean);
    if(!tr.length&&!sch.length&&!tnotes.length&&!trf.length)return;
    var km=function(t){var x=String(t.kind==='accident'?t.accident:t.actual||t.checkin||'');return x||'99:99';};
    tr.sort(function(a,b){return String(a.date).localeCompare(String(b.date))||km(a).localeCompare(km(b))||String(a.createdAt||'').localeCompare(String(b.createdAt||''));});
    var h='<p class="muted">Toilet training. Trips and accidents are shown for the archive period; the schedule history, Program notes and reinforcer list are the whole record.</p>';
    // v-FM: success graph with schedule-change lines (the binder's own graph code, see _arcChartJs): the archive period, at most the last 12 weeks
    try{if(typeof _tlGraphHtml==='function'&&tr.length){
      var gTo=(D.toDate&&String(D.toDate)<'9999')?String(D.toDate).slice(0,10):String(tr[tr.length-1].date),gFrom=String(D.fromDate||'').slice(0,10);
      var gDays=gFrom?Math.round((new Date(gTo+'T00:00:00')-new Date(gFrom+'T00:00:00'))/864e5)+1:28;if(!(gDays>=7))gDays=28;if(gDays>84)gDays=84;
      _arcBrk=breaks.slice();
      h+=box('Success graph',_tlGraphHtml(tr,C,gTo,{days:gDays,maxPts:100}),'S + P of trips with a result, with the independent part (S only)');
    }}catch(x){}
    var ST={active:'Active',stopped:'Stopped',mastered:'Mastered'};
    h+=box('Schedule history',table(['From','Status','Every (min)','First trip','Check-in','After an accident','Set by'],sch.map(function(e){return [E(FD(e.from)),E(ST[e.status||'active']||e.status),E(e.interval),E(e.dayStart),e.checkin?'On':'Off',E(e.afterAcc==='restart'?'Restart':'Keep planned times'),E(e.by||'')];}))||none('No schedule saved.'));
    h+=box('Toilet reinforcers',table(['Reinforcer','Type','Note'],trf.map(function(r){return typeof r==='string'?[E(r),'','']:[E(r.name),E(r.type||''),E(r.note||'')];}))||none('None listed.'));
    h+=box('Toilet program notes',tnotes.length?noteList(tnotes):none('No notes.'));
    var days={};tr.forEach(function(t){var d=days[t.date]||(days[t.date]={S:0,P:0,Non:0,A:0});if(t.kind==='accident')d.A++;else if(d[t.result]!=null)d[t.result]++;});
    var dk=Object.keys(days).sort();
    h+=box('Day by day',table(['Date','S','P','Non','Accidents','Success'],dk.map(function(k){var d=days[k],n=d.S+d.P+d.Non;return [E(FD(k)),d.S,d.P,d.Non,d.A,n?Math.round((d.S+d.P)/n*100)+'%':'-'];}))||none('No trips in this period.'),'S + P of trips with a result');
    var RS={S:'S',P:'P',Non:'Non',A:'Accident'};
    h+=box('Trips and accidents',table(['Date','Planned','Check-in','Actual','Accident','Result','Before the accident','Remark','Therapist','How'],tr.map(function(t){return [E(FD(t.date)),E(t.planned),E(t.checkin+(t.checkinResult?' '+(t.checkinResult==='wet'?'Wet':'Dry'):'')),E(t.actual),E(t.accident),E(RS[t.result]||''),E(t.antecedent),E(t.remark),E(t.txName||who(t)),E((t.entryMode==='after'?'after session':'live')+(t.editedBy?' (edited)':''))];}))||none('No trips in this period.'));
    add('toilet','🚽 Toilet',h);})();

  /* ── ALL NOTES (v-EC): every note of the record, whatever its date, for 1:1 and School Shadow, nothing filtered ── */
  (function(){var nl=function(arr,extra,rich){arr=(arr||[]).filter(Boolean);return arr.length?noteList(arr,extra,rich):none('No notes.');};
    var h='<p class="muted">'+(SCHF?'Every School Shadow note in the record, newest first, whatever its date (Sup, Team and Behavior notes only when they were made on a School visit or School session). 1:1 notes are in the 1:1 archive.':'Every note in the record, newest first, whatever its date.')+' The other tabs show only the notes dated inside the archive period.</p>';
    h+=box('Sup Notes',nl(SK(C.notes),function(n){return n.cat==='parent'?'Parent':'';},1));h+=box('Team Notes',nl(SK(C.commNotes)));h+=box('Behavior notes',nl(SK(C.behaviorNotes)));if(!SCHF&&(C.toiletNotes||[]).length)h+=box('Toilet: Program notes',nl(C.toiletNotes));
    var ln='';
    lessons.forEach(function(l){var parts='';
      if((l.supNotes||[]).length)parts+='<h4>Supervisor notes</h4>'+noteList(l.supNotes);
      (l.sds||[]).forEach(function(sd){
        if((sd.notes||[]).length)parts+='<h5>Notes on SD: '+E(sd.sd)+'</h5>'+noteList(sd.notes);
        (sd.targets||[]).forEach(function(t){if(t.note)parts+='<p><strong>'+E(t.name)+' (pinned note):</strong> '+E(t.note)+(t.noteDate?' ('+E(FD(t.noteDate))+')':'')+'</p>';});});
      if(parts)ln+='<details class="card" open><summary><strong>'+E(l.name)+'</strong></summary><div class="cb">'+parts+'</div></details>';});
    if(!SCHF)h+=box('Lesson notes',ln||none('No lesson notes.'));   // v-FO: lesson notes are 1:1 only
    var ss=C.schoolShadow;
    if(ss&&typeof ss==='object'){
      var tnm={};(ss.targets||[]).concat(ss.net||[]).forEach(function(t){tnm[t.id]=t.name;});
      var sj={};mapList(ss.obsSubj).forEach(function(x){sj[x.id]=x.name;});
      h+=box('School Shadow: School notes',nl(ss.notes));
      h+=box('School Shadow: Recommendations',nl(mapList(ss.recs)));
      h+=box('School Shadow: Observation notes by subject',nl(mapList(ss.snotes),function(n){return sj[n.subj]||n.subj||'';}));
      h+=box('School Shadow: Notes on school targets',nl(mapList(ss.tnotes),function(n){return tnm[n.tid]||'';}));}
    add('allnotes','🗒 All notes',h);})();

  /* ── FULL RECORD ── */
  add('record','💾 Full record','<section class="card"><h3>The complete record</h3><div class="cb"><p>Everything above comes from the complete record saved inside this file: the case, every lesson, BIP, session, behavior log and ABC entry of the period, exactly as the binder stored them. Nothing is left out, even details the pages above do not show.</p><p style="margin-top:10px"><button id="arc-dl" type="button">Download the complete record (.json)</button></p><p class="muted" style="margin-top:8px">Keep this file private: it holds a child’s clinical record.</p></div></section>');

  // v-DT: each archive shows only its own side: the 1:1 file has no School Shadow tab; the School file leads with School Shadow and leaves out the 1:1 program tabs (the complete record stays in the file)
  if(D.scope==='oneone')tabs=tabs.filter(function(t){return t.id!=='school';});
  if(D.scope==='school'){tabs=tabs.filter(function(t){return ['checklist','program','maint','stim'].indexOf(t.id)<0;});tabs.sort(function(a,b){return (a.id==='school'?0:1)-(b.id==='school'?0:1);});}
  var st='*{box-sizing:border-box;margin:0;padding:0}body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;background:#eef1f4;color:#1f2733;font-size:14px}'
    +'.top{background:linear-gradient(135deg,#1a6f94,#1f8ec4);color:#fff;padding:14px 18px}.top h1{font-size:1.15rem}.top p{font-size:.8rem;opacity:.9;margin-top:3px}'
    +'.banner{background:#fdf6e3;border-bottom:1px solid #e8c14e;padding:8px 18px;font-size:.8rem;color:#8a6410}'
    +'.tabs{display:flex;gap:2px;background:#fff;border-bottom:2px solid #e6e9ee;padding:0 10px;overflow-x:auto;position:sticky;top:0;z-index:2}.tabs button{padding:10px 12px;font-size:.84rem;color:#6b7280;background:none;border:none;border-bottom:2px solid transparent;margin-bottom:-2px;white-space:nowrap;cursor:pointer;font-family:inherit}.tabs button.on{color:#1f8ec4;border-bottom-color:#1f8ec4;font-weight:700}'
    +'.pane{display:none;padding:14px;max-width:1100px;margin:0 auto}.pane.on{display:block}.pane>h2{display:none}'
    +'.card{background:#fff;border:1px solid #e6e9ee;border-radius:10px;margin-bottom:12px;overflow:hidden}.card h3,.card>summary{background:#f5f6f8;padding:9px 14px;border-bottom:1px solid #e6e9ee;font-size:.92rem;cursor:pointer}.card h3 small{font-weight:400;color:#6b7280;margin-left:8px}.cb{padding:10px 14px}'
    +'h4{font-size:.86rem;margin:12px 0 5px;color:#234b63}h5{font-size:.8rem;margin:10px 0 4px;color:#374151}p{line-height:1.5;margin:0 0 3px}.muted{color:#6b7280;font-size:.82rem;margin-bottom:8px}'
    +'.bl{display:flex;gap:7px;line-height:1.5;margin:0 0 3px}.bl span:first-child{color:#1f8ec4}'
    +'.note{border-left:3px solid #b8dcef;background:#f8fbfd;padding:6px 10px;margin:6px 0;border-radius:0 6px 6px 0}.nm{font-size:.74rem;color:#6b7280;margin-bottom:3px}'
    +'table.kv{border-collapse:collapse;margin:4px 0 6px;width:100%}table.kv th{text-align:left;vertical-align:top;color:#6b7280;font-weight:500;padding:3px 12px 3px 0;width:190px;font-size:.82rem}table.kv td{padding:3px 0;font-size:.85rem}'
    +'.tw{overflow-x:auto;margin:4px 0 8px}table.grid{border-collapse:collapse;font-size:.8rem;min-width:100%}table.grid th{background:#f5f6f8;text-align:left;padding:5px 8px;border-bottom:1px solid #e6e9ee;white-space:nowrap}table.grid td{padding:5px 8px;border-bottom:1px solid #eef1f4;vertical-align:top}'
    +'table.chk td.c,table.chk th{text-align:center}.sticky{position:sticky;left:0;background:#fff;text-align:left!important;min-width:150px}.ok{display:inline-block;width:20px;height:20px;line-height:20px;background:#4fa14a;color:#fff;border-radius:4px}.na{font-size:.65rem;color:#6b7280;background:#e6e9ee;border-radius:4px;padding:2px 4px}'
    +'.sd{border-top:1px solid #eef1f4;margin-top:8px;padding-top:4px}.tg{background:#f5f6f8;border:1px solid #e6e9ee;border-radius:8px;padding:8px 10px;margin:8px 0}.tn{font-weight:600;margin-bottom:4px}.pill{font-size:.7rem;font-weight:400;background:#e6e9ee;border-radius:4px;padding:1px 6px;color:#374151}'
    +'.cc{display:inline-block;min-width:22px;text-align:center;font-weight:700;border-radius:4px;padding:1px 5px}.dR{color:#1a6f94;background:#e5f1f8}'
    +'.chart{width:100%;height:auto;display:block;margin:4px 0}.chb{position:relative}.chy{position:absolute;left:0;top:0}.chs{overflow-x:auto;direction:rtl}.chs>div{direction:ltr}.chh{font-size:.7rem;color:#94a0ae;text-align:right;margin:0 0 4px}.ft{display:flex;flex-wrap:wrap;gap:6px}.ft .d{width:44px;text-align:center;font-weight:700;font-size:.8rem;border-radius:6px;padding:3px 0;background:#eef1f4}.ft .d small{display:block;font-weight:400;font-size:.58rem;color:#6b7280;line-height:1.25}.dC{color:#2f6b2c;background:#e2f2df!important}.dP{color:#8a6410;background:#fbeecb!important}.dI{color:#b23a2a;background:#fbe0da!important}'
    +'pre{white-space:pre-wrap;font-size:.72rem;background:#f5f6f8;padding:6px;border-radius:6px}#arc-dl{padding:8px 14px;border-radius:8px;border:1px solid #1f8ec4;background:#1f8ec4;color:#fff;font-size:.85rem;cursor:pointer}'
    +'@media (max-width:600px){table.kv th{width:120px}.pane{padding:10px}}'
    +'@media print{body{background:#fff}.tabs,#arc-dl{display:none}.pane{display:block!important;page-break-before:always}.pane>h2{display:block;font-size:1.05rem;margin:4px 0 10px}.card{break-inside:auto}.top,.ok,.dC,.dP,.dI,.dR{-webkit-print-color-adjust:exact;print-color-adjust:exact}}';
  var html='<style>'+st+'</style><div class="top"><h1>📋 '+E(C.name)+'</h1><p>'+E(C.diagnosis||'')+' · '+(D.scope==='school'?'School Shadow archive ':D.scope==='oneone'?'1:1 archive ':'Archive ')+E(FD(from))+' → '+E(FD(to))+' · made '+E(FD(D.made))+'</p></div>'
    +'<div class="banner">👁 Read-only archive. Nothing here can be changed. Keep this file private.</div>'
    +'<div class="tabs">'+tabs.map(function(t,i){return '<button type="button" data-t="'+t.id+'"'+(i?'':' class="on"')+'>'+t.l+'</button>';}).join('')+'</div>'
    +tabs.map(function(t,i){return '<div class="pane'+(i?'':' on')+'" id="p-'+t.id+'"><h2>'+t.l+'</h2>'+t.h+'</div>';}).join('');
  var root=document.getElementById('arc-root')||document.body;root.innerHTML=html;document.title=(C.name||'')+' — '+(D.scope==='school'?'School Shadow archive ':D.scope==='oneone'?'1:1 archive ':'Archive ')+(D.from||'')+' to '+(D.to||'');
  Array.prototype.forEach.call(document.querySelectorAll('.tabs button'),function(b){b.onclick=function(){Array.prototype.forEach.call(document.querySelectorAll('.tabs button,.pane'),function(x){x.classList.remove('on');});b.classList.add('on');document.getElementById('p-'+b.getAttribute('data-t')).classList.add('on');window.scrollTo(0,0);};});
  var opened=[];window.addEventListener('beforeprint',function(){opened=[];Array.prototype.forEach.call(document.querySelectorAll('details:not([open])'),function(d){d.open=true;opened.push(d);});});
  window.addEventListener('afterprint',function(){opened.forEach(function(d){d.open=false;});opened=[];});
  var dl=document.getElementById('arc-dl');if(dl)dl.onclick=function(){var src=document.getElementById('arc-data').textContent;var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([src],{type:'application/json'}));a.download=String(C.name||'client').replace(/[^a-z0-9]/gi,'_')+'_record_'+(D.from||'')+'_to_'+(D.to||'')+'.json';document.body.appendChild(a);a.click();a.remove();};
}


// ── v-DV: LOAD AN ARCHIVE BACK ───────────────────────────────────────────────
// Reads an archive file (the .html or the "complete record" .json) and ADDS BACK what is missing. Add-only: a record that is already in
// the binder is never changed (rows go in with ignore-duplicates, school days only into empty dates). Lessons, BIPs, targets, the timetable
// and notes are never touched (Clean up never removes them). The file is only parsed as data, never run. Another client's file is refused.
let _arcLoadPending=null;
function showLoadArchive(cid){
  if(!['supervisor','director','admin'].includes(currentUser.role)){toast('Only supervisors, directors, and admins can load an archive.','error');return;}
  modal('<div><h3 style="margin-bottom:10px">'+ic('folder',18)+' Load an archive back</h3>'+_arcPcNote()
    +'<p style="font-size:.83rem;color:var(--muted);margin-bottom:12px">Choose an archive file you made earlier (the .html file, or the complete-record .json). You will see what it would add before anything is saved. Nothing that is already in the binder is changed.</p>'
    +'<input type="file" id="arc-file" accept=".html,.htm,.json" onchange="_arcLoadFile(this,\''+(cid||'')+'\')">'
    +'<div style="display:flex;gap:8px;margin-top:16px;justify-content:flex-end"><button class="btn btn-outline" onclick="closeModal()">Cancel</button></div></div>');
}
function _arcParse(text){
  const t=String(text||'');let src=null;
  if(t.trim().charAt(0)==='{')src=t;
  else{const m=t.match(/<script type="application\/json" id="arc-data">([\s\S]*?)<\/script>/);if(m)src=m[1];}
  if(!src)return null;
  try{return JSON.parse(src);}catch(e){return null;}
}
function _arcLoadFile(inp,cid){
  const f=inp&&inp.files&&inp.files[0];if(!f)return;
  if(f.size>60*1024*1024){toast('This file is too big to be an archive.','error');return;}
  const r=new FileReader();
  r.onerror=function(){toast('Could not read this file.','error');};
  r.onload=function(){_arcLoadPlan(_arcParse(r.result),cid||'',f.name);};
  r.readAsText(f);
}
function _arcLoadStop(msg){modal('<div><h3 style="margin-bottom:10px">Nothing was loaded</h3><p style="font-size:.88rem;margin-bottom:8px">'+esc(msg)+'</p><div style="display:flex;justify-content:flex-end;margin-top:16px"><button class="btn btn-primary" onclick="closeModal()">OK</button></div></div>');}
const _ARC_BADKEY={'__proto__':1,'constructor':1,'prototype':1};
function _arcCleanDay(e,f,yrs,d){
  if(!e||typeof e!=='object'||Array.isArray(e))return null;
  const o={};['tx','edBy','edAt','ts'].forEach(function(k){if(typeof e[k]==='string')o[k]=e[k].slice(0,120);});
  if(Array.isArray(e.txs))o.txs=e.txs.filter(function(x){return typeof x==='string';}).slice(0,10).map(function(x){return x.slice(0,120);});
  const src=e[f];if(!src||typeof src!=='object'||Array.isArray(src))return null;
  const out={};
  Object.keys(src).forEach(function(k){
    if(_ARC_BADKEY[k]||k.length>120)return;const v=src[k];
    if(f==='cells'){if(typeof v==='string'&&v.length<=8)out[k]=v;}
    else if(v&&typeof v==='object'){const n={};['c','t','pct'].forEach(function(q){if(typeof v[q]==='number'&&isFinite(v[q]))n[q]=v[q];});
      if(Array.isArray(v.pts)){const pq=v.pts.filter(function(x){return x&&typeof x==='object'&&typeof x.pct==='number'&&isFinite(x.pct);}).slice(0,50).map(function(x){const r={};['c','t','pct'].forEach(function(z){if(typeof x[z]==='number'&&isFinite(x[z]))r[z]=x[z];});['sid','tx','ts'].forEach(function(z){if(typeof x[z]==='string')r[z]=x[z].slice(0,120);});return r;});if(pq.length)n.pts=pq;} // v-EB: one point per session
      out[k]=n;}
  });
  o[f]=out;
  if(f==='cells'&&e.codes&&typeof e.codes==='object'&&!Array.isArray(e.codes)){const cd={};Object.keys(e.codes).forEach(function(k){const v=e.codes[k];if(_ARC_BADKEY[k]||k.length>120||typeof v!=='string'||v.length>3||!out[k])return;cd[k]=v;});if(Object.keys(cd).length)o.codes=cd;} // v-EO: NR / prompt tags travel with their boxes
  // a day of a term that moved to a new academic year reads the old timetable that term was recorded under
  const y=(yrs||[]).filter(function(x){return x&&x.tt&&x.from&&x.to&&d>=x.from&&d<=x.to;})[0];if(y)o.tt=y.id;
  return o;
}
// v-FO: Load back also puts back FIRST-TRIAL RESULTS (the "Data recorded" strips inside the lessons) that Clean up took out (Songg 22 Dec 2026).
// 1:1 files only; results dated inside the file's dates; only into targets that exist now; ADD-ONLY: a result with the same date + therapist
// that is in the binder now always wins (never replaced). Only the known fields of a result are copied. Pure helpers (tested in toilet-style tests).
function _arcFtClean(x,from,to){
  if(!x||typeof x!=='object'||Array.isArray(x))return null;
  var d=String(x.date||'');if(!/^\d{4}-\d\d-\d\d$/.test(d)||d<from||d>to)return null;
  if(typeof x.result!=='string'||!x.result||x.result.length>20)return null;
  // known fields only, in the file's own order (so the result is byte-for-byte what Clean up took out, and a later Clean up recognises it)
  var ok={date:function(v){return v;},result:function(v){return v;},txId:function(v){return (typeof v==='string'&&v.length<=80)?v:undefined;},
    txName:function(v){return typeof v==='string'?v.slice(0,120):undefined;},nr:function(v){return v===true?true:undefined;},pc:function(v){return (typeof v==='string'&&v.length<=12)?v:undefined;}};
  var o={};Object.keys(x).forEach(function(k){if(!Object.prototype.hasOwnProperty.call(ok,k))return;var v=ok[k](x[k]);if(v!==undefined)o[k]=v;});
  o.date=d;o.result=x.result;   // always there (already checked); keeps its place when it was in the file
  return o;
}
function _arcFtHas(list,x){return (Array.isArray(list)?list:[]).some(function(f){return f&&f.date===x.date&&(f.txId||'')===(x.txId||'');});}
function _arcFtWant(D){
  var out={},cid=D&&D.client&&D.client.id;
  if(!D||D.scope==='school'||!Array.isArray(D.lessons)||!cid)return out;
  D.lessons.forEach(function(l){if(!l||typeof l!=='object'||l.clientId!==cid)return;
    (Array.isArray(l.sds)?l.sds:[]).forEach(function(sd){if(!sd)return;(Array.isArray(sd.targets)?sd.targets:[]).forEach(function(t){if(!t)return;
      var a=(Array.isArray(t.firstTrialData)?t.firstTrialData:[]).map(function(x){return _arcFtClean(x,D.fromDate,D.toDate);}).filter(Boolean);
      if(a.length)out[l.id+'|'+sd.id+'|'+t.id]=a;});});});
  return out;
}
function _arcFtMissing(want,lessonsNow){
  var groups=[],n=0;
  (lessonsNow||[]).forEach(function(l){(l.sds||[]).forEach(function(sd){(sd.targets||[]).forEach(function(t){
    var w=want[l.id+'|'+sd.id+'|'+t.id];if(!w)return;var seen={};
    var add=w.filter(function(x){var k=x.date+'|'+(x.txId||'');if(seen[k]||_arcFtHas(t.firstTrialData,x))return false;seen[k]=1;return true;});
    if(add.length){groups.push({lid:l.id,sid:sd.id,tid:t.id,add:add});n+=add.length;}
  });});});
  return {groups:groups,n:n};
}
// adds the results of one lesson's groups to a (fresh) lesson copy; returns how many were added; each target is kept in date order
function _arcFtApply(lesson,groups){
  var n=0;
  (groups||[]).forEach(function(g){
    var sd=(lesson.sds||[]).find(function(x){return x.id===g.sid;}),t=sd&&(sd.targets||[]).find(function(x){return x.id===g.tid;});if(!t)return;
    if(!Array.isArray(t.firstTrialData))t.firstTrialData=[];var k=0;
    g.add.forEach(function(x){if(_arcFtHas(t.firstTrialData,x))return;t.firstTrialData.push(Object.assign({},x));k++;});
    if(k){t.firstTrialData.sort(function(a,b){return String(a.date||'').localeCompare(String(b.date||''));});n+=k;}
  });
  return n;
}
async function _arcLoadPlan(D,cid,fname){
  if(!D||D.kind!=='care-binder-archive'||!(D.v>=1&&D.v<=2)||!D.client||typeof D.client.id!=='string'){_arcLoadStop('This is not a CARE archive file, or it was made by a newer version of the binder.');return;}
  const id=D.client.id,c=DB.clients.find(function(x){return x.id===id;});
  if(!c){_arcLoadStop('This archive belongs to a client who is not in the binder.');return;}
  if(cid&&cid!==id){_arcLoadStop('This archive belongs to another client ('+(D.client.name||'')+'). Open that client, or use Admin, and try again.');return;}
  const dOk=function(x){return /^\d{4}-\d\d-\d\d/.test(String(x||''));};let bad=false;
  ['sessions','behaviors','abc'].forEach(function(k){if(!Array.isArray(D[k])){bad=true;return;}D[k].forEach(function(r){if(!r||typeof r!=='object'||typeof r.id!=='string'||!r.id||r.id.length>80||r.clientId!==id||!dOk(r.date))bad=true;});});
  // v-FH: toilet trips (1:1 archives only); an old file has none
  if(D.scope==='school')D.toilet=[];
  if(D.toilet===undefined)D.toilet=[];
  if(!Array.isArray(D.toilet))bad=true;
  else D.toilet.forEach(function(r){if(!r||typeof r!=='object'||typeof r.id!=='string'||!r.id||r.id.length>80||r.clientId!==id||!dOk(r.date)||_arcIsSchool(r))bad=true;});
  if(bad){_arcLoadStop('This file does not look like an unchanged archive of this client, so nothing was loaded.');return;}
  toast('Checking the archive against the binder…');
  const e=encodeURIComponent(id);let r;
  try{r=await Promise.all([_sbFetchAll('sessions','select=id&client_id=eq.'+e),_sbFetchAll('behaviors','select=id&client_id=eq.'+e),_sbFetchAll('abc_data','select=id&client_id=eq.'+e),sbFetch('clients','GET',null,'select=*&id=eq.'+e)]);}catch(x){r=null;}
  if(!r||r.some(function(x){return !Array.isArray(x);})||!r[3].length){_arcLoadStop('Could not read the binder just now, so nothing was loaded. Please check your connection and try again.');return;}
  // v-FH: only read the toilet table when the file has toilet trips (an old file never fails because of it); a failed read = nothing loaded
  let hT={};
  if(D.toilet.length){let tr=null;try{tr=await _sbFetchAll('toilet_trips','select=id&client_id=eq.'+e);}catch(x){tr=null;}
    if(!Array.isArray(tr)){_arcLoadStop('Could not read the toilet trips just now, so nothing was loaded. Please check your connection and try again.');return;}
    tr.forEach(function(x){hT[x.id]=1;});}
  const have=function(rows){const m={};rows.forEach(function(x){m[x.id]=1;});return m;};
  const hS=have(r[0]),hB=have(r[1]),hA=have(r[2]);
  const missS=D.sessions.filter(function(x){return !hS[x.id];}),missB=D.behaviors.filter(function(x){return !hB[x.id];}),missA=D.abc.filter(function(x){return !hA[x.id];}),missT=D.toilet.filter(function(x){return !hT[x.id];});
  // v-FO: first-trial results: the lessons are read fresh ONLY when the file has results in its dates (an old or School file never fails because of it)
  let missF={groups:[],n:0};
  const ftWant=_arcFtWant(D);
  if(Object.keys(ftWant).length){let lr=null;try{lr=await _sbFetchAll('lessons','select=*&client_id=eq.'+e);}catch(x){lr=null;}
    if(!Array.isArray(lr)){_arcLoadStop('Could not read the lessons just now, so nothing was loaded. Please check your connection and try again.');return;}
    missF=_arcFtMissing(ftWant,lr.map(rowToLesson));}
  // School days: only from a School archive, only inside its dates, only into dates that are empty now
  let missLog=[],missNet=[];
  if(D.scope==='school'){
    const sv=(rowToClient(r[3][0]).schoolShadow)||{},fs=(D.client.schoolShadow)||{},inR=function(d){return dOk(d)&&d>=D.fromDate&&d<=D.toDate;};
    missLog=Object.keys(fs.log||{}).filter(function(d){return inR(d)&&!(sv.log||{})[d]&&_arcCleanDay(fs.log[d],'cells');});
    missNet=Object.keys(fs.netLog||{}).filter(function(d){return inR(d)&&!(sv.netLog||{})[d]&&_arcCleanDay(fs.netLog[d],'data');});
  }
  _arcLoadPending={D:D,id:id,missS:missS,missB:missB,missA:missA,missT:missT,missF:missF,missLog:missLog,missNet:missNet,fname:fname||''};
  const sch=D.scope==='school',tot=missS.length+missB.length+missA.length+missT.length+missF.n+missLog.length+missNet.length;
  const here=(D.sessions.length-missS.length)+(D.behaviors.length-missB.length)+(D.abc.length-missA.length)+(D.toilet.length-missT.length);
  const add=[];
  if(missS.length)add.push(missS.length+(sch?' School session':' 1:1 session')+(missS.length===1?'':'s'));
  if(missB.length)add.push(missB.length+' behavior log entr'+(missB.length===1?'y':'ies'));
  if(missA.length)add.push(missA.length+' ABC entr'+(missA.length===1?'y':'ies'));
  if(missT.length)add.push(missT.length+' toilet trip'+(missT.length===1?'':'s'));
  if(missF.n)add.push(missF.n+' first-trial result'+(missF.n===1?'':'s')+' (the Data recorded strips)');
  if(missLog.length)add.push(missLog.length+' school day'+(missLog.length===1?'':'s')+' of grid boxes');
  if(missNet.length)add.push(missNet.length+' day'+(missNet.length===1?'':'s')+' of NET numbers');
  modal('<div style="max-width:480px"><h3 style="margin-bottom:10px">'+ic('folder',18)+' Load this archive back?</h3>'
    +'<p style="font-size:.85rem;margin-bottom:6px"><strong>'+esc(D.client.name||'')+'</strong> · '+(sch?'School Shadow':'1:1')+' archive · '+esc(D.from||'')+' to '+esc(D.to||'')+'<br><span style="color:var(--muted)">made '+esc(D.made||'')+(D.madeBy?' by '+esc(D.madeBy):'')+(fname?' · '+esc(fname):'')+'</span></p>'
    +(tot?'<p style="font-size:.88rem;margin-bottom:8px">This will add back: <strong>'+add.join(', ')+'</strong>.</p>':'<p style="font-size:.88rem;margin-bottom:8px">Everything in this file is already in the binder. There is nothing to add.</p>')
    +'<p style="font-size:.82rem;color:var(--muted);margin-bottom:6px">'+here+' record'+(here===1?'':'s')+' in the file '+(here===1?'is':'are')+' already in the binder and will not be changed. '+(sch?'Lessons, targets, BIP plans, the timetable and notes are not touched.':'Lessons, targets, BIP plans and notes are not changed; only missing first-trial results go back into their targets.')+'</p>'
    +(sch?'<p style="font-size:.82rem;color:var(--muted);margin-bottom:6px">School days only come back into dates that are empty now.</p>':'')
    +'<div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;margin-top:16px"><button class="btn btn-outline" onclick="_arcLoadPending=null;closeModal()">Cancel</button>'
    +(tot?'<button class="btn btn-primary" onclick="_arcLoadRun()">Add back '+tot+' record'+(tot===1?'':'s')+'</button>':'<button class="btn btn-primary" onclick="closeModal()">OK</button>')+'</div></div>');
}
async function _arcLoadRun(){
  if(_arcBusy)return;const P=_arcLoadPending;if(!P)return;
  const c=DB.clients.find(function(x){return x.id===P.id;});if(!c){toast('Client not found.','error');return;}
  _arcBusy=true;_arcLoadPending=null;closeModal();
  toast('Adding the archived records back…');try{showSaveStatus('saving','Loading archive…');}catch(e){}
  let nS=0,nB=0,nA=0,nT=0,nF=0,dup=0,bad=0,gridAdded=0,gridState='';
  const loaded=_clientLoaded&&_clientLoaded[P.id];
  try{
    // 1) record rows: insert-only (ignore-duplicates), so an existing record can never be overwritten; the database must confirm each one
    for(const x of P.missS){const r=await sbUpsert('sessions',sessionToRow(x),{ignoreDup:true,quiet:true});if(r===null)bad++;else if(!r.length)dup++;else{nS++;if(loaded)DB.sessions.push(rowToSession(r[0]));}}
    for(const x of P.missB){const r=await sbUpsert('behaviors',_bipRow(x),{ignoreDup:true,quiet:true});if(r===null)bad++;else if(!r.length)dup++;else{nB++;if(loaded)(DB.behaviors=DB.behaviors||[]).push(rowToBehavior(r[0]));}}
    for(const x of P.missA){const r=await sbUpsert('abc_data',abcToRow(x),{ignoreDup:true,quiet:true});if(r===null)bad++;else if(!r.length)dup++;else{nA++;if(loaded)(DB.abcData=DB.abcData||[]).push(rowToABC(r[0]));}}
    // v-FH: toilet trips, insert-only like the rows above; the Toilet tab re-reads the child's trips next time it opens
    for(const x of (P.missT||[])){const r=await sbUpsert('toilet_trips',toiletToRow(x),{ignoreDup:true,quiet:true});if(r===null)bad++;else if(!r.length)dup++;else nT++;}
    if(nT&&_tlState[P.id])_tlState[P.id].loaded=false;
    // v-FO: first-trial results, one lesson at a time on a FRESH copy read from the database (_arcLessonEdit); add-only, the database must confirm
    const mF=P.missF||{groups:[]},byL={};
    mF.groups.forEach(function(g){(byL[g.lid]=byL[g.lid]||[]).push(g);});
    for(const lid of Object.keys(byL)){
      let added=0;const res=await _arcLessonEdit(lid,function(srv){added=_arcFtApply(srv,byL[lid]);return added>0;});
      if(res==='ok')nF+=added;else if(res==='fail')bad+=byL[lid].reduce(function(a,g){return a+g.add.length;},0);
    }
    // 2) School days into empty dates, through the normal merged save (rolled back in memory if it fails)
    if(P.missLog.length||P.missNet.length){
      if(!c.schoolShadow||typeof c.schoolShadow!=='object')c.schoolShadow={slots:[],grid:{},targets:[],net:[],log:{},netLog:{}};
      const ss=c.schoolShadow,snap=JSON.stringify({log:ss.log||{},netLog:ss.netLog||{}});
      if(!ss.log)ss.log={};if(!ss.netLog)ss.netLog={};
      const yrs=Object.keys(ss.years||{}).map(function(k){return ss.years[k];}),fs=(P.D.client.schoolShadow)||{};
      const addL=[],addN=[];
      P.missLog.forEach(function(d){if(ss.log[d])return;const o=_arcCleanDay(fs.log[d],'cells',yrs,d);if(o){ss.log[d]=o;addL.push(d);}});
      P.missNet.forEach(function(d){if(ss.netLog[d])return;const o=_arcCleanDay(fs.netLog[d],'data',yrs,d);if(o){ss.netLog[d]=o;addN.push(d);}});
      let ok=false;try{ok=(await sbSaveClient(c))===true;}catch(e){ok=false;}
      if(!ok){const old=JSON.parse(snap);ss.log=old.log;ss.netLog=old.netLog;gridState='failed';}
      else{
        try{const fr=await sbFetch('clients','GET',null,'select=*&id=eq.'+encodeURIComponent(c.id));
          if(Array.isArray(fr)&&fr.length){const sv=(rowToClient(fr[0]).schoolShadow)||{};gridAdded=addL.filter(function(d){return (sv.log||{})[d];}).length+addN.filter(function(d){return (sv.netLog||{})[d];}).length;}
          else gridState='unchecked';}catch(e){gridState='unchecked';}
      }
    }
    const tot=nS+nB+nA+nT+nF;
    if(bad||gridState==='failed'){
      toast('⚠ Only partly loaded: '+tot+' record'+(tot===1?'':'s')+' added'+(bad?', '+bad+' could not be added':'')+(gridState==='failed'?', the School days could not be saved (nothing changed there)':'')+'. Nothing that was already in the binder was changed. You can load the same file again to finish.','error',14000);
    }else{
      try{showSaveStatus('saved','Archive loaded ✓');}catch(e){}
      toast('✓ Added back: '+tot+' record'+(tot===1?'':'s')+(nF?' (incl. '+nF+' first-trial result'+(nF===1?'':'s')+')':'')+(gridAdded?' and '+gridAdded+' school day-entr'+(gridAdded===1?'y':'ies'):'')+(dup?'. '+dup+' were already there.':'.'),'success',8000);
    }
  }finally{_arcBusy=false;}
  render();
}

async function exportDB(){toast('Preparing full export\u2026');const _all=await Promise.all([_sbFetchAll('sessions','select=*&order=date.asc,id.asc'),_sbFetchAll('behaviors','select=*&order=date.asc,id.asc'),_sbFetchAll('abc_data','select=*&order=date.asc,id.asc'),_sbFetchAll('toilet_trips','select=*&order=trip_date.asc,id.asc')]);if(_all.some(function(x){return x===null;})){toast('\u26A0 Full export failed \u2014 check connection and try again','error',6000);return;}const _exp=Object.assign({},DB,{sessions:_all[0].map(rowToSession),behaviors:_all[1].map(rowToBehavior),abcData:_all[2].map(rowToABC),toiletTrips:_all[3].map(rowToToilet)});delete _exp.sessSummary;const b=new Blob([JSON.stringify(_exp,null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='aba_backup_'+_todayLocal()+'.json';a.click();}

