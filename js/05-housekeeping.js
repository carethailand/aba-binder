function initUpdatePanel(){
  var b=document.getElementById('update-body');
  if(b){b.innerHTML=CHANGELOG.map(function(e){
    return '<div style="margin-bottom:12px;border-bottom:1px solid #f0f1f4;padding-bottom:10px">'
      +'<div style="margin-bottom:4px"><b>'+e.date+'</b> &middot; '+e.version+'</div>'
      +(e.added&&e.added!=='-'?'<div style="margin-bottom:2px"><span style="color:#2f6b2c;font-weight:600">New:</span> '+esc(e.added)+'</div>':'')
      +(e.improved&&e.improved!=='-'?'<div style="margin-bottom:2px"><span style="color:#1a6f94;font-weight:600">Improved:</span> '+esc(e.improved)+'</div>':'')
      +(e.fixed&&e.fixed!=='-'?'<div><span style="color:#a3392b;font-weight:600">Fixed:</span> '+esc(e.fixed)+'</div>':'')
      +'</div>';
  }).join('');}
  requestAnimationFrame(function(){try{var lb=document.querySelector('#login-screen .login-box');var uc=document.getElementById('update-card');if(lb&&uc&&lb.offsetHeight>120){uc.style.height=lb.offsetHeight+'px';}}catch(e){}});
  checkForUpdate();
}
async function checkForUpdate(showToast){
  try{
    var r=await fetch(location.pathname+'?vcheck='+Date.now(),{cache:'no-store'});
    if(!r.ok)return;
    var t=await r.text();
    var m=t.match(/BUILD (v[0-9A-Za-z-]+)/);
    var latest=m?m[1]:null;
    if(latest)_latestVersion=latest;
    var el=document.getElementById('update-status');
    if(latest&&latest!==APP_VERSION){
      if(el)el.innerHTML='<div style="background:#fff4d6;border:1px solid #f0d98f;color:#8a6410;border-radius:8px;padding:8px 10px;font-size:.8rem">'+ic('refresh',14)+' New version <b>'+latest+'</b> available. <button class="btn btn-xs btn-primary" style="margin-left:6px" onclick="_forceUpdate()">Update now</button></div>';
    }else{
      if(el)el.innerHTML='<div style="font-size:.72rem;color:#94a0ae">✓ You’re on the latest ('+APP_VERSION+')</div>';
    }
    try{_updateNavBtn(latest&&latest!==APP_VERSION?latest:null);}catch(e){}
  }catch(e){}
}
function _forceUpdate(){location.href=location.pathname+'?v='+Date.now();}
function _updateNavBtn(v){try{var b=document.getElementById('btn-update');if(!b)return;if(v){b.title='New version '+v+' available - click to update when ready';b.style.display='';}else{b.style.display='none';}}catch(e){}try{_updateBanner(v);}catch(e){}}
// v-CK: visible "new version ready" banner under the top bar. Never reloads by itself; the button asks first when someone is typing or in a session.
function _updateBanner(v){
  var ex=document.getElementById('update-banner'),nav=document.getElementById('nav');
  if(!v||typeof currentUser==='undefined'||!currentUser||!nav){if(ex)ex.remove();return;}
  if(ex)return;
  var b=document.createElement('div');b.id='update-banner';
  b.style.cssText='background:#fff4d6;color:#6e4e12;border-bottom:1px solid #f0d98f;padding:10px 16px;font-size:.9rem;font-weight:600;display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:10px;text-align:center';
  b.innerHTML='<span>\u{1F504} A new version of the binder is ready.</span><button class="btn btn-sm btn-primary" onclick="_updateFromBanner()">Update now</button><span style="font-weight:400;font-size:.8rem">Finish and save what you are doing first.</span>';
  nav.parentNode.insertBefore(b,nav.nextSibling);
}
function _updateFromBanner(){
  try{if(_isBusy()&&!confirm('You seem to be in the middle of typing or a session.\n\nUpdating reloads the page. Please finish and save first if you can.\n\nUpdate now?'))return;}catch(e){}
  _forceUpdate();
}
var _lastInputTs=0;
document.addEventListener('input',function(){_lastInputTs=Date.now();},true);
document.addEventListener('keydown',function(){_lastInputTs=Date.now();},true);
function _hasFocusedField(){try{var a=document.activeElement;if(!a)return false;var t=(a.tagName||'').toUpperCase();if(t==='TEXTAREA'||t==='SELECT')return true;if(t==='INPUT'){var ty=(a.type||'text').toLowerCase();return ['button','submit','checkbox','radio','file','reset'].indexOf(ty)<0;}return a.isContentEditable===true;}catch(e){return false;}}
function _isBusy(){try{if(_hasFocusedField())return true;if(_lastInputTs&&Date.now()-_lastInputTs<90000)return true;var s=getSessState();var v=getSupState();return !!((s&&s.started)||(v&&v.started));}catch(e){return false;}}
function _maybeAutoUpdate(){
  if(_autoUpdating)return true;
  if(!(_latestVersion&&_latestVersion!==APP_VERSION&&typeof currentUser!=='undefined'&&currentUser&&!_isBusy()))return false;
  var _la=0;try{_la=parseInt(sessionStorage.getItem('care_autoupd_at')||'0',10);}catch(e){}
  if(Date.now()-_la<300000)return false;
  _autoUpdating=true;
  try{sessionStorage.setItem('care_autoupd_at',String(Date.now()));}catch(e){}
  try{toast('Updating to the latest version...','info',2500);}catch(e){}
  setTimeout(_forceUpdate,1200);
  return true;
}
// “Keep active” on a Criteria met! target: no new mastery flag for 7 days (v-BT)
function _keepActiveHold(t){return !!(t&&t.keepActiveUntil&&_todayLocal()<t.keepActiveUntil);}
function _todayLocal(){var d=new Date();return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2);}
function _stampLoginDay(){try{localStorage.setItem('care_login_day',_todayLocal());}catch(e){}}
function _checkDailyLogout(){try{if(typeof currentUser==='undefined'||!currentUser)return;var d=null;try{d=localStorage.getItem('care_login_day');}catch(e){}if(d&&d!==_todayLocal()&&!_isBusy()){try{localStorage.removeItem('care_login_day');}catch(e){}try{toast('Signed out for the day - please log in again for privacy.','info',5000);}catch(e){}doLogout(true);}}catch(e){}}
window.addEventListener('load',initUpdatePanel);
setInterval(function(){if(!document.hidden)checkForUpdate();},300000);
document.addEventListener('visibilitychange',function(){if(!document.hidden)checkForUpdate();});
setInterval(_checkDailyLogout,60000);
document.addEventListener('visibilitychange',function(){if(!document.hidden)_checkDailyLogout();});
// ---- Local field drafts: keep free-text notes safe across reload/logout. LOCAL ONLY - never writes to the database. ----
function _fdSkip(el){try{if(!el||!el.id)return true;if((el.tagName||'').toUpperCase()!=='TEXTAREA')return true;if(el.id==='tx-sess-notes'||el.id==='ss-sess-notes'||el.id==='parent-note-input')return true;if(el.id.indexOf('sdnadd_')===0)return true;if(!_FD_INFO[el.id])return true;if(el.closest&&el.closest('#login-screen'))return true;return false;}catch(e){return true;}}
function _fdKey(el){return 'care_fd:'+(typeof selectedClientId!=='undefined'&&selectedClientId||'')+':'+el.id;}
function _restoreFieldDrafts(){try{document.querySelectorAll('textarea[id]').forEach(function(el){if(_fdSkip(el))return;var d=null;try{d=localStorage.getItem(_fdKey(el));}catch(e){}if(d!=null&&d!==''&&(''+(el.value||'')).trim()===''){el.value=d;}});}catch(e){}}
function _clearFieldDraft(id){try{localStorage.removeItem('care_fd:'+(typeof selectedClientId!=='undefined'&&selectedClientId||'')+':'+id);}catch(e){}}
document.addEventListener('input',function(ev){try{var el=ev.target;if(_fdSkip(el))return;var v=el.value;if(v&&(''+v).trim()!==''){try{localStorage.setItem(_fdKey(el),v);_fdTouch(_fdKey(el));}catch(e){}}else{try{localStorage.removeItem(_fdKey(el));}catch(e){}}}catch(e){}},true);
// v-CL: note-text drafts (care_fd:*) are cleared after 3 days and on a MANUAL logout (never on the automatic end-of-day sign-out).
// Unsaved SESSION / BIP / School Shadow / stimuli drafts are real data and are never cleared here.
// v-CW: the note boxes that keep a typed-text copy (label + tab are used by the logout pop-up). Pop-up/edit boxes are NOT kept: they are short-lived and caused false "unsaved" warnings.
var _FD_INFO={'note-t':{l:'General note',tab:'notes'},'comm-note-in':{l:'Team note',tab:'commlog'},'beh-note-in':{l:'Behavior note',tab:'behavior'},'ssn-note-in':{l:'School Shadow observation note',tab:'schoolshadow'},'ss-rec-in':{l:'School Shadow recommendation',tab:'schoolshadow'},'abc-narrative':{l:'ABC narrative',tab:'abc'},'si-notes':{l:'Case Info notes',tab:'schoolinfo'},'tln-note-in':{l:'Toilet program note',tab:'toilet'}};
function _fdTsGet(){try{return JSON.parse(localStorage.getItem('care_fd_ts'))||{};}catch(e){return {};}}
function _fdTsSet(m){try{localStorage.setItem('care_fd_ts',JSON.stringify(m));}catch(e){}}
function _fdTouch(k){var m=_fdTsGet();m[k]=Date.now();_fdTsSet(m);}
function _fdKeys(){var out=[];try{for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(k&&k.indexOf('care_fd:')===0)out.push(k);}}catch(e){}return out;}
function _fdSweep(){try{var m=_fdTsGet(),now=Date.now(),lim=3*24*60*60*1000,keys=_fdKeys(),ch=false;
  keys.forEach(function(k){var id=k.split(':').slice(2).join(':');if(!_FD_INFO[id]){try{localStorage.removeItem(k);}catch(e){}delete m[k];ch=true;return;}if(!m[k]){m[k]=now;ch=true;}else if(now-m[k]>lim){try{localStorage.removeItem(k);}catch(e){}delete m[k];ch=true;}});
  Object.keys(m).forEach(function(k){if(keys.indexOf(k)<0||!localStorage.getItem(k)){delete m[k];ch=true;}});
  if(ch)_fdTsSet(m);}catch(e){}}
function _hasNoteDrafts(){try{return _fdKeys().some(function(k){var v=localStorage.getItem(k);return v&&(''+v).trim()!=='';});}catch(e){return false;}}
function _clearAllNoteDrafts(){try{_fdKeys().forEach(function(k){localStorage.removeItem(k);});localStorage.removeItem('care_fd_ts');}catch(e){}}
function _fdItems(){var out=[];_fdKeys().forEach(function(k){var v=localStorage.getItem(k);if(!v||!(''+v).trim())return;var p=k.split(':'),cid=p[1]||'',id=p.slice(2).join(':'),inf=_FD_INFO[id]||{l:'A note',tab:''};var c=(DB.clients||[]).find(function(x){return x.id===cid;});out.push({key:k,cid:cid,id:id,label:inf.l,tab:inf.tab,client:c?c.name:'this screen',text:(''+v).trim()});});return out;}
function _logoutClick(){
  var items=[];try{items=_fdItems();}catch(e){}
  if(!items.length){doLogout(false);return;}
  window._lgItems=items;
  var rows=items.map(function(it,i){return '<div style="border:1px solid var(--border);border-radius:9px;padding:8px 10px;margin-bottom:8px"><div style="font-size:.78rem;color:var(--muted)">'+esc(it.client)+' · '+esc(it.label)+'</div><div style="font-size:.84rem;margin:3px 0 6px;white-space:pre-wrap">'+esc(it.text.length>120?it.text.slice(0,120)+'…':it.text)+'</div><button class="btn btn-outline btn-sm" onclick="_logoutGo('+i+')">Go to this note</button></div>';}).join('');
  modal('<div style="width:100%;max-width:460px"><h3 style="margin-bottom:6px">Unsaved note text</h3><p style="font-size:.84rem;color:var(--muted);margin-bottom:10px">You typed this but did not press Save. Logging out will erase it from this device.</p><div style="max-height:44vh;overflow-y:auto">'+rows+'</div><div style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px"><button class="btn btn-outline" onclick="closeModal()">Cancel</button><button class="btn btn-danger" onclick="closeModal();doLogout(false)">Log out and erase</button></div></div>');
}
function _logoutGo(i){var it=(window._lgItems||[])[i];if(!it)return;closeModal();try{if(it.cid&&selectClient(it.cid)===false)return;if(it.tab)setTab(it.tab);}catch(e){}setTimeout(function(){var el=document.getElementById(it.id);if(el){try{el.scrollIntoView({block:'center'});}catch(e){}el.focus();}},150);}
_fdSweep();setInterval(_fdSweep,60*60*1000);
// ---- Wide date grids (Program Checklist, First Trial strips) open at the NEWEST (right-hand) end; scroll left for older. DISPLAY ONLY. ----
(function(){
  var ro=window.ResizeObserver?new ResizeObserver(function(es){es.forEach(function(e){_snGo(e.target);});}):null;
  function _snGo(el){if(el._snDone)return;if(el.clientWidth>0){el.scrollLeft=el.scrollWidth;el._snDone=true;if(ro)ro.unobserve(el);}}
  function _snScan(){try{document.querySelectorAll('.scroll-newest').forEach(function(el){if(el._snSeen)return;el._snSeen=true;_snGo(el);if(!el._snDone&&ro)ro.observe(el);});}catch(e){}}
  try{new MutationObserver(_snScan).observe(document.documentElement,{childList:true,subtree:true});}catch(e){}
  _snScan();
})();
