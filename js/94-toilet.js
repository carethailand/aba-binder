// ── v-FE: Toilet tab, part 1 = DATA ONLY. Nothing is drawn on screen yet (the tab itself comes in the next release). ──
// What is saved where:
//  - one row per toilet TRIP or ACCIDENT in the table `toilet_trips` (same `staff only` lock as every table);
//  - the schedule history (interval, day start / end, check-in on / off, after-accident Keep / Restart, and the status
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
// dayStart 'HH:MM', dayEnd 'HH:MM', checkin true/false, afterAcc 'keep'|'restart', by, byId, ts, kind}.
// Every change (also Stop / Start again / Mastered) adds a NEW dated entry with all the settings, so the history stays.
function _tlSchedList(c){
  var m=(c&&c.toiletSched)||{};
  return Object.keys(m).map(function(k){return m[k];}).filter(function(e){return e&&typeof e==='object'&&e.from;})
    .sort(function(a,b){return String(a.from).localeCompare(String(b.from))||String(a.ts||'').localeCompare(String(b.ts||''));});
}
function _tlSchedOn(c,date){var cur=null;_tlSchedList(c).forEach(function(e){if(e.from<=date)cur=e;});return cur;}
function _tlStatus(c,date){var e=_tlSchedOn(c,date||_todayLocal());return e?(e.status||'active'):'';}
function _tlSchedNew(prev,changes){
  var keep=prev?{interval:prev.interval,dayStart:prev.dayStart,dayEnd:prev.dayEnd,checkin:!!prev.checkin,afterAcc:prev.afterAcc,status:prev.status}:{};
  var e=Object.assign({interval:60,dayStart:'09:00',dayEnd:'15:00',checkin:false,afterAcc:'keep',status:'active'},keep,changes||{});
  e.id='ts-'+uid();e.from=e.from||_workDate();e.by=(currentUser&&currentUser.name)||'';e.byId=(currentUser&&currentUser.id)||'';
  e.ts=new Date().toISOString();e.kind=_workKind();
  return e;
}

// ── day logic (pure: unit-tested) ──
// Next planned trip = last ACTUAL time + interval (sliding). After-accident rule 'restart': an accident LATER than that
// restarts the clock from the accident. Nothing done yet that day: the day start. Check-in due = half the interval after
// the same point (only when check-in is on). late = the planned time is after the day end.
function _tlNext(dayTrips,sch){
  sch=sch||{};var iv=+sch.interval||0,base=null,from='start';
  (dayTrips||[]).forEach(function(t){if(t.kind!=='accident'){var a=_tlMin(t.actual);if(a!=null&&(base==null||a>=base)){base=a;from='actual';}}});
  if(sch.afterAcc==='restart')(dayTrips||[]).forEach(function(t){if(t.kind==='accident'){var a=_tlMin(t.accident);if(a!=null&&(base==null||a>base)){base=a;from='accident';}}});
  if(base==null)return{planned:_tlTime(sch.dayStart),checkinDue:'',base:'',from:'start',late:false};
  if(!iv)return{planned:'',checkinDue:'',base:_tlFromMin(base),from:from,late:false};
  var end=_tlMin(sch.dayEnd);
  return{planned:_tlFromMin(base+iv),checkinDue:sch.checkin?_tlFromMin(base+Math.round(iv/2)):'',base:_tlFromMin(base),from:from,late:end!=null&&base+iv>end};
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
