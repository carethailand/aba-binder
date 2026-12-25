// ── CLIENT LIST ──
function renderClientList(){
  const visibleClients=currentUser&&['junior','senior'].includes(currentUser.role)
    ?DB.clients.filter(c=>!_cfIsClosed(c)&&((currentUser.assignedClients||[]).includes(c.id)||!!_coverMode(c.id)))
    :DB.clients.filter(c=>!_cfIsClosed(c));
  if(currentUser&&['junior','senior'].includes(currentUser.role)&&visibleClients.length===0){
    return '<div style="padding:40px;text-align:center"><h2 style="color:var(--muted);font-size:1.1rem">No clients assigned yet.</h2><p style="color:var(--muted);margin-top:8px">Ask your supervisor to assign you to a client in Admin settings.</p></div>';
  }

  // v-DH: a session or visit still running on this device (e.g. after a reload) shows on the list
  var _run=_clRunning();
  // v-CU: one tidy row per case, grouped, with a search box
  function clRow(c){
    var flags=countFlags(c.id),lastD=_clientLastDate(c.id);
    var last=lastD?_clRel(lastD):(_clientLastKnown(c.id)?'No sessions':'');
    var q=(c.name+' '+(c.diagnosis||'')).toLowerCase();
    var hide=_clQuery&&q.indexOf(_clQuery.trim().toLowerCase())<0;
    // B4: look only. Initial badge, name + diagnosis, a dot for "seen in the last 3 days" (green) / older (grey) / no sessions yet (ring)
    var ini=(c.name||'?').trim().charAt(0).toUpperCase()||'?';
    var tag=_coverTag(c.id);
    return '<div class="cl-item" role="button" data-q="'+esc(q)+'"'+(hide?' style="display:none"':'')+' onclick="selectClient(\''+c.id+'\')">'
      +'<span class="cl-av" aria-hidden="true">'+esc(ini)+'</span>'
      +'<span class="cl-mid"><span class="cl-nm">'+esc(c.name)+'</span>'+((c.diagnosis||tag)?'<span class="cl-sub">'+(c.diagnosis?'<span class="cl-dx">'+esc(c.diagnosis)+'</span>':'')+tag+'</span>':'')+'</span>'
      +'<span class="cl-end">'+(_cfIsClosing(c)?'<span class="cl-chip cl-fl">Closing</span>':'')+(_run[c.id]?'<span class="cl-chip cl-run"><i class="cl-pulse"></i>In progress</span>':'')
      +(flags?'<span class="cl-chip cl-fl" title="'+flags+' flagged target'+(flags>1?'s':'')+'">'+ic('flag',13)+flags+' flag'+(flags>1?'s':'')+'</span>':'')
      +(last?'<span class="cl-ls">'+_clDot(lastD)+esc(last)+'</span>':'')+'</span></div>';
  }
  function clGroup(label,cs){
    var rows=cs.slice().sort(function(a,b){return (a.name||'').localeCompare(b.name||'');}).map(clRow).join('');
    var any=cs.some(function(c){var q=(c.name+' '+(c.diagnosis||'')).toLowerCase();return !_clQuery||q.indexOf(_clQuery.trim().toLowerCase())>=0;});
    return '<div class="cl-group"'+(any?'':' style="display:none"')+'><div class="cl-gh"><span>'+esc(label)+'</span><span>'+cs.length+'</span></div><div class="cl-list">'+rows+'</div></div>';
  }

  const addBtn=['supervisor','director'].includes(currentUser.role)?'<button class="btn btn-primary btn-sm cl-add no-print" onclick="showAddClient()">+ Add Client</button>':'';
  const header='<div style="display:flex;align-items:center;gap:12px;margin-bottom:10px"><h2 style="flex:1;font-size:1.3rem">Clients</h2>'+addBtn+'</div>'
    +_clRunBanner(_run,visibleClients)
    +'<div class="cl-searchbox">'+ic('search',18)+'<input type="search" id="cl-q" class="cl-search unlock-exempt" placeholder="Search a case" value="'+esc(_clQuery)+'" oninput="_clFilter(this.value)" autocomplete="off"></div>';

  // TX roles: one list (only their assigned / covered cases)
  if(currentUser&&['junior','senior'].includes(currentUser.role)){
    return header+'<div class="cl-wrap">'+clGroup('Your clients',visibleClients)+'</div><div id="cl-none" class="cl-none" style="display:none">No case matches.</div><div id="modal-area"></div>';
  }

  // Supervisor/director/admin: group by assigned supervisor
  const supUsers=(DB.users||[]).filter(function(u){return['supervisor','director'].includes(u.role);});
  const supMap={};
  supUsers.forEach(function(u){supMap[u.id]=u.name;});

  const UNASSIGNED='__unassigned__';
  const groups={};
  visibleClients.forEach(function(c){
    const sid=c.supervisor||UNASSIGNED;
    if(!groups[sid])groups[sid]=[];
    groups[sid].push(c);
  });

  // Sort: supervisors A-Z, Unassigned last
  const supIds=Object.keys(groups).filter(function(k){return k!==UNASSIGNED;}).sort(function(a,b){
    return (supMap[a]||'').localeCompare(supMap[b]||'');
  });
  if(groups[UNASSIGNED])supIds.push(UNASSIGNED);

  let html=header+'<div class="cl-wrap">';
  supIds.forEach(function(sid){
    const label=sid===UNASSIGNED?'Unassigned':(supMap[sid]||'Unknown Supervisor');
    html+=clGroup(label,groups[sid]);
  });
  html+=_cfListHtml()+'</div><div id="cl-none" class="cl-none" style="display:none">No case matches.</div><div id="modal-area"></div>';
  return html;
}
var _clQuery='';
// v-DH: what is running on this device: {clientId: label}. Read-only (session / visit state kept for this tab).
function _clRunning(){
  var o={};
  try{var ss=getSessState();if(ss&&ss.started&&ss.clientId)o[ss.clientId]={l:(ss.setting==='shadow'?'School Shadow session':'Session')+' in progress',d:ss.date};}catch(e){}
  try{var sv=getSupState();if(sv&&sv.started&&sv.clientId)o[sv.clientId]={l:'Supervision visit in progress',d:sv.date};}catch(e){}
  return o;
}
function _clRunBanner(run,cs){
  return Object.keys(run).map(function(cid){
    var c=(cs||[]).find(function(x){return x.id===cid;});if(!c)return '';
    var r=run[cid];
    return '<div class="cl-runbar unlock-exempt" onclick="selectClient(\''+cid+'\')"><span class="cl-rundot"></span><span><b>'+esc(r.l)+'</b> · '+esc(c.name)+(r.d?' · '+esc(fmtDateShort(r.d)):'')+'</span><span class="cl-rungo">Open'+ic('chevron-right',16)+'</span></div>';
  }).join('');
}
function _clRel(d){if(!d)return '';var t=_todayLocal();if(d===t)return 'Today';if(d===_cvAdd(t,-1))return 'Yesterday';var n=Math.round((new Date(t+'T00:00')-new Date(d+'T00:00'))/864e5);if(n>=0&&n<=6)return n+' days ago';return fmtDateShort(d);}
// B4: the little dot beside the last-session words (look only): green = a session in the last 3 days, grey = older, ring = none yet
function _clDot(d){if(!d)return '<i class="cl-dot cl-d0" aria-hidden="true"></i>';var n=Math.round((new Date(_todayLocal()+'T00:00')-new Date(d+'T00:00'))/864e5);return '<i class="cl-dot '+(n<=3?'cl-d1':'cl-d2')+'" aria-hidden="true"></i>';}
function _clFilter(v){
  _clQuery=v||'';var q=_clQuery.trim().toLowerCase(),shown=0;
  document.querySelectorAll('.cl-group').forEach(function(g){var n=0;g.querySelectorAll('.cl-item').forEach(function(r){var ok=!q||(r.getAttribute('data-q')||'').indexOf(q)>=0;r.style.display=ok?'':'none';if(ok)n++;});g.style.display=n?'':'none';if(g.tagName==='DETAILS')g.open=(q&&n)?true:_cfListOpen;shown+=n;});
  var m=document.getElementById('cl-none');if(m)m.style.display=shown?'none':'block';
}
function countFlags(cid){return DB.lessons.filter(l=>l.clientId===cid).reduce((s,l)=>s+l.sds.reduce((s2,sd)=>s2+sd.targets.filter(t=>t.status==='flagged').length,0),0);}
// v-ES (supervisor feedback 16 Dec 2026): age worked out from the saved date of birth each time it is shown (Thailand date), so it goes up by itself.
// Nothing new is saved. '2019-07-22' -> '7 y 4 m'; empty or not a date -> ''.
function _ageTxt(dob){
  var m=String(dob||'').match(/^(\d{4})-(\d{2})-(\d{2})/);if(!m)return '';
  var t=_todayLocal().split('-').map(Number),y=t[0]-(+m[1]),mo=t[1]-(+m[2]);
  if(t[2]<(+m[3]))mo--;
  if(mo<0){y--;mo+=12;}
  if(y<0)return '';
  return y+' y '+mo+' m';
}
function showAddClient(){modal('<h3 style="margin-bottom:14px">Add Client</h3><label>Name<input id="nc-n" type="text"></label><label style="margin-top:10px">DOB<input id="nc-d" type="date"></label><label style="margin-top:10px">Diagnosis<input id="nc-dx" type="text" value="ASD"></label><div style="display:flex;gap:8px;margin-top:16px"><button class="btn btn-primary" onclick="addNewClient()">Save</button><button class="btn btn-outline" onclick="closeModal()">Cancel</button></div>');}
function addNewClient(){const name=document.getElementById('nc-n').value.trim();if(!name)return;const nc={id:uid(),name,dob:document.getElementById('nc-d').value,diagnosis:document.getElementById('nc-dx').value,supervisor:currentUser.id,notes:[],reinforcers:[]};DB.clients.push(nc);sbSaveClient(nc);render();}

// ── CLIENT VIEW ──
function _fmtWhen(ts){
  if(!ts)return '';
  if((''+ts).indexOf('T')<0)return fmtDateShort(ts);
  var d=new Date(ts);if(isNaN(d.getTime()))return ts;
  var sameDay=d.toDateString()===new Date().toDateString();
  var hh=('0'+d.getHours()).slice(-2),mm=('0'+d.getMinutes()).slice(-2);
  return (sameDay?'today':fmtDateShort((''+ts).slice(0,10)))+' '+hh+':'+mm;
}
// v-CU: the client page "⋯" menu holds the rare actions
function _chMenuHtml(c){
  var items=[],r=currentUser&&currentUser.role;
  if(['director','admin'].includes(r))items.push('<button type="button" onclick="_chPopClose();_chSupModal(\''+c.id+'\')">Change supervisor…</button>');
  if(_cvCanManage(c)){var n=(DB.cover||[]).filter(function(x){return x.clientId===c.id&&x.date>=_todayLocal();}).length;items.push('<button type="button" onclick="_chPopClose();_cvOpen(\''+c.id+'\')">Give cover…'+(n?' <span class="ch-n">'+n+' day'+(n>1?'s':'')+'</span>':'')+'</button>');}
  if(['supervisor','director','admin'].includes(r)){[['showArchiveModal(null,\''+c.id+'\')','Make an archive file…'],['showCleanUpFile(\''+c.id+'\')','Clean up from an archive file…'],['showLoadArchive(\''+c.id+'\')','Load an archive back…']].concat(_cfCanClose(c)?[['showCloseCase(\''+c.id+'\')','Close this case…']]:[],['director','admin'].includes(r)?[['showDeleteCase(\''+c.id+'\')','Delete a mistake case…']]:[]).forEach(function(x){items.push('<button type="button" onclick="_chPopClose();'+x[0]+'">'+x[1]+'</button>');});} // one archive system (js/15, js/16)
  var _nb=_brkList(c.id).length;items.push('<button type="button" onclick="_chPopClose();_brkOpen()">Breaks…'+(_nb?' <span class="ch-n">'+_nb+'</span>':'')+'</button>');
  if(!items.length)return '';
  return '<div class="ch-menu-wrap no-print unlock-exempt"><button type="button" class="btn btn-outline btn-sm unlock-exempt ch-menu" aria-label="More actions" title="More actions" onclick="_chPopToggle(event)">'+ic('dots',20)+'</button><div id="ch-pop" class="ch-pop" style="display:none">'+items.join('')+'</div></div>';
}
function _chPopToggle(e){e.stopPropagation();var p=document.getElementById('ch-pop');if(p)p.style.display=p.style.display==='none'?'block':'none';}
function _chPopClose(){var p=document.getElementById('ch-pop');if(p)p.style.display='none';}
document.addEventListener('click',function(){_chPopClose();});
function _chSupModal(cid){
  if(!['director','admin'].includes(currentUser.role)){toast('Only a director or admin can reassign a case.');return;}
  var c=DB.clients.find(function(x){return x.id===cid;});if(!c)return;
  var sups=(DB.users||[]).filter(function(u){return ['supervisor','director'].includes(u.role)&&u.active!==false;}).sort(function(a,b){return (a.name||'').localeCompare(b.name||'');});
  var opts='<option value="">Unassigned</option>'+sups.map(function(u){return '<option value="'+u.id+'"'+((c.supervisor||'')===u.id?' selected':'')+'>'+esc(u.name)+'</option>';}).join('');
  modal('<h3 style="margin-bottom:8px">Change supervisor</h3><p style="font-size:.85rem;color:var(--muted);margin-bottom:10px">Case: <strong>'+esc(c.name)+'</strong></p><select id="chs-sel" style="width:100%;margin-bottom:14px">'+opts+'</select><div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn btn-outline" onclick="closeModal()">Cancel</button><button class="btn btn-primary" onclick="_reassignSup(\''+c.id+'\',document.getElementById(\'chs-sel\').value);closeModal()">Save</button></div>');
}
function _supReassignHtml(c){try{if(!['director','admin'].includes(currentUser.role))return '';var sups=(DB.users||[]).filter(function(u){return ['supervisor','director'].includes(u.role)&&u.active!==false;}).sort(function(a,b){return (a.name||'').localeCompare(b.name||'');});var opts='<option value="">Unassigned</option>'+sups.map(function(u){return '<option value="'+u.id+'"'+((c.supervisor||'')===u.id?' selected':'')+'>'+esc(u.name)+'</option>';}).join('');return '<span class="no-print unlock-exempt" style="display:inline-flex;align-items:center;gap:4px;font-size:.72rem;color:var(--muted)"><span>Sup:</span><select title="Assign case supervisor" onchange="_reassignSup(\''+c.id+'\',this.value)" style="font-size:.76rem;padding:2px 6px;border:1px solid var(--border);border-radius:6px;max-width:150px">'+opts+'</select></span>';}catch(e){return '';}}
function _reassignSup(clientId,supId){if(!['director','admin'].includes(currentUser.role)){toast('Only a director or admin can reassign a case.');return;}var c=DB.clients.find(function(x){return x.id===clientId;});if(!c)return;c.supervisor=supId||'';sbSaveClient(c);toast('Case supervisor updated \u2713');render();}
function renderClientView(){
  const c=DB.clients.find(x=>x.id===selectedClientId);if(!c)return'';
  if(_cfIsClosed(c)||_cfIsClosing(c))return _cfPage(c); // closed or being closed: no tabs, nothing can be recorded
  if(!_clientLoaded[selectedClientId]){if(!_clientLoading[selectedClientId]&&!_clientLoadErr[selectedClientId]){var _lc=selectedClientId;setTimeout(function(){_ensureClientLoaded(_lc);},0);}return _clientLoadingHtml();}
  const flags=countFlags(selectedClientId);
  const flagBanner=flags?'<div class="alert alert-warn no-print al-ic">'+ic('flag',16)+'<span><strong>'+flags+' target'+(flags>1?'s':'')+' flagged for mastery review</strong> — '+(['supervisor','director'].includes(currentUser.role)?'review '+(flags>1?'them':'it')+' on the Program Edit tab.':'your supervisor will review '+(flags>1?'them':'it')+'.')+'</span></div>':'';
  const isSup=['supervisor','director'].includes(currentUser.role);
  const _supSessMode=isSup&&getSessState().started&&getSessState().clientId===selectedClientId;
  const isQCD=currentUser.role==='qcd';
  // B4: same 12 tab ids, same words, same order; the emoji are now Tabler icons (look only). x = a small extra mark after the word.
  const _flX=flags?'<span class="tab-fl" title="'+flags+' flagged target'+(flags>1?'s':'')+'">'+ic('flag',13)+'</span>':'';
  const txTabs=[
    {id:'schoolinfo',i:'info-circle',l:'Case Info'},
    {id:'checklist',i:'checkbox',l:'Checklist'},
    {id:'notes',i:'message',l:'Sup Notes'},
    {id:'commlog',i:'messages',l:'Team Notes'},
    {id:'abc',i:'bolt',l:'ABC'},
    {id:'behavior',i:'bell',l:'Behavior'},
    {id:'session',i:'pencil',l:'Session'},
    {id:'maintenance',i:'repeat',l:'Maintenance'},
    {id:'schoolshadow',i:'school',l:'School Shadow'}
  ];
  const supTabs=[
    {id:'schoolinfo',i:'info-circle',l:'Case Info'},
    {id:'checklist',i:'checkbox',l:'Checklist'},
    {id:'notes',i:'message',l:'Sup Notes'},
    {id:'commlog',i:'messages',l:'Team Notes'},
    {id:'abc',i:'bolt',l:'ABC'},
    {id:'behavior',i:'bell',l:'Behavior'},
    {id:'lessons',i:'list-details',l:'Program Edit',x:_flX},
    {id:'maintenance',i:'repeat',l:'Maintenance'},
    {id:'report',i:'file-text',l:'Report'},
    {id:'schoolshadow',i:'school',l:'School Shadow'}
  ];
  let tabs=(isSup&&!_supSessMode)?supTabs:txTabs;
  var _actSess=getSessState();
  if(['junior','senior','qcd'].includes(currentUser.role)&&_actSess.started&&_actSess.clientId===selectedClientId&&_actSess.setting==='shadow'){tabs=tabs.filter(function(t){return t.id!=='session';});if(selectedTab==='session')selectedTab='schoolshadow';}
  if(isSup&&!_supSessMode&&selectedTab==='session')selectedTab='checklist';
  if((!isSup||_supSessMode)&&(selectedTab==='lessons'||selectedTab==='report'))selectedTab='checklist';
  if(_stimHasAny()){var _stI=tabs.findIndex(function(t){return t.id==='lessons';});if(_stI<0)_stI=tabs.findIndex(function(t){return t.id==='session';});if(_stI<0)_stI=tabs.findIndex(function(t){return t.id==='behavior';});tabs=tabs.slice(0,_stI+1).concat([{id:'stimuli',i:'tag',l:'Stimuli Checklist'}],tabs.slice(_stI+1));}
  else if(selectedTab==='stimuli')selectedTab='checklist';
  // v-FF: Toilet tab, only while the supervisor has toilet training Active and not in a School Shadow session / school visit;
  // right after Program Edit (supervisor list) or Session (therapist list), so BEFORE Stimuli Checklist
  if(_tlTabOn(c)){var _tlI=tabs.findIndex(function(t){return t.id==='lessons';});if(_tlI<0)_tlI=tabs.findIndex(function(t){return t.id==='session';});if(_tlI<0)_tlI=tabs.findIndex(function(t){return t.id==='behavior';});tabs=tabs.slice(0,_tlI+1).concat([{id:'toilet',i:'toilet-paper',l:'Toilet'}],tabs.slice(_tlI+1));}
  else if(selectedTab==='toilet')selectedTab='checklist';
  const tabHtml=tabs.map(t=>'<button class="tab unlock-exempt '+(selectedTab===t.id?'active':'')+'" onclick="setTab(\''+t.id+'\')">'+ic(t.i,16)+'<span>'+t.l+'</span>'+(t.x||'')+'</button>').join('');
  // Session sticky bar — TX only, always visible (red=idle, green=active)
  let stickyBar='';
  let _bandShadow=null; // v-DW: null = no band; true = School Shadow; false = 1:1 (look only: read from the same state the strip already shows)
  if((!isSup||_supSessMode)&&!isViewOnly()){
    const ss0=getSessState();
    if(!ss0.clientId||ss0.clientId!==selectedClientId){setSessState({clientId:selectedClientId,date:_todayLocal(),sessTime:null,started:false,sessType:'individual'});}
    const ss=getSessState();
    const _ssSetting=ss.setting||'therapy';
    _bandShadow=(_ssSetting==='shadow');
    const sessTypeOpts='<option value="individual">1:1 Therapy</option>';
    if(!ss.started){
      const _lastSess=DB.sessions.filter(s=>s.clientId===selectedClientId).sort((a,b)=>b.date.localeCompare(a.date))[0];
      const _isTxRole=['junior','senior','qcd'].includes(currentUser&&currentUser.role);
      const _lastSessBtns=(_lastSess&&_isTxRole)?
        '<button style="background:#4f46e5;color:#fff;border:none;padding:6px 14px;border-radius:7px;font-weight:700;font-size:.83rem;cursor:pointer;margin-left:4px" onclick="editLastSession()" title="Edit the most recent session data">'+ic('pencil',14)+' Edit Last</button>'
        
        :'';
      stickyBar='<div id="sess-sticky" class="sb sb-idle sb-tx '+(_ssSetting==='shadow'?'sb-ms':'sb-m1')+'">'
        +'<div class="sb-cell sb-st"><small>NOT STARTED</small><b><span class="sb-nm">'+esc(c.name)+'</span></b></div>'
        +'<label class="sb-cell"><small>Date</small><input type="date" id="ss-date" value="'+ss.date+'" onchange="updateSessState(\'date\',this.value)"></label>'
        +'<label class="sb-cell sb-hrs"><small>Hours</small><input type="number" id="ss-time" value="'+(_hrsOk(ss.sessTime)||'')+'" placeholder="hrs" step=".5" min=".5" max="12" onchange="updateSessState(\'sessTime\',_hrsOk(this.value)||null);this.closest(\'.sb-cell\').classList.remove(\'sb-need\')"></label>'
        +'<div class="sb-sw" role="group" aria-label="Session type">'
          +'<button type="button" class="'+(_ssSetting!=='shadow'?'on':'')+'" onclick="updateSessState(\'setting\',\'therapy\');render()">'+ic('user',16)+'1:1</button>'
          +'<button type="button" class="'+(_ssSetting==='shadow'?'on':'')+'" onclick="updateSessState(\'setting\',\'shadow\');render()">'+ic('school',16)+'Shadow</button>'
        +'</div>'
        +'<select id="ss-setting" onchange="updateSessState(\'setting\',this.value)" style="display:none"><option value="therapy"'+(_ssSetting!=='shadow'?' selected':'')+'>1:1 Therapy</option><option value="shadow"'+(_ssSetting==='shadow'?' selected':'')+'>School Shadow</option></select>'
        +'<button class="sb-btn sb-go" onclick="startSessionFromBar()" title="'+(_ssSetting==='shadow'?'Start a School Shadow session':'Start a 1:1 session')+'">'+ic('player-play',16)+(_ssSetting==='shadow'?' Start Shadow session':' Start 1:1 session')+'</button>'
        +'</div>';
    } else {
      const _ssSettingActive=ss.setting||'therapy';
      _bandShadow=(_ssSettingActive==='shadow');
      const sessTypeLabel=_ssSettingActive==='shadow'?'School Shadow':'1:1 Therapy';
      stickyBar='<div id="sess-sticky" class="sb sb-active sb-tx '+(_ssSettingActive==='shadow'?'sb-ms':'sb-m1')+'">'
        +'<div class="sb-cell sb-st"><small>IN PROGRESS<span class="sb-sm"> · '+(_ssSettingActive==='shadow'?'SHADOW':'1:1')+'</span></small><b><span class="sb-nm">'+esc(c.name)+'</span>'+(_ssSettingActive==='shadow'?'<span class="sb-badge">'+ic('school',14)+'School Shadow</span>':'<span class="sb-badge b11">'+ic('user',14)+'1:1</span>')+'</b></div>'
        +'<label class="sb-cell sb-hide-ph"><small>Date</small><input type="date" id="ss-date" value="'+ss.date+'" onchange="updateSessState(\'date\',this.value)"></label>'
        +'<label class="sb-cell sb-hrs"><small>Hours</small><input type="number" id="ss-time" value="'+(_hrsOk(ss.sessTime)||'')+'" placeholder="hrs" step=".5" min=".5" max="12" onchange="_sessHrsChange(this)"></label>'
        +'<button class="sb-btn sb-end" onclick="confirmEndSession()">End &amp; Save</button>'
        +'<button class="sb-btn sb-out" onclick="confirmDiscard()" title="Discard this session"><span class="sb-t">Discard</span><span class="sb-x">'+ic('x',20)+'</span></button>'
        +'</div>';
    }
  }
  // Supervision sticky bar — SUP only
  let supBar='';
  if(isSup&&!_supSessMode){
    const sv=getSupState();
    if(!sv.clientId||sv.clientId!==selectedClientId){setSupState({clientId:selectedClientId,date:_todayLocal(),supType:'overlap',setting:'therapy',started:false});}
    const sv2=getSupState();
    const _supTypeLabels={overlap:'1:1 Overlap',clinic:'Clinic',school:'School Observation'};
    const supTypeOpts=['overlap','clinic','school'].map(v=>'<option value="'+v+'"'+(sv2.supType===v?' selected':'')+'>'+_supTypeLabels[v]+'</option>').join('');
    const _svSetting=sv2.setting||'therapy';
    if(!sv2.started){
      supBar='<div id="sess-sticky" class="sb sb-idle sb-sup sb-mn">'
        +'<div class="sb-cell sb-st"><small>NOT STARTED</small><b><span class="sb-nm">'+esc(c.name)+'</span></b></div>'
        +'<label class="sb-cell"><small>Date</small><input type="date" id="sv-date" value="'+sv2.date+'" onchange="updateSupState(\'date\',this.value)"></label>'
        +'<div class="sb-panel '+(sv2.supType==='school'?'sb-ms':'sb-m1')+'"><span class="sb-pt">'+ic('eye',14)+'Supervise</span><div class="sb-two">'
          +'<label class="sb-cell"><small>Type</small><select id="sv-type" onchange="updateSupState(\'supType\',this.value);updateSupState(\'setting\',this.value===\'school\'?\'school\':\'therapy\');var _p=this.closest(\'.sb-panel\');if(_p){_p.classList.toggle(\'sb-ms\',this.value===\'school\');_p.classList.toggle(\'sb-m1\',this.value!==\'school\');}">'+supTypeOpts+'</select></label>'
          +'<button class="sb-btn sb-go unlock-exempt" onclick="startSupervision()">'+ic('player-play',16)+' Start supervision</button>'
        +'</div></div>'
        +'<div class="sb-panel '+(_supSessSetting==='shadow'?'sb-ms':'sb-m1')+'"><span class="sb-pt">'+_icSetting(_supSessSetting==='shadow',14)+'Cover as therapist</span><div class="sb-two sb-three">'
          +'<div class="sb-sw unlock-exempt" role="group" aria-label="Session type"><button type="button" class="unlock-exempt'+(_supSessSetting!=='shadow'?' on':'')+'" onclick="_supSessSetting=\'therapy\';render()">'+ic('user',16)+'1:1</button><button type="button" class="unlock-exempt'+(_supSessSetting==='shadow'?' on':'')+'" onclick="_supSessSetting=\'shadow\';render()">'+ic('school',16)+'Shadow</button></div>'
          +'<label class="sb-cell sb-hrs"><small>Hours</small><input type="number" id="sv-hrs" class="unlock-exempt" value="'+esc(String(_supSessHrs||''))+'" placeholder="hrs" step=".5" min=".5" max="12" oninput="_supSessHrs=this.value" onchange="_supSessHrs=this.value;this.closest(\'.sb-cell\').classList.remove(\'sb-need\')"></label>'
          +'<button class="sb-btn sb-cov unlock-exempt" onclick="startSessionAsSup()" title="'+(_supSessSetting==='shadow'?'Start a School Shadow session as therapist':'Start a 1:1 session as therapist')+'">'+ic('player-play',16)+(_supSessSetting==='shadow'?' Start Shadow session':' Start 1:1 session')+'</button>'
        +'</div></div>'
        +'</div>';
    } else {
      const supTypeLabel=({overlap:'1:1 Overlap',clinic:'Clinic',school:'School Observation'})[sv2.supType||'overlap']||'1:1 Overlap';
      const _svSettingActive=sv2.setting||'therapy';
      const supSettingBadge='';
      _bandShadow=(_svSettingActive==='school'||sv2.supType==='school');
      supBar='<div id="sess-sticky" class="sb sb-active sb-sup '+(_bandShadow?'sb-ms':'sb-m1')+'">'
        +'<div class="sb-cell sb-st"><small><span class="sb-lg">SUPERVISION IN PROGRESS</span><span class="sb-sm">SUPERVISING · '+(({overlap:'1:1',clinic:'CLINIC',school:'SCHOOL'})[sv2.supType||'overlap']||'1:1')+'</span></small><b><span class="sb-nm">'+esc(c.name)+'</span><span class="sb-badge">'+_icSetting(_bandShadow,14)+supTypeLabel+'</span></b></div>'
        +'<div class="sb-cell sb-hide-ph"><small>Date</small><b>'+fmtDateShort(sv2.date)+'</b></div>'
        +'<button class="sb-btn sb-cov unlock-exempt" onclick="finishSupervision()"><span class="sb-lg">'+ic('file-text',16)+' Finish &amp; Preview</span><span class="sb-sm">'+ic('file-text',16)+' Finish</span></button>'
        +'<button class="sb-btn sb-out unlock-exempt" onclick="confirmCancelSupervision()" title="Cancel this supervision visit"><span class="sb-t">Cancel</span><span class="sb-x">'+ic('x',20)+'</span></button>'
        +'</div>';
    }
    stickyBar=supBar;
  }
  // TX notification badge
  const txNotif=(c.supNotif&&!isSup)?'<div class="alert" style="background:#eef6fb;border:1p'+'x solid #b8dcef;color:#1a6f94;margin-bottom:8px;display:flex;align-items:center;gap:10px">'+ic('bell',16)+'<span><strong>Supervisor updated this client on '+esc(fmtDateShort(String(c.supNotif.date||'').slice(0,10)))+'</strong> ('+esc(c.supNotif.supType)+') — '+c.supNotif.count+' change'+(c.supNotif.count!==1?'s':'')+' made'+(c.supNotif.toilet?', incl. the toilet program (see the Toilet tab)':'')+'.</span> <button class="btn btn-xs btn-outline no-print" style="margin-left:auto" onclick="dismissSupNotif()">Dismiss</button></div>':'';
  const _lsSess=DB.sessions.filter(function(s){return s.clientId===selectedClientId;}).slice().sort(function(a,b){return (''+(b.createdAt||b.date)).localeCompare(''+(a.createdAt||a.date));})[0];
  const _lsInfo=_lsSess?'<span style="font-size:.72rem;color:var(--muted);white-space:nowrap" title="Most recent session recorded">'+ic('clock',13)+' '+_fmtWhen(_lsSess.createdAt||_lsSess.date)+(_lsSess.txName?' · '+esc(_lsSess.txName.split(' ')[0]):'')+'</span>':'';
  var _supU=(DB.users||[]).find(function(u){return u.id===c.supervisor;});
  var _chInfo=esc(_supU?_supU.name:'No supervisor')+(_lsSess?' \u00b7 last session '+_fmtWhen(_lsSess.createdAt||_lsSess.date)+(_lsSess.txName?', '+esc(_lsSess.txName.split(' ')[0]):''):' \u00b7 no sessions yet');
  const modeBand=(_bandShadow===null)?'':'<div class="mode-band '+(_bandShadow?'sb-ms':'sb-m1')+'" id="mode-band" role="status">'+_icSetting(_bandShadow,18)+'<span>'+(_bandShadow?'SCHOOL SHADOW':'1:1 THERAPY')+'</span></div>';
  // B4: the child's name is shown ONCE. With a session strip the name lives in the strip (the page header only holds the diagnosis, supervisor / last session line and the menu); without a strip (admin, view only) the header shows the name. The name is also kept for printing.
  var _ini=(c.name||'?').trim().charAt(0).toUpperCase()||'?';
  var _hasStrip=!!stickyBar;
  var _dxChip=(c.diagnosis||'').trim()?'<span class="badge badge-gray ch2-dx" title="'+esc(c.diagnosis)+'">'+esc(c.diagnosis)+'</span>':'';
  var _ageT=_ageTxt(c.dob);if(_ageT)_dxChip+='<span class="badge badge-gray ch2-age" title="Age today">'+esc(_ageT)+'</span>'; // v-ES age from date of birth
  var _head='<div class="client-head2 ch2'+(_hasStrip?' ch2-nm0':'')+'"><div class="ch2-l">'
    +(_hasStrip?'<h2 class="ch-pn">'+esc(c.name)+'</h2>':'<div class="ch2-name"><span class="cl-av ch2-av" aria-hidden="true">'+esc(_ini)+'</span><h2>'+esc(c.name)+'</h2></div>')
    +'<div class="ch2-sub">'+_dxChip+'<span class="ch-info">'+_chInfo+'</span></div></div>'+_chMenuHtml(c)+'</div>';
  var _notToday=(_workDate()!==_todayLocal())?'<div class="alert alert-warn no-print al-ic" style="margin-bottom:10px">'+ic('calendar',16)+'<span>Recording for <strong>'+_drFmtD(_workDate())+'</strong> (not today) \u2014 everything you save in this visit is dated <strong>'+_drFmtD(_workDate())+'</strong>. Change the date in the bar above if that\u2019s not right.</span></div>':'';
  var _noMonth=['schoolinfo','schoolshadow'].includes(selectedTab);
  var _monthRow=(_noMonth||selectedTab==='report')?'':'<div class="no-print graph-month-row" style="display:flex;align-items:center;gap:6px;padding:0 2px 6px;justify-content:flex-end"><span class="gm-lab">'+ic('calendar',15)+' Graphs:</span><input type="month" class="unlock-exempt" style="padding:3px 7px;border:1px solid var(--border);border-radius:6px;font-size:.8rem;width:auto" value="'+graphMonth+'" onchange="graphMonth=this.value;render()"><button class="btn btn-sm '+(graphMonth===''?'btn-primary':'btn-outline')+' unlock-exempt" onclick="graphMonth=\'\';render()">All</button></div>';
  return modeBand+stickyBar+_head+_notToday+flagBanner+txNotif+'<div class="tabs" id="cv-tabs">'+tabHtml+'</div>'+_monthRow+'<div id="tab-content"'+(isViewOnly()?' class="view-only-mode"':(isSessionActive()?'':' class="session-locked"'))+'>'+(_noMonth?'':'<div class="view-only-banner">'+ic('eye',16)+' View only \u2014 '+_viewOnlyWhy()+'</div>')+renderTab()+'</div><div id="modal-area"></div>';
}
function _isDemoClient(cid){try{var c=(DB.clients||[]).find(function(x){return x.id===cid;});return !!c&&(c.name||'').trim().toLowerCase()==='demo client';}catch(e){return false;}}
function isViewOnly(){
  if(!currentUser||!selectedClientId)return false;
  // Demo Client is a shared sandbox: usable by everyone (except admin, who stays view-only) for testing.
  if(_isDemoClient(selectedClientId))return currentUser.role==='admin';
  if(currentUser.role==='admin')return true;
  if(currentUser.role==='qcd'){
    const ac=currentUser.assignedClients||[];
    if(!ac.includes(selectedClientId))return _coverMode(selectedClientId)!=='record'; // v-CN: cover day = can record
    return false;
  }
  // directors can edit all clients
  if(currentUser.role==='director')return false;
  // supervisors can view all but only edit assigned clients
  if(currentUser.role==='supervisor'){
    const ac=currentUser.assignedClients||[];
    if(!ac.includes(selectedClientId)){
      // v-CN: on a cover day a supervisor can run a session (as therapist) on someone else's case, not change the program
      const _cs=getSessState();return !(_coverMode(selectedClientId)==='record'&&_cs&&_cs.started&&_cs.clientId===selectedClientId);
    }
    return false;
  }
  // v-CN: therapists on a case they cover: read-only before the cover day, normal on the cover day
  if(['junior','senior'].includes(currentUser.role)&&!(currentUser.assignedClients||[]).includes(selectedClientId)){return _coverMode(selectedClientId)!=='record';}
  return false;
}
function isSessionActive(){
  if(!currentUser)return false;
  const isSup=['supervisor','director'].includes(currentUser.role);
  return isSup?(!!getSupState().started||!!getSessState().started):!!getSessState().started;
}

// ── Session guard — call at top of any data-entry function ──
function requireActiveSession(){
  const isSup=['supervisor','director'].includes(currentUser&&currentUser.role||'');
  if(isSup){
    const sv=getSupState();
    const ss=getSessState();
    if((sv.started&&sv.clientId===selectedClientId)||(ss.started&&ss.clientId===selectedClientId))return true;
    toast('⚠ Start a supervision visit or a session first before recording data.','error',3500);
    return false;
  } else {
    const ss=getSessState();
    if(!ss.started||ss.clientId!==selectedClientId){
      toast('⚠ Start a session first before recording data.','error',3500);
      return false;
    }
    return true;
  }
}
