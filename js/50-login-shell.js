// ── AUTH ──
function doForgotPassword(){
  const email=(document.getElementById('l-email')||{value:''}).value.trim();
  if(!email){const e=document.getElementById('l-err');if(e){e.textContent='Enter your email above first, then tap Forgot password.';e.style.display='block';}return;}
  sendPasswordReset(email);
}
function enterApp(user,isLegacy){
    currentUser=user;
    document.getElementById('login-screen').style.display='none';
    setTimeout(function(){checkForUpdate(true);},1500);
    document.getElementById('nav').style.display='flex';
    document.getElementById('nav-user').textContent=user.name+' ('+user.role+')';
    document.getElementById('btn-admin').style.display=['director','admin'].includes(user.role)?'':'none';
    document.getElementById('btn-clients').style.display='';
    const _cpBtn=document.getElementById('btn-change-pw');if(_cpBtn)_cpBtn.style.display=user.authId?'':'none';
    document.getElementById('app').style.display='block';
    showView(user.role==='admin'?'admin':'clients');
    if(isLegacy){
      setTimeout(()=>{
        const b=document.createElement('div');
        b.id='auth-upgrade-banner';
        b.style.cssText='position:fixed;top:54px;left:0;right:0;background:#e6a71f;color:#6e4e12;text-align:center;padding:8px 16px;font-size:.85rem;font-weight:600;z-index:999;display:flex;align-items:center;justify-content:center;gap:12px';
        b.innerHTML=ic('lock',14)+' Your account still uses the old login. <button onclick="showUpgradeModal()" style="background:#6e4e12;color:#fff;border:none;padding:4px 12px;border-radius:6px;cursor:pointer;font-weight:600">Upgrade Now</button>';
        document.body.insertBefore(b,document.getElementById('app'));
      },300);
    }
}
async function tryResumeSession(){
  try{
    if(location.hash&&/type=recovery|error=/.test(location.hash))return false;
    const _s=await _supa.auth.getSession();
    const session=_s&&_s.data&&_s.data.session;
    if(!session||!session.user)return false;
    const ok=await loadFromSupabase();
    if(!ok)return false;
    const user=DB.users.find(function(x){return x.authId===session.user.id;});
    if(!user||user.active===false){await _supa.auth.signOut();return false;}
    var _ld=null;try{_ld=localStorage.getItem('care_login_day');}catch(e){}
    if(_ld&&_ld!==_todayLocal()){try{localStorage.removeItem('care_login_day');}catch(e){}await _supa.auth.signOut();return false;}
    if(!_ld)_stampLoginDay();
    enterApp(user,false);
    return true;
  }catch(e){return false;}
}
(function _autoResume(){
  function run(){
    var recovery=location.hash&&/type=recovery|error=/.test(location.hash);
    var hasTok=false;try{hasTok=!!localStorage.getItem('care_auth');}catch(e){}
    var ls=document.getElementById('login-screen');
    if(hasTok&&!recovery&&ls)ls.style.display='none';
    tryResumeSession().then(function(entered){if(!entered&&ls&&!recovery)ls.style.display='flex';});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',run);else run();
})();
async function doLogin(){
  const emailVal=document.getElementById('l-email').value.trim();
  const pw=document.getElementById('l-pass').value;
  const btn=document.querySelector('#login-screen .btn-primary');
  const errEl=document.getElementById('l-err');
  if(btn){btn.textContent='Signing in…';btn.disabled=true;}
  if(errEl)errEl.style.display='none';
  function _loginErr(msg){
    if(btn){btn.textContent='Log In';btn.disabled=false;}
    if(errEl){errEl.textContent=msg;errEl.style.display='block';}
  }
  const _loginSuccess=enterApp;
  let authData=null,authErr=null;
  try{
    const _r=await Promise.race([
      _supa.auth.signInWithPassword({email:emailVal,password:pw}),
      new Promise((_,rej)=>setTimeout(()=>rej(new Error('timeout')),10000))
    ]);
    authData=_r.data;authErr=_r.error;
  }catch(e){
    if(e.message==='timeout'){_loginErr('Connection timed out — check internet and try again.');return;}
    authErr=e;
  }
  if(authErr&&authErr.message&&authErr.message.toLowerCase().includes('email not confirmed')){
    _loginErr('Check your email and confirm it before logging in.');return;
  }
  if(!authErr&&authData&&authData.user){
    const ok=await loadFromSupabase();
    if(!ok){await _supa.auth.signOut();_loginErr('Connection error — check internet.');return;}
    const user=DB.users.find(x=>x.authId===authData.user.id);
    if(!user){await _supa.auth.signOut();_loginErr('Account not linked — contact your administrator.');return;}
    if(user.active===false){await _supa.auth.signOut();_loginErr('Account deactivated. Contact your administrator.');return;}
    _stampLoginDay();_loginSuccess(user,false);
    return;
  }
  // Old-style username/password login retired (v-AN): every active account uses a secure email login.
  _loginErr('Invalid email or password.');
}
async function doLogout(auto){
  if(!auto)_clearAllNoteDrafts(); // v-CL: manual logout erases unsaved note text from this device; automatic sign-out keeps it
  await _supa.auth.signOut().catch(()=>{});
  currentUser=null;
  document.getElementById('login-screen').style.display='flex';
  document.getElementById('nav').style.display='none';
  document.getElementById('app').style.display='none';
  const ub=document.getElementById('auth-upgrade-banner');if(ub)ub.remove();
  const _upb=document.getElementById('update-banner');if(_upb)_upb.remove();
  const le=document.getElementById('l-email');if(le)le.value='';
  const lp=document.getElementById('l-pass');if(lp)lp.value='';
  const lerr=document.getElementById('l-err');if(lerr)lerr.style.display='none';
  const btn=document.querySelector('#login-screen .btn-primary');
  if(btn){btn.textContent='Log In';btn.disabled=false;}
  hideSyncStatus();
}
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&document.getElementById('login-screen').style.display!=='none')doLogin();});

// ── iPad / mobile: save draft when page is hidden (screen lock, app switch) ──
document.addEventListener('visibilitychange',function(){
  if(document.hidden&&selectedClientId&&currentView==='client'&&selectedTab==='session'){
    saveSessionDraft();
  }
});

// Continuous draft save — persist after every entry (Safari can reload/evict at any moment)
var _draftInputTimer=null;
function _updateCoverageBar(){
  var fill=document.getElementById('cov-bar-fill'),lbl=document.getElementById('cov-bar-lbl');
  if(!fill||!lbl)return;
  var _c=_sessCoverage(),total=_c.total,done=_c.done; // v-DJ: same count as the End Session pop-up
  var pct=total?Math.round(done/total*100):0;
  fill.style.width=pct+'%';
  fill.style.background=pct>=100?'#4fa14a':(pct>0?'#e6a71f':'#e6e9ee');
  lbl.textContent=done+' / '+total+' targets recorded';
  if(typeof _lessonCovUpdate==='function')_lessonCovUpdate(_c); // v-EF: "n of m recorded" on each lesson line (look only)
}
function _scheduleDraftSave(){
  if(typeof _updateCoverageBar==='function')_updateCoverageBar();
  if(selectedClientId&&currentView==='client'&&selectedTab==='session'){
    if(_draftInputTimer)clearTimeout(_draftInputTimer);
    _draftInputTimer=setTimeout(function(){_draftInputTimer=null;saveSessionDraft();},900);
  }
}
document.addEventListener('input',function(e){if(e.target&&e.target.closest&&e.target.closest('#tab-content'))_scheduleDraftSave();});
document.addEventListener('click',function(e){if(e.target&&e.target.closest&&e.target.closest('#tab-content button.cpi-btn,#tab-content button.ft-btn,#tab-content input[type=checkbox]'))_scheduleDraftSave();});

// Warn before leaving/closing while a session is still open (unsaved)
window.addEventListener('beforeunload',function(e){
  if(typeof isSessionActive==='function'&&isSessionActive()){e.preventDefault();e.returnValue='';}
});
// Auto-save session draft every 30 s while a session is in progress
let _sessAutoSaveTimer=null;
function _startSessAutoSave(){
  if(_sessAutoSaveTimer)return;
  _sessAutoSaveTimer=setInterval(function(){
    if(selectedClientId&&currentView==='client'&&selectedTab==='session')saveSessionDraft();
  },30000);
}
function _stopSessAutoSave(){
  if(_sessAutoSaveTimer){clearInterval(_sessAutoSaveTimer);_sessAutoSaveTimer=null;}
}

// ── ROUTING ──
function showView(v){currentView=v;render();}
// v-FD: while a therapist's session is running, opening ANOTHER child is blocked (drawing another child's page would reset
// the running session to not started and its unsaved taps would be lost, js/55). Supervisors / directors are not blocked:
// their as-therapist session is not reset by opening another child. Never blocks when the running child cannot be opened
// again by this user (no longer assigned, cover ended, child gone): then the old behaviour stays, so nobody is locked out.
function _sessBlockOpen(id){
  if(!currentUser||['supervisor','director'].includes(currentUser.role))return null;
  var ss=getSessState();if(!ss||!ss.started||!ss.clientId||ss.clientId===id)return null;
  var c=(DB.clients||[]).find(function(x){return x.id===ss.clientId;});if(!c)return null;
  if(['junior','senior'].includes(currentUser.role)&&!(currentUser.assignedClients||[]).includes(c.id)&&!_coverMode(c.id))return null;
  return {c:c,shadow:ss.setting==='shadow'};
}
function _sessBlockAsk(b){
  var what=b.shadow?'School Shadow session':'1:1 session';
  modal('<div style="text-align:center;padding:10px">'
    +'<div style="color:var(--warn,#c77d00);margin-bottom:8px">'+ic('alert-triangle',34)+'</div>'
    +'<h3 style="margin-bottom:8px">A session is still running</h3>'
    +'<p style="color:var(--muted);margin-bottom:16px">Your '+what+' with <strong>'+esc(b.c.name)+'</strong> has not been saved yet. Please go back and press <strong>End &amp; Save</strong> (or <strong>Discard</strong>) before you open another child.</p>'
    +'<div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">'
    +'<button class="btn btn-primary" onclick="closeModal();_sessGoBack()">Go to '+esc(b.c.name)+'’s session</button>'
    +'<button class="btn btn-outline" onclick="closeModal()">Cancel</button>'
    +'</div></div>');
}
function _sessGoBack(){var ss=getSessState();if(!ss||!ss.started||!ss.clientId)return;if(selectClient(ss.clientId)===false)return;setTab(ss.setting==='shadow'?'schoolshadow':'session');}
function selectClient(id){
  if(currentUser&&['junior','senior'].includes(currentUser.role)&&!(currentUser.assignedClients||[]).includes(id)&&!_coverMode(id)){toast('⚠ Not assigned to this client');return false;}
  var _blk=_sessBlockOpen(id);if(_blk){_sessBlockAsk(_blk);return false;} // v-FD
if(selectedClientId!==id){_sessDraftFlush();_sessDraftDropIfStale();}_hideStaleBanner();_behViewCtx=null;selectedClientId=id;selectedTab=(currentUser&&currentUser.role==='admin')?'schoolinfo':'checklist';_backtrackFirstTrial();showView('client');}
function setTab(t){
  if(selectedTab==='session'&&t!=='session'){saveSessionDraft();_stopSessAutoSave();}
  if(t==='session')_startSessAutoSave();
  selectedTab=t;render();
}
function render(){
  // v-FC: a tap less than a second ago still has its draft write waiting. Write it NOW, while the tap is still on screen
  // (saveSessionDraft only reads the session form of this child), and cancel the timer so it cannot run after the redraw.
  _sessDraftFlush();
  _nreg=[]; // v-CV: note edit/delete buttons are registered while drawing
  // B2: Capture which lesson cards are open before re-render
  const _openLids=new Set();
  document.querySelectorAll('details.lesson-card[open]').forEach(d=>{if(d.dataset.lid)_openLids.add(d.dataset.lid);});
  const _openSDs=new Set();
  document.querySelectorAll('details.sd-block[open]').forEach(function(d){if(d.dataset.sdid)_openSDs.add(d.dataset.sdid);});
  // B3: Capture typed-but-not-submitted SD note drafts (sup tab inline textareas)
  const _sdDrafts={};
  document.querySelectorAll('[id^="sdnadd_"],[id^="lnadd_"]').forEach(function(el){if(el.value.trim())_sdDrafts[el.id]=el.value;});

  const app=document.getElementById('app');
  if(currentView==='clients')app.innerHTML=renderClientList();
  else if(currentView==='client')app.innerHTML=renderClientView();
  else if(currentView==='admin')app.innerHTML=renderAdmin();

  // B2: Restore open lesson cards
  if(_openLids.size){
    document.querySelectorAll('details.lesson-card').forEach(d=>{
      if(d.dataset.lid&&_openLids.has(d.dataset.lid))d.open=true;
    });
  }
  if(_openSDs.size){
    document.querySelectorAll('details.sd-block').forEach(function(d){if(d.dataset.sdid&&_openSDs.has(d.dataset.sdid))d.open=true;});
  }
  // B3: Restore SD note drafts
  Object.keys(_sdDrafts).forEach(function(id){
    const el=document.getElementById(id);if(el)el.value=_sdDrafts[id];
  });

  // Restore in-progress session form data after re-render
  if(currentView==='client'&&selectedTab==='session'){
    _sessRestorePending=true; // v-FC: no draft write until the saved draft is back on the new form
    requestAnimationFrame(()=>{try{restoreSessionDraft();}finally{_sessRestorePending=false;}if(typeof _updateCoverageBar==='function')_updateCoverageBar();});
  }
  // Draw lesson charts AFTER innerHTML is set — must happen here not inside renderLessonsView
  if(currentView==='client'&&selectedTab==='lessons'){
    const lessons=DB.lessons.filter(l=>l.clientId===selectedClientId);
    // Initial draw (open cards only, collapsed cards get drawn on open)
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      lessons.forEach(l=>l.sds.forEach(sd=>sd.targets.forEach(t=>drawLessonChart(l,sd,t))));
      // Redraw when a collapsed card is opened
      document.querySelectorAll('details.lesson-card').forEach(det=>{
        det.addEventListener('toggle',function(){
          if(this.open){
            const l2=DB.lessons.find(x=>x.id===this.dataset.lid);
            if(l2)requestAnimationFrame(()=>l2.sds.forEach(sd=>sd.targets.forEach(t=>drawLessonChart(l2,sd,t))));
          }
        },{once:false});
      });
      document.querySelectorAll('details.sd-block').forEach(det=>{
        det.addEventListener('toggle',function(){
          if(this.open){
            const sid=this.dataset.sdid;if(!sid)return;
            const l2=DB.lessons.find(x=>x.clientId===selectedClientId&&(x.sds||[]).some(sd=>sd.id===sid));
            if(!l2)return;
            const sd2=l2.sds.find(sd=>sd.id===sid);
            if(sd2)requestAnimationFrame(()=>sd2.targets.forEach(t=>drawLessonChart(l2,sd2,t)));
          }
        },{once:false});
      });
      document.querySelectorAll('details.mastered-target-detail').forEach(det=>{
        det.addEventListener('toggle',function(){
          if(this.open){
            const key=this.dataset.mdet;if(!key)return;
            const [lId,sdId,tId]=key.split('|');
            const l2=DB.lessons.find(x=>x.id===lId);if(!l2)return;
            const sd2=l2.sds.find(x=>x.id===sdId);if(!sd2)return;
            const t2=sd2.targets.find(x=>x.id===tId);
            if(t2)requestAnimationFrame(()=>drawLessonChart(l2,sd2,t2));
          }
        },{once:false});
      });
      // BIP card toggle — draw charts when opened
      document.querySelectorAll('details.card[id^="bip_"]').forEach(det=>{
        det.addEventListener('toggle',function(){
          if(this.open){
            const bipId=this.id.replace('bip_','');
            const bip=(DB.bips||[]).find(b=>b.id===bipId);
            if(bip)requestAnimationFrame(()=>drawBIPChart(bip));
          }
        },{once:false});
      });
    }));
  }
  // Draw BIP charts after innerHTML is set
  if(currentView==='client'&&(selectedTab==='behavior'||selectedTab==='report')){
    const bips=(DB.bips||[]).filter(b=>b.clientId===selectedClientId);
    requestAnimationFrame(()=>requestAnimationFrame(()=>bips.forEach(bip=>{if(selectedTab==='report'){_bipCtxList(bip).forEach(function(cx){drawBIPChart(bip,cx,'_'+(cx==='shadow'?'s':'o'));});}else drawBIPChart(bip);})));
  }
  try{_restoreFieldDrafts();}catch(e){}
  try{_ssRestoreShadowDraft();}catch(e){}
  // B4: the tab row slides sideways on phones / tablets and is drawn again on every render, so put the open tab back in view (look only: no data, no saving)
  try{var _tb=document.getElementById('cv-tabs');if(_tb&&_tb.scrollWidth>_tb.clientWidth+2){var _at=_tb.querySelector('.tab.active');if(_at)_tb.scrollLeft=Math.max(0,_at.getBoundingClientRect().left-_tb.getBoundingClientRect().left+_tb.scrollLeft-(_tb.clientWidth-_at.offsetWidth)/2);}}catch(e){}

}

