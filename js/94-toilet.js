// ── v-FE: Toilet tab, part 1 = DATA ONLY. Nothing is drawn on screen yet (the tab itself comes in the next release). ──
// What is saved where:
//  - one row per toilet TRIP or ACCIDENT in the table `toilet_trips` (same `staff only` lock as every table);
//  - the schedule history (interval, optional first-trip time, check-in on / off, after-accident Keep / Restart, and the status
//    Active / Stopped / Mastered) in the client record, sup_notif._toiletSched: one dated entry per change, merged one
//    entry at a time (_ssMergeMap in _mergeClientRow, exactly like breaks);
//  - Program notes (sup_notif._toiletNotes) and the toilet-only Reinforcer list (sup_notif._toiletReinforcers):
//    plain lists, saved like Behavior notes / the Sup Notes reinforcer list (rowToClient / clientToRow in js/10).
// Safety rules (SAFEGUARDS-FEATURES "Toilet tab"):
//  - trips load per child and OPTIONALLY: a missing table or a failed read never blocks the client screen
//    (NOT part of _ensureClientLoaded); the tab will just say it could not load and offer Retry;
//  - trips live OUTSIDE `DB` (in _tlRows), so the background sync (saveData / flushSave) never writes them;
//  - every trip is saved on its own (sbSaveTrip); its baseline is set from what was SENT and ONLY when the database
//    confirmed, so an edit made during the wait, or a failed save, still counts as "not saved";
//  - a refresh never overwrites a trip that has an unsaved change on this device;
//  - delete only through _sbDel (the database must confirm);
//  - times are plain text 'HH:MM' and dates 'YYYY-MM-DD' (Thailand date): no time-zone surprises.

var _tlRows={},_tlState={};   // client id -> trips (app objects) / {loaded, err, p}
function _tlReset(){_tlRows={};_tlState={};}   // called by _clientLoadReset (js/10)

// ── times ──
// '9:05', '9.05', '0905', '09:05' -> '09:05'. Anything else -> '' (never guess a time).
function _tlTime(v){
  var s=String(v==null?'':v).trim();if(!s)return '';
  var m=s.match(/^(\d{1,2})[:.](\d{2})$/)||s.match(/^(\d{2})(\d{2})$/);if(!m)return '';
  var h=+m[1],mi=+m[2];if(h>23||mi>59)return '';
  return ('0'+h).slice(-2)+':'+('0'+mi).slice(-2);
}
function _tlMin(t){t=_tlTime(t);return t?(+t.slice(0,2))*60+(+t.slice(3)):null;}
function _tlFromMin(m){m=((m%1440)+1440)%1440;return ('0'+Math.floor(m/60)).slice(-2)+':'+('0'+(m%60)).slice(-2);}

// ── row <-> app object ──
var _TL_RES=['S','P','Non'];
function toiletToRow(t){
  var acc=t.kind==='accident';
  var r={id:t.id,client_id:t.clientId,trip_date:t.date,kind:acc?'accident':'trip',
    planned:acc?'':_tlTime(t.planned),planned_moved_by:acc?'':(t.plannedMovedBy||''),
    checkin:acc?'':_tlTime(t.checkin),checkin_result:(!acc&&(t.checkinResult==='dry'||t.checkinResult==='wet'))?t.checkinResult:'',
    actual:acc?'':_tlTime(t.actual),accident:acc?_tlTime(t.accident):'',
    result:acc?'A':(_TL_RES.indexOf(t.result)>=0?t.result:''),antecedent:acc?(t.antecedent||''):'',remark:t.remark||'',
    entry_mode:t.entryMode==='after'?'after':'live',tx_id:t.txId||null,tx_name:t.txName||null,setting:t.setting||'therapy',
    edited_by:t.editedBy||null,edited_at:t.editedAt||null};
  if(t.createdAt)r.created_at=t.createdAt;   // a new trip sends none: the database stamps it (when it was typed in)
  return r;
}
function rowToToilet(r){
  return{id:r.id,clientId:r.client_id,date:r.trip_date,kind:r.kind==='accident'?'accident':'trip',
    planned:r.planned||'',plannedMovedBy:r.planned_moved_by||'',checkin:r.checkin||'',checkinResult:r.checkin_result||'',
    actual:r.actual||'',accident:r.accident||'',result:r.result||'',antecedent:r.antecedent||'',remark:r.remark||'',
    entryMode:r.entry_mode==='after'?'after':'live',txId:r.tx_id||'',txName:r.tx_name||'',setting:r.setting||'therapy',
    createdAt:r.created_at||'',editedBy:r.edited_by||'',editedAt:r.edited_at||''};
}
// a new, unsaved trip or accident (kind 'trip' / 'accident', mode 'live' / 'after')
function _tlNew(cid,date,kind,mode){
  var acc=kind==='accident';
  return{id:'tl-'+uid(),clientId:cid,date:date,kind:acc?'accident':'trip',planned:'',plannedMovedBy:'',checkin:'',checkinResult:'',
    actual:'',accident:'',result:acc?'A':'',antecedent:'',remark:'',entryMode:mode==='after'?'after':'live',
    txId:(currentUser&&currentUser.id)||'',txName:(currentUser&&currentUser.name)||'',setting:'therapy',createdAt:'',editedBy:'',editedAt:''};
}

// ── lists ──
function _tlList(cid){return _tlRows[cid]||[];}
function _tlKey(t){var m=_tlMin(t.kind==='accident'?t.accident:t.actual);if(m==null)m=_tlMin(t.checkin);return m==null?9999:m;}
// by time (a trip still waiting for its result goes last), then the one typed first
function _tlSort(a,b){return _tlKey(a)-_tlKey(b)||String(a.createdAt||'~').localeCompare(String(b.createdAt||'~'))||String(a.id).localeCompare(String(b.id));}
function _tlDay(cid,date){return _tlList(cid).filter(function(t){return t.date===date;}).sort(_tlSort);}
function _tlBaseKey(t){return 'toilet_trips:'+t.id;}
function _tlDirty(t){var b=_recBaseline[_tlBaseKey(t)];return !b||b!==JSON.stringify(toiletToRow(t));}

// Put server rows into the list. A trip with an UNSAVED change on this device is kept exactly as it is (it is saved
// next); every other trip takes the server's latest; a saved trip the server no longer has (deleted by someone) goes.
// date = refresh of ONE day only (other days untouched); null = the whole child.
function _tlAdopt(cid,rows,date){
  var srv={},out=[];
  (rows||[]).forEach(function(r){if(r&&r.id)srv[r.id]=r;});
  _tlList(cid).forEach(function(t){
    if(date&&t.date!==date){out.push(t);return;}
    if(_tlDirty(t)){out.push(t);delete srv[t.id];return;}
    if(srv[t.id]){var n=rowToToilet(srv[t.id]);_recBaseline[_tlBaseKey(n)]=JSON.stringify(toiletToRow(n));out.push(n);delete srv[t.id];return;}
    delete _recBaseline[_tlBaseKey(t)];
  });
  Object.keys(srv).forEach(function(id){var n=rowToToilet(srv[id]);_recBaseline[_tlBaseKey(n)]=JSON.stringify(toiletToRow(n));out.push(n);});
  _tlRows[cid]=out;
}

// ── load (optional, never blocks the client screen) ──
// Returns true when loaded; false when the read failed (table missing, offline ...): _tlState[cid].err is then true.
function _tlLoad(cid,force){
  if(!cid)return Promise.resolve(false);
  var st=_tlState[cid]||(_tlState[cid]={loaded:false,err:false,p:null});
  if(st.p)return st.p;
  if(st.loaded&&!force)return Promise.resolve(true);
  st.err=false;
  st.p=(async function(){
    try{
      var rows=await _sbFetchAll('toilet_trips','select=*&client_id=eq.'+encodeURIComponent(cid)+'&order=trip_date.asc,id.asc');
      if(rows===null){st.err=true;return false;}
      _tlAdopt(cid,rows,null);st.loaded=true;return true;
    }catch(e){console.warn('toilet trips: load failed');st.err=true;return false;}
    finally{st.p=null;}
  })();
  return st.p;
}
// Re-read ONE day (two therapists on the same day see each other's trips; called after a save and by Refresh)
async function _tlLoadDay(cid,date){
  if(!cid||!date)return false;
  try{
    var rows=await _sbFetchAll('toilet_trips','select=*&client_id=eq.'+encodeURIComponent(cid)+'&trip_date=eq.'+encodeURIComponent(date)+'&order=id.asc');
    if(rows===null)return false;
    _tlAdopt(cid,rows,date);return true;
  }catch(e){return false;}
}

// ── save / delete ONE trip ──
// true ONLY when the database confirmed. The baseline is what was SENT (plus the database's own time stamp).
async function sbSaveTrip(t){
  if(!t||!t.id||!t.clientId||!t.date)return false;
  var js=JSON.stringify(toiletToRow(t));
  var r=await sbUpsert('toilet_trips',JSON.parse(js));
  if(r===null)return false;
  var sent=JSON.parse(js),back=Array.isArray(r)&&r[0]?r[0]:null;
  if(back&&back.created_at&&!sent.created_at){sent.created_at=back.created_at;if(!t.createdAt)t.createdAt=back.created_at;}
  _recBaseline[_tlBaseKey(t)]=JSON.stringify(sent);
  var L=_tlRows[t.clientId]||(_tlRows[t.clientId]=[]);
  if(!L.some(function(x){return x.id===t.id;}))L.push(t);
  return true;
}
async function _tlDelete(t){
  if(!t||!t.id)return false;
  if(!(await _sbDel('toilet_trips',t.id)))return false;
  delete _recBaseline[_tlBaseKey(t)];
  if(_tlRows[t.clientId])_tlRows[t.clientId]=_tlRows[t.clientId].filter(function(x){return x.id!==t.id;});
  return true;
}

// ── schedule history (client record) ──
// c.toiletSched = {id: entry}; entry = {id, from 'YYYY-MM-DD', status 'active'|'stopped'|'mastered', interval (minutes),
// dayStart 'HH:MM' or '' (optional: the default planned time of the FIRST trip of a day; '' = the team types it; older entries may still hold a dayEnd, which is ignored), checkin true/false, afterAcc 'keep'|'restart', by, byId, ts, kind}.
// Every change (also Stop / Start again / Mastered) adds a NEW dated entry with all the settings, so the history stays.
function _tlSchedList(c){
  var m=(c&&c.toiletSched)||{};
  return Object.keys(m).map(function(k){return m[k];}).filter(function(e){return e&&typeof e==='object'&&e.from;})
    .sort(function(a,b){return String(a.from).localeCompare(String(b.from))||String(a.ts||'').localeCompare(String(b.ts||''));});
}
function _tlSchedOn(c,date){var cur=null;_tlSchedList(c).forEach(function(e){if(e.from<=date)cur=e;});return cur;}
function _tlStatus(c,date){var e=_tlSchedOn(c,date||_todayLocal());return e?(e.status||'active'):'';}
function _tlSchedNew(prev,changes){
  var keep=prev?{interval:prev.interval,dayStart:prev.dayStart,checkin:!!prev.checkin,afterAcc:prev.afterAcc,status:prev.status}:{};
  var e=Object.assign({interval:60,dayStart:'09:00',checkin:false,afterAcc:'keep',status:'active'},keep,changes||{});
  delete e.dayEnd;   // v-FI: no day end any more (older entries keep theirs, ignored)
  e.id='ts-'+uid();e.from=e.from||_workDate();e.by=(currentUser&&currentUser.name)||'';e.byId=(currentUser&&currentUser.id)||'';
  e.ts=new Date().toISOString();e.kind=_workKind();
  return e;
}

// ── day logic (pure: unit-tested) ──
// Next planned trip = last ACTUAL time + interval (sliding). After-accident rule 'restart': an accident LATER than that
// restarts the clock from the accident. Nothing done yet that day: the first-trip time ('' when the supervisor left it blank). Check-in due =
// half the interval after the same point (only when check-in is on).
function _tlNext(dayTrips,sch){
  sch=sch||{};var iv=+sch.interval||0,base=null,from='start';
  (dayTrips||[]).forEach(function(t){if(t.kind!=='accident'){var a=_tlMin(t.actual);if(a!=null&&(base==null||a>=base)){base=a;from='actual';}}});
  if(sch.afterAcc==='restart')(dayTrips||[]).forEach(function(t){if(t.kind==='accident'){var a=_tlMin(t.accident);if(a!=null&&(base==null||a>base)){base=a;from='accident';}}});
  if(base==null)return{planned:_tlTime(sch.dayStart),checkinDue:'',base:'',from:'start'};
  if(!iv)return{planned:'',checkinDue:'',base:_tlFromMin(base),from:from};
  return{planned:_tlFromMin(base+iv),checkinDue:sch.checkin?_tlFromMin(base+Math.round(iv/2)):'',base:_tlFromMin(base),from:from};
}
// Day counts. Success = S + P of the trips with a result; independent = S only. Accidents counted apart.
function _tlSum(dayTrips){
  var c={S:0,P:0,Non:0,A:0};
  (dayTrips||[]).forEach(function(t){if(t.kind==='accident')c.A++;else if(c[t.result]!=null&&t.result!=='A')c[t.result]++;});
  var n=c.S+c.P+c.Non;c.trips=n;c.success=n?Math.round((c.S+c.P)/n*100):null;c.indep=n?Math.round(c.S/n*100):null;
  return c;
}
// Another entry that day with the same time (a trip typed twice?). Warns only, never blocks.
function _tlDup(dayTrips,t){
  var m=_tlMin(t.kind==='accident'?t.accident:t.actual);if(m==null)return null;
  return (dayTrips||[]).find(function(x){return x.id!==t.id&&_tlMin(x.kind==='accident'?x.accident:x.actual)===m;})||null;
}
// After-session date check. today = Thailand today (_todayLocal()), NOT _workDate(): this date is chosen by the person.
// Therapists / QCD: today or up to 2 days back. Supervisors / directors: any past date. Never a future date.
function _tlDateOk(date,today,isSup){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(String(date||''))||!/^\d{4}-\d{2}-\d{2}$/.test(String(today||'')))return false;
  if(date>today)return false;
  if(isSup)return true;
  var d=new Date(today+'T00:00:00');d.setDate(d.getDate()-2);
  var min=d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2);
  return date>=min;
}
// After-session planned time: the previous trip that day (before this actual time) + the interval, or the first-trip time (may be '').
// With the after-accident rule 'restart', a later accident (still before this actual time) restarts the clock. Pure (unit-tested).
function _tlPlanFor(dayTrips,sch,actual,skipId){
  sch=sch||{};var a=_tlMin(actual),base=null;
  (dayTrips||[]).forEach(function(t){if(t.id===skipId||t.kind==='accident')return;var m=_tlMin(t.actual);if(m!=null&&(a==null||m<a)&&(base==null||m>base))base=m;});
  if(sch.afterAcc==='restart')(dayTrips||[]).forEach(function(t){if(t.id===skipId||t.kind!=='accident')return;var m=_tlMin(t.accident);if(m!=null&&(a==null||m<a)&&(base==null||m>base))base=m;});
  if(base==null)return _tlTime(sch.dayStart);
  var iv=+sch.interval||0;return iv?_tlFromMin(base+iv):'';
}

// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// v-FF: Toilet tab, part 2 = THE TAB (recording). Look = mock-up approved 17 Dec (Program notes, toilet-only
// Reinforcer list, Schedule, the day card with trip / accident cards, After session panel).
// Who may do what (ONE gate function each, used by the screen AND by every handler):
//  _tlTabOn(c)          the tab shows: toilet training Active today, staff (admin sees it view-only), not during a
//                       School Shadow session or a school visit (1:1 only; every row is saved with setting 'therapy')
//  _tlLiveOk()          Live recording: a running 1:1 session on this child (a supervisor runs it as therapist)
//  _tlCanRecord(m,date) a NEW entry: live = running session + the session date; after = _tlDateOk (therapists / QCD
//                       today + 2 days back, supervisors / directors any past date, never the future)
//  _tlCanEdit(t)        change an entry: supervisors / directors any (not on a cover-only case); therapists / QCD
//                       their own (tx_id), on any date; an unsaved new entry: whoever started it
//  _tlCanDel(t)         delete a saved entry: supervisor / director, asks first
//  _tlCanSetup()        schedule, status, Program notes: supervisor / director, case not view-only, not cover-only
// Saving: ONE entry at a time with its own Save button (sbSaveTrip); the card changes to "saved" only after the
// database confirms; a failed save keeps the boxes and a copy on this device (_tlDraftSave, per user + child);
// unsaved entries are never thrown away by a refresh (_tlAdopt keeps them). Nothing here goes through saveData.
// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// v-FN: the day card remembers the last day shown per child, but only for the SAME person in the SAME state (live session on the
// session date, or no live session). A new login or a session start opens the session / today's day again (screen memory only).
function _tlDayKey(){var me=(currentUser&&currentUser.id)||'';return me+'|'+(_tlLiveOk()?'L'+_workDate():'N');}
function _tlDayGet(cid){var m=_tlDayOf[cid];return (m&&m.k===_tlDayKey())?m.d:'';}
function _tlDaySet(cid,d){_tlDayOf[cid]={d:d,k:_tlDayKey()};}
var _tlDayOf={},_tlOpen={},_tlBusy={},_tlDupOk={},_tlWet={},_tlAF=null,_tlPkId=null,_tlAskFn=null;
function _tlIsSup(){return !!currentUser&&['supervisor','director'].includes(currentUser.role);}
function _tlStaff(){return !!currentUser&&['junior','senior','qcd','supervisor','director'].includes(currentUser.role);}
function _tlMe(){return (currentUser&&currentUser.id)||'';}
function _tlClient(cid){return DB.clients.find(function(x){return x.id===(cid||selectedClientId);})||null;}
function _tlShadowNow(){
  try{var ss=getSessState();if(ss&&ss.started&&ss.clientId===selectedClientId&&ss.setting==='shadow')return true;
    var sv=getSupState();if(sv&&sv.started&&sv.clientId===selectedClientId&&sv.supType==='school')return true;}catch(e){}
  return false;
}
function _tlTabOn(c){
  if(!c||!currentUser)return false;
  if(!_tlStaff()&&currentUser.role!=='admin')return false;
  if(_tlStatus(c,_todayLocal())!=='active')return false;
  return !_tlShadowNow();
}
function _tlLiveOk(){
  if(!_tlStaff()||isViewOnly())return false;
  var ss=getSessState();return !!(ss&&ss.started&&ss.clientId===selectedClientId&&(ss.setting||'therapy')!=='shadow');
}
function _tlCanRecord(mode,date){
  if(!_tlStaff()||isViewOnly())return false;
  if(mode==='live')return _tlLiveOk()&&date===_workDate();
  return _tlDateOk(date,_todayLocal(),_tlIsSup()&&!_coverSupLimited());
}
function _tlIsNew(t){return !_recBaseline[_tlBaseKey(t)];}
function _tlCanEdit(t){
  if(!t||!_tlStaff()||isViewOnly())return false;
  var own=(t.txId||'')===_tlMe();
  if(_tlIsNew(t))return own;
  if(_tlIsSup()&&!_coverSupLimited())return true;
  return own;
}
function _tlCanDel(t){return !!t&&!_tlIsNew(t)&&_tlIsSup()&&!isViewOnly()&&!_coverSupLimited();}
function _tlCanSetup(){return _tlIsSup()&&!isViewOnly()&&!_coverSupLimited();}
function _tlFind(id){var L=_tlList(selectedClientId);for(var i=0;i<L.length;i++){if(L[i].id===id)return L[i];}return null;}
function _tlNowHM(){var d=new Date();return ('0'+d.getHours()).slice(-2)+':'+('0'+d.getMinutes()).slice(-2);}
function _tlFirst(n){return String(n||'').trim().split(' ')[0];}
function _tlDayLab(d){try{var x=new Date(d+'T00:00:00');return ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][x.getDay()]+' '+fmtDateShort(d);}catch(e){return d;}}
function _tlStamp(iso){try{var x=new Date(iso);if(isNaN(x))return '';return ('0'+x.getDate()).slice(-2)+'.'+('0'+(x.getMonth()+1)).slice(-2)+' '+('0'+x.getHours()).slice(-2)+':'+('0'+x.getMinutes()).slice(-2);}catch(e){return '';}}
function _tlAddDays(d,n){var x=new Date(d+'T00:00:00');x.setDate(x.getDate()+n);return x.getFullYear()+'-'+('0'+(x.getMonth()+1)).slice(-2)+'-'+('0'+x.getDate()).slice(-2);}

// ── unsaved entries: a copy on THIS device, per user + child (never written to the database; removed once saved / discarded) ──
function _tlDraftKey(cid){return 'care_tl:'+_tlMe()+':'+cid;}
function _tlDraftSave(cid){
  try{var m={},n=0;_tlList(cid).forEach(function(t){if(_tlDirty(t)){m[t.id]=t;n++;}});
    if(n)localStorage.setItem(_tlDraftKey(cid),JSON.stringify(m));else localStorage.removeItem(_tlDraftKey(cid));}catch(e){}
}
function _tlDraftRestore(cid){
  try{var m=JSON.parse(localStorage.getItem(_tlDraftKey(cid))||'null');if(!m||typeof m!=='object')return;
    var L=_tlRows[cid]||(_tlRows[cid]=[]);
    Object.keys(m).forEach(function(id){var d=m[id];if(!d||d.id!==id||d.clientId!==cid||!/^\d{4}-\d{2}-\d{2}$/.test(String(d.date||'')))return;
      var i=L.findIndex(function(x){return x.id===id;});if(i>=0)L[i]=d;else L.push(d);});
  }catch(e){}
}
function _tlMark(id){var t=_tlFind(id);var el=document.querySelector('[data-tl="'+id+'"]');if(t&&el)el.classList.toggle('tl-dirty',_tlDirty(t));}

// ── the tab ──
function renderToiletTab(){
  var c=_tlClient();if(!c)return '';
  var cid=c.id,st=_tlState[cid];
  var top=_tlNotesCard(c)+_rfCardHtml(c,_tlIsSup(),'toiletReinforcers')+_tlSchedCard(c);
  if(!st||(!st.loaded&&!st.err)){
    if(!st||!st.p)_tlLoad(cid).then(function(ok){if(ok)_tlDraftRestore(cid);if(selectedTab==='toilet'&&selectedClientId===cid)render();});
    return top+'<div class="card tl-card"><p class="tl-wait">Loading toilet trips…</p></div>';
  }
  if(st.err)return top+'<div class="card tl-card"><div class="tl-err">'+ic('alert-triangle',18)+'<span><b>Toilet trips could not be loaded.</b> Nothing is lost. Check the connection and press Retry. Every other tab works as normal.</span></div><button type="button" class="btn btn-outline btn-sm unlock-exempt" onclick="_tlRetry()">'+ic('refresh',15)+' Retry</button></div>';
  return top+_tlDayCard(c)+_tlWeekCard(c)+_tlGraphCard(c)+_tlLogCard(c);
}
function _tlRetry(){var cid=selectedClientId;_tlLoad(cid,true).then(function(ok){if(ok)_tlDraftRestore(cid);else toast('⚠ Still could not load the toilet trips. Please try again later.','error',5000);render();});render();}

// ── 1. Program notes (the shared notes list, like Behavior Notes; supervisors write, therapists read) ──
function _tlNotesCard(c){
  var sup=_tlCanSetup();
  var list=_noteFeed((c.toiletNotes||[]).map(function(n,k){return {n:n,i:k,btns:_noteBtns('tln',n,{cid:c.id})};}));
  var add=sup?_noteAddBox('tln-note-in','Add a program note for the team...','onclick="addToiletNote()"'):'';
  return '<div class="card sn-card tl-notes"><h2>'+ic('file-text',20)+' Program notes</h2><p class="tl-sub">'+(sup?'How this toilet program is run. The whole team reads these notes; therapists write what they see in the Remark on each trip.':'Read only. Write what you see in the Remark on each trip.')+'</p>'+add+list+'</div>';
}
function addToiletNote(){
  if(!_tlCanSetup()){toast('Only supervisors can add program notes.');return;}
  var el=document.getElementById('tln-note-in');var txt=el?el.value.trim():'';if(!txt){toast('Type a note first');return;}
  var c=_tlClient();if(!c)return;if(!c.toiletNotes)c.toiletNotes=[];
  c.toiletNotes.push({id:uid(),kind:_workKind(),date:_workDate(),authorId:currentUser.id,authorName:currentUser.name,text:txt});
  _noteSaved(sbSaveClient(c));_clearFieldDraft('tln-note-in');render();
}

// ── 3. Schedule (supervisor edits through the set-up pop-up; every change = a new dated entry) ──
function _tlSchedTxt(e){
  if(!e)return '';
  return 'Every '+(+e.interval||0)+' min'+(e.dayStart?' · first trip '+esc(e.dayStart):'')+' · check-in '+(e.checkin?'on':'off')+' · after an accident: '+(e.afterAcc==='restart'?'restart':'keep');
}
function _tlStLab(s){return {active:'Active',stopped:'Stopped',mastered:'Mastered'}[s||'active']||'Active';}
function _tlHistRows(c){
  var L=_tlSchedList(c);
  return L.map(function(e,i){var nx=L[i+1],until=!nx?'now':(nx.from>e.from?fmtDateShort(_tlAddDays(nx.from,-1)):'same day');
    return '<tr'+(!nx?' class="tl-cur"':'')+'><td>'+(e.status&&e.status!=='active'?'<b>'+_tlStLab(e.status)+'</b> · ':'')+_tlSchedTxt(e)+'<small>'+esc(_tlFirst(e.by))+'</small></td><td>'+fmtDateShort(e.from)+'</td><td>'+until+'</td></tr>';
  }).reverse().join('');
}
function _tlSchedCard(c){
  var cur=_tlSchedOn(c,_todayLocal());if(!cur)return '';
  var sup=_tlCanSetup();
  return '<div class="card tl-card tl-sched"><div class="tl-sh"><h2>'+ic('clock',20)+' Schedule</h2><span class="tl-sub">set by the supervisor</span></div>'
    +'<div class="tl-row"><span class="tl-pill">Every '+(+cur.interval||0)+' min</span><span class="tl-sub">since '+fmtDateShort(cur.from)+' · '+(cur.dayStart?'first trip of the day '+esc(cur.dayStart)+' (can be changed)':'first trip time is typed each day')+'</span>'
    +(sup?'<button type="button" class="btn btn-outline btn-sm no-print" onclick="_tlSchedOpen()">'+ic('pencil',15)+' Change schedule</button>':'')+'</div>'
    +'<div class="tl-row tl-sub">'+(cur.checkin?'Check-in at half the interval (time + Dry / Wet).':'No check-in.')+' After an accident: '+(cur.afterAcc==='restart'?'<b>restart</b>, the next trip = accident time + interval.':'<b>keep</b> the planned times, the child still goes at the next planned time.')+'</div>'
    +'<details class="tl-hist"><summary>Schedule history ('+_tlSchedList(c).length+')</summary><table class="tl-ht"><tr><th>Setting</th><th>From</th><th>Until</th></tr>'+_tlHistRows(c)+'</table></details></div>';
}
function _tlSchedOpen(){
  if(!_tlCanSetup())return;
  if(!requireActiveSession())return;
  var c=_tlClient();if(!c)return;var L=_tlSchedList(c);
  var prev=_tlSchedOn(c,_todayLocal())||L[L.length-1]||null;
  var v=prev||{interval:'',dayStart:'09:00',checkin:false,afterAcc:'keep'};   // v-FN: a new program starts with an EMPTY interval
  var today=_todayLocal(),wd=_workDate();
  modal('<div style="width:100%;max-width:460px" class="tl-sm-modal"><h3 style="margin-bottom:6px">'+ic('toilet-paper',20)+' Toilet training'+(prev?' schedule':'')+'</h3>'
    +'<p class="tl-sub" style="margin-bottom:10px">'+(prev?'Every change is saved with its start date, so the history stays visible.':'Saving switches the Toilet tab on for this child. No lesson card is made, so lessons and mastery rules are not touched.')+'</p>'
    +'<label style="font-size:.82rem">From<input id="tls-from" type="date" max="'+today+'" value="'+(wd>today?today:wd)+'"></label>'
    +'<label style="font-size:.82rem;margin-top:8px">Interval (minutes)<input id="tls-iv" type="number" min="5" max="480" step="5" placeholder="e.g. 30" value="'+(+v.interval||'')+'"></label>'
    +'<label style="font-size:.82rem;margin-top:8px">First trip of the day (optional)<input id="tls-ds" type="time" value="'+esc(v.dayStart==null?'09:00':v.dayStart)+'"></label><p class="tl-sub" style="margin:4px 0 0">A suggestion for the first planned time of each day. Clear it if the first trip is different every day: the therapist then types it. Every later trip = the last actual time + the interval.</p>'
    +'<label class="tl-chk"><input id="tls-ck" type="checkbox"'+(v.checkin?' checked':'')+'><span>Tick if this program has a check-in at half the interval (time + Dry / Wet).</span></label>'
    +'<label style="font-size:.82rem;margin-top:8px">After an accident<select id="tls-aa"><option value="keep"'+(v.afterAcc!=='restart'?' selected':'')+'>Keep the planned times: the child still goes at the next planned time</option><option value="restart"'+(v.afterAcc==='restart'?' selected':'')+'>Restart: next trip = accident time + interval</option></select></label>'
    +'<div style="display:flex;gap:8px;margin-top:14px"><button id="tls-save" class="btn btn-primary" onclick="_tlSchedSave()">Save</button><button class="btn btn-outline" onclick="closeModal()">Cancel</button></div></div>');
}
async function _tlSchedPut(c,e){
  if(!c.toiletSched||typeof c.toiletSched!=='object'||Array.isArray(c.toiletSched))c.toiletSched={};
  c.toiletSched[e.id]=e;
  var ok=false;try{ok=(await sbSaveClient(c))===true;}catch(x){ok=false;}
  if(!ok&&c.toiletSched)delete c.toiletSched[e.id];   // not saved: the screen stays as it was
  return ok;
}
async function _tlSchedSave(){
  if(!_tlCanSetup())return;
  if(!requireActiveSession())return;
  var c=_tlClient();if(!c)return;var L=_tlSchedList(c);var prev=_tlSchedOn(c,_todayLocal())||L[L.length-1]||null;
  var g=function(id){var el=document.getElementById(id);return el?el.value:'';};
  var from=g('tls-from'),iv=Math.round(+g('tls-iv')),ds=_tlTime(g('tls-ds'));
  var ck=!!(document.getElementById('tls-ck')||{}).checked,aa=g('tls-aa')==='restart'?'restart':'keep';
  if(!/^\d{4}-\d{2}-\d{2}$/.test(from)||from>_todayLocal()){toast('Choose a From date (today or earlier).','error');return;}
  if(!String(g('tls-iv')||'').trim()){toast('Type the interval in minutes (how often the child goes).','error');return;}
  if(!(iv>=5&&iv<=480)){toast('The interval must be 5 to 480 minutes.','error');return;}
  if(String(g('tls-ds')||'').trim()&&!ds){toast('Type the first trip time as HH:MM, or leave it empty.','error');return;}
  if(prev&&prev.from===from&&+prev.interval===iv&&(prev.dayStart||'')===ds&&!!prev.checkin===ck&&prev.afterAcc===aa){closeModal();return;} // nothing changed
  var e=_tlSchedNew(prev,{from:from,interval:iv,dayStart:ds,checkin:ck,afterAcc:aa,status:prev?(prev.status||'active'):'active'});
  var b=document.getElementById('tls-save');if(b)b.disabled=true;
  if(await _tlSchedPut(c,e)){closeModal();toast(prev?'Schedule saved ✓':'Toilet training is on ✓ The Toilet tab is now on this child.');render();return;}
  if(b)b.disabled=false;
  toast('⚠ Could not save the schedule. Nothing was changed. Please check your connection and try again.','error',6000);
}
// Active / Stopped / Mastered (each = a new dated entry with the same settings; nothing else is touched or removed)
function _tlStatusAsk(st){
  if(!_tlCanSetup())return;
  if(!requireActiveSession())return;
  var c=_tlClient();if(!c)return;var L=_tlSchedList(c);var prev=_tlSchedOn(c,_todayLocal())||L[L.length-1]||null;if(!prev)return;
  if((prev.status||'active')===st)return;
  var txt={active:'The Toilet tab shows again for everyone, with all trips, notes and the reinforcer list as they were.',
    stopped:'The Toilet tab disappears for everyone. Trips, Program notes, the toilet reinforcer list and the schedule history stay saved; Start again brings it all back.',
    mastered:'Marked Mastered today. The Toilet tab disappears; all toilet data stays saved until the routine 1:1 archive.'}[st];
  _tlAsk({active:'Start toilet training again?',stopped:'Stop toilet training?',mastered:'Mark toilet training Mastered?'}[st],txt,{active:'Start again',stopped:'Stop',mastered:'Mark Mastered'}[st],function(){_tlStatusSet(st);});
}
async function _tlStatusSet(st){
  if(!_tlCanSetup())return;
  var c=_tlClient();if(!c)return;var L=_tlSchedList(c);var prev=_tlSchedOn(c,_todayLocal())||L[L.length-1]||null;if(!prev)return;
  var ch={status:st,from:_workDate()>_todayLocal()?_todayLocal():_workDate()};
  if(st==='mastered'){ch.masteredDate=_workDate();ch.masteredKind=_workKind();}
  var e=_tlSchedNew(prev,ch);
  if(await _tlSchedPut(c,e)){closeModal();toast({active:'Toilet training is on again ✓',stopped:'Toilet training stopped ✓ Everything stays saved.',mastered:'Toilet training marked Mastered ✓'}[st]);render();return;}
  toast('⚠ Could not save. Nothing was changed. Please check your connection and try again.','error',6000);
}
// a small "are you sure?" pop-up (the function to run is kept in memory, never in the page)
function _tlAsk(title,text,btn,fn,danger){
  _tlAskFn=fn;
  modal('<div style="width:100%;max-width:440px"><h3 style="margin-bottom:8px">'+esc(title)+'</h3><p style="font-size:.86rem;color:var(--muted);margin-bottom:14px">'+esc(text)+'</p><div style="display:flex;gap:8px"><button class="btn '+(danger?'btn-danger':'btn-primary')+'" onclick="_tlAskGo()">'+esc(btn)+'</button><button class="btn btn-outline" onclick="_tlAskFn=null;closeModal()">Cancel</button></div></div>');
}
function _tlAskGo(){var f=_tlAskFn;_tlAskFn=null;closeModal();if(typeof f==='function')f();}

// ── Program Edit: "Toilet training" button (before it is set up) and the row (after) ──
function _tlPeBtn(){
  var c=_tlClient();if(!c||!_tlIsSup()||_tlSchedList(c).length)return '';
  return '<button class="btn btn-outline btn-sm no-print" onclick="_tlSchedOpen()">'+ic('toilet-paper',15)+' Toilet training</button>';
}
function _tlPeRow(){
  var c=_tlClient();if(!c)return '';var L=_tlSchedList(c);if(!L.length)return '';
  var cur=_tlSchedOn(c,_todayLocal())||L[L.length-1],st=cur.status||'active';
  var key={active:'active',stopped:'hold',mastered:'maint'}[st]||'active',lab=_tlStLab(st),icn={active:'player-play',stopped:'pause',mastered:'circle-check'}[st]||'player-play';
  var ctl=_tlIsSup()
    ?'<button type="button" class="lc-pill lc-p-'+key+' no-print" onclick="_tlPeSheet(\'status\')" title="Change status" aria-label="Status: '+lab+'. Tap to change">'+ic(icn,15)+'<span>'+lab+'</span>'+ic('chevron-down',14)+'</button><span class="print-only badge badge-gray">'+lab+'</span>'
      +'<button type="button" class="btn btn-outline btn-sm lc-edit no-print" onclick="_tlSchedOpen()">'+ic('pencil',15)+' Edit</button><button type="button" class="btn btn-outline btn-sm lc-more no-print" onclick="_tlPeSheet(\'more\')" title="More" aria-label="More">'+ic('dots',18)+'</button>'
    :'<span class="badge badge-gray">'+lab+'</span>';
  return '<div class="lesson-card tl-pe"><div class="tl-pe-s">'+ic('toilet-paper',20)+'<div class="tl-pe-t"><h3>Toilet training</h3><small>'+_tlSchedTxt(cur)+(st==='mastered'&&cur.masteredDate?' · mastered '+fmtDateShort(cur.masteredDate):'')+'</small></div><span class="lc-ctl">'+ctl+'</span></div></div>';
}
function _tlPeSheet(kind){
  if(!_tlIsSup())return;var c=_tlClient();if(!c)return;var L=_tlSchedList(c);if(!L.length)return;
  var cur=(_tlSchedOn(c,_todayLocal())||L[L.length-1]).status||'active';
  var host=document.getElementById('lc-sheet');if(!host){host=document.createElement('div');host.id='lc-sheet';document.body.appendChild(host);}
  var st=function(k,icn,lab,sub){var on=cur===k;return _lcRow(icn,lab,sub,on?'':"_lcClose();_tlStatusAsk('"+k+"')",on?'cur':'');};
  var body,sl;
  if(kind==='status'){sl='Change status';
    body=st('active','player-play',cur==='active'?'Active':'Start again','The Toilet tab shows for the team')+st('stopped','pause','Stopped','The tab disappears; everything stays saved')+st('mastered','circle-check','Mastered','Stamped today; the tab disappears; data stays until the 1:1 archive');}
  else{sl='More';
    body=(cur==='active'?_lcRow('arrow-right','Open the Toilet tab','Trips, notes and schedule',"_lcClose();setTab('toilet')"):'')+_lcRow('clock','Schedule history','Every change with its start date',"_lcClose();_tlHistShow()");}
  host.className='unlock-exempt on';
  host.innerHTML='<div class="pk-bk" onclick="_lcClose()"></div><div class="pk-pan" role="dialog" aria-label="Toilet training"><div class="pk-pt"><span>Toilet training</span><button type="button" class="pk-x" onclick="_lcClose()" aria-label="Close">'+ic('x',18)+'</button></div><div class="pk-sl">'+sl+'</div>'+body+'</div>';
}
function _tlHistShow(){var c=_tlClient();if(!c)return;modal('<div style="width:100%;max-width:560px"><h3 style="margin-bottom:10px">Toilet training · schedule history</h3><div style="max-height:60vh;overflow:auto"><table class="tl-ht"><tr><th>Setting</th><th>From</th><th>Until</th></tr>'+_tlHistRows(c)+'</table></div><div style="margin-top:12px"><button class="btn btn-outline" onclick="closeModal()">Close</button></div></div>');}

// ── 4. The day card (per DAY, not per session: every session that day shares the list) ──
function _tlDayCard(c){
  var cid=c.id,today=_todayLocal(),wd=_workDate(),live=_tlLiveOk();
  var date=_tlDayGet(cid)||(wd>today?today:wd);if(date>today)date=today;
  var day=_tlDay(cid,date),sch=_tlSchedOn(c,date)||_tlSchedOn(c,today)||{};
  var isWork=date===wd,staff=_tlStaff()&&!isViewOnly(),sup=_tlIsSup();
  var h='<div class="card tl-card tl-day"><div class="tl-dh"><h2>'+ic('toilet-paper',20)+' '+(date===today?'Today':'Day')+' · '+_tlDayLab(date)+'</h2>'
    +'<span class="tl-nav"><input type="date" class="unlock-exempt" aria-label="Show another day" max="'+today+'" value="'+date+'" onchange="_tlDayGo(this.value)">'
    +'<button type="button" class="tl-fc unlock-exempt" onclick="_tlRefresh()" title="Load the latest trips for this day">'+ic('refresh',14)+' Refresh</button>'
    +'<button type="button" class="tl-fc unlock-exempt" onclick="_tlAllOpen(true)">Open all</button><button type="button" class="tl-fc unlock-exempt" onclick="_tlAllOpen(false)">Close all</button></span></div>';
  // Next trip due (only on the session / today date)
  if(isWork){
    var nx=_tlNext(day,sch),open=null;day.forEach(function(t){if(t.kind!=='accident'&&!t.actual&&!t.result)open=t;});
    var due=(open&&open.planned)||nx.planned||'--:--',why;
    if(open&&open.planned)why='planned time of the open trip';
    else why=nx.from==='start'?(sch.dayStart?'first trip default':'first trip: type the planned time'):(nx.from==='accident'?'accident '+nx.base+' (restart)':'last actual '+nx.base)+(nx.from!=='start'&&sch.interval?' + '+sch.interval+' min':'');
    if(sch.afterAcc!=='restart'&&day.some(function(t){return t.kind==='accident';}))why+=' · an accident does not move the plan';
    if(nx.checkinDue&&!open)why+=' · check-in due '+nx.checkinDue;
    h+='<div class="tl-due"><div><small>Next trip due</small><div class="tl-t">'+esc(due)+'</div><small>'+esc(why)+'</small></div><div class="tl-dueb">'
      +(live?'<button type="button" class="btn btn-primary tl-big" onclick="_tlAddLive(\'trip\')">'+ic('plus',16)+' New trip</button><button type="button" class="btn tl-big tl-accb" onclick="_tlAddLive(\'accident\')">'+ic('plus',16)+' Accident</button>':'')
      +(staff?'<button type="button" class="btn btn-outline tl-big unlock-exempt" onclick="_tlAfterOpen()">'+ic('clock',16)+' Add after session</button>':'')+'</div></div>';
    if(staff&&!live)h+='<div class="tl-hint">'+(sup?'Therapists record trips live during their session (a supervisor can too, when running the session as therapist). You can add or fix entries with <b>Add after session</b>.':'No running 1:1 session, so <b>New trip</b> and <b>Accident</b> are off. Use <b>Add after session</b>: it needs no running session (today or up to 2 days back).')+'</div>';
  }else if(staff){
    h+='<div class="tl-due tl-due-past"><small>An earlier day: Next trip due is not shown.</small><div class="tl-dueb"><button type="button" class="btn btn-outline tl-big unlock-exempt" onclick="_tlAfterOpen()">'+ic('clock',16)+' Add after session</button></div></div>';
  }
  // unsaved entries (this day and other days)
  var dirty=_tlList(cid).filter(_tlDirty);
  if(dirty.length){
    var other={};dirty.forEach(function(t){if(t.date!==date)other[t.date]=1;});
    h+='<div class="tl-uw">'+ic('alert-triangle',16)+'<span><b>'+dirty.length+' entr'+(dirty.length===1?'y':'ies')+' not saved yet.</b> Press Save on each card marked "not saved".'
      +(Object.keys(other).length?' Also on: '+Object.keys(other).sort().map(function(d){return '<button type="button" class="tl-fc unlock-exempt" onclick="_tlDayGo(\''+d+'\')">'+fmtDateShort(d)+'</button>';}).join(' '):'')+'</span></div>';
  }
  // summary chips
  var s=_tlSum(day);
  h+='<div class="tl-sum"><span class="tl-c-S">S '+s.S+'</span><span class="tl-c-P">P '+s.P+'</span><span class="tl-c-Non">Non '+s.Non+'</span><span class="tl-c-A">A '+s.A+'</span>'
    +'<span class="tl-c-x">Success (S+P) '+(s.success==null?'-':s.success+'%')+' of '+s.trips+' trip'+(s.trips===1?'':'s')+(s.indep==null?'':' · independent (S) '+s.indep+'%')+'</span></div>';
  // cards
  var no=0;
  h+=day.length?day.map(function(t){if(t.kind!=='accident')no++;return _tlCardHtml(c,t,no,sch);}).join(''):'<p class="tl-empty">No trips on this day yet.</p>';
  h+='<div class="tl-cheat"><span><b>S</b> success (no prompt)</span><span><b>P</b> success with prompt</span><span><b>Non</b> not successful (sat, no void)</span><span><b>A</b> accident</span><span class="tl-sub">Success = S + P. An accident is its own entry and never replaces a planned trip.</span></div>';
  return h+'</div>';
}
function _tlDayGo(d){var today=_todayLocal();if(!/^\d{4}-\d{2}-\d{2}$/.test(String(d||'')))return;if(d>today)d=today;_tlDaySet(selectedClientId,d);render();}
function _tlRefresh(){
  var cid=selectedClientId,c=_tlClient(cid);if(!c)return;var today=_todayLocal(),wd=_workDate();var d=_tlDayGet(cid)||(wd>today?today:wd);
  _tlLoadDay(cid,d).then(function(ok){toast(ok?'Up to date ✓':'⚠ Could not refresh. Your entries on this screen are kept. Try again in a moment.',ok?'info':'error',ok?2000:5000);if(selectedTab==='toilet')render();});
}
function _tlAllOpen(v){var cid=selectedClientId,today=_todayLocal(),wd=_workDate();var d=_tlDayGet(cid)||(wd>today?today:wd);_tlDay(cid,d).forEach(function(t){_tlOpen[t.id]=v;});render();}

// one trip / accident card (folds; open = still waiting for its result, or not saved)
function _tlCardHtml(c,t,no,sch){
  var ed=_tlCanEdit(t),acc=t.kind==='accident',isNew=_tlIsNew(t),dirty=_tlDirty(t),busy=!!_tlBusy[t.id];
  var open=(t.id in _tlOpen)?_tlOpen[t.id]:(isNew||dirty||(acc?!t.accident:!(t.actual||t.result)));
  var showCk=!acc&&(!!(sch&&sch.checkin)||!!t.checkin||!!t.checkinResult);
  var nowOk=ed&&_tlLiveOk()&&t.date===_workDate();
  var I="'"+t.id+"'";
  var after=t.entryMode==='after'?'<span class="tl-tg">after session</span>':'';
  var rm=t.remark?'<span class="tl-rm">'+esc(t.remark)+'</span>':'';
  var uns='<span class="tl-uns">'+ic('alert-triangle',13)+' not saved</span>';
  var sum=acc
    ?'<span class="tl-no">Accident</span><span class="tl-rb tl-c-A">A</span><span class="tl-sm">'+esc(t.accident||'--:--')+(t.txName?' · '+esc(_tlFirst(t.txName)):'')+'</span>'+after+uns+rm
    :'<span class="tl-no">Trip '+no+'</span><span class="tl-sm">planned '+esc(t.planned||'--:--')+(t.actual?' · actual '+esc(t.actual):'')+'</span>'+(t.result?'<span class="tl-rb tl-c-'+esc(t.result)+'">'+esc(t.result)+'</span>':'<span class="tl-rb tl-c-o">open</span>')+(t.checkinResult?'<span class="tl-sm">'+(t.checkinResult==='wet'?'wet':'dry')+' at check-in</span>':'')+after+uns+rm;
  var meta='<div class="tl-hd">'
    +(acc?'<span class="tl-sub">Extra entry: the planned trips are not changed.</span>':'<span class="tl-sub">Planned '+((ed&&(_tlIsSup()||!t.planned||(t.plSelf&&_tlIsNew(t))))?'<input type="time" class="tl-pl" value="'+esc(t.planned||'')+'" onchange="_tlSet('+I+',\'planned\',this.value,1)" title="'+(_tlIsSup()?'A supervisor can move this planned time':'Type the planned time (only while it is empty)')+'">':'<b>'+esc(t.planned||'--:--')+'</b>')+'</span>'+(t.plannedMovedBy?'<span class="tl-tg">moved by '+esc(_tlFirst(t.plannedMovedBy))+'</span>':''))
    +(t.txName?'<span class="tl-sub">· '+esc(_tlFirst(t.txName))+'</span>':'')
    +(t.entryMode==='after'?'<span class="tl-tg">added after session'+(t.createdAt?' · '+esc(_tlStamp(t.createdAt)):'')+'</span>':'')
    +(t.editedAt?'<span class="tl-sub">(edited'+(t.editedBy?' by '+esc(_tlFirst(t.editedBy)):'')+')</span>':'')+'</div>';
  var fld=function(lab,f,v,now){return '<div class="tl-f"><label>'+lab+'</label><div class="tl-in"><input type="time" value="'+esc(v||'')+'" onchange="_tlSet('+I+',\''+f+'\',this.value)">'+(now?'<button type="button" class="tl-now" onclick="_tlSet('+I+',\''+f+'\',_tlNowHM(),1)">Now</button>':'')+'</div></div>';};
  var txt=function(lab,f,v,cls){return '<div class="tl-f '+(cls||'')+'"><label>'+lab+'</label><input type="text" maxlength="500" value="'+esc(v||'')+'" oninput="_tlSet('+I+',\''+f+'\',this.value)"></div>';};
  var ro=function(lab,v,cls){return '<div class="tl-f '+(cls||'')+'"><label>'+lab+'</label><div class="tl-v">'+(v?esc(v):'<span class="tl-sub">-</span>')+'</div></div>';};
  var body;
  if(ed){
    if(acc)body=fld('Accident time','accident',t.accident,nowOk)+'<div class="tl-f"><label>Result</label><button type="button" class="tl-res tl-c-A" disabled>A</button></div>'+txt('What happened before (antecedent)','antecedent',t.antecedent,'tl-w2')+txt('Remark','remark',t.remark,'tl-w2');
    else body=(showCk?fld('Check-in','checkin',t.checkin,nowOk)+'<div class="tl-f"><label>Check-in result</label><div class="tl-dw"><button type="button" class="'+(t.checkinResult==='dry'?'on dry':'')+'" onclick="_tlCk('+I+',\'dry\')">Dry</button><button type="button" class="'+(t.checkinResult==='wet'?'on wet':'')+'" onclick="_tlCk('+I+',\'wet\')">Wet</button></div></div>':'')
      +fld('Actual (at toilet)','actual',t.actual,nowOk)+'<div class="tl-f"><label>Result</label><button type="button" class="tl-res'+(t.result?' tl-c-'+esc(t.result):'')+'" onclick="_tlPkOpen('+I+')">'+(t.result?esc(t.result):'Choose')+'</button></div>'+txt('Remark','remark',t.remark,'tl-full');
    var act='<div class="tl-act">'+(_tlDupOk[t.id]?'<span class="tl-warn">Another entry that day has the same time. Check it is not the same one typed twice.</span>':'')
      +'<button type="button" class="btn btn-primary btn-sm" '+(busy?'disabled':'')+' onclick="_tlSave('+I+')">'+(busy?'Saving…':(_tlDupOk[t.id]?'Save anyway':'Save'))+'</button>'
      +((isNew||dirty)&&!busy?'<button type="button" class="btn btn-outline btn-sm" onclick="_tlDiscard('+I+')">'+(isNew?'Discard':'Undo changes')+'</button>':'')
      +(_tlCanDel(t)&&!busy?'<button type="button" class="btn btn-outline btn-sm tl-del" onclick="_tlDel('+I+')">'+ic('trash',14)+' Delete</button>':'')+'</div>';
    body='<div class="tl-grid">'+body+'</div>'+act;
  }else{
    if(acc)body=ro('Accident time',t.accident)+ro('What happened before',t.antecedent,'tl-w2')+ro('Remark',t.remark,'tl-full');
    else body=(showCk?ro('Check-in',t.checkin)+ro('Check-in result',t.checkinResult==='wet'?'Wet':t.checkinResult==='dry'?'Dry':''):'')+ro('Actual (at toilet)',t.actual)+ro('Result',t.result)+ro('Remark',t.remark,'tl-full');
    body='<div class="tl-grid">'+body+'</div>';
  }
  return '<details class="tl-trip'+(acc?' tl-acc':'')+(dirty?' tl-dirty':'')+(ed?' tl-free':'')+'" data-tl="'+t.id+'"'+(open?' open':'')+' ontoggle="_tlOpen[this.dataset.tl]=this.open"><summary>'+sum+'</summary>'+meta+body+'</details>';
}

// ── changing an entry on screen (memory + the copy on this device; the database only on Save) ──
function _tlSet(id,f,v,redraw){
  var t=_tlFind(id);if(!t||!_tlCanEdit(t))return;
  if(['planned','checkin','actual','accident'].indexOf(f)>=0){
    var raw=String(v==null?'':v).trim();v=_tlTime(raw);
    if(raw&&!v){toast('Type the time as HH:MM (for example 10:40).','error');render();return;}
    if(f==='planned'){if(t.kind==='accident'||v===t.planned)return;if(!_tlIsSup()){if(t.planned&&!(t.plSelf&&_tlIsNew(t)))return;t.plSelf=true;}else if(t.planned)t.plannedMovedBy=currentUser.name;}   // v-FI: anyone who may edit the trip can FILL an empty planned time (first trip, no first-trip default); only a supervisor MOVES one that is set
    delete _tlDupOk[id];
  }else if(f==='remark'||f==='antecedent'){v=String(v||'').slice(0,500);if(f==='antecedent'&&t.kind!=='accident')return;}
  else return;
  t[f]=v;_tlDraftSave(t.clientId);_tlMark(id);
  if(redraw)render();
}
function _tlCk(id,v){
  var t=_tlFind(id);if(!t||!_tlCanEdit(t)||t.kind==='accident')return;
  var nv=t.checkinResult===v?'':v;
  if(nv==='wet'&&!_tlTime(t.checkin)){
    if(_tlLiveOk()&&t.date===_workDate())t.checkin=_tlNowHM();
    else{toast('Type the check-in time first.','error');return;}
  }
  t.checkinResult=nv;
  var L=_tlRows[t.clientId]||(_tlRows[t.clientId]=[]);
  if(nv==='wet'&&!_tlWet[id]){
    // Wet at check-in = an accident entry at the check-in time (its own card, saved with its own Save)
    var a=_tlNew(t.clientId,t.date,'accident',t.entryMode);a.accident=t.checkin;a.remark='Wet at check-in';
    L.push(a);_tlWet[id]=a.id;_tlOpen[a.id]=true;
    toast('Wet at check-in: an accident entry was added. Check it and press Save on it too.','info',5000);
  }else if(nv!=='wet'&&_tlWet[id]){
    var aid=_tlWet[id],ac=L.find(function(x){return x.id===aid;});
    if(ac&&_tlIsNew(ac)&&ac.remark==='Wet at check-in'){_tlRows[t.clientId]=L.filter(function(x){return x.id!==aid;});}
    delete _tlWet[id];
  }
  _tlDraftSave(t.clientId);render();
}
function _tlPkOpen(id){
  var t=_tlFind(id);if(!t||!_tlCanEdit(t)||t.kind==='accident')return;_tlPkId=id;
  var host=document.getElementById('pk-sheet');if(!host){host=document.createElement('div');host.id='pk-sheet';document.body.appendChild(host);}
  var chip=function(v,cls){return '<button type="button" class="pk-chip '+cls+'" onclick="_tlPick(\''+v+'\')">'+v+'</button>';};
  host.className='unlock-exempt on';
  host.innerHTML='<div class="pk-bk" onclick="_tlPkClose()"></div><div class="pk-pan" role="dialog" aria-label="Result"><div class="pk-pt"><span>Toilet trip result</span><button type="button" class="pk-x" onclick="_tlPkClose()" aria-label="Close">'+ic('x',18)+'</button></div><div class="pk-sl">Result</div><div class="pk-sg c3">'+chip('S','bC')+chip('P','bP')+chip('Non','bNR')+'</div><button type="button" class="pk-chip clr" onclick="_tlPick(\'\')">Clear</button><div class="tl-pkk"><b>S</b> success (no prompt) · <b>P</b> success with prompt · <b>Non</b> sat, no void</div></div>';
}
function _tlPkClose(){var host=document.getElementById('pk-sheet');if(host){host.className='unlock-exempt';host.innerHTML='';}_tlPkId=null;}
function _tlPick(v){var id=_tlPkId;_tlPkClose();var t=_tlFind(id);if(!t||!_tlCanEdit(t))return;if(v&&_TL_RES.indexOf(v)<0)return;t.result=v;_tlDraftSave(t.clientId);render();}

// ── Live: + New trip / + Accident (needs the running 1:1 session; dated with the session date) ──
function _tlAddLive(kind){
  var c=_tlClient();if(!c)return;var date=_workDate();
  if(!_tlCanRecord('live',date)){toast('⚠ Start a 1:1 session first to record live. To type trips from your sheet, use Add after session.','error',5000);return;}
  var t=_tlNew(c.id,date,kind,'live');
  if(t.kind!=='accident')t.planned=_tlNext(_tlDay(c.id,date),_tlSchedOn(c,date)||{}).planned||'';
  (_tlRows[c.id]||(_tlRows[c.id]=[])).push(t);
  _tlDaySet(c.id,date);_tlOpen[t.id]=true;_tlDraftSave(c.id);render();
}

// ── Save ONE entry (true only when the database confirmed) ──
async function _tlSave(id){
  var t=_tlFind(id);if(!t||_tlBusy[id])return;
  if(!_tlCanEdit(t)){toast("You can't change this entry.",'error');return;}
  var cid=t.clientId,isNew=_tlIsNew(t),acc=t.kind==='accident',bad=function(m){toast(m,'error',5000);};
  if(isNew&&!_tlCanRecord(t.entryMode,t.date)){
    // a live entry whose session has ended is kept as "added after session" when that date is still allowed
    if(t.entryMode==='live'&&_tlCanRecord('after',t.date)){t.entryMode='after';toast('The session has ended, so this entry is saved as "added after session".','info',4000);}
    else return bad(t.entryMode==='live'?'⚠ This live entry needs a running 1:1 session.':'⚠ This date is outside what you can add (therapists: today or up to 2 days back).');
  }
  if(acc){if(!_tlTime(t.accident))return bad('Type the accident time (HH:MM).');}
  else{
    if(!_tlTime(t.actual)&&!_tlTime(t.checkin))return bad('Type the actual time at the toilet'+((t.checkin||t.checkinResult)?'':' (or the check-in time)')+'.');
    if(t.result&&!_tlTime(t.actual))return bad('A result needs the actual time at the toilet.');
    if(_tlTime(t.actual)&&!t.result)return bad('Choose the result: S, P or Non.');
    if(t.checkinResult&&!_tlTime(t.checkin))return bad('Dry / Wet needs the check-in time.');
  }
  var d=_tlDup(_tlDay(cid,t.date),t);
  if(d&&!_tlDupOk[id]){_tlDupOk[id]=true;_tlOpen[id]=true;render();return bad('This day already has an entry at '+(acc?t.accident:t.actual)+'. Check it is not the same one typed twice, then press Save anyway.');}
  if(!isNew){t.editedBy=currentUser.name;t.editedAt=new Date().toISOString();}
  t.setting='therapy';
  _tlBusy[id]=true;render();
  var ok=false;try{ok=await sbSaveTrip(t);}catch(e){ok=false;}
  _tlBusy[id]=false;_tlDraftSave(cid);
  if(!ok){toast('⚠ Could not save this entry. It is still here, marked "not saved". Check your connection and press Save again.','error',7000);if(selectedTab==='toilet')render();return;}
  delete _tlDupOk[id];if(!acc&&t.result)_tlOpen[id]=false;else if(acc)_tlOpen[id]=false;
  toast(isNew?(acc?'Accident saved ✓':'Trip saved ✓'):'Change saved ✓');
  if(selectedTab==='toilet')render();
  _tlLoadDay(cid,t.date).then(function(r){if(r&&selectedTab==='toilet'&&selectedClientId===cid)render();});
}
function _tlDiscard(id){
  var t=_tlFind(id);if(!t)return;var isNew=_tlIsNew(t);
  _tlAsk(isNew?'Discard this entry?':'Undo the changes?',isNew?'It was never saved, so it is removed from this screen.':'The entry goes back to how it was last saved.',isNew?'Discard':'Undo changes',function(){
    var cid=t.clientId,L=_tlRows[cid]||[];
    if(_tlIsNew(t))_tlRows[cid]=L.filter(function(x){return x.id!==id;});
    else{var b=_recBaseline[_tlBaseKey(t)];try{var r=rowToToilet(JSON.parse(b));_tlRows[cid]=L.map(function(x){return x.id===id?r:x;});}catch(e){}}
    Object.keys(_tlWet).forEach(function(k){if(k===id||_tlWet[k]===id)delete _tlWet[k];});
    delete _tlDupOk[id];_tlDraftSave(cid);render();
  });
}
function _tlDel(id){
  var t=_tlFind(id);if(!t||!_tlCanDel(t))return;
  var what=t.kind==='accident'?'accident at '+(t.accident||'--:--'):'trip, actual '+(t.actual||'--:--')+(t.result?', result '+t.result:'');
  _tlAsk('Delete this entry?',fmtDateShort(t.date)+': '+what+'. This cannot be undone.','Delete',async function(){
    if(!_tlCanDel(t))return;
    var ok=false;try{ok=await _tlDelete(t);}catch(e){ok=false;}
    if(!ok){toast('⚠ Could not delete. Nothing was changed. Please check your connection and try again.','error',6000);return;}
    _tlDraftSave(t.clientId);toast('Entry deleted ✓');render();
  },true);
}

// ── After session: type the times from the sheet (no running session needed). One panel, outside the page ──
function _tlAfterOpen(){
  var c=_tlClient();if(!c||!_tlStaff()||isViewOnly())return;
  var today=_todayLocal(),wd=_workDate();var d=_tlDayGet(c.id)||(wd>today?today:wd);if(!_tlCanRecord('after',d))d=today;
  _tlAF={cid:c.id,date:d,kind:'trip',planned:'',plT:false,checkin:'',ck:'',actual:'',result:'',antecedent:'',remark:'',dup:false,busy:false};
  _tlAFPlan();_tlAFDraw();
}
function _tlAFSch(){var c=_tlClient(_tlAF&&_tlAF.cid);return c?(_tlSchedOn(c,_tlAF.date)||_tlSchedOn(c,_todayLocal())||{}):{};}
function _tlAFPlan(){var a=_tlAF;if(!a||a.plT||a.kind!=='trip')return;a.planned=_tlPlanFor(_tlDay(a.cid,a.date),_tlAFSch(),a.actual,null)||'';}
function _tlAFClose(){var h=document.getElementById('tl-sheet');if(h){h.className='';h.innerHTML='';}_tlAF=null;}
function _tlAFDraw(){
  var a=_tlAF;if(!a)return;
  var host=document.getElementById('tl-sheet');if(!host){host=document.createElement('div');host.id='tl-sheet';document.body.appendChild(host);}
  var today=_todayLocal(),supAny=_tlIsSup()&&!_coverSupLimited(),acc=a.kind==='accident',ck=!acc&&!!_tlAFSch().checkin;
  var dctl=supAny?'<input type="date" max="'+today+'" value="'+a.date+'" onchange="_tlAFSet(\'date\',this.value,1)">'
    :'<select onchange="_tlAFSet(\'date\',this.value,1)">'+[0,1,2].map(function(n){var d=_tlAddDays(today,-n);return '<option value="'+d+'"'+(a.date===d?' selected':'')+'>'+_tlDayLab(d)+(n===0?' (today)':n===1?' (yesterday)':' (2 days back)')+'</option>';}).join('')+'</select>';
  var tm=function(lab,k){return '<div class="tl-f"><label>'+lab+'</label><input type="time" id="tlaf-'+k+'" value="'+esc(a[k]||'')+'" onchange="_tlAFSet(\''+k+'\',this.value)"></div>';};
  var seg=function(k,opts){return '<div class="tl-seg">'+opts.map(function(o){return '<button type="button" class="'+o[2]+(a[k]===o[0]?' on':'')+'" onclick="_tlAFSet(\''+k+'\',\''+o[0]+'\',1)">'+o[1]+'</button>';}).join('')+'</div>';};
  var h='<div class="pk-bk" onclick="_tlAFClose()"></div><div class="pk-pan tl-afp" role="dialog" aria-label="Add after session"><div class="pk-pt"><span>Add after session</span><button type="button" class="pk-x" onclick="_tlAFClose()" aria-label="Close">'+ic('x',18)+'</button></div>'
    +'<p class="tl-sub" style="margin-bottom:10px">'+(supAny?'Supervisor: any past date.':'Today or up to 2 days back.')+' No running session needed. Type the times from your sheet. The entry is tagged "added after session" with who typed it and when.</p>'
    +'<div class="tl-g2"><div class="tl-f"><label>Date</label>'+dctl+'</div><div class="tl-f"><label>What</label>'+seg('kind',[['trip','Trip',''],['accident','Accident','A']])+'</div>';
  if(!acc){
    h+=tm('Planned','planned')+(ck?tm('Check-in','checkin'):'<div></div>');
    if(ck)h+='<div class="tl-f tl-full"><label>Check-in result</label>'+seg('ck',[['dry','Dry','dry'],['wet','Wet','wet']])+'</div>';
    h+=tm('Actual (at toilet)','actual')+'<div class="tl-f"><label>Result</label>'+seg('result',[['S','S','S'],['P','P','P'],['Non','Non','Non']])+'</div>';
  }else{
    h+=tm('Accident time','actual')+'<div class="tl-f"><label>Result</label><div class="tl-seg"><button type="button" class="A on" disabled>A</button></div></div>'
      +'<div class="tl-f tl-full"><label>What happened before (antecedent)</label><input type="text" maxlength="500" value="'+esc(a.antecedent)+'" oninput="_tlAF&&(_tlAF.antecedent=this.value)"></div>';
  }
  h+='<div class="tl-f tl-full"><label>Remark</label><input type="text" maxlength="500" value="'+esc(a.remark)+'" oninput="_tlAF&&(_tlAF.remark=this.value)"></div></div>';
  if(!acc)h+='<p class="tl-sub" style="margin-top:6px">Planned is filled from the previous trip that day + the interval (or the first-trip time, if the supervisor set one; otherwise type it). Change it if your sheet says different.'+(ck&&a.ck==='wet'?' Wet at check-in also adds an accident entry at the check-in time.':'')+'</p>';
  if(a.dup)h+='<div class="tl-warn tl-wb">This day already has an entry at '+esc(a.actual)+'. Check it is not the same one typed twice, or press Save anyway.</div>';
  h+='<div class="tl-act"><button type="button" class="btn btn-outline" onclick="_tlAFClose()">Cancel</button><button type="button" class="btn btn-primary" '+(a.busy?'disabled':'')+' onclick="_tlAFSave()">'+(a.busy?'Saving…':(a.dup?'Save anyway':'Save'))+'</button></div></div>';
  host.className='unlock-exempt on';host.innerHTML=h;
}
function _tlAFSet(k,v,redraw){
  var a=_tlAF;if(!a)return;
  if(k==='date'){if(!/^\d{4}-\d{2}-\d{2}$/.test(String(v||'')))return;if(!_tlCanRecord('after',v)){toast('⚠ That date is outside what you can add.','error');_tlAFDraw();return;}a.date=v;}
  else if(k==='kind'){a.kind=v==='accident'?'accident':'trip';if(a.kind==='accident'){a.result='';a.ck='';}}
  else if(k==='planned'||k==='checkin'||k==='actual'){var raw=String(v||'').trim();v=_tlTime(raw);if(raw&&!v){toast('Type the time as HH:MM (for example 10:40).','error');}a[k]=v;if(k==='planned')a.plT=!!v;}
  else if(k==='ck'){a.ck=a.ck===v?'':v;}
  else if(k==='result'){if(_TL_RES.indexOf(v)<0)return;a.result=a.result===v?'':v;}
  else return;
  a.dup=false;
  if(k!=='planned'){var before=a.planned;_tlAFPlan();if(!redraw&&before!==a.planned){var el=document.getElementById('tlaf-planned');if(el)el.value=a.planned;}}
  if(redraw)_tlAFDraw();
}
async function _tlAFSave(){
  var a=_tlAF;if(!a||a.busy)return;var c=_tlClient(a.cid);if(!c)return;
  var acc=a.kind==='accident',bad=function(m){toast(m,'error',5000);};
  if(!_tlCanRecord('after',a.date))return bad('⚠ That date is outside what you can add (therapists: today or up to 2 days back, never a future date).');
  if(!_tlTime(a.actual))return bad(acc?'Type the accident time (HH:MM).':'Type the actual time at the toilet (HH:MM).');
  if(!acc&&!a.result)return bad('Choose the result: S, P or Non.');
  if(!acc&&a.ck&&!_tlTime(a.checkin))return bad('Dry / Wet needs the check-in time.');
  if(!a.dup&&_tlDup(_tlDay(a.cid,a.date),{id:'',kind:acc?'accident':'trip',actual:a.actual,accident:a.actual})){a.dup=true;_tlAFDraw();return;}
  var t=_tlNew(a.cid,a.date,acc?'accident':'trip','after');
  if(acc){t.accident=a.actual;t.antecedent=String(a.antecedent||'').slice(0,500);}
  else{t.planned=a.planned||_tlPlanFor(_tlDay(a.cid,a.date),_tlAFSch(),a.actual,null)||'';t.actual=a.actual;t.result=a.result;if(_tlAFSch().checkin){t.checkin=a.checkin;t.checkinResult=a.ck;}}
  t.remark=String(a.remark||'').slice(0,500);
  var wet=null;if(!acc&&t.checkinResult==='wet'&&t.checkin){wet=_tlNew(a.cid,a.date,'accident','after');wet.accident=t.checkin;wet.remark='Wet at check-in';}
  a.busy=true;_tlAFDraw();
  var ok=false;try{ok=await sbSaveTrip(t);}catch(e){ok=false;}
  var L=_tlRows[a.cid]||(_tlRows[a.cid]=[]);
  var _stay=_tlLiveOk()&&a.date!==_workDate();   // v-FN: live session running -> keep its day on screen after a catch-up entry
  if(!ok||!_stay)_tlDaySet(a.cid,a.date);
  if(!ok){
    // nothing lost: the entry goes into that day's list as "not saved" (with a copy on this device); press Save on it
    if(!L.some(function(x){return x.id===t.id;}))L.push(t);_tlOpen[t.id]=true;
    if(wet){L.push(wet);_tlOpen[wet.id]=true;}
    _tlDraftSave(a.cid);_tlAFClose();
    toast('⚠ Could not save. Nothing is lost: the entry is in the list for '+fmtDateShort(t.date)+', marked "not saved". Press Save on it when the connection is back.','error',8000);
    render();return;
  }
  var msg='Saved to '+fmtDateShort(t.date)+' ✓ (added after session)'+(_stay?'. Today stays on screen: use the date box to see that day.':'');
  if(wet){var ok2=false;try{ok2=await sbSaveTrip(wet);}catch(e){ok2=false;}
    if(!ok2){L.push(wet);_tlOpen[wet.id]=true;_tlDraftSave(a.cid);msg='Trip saved ✓ but the Wet-at-check-in accident is not saved yet: press Save on it.';}}
  _tlAFClose();toast(msg,msg.indexOf('not saved')<0?'info':'error',6000);render();
  _tlLoadDay(a.cid,t.date).then(function(r){if(r&&selectedTab==='toilet')render();});
}

// ── v-FG: Toilet tab, part 3 = SUMMARY + REMARK LOG (screen only: it READS the saved trips, writes nothing) ──
// The last 7 days = today and the 6 days before (Thailand date, _todayLocal()). Only SAVED entries are counted
// (an entry with an unsaved change on this device is left out until it is saved). Success = S + P of the trips with a
// result; independent = S only; an accident is counted apart. Trips come from _tlRows (the whole child is loaded
// when the tab opens), so no new database read is needed; Refresh re-reads the whole child (_tlLoad force).
var _tlLogF='all';   // Remark log filter: 'all' | 'A' (screen only)
function _tlWinDays(today){var o=[];for(var i=6;i>=0;i--)o.push(_tlAddDays(today,-i));return o;}
// Time-of-day bands by the clock time of the trip (actual) or the accident: morning before 11:00, lunch 11:00-13:59, afternoon from 14:00.
var _TL_BANDS=[{k:'morning',lab:'Morning',sub:'before 11:00'},{k:'lunch',lab:'Lunch',sub:'11:00 to 13:59'},{k:'afternoon',lab:'Afternoon',sub:'from 14:00'}];
function _tlBandOf(min){return min==null?'':(min<660?'morning':(min<840?'lunch':'afternoon'));}
// list = saved entries of ONE child. Returns {days:[{date,S,P,Non,A,trips,success,indep}], bands:{k:{S,P,Non,A,trips,success}}, acc, trips, noTime}
function _tlWeekData(list,today,marks){
  var days=_tlWinDays(today),by={},bands={},out={days:[],bands:bands,acc:0,trips:0,noTime:0};
  days.forEach(function(d){by[d]=[];});
  _TL_BANDS.forEach(function(b){bands[b.k]=[];});
  (list||[]).forEach(function(t){
    if(!by[t.date])return;
    by[t.date].push(t);
    var m=_tlMin(t.kind==='accident'?t.accident:t.actual),b=_tlBandOf(m);
    if(b)bands[b].push(t);
    else if(t.kind==='accident'||t.result==='S'||t.result==='P'||t.result==='Non')out.noTime++;
  });
  var _pm={};(marks||[]).forEach(function(m){_pm[m.date]=m;});   // v-FM: a day with a schedule change gets ph = the short text (days without one have no ph)
  days.forEach(function(d){var s=_tlSum(by[d]);s.date=d;if(_pm[d])s.ph=_pm[d].title;out.days.push(s);out.acc+=s.A;out.trips+=s.trips;});
  _TL_BANDS.forEach(function(b){bands[b.k]=_tlSum(bands[b.k]);});
  return out;
}
// the remark rows: every saved entry of the last 7 days with a remark, newest first. filter 'A' = accidents only.
function _tlLogRows(list,today,filter){
  var win={};_tlWinDays(today).forEach(function(d){win[d]=1;});
  var rows=(list||[]).filter(function(t){return win[t.date]&&String(t.remark||'').trim();});
  rows.sort(function(a,b){
    var ka=_tlFromMin(_tlMin(a.kind==='accident'?a.accident:(a.actual||a.checkin))||0),kb=_tlFromMin(_tlMin(b.kind==='accident'?b.accident:(b.actual||b.checkin))||0);
    return String(b.date).localeCompare(String(a.date))||kb.localeCompare(ka)||String(b.createdAt||'').localeCompare(String(a.createdAt||''))||String(b.id).localeCompare(String(a.id));
  });
  return filter==='A'?rows.filter(function(t){return t.kind==='accident';}):rows;
}
function _tlSavedList(cid){return _tlList(cid).filter(function(t){return !_tlDirty(t);});}
function _tlWkDay(d,today){var x=new Date(d+'T00:00:00');return ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][x.getDay()]+'<br>'+d.slice(8)+'.'+d.slice(5,7);}
function _tlWeekCard(c){
  var cid=c.id,today=_todayLocal(),all=_tlList(cid),saved=_tlSavedList(cid),W=_tlWeekData(saved,today,_tlPhaseMarks(c)),unsaved=all.length-saved.length;
  var bars=W.days.map(function(x){
    var has=x.success!=null,hS=has?x.success:0,hI=has&&x.success>0?Math.round(x.indep/x.success*100):0;
    var tip=has?('Success (S+P) '+x.success+'% of '+x.trips+' trip'+(x.trips===1?'':'s')+', independent (S) '+x.indep+'%'+(x.A?', accidents '+x.A:'')):(x.A?'No trips with a result, accidents '+x.A:'No trips');
    if(x.ph)tip+=' · Schedule changed: '+x.ph;
    return '<div class="tl-bc'+(x.date===today?' tl-bc-now':'')+(x.ph?' tl-bch':'')+'" title="'+esc(tip)+'">'+(x.ph?'<div class="tl-bph"></div>':'')+'<div class="tl-bv">'+(has?x.success+'%':'-')+'</div>'
      +'<div class="tl-bt"><div class="tl-bs'+(has?'':' tl-bs0')+'" style="height:'+hS+'%"><div class="tl-bi" style="height:'+hI+'%"></div></div></div>'
      +'<div class="tl-bl">'+_tlWkDay(x.date,today)+'</div>'
      +'<div class="tl-bn">'+(x.trips?x.trips+' trip'+(x.trips===1?'':'s'):'&nbsp;')+'</div><div class="tl-bn tl-bna">'+(x.A?x.A+' acc.':'&nbsp;')+'</div></div>';
  }).join('');
  var bd=_TL_BANDS.map(function(b){var s=W.bands[b.k];
    return '<div class="tl-bd"><b>'+b.lab+'</b><small>'+b.sub+'</small><span class="tl-bdv">'+(s.success==null?'-':s.success+'%')+'</span><small>'+(s.trips?s.trips+' trip'+(s.trips===1?'':'s'):'no trips')+(s.A?' · '+s.A+' accident'+(s.A===1?'':'s'):'')+'</small></div>';}).join('');
  return '<div class="card tl-card tl-wk"><div class="tl-dh"><h2>'+ic('chart-line',20)+' Last 7 days</h2><span class="tl-nav"><button type="button" class="tl-fc unlock-exempt" onclick="_tlWeekRefresh()" title="Load the latest trips for this child">'+ic('refresh',14)+' Refresh</button></span></div>'
    +'<div class="tl-sub" style="margin-bottom:6px">Success % (S + P) per day. The darker part is independent (S only). "-" = no trips with a result that day.</div>'
    +'<div class="tl-bars">'+bars+'</div>'
    +(W.days.some(function(x){return x.ph;})?'<div class="tl-sub tl-bphl"><b>Green dashed line</b> = the supervisor changed the schedule that day: '+W.days.filter(function(x){return x.ph;}).map(function(x){return esc(_tlDayLab(x.date))+' '+esc(x.ph);}).join(' · ')+'</div>':'')
    +'<div class="tl-sum" style="margin-top:10px"><span class="tl-c-A">Accidents this week: '+W.acc+'</span><span class="tl-c-x">'+W.trips+' trip'+(W.trips===1?'':'s')+' with a result</span></div>'
    +'<div class="tl-sh" style="margin:6px 0 4px"><b>By time of day</b><span class="tl-sub">success % (S + P), all 7 days together</span></div>'
    +'<div class="tl-bds">'+bd+'</div>'
    +(W.noTime?'<div class="tl-sub" style="margin-top:6px">'+W.noTime+' entr'+(W.noTime===1?'y has':'ies have')+' no clock time, so it is not in a time-of-day box.</div>':'')
    +(unsaved?'<div class="tl-sub" style="margin-top:6px">'+unsaved+' entr'+(unsaved===1?'y is':'ies are')+' not saved yet and not counted here.</div>':'')
    +'</div>';
}
// Re-read ALL trips of this child. Unlike _tlLoad(force) a failed read here changes nothing on screen (the tab is not
// swapped for the Retry card, unsaved entries stay); it only tells the person.
async function _tlReloadAll(cid){
  if(!cid)return false;
  try{
    var rows=await _sbFetchAll('toilet_trips','select=*&client_id=eq.'+encodeURIComponent(cid)+'&order=trip_date.asc,id.asc');
    if(rows===null)return false;
    _tlAdopt(cid,rows,null);return true;
  }catch(e){return false;}
}
function _tlWeekRefresh(){
  var cid=selectedClientId;if(!cid)return;
  _tlReloadAll(cid).then(function(ok){toast(ok?'Up to date ✓':'⚠ Could not refresh. What is on this screen is kept. Try again in a moment.',ok?'info':'error',ok?2000:5000);if(selectedTab==='toilet'&&selectedClientId===cid)render();});
}
function _tlLogSet(f){_tlLogF=(f==='A')?'A':'all';render();}
function _tlLogCard(c){
  var cid=c.id,today=_todayLocal(),saved=_tlSavedList(cid),rows=_tlLogRows(saved,today,'all'),nA=rows.filter(function(t){return t.kind==='accident';}).length;
  var shown=_tlLogF==='A'?rows.filter(function(t){return t.kind==='accident';}):rows;
  var chips='<div class="tl-chips unlock-exempt"><button type="button" class="tl-fc'+(_tlLogF==='all'?' on':'')+'" onclick="_tlLogSet(\'all\')">All '+rows.length+'</button><button type="button" class="tl-fc'+(_tlLogF==='A'?' on':'')+'" onclick="_tlLogSet(\'A\')">Accidents '+nA+'</button></div>';
  var list=shown.length?shown.map(function(t){
    var acc=t.kind==='accident',tm=acc?t.accident:(t.actual||t.checkin),res=acc?'A':t.result;
    return '<div class="tl-lg"><div class="tl-lw"><b>'+esc(fmtDateShort(t.date))+'</b>'+esc(tm||'--:--')+(t.txName?' · '+esc(_tlFirst(t.txName)):'')+'</div>'
      +'<span class="tl-rb '+(res?'tl-c-'+esc(res):'tl-c-o')+'">'+(res?esc(res):'open')+'</span>'
      +'<div class="tl-lt">'+esc(t.remark)+(acc&&t.antecedent?'<small>Before: '+esc(t.antecedent)+'</small>':'')+(t.entryMode==='after'?' <span class="tl-tg">after session</span>':'')+'</div></div>';
  }).join(''):'<p class="tl-empty">'+(_tlLogF==='A'?'No accident remarks in the last 7 days.':'No remarks in the last 7 days.')+'</p>';
  return '<div class="card tl-card tl-lgc"><div class="tl-dh"><h2>'+ic('message',20)+' Remark log · last 7 days</h2></div>'
    +'<div class="tl-sub" style="margin-bottom:8px">Every remark written on a trip or an accident, newest first. Older remarks stay in the day list (use the date box on the day card).</div>'
    +chips+'<div class="tl-lgb">'+list+'</div></div>';
}
try{document.addEventListener('keydown',function(e){if(e.key==='Escape'){if(_tlPkId)_tlPkClose();else if(_tlAF)_tlAFClose();}});}catch(e){}

// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// v-FK: Toilet training on the printed Day report / Finish & Preview (1:1 only, never School observation). Read-only.
// Printed: the schedule on that day, what the supervisor changed that day (with the setting before), that day's toilet
// Program notes and the toilet reinforcer list. NOT printed: trips, remarks, graphs (Songg, 15 Dec). The tick box is
// ticked by itself when the toilet program was changed that day; changes made while a supervisor runs a 1:1 session as
// therapist (kind 'session') count too, like every other Day report item (same KO rule as js/40).
// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
function _tlLocalDay(iso){try{var d=new Date(iso);if(!iso||isNaN(d))return '';return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2);}catch(e){return '';}}
function _tlPrintKO(type){return function(k){return !k||k==='session'||type==='all'||k===type;};}
function _tlPrintHas(c){return !!c&&_tlSchedList(c).length>0;}
// what changed on day D: schedule / status entries saved that day or starting that day, and Program notes dated that day
function _tlDayUpd(c,D,KO){
  KO=KO||function(){return true;};
  var sch=_tlSchedList(c).filter(function(e){return (e.from===D||_tlLocalDay(e.ts)===D)&&KO(e.kind);});
  var notes=((c&&c.toiletNotes)||[]).filter(function(n){return n&&n.date===D&&KO(n.kind);});
  return {sched:sch,notes:notes,any:(sch.length+notes.length)>0};
}
function _tlPrintAuto(c,D,type){return !!c&&type!=='school'&&_tlPrintHas(c)&&_tlDayUpd(c,D,_tlPrintKO(type)).any;}
function _tlReportSec(c,D,KO){
  var L=_tlSchedList(c);if(!L.length)return '';
  var U=_tlDayUpd(c,D,KO),cur=_tlSchedOn(c,D),h='';
  var line=function(e){return (e.status&&e.status!=='active'?'<strong>'+_tlStLab(e.status)+'</strong> · ':'')+_tlSchedTxt(e);};
  h+='<p><strong>Schedule</strong>'+(cur?' (since '+esc(fmtDateShort(cur.from))+'): '+line(cur):': not started on this day')+'</p>';
  if(U.sched.length){
    var first=U.sched[0],i=L.indexOf(first),before=i>0?L[i-1]:null;
    h+='<p style="color:#1a6f94"><strong>Updated this day</strong>'+(U.sched.length>1?' ('+U.sched.length+' changes)':'')+'</p>';
    if(before)h+='<p style="color:#6b7280">Before: '+line(before)+'</p>';
    else h+='<p style="color:#6b7280">Toilet training started.</p>';
  }
  h+=_tlReportGraph(c,D);   // v-FM
  if(U.notes.length)h+='<div class="lesson-title">Program notes</div><div class="ldet">'+U.notes.map(function(n){return '<div style="margin-bottom:6px">'+_drParas(n.text)+'</div>';}).join('')+'</div>';
  var rf=((c&&c.toiletReinforcers)||[]).filter(Boolean);
  if(rf.length)h+='<div class="lesson-title">Toilet reinforcers</div><ul>'+rf.map(function(r){return typeof r==='string'?'<li>'+esc(r)+'</li>':'<li>'+esc(r.name||'')+(r.type?' ('+esc(r.type)+')':'')+(r.note?' - '+esc(r.note):'')+'</li>';}).join('')+'</ul>';
  return '<div class="sec-title">Toilet training</div>'+h;
}

// v-FL: toilet changes made DURING a supervision visit count in the visit's "N changes" and the therapist bell banner.
// Snapshot at the visit start (js/30 snapshotClient) -> compare at Finish. A visit started on an older version has no
// snapshot part and is skipped (not miscounted), like School Shadow. Read-only.
function _tlSnap(c){
  return {sched:Object.keys((c&&c.toiletSched)||{}),notes:((c&&c.toiletNotes)||[]).map(function(n){return n&&n.id;}).filter(Boolean),
    rf:JSON.stringify(((c&&c.toiletReinforcers)||[]).filter(Boolean))};
}
function _tlSupChanges(snapT,c){
  if(!snapT||!c)return [];
  var out=[],had={},hn={};(snapT.sched||[]).forEach(function(k){had[k]=1;});(snapT.notes||[]).forEach(function(k){hn[k]=1;});
  _tlSchedList(c).forEach(function(e){if(!had[e.id])out.push({label:'Schedule'+(e.status&&e.status!=='active'?' ('+_tlStLab(e.status)+')':''),value:_tlSchedTxt(e).replace(/<[^>]*>/g,'')});});
  ((c.toiletNotes)||[]).forEach(function(n){if(n&&n.id&&!hn[n.id])out.push({label:'Program note',value:String(n.text||'')});});
  if(JSON.stringify(((c.toiletReinforcers)||[]).filter(Boolean))!==String(snapT.rf==null?'[]':snapT.rf))out.push({label:'Toilet reinforcer list',value:'changed'});
  return out;
}


// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// v-FM: success graph with phase lines (Songg, 19 Dec 2026). READ-ONLY: nothing here saves, merges or writes. The same graph is on the
// Toilet tab, in the printed Day report toilet section and in the offline archive viewer (its code is copied into that page as text by
// _arcChartJs in js/15, so everything from _tlAddDays to _tlGraphHtml below must only use functions listed there).
// One point per DAY = success % (S + P of the trips with a result, same as _tlSum) plus the independent % (S only); a day with no trip
// with a result has no point. Window = the last 4 weeks, or since toilet training started when that is shorter. A green dashed PHASE
// LINE on every day the supervisor changed the schedule (every entry of _tlSchedList except the very first one, which is the start,
// not a change), several changes on one day = one line with a combined label. There is NO automatic moving between schedules:
// every line is a dated entry the supervisor made through Change schedule / status.
// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// what changed from schedule entry prev to entry e, as short parts (prev empty = the first entry)
function _tlGraphLab(prev,e){
  var p=[],ps=prev?(prev.status||'active'):'active',es=e.status||'active';
  if(!prev)return ['Started'];
  if(ps!==es)p.push(es==='stopped'?'Stopped':es==='mastered'?'Mastered':'Started again');
  if((+prev.interval||0)!==(+e.interval||0))p.push('every '+(+e.interval||0)+' min');
  if(String(prev.dayStart||'')!==String(e.dayStart||''))p.push(e.dayStart?'first trip '+e.dayStart:'first trip typed daily');
  if(!!prev.checkin!==!!e.checkin)p.push('check-in '+(e.checkin?'on':'off'));
  if((prev.afterAcc==='restart')!==(e.afterAcc==='restart'))p.push('after accident: '+(e.afterAcc==='restart'?'restart':'keep'));
  return p;
}
// one mark per day with a schedule change: [{date, parts, title (all parts), label (1 or 2 lines for the graph)}], oldest first
function _tlPhaseMarks(c){
  var L=_tlSchedList(c),by={},out=[];
  L.forEach(function(e,i){
    if(!i)return;
    var parts=_tlGraphLab(L[i-1],e);if(!parts.length)parts=['Schedule updated'];
    var m=by[e.from];if(!m){m=by[e.from]={date:e.from,parts:[]};out.push(m);}
    parts.forEach(function(x){if(m.parts[m.parts.length-1]!==x)m.parts.push(x);});
  });
  out.forEach(function(m){
    m.title=m.parts.join(', ');
    m.label=(m.parts.length>2?[m.parts[0],m.parts[1]+' +'+(m.parts.length-2)+' more']:m.parts).join('\n');
  });
  return out;
}
// trips = SAVED trips of ONE child; end = last day of the window. Returns {cols (for _svgChart: points + phase columns), n (days with a point), start, end}
function _tlGraphCols(trips,c,end,days){
  var L=_tlSchedList(c),start=_tlAddDays(end,-((days||28)-1)),lo=L.length?L[0].from:'';
  (trips||[]).forEach(function(t){if(t&&t.date&&(!lo||t.date<lo))lo=t.date;});
  if(lo&&lo>start)start=lo;   // training started inside the window: the graph starts there
  if(start>end)start=end;     // a day before training started: an empty window, never one that runs backwards
  var by={},ev=[],n=0;
  (trips||[]).forEach(function(t){if(t&&t.date>=start&&t.date<=end)(by[t.date]=by[t.date]||[]).push(t);});
  Object.keys(by).sort().forEach(function(d){var s=_tlSum(by[d]);if(s.trips){ev.push({k:1,date:d,p:{date:d,y:s.success,y2:s.indep}});n++;}});
  _tlPhaseMarks(c).forEach(function(m){if(m.date>=start&&m.date<=end)ev.push({k:0,date:m.date,p:{brk:true,ph:true,label:m.label,title:m.title}});});
  ev.sort(function(a,b){return a.date<b.date?-1:a.date>b.date?1:a.k-b.k;});   // the line comes before that day's point: the change counts from that day
  return {cols:ev.map(function(x){return x.p;}),n:n,start:start,end:end};
}
// the graph + legend + one line of text (inline styles: it is used on the screen, on paper and in the archive file)
function _tlGraphHtml(trips,c,end,o){
  o=o||{};var days=o.days||28,G=_tlGraphCols(trips,c,end,days);
  var f=function(d){var q=String(d||'').split('-');return q.length<3?String(d||''):q[2]+'.'+q[1];};
  var sub='font-size:.78rem;color:#6b7280;margin:2px 0 0';
  if(!G.n)return '<p style="'+sub+'">No trips with a result between '+f(G.start)+' and '+f(G.end)+', so there is no graph yet.</p>';
  var sw=function(col,dash,dot){return '<svg width="26" height="10" viewBox="0 0 26 10" aria-hidden="true" style="vertical-align:middle;margin-right:4px"><line x1="1" y1="5" x2="25" y2="5" stroke="'+col+'" stroke-width="2"'+(dash?' stroke-dasharray="5,3"':'')+'/>'+(dot?'<circle cx="13" cy="5" r="3" fill="'+col+'" stroke="white" stroke-width="1"/>':'')+'</svg>';};
  var ch=_svgChart(G.cols,{min:0,max:100,ticks:[0,50,100],suffix:'%',color:'#1f8ec4',color2:'#1b4f6e',phFit:1,maxPts:o.maxPts||31,scroll:!!o.scroll,readable:!!o.readable});
  return '<div style="font-size:.78rem;color:#374151;display:flex;flex-wrap:wrap;gap:3px 14px;margin:2px 0 2px"><span>'+sw('#1f8ec4',0,1)+'Success % (S + P)</span><span>'+sw('#1b4f6e',0,1)+'Independent % (S only)</span><span>'+sw('#2f6b2c',1,0)+'Schedule changed</span></div>'
    +ch+'<p style="'+sub+'">'+f(G.start)+' to '+f(G.end)+' · '+G.n+' day'+(G.n===1?'':'s')+' with a point. A day with no trips with a result has no point. Success = S + P of the trips with a result.</p>';
}
// Toilet tab card (after Last 7 days). Only SAVED trips count, like the 7-day card.
function _tlGraphCard(c){
  var cid=c.id,all=_tlList(cid),saved=_tlSavedList(cid),unsaved=all.length-saved.length;
  return '<div class="card tl-card tl-gc"><div class="tl-dh"><h2>'+ic('chart-line',20)+' Success graph · last 4 weeks</h2></div>'
    +'<div class="tl-sub" style="margin-bottom:6px">One point per day. A green dashed line is a day the supervisor changed the schedule; it says what changed.</div>'
    +_tlGraphHtml(saved,c,_todayLocal(),{days:28,scroll:true,readable:true})
    +(unsaved?'<div class="tl-sub" style="margin-top:6px">'+unsaved+' entr'+(unsaved===1?'y is':'ies are')+' not saved yet and not counted here.</div>':'')
    +'</div>';
}
// printed Day report: the same graph ending on the report day. Trips are loaded per child (_tlEnsure runs before printing); if they are
// not loaded the page says so instead of drawing an empty graph.
function _tlReportGraph(c,D){
  var g;
  try{
    if(typeof _svgChart!=='function'||!_tlSchedOn(c,D))return '';   // no graph for a day before toilet training started
    if(!(_tlState[c.id]&&_tlState[c.id].loaded))g='<p style="color:#6b7280">The success graph is not shown: the toilet trips could not be loaded just now. Please check the connection and print again.</p>';
    else g=_tlGraphHtml(_tlSavedList(c.id),c,D,{days:28,maxPts:31});
  }catch(e){return '';}
  return '<div class="lesson-title">Success graph · last 4 weeks</div><div class="ldet">'+g+'</div>';
}
// make sure this child's trips are loaded before a report is built (never throws; false = could not load).
// A FIRST load here also puts back this person's unsaved trip copies from the device (_tlDraftRestore), exactly like the Toilet tab
// does: otherwise the tab (which only restores when IT loads) would skip them and the next edit would overwrite the device copy.
async function _tlEnsure(cid){
  try{
    if(!cid)return false;
    var was=!!(_tlState[cid]&&_tlState[cid].loaded),ok=!!(await _tlLoad(cid));
    if(ok&&!was)_tlDraftRestore(cid);
    return ok;
  }catch(e){return false;}
}
