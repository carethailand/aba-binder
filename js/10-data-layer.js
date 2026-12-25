const SUPABASE_URL='https://uhilfrgfzluvowvffask.supabase.co';
const SUPABASE_KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVoaWxmcmdmemx1dm93dmZmYXNrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODA4NzgxODYsImV4cCI6MjA5NjQ1NDE4Nn0.cGFT0rHjLHRE9iXewjY8HZ1pVzI6nNq33lv6G0YoQ20';
const _supa=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{persistSession:true,autoRefreshToken:true,storageKey:'care_auth'}});
// Send the logged-in person's token (not just the public key) so the database can enforce staff-only access. Falls back to the public key when nobody is logged in.
async function _sbAuth(){try{const _s=await _supa.auth.getSession();const _t=_s&&_s.data&&_s.data.session&&_s.data.session.access_token;if(_t)return 'Bearer '+_t;}catch(e){}return 'Bearer '+SUPABASE_KEY;}
// Create a login for someone else WITHOUT switching this device's session to the new account.
var _supaSignup=null;
function _signUpNoSwitch(email,pw){if(!_supaSignup)_supaSignup=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false,storageKey:'care_auth_signup'}});return _supaSignup.auth.signUp({email:email,password:pw,options:{emailRedirectTo:null}});}
_supa.auth.onAuthStateChange((event,session)=>{
  if(event==='PASSWORD_RECOVERY'){
    setTimeout(showPasswordRecoveryModal,300);
  }
});
function showPasswordRecoveryModal(){
  modal('<div style="padding:8px">'
    +'<h3 style="margin-bottom:8px;display:flex;align-items:center;gap:6px">'+ic('key',18)+' Set New Password</h3>'
    +'<p style="font-size:.83rem;color:var(--muted);margin-bottom:14px">Enter your new password below.</p>'
    +'<label style="display:block;margin-bottom:8px">New Password<input id="rp-pw" type="password" style="display:block;width:100%;margin-top:4px" placeholder="min 6 chars"></label>'
    +'<label style="display:block;margin-bottom:14px">Confirm<input id="rp-pw2" type="password" style="display:block;width:100%;margin-top:4px"></label>'
    +'<div style="display:flex;gap:8px">'
    +'<button class="btn btn-green" onclick="confirmPasswordRecovery()">Save New Password</button>'
    +'</div></div>');
}
async function confirmPasswordRecovery(){
  const pw=document.getElementById('rp-pw').value;
  const pw2=document.getElementById('rp-pw2').value;
  if(!pw||pw.length<6){toast('Password must be at least 6 characters','error');return;}
  if(pw!==pw2){toast('Passwords do not match','error');return;}
  const {error}=await _supa.auth.updateUser({password:pw});
  if(error){toast('⚠ '+error.message,'error',5000);return;}
  await _supa.auth.signOut();
  closeModal();
  toast('Password updated — log in with your new password ✓','success',6000);
}

// Keepalive: ping Supabase once every 24h so the free-tier project never pauses
(function keepAlive(){
  const INTERVAL=24*60*60*1000;
  function ping(){
    fetch(SUPABASE_URL+'/rest/v1/users?limit=1',{
      headers:{'apikey':SUPABASE_KEY,'Authorization':'Bearer '+SUPABASE_KEY}
    }).catch(()=>{});
  }
  ping();
  setInterval(ping,INTERVAL);
})();

// ── Supabase REST helper ──
async function sbFetch(table,method='GET',body=null,params=''){
  const url=SUPABASE_URL+'/rest/v1/'+table+(params?'?'+params:'');
  const opts={method,headers:{'apikey':SUPABASE_KEY,'Authorization':await _sbAuth(),'Content-Type':'application/json',...((method==='POST'||method==='PATCH')?{'Prefer':'return=representation'}:{})}};
  if(body)opts.body=JSON.stringify(body);
  const r=await fetch(url,opts);
  if(!r.ok){console.error('sbFetch error',table,method,r.status);return null;} // v-CH: log status only, never the reply (it can echo record values)
  if(method==='DELETE'||r.status===204)return true;
  return r.json();
}
// opt (v-DK, optional): quiet = no toast (background re-sends); ignoreDup = add the row only if its id is not in
// the database yet, never change an existing row (re-sending a BIP log that may already have arrived).
async function sbUpsert(table,body,opt){
  opt=opt||{};
  const url=SUPABASE_URL+'/rest/v1/'+table;
  try{
    const r=await fetch(url,{method:'POST',headers:{'apikey':SUPABASE_KEY,'Authorization':await _sbAuth(),'Content-Type':'application/json','Prefer':(opt.ignoreDup?'resolution=ignore-duplicates':'resolution=merge-duplicates')+',return=representation'},body:JSON.stringify(body)});
    if(!r.ok){console.error('sbUpsert error',table,r.status);if(!opt.quiet)toast('⚠ Could not save just now. Please keep this page open, check your connection and try again.','error',6000);return null;}
    return r.json();
  }catch(e){console.error('sbUpsert fetch failed',table,e);if(!opt.quiet)toast('⚠ No connection — could not save. Please keep this page open and try again when you are back online.','error',6000);return null;}
}

// ── Map DB <-> Supabase ──
// ── DTT Teaching Hierarchy Steps ────────────────────────────────────────────
const DT_SUCCESSIVE=[
  'Massed Trials (Same SD, blocked)',
  'Expanded Trials (Interspersal, 80% target)',
  'Random Rotation (Mixed with known targets)',
  'Generalization (New people/settings/materials)'
];
const DT_SIMULTANEOUS=[
  'Massed Trials (Both SDs blocked)',
  'Alternating Blocks (AABB pattern)',
  'Random Rotation (Both SDs mixed)',
  'Fluency Building (Speed + accuracy)',
  'Generalization (New contexts)'
];

function clientToRow(c){return{id:c.id,name:c.name,dob:c.dob||null,diagnosis:c.diagnosis||null,supervisor:c.supervisor||null,notes:c.notes||[],reinforcers:c.reinforcers||[],sup_notif:(function(){var o=Object.assign({},c.supNotif||{});if(c.schoolInfo)o._schoolInfo=c.schoolInfo;if(c.schoolShadow)o._schoolShadow=c.schoolShadow;if(c.behaviorNotes&&c.behaviorNotes.length)o._behaviorNotes=c.behaviorNotes;if(c.driveLinks&&Object.keys(c.driveLinks).length)o._driveLinks=c.driveLinks;if(c.starred&&Object.keys(c.starred).length)o._starred=c.starred;if(c.commNotes&&c.commNotes.length)o._commNotes=c.commNotes;if(c.breaks&&Object.keys(c.breaks).length)o._breaks=c.breaks;if(c.toiletSched&&Object.keys(c.toiletSched).length)o._toiletSched=c.toiletSched;if(c.toiletNotes&&c.toiletNotes.length)o._toiletNotes=c.toiletNotes;if(c.toiletReinforcers&&c.toiletReinforcers.length)o._toiletReinforcers=c.toiletReinforcers;if(c.closed)o._closed=c.closed;return Object.keys(o).length?o:null;})()};}
function rowToClient(r){const _sn=r.sup_notif||null;const _si=_sn&&_sn._schoolInfo?_sn._schoolInfo:null;const _ssh=_sn&&_sn._schoolShadow?_sn._schoolShadow:null;const _bn=_sn&&_sn._behaviorNotes?_sn._behaviorNotes:[];const _dl=_sn&&_sn._driveLinks?_sn._driveLinks:{};const _st=_sn&&_sn._starred?_sn._starred:{};const _cn=_sn&&_sn._commNotes?_sn._commNotes:[];const _bk=_sn&&_sn._breaks&&typeof _sn._breaks==='object'?_sn._breaks:{};const _tls=_sn&&_sn._toiletSched&&typeof _sn._toiletSched==='object'&&!Array.isArray(_sn._toiletSched)?_sn._toiletSched:{};const _tln=_sn&&Array.isArray(_sn._toiletNotes)?_sn._toiletNotes:[];const _tlr=_sn&&Array.isArray(_sn._toiletReinforcers)?_sn._toiletReinforcers:[];const _supNotif=_sn&&(_sn.date||_sn.count)?Object.assign({date:_sn.date,count:_sn.count,supType:_sn.supType},_sn.toilet===true?{toilet:true}:{}):null;return{id:r.id,name:r.name,dob:r.dob||'',diagnosis:r.diagnosis||'',supervisor:r.supervisor||'',notes:r.notes||[],reinforcers:r.reinforcers||[],supNotif:_supNotif,schoolInfo:_si,schoolShadow:_ssh,behaviorNotes:_bn,driveLinks:_dl,starred:_st,commNotes:_cn,breaks:_bk,toiletSched:_tls,toiletNotes:_tln,toiletReinforcers:_tlr,closed:(_sn&&_sn._closed&&typeof _sn._closed==='object')?_sn._closed:null};}

function lessonToRow(l){return{id:l.id,client_id:l.clientId,name:l.name,teaching_style:l.teachingStyle||'DTT',phase:l.phase||'acquisition',purpose:l.purpose||null,maintenance_schedule:l.maintenanceSchedule||null,dt_step_index:l.dtStepIndex||0,mastery_rule:l.masteryRule||{pct:80,sessions:3,therapists:2},sds:l.sds||[],sup_notes:l.supNotes||[],...(Array.isArray(l.phaseLog)&&l.phaseLog.length?{phase_log:l.phaseLog}:{})};}
function rowToLesson(r){return{id:r.id,clientId:r.client_id,name:r.name,teachingStyle:r.teaching_style||'DTT',phase:r.phase||'acquisition',purpose:r.purpose||'',maintenanceSchedule:r.maintenance_schedule||'',dtStepIndex:r.dt_step_index||0,masteryRule:r.mastery_rule||{pct:80,sessions:3,therapists:2},sds:r.sds||[],supNotes:r.sup_notes||[],phaseLog:Array.isArray(r.phase_log)?r.phase_log:[]};}

// v-EX (BIP baseline -> Implement): sup_note also carries phase:'baseline' (a new plan before Implement) and impl:{date,by,byName,kind,at,note}.
// Both keys are written ONLY when set, so a plan without them (every plan made before v-EX = implemented) sends exactly the same text as before.
// v-FB: sup_note also carries the graph goal line goalValue (a number, 0 allowed) and goalDeadline (date text), again ONLY when set
// (there are no database columns for them; before v-FB they were lost on reload).
function bipToRow(b){return{id:b.id,client_id:b.clientId,name:b.name,measurement:b.measurement||null,measurements:b.measurements||[],functions:b.functions||[],description:b.description||null,antecedent:b.antecedent||null,competing:b.competing||null,replacement:b.replacement||null,teaching_strategy:b.teachingStrategy||null,consequence:b.consequence||null,extinction:b.extinction||null,safety:b.safety||null,goal:b.goal||null,baseline:b.baseline||null,sup_note:JSON.stringify((function(){var o={text:b.supNote||'',setting:b.setting||'therapy',modHistory:Array.isArray(b.modHistory)?b.modHistory:[],breaks:Array.isArray(b.breaks)?b.breaks:[],appearsIn:Array.isArray(b.appearsIn)?b.appearsIn:null};if(b.phase==='baseline')o.phase='baseline';if(b.impl&&typeof b.impl==='object'&&b.impl.date)o.impl=b.impl;var _gv=(b.goalValue!=null&&b.goalValue!=='')?Number(b.goalValue):NaN;if(isFinite(_gv))o.goalValue=_gv;if(b.goalDeadline&&typeof b.goalDeadline==='string')o.goalDeadline=b.goalDeadline;if(Array.isArray(b.edits)&&b.edits.length)o.edits=b.edits;return o;})()),created_date:b.createdDate||null};}
function rowToBIP(r){const fns=Array.isArray(r.functions)?r.functions:(typeof r.functions==='string'&&r.functions?r.functions.replace(/[{}]/g,'').split(',').map(s=>s.trim()).filter(Boolean):[]);const meas=Array.isArray(r.measurements)&&r.measurements.length?r.measurements:(r.measurement?[r.measurement]:['frequency']);let _supNote='',_bipSett='therapy',_modHist=[],_breaks=[],_appearsIn=null,_phase='',_impl=null,_gVal=null,_gDl='',_edits=[];try{if(r.sup_note){const _sn=typeof r.sup_note==='string'?JSON.parse(r.sup_note):r.sup_note;if(_sn&&typeof _sn==='object'&&'setting' in _sn){_supNote=_sn.text||'';_bipSett=_sn.setting||'therapy';_modHist=Array.isArray(_sn.modHistory)?_sn.modHistory:[];_breaks=Array.isArray(_sn.breaks)?_sn.breaks:[];_appearsIn=Array.isArray(_sn.appearsIn)?_sn.appearsIn:null;_phase=_sn.phase==='baseline'?'baseline':'';_impl=(_sn.impl&&typeof _sn.impl==='object'&&_sn.impl.date)?_sn.impl:null;if(typeof _sn.goalValue==='number'&&isFinite(_sn.goalValue))_gVal=_sn.goalValue;if(typeof _sn.goalDeadline==='string')_gDl=_sn.goalDeadline;if(Array.isArray(_sn.edits))_edits=_sn.edits;}else{_supNote=r.sup_note||'';}}}catch(e){_supNote=r.sup_note||'';}return{id:r.id,clientId:r.client_id,name:r.name,measurement:r.measurement||'frequency',measurements:meas,functions:fns,description:r.description||'',antecedent:r.antecedent||'',competing:r.competing||'',replacement:r.replacement||'',teachingStrategy:r.teaching_strategy||'',consequence:r.consequence||'',extinction:r.extinction||'',safety:r.safety||'',goal:r.goal||'',baseline:r.baseline||'',supNote:_supNote,createdDate:r.created_date||'',setting:_bipSett,modHistory:_modHist,breaks:_breaks,appearsIn:_appearsIn,phase:_phase,impl:_impl,goalValue:_gVal,goalDeadline:_gDl,edits:_edits};}

function sessionToRow(s){const _ld=s.lessonData||[];const _bd=s.bipData||[];const _ad=s.abcData||[];return{id:s.id,client_id:s.clientId,date:s.date,tx_id:s.txId||null,tx_name:s.txName||null,sess_time:s.sessTime||null,sess_type:s.sessType||'overlap',setting:s.setting||'therapy',parent_note:s.parentNote||null,notes:s.notes||null,lesson_data:_ld,bip_data:_bd,abc_data:_ad};}
function rowToSession(r){
  // lesson_data / bip_data / abc_data may come back as a string if column is text, not jsonb
  function _parseCol(v){if(!v)return[];if(Array.isArray(v))return v;try{const p=JSON.parse(v);return Array.isArray(p)?p:[];}catch(e){return[];}}
  const _ld=_parseCol(r.lesson_data);
  return{id:r.id,clientId:r.client_id,date:r.date,txId:r.tx_id||'',txName:r.tx_name||'',sessTime:r.sess_time||4,sessType:r.sess_type||'overlap',setting:r.setting||'therapy',parentNote:r.parent_note||'',notes:r.notes||'',createdAt:r.created_at||'',lessonData:_ld,bipData:_parseCol(r.bip_data),abcData:_parseCol(r.abc_data)};
}

function userToRow(u){
  return{id:u.id,name:u.name,email:u.email||null,auth_id:u.authId||null,
    username:u.username||null,role:u.role,assigned_clients:u.assignedClients||[],active:u.active!==false};
}
function rowToUser(r){
  const ac=Array.isArray(r.assigned_clients)?r.assigned_clients
    :(typeof r.assigned_clients==='string'&&r.assigned_clients
      ?r.assigned_clients.replace(/[{}]/g,'').split(',').map(s=>s.trim()).filter(Boolean):[]);
  return{id:r.id,name:r.name,email:r.email||null,authId:r.auth_id||null,
    username:r.username||null,password:r.password||null,
    role:r.role,assignedClients:ac,active:r.active!==false};
}

function abcToRow(a){
  return{id:a.id,client_id:a.clientId,date:a.date,tx_id:a.txId||null,tx_name:a.txName||null,
    setting:a.setting||'therapy',a_text:a.a||'',b_text:a.b||'',c_text:a.c||'',
    frequency:a.frequency!=null?a.frequency:null,duration:a.duration!=null?a.duration:null,
    narrative:a.narrative||''};
}
function rowToABC(r){
  return{id:r.id,clientId:r.client_id,date:r.date,txId:r.tx_id||'',txName:r.tx_name||'',
    setting:r.setting||'therapy',a:r.a_text||'',b:r.b_text||'',c:r.c_text||'',
    frequency:r.frequency,duration:r.duration,narrative:r.narrative||''};
}
function rowToBehavior(r){
  let notes='',setting='therapy';
  try{if(r.notes){const n=typeof r.notes==='string'?JSON.parse(r.notes):r.notes;
    if(n&&typeof n==='object'&&'text' in n){notes=n.text||'';setting=n.setting||'therapy';}
    else{notes=r.notes||'';}}
  }catch(e){notes=r.notes||'';}
  return{id:r.id,clientId:r.client_id,bipId:r.bip_id||'',date:r.date,
    function:r.func||'',count:r.count,duration:r.duration,
    avgDuration:r.avg_duration,rate:r.rate,notes,setting,
    txId:r.tx_id||'',txName:r.tx_name||''};
}
let _staleFlag=false;
function _showStaleBanner(){
  var el=document.getElementById('stale-banner');
  if(!el){el=document.createElement('div');el.id='stale-banner';el.className='no-print';el.style.cssText='background:#fff4d6;border-bottom:1px solid #f0d98f;color:#8a6410;padding:8px 14px;display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:.85rem';document.body.insertBefore(el,document.body.firstChild);}
  el.innerHTML=ic('refresh',14)+' <strong>This case was updated elsewhere</strong> since you opened it. Reload to avoid overwriting their changes. <span style="margin-left:auto;display:flex;gap:8px"><button class="btn btn-sm btn-primary" onclick="reloadClientData()">Reload now</button><button class="btn btn-sm btn-outline" onclick="_hideStaleBanner()">Dismiss</button></span>';
  el.style.display='flex';
}
function _hideStaleBanner(){_staleFlag=false;var el=document.getElementById('stale-banner');if(el)el.style.display='none';}
function _stableStr(o){return JSON.stringify(o,function(k,v){if(v&&typeof v==='object'&&!Array.isArray(v)){var s={};Object.keys(v).sort().forEach(function(kk){s[kk]=v[kk];});return s;}return v;});}
function _cliRowSig(r){try{var c=rowToClient(r);if(c.schoolShadow){var sh=c.schoolShadow;if(!sh.slots)sh.slots=[];if(!sh.grid)sh.grid={};if(!sh.targets)sh.targets=[];if(!sh.net)sh.net=[];if(!sh.log)sh.log={};if(!sh.netLog)sh.netLog={};if(!sh.notes)sh.notes=[];}return _stableStr(clientToRow(c));}catch(e){return '';}}
function _lesRowSig(r){try{var l=JSON.parse(JSON.stringify(rowToLesson(r)));(l.sds||[]).forEach(function(sd){(sd.targets||[]).forEach(function(t){delete t.firstTrialData;});});return _stableStr(lessonToRow(l));}catch(e){return '';}}
async function _checkFreshness(){
  try{
    if(!currentUser||currentView!=='client'||!selectedClientId)return;
    if(!Object.keys(_recBaseline).length)return;
    const cid=selectedClientId;
    const res=await Promise.all([
      sbFetch('clients','GET',null,'select=*&id=eq.'+cid),
      sbFetch('lessons','GET',null,'select=*&client_id=eq.'+cid)
    ]);
    const cRows=res[0],lRows=res[1];
    if(cRows===null||lRows===null)return;
    let stale=false;
    (cRows||[]).forEach(function(r){var b=_recBaseline['clients:'+r.id];if(b&&_cliRowSig(JSON.parse(b))!==_cliRowSig(r))stale=true;});
    const seen={};
    (lRows||[]).forEach(function(r){seen[r.id]=1;var b=_recBaseline['lessons:'+r.id];if(!b){stale=true;}else if(_lesRowSig(JSON.parse(b))!==_lesRowSig(r)){stale=true;}});
    (DB.lessons||[]).forEach(function(l){if(l.clientId===cid&&!seen[l.id]&&_recBaseline['lessons:'+l.id]!==undefined)stale=true;});
    if(stale&&!_staleFlag){_staleFlag=true;_showStaleBanner();}
  }catch(e){}
}
async function reloadClientData(){_hideStaleBanner();showSyncStatus&&showSyncStatus('loading');await loadFromSupabase();render();}
document.addEventListener('visibilitychange',function(){if(!document.hidden)_checkFreshness();});
setInterval(function(){if(!document.hidden)_checkFreshness();},45000);
// ════════════════════════════════════════════════
// PER-CLIENT LOADING (v-BD)
// Start-up loads only clients, lessons, BIPs and staff. Opening a client loads ALL of that client's
// sessions, behaviors and ABC (paged — no 500-row cap). The client screen shows "Loading…" until it is
// complete, so nothing can be recorded on half-loaded data.
// ════════════════════════════════════════════════
var _clientLoaded={},_clientLoading={},_clientLoadErr={};
function _clientLoadReset(){_clientLoaded={};_clientLoading={};_clientLoadErr={};if(typeof _tlReset==='function')_tlReset();}
// Fetch every row (1000 per page). Returns null if any page fails — callers must treat null as "not loaded".
async function _sbFetchAll(table,params){
  var out=[],from=0,size=1000;
  for(var guard=0;guard<500;guard++){
    var rows=await sbFetch(table,'GET',null,params+'&limit='+size+'&offset='+from);
    if(rows===null||!Array.isArray(rows))return null;
    out=out.concat(rows);
    if(rows.length<size)return out;
    from+=size;
  }
  return null;
}
async function _ensureClientLoaded(cid){
  if(!cid||_clientLoaded[cid]||_clientLoading[cid])return;
  _clientLoading[cid]=true;_clientLoadErr[cid]=false;
  try{
    var q='client_id=eq.'+encodeURIComponent(cid)+'&order=date.asc,id.asc';
    var res=await Promise.all([
      _sbFetchAll('sessions','select=*&'+q),
      _sbFetchAll('behaviors','select=*&'+q),
      _sbFetchAll('abc_data','select=*&'+q)
    ]);
    if(res[0]===null||res[1]===null||res[2]===null){_clientLoadErr[cid]=true;return;}
    // Merge: server rows replace this client's rows; anything only on this device (e.g. just saved) is kept
    var merge=function(arr,rows,conv){
      var got=rows.map(conv),ids={};got.forEach(function(x){ids[x.id]=1;});
      return (arr||[]).filter(function(x){return x.clientId!==cid||!ids[x.id];}).concat(got);
    };
    DB.sessions=merge(DB.sessions,res[0],rowToSession);
    DB.behaviors=merge(DB.behaviors,res[1],rowToBehavior);
    DB.abcData=merge(DB.abcData,res[2],rowToABC);
    // ABC rows are saved by flushSave when they differ from their baseline — baseline only the rows that came from the server
    var abcIds={};res[2].forEach(function(r){abcIds[r.id]=1;});
    DB.abcData.forEach(function(a){if(abcIds[a.id])_recBaseline['abc_data:'+a.id]=JSON.stringify(abcToRow(a));});
    // First-trial cache heal for this client (same as start-up used to do). Re-baseline ONLY lessons that had
    // no unsaved local edits, so a pending edit is never mistaken for "already saved".
    var cl=(DB.lessons||[]).filter(function(l){return l.clientId===cid;}),clean={};
    cl.forEach(function(l){clean[l.id]=_recBaseline['lessons:'+l.id]===JSON.stringify(lessonToRow(l));});
    try{reconcileFirstTrialData(cid);}catch(e){console.warn('FT reconcile failed',e);}
    cl.forEach(function(l){if(!clean[l.id])return;var k='lessons:'+l.id,js=JSON.stringify(lessonToRow(l));if(js!==_recBaseline[k])_lesHeal[l.id]={before:JSON.stringify(_lesBase(l.id)),after:js};_recBaseline[k]=js;});
    _clientLoaded[cid]=true;
  }catch(e){console.error('client load failed',e);_clientLoadErr[cid]=true;}
  finally{
    _clientLoading[cid]=false;
    if(currentView==='client'&&selectedClientId===cid){try{_backtrackFirstTrial();}catch(e){}render();}
  }
}
function _retryClientLoad(){var cid=selectedClientId;if(!cid)return;_clientLoadErr[cid]=false;render();}
function _clientLoadingHtml(){
  var c=DB.clients.find(function(x){return x.id===selectedClientId;})||{};
  var err=!!_clientLoadErr[selectedClientId];
  return '<div class="card" style="text-align:center;padding:40px 20px;margin-top:16px">'
    +(err
      ?'<div style="font-size:1.6rem;margin-bottom:6px">⚠</div><h3 style="margin-bottom:6px">Couldn’t load '+esc(c.name||'this client')+'</h3><p style="color:var(--muted);font-size:.88rem;margin-bottom:14px">Check the internet connection, then try again. Nothing has been changed.</p><button class="btn btn-primary" onclick="_retryClientLoad()">Retry</button> <button class="btn btn-outline" onclick="showView(\'clients\')">Back to clients</button>'
      :'<div style="font-size:1.6rem;margin-bottom:6px">\u23F3</div><h3 style="margin-bottom:4px">Loading '+esc(c.name||'client')+'…</h3><p style="color:var(--muted);font-size:.85rem">Getting the full history.</p>')
    +'</div>';
}
// Client list badge: last session date from the database summary view (if it exists), otherwise from loaded data
function _clientLastDate(cid){
  var s=(DB.sessSummary||[]).find(function(x){return x.client_id===cid;});
  if(s&&s.last_date)return s.last_date;
  var l=(DB.sessions||[]).filter(function(x){return x.clientId===cid;}).sort(function(a,b){return b.date.localeCompare(a.date);})[0];
  return l?l.date:null;
}
function _clientLastKnown(cid){return !!DB.sessSummary||!!_clientLoaded[cid];}
async function loadFromSupabase(){
  showSyncStatus('loading');
  try{
    const _wt=(p,ms=14000)=>Promise.race([p,new Promise((_,rej)=>setTimeout(()=>rej(new Error('timeout')),ms))]);
    // v-BD: sessions, behaviors and ABC are NOT loaded here — each client's full history loads when it is opened (_ensureClientLoaded)
    const [users,clients,lessons,bips]=await _wt(Promise.all([
      sbFetch('users','GET',null,'select=*'),
      sbFetch('clients','GET',null,'select=*'),
      sbFetch('lessons','GET',null,'select=*'),
      sbFetch('bips','GET',null,'select=*'),
    ]));
    if(users===null||clients===null||lessons===null||bips===null){hideSyncStatus();return false;}
    DB.users=(users||[]).map(rowToUser);
    DB.clients=(clients||[]).map(rowToClient);
    DB.lessons=(lessons||[]).map(rowToLesson);
    DB.bips=(bips||[]).map(rowToBIP);
    DB.sessions=[];DB.behaviors=[];DB.abcData=[];
    _clientLoadReset();
    _captureBaselines();
    // Client-list "Last:" dates from the summary view (optional — if the view doesn't exist yet, the badge just hides)
    try{const _sum=await sbFetch('client_session_summary','GET',null,'select=*');DB.sessSummary=Array.isArray(_sum)?_sum:null;}catch(e){DB.sessSummary=null;}
    // v-CN: cover days (optional - if the table is missing or unreadable, nobody has cover)
    try{const _cv=await sbFetch('case_cover','GET',null,'select=*&cover_date=gte.'+_cvAdd(_todayLocal(),-1)+'&order=cover_date.asc');DB.cover=Array.isArray(_cv)?_cv.map(_cvRow):[];}catch(e){DB.cover=[];}
    hideSyncStatus();return true;
  }catch(e){
    console.error('loadFromSupabase failed',e);
    hideSyncStatus();return false;
  }
}

function reconcileFirstTrialData(onlyClientId){
  // Heal the denormalized first-trial cache (target.firstTrialData) from session records,
  // which are the source of truth. ADD-ONLY: never removes points, so archived history is kept.
  const byTarget={};
  (DB.lessons||[]).forEach(function(l){(l.sds||[]).forEach(function(sd){(sd.targets||[]).forEach(function(t){byTarget[t.id]=t;});});});
  var healed=0;
  (DB.sessions||[]).forEach(function(s){
    if(onlyClientId&&s.clientId!==onlyClientId)return;
    (s.lessonData||[]).forEach(function(ld){
      (ld.targets||[]).forEach(function(te){
        if(!te.firstTrial||te.na)return;
        const t=byTarget[te.targetId];if(!t)return;
        if(!t.firstTrialData)t.firstTrialData=[];
        const dup=t.firstTrialData.some(function(f){return f.date===s.date&&f.txId===s.txId;});
        if(!dup){const _fi={date:s.date,result:te.firstTrial,txId:s.txId,txName:s.txName};if(te.firstNR)_fi.nr=true;if(te.firstPrompt)_fi.pc=te.firstPrompt;t.firstTrialData.push(_fi);healed++;} // v-EF: NR tag + prompt code travel with the point
      });
    });
  });
  if(healed){
    Object.keys(byTarget).forEach(function(id){var t=byTarget[id];if(t.firstTrialData&&t.firstTrialData.length>1)t.firstTrialData.sort(function(a,b){return a.date.localeCompare(b.date);});});
    console.log('reconcileFirstTrialData: healed '+healed+' missing first-trial point(s)');
  }
  return healed;
}
let _recBaseline={};
function _captureBaselines(){
  _recBaseline={};_lesHeal={};
  (DB.clients||[]).forEach(function(c){_recBaseline['clients:'+c.id]=JSON.stringify(clientToRow(c));});
  (DB.lessons||[]).forEach(function(l){_recBaseline['lessons:'+l.id]=JSON.stringify(lessonToRow(l));});
  (DB.bips||[]).forEach(function(b){_recBaseline['bips:'+b.id]=JSON.stringify(bipToRow(b));});
  (DB.abcData||[]).forEach(function(a){_recBaseline['abc_data:'+a.id]=JSON.stringify(abcToRow(a));});
}
function _ssIsEmptyish(v){
  if(v===undefined||v===null)return true;
  if(Array.isArray(v))return v.length===0;
  if(typeof v==='object')return Object.keys(v).every(function(k){return _ssIsEmptyish(v[k]);});
  if(typeof v==='string')return v.trim()==='';
  return false;
}
function _mergeField(devV,srvV,baseV){
  var _s=function(x){return JSON.stringify(x===undefined?null:x);};
  if(_s(devV)===_s(baseV))return srvV!==undefined?srvV:devV;   // unchanged locally -> server's latest
  // device changed this section vs its load baseline:
  if(_ssIsEmptyish(devV)&&_ssIsEmptyish(baseV)&&!_ssIsEmptyish(srvV))return srvV; // phantom empty (auto-init on a stale copy) must NEVER wipe real server data
  return devV;                                                  // genuine change (incl. deleting real data)
}
function _mergeClientRow(dev,srv,base){
  // Section-level merge with a phantom-empty guard.
  //  - unchanged sections keep the server's latest (other people's concurrent edits);
  //  - genuinely changed sections are written;
  //  - an empty/auto-initialised section can NEVER overwrite real data on the server.
  //    (That auto-init empty shadow on a stale copy is what wiped School Shadow.)
  if(!srv||!base)return dev;
  var out=Object.assign({},dev);
  ['name','dob','diagnosis','supervisor','notes','reinforcers'].forEach(function(k){
    out[k]=_mergeField(dev[k],srv[k],base[k]);
  });
  var dsn=dev.sup_notif||{},ssn=srv.sup_notif||{},bsn=base.sup_notif||{};
  var msn={},keys={};
  [dsn,ssn,bsn].forEach(function(o){Object.keys(o).forEach(function(k){keys[k]=1;});});
  Object.keys(keys).forEach(function(k){
    var v=(k==='_schoolShadow')?_mergeSS(dsn[k],ssn[k],bsn[k]):((k==='_breaks'||k==='_toiletSched')?_ssMergeMap(dsn[k],ssn[k],bsn[k]):_mergeField(dsn[k],ssn[k],bsn[k])); // School Shadow: piece by piece (v-BL); breaks (v-CZ) and the toilet schedule history (v-FE): one by one
    if(v!==undefined&&v!==null)msn[k]=v;
  });
  out.sup_notif=Object.keys(msn).length?msn:null;
  return out;
}
async function sbSaveClient(cObj){
  var _dev=clientToRow(cObj);
  var _row=_dev,_readOk=false;
  // Re-read the latest copy so we can merge. Retry up to 3x on flaky connections.
  for(var _att=0;_att<3&&!_readOk;_att++){
    if(_att>0){await new Promise(function(r){setTimeout(r,600*_att);});}
    try{
      var _res=await sbFetch('clients','GET',null,'select=*&id=eq.'+cObj.id);
      if(_res!==null){            // success (array; empty means the row does not exist yet)
        _readOk=true;
        if(_res.length){
          var _base=null;try{_base=JSON.parse(_recBaseline['clients:'+cObj.id]||'null');}catch(e){}
          _row=_base?_mergeClientRow(_dev,_res[0],_base):_dev;
        }else{_row=_dev;}         // brand-new client -> nothing to clobber, write as-is
      }
    }catch(e){}
  }
  if(!_readOk){
    // Could not read the latest copy -> NEVER blind-overwrite. Abort safely and tell the user.
    try{showSaveStatus('error','Save failed - check connection and try again');}catch(e){}
    try{toast('\u26A0 Could not save - check your connection and try again.','error',6000);}catch(e){}
    return false;
  }
  // Snapshot exactly what is sent BEFORE waiting, and only mark it saved if the server confirms (v-BO).
  // (Before: the baseline was re-read from live objects after the wait, so an edit made during the save was
  //  marked saved without being sent; and a failed save was marked saved too, so it was never retried.)
  var _sentJs=JSON.stringify(_row);
  var _up=await sbUpsert('clients',_row);
  if(_up===null){
    try{showSaveStatus('error','Save failed - check connection and try again');}catch(e){}
    return false; // baseline untouched -> the change stays pending and flushSave retries it
  }
  try{var _mc=rowToClient(_row);var _c=DB.clients.find(function(x){return x.id===cObj.id;});if(_c)Object.assign(_c,_mc);}catch(e){}
  _recBaseline['clients:'+cObj.id]=_sentJs;
  hideSyncStatus();
  return true;
}
// Close a case: the ONLY place that may write a client without the merge (the merge is built to refuse emptying a record). Used by _cfFinishRun (js/16) only.
// It reads the record again and writes ONLY if the case is marked erasing and is exactly what the saved archive file holds (expectSig = _cfSig of the file's row).
async function sbBlankClosedClient(cid,expectSig,closed){
  var rows=null;try{rows=await sbFetch('clients','GET',null,'select=*&id=eq.'+encodeURIComponent(cid));}catch(e){}
  if(!Array.isArray(rows)||rows.length!==1)return 'read';
  var now=rowToClient(rows[0]);
  if(!now.closed||now.closed.stage!=='closing'||!now.closed.erasing||_cfSig(rows[0])!==expectSig)return 'changed';
  var c={id:cid,name:now.name,notes:[],reinforcers:[],closed:closed},row=clientToRow(c);
  if((await sbUpsert('clients',row))===null)return 'save';
  var i=DB.clients.findIndex(function(x){return x.id===cid;});if(i>=0)DB.clients[i]=rowToClient(row);
  _recBaseline['clients:'+cid]=JSON.stringify(clientToRow(rowToClient(row)));
  return 'ok';
}
// ── Safe lesson save: a lesson is never sent whole over somebody else's work ──
// Like sbSaveClient: read the lesson as it is saved NOW, put only what THIS device changed since it loaded it (against the baseline) on
// that fresh copy, then write. Nobody else changed the lesson = exactly the same row as before is sent. Cannot read = nothing is written,
// the baseline stays, so the change stays pending and the next flushSave tries again. Unit tests: ~/Claude/.claude/lesson_merge_test.js
function _lmEq(a,b){return _stableStr(a===undefined?null:a)===_stableStr(b===undefined?null:b);}
function _lmObj(x){return !!x&&typeof x==='object'&&!Array.isArray(x);}
var _LM_SETS={stimuli:1,stimHidden:1,sessIds:1}; // lists of words merged one by one; other word lists (teaching steps, TA steps) are one whole
// Lists of records: matched by id; without an id (first-trial results, step records, step moves) by their whole content, counted.
function _lmList(dev,srv,base,mine){
  var key=function(x){return _lmObj(x)&&x.id?'i:'+x.id:'j:'+_stableStr(x);};
  var one=function(a){var m={};a.forEach(function(x){var k=key(x);(m[k]=m[k]||[]).push(x);});return m;};
  var D=one(dev),S=one(srv),B=one(base),n=function(m,k){return m[k]?m[k].length:0;},out=[],used={};
  srv.concat(dev).forEach(function(x){
    var k=key(x);if(used[k])return;used[k]=1;
    var d=n(D,k),s=n(S,k),b=n(B,k),i;
    if(k.charAt(0)==='i'&&d<2&&s<2&&b<2){
      if(d&&s)out.push(_lm3(D[k][0],S[k][0],b?B[k][0]:undefined,mine,'',1));
      else if(!b)out.push(x); // new on one side. In the baseline but gone on one side = deleted there: it stays deleted.
      return;
    }
    var want=d>b?Math.max(s,d):Math.max(0,s-(b-d)); // max: a save that arrived although its answer was lost must not count twice
    for(i=0;i<want;i++)out.push(x);
  });
  return out;
}
// dev = this device, srv = saved now, base = what this device loaded. mine = this person may decide when both changed the same single field.
function _lm3(dev,srv,base,mine,k,item){
  if(_lmEq(dev,base))return srv;
  if(_lmEq(srv,base)||_lmEq(dev,srv))return dev;
  if(Array.isArray(dev)&&Array.isArray(srv)){
    var b=Array.isArray(base)?base:[],all=dev.concat(srv,b);
    if(!all.every(_lmObj)&&!_LM_SETS[k])return mine?dev:srv;
    var r=_lmList(dev,srv,b,mine);
    if(k==='firstTrialData')r=r.map(function(x,i){return [x,i];}).sort(function(p,q){return String(p[0].date||'').localeCompare(String(q[0].date||''))||p[1]-q[1];}).map(function(p){return p[0];});
    return r;
  }
  if(_lmObj(dev)&&_lmObj(srv)){
    var bo=_lmObj(base)?base:{},out={};
    Object.keys(Object.assign({},srv,dev)).forEach(function(kk){var v=_lm3(dev[kk],srv[kk],bo[kk],mine,kk);if(v!==undefined)out[kk]=v;});
    if(item&&dev.dataType!==undefined&&srv.dataType!==undefined)_lmTarget(out,dev,srv,bo,mine);
    return out;
  }
  return (dev===undefined||srv===undefined)?(dev===undefined?srv:dev):(mine?dev:srv);
}
// The status of a target and its dates belong together. Both changed it: a person's Mastered / On hold wins over the automatic
// "in progress" and "Ready to master".
var _LM_RANK={not_started:0,in_progress:1,flagged:2};
function _lmRank(s){return !s?0:_LM_RANK[s]===undefined?3:_LM_RANK[s];}
function _lmTarget(out,dev,srv,base,mine){
  if(!_lmEq(dev.status,base.status)&&!_lmEq(srv.status,base.status)&&!_lmEq(dev.status,srv.status)){
    var a=_lmRank(dev.status),b=_lmRank(srv.status),win=(a>b||(a===b&&mine))?dev:srv;
    ['status','_prevStatus','masteredDate','masteredKind','heldDate','heldKind','resumedDate','resumedKind','keepActiveUntil'].forEach(function(k){if(win[k]===undefined)delete out[k];else out[k]=win[k];});
  }
  if(!_lmEq(dev.introducedDate,srv.introducedDate)&&!_lmEq(dev.introducedDate,base.introducedDate)&&dev.introducedDate&&srv.introducedDate)out.introducedDate=dev.introducedDate<srv.introducedDate?dev.introducedDate:srv.introducedDate;
  // step records are kept by place in the TA steps list: a place that holds another step now keeps the saved records (the result stays in its session)
  var bs=base.taSteps||[],ss=srv.taSteps||[],R=out.stepMasteryRecords,sr=srv.stepMasteryRecords||{};
  if(_lmObj(R)&&!_lmEq(bs,ss)){R=out.stepMasteryRecords=Object.assign({},R);Object.keys(R).forEach(function(i){if(bs[i]!==ss[i]){if(sr[i]===undefined)delete R[i];else R[i]=sr[i];}});}
  // step states (js/83): the same, and a step put in focus again there starts from 0: a "met" from here does not come back
  var P=out.stepState,sp=srv.stepState||{},bp=base.stepState||{};
  if(_lmObj(P)){P=out.stepState=Object.assign({},P);Object.keys(P).forEach(function(i){if(bs[i]!==ss[i]||!_lmEq((sp[i]||{}).since,(bp[i]||{}).since)){if(sp[i]===undefined)delete P[i];else P[i]=sp[i];}});}
}
function _lmSince(t){var o={};Object.keys((t&&t.stepState)||{}).forEach(function(i){if(t.stepState[i].since)o[i]=t.stepState[i].since;});return o;}
// "Ready to master" is counted by the device. If the plan changed meanwhile (phase line, step move, criteria, scale, Keep active), that count
// is old: keep the saved status, and do not switch on the next target because of it (unless it already has data).
function _lmFlags(out,dev,srv,base){
  var find=function(l,sid,tid){var sd=(l.sds||[]).find(function(x){return x.id===sid;});return {sd:sd,t:sd&&(sd.targets||[]).find(function(x){return x.id===tid;})};};
  var more=function(a,b){return !_lmEq(a||[],b||[]);};
  (out.sds||[]).forEach(function(sd){(sd.targets||[]).forEach(function(t,i){
    if(t.status!=='flagged')return;
    var D=find(dev,sd.id,t.id),S=find(srv,sd.id,t.id),B=find(base,sd.id,t.id);
    if(!D.t||!S.t||!B.t||D.t.status!=='flagged'||B.t.status==='flagged'||S.t.status==='flagged')return;
    if(!(more(S.sd.modHistory,B.sd.modHistory)||more(S.t.modHistory,B.t.modHistory)||more(S.t.dtStepChanges,B.t.dtStepChanges)||!_lmEq(S.t.dtStepIndex||0,B.t.dtStepIndex||0)
      ||!_lmEq(srv.mastery_rule,base.mastery_rule)||!_lmEq(S.t.ratingScale,B.t.ratingScale)||!_lmEq(S.t.teachingSteps,B.t.teachingSteps)||!_lmEq(S.t.taSteps,B.t.taSteps)||!_lmEq(_lmSince(S.t),_lmSince(B.t))||!_lmEq(S.t.keepActiveUntil,B.t.keepActiveUntil)))return;
    t.status=S.t.status;
    var nx=sd.targets.slice(i+1).find(function(x){var d=find(dev,sd.id,x.id).t,b=find(base,sd.id,x.id).t;return d&&b&&b.status==='not_started'&&d.status==='in_progress';});
    var s=nx&&find(srv,sd.id,nx.id).t;
    if(s&&s.status==='not_started'&&!(DB.sessions||[]).some(function(x){return (x.lessonData||[]).some(function(ld){return (ld.targets||[]).some(function(y){return y.targetId===nx.id&&!y.na;});});})){nx.status=s.status;if(s.introducedDate===undefined)delete nx.introducedDate;else nx.introducedDate=s.introducedDate;}
  });});
}
function _mergeLessonRow(dev,srv,base,mine){
  if(!srv)return dev;
  var known=!!base;base=base||{};
  if(known&&(_lmEq(srv,base)||_lmEq(dev,srv)))return dev;
  var out=_lm3(dev,srv,base,mine);out=JSON.parse(JSON.stringify(out));
  // both moved the lesson to another phase: the phase, its history and its schedule come from the same side
  if(!_lmEq(dev.phase,base.phase)&&!_lmEq(srv.phase,base.phase)&&!_lmEq(dev.phase,srv.phase)&&!mine){out.phase=srv.phase;out.maintenance_schedule=srv.maintenance_schedule;if(srv.phase_log)out.phase_log=srv.phase_log;else delete out.phase_log;}
  if(!(srv.sds||[]).length&&(dev.sds||[]).length)out.sds=dev.sds; // a lesson always has an SD: an empty list on the server is damage, never a wish
  if(known)_lmFlags(out,dev,srv,base);
  return out;
}
var _lesQ={},_lesHeal={};
// One save at a time for each lesson, so two saves of this device never cross. fn runs when the earlier ones are finished.
function _lesTurn(id,fn){var p=(_lesQ[id]||Promise.resolve()).then(fn,fn);_lesQ[id]=p.catch(function(){});return p;}
function _lesJs(l){return JSON.stringify(lessonToRow(l));}
// What this device loaded. First-trial points put back from the sessions when a client opens are not in the database yet: they count as changes.
function _lesBase(id){var js=_recBaseline['lessons:'+id],h=_lesHeal[id];if(h&&h.after===js)js=h.before;try{return js?JSON.parse(js):null;}catch(e){return null;}}
// Show a saved row (every fresh-copy save ends here). A change made on this device while the save was on its way stays on top, and stays pending.
// l0 + dev = the lesson that was sent and what it held then; without them the baseline is what the screen lesson is compared with.
function _lesAdopt(row,l0,dev){
  var js=JSON.stringify(lessonToRow(rowToLesson(JSON.parse(JSON.stringify(row))))),l=DB.lessons.find(function(x){return x.id===row.id;});
  if(l){
    var now=JSON.parse(_lesJs(l)),was=l===l0?dev:JSON.parse(_recBaseline['lessons:'+row.id]||'null');
    if(JSON.stringify(now)!==js)Object.assign(l,rowToLesson(JSON.parse(JSON.stringify(was&&!_lmEq(now,was)?_mergeLessonRow(now,JSON.parse(js),was,true):JSON.parse(js)))));
  }
  _recBaseline['lessons:'+row.id]=js;delete _lesHeal[row.id];
}
// Read one lesson as it is saved now: a row, null = could not read, 'deleted' = really gone. An empty answer alone is not proof (a lost login
// also reads as empty), so the client must be readable first and the lesson still missing after that.
async function _lesRead(id,cid,known){
  for(var a=0;a<3;a++){
    if(a)await new Promise(function(r){setTimeout(r,600*a);});
    try{
      var q='select=*&id=eq.'+encodeURIComponent(id),r=await sbFetch('lessons','GET',null,q);
      if(!Array.isArray(r))continue;
      if(r.length||!known)return r[0]||undefined;
      var c=await sbFetch('clients','GET',null,'select=id&id=eq.'+encodeURIComponent(cid));
      if(!Array.isArray(c)||!c.length)continue;
      r=await sbFetch('lessons','GET',null,q);
      if(Array.isArray(r))return r[0]||'deleted';
    }catch(e){}
  }
  return null;
}
// Write one lesson row as it is. ONLY for a row that was just made from a fresh copy (here, _arcLessonEdit, _lessonNoteEdit).
async function _lesPut(row){return await sbUpsert('lessons',JSON.parse(JSON.stringify(row)));}
async function _lesSaveNow(lObj,opt){
  var id=lObj.id,l=DB.lessons.find(function(x){return x.id===id;});if(!l)return []; // deleted here meanwhile
  var js=_lesJs(l),dev=JSON.parse(js),base=_lesBase(id);
  if(_recBaseline['lessons:'+id]===js)return [];
  var got=await _lesRead(id,l.clientId,!!base);
  if(got===null){toast('⚠ Could not save just now. Please keep this page open, check your connection and try again.','error',6000);return null;}
  if(!DB.lessons.some(function(x){return x.id===id;}))return [];
  var bar=function(){if(!(opt&&opt.redraw)&&currentView==='client'&&selectedClientId===l.clientId&&!_staleFlag){_staleFlag=true;_showStaleBanner();}};
  if(got==='deleted'){
    DB.lessons=DB.lessons.filter(function(x){return x.id!==id;});delete _recBaseline['lessons:'+id];delete _lesHeal[id];
    toast('A lesson was deleted on another device, so it stays deleted. Results already saved stay in their sessions.','',6000);bar();return [];
  }
  var srv=got?JSON.parse(JSON.stringify(lessonToRow(rowToLesson(got)))):null,row=_mergeLessonRow(dev,srv,base,_plSup());
  if(!srv||!_lmEq(row,srv)){if((await _lesPut(row))===null)return null;}
  _lesAdopt(row,l,dev);
  // someone else's change came in, and this screen may still show the old text: the yellow bar says so (not when the caller redraws)
  if(srv&&base&&!_lmEq(srv,base))bar();
  return [row];
}
// Returns null when the save failed (the change stays pending), like sbUpsert.
function sbSaveLesson(lObj,opt){return _lesTurn(lObj.id,function(){return _lesSaveNow(lObj,opt);}).catch(function(e){console.error('lesson save failed',e);return null;});}
// Snapshot what is sent BEFORE the network wait; mark saved only on success (v-BO) — see sbSaveClient.
async function sbSaveBIP(bObj){
  var _row=bipToRow(bObj),_js=JSON.stringify(_row);
  var _r=await sbUpsert('bips',JSON.parse(_js));
  if(_r!==null)_recBaseline['bips:'+bObj.id]=_js;
  return _r;
}
async function sbSaveSession(rowObj){
  // Retry up to 3 times (helps on flaky mobile/iPad connections)
  for(let _att=1;_att<=3;_att++){
    const _r=await sbUpsert('sessions',rowObj);
    if(_r!==null)return _r;
    if(_att<3)await new Promise(res=>setTimeout(res,800*_att));
  }
  return null;
}
async function sbDeleteUser(id){
  const url=SUPABASE_URL+'/rest/v1/users?id=eq.'+id;
  const r=await fetch(url,{method:'DELETE',headers:{'apikey':SUPABASE_KEY,'Authorization':await _sbAuth(),'Content-Type':'application/json'}});
  if(!r.ok){toast('❌ Could not remove this person. Nothing was changed — please try again.','error',5000);console.error('Delete error',r.status);return;}
  DB.users=DB.users.filter(u=>u.id!==id);
  toast('User removed ✓');
  render();
}
async function sbSaveUser(uObj){
  return await sbUpsert('users',userToRow(uObj));
}
async function sbSaveABC(aObj){
  var _row=abcToRow(aObj),_js=JSON.stringify(_row);
  var _r=await sbUpsert('abc_data',JSON.parse(_js));
  if(_r!==null)_recBaseline['abc_data:'+aObj.id]=_js;
  return _r;
}
async function deleteRecord(table,id){
  await sbFetch(table,'DELETE',null,'id=eq.'+id);
}
// v-CI: delete one row. Returns true ONLY when the database confirmed; never throws. Callers change the screen only after true.
async function _sbDel(table,id){try{return (await sbFetch(table,'DELETE',null,'id=eq.'+id))===true;}catch(e){console.error('delete failed',table);return false;}}

// ── saveData: push ALL dirty records (called on any change) ──
// We keep DB in memory and push to Supabase on every mutation
let _saveQueue={};
let _saveTimer=null;
function saveData(){
  // Immediate save — no debounce risk
  _saveTimer&&clearTimeout(_saveTimer);
  _saveTimer=setTimeout(function(){flushSave(true);},300);
}
// bg = the background save after a tap: the screen is not redrawn after it (see _lesSaveNow)
async function flushSave(bg){
  showSyncStatus('saving');
  try{
    // Only push records THIS device actually changed since load (vs baseline).
    // Prevents a stale copy from re-uploading — and overwriting — records it never touched.
    const _push=function(table,row){var k=table+':'+row.id;var js=JSON.stringify(row);if(_recBaseline[k]===js)return null;return sbUpsert(table,row).then(function(r){if(r!==null)_recBaseline[k]=js;});};
    // clients: route each CHANGED client through sbSaveClient's read-merge so a stale copy can
    // NEVER blind-overwrite another role's section (e.g. School Shadow setup). [URGENT #3 fix]
    for(var _ci=0;_ci<DB.clients.length;_ci++){var _fc=DB.clients[_ci];if(_recBaseline['clients:'+_fc.id]!==JSON.stringify(clientToRow(_fc))){await sbSaveClient(_fc);}}
    await Promise.all([
      // lessons: only what this device changed, on a fresh copy, so a supervisor's edit made meanwhile stays
      ...DB.lessons.map(l=>_recBaseline['lessons:'+l.id]===JSON.stringify(lessonToRow(l))?null:sbSaveLesson(l,{redraw:!bg})),
      ...(DB.bips||[]).map(b=>_push('bips',bipToRow(b))),
      // behaviors saved individually at log time — never bulk re-saved here
      ...(DB.abcData||[]).map(a=>_push('abc_data',abcToRow(a))),
    ].filter(Boolean));
    hideSyncStatus();
  }catch(e){
    console.error('Save error',e);
    showSyncStatus('error');
  }
}

// Sessions are large — save individually, not bulk
async function saveSessionRecord(s){
  showSyncStatus('saving');
  await sbUpsert('sessions',s);
  hideSyncStatus();
}

// ── Sync status indicator ──
function showSyncStatus(state){
  let el=document.getElementById('sync-status');
  if(!el){el=document.createElement('div');el.id='sync-status';el.style.cssText='position:fixed;bottom:16px;right:16px;padding:6px 14px;border-radius:20px;font-size:.78rem;font-weight:600;z-index:9999;transition:opacity .3s';document.body.appendChild(el);}
  if(state==='saving'){el.style.background='#fbeecb';el.style.color='#8a6410';el.textContent='⟳ Saving...';el.style.opacity='1';}
  else if(state==='loading'){el.style.background='#e2f0f7';el.style.color='#234b63';el.textContent='⟳ Loading...';el.style.opacity='1';}
  else if(state==='error'){el.style.background='#fbe0da';el.style.color='#a3392b';el.textContent='⚠ Sync error — check connection';el.style.opacity='1';}
}
function hideSyncStatus(){
  const el=document.getElementById('sync-status');
  if(el){el.style.opacity='0';setTimeout(()=>{if(el.style.opacity==='0')el.textContent='';},600);}
}


