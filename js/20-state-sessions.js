let DB={users:[],clients:[],lessons:[],bips:[],sessions:[],behaviors:[],abcData:[]};
let currentUser=null;
let currentView='clients';
let selectedClientId=null;
let graphMonth=''; // date filter: 'YYYY-MM' = that month only, '' = all
let selectedTab='checklist';
let adminSection='staff'; // admin sub-tab: 'staff' | 'cover' | 'data'
// ── Session-in-progress state (persisted in sessionStorage so it survives tab switches) ──
const SESS_KEY='aba_sess_'+location.pathname;
function getSessState(){try{return JSON.parse(sessionStorage.getItem(SESS_KEY))||{};}catch(e){return{};}}
function setSessState(o){sessionStorage.setItem(SESS_KEY,JSON.stringify(o));}
function clearSessState(){sessionStorage.removeItem(SESS_KEY);}
function updateSessState(key,val){const s=getSessState();s[key]=val;setSessState(s);}
// The date everything saved now belongs to: the visit/session in progress for THIS client, else today.
// (A supervisor may start a visit for an earlier clinic/overlap day — all notes and changes must land on that day.)
function _workDate(){try{var st=getActiveState();if(st&&st.started&&st.clientId===selectedClientId&&st.date)return st.date;}catch(e){}return _todayLocal();}
// Which supervision visit this save belongs to: 'clinic' / 'overlap' / 'school' during a visit for this client,
// 'session' during a therapist session, '' otherwise. The Day report uses it to split a Clinic visit from an Overlap visit on the same day.
function _workKind(){try{var sv=getSupState();if(sv&&sv.started&&sv.clientId===selectedClientId)return sv.supType||'overlap';var ss=getSessState();if(ss&&ss.started&&ss.clientId===selectedClientId)return 'session';}catch(e){}return '';}
function getActiveState(){
  const ss=getSessState();
  if(ss.started&&ss.clientId===selectedClientId)return ss;
  const sv=getSupState();
  if(sv.started&&sv.clientId===selectedClientId)return sv;
  return ss.started?ss:(sv.started?sv:{});
}
// v-DI: no automatic session hours. The Hours box starts empty and a session cannot START (or be saved)
// until real hours are typed: BIP rates (count / hours) and tally graphs divide by them.
function _hrsOk(v){var h=parseFloat(v);return (h>0&&h<=12)?Math.round(h*100)/100:0;}
function _hrsNeed(id,msg){
  toast(msg||'Type the session hours first (how long the session is)','error',6000);
  var el=document.getElementById(id);
  if(el){try{el.closest('.sb-cell').classList.add('sb-need');}catch(e){}try{el.focus();}catch(e){}}
}
// Hours changed in the bar of a running session: keep them (editable all session) and redo this session's BIP rates.
function _sessHrsChange(el){
  var h=_hrsOk(el&&el.value);
  if(!h){updateSessState('sessTime',null);_hrsNeed('ss-time','Type the session hours \u2014 you need them to save this session');return;}
  try{el.closest('.sb-cell').classList.remove('sb-need');}catch(e){}
  updateSessState('sessTime',h);
  if(typeof _bipRerateSession==='function')_bipRerateSession(h);
}
function startSession(){
  const t=_hrsOk((document.getElementById('pre-time')||{}).value);
  if(!t){_hrsNeed('pre-time');return;}
  hideUnsavedBanner();
  const d=(document.getElementById('pre-date')||{}).value||_todayLocal();
  const ty=(document.getElementById('pre-type')||{}).value||'overlap';
  const _set=(document.getElementById('ss-setting')||{}).value||'therapy';_ssViewDate='';_behViewCtx=null;setSessState({clientId:selectedClientId,date:d,sessTime:t,sessType:ty,setting:_set,started:true});selectedTab=_set==='shadow'?'schoolshadow':'session';
  render();setTimeout(function(){_brkAfterStart(d);},50);
}
function startSessionFromBar(){
  const t=_hrsOk((document.getElementById('ss-time')||{}).value);
  if(!t){_hrsNeed('ss-time','Type the session hours first, then press Start');return;}
  hideUnsavedBanner();
  const d=(document.getElementById('ss-date')||{}).value||_todayLocal();
  const ty=(document.getElementById('ss-type')||{}).value||'individual';
  const _set2=(document.getElementById('ss-setting')||{}).value||'therapy';_ssViewDate='';_behViewCtx=null;setSessState({clientId:selectedClientId,date:d,sessTime:t,sessType:ty,setting:_set2,started:true});selectedTab=_set2==='shadow'?'schoolshadow':'session';
  render();setTimeout(function(){_brkAfterStart(d);},50);
}
function confirmEndSession(_sw){
  var _es=getSessState();
  var _hEl=document.getElementById('ss-time');
  if(!_hrsOk(_hEl?_hEl.value:_es.sessTime)){_hrsNeed('ss-time','Type the session hours before End & Save');return;}
  if((_es.setting||'therapy')==='shadow'){
    // v-DB: the School Shadow boxes are read from the screen, so open the School Shadow tab first
    // (render() puts back this device's unsaved taps), then save them and wait for the database to confirm.
    if(selectedTab!=='schoolshadow'&&!_sw){setTab('schoolshadow');setTimeout(function(){confirmEndSession(true);},220);return;}
    _ssEndAndSave();return;
  }
  // If not on the Session tab, switch to it first so entered data (draft) is in the DOM before saving
  if(selectedTab!=='session'){setTab('session');setTimeout(confirmEndSession,220);return;}
  // Count targets with no data: v-DJ uses the same count as the coverage bar (_sessCoverage, js/80)
  const _cov=_sessCoverage();
  const unscored=_cov.total-_cov.done;
  if(unscored>0){
    modal('<div style="text-align:center;padding:10px">'
      +'<div style="font-size:2rem;margin-bottom:10px">⚠️</div>'
      +'<h3 style="margin-bottom:8px">End Session?</h3>'
      +'<p style="color:var(--muted);margin-bottom:16px"><strong>'+unscored+' of '+_cov.total+' target'+(_cov.total>1?'s':'')+' '+(unscored>1?'have':'has')+' no data</strong> entered yet.<br>You can still save — unscored targets will be left blank.</p>'
      +'<div style="display:flex;gap:8px;justify-content:center">'
      +'<button class="btn btn-danger" onclick="closeModal();saveSession()">End &amp; Save</button>'
      +'<button class="btn btn-outline" onclick="closeModal()">Keep Entering</button>'
      +'</div></div>');
  } else {
    saveSession();
  }
}
function confirmDiscard(){
  modal('<div style="text-align:center;padding:10px">'
    +'<div style="margin-bottom:10px;color:#d84a3a">'+ic('trash',32)+'</div>'
    +'<h3 style="margin-bottom:8px">Discard Session?</h3>'
    +'<p style="color:var(--muted);margin-bottom:16px">All data entered this session will be lost.<br><span style="font-size:.85em">BIP logs you already pressed <strong>Log</strong> on are kept.</span></p>'
    +'<div style="display:flex;gap:8px;justify-content:center">'
    +'<button class="btn btn-danger" onclick="closeModal();discardSession()">Yes, Discard</button>'
    +'<button class="btn btn-outline" onclick="closeModal()">Cancel</button>'
    +'</div></div>');
}
function discardSession(){
  hideUnsavedBanner();
  const _ss=getSessState();
  // v-DK: BIP logs that were Logged are kept, like the ones already sent: a waiting log still sends by itself.
  try{_ssClearShadowDraft();}catch(e){}
  if(_ss.clientId)_stimDraftClear(_ss.clientId);
  clearSessState();clearSessionDraft();render();
}

function _undoSessionFirstTrials(sess){
  // Remove first-trial data pushed onto targets when this session was originally saved
  DB.lessons.filter(l=>l.clientId===selectedClientId).forEach(function(lesson){
    lesson.sds.forEach(function(sd){
      sd.targets.forEach(function(tgt){
        if(tgt.firstTrialData){
          tgt.firstTrialData=tgt.firstTrialData.filter(function(ft){
            return !(ft.date===sess.date&&ft.txId===sess.txId);
          });
        }
      });
    });
  });
}

function _sessionPickerRows(sessions){
  // Returns HTML rows for session picker modal — most recent first
  return sessions.map(function(s,i){
    const lessons=(s.lessonData||[]).length;
    const setting=_sessIsSchool(s)?_icSetting(true,13)+' School Shadow':_icSetting(false,13)+' 1:1';
    const time=s.sessTime?s.sessTime+'h':'';
    return '<div style="display:flex;align-items:center;gap:10px;padding:10px 12px;border:1px solid var(--border);border-radius:8px;margin-bottom:8px;background:var(--card)">'
      +'<div style="flex:1">'
      +'<div style="font-weight:700;font-size:.92rem">'+fmtDateShort(s.date)+'</div>'
      +'<div style="font-size:.78rem;color:var(--muted);margin-top:2px">'+esc(s.txName||'Unknown TX')+' · '+setting+(time?' · '+time:'')+(lessons?' · '+lessons+' lesson'+(lessons!==1?'s':''):'')+'</div>'
      +'</div>'
      +'<button data-sidx="'+i+'" class="sess-pick-btn btn btn-sm btn-outline">Select</button>'
      +'</div>';
  }).join('');
}

// ── Edit-session helpers (outer scope) ────────────────────────────────────
// Build editable BIP behavior log rows for this session's date
// v-DK: Edit Session shows ONLY the BIP logs of this session's setting (1:1 or School Shadow) on its date;
// the other setting's logs are edited from their own tab (1:1 = Program Checklist, School = School Shadow tab).
function _sessIsSchool(s){return !!s&&(s.setting==='shadow'||s.setting==='school');}
function _seCtxTag(st){return _ctx(st)==='shadow'?'<span style="font-size:.68rem;font-weight:700;background:#fbeecb;color:#8a6410;border-radius:4px;padding:0 6px;margin-left:8px">'+ic('school',12)+' School</span>':'<span style="font-size:.68rem;font-weight:700;background:#e2f0f7;color:#234b63;border-radius:4px;padding:0 6px;margin-left:8px">'+ic('user',12)+' 1:1</span>';}
function buildBIPRows(sess){
  const bips=(DB.bips||[]).filter(function(b){return b.clientId===selectedClientId;});
  if(!bips.length)return'';
  const _sCtx=_ctx(sess.setting);
  const _allOnDate=(DB.behaviors||[]).filter(function(b){return b.clientId===selectedClientId&&b.date===sess.date;});
  const logsOnDate=_allOnDate.filter(function(b){return _ctx(b.setting)===_sCtx;});
  const _nOther=_allOnDate.length-logsOnDate.length;
  const _otherNote=_nOther?'<div style="font-size:.74rem;color:var(--muted);padding:0 10px 6px">'+_nOther+' '+(_sCtx==='shadow'?'1:1':'School Shadow')+' BIP log'+(_nOther>1?'s':'')+' on this date '+(_nOther>1?'are':'is')+' not shown here \u2014 '+(_sCtx==='shadow'?'edit 1:1 sessions from the Program Checklist.':'edit School days from the School Shadow tab.')+'</div>':'';
  const _hdr='<div style="font-weight:700;font-size:.88rem;margin:14px 0 6px;padding:6px 10px;background:#fdeae4;border-radius:6px;border-left:3px solid #d84a3a">'+ic('bell',14)+' Behavior (BIP) '+_seCtxTag(sess.setting)+'</div>';
  if(!logsOnDate.length)return _hdr+'<div style="font-size:.78rem;color:var(--muted);padding:0 10px 8px">No '+(_sCtx==='shadow'?'School Shadow':'1:1')+' BIP logs recorded on this date.</div>'+_otherNote+_seAddBipForm(sess);
  var _nSameDate=(DB.sessions||[]).filter(function(x){return x.clientId===selectedClientId&&x.date===sess.date&&_ctx(x.setting)===_sCtx;}).length;
  let html=_hdr+_otherNote;
  html+='<div style="font-size:.74rem;color:var(--muted);padding:0 10px 6px">Rate (per hour) is recalculated from this session’s time when you save.</div>';
  if(_nSameDate>1)html+='<div style="font-size:.76rem;color:#8a3a2e;background:#fdeae4;border-radius:6px;padding:6px 10px;margin:0 0 6px;border-left:3px solid #d84a3a">⚠ There is more than one session on this date. Only logs from this session (same therapist and context) will have their rate recalculated — others are left as they are.</div>';
  logsOnDate.forEach(function(log){
    const bip=bips.find(function(b){return b.id===log.bipId;});
    const bipName=bip?bip.name:log.bipId;
    const allMeas=bip?bipMeasList(bip):['frequency'];
    const hasFreq=allMeas.includes('frequency')||allMeas.includes('rate');
    const hasDur=allMeas.includes('duration');
    html+='<div style="padding:7px 10px;border-bottom:1px solid #eef1f4">'
      +'<div style="font-size:.82rem;font-weight:600;margin-bottom:6px">'+esc(bipName)
      +'<span style="font-size:.72rem;font-weight:400;color:var(--muted);margin-left:8px">'+esc(log.txName||'')+'</span>'+_seCtxTag(log.setting)
      +((log.rate!=null)?'<span style="font-size:.72rem;font-weight:400;color:#1a6f94;margin-left:8px">'+log.rate+'/hr</span>':'')
      +(((log.txId||'')!==(sess.txId||'')||(log.setting||'therapy')!==(sess.setting||'therapy'))?'<span style="font-size:.7rem;font-weight:400;color:#8a3a2e;margin-left:8px">· different session — rate unchanged</span>':'')+'</div>'
      +'<div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center">'
      +(hasFreq?'<label style="font-size:.8rem">Count <input type="number" class="se-bip-count" data-bid="'+log.id+'" min="0" style="width:65px;margin-left:4px" value="'+(log.count!=null?log.count:'')+'"></label>':'')
      +(hasDur?'<label style="font-size:.8rem">Duration <input type="text" class="se-bip-dur" data-bid="'+log.id+'" style="width:80px;margin-left:4px" placeholder="min or m:ss" value="'+(log.duration!=null?log.duration:'')+'"></label>':'')
      +'<label style="font-size:.8rem">Notes <input type="text" class="se-bip-notes" data-bid="'+log.id+'" style="width:160px;margin-left:4px" value="'+esc(log.notes||'')+'"></label>'
      +'<button class="btn btn-xs btn-danger" onclick="seDeleteBIPLog(\''+log.id+'\')">✕ Delete</button>'
      +'</div>'
      +'</div>';
  });
  return html+_seAddBipForm(sess);
}
function _seAddBipForm(sess){
  // v-DK: only the plans that show in this session's setting, so an added log always lands on a graph
  const sessDate=sess.date;const _sCtx=_ctx(sess.setting);
  const bips=(DB.bips||[]).filter(function(b){return b.clientId===selectedClientId&&bipAppears(b,_sCtx);});
  if(!bips.length)return'';
  const bipOpts=bips.map(function(b){return'<option value="'+b.id+'">'+esc(b.name)+'</option>';}).join('');
  const fns=(bips[0].functions&&bips[0].functions.length?bips[0].functions:['unknown']);
  const fnOpts=fns.map(function(f){return'<option value="'+f+'">'+esc(bipFnLabel(f))+'</option>';}).join('');
  return '<div style="margin-top:8px;padding:9px 10px;background:#f5f6f8;border:1px dashed var(--border);border-radius:8px">'
    +'<div style="font-size:.76rem;font-weight:700;color:var(--muted);margin-bottom:6px">+ Add a missed BIP entry</div>'
    +'<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">'
    +'<select id="se-add-bip" onchange="_seAddBipFuncUpdate()" style="font-size:.8rem">'+bipOpts+'</select>'
    +'<select id="se-add-func" style="font-size:.8rem">'+fnOpts+'</select>'
    +'<label style="font-size:.8rem">Count <input type="number" id="se-add-count" min="0" style="width:62px;margin-left:3px"></label>'
    +'<label style="font-size:.8rem">Duration <input type="text" id="se-add-dur" placeholder="min or m:ss" style="width:82px;margin-left:3px"></label>'
    +'<label style="font-size:.8rem">Notes <input type="text" id="se-add-notes" style="width:130px;margin-left:3px"></label>'
    +'<button class="btn btn-xs btn-green" onclick="seAddBIPLog(\''+sessDate+'\')">+ Add</button>'
    +'</div></div>';
}
function _seAddBipFuncUpdate(){
  const sel=document.getElementById('se-add-bip'); if(!sel)return;
  const bip=(DB.bips||[]).find(function(b){return b.id===sel.value;});
  const fns=(bip&&bip.functions&&bip.functions.length)?bip.functions:['unknown'];
  const fsel=document.getElementById('se-add-func');
  if(fsel)fsel.innerHTML=fns.map(function(f){return'<option value="'+f+'">'+esc(bipFnLabel(f))+'</option>';}).join('');
}
async function seAddBIPLog(sessDate){
  const bipSel=document.getElementById('se-add-bip'); if(!bipSel)return;
  const bip=(DB.bips||[]).find(function(b){return b.id===bipSel.value;}); if(!bip)return;
  const func=(document.getElementById('se-add-func')||{}).value||(bip.functions&&bip.functions[0])||'unknown';
  const cntEl=document.getElementById('se-add-count'),durEl=document.getElementById('se-add-dur'),notesEl=document.getElementById('se-add-notes');
  const count=(cntEl&&cntEl.value!=='')?parseInt(cntEl.value):null;
  let duration=null;
  if(durEl&&durEl.value.trim()){
    const raw=durEl.value.trim();const mss=raw.match(/^(\d+):(\d{1,2})$/),sec=raw.match(/^(\d+)s$/i);
    if(mss)duration=parseInt(mss[1])+parseInt(mss[2])/60;else if(sec)duration=parseInt(sec[1])/60;else duration=parseFloat(raw)||0;
    duration=Math.round(duration*100)/100;
  }
  const _c=(count!=null&&!isNaN(count))?count:null;
  if(_c==null&&duration==null){toast('Enter a count or duration','error');return;}
  const occ=(_c&&_c>0)?_c:1;
  const avgDuration=duration!=null?(duration>0?Math.round(duration/occ*100)/100:0):null;
  const _cont=document.getElementById('se-bip-section');
  const _sess=_cont?(DB.sessions||[]).find(function(s){return s.id===_cont.dataset.sessId;}):null;
  const setting=_sess?(_sess.setting||'therapy'):'therapy';
  // v-DK: a rate plan gets its rate now (count / this session's hours), whoever adds it; before, a missed entry had
  // no rate unless the session's own therapist pressed Save, so it never showed on the Rate graph.
  var _rate=null;
  if(_c!=null&&bipMeasList(bip).includes('rate')){
    var _stEl=document.querySelector('.se-sess-time');var _h=_hrsOk(_stEl&&_stEl.value)||(_sess?_hrsOk(_sess.sessTime):0);
    if(!_h){toast('Type the session hours first, so the rate per hour is right','error',6000);return;}
    _rate=Math.round(_c/_h*10)/10;
  }
  // v-DL: a missed entry belongs to the session it is added to (its therapist), so it is not marked "different session"
  // and its rate follows that session's hours; who added it is kept in the note when it was someone else.
  const _own=!_sess||!_sess.txId||_sess.txId===currentUser.id;
  const _nTxt=(notesEl&&notesEl.value.trim())||'';
  const entry={id:uid(),clientId:selectedClientId,bipId:bip.id,date:sessDate,function:func,count:_c,duration:duration,avgDuration:avgDuration,rate:_rate,notes:_own?_nTxt:(_nTxt+(_nTxt?' ':'')+'(added later by '+currentUser.name+')'),setting:setting,txId:_own?currentUser.id:_sess.txId,txName:_own?currentUser.name:(_sess.txName||currentUser.name)};
  const r=await sbUpsert('behaviors',_bipRow(entry));
  if(r===null){toast('⚠ Save failed — check connection','error',5000);return;}
  if(!DB.behaviors)DB.behaviors=[];
  DB.behaviors.push(entry);
  toast('BIP entry added ✓');
  if(_cont&&_sess)_cont.innerHTML=buildBIPRows(_sess);
}
async function seDeleteBIPLog(logId){
  if(!confirm('Delete this BIP log entry?'))return;
  const isSup=['supervisor','director'].includes(currentUser&&currentUser.role||'');
  if(!isSup){toast('Only supervisors can delete BIP logs.','error');return;}
  if(!(await _sbDel('behaviors',logId))){toast('⚠ Could not delete this BIP log. Nothing was changed — please check your connection and try again.','error',6000);return;}
  DB.behaviors=(DB.behaviors||[]).filter(function(b){return b.id!==logId;});
  const cont=document.getElementById('se-bip-section');
  if(cont){
    const sess=(DB.sessions||[]).find(function(s){return s.id===cont.dataset.sessId;});
    if(sess)cont.innerHTML=buildBIPRows(sess);
  }
  toast('BIP log deleted.','success');
}

// v-DK: kind 'school' = School Shadow sessions (School Shadow tab button); anything else = 1:1 sessions only
// (Program Checklist / Edit Last). Before v-DK one list mixed both and labelled School Shadow sessions as 1:1.
function editLastSession(kind){
  const _sch=kind==='school';
  const sessions=DB.sessions.filter(s=>s.clientId===selectedClientId&&s.sessType!=='maintenance'&&_sessIsSchool(s)===_sch).sort(function(a,b){return _sessCmp(b,a);}).slice(0,10);
  if(!sessions.length){toast(_sch?'No School Shadow sessions found.':'No 1:1 sessions found.','error');return;}
  if(sessions.length===1){
    _doEditSession(sessions[0]);
  } else {
    // Show picker modal — list recent sessions, let TX choose which to edit
    modal('<div>'
      +'<h3 style="margin-bottom:4px">'+ic('pencil',18)+' '+(_sch?'Edit a School day':'Edit a 1:1 Session')+'</h3>'
      +'<p style="font-size:.8rem;color:var(--muted);margin-bottom:14px">Select the session to edit. You can update individual values without losing any other data.</p>'
      +_sessionPickerRows(sessions)
      +'<div style="margin-top:12px;text-align:right"><button class="btn btn-outline" onclick="closeModal()">Cancel</button></div>'
      +'</div>');
    // Wire up select buttons
    setTimeout(function(){
      document.querySelectorAll('.sess-pick-btn').forEach(function(btn){
        btn.addEventListener('click',function(){
          const idx=parseInt(btn.dataset.sidx);
          closeModal();
          setTimeout(function(){_doEditSession(sessions[idx]);},80);
        });
      });
    },60);
  }
}

// v-DL: in Edit School day, the grid boxes / NET numbers are changed on the School Shadow tab (_ssGridEditGo, js/70)
function _seSchoolGridBlock(sess){
  var c=(DB.clients||[]).find(function(x){return x.id===sess.clientId;});var ss=(c&&c.schoolShadow)||{};
  var cl=(((ss.log||{})[sess.date])||{}).cells||{},dt=(((ss.netLog||{})[sess.date])||{}).data||{};
  var has=Object.keys(cl).some(function(k){return !!cl[k];})||Object.keys(dt).length>0;
  if(!has)return '<div style="font-size:.76rem;color:var(--muted);background:#f5f6f8;border-radius:6px;padding:6px 10px;margin-bottom:8px">No School grid boxes or NET numbers were saved for this day.</div>';
  var can=typeof _ssCanEditDay==='function'&&_ssCanEditDay(sess.date);
  return '<div style="background:#f0faed;border:1px solid #cfe9c9;border-radius:8px;padding:8px 12px;margin-bottom:10px;display:flex;align-items:center;gap:10px;flex-wrap:wrap"><div style="flex:1;min-width:180px;font-size:.8rem;color:#2f6b2c">\uD83C\uDFEB The School grid boxes and NET numbers are changed on the School Shadow tab.'+(can?' Save any changes in this window first.':' Only a supervisor or the therapist who recorded the day can change them.')+'</div>'+(can?'<button class="btn btn-sm btn-outline" onclick="_ssGridEditGo(\''+sess.date+'\')">'+ic('pencil',14)+' Edit grid &amp; NET</button>':'')+'</div>';
}
// the number of trials set on a target (used when a saved target has a first trial but no total yet)
function _seTrials(lid,tid){var l=DB.lessons.find(function(x){return x.id===lid;}),t=l&&(l.sds||[]).flatMap(function(x){return x.targets||[];}).find(function(x){return x.id===tid;});return (t&&parseInt(t.trialCount))||0;}
function _doEditSession(sess){
  // Non-destructive inline editor — shows session data in a modal, saves back via upsert
  const lessons=DB.lessons.filter(l=>l.clientId===selectedClientId).slice().sort((a,b)=>a.name.localeCompare(b.name));

  // Build editable rows per lesson
  function buildLessonRows(sess){
    return lessons.map(function(lesson){
      const ld=(sess.lessonData||[]).find(function(x){return x.lessonId===lesson.id;});
      if(!ld&&lesson.phase==='maintenance')return'';
      const _lid=lesson.id; // always use lesson.id as the data-lid key

      // Merge: saved targets + any active targets not yet recorded
      const savedTargets=ld?ld.targets||[]:[];
      const hasData=savedTargets.filter(t=>t.dataType!=='maintenance').length>0;
      const allActiveTargets=lesson.sds.flatMap(function(sd){
        return sd.targets.filter(function(t){return t.status!=='mastered'&&t.status!=='on_hold'&&!_isStimT(t);}).map(function(t){
          const saved=savedTargets.find(function(te){return te.targetId===t.id;});
          return saved||{targetId:t.id,targetName:t.name,sdId:sd.id,dataType:t.dataType,_missing:true};
        });
      });

      const targetRows=allActiveTargets.map(function(te){
        if(te.dataType==='maintenance')return'';
        const tName=te.targetName||te.targetId;
        const naChk='<label style="font-size:.78rem;color:var(--muted);display:flex;align-items:center;gap:4px"><input type="checkbox" class="se-na" data-lid="'+_lid+'" data-sid="'+te.sdId+'" data-tid="'+te.targetId+'"'+(te.na?' checked':'')+' onchange="seToggleNA(this)"> N/A</label>';
        let inputHtml='';
        if(te.na){
          inputHtml='<span style="font-size:.78rem;color:var(--muted);font-style:italic">marked N/A</span>';
        } else if(te.dataType==='percent'){
          inputHtml='<input type="number" class="se-cor" data-lid="'+_lid+'" data-tid="'+te.targetId+'" min="0" style="width:55px" placeholder="cor" value="'+(te.correct!=null?te.correct:'')+'">'
            +' / <input type="number" class="se-tot" data-lid="'+_lid+'" data-tid="'+te.targetId+'" min="0" style="width:55px" placeholder="tot" value="'+(te.total!=null?te.total:'')+'">'
            +'<span class="se-pct" style="margin-left:8px;font-weight:700;color:var(--primary);min-width:40px">'+(te.pct!=null?te.pct+'%':'')+'</span>';
        } else if(te.dataType==='rating'){
          const _rLesson=DB.lessons.find(l=>l.id===_lid);
          const _rs=_rsOf(_rLesson&&(_rLesson.sds||[]).flatMap(x=>x.targets||[]).find(x=>x.id===te.targetId));
          const _rv=[];for(let v=_rs.min;v<=_rs.max;v++)_rv.push(v);
          if(te.rating!=null&&_rv.indexOf(te.rating)<0)_rv.push(te.rating); // a saved value is always shown
          const opts=_rv.map(v=>'<option value="'+v+'"'+(te.rating===v?' selected':'')+'>'+v+'</option>').join('');
          inputHtml='<select class="se-rating" data-lid="'+_lid+'" data-tid="'+te.targetId+'"><option value="">—</option>'+opts+'</select>';
        } else if(te.dataType==='tally'){
          inputHtml='<input type="number" class="se-tally" data-lid="'+_lid+'" data-tid="'+te.targetId+'" min="0" style="width:70px" value="'+(te.count!=null?te.count:'')+'">';
        } else if(te.dataType==='checklist'){
          inputHtml=_seTrialPairs(_lid,te,tName);
        } else if(te.dataType==='ta'){
          const stepRows=(te.steps||[]).map(function(st,si){
            if(st.mastered&&st.result===undefined)return'<div style="font-size:.75rem;color:#4fa14a">✓ '+esc(st.step||'Step '+(si+1))+'</div>';
            // v-EF: the same pick pair as the Session screen (C / I / NR or a prompt code)
            return'<div style="font-size:.78rem;display:flex;align-items:center;gap:6px;margin:2px 0">'
              +'<span style="flex:1">'+esc(st.step||'Step '+(si+1))+'</span>'
              +_pkPair('e_ta_'+_lid+'_'+te.targetId+'_'+si,_pkVal(st.result,st.nr,st.pc),(si+1)+'. '+(st.step||'Step '+(si+1)))
              +'</div>';
          }).join('');
          inputHtml='<div style="margin-top:4px">'+stepRows+'</div>';
        }
        let ftHtml='';
        if(te.dataType==='percent'){
          ftHtml=_seTrialPairs(_lid,te,tName); // v-EF: first + last trial (before, a saved C showed as blank here and Save changes could drop it)
        } else if(te.dataType==='ta'){
          ftHtml='<label style="font-size:.75rem;margin-left:12px">1st trial: <select class="se-ft" data-lid="'+_lid+'" data-tid="'+te.targetId+'"><option value="">—</option><option value="+"'+(_pkVal(te.firstTrial)==='C'?' selected':'')+'>+</option><option value="P"'+(_pkVal(te.firstTrial)==='P'?' selected':'')+'>P</option><option value="-"'+(_pkVal(te.firstTrial)==='I'?' selected':'')+'>−</option></select></label>';
        }
        return'<div style="display:flex;align-items:flex-start;gap:8px;padding:5px 10px;border-bottom:1px solid #eef1f4;flex-wrap:wrap">'
          +'<div style="flex:1;min-width:120px;font-size:.83rem;font-weight:500">'+esc(tName)+(te._missing?'<span style="font-size:.7rem;color:#e6a71f;margin-left:6px">not recorded</span>':'')+'</div>'
          +'<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">'+inputHtml+ftHtml+'</div>'
          +naChk
          +'</div>';
      }).join('');

      const noteVal=(ld&&ld.note||'');
      const noteRow='<div style="padding:6px 10px 8px"><label style="font-size:.76rem;color:var(--muted)">Lesson note <input type="text" class="se-lnote" data-lid="'+_lid+'" style="font-size:.8rem;margin-left:6px;width:220px" value="'+esc(noteVal)+'"></label></div>';

      // Wrap in <details> — open if lesson has saved data
      const statusBadge=hasData
        ?'<span style="font-size:.7rem;background:#e2f2df;color:#4fa14a;border-radius:10px;padding:1px 8px;margin-left:8px">data recorded</span>'
        :'<span style="font-size:.7rem;background:#fbeecb;color:#8a6410;border-radius:10px;padding:1px 8px;margin-left:8px">not recorded</span>';
      return'<details style="border:1px solid #e6e9ee;border-radius:8px;margin-bottom:8px;overflow:hidden"'+(hasData?' open':'')+'>'
        +'<summary style="display:flex;align-items:center;gap:6px;cursor:pointer;padding:8px 12px;background:#f5f6f8;list-style:none;user-select:none">'
        +'<span style="font-size:.85rem">▶</span>'
        +'<span style="font-weight:700;font-size:.88rem;flex:1">'+esc(lesson.name)+'</span>'
        +'<span style="font-size:.74rem;color:var(--muted)">'+lesson.phase+'</span>'
        +statusBadge
        +'</summary>'
        +'<div>'+targetRows+noteRow+'</div>'
        +'</details>';
    }).join('');
  }

  const sessDate=fmtDateShort(sess.date);


  // buildBIPRows is defined as an outer function (before editLastSession)

  const notesRow='<div style="margin:10px 0"><label style="font-size:.85rem;font-weight:600">Session Notes</label><textarea class="se-sess-notes" rows="3" style="font-size:.83rem;margin-top:4px">'+esc(sess.notes||'')+'</textarea></div>';
  const pnRow=sess.setting==='school'?'<div style="margin:8px 0"><label style="font-size:.85rem;font-weight:600">Parent Note</label><textarea class="se-parent-note" rows="2" style="font-size:.83rem;margin-top:4px">'+esc(sess.parentNote||'')+'</textarea></div>':'';

  modal('<div style="max-height:75vh;overflow-y:auto">'
    +'<div style="display:flex;align-items:center;gap:8px;margin-bottom:10px">'
    +'<h3 style="flex:1;margin:0">'+ic('pencil',18)+' '+(_sessIsSchool(sess)?'Edit School day':'Edit 1:1 Session')+' — '+fmtDateShort(sessDate)+'</h3>'
    +'<span style="font-size:.78rem;color:var(--muted)">'+esc(sess.txName||'')+'</span>'
    +'</div>'
    +'<div style="background:#eef6fb;border:1px solid #b8dcef;border-radius:6px;padding:7px 12px;font-size:.8rem;color:#1a5276;margin-bottom:10px">'
    +ic('pencil',14)+' Edit individual values below. Only changed fields are updated — nothing is deleted.'
    +'</div>'
    +'<div style="display:flex;align-items:center;gap:8px;margin-bottom:12px"><label style="font-size:.85rem;font-weight:600">Session time (hrs)</label><input type="number" class="se-sess-time" step=".5" min=".5" max="12" value="'+(sess.sessTime||4)+'" style="width:70px"></div>'
    // v-DK: a School day shows hours, its School BIP logs and notes (lesson rows only for an OLD-style School session, setting 'school', that has lesson data)
    +((_sessIsSchool(sess)&&!(sess.setting==='school'&&_sessionHasData(sess)))?_seSchoolGridBlock(sess):buildLessonRows(sess))
    +'<div id="se-bip-section" data-sess-id="'+sess.id+'">'
    +buildBIPRows(sess)
    +'</div>'
    +notesRow+pnRow
    +'<div style="display:flex;gap:8px;margin-top:14px;justify-content:flex-end">'
    +'<button class="btn btn-primary" onclick="_saveEditedSession(\''+sess.id+'\')">'+ic('device-floppy',16)+' Save Changes</button>'
    +'<button class="btn btn-outline" onclick="closeModal()">Cancel</button>'
    +'</div>'
    +'</div>');

  // Live % recalc
  setTimeout(function(){
    document.querySelectorAll('.se-cor,.se-tot').forEach(function(el){
      el.addEventListener('input',function(){
        const lid=el.dataset.lid,tid=el.dataset.tid;
        const cor=parseFloat(document.querySelector('.se-cor[data-lid="'+lid+'"][data-tid="'+tid+'"]').value)||0;
        const tot=parseFloat(document.querySelector('.se-tot[data-lid="'+lid+'"][data-tid="'+tid+'"]').value)||0;
        const pctEl=el.closest('div').querySelector('.se-pct');
        if(pctEl)pctEl.textContent=tot>0?Math.round(cor/tot*100)+'%':'';
      });
    });
  },80);
}

// v-EF: first trial + last trial pairs inside the Edit session pop-up (same boxes and same pick sheet as the Session screen)
function _seTrialPairs(lid,te,tName){
  return '<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;font-size:.75rem">'
    +'<span>First trial '+_pkPair('e_ft_'+lid+'_'+te.targetId,_pkVal(te.firstTrial,te.firstNR,te.firstPrompt),tName+' \u00b7 first trial')+'</span>'
    +'<span>Last trial '+_pkPair('e_lt_'+lid+'_'+te.targetId,_pkVal(te.lastTrial,te.lastNR,te.lastPrompt),tName+' \u00b7 last trial')+'</span></div>';
}
function seToggleNA(cb){
  const row=cb.closest('div[style]');
  if(!row)return;
  const inputs=row.querySelectorAll('input:not([type=checkbox]),select,textarea');
  inputs.forEach(function(el){el.disabled=cb.checked;el.style.opacity=cb.checked?'.4':'1';});
}

async function _saveEditedSession(sessId){
  const sess=DB.sessions.find(function(s){return s.id===sessId;});
  if(!sess){toast('Session not found','error');return;}

  // Update notes
  const notesEl=document.querySelector('.se-sess-notes');
  if(notesEl)sess.notes=notesEl.value.trim();
  const pnEl=document.querySelector('.se-parent-note');
  if(pnEl)sess.parentNote=pnEl.value.trim();
  const stEl=document.querySelector('.se-sess-time');
  if(stEl&&stEl.value!==''){var _st=parseFloat(stEl.value);if(!isNaN(_st)&&_st>0)sess.sessTime=_st;}

  // Update lesson data
  if(!sess.lessonData)sess.lessonData=[];
  // Ensure every lesson that has DOM inputs is represented in lessonData
  DB.lessons.filter(l=>l.clientId===selectedClientId).forEach(function(lesson){
    let ld=sess.lessonData.find(function(x){return x.lessonId===lesson.id;});
    if(!ld){
      // Lesson wasn't in original session — create entry only if DOM has data
      const hasAnyInput=document.querySelector('.se-cor[data-lid="'+lesson.id+'"],.se-tally[data-lid="'+lesson.id+'"],.se-rating[data-lid="'+lesson.id+'"],.se-ta-step[data-lid="'+lesson.id+'"],.se-ft[data-lid="'+lesson.id+'"],.pk-pair[data-pk^="e_"][data-pk*="_'+lesson.id+'_"]');
      if(!hasAnyInput)return;
      ld={lessonId:lesson.id,lessonName:lesson.name,targets:[]};
      sess.lessonData.push(ld);
    }
    // Add any missing targets that now have data in DOM
    lesson.sds.forEach(function(sd){
      sd.targets.filter(t=>t.status!=='mastered'&&t.status!=='on_hold'&&!_isStimT(t)).forEach(function(t){
        if(ld.targets.find(function(te){return te.targetId===t.id;}))return; // already exists
        // Check if DOM has any value for this target
        const corEl=document.querySelector('.se-cor[data-lid="'+lesson.id+'"][data-tid="'+t.id+'"]');
        const talEl=document.querySelector('.se-tally[data-lid="'+lesson.id+'"][data-tid="'+t.id+'"]');
        const rEl=document.querySelector('.se-rating[data-lid="'+lesson.id+'"][data-tid="'+t.id+'"]');
        const ftEl=document.querySelector('.se-ft[data-lid="'+lesson.id+'"][data-tid="'+t.id+'"]');
        const taEl=document.querySelector('.se-ta-step[data-lid="'+lesson.id+'"][data-tid="'+t.id+'"]');
        const naEl=document.querySelector('.se-na[data-lid="'+lesson.id+'"][data-tid="'+t.id+'"]');
        const pkEl=_pkGet('e_ft_'+lesson.id+'_'+t.id)||_pkGet('e_lt_'+lesson.id+'_'+t.id)||document.querySelector('.pk-pair[data-pk^="e_ta_'+lesson.id+'_'+t.id+'_"]:not([data-pkv=""])'); // v-EF
        const hasValue=(corEl&&corEl.value!=='')||(talEl&&talEl.value!=='')||(rEl&&rEl.value!=='')||(ftEl&&ftEl.value!=='')||(taEl&&taEl.value!=='')||pkEl||(naEl&&naEl.checked);
        if(hasValue)ld.targets.push({targetId:t.id,targetName:t.name,sdId:sd.id,dataType:t.dataType});
      });
    });
  });
  (sess.lessonData||[]).forEach(function(ld){
    // lesson note
    const lnEl=document.querySelector('.se-lnote[data-lid="'+ld.lessonId+'"]');
    if(lnEl)ld.note=lnEl.value;
    // targets
    (ld.targets||[]).forEach(function(te){
      // NA checkbox
      const naEl=document.querySelector('.se-na[data-lid="'+ld.lessonId+'"][data-tid="'+te.targetId+'"]');
      if(naEl)te.na=naEl.checked;
      if(te.na)return;
      // percent
      if(te.dataType==='percent'){
        const corEl=document.querySelector('.se-cor[data-lid="'+ld.lessonId+'"][data-tid="'+te.targetId+'"]');
        const totEl=document.querySelector('.se-tot[data-lid="'+ld.lessonId+'"][data-tid="'+te.targetId+'"]');
        if(corEl&&corEl.value!==''){te.total=parseInt(totEl&&totEl.value)||te.total||_seTrials(ld.lessonId,te.targetId)||parseInt(corEl.value)||0;te.correct=Math.min(parseInt(corEl.value)||0,te.total);te.pct=te.total>0?Math.round(te.correct/te.total*100):null;}
      }
      // rating
      if(te.dataType==='rating'){
        const rEl=document.querySelector('.se-rating[data-lid="'+ld.lessonId+'"][data-tid="'+te.targetId+'"]');
        if(rEl&&rEl.value!==''&&parseInt(rEl.value)!==te.rating){ // changed on screen only; the percent always follows the rating
          te.rating=parseInt(rEl.value);
          const _rl=DB.lessons.find(function(l){return l.id===ld.lessonId;});
          te.pct=_rsPct(_rl&&(_rl.sds||[]).flatMap(function(x){return x.targets||[];}).find(function(x){return x.id===te.targetId;}),te.rating);
        }
      }
      // tally
      if(te.dataType==='tally'){
        const talEl=document.querySelector('.se-tally[data-lid="'+ld.lessonId+'"][data-tid="'+te.targetId+'"]');
        if(talEl&&talEl.value!=='')te.count=parseInt(talEl.value);
      }
      // TA steps (v-EF: one pick pair per step; C = '+', I / NR = '-' (NR also keeps nr:true), a prompt = 'P' + its code; empty = blank, no old field is removed unless the step is cleared)
      if(te.dataType==='ta'){
        let _stCh=false;
        document.querySelectorAll('.se-ta-step[data-lid="'+ld.lessonId+'"][data-tid="'+te.targetId+'"]').forEach(function(sel){
          const si=parseInt(sel.dataset.si);
          if(te.steps&&te.steps[si]&&!(te.steps[si].mastered&&te.steps[si].result===undefined))te.steps[si].result=sel.value;
        });
        (te.steps||[]).forEach(function(st,si){
          if(!st||(st.mastered&&st.result===undefined))return; // before the focus step a met step had no boxes
          const pe=document.getElementById('pk_e_ta_'+ld.lessonId+'_'+te.targetId+'_'+si);if(!pe)return;
          if(pe.getAttribute('data-pkv')===_pkVal(st.result,st.nr,st.pc))return; // untouched: the saved value stays exactly as it is
          const pk=_pkParse(pe.getAttribute('data-pkv'));
          st.result=pk.r==='C'?'+':pk.r==='I'?'-':pk.r==='P'?'P':'';
          if(pk.nr)st.nr=true;else delete st.nr;
          if(pk.pc)st.pc=pk.pc;else delete st.pc;
          _stCh=true;
        });
        if(_stCh){const _n=te.steps.length,_c=te.steps.filter(function(x){return x&&x.result==='+';}).length;if(te.steps.some(function(x){return x&&x.result;}))te.pct=Math.round(_c/_n*100);else delete te.pct;} // the percent follows the steps, only when a step was changed on screen
      }
      // first trial + last trial (percent, checklist): v-EF
      const _pkF=document.getElementById('pk_e_ft_'+ld.lessonId+'_'+te.targetId),_pkL=document.getElementById('pk_e_lt_'+ld.lessonId+'_'+te.targetId);
      if(_pkF&&_pkF.getAttribute('data-pkv')!==_pkVal(te.firstTrial,te.firstNR,te.firstPrompt)){ // changed on screen only
        const pk=_pkParse(_pkF.getAttribute('data-pkv'));
        te.firstTrial=pk.r||null;
        if(pk.nr)te.firstNR=true;else delete te.firstNR;
        if(pk.pc)te.firstPrompt=pk.pc;else delete te.firstPrompt;
      }
      if(_pkL&&_pkL.getAttribute('data-pkv')!==_pkVal(te.lastTrial,te.lastNR,te.lastPrompt)){
        const pk=_pkParse(_pkL.getAttribute('data-pkv'));
        if(pk.r){te.lastTrial=pk.r;if(pk.nr)te.lastNR=true;else delete te.lastNR;if(pk.pc)te.lastPrompt=pk.pc;else delete te.lastPrompt;}
        else{delete te.lastTrial;delete te.lastNR;delete te.lastPrompt;}
      }
      // first trial (percent, ta, checklist)
      const ftEl=document.querySelector('.se-ft[data-lid="'+ld.lessonId+'"][data-tid="'+te.targetId+'"]');
      if(ftEl&&ftEl.value!==undefined&&_pkVal(ftEl.value)!==_pkVal(te.firstTrial))te.firstTrial=ftEl.value||null; // v-EF: only when changed on screen (a saved C / I used to show blank here and Save changes blanked it)
    });
  });

  // Save BIP log edits
  document.querySelectorAll('.se-bip-count,.se-bip-dur,.se-bip-notes').forEach(function(el){
    const bid=el.dataset.bid;
    const log=(DB.behaviors||[]).find(function(b){return b.id===bid;});
    if(!log)return;
    if(el.classList.contains('se-bip-count')&&el.value!==''){log.count=parseInt(el.value)||0;}
    if(el.classList.contains('se-bip-dur')){
      const rawDur=el.value.trim();
      if(rawDur){
        const mss=rawDur.match(/^(\d+):(\d{1,2})$/);
        const sec=rawDur.match(/^(\d+)s$/i);
        if(mss)log.duration=parseInt(mss[1])+(parseInt(mss[2])/60);
        else if(sec)log.duration=parseInt(sec[1])/60;
        else log.duration=parseFloat(rawDur)||0;
        log.duration=Math.round(log.duration*100)/100;
      }
    }
    if(el.classList.contains('se-bip-notes'))log.notes=el.value;
    if(log.duration!=null){var _occ=(log.count&&log.count>0)?log.count:1;log.avgDuration=log.duration>0?Math.round(log.duration/_occ*100)/100:0;}
    // Rate = count / session-hours. Recompute from this session's (possibly edited) time,
    // but only for logs that belong to this session (same therapist + same context) so a
    // same-date log from a different session is never rescaled by mistake.
    if(log.count!=null&&(log.txId||'')===(sess.txId||'')&&(log.setting||'therapy')===(sess.setting||'therapy')){
      var _stH=parseFloat(sess.sessTime)||0;
      if(_stH>0)log.rate=Math.round(log.count/_stH*10)/10;
    }
    sbUpsert('behaviors',{id:log.id,client_id:log.clientId,bip_id:log.bipId,date:log.date,func:log.function,count:log.count!=null?log.count:null,duration:log.duration!=null?log.duration:null,avg_duration:log.avgDuration!=null?log.avgDuration:null,rate:log.rate!=null?log.rate:null,notes:JSON.stringify({text:log.notes||'',setting:log.setting||'therapy'}),tx_id:log.txId||null,tx_name:log.txName||null});
  });

  // Sync firstTrial values back onto target.firstTrialData in DB.lessons
  // so the session tab and graphs reflect edits immediately
  (sess.lessonData||[]).forEach(function(ld){
    const lesson=DB.lessons.find(function(l){return l.id===ld.lessonId;});
    if(!lesson)return;
    (ld.targets||[]).forEach(function(te){
      if(!te.firstTrial)return;
      lesson.sds.forEach(function(sd){
        const tgt=sd.targets.find(function(t){return t.id===te.targetId;});
        if(!tgt)return;
        if(!tgt.firstTrialData)tgt.firstTrialData=[];
        // Remove existing entry for this date+tx then re-add with new value
        tgt.firstTrialData=tgt.firstTrialData.filter(function(f){
          return !(f.date===sess.date&&f.txId===sess.txId);
        });
        const _fti={date:sess.date,result:te.firstTrial,txId:sess.txId,txName:sess.txName};
        if(te.firstNR)_fti.nr=true;if(te.firstPrompt)_fti.pc=te.firstPrompt; // v-EF
        tgt.firstTrialData.push(_fti);
        if(tgt.dataType==='checklist')checkFirstTrialCriteria(lesson,tgt);
      });
    });
  });
  // Save updated lessons to Supabase
  const editedLessonIds=new Set((sess.lessonData||[]).map(function(ld){return ld.lessonId;}));
  // only lessons this edit really changed, and only the change, on a fresh copy (js/10 sbSaveLesson)
  const _lesSaves=Promise.all(DB.lessons.filter(function(l){return editedLessonIds.has(l.id)&&_recBaseline['lessons:'+l.id]!==JSON.stringify(lessonToRow(l));}).map(function(l){return sbSaveLesson(l,{redraw:true});}));

  // Upsert — keep same id, just update fields
  const _rowToSave=sessionToRow(sess);
  const result=await sbSaveSession(_rowToSave);
  if(result===null){toast('⚠ Save failed — check connection','error',5000);return;}
  await _lesSaves; // before the redraw, so it shows the lesson as saved
  // Reload this client's sessions from Supabase so the graph reflects the edit
  // (guards against any in-memory vs. DB mismatch)
  const _freshSess=await _sbFetchAll('sessions','select=*&client_id=eq.'+encodeURIComponent(sess.clientId)+'&order=date.asc,id.asc'); // full history, no cap
  if(_freshSess&&Array.isArray(_freshSess)){
    DB.sessions=DB.sessions.filter(function(s){return s.clientId!==sess.clientId;}).concat(_freshSess.map(rowToSession));
  }
  closeModal();
  toast('Session updated ✓');
  render();
}

function _restoreEditSession(sess){
  // Legacy — kept for safety but no longer called by new flow
}

function deleteLastSession(){
  if(!['supervisor','director'].includes(currentUser.role)){toast('Only supervisors can delete a session.','error');return;}
  const sessions=DB.sessions.filter(s=>s.clientId===selectedClientId&&s.sessType!=='maintenance').sort(function(a,b){return _sessCmp(b,a);}).slice(0,10);
  if(!sessions.length){toast('No previous sessions found.','error');return;}
  if(sessions.length===1){
    _doDeleteSession(sessions[0]);
  } else {
    modal('<div>'
      +'<h3 style="margin-bottom:4px">'+ic('trash',18)+' Delete a Session</h3>'
      +'<p style="font-size:.8rem;color:var(--muted);margin-bottom:14px">Select the session to delete. <strong>This cannot be undone.</strong></p>'
      +_sessionPickerRows(sessions)
      +'<div style="margin-top:12px;text-align:right"><button class="btn btn-outline" onclick="closeModal()">Cancel</button></div>'
      +'</div>');
    setTimeout(function(){
      document.querySelectorAll('.sess-pick-btn').forEach(function(btn){
        btn.addEventListener('click',function(){
          const idx=parseInt(btn.dataset.sidx);
          closeModal();
          setTimeout(function(){_doDeleteSession(sessions[idx]);},80);
        });
      });
    },60);
  }
}

function _editSessById(id){var s=DB.sessions.find(function(x){return x.id===id;});if(s)_doEditSession(s);}
function _delSessById(id){var s=DB.sessions.find(function(x){return x.id===id;});if(s)_doDeleteSession(s);}
function _sessionHasData(sess){
  var ld=sess.lessonData||[];
  var hasLesson=ld.some(function(l){return (l.targets||[]).some(function(t){return t.pct!=null||t.rating!=null||t.count!=null||(t.firstTrial&&t.firstTrial!=='')||(t.lastTrial&&t.lastTrial!=='')||(t.steps&&t.steps.some(function(x){return x&&x.result;}))||t.na===true;});});
  var hasLnote=ld.some(function(l){return l.note&&(''+l.note).trim();});
  var hasNotes=(sess.notes&&(''+sess.notes).trim())||(sess.parentNote&&(''+sess.parentNote).trim());
  var _mB=function(b){return b.clientId===sess.clientId&&b.date===sess.date&&(b.txId||'')===(sess.txId||'')&&(b.setting||'therapy')===(sess.setting||'therapy');};
  var _mA=function(a){return a.clientId===sess.clientId&&a.date===sess.date&&(a.txId||'')===(sess.txId||'')&&(a.setting||'therapy')===(sess.setting||'therapy');};
  var hasBip=(DB.behaviors||[]).some(_mB);
  var hasAbc=(DB.abcData||[]).some(_mA);
  return !!(hasLesson||hasLnote||hasNotes||hasBip||hasAbc);
}
// v-DM: the deleting itself, shared by Delete session (1:1) and Delete School day. Returns null when the database
// did not confirm the session is gone (then nothing changed), else {nB,nA,left}.
async function _delSessCore(sess){
  // v-CI: the database must confirm the session is gone BEFORE anything changes on screen
  if(!(await _sbDel('sessions',sess.id)))return null;
  DB.sessions=DB.sessions.filter(function(s){return s.id!==sess.id;});
  _undoSessionFirstTrials(sess);
  // Scope ABC + BIP deletion to THIS session only (same date + therapist + context)
  // so a sibling session on the same date is never affected.
  var _mA=function(x){return x.clientId===sess.clientId&&x.date===sess.date&&(x.txId||'')===(sess.txId||'')&&(x.setting||'therapy')===(sess.setting||'therapy');};
  var _mB=function(x){return x.clientId===sess.clientId&&x.date===sess.date&&(x.txId||'')===(sess.txId||'')&&(x.setting||'therapy')===(sess.setting||'therapy');};
  var abcsToDelete=(DB.abcData||[]).filter(_mA);
  var behaviorsToDelete=(DB.behaviors||[]).filter(_mB);
  var _rA=await Promise.all(abcsToDelete.map(function(a){return _sbDel('abc_data',a.id);}));
  var _rB=await Promise.all(behaviorsToDelete.map(function(b){return _sbDel('behaviors',b.id);}));
  // only what the database confirmed is removed from the screen; anything else stays so it is not silently lost or duplicated
  var _gA={},_gB={},_left=0;
  abcsToDelete.forEach(function(a,i){if(_rA[i])_gA[a.id]=1;else _left++;});
  behaviorsToDelete.forEach(function(b,i){if(_rB[i])_gB[b.id]=1;else _left++;});
  DB.abcData=(DB.abcData||[]).filter(function(a){return !_gA[a.id];});
  DB.behaviors=(DB.behaviors||[]).filter(function(b){return !_gB[b.id];});
  var _nB=behaviorsToDelete.length-behaviorsToDelete.filter(function(b){return !_gB[b.id];}).length;
  var _nA=abcsToDelete.length-abcsToDelete.filter(function(a){return !_gA[a.id];}).length;
  return {nB:_nB,nA:_nA,left:_left};
}
async function _reallyDeleteSession(sess){
  if(!sess)return;
  var r=await _delSessCore(sess);
  if(!r){toast('⚠ Could not delete this session. Nothing was changed — please check your connection and try again.','error',6000);return;}
  var _nB=r.nB,_nA=r.nA,_left=r.left;
  window._pendingDelSess=null;
  closeModal();
  if(_left)toast('⚠ Session deleted, but '+_left+' linked BIP/ABC record(s) could not be removed and remain saved. Please tell your supervisor.','error',9000);
  else toast('Session deleted ✓'+(_nB?' ('+_nB+' BIP log'+(_nB>1?'s':'')+' removed)':'')+(_nA?' ('+_nA+' ABC removed)':''));
  render();
}
function _confirmDeleteSessionTyped(){
  var inp=document.getElementById('delsess-confirm');
  if(!inp||inp.value.trim().toUpperCase()!=='DELETE'){toast('Type DELETE to confirm.');return;}
  _reallyDeleteSession(window._pendingDelSess);
}
async function _doDeleteSession(sess){
  var _dRole=currentUser&&currentUser.role;
  var _dSup=['supervisor','director'].includes(_dRole);
  var _dOwn=['junior','senior'].includes(_dRole)&&(sess.txId||'')===((currentUser&&currentUser.id)||'');
  if(!_dSup&&!_dOwn){toast('You can only delete your own session.','error');return;}
  window._pendingDelSess=sess;
  var _info='Date: '+fmtDateShort(sess.date)+' \u00b7 '+esc(sess.txName||'')+(sess.setting==='shadow'?' \u00b7 School Shadow':'');
  if(!_sessionHasData(sess)){
    modal('<div style="max-width:420px"><h3 style="margin-bottom:6px">\ud83d\uddd1 Delete blank session?</h3>'
      +'<p style="font-size:.85rem;color:var(--muted);margin-bottom:4px">'+_info+'</p>'
      +'<p style="font-size:.83rem;margin-bottom:14px">This session has no recorded data \u2014 it will be removed.</p>'
      +'<div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn btn-outline" onclick="closeModal()">Cancel</button><button class="btn btn-danger" onclick="_reallyDeleteSession(window._pendingDelSess)">Delete</button></div></div>');
    return;
  }
  modal('<div style="max-width:450px"><h3 style="margin-bottom:6px;color:#a3392b">\ud83d\uddd1 Delete session with data</h3>'
    +'<p style="font-size:.85rem;color:var(--muted);margin-bottom:4px">'+_info+'</p>'
    +'<p style="font-size:.83rem;margin-bottom:10px">This session has recorded data. Deleting it also removes this session\u2019s BIP logs and ABC entries. <strong>This cannot be undone.</strong></p>'
    +'<label style="font-weight:600;font-size:.82rem;display:block;margin-bottom:4px">Type <strong>DELETE</strong> to confirm</label>'
    +'<input id="delsess-confirm" type="text" autocomplete="off" style="width:100%" placeholder="DELETE">'
    +'<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px"><button class="btn btn-outline" onclick="closeModal()">Cancel</button><button class="btn btn-danger" onclick="_confirmDeleteSessionTyped()">Delete</button></div></div>');
}

// ── Supervision state ──
const SUP_KEY='aba_sup_'+location.pathname;
