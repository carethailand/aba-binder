// ════════════════════════════════════════════════
// ADMIN
// ════════════════════════════════════════════════
function setAdminSection(s){adminSection=s;render();if(s==='data')setTimeout(renderStorageBar,60);}
function showAddUserModal(){
  modal('<div style="padding:6px">'
    +'<h3 style="margin-bottom:4px">Add New User</h3>'
    +'<p style="font-size:.8rem;color:var(--muted);margin-bottom:12px">Creates a Supabase Auth account. Share the email &amp; temp password with the staff member.</p>'
    +'<label style="display:block;margin-bottom:8px">Full name<input id="au-n" type="text" style="display:block;width:100%;margin-top:4px"></label>'
    +'<label style="display:block;margin-bottom:8px">Email<input id="au-email" type="email" placeholder="staff@clinic.com" style="display:block;width:100%;margin-top:4px"></label>'
    +'<label style="display:block;margin-bottom:8px">Temp Password<input id="au-p" type="text" placeholder="min 6 chars" style="display:block;width:100%;margin-top:4px"></label>'
    +'<label style="display:block;margin-bottom:14px">Role<select id="au-r" style="display:block;width:100%;margin-top:4px"><option value="junior">Junior TX</option><option value="senior">Senior TX</option><option value="qcd">QCD</option><option value="supervisor">Supervisor</option><option value="director">Director</option><option value="admin">Admin</option></select></label>'
    +'<div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn btn-outline" onclick="closeModal()">Cancel</button><button class="btn btn-green" onclick="createAuthUser()">Create Account</button></div>'
    +'</div>');
}
function renderAdmin(){
  const _asNav='<div class="tabs" style="margin-bottom:16px">'
    +'<button class="tab '+(adminSection==='staff'?'active':'')+'" onclick="setAdminSection(\'staff\')">👥 Staff &amp; Access</button>'
    +'<button class="tab '+(adminSection==='cover'?'active':'')+'" onclick="setAdminSection(\'cover\')">🗓 Cover</button>'
    +'<button class="tab '+(adminSection==='data'?'active':'')+'" onclick="setAdminSection(\'data\')">💾 Data &amp; Storage</button>'
    +'</div>';
  const _asStaff=_asStaffHtml();
  const _asData='<div class="card"><h3 style="margin-bottom:10px">Data &amp; Storage</h3>'
    +'<div id="storage-bar" style="margin-bottom:12px"></div>'
    +'<div style="display:flex;gap:8px;flex-wrap:wrap">'
    +'<button class="unlock-exempt btn btn-outline" onclick="exportDB()">⬇ Full Export</button>'
    +'</div>'
    +'<hr style="margin:14px 0;border:none;border-top:1px solid var(--border)">'
    +'<h4 style="margin-bottom:8px;font-size:.9rem">📦 Archive Client Data</h4>'
    +'<p style="font-size:.8rem;color:var(--muted);margin-bottom:10px">Select a client and date range to generate a read-only offline HTML archive. 1:1 data (by care period) and School Shadow (by school term) are archived separately. 💻 Please use a computer, not a phone.</p>'
    +'<button class="unlock-exempt btn btn-outline" onclick="showArchiveModal(\'oneone\')">📦 Archive 1:1 data…</button> '
    +'<button class="unlock-exempt btn btn-outline" onclick="showArchiveModal(\'school\')">🏫 Archive School Shadow…</button>'
    +' <button class="unlock-exempt btn btn-outline" onclick="showCleanUpFile(null,\'oneone\')">🧹 Clean up 1:1 data from a file…</button>'
    +' <button class="unlock-exempt btn btn-outline" onclick="showCleanUpFile(null,\'school\')">🧹 Clean up School Shadow from a file…</button>'
    +' <button class="unlock-exempt btn btn-outline" onclick="showLoadArchive()">📂 Load an archive back…</button>'
    +'</div>';
  return '<h2 style="margin-bottom:16px">⚙ Admin</h2>'+_asNav+(adminSection==='data'?_asData:adminSection==='cover'?_cvAdminHtml():_asStaff)+'<div id="modal-area"></div>';
}
// ── ADMIN: Staff & Access (v-CP) ──
// Every change here saves ONE column with PATCH (role / active / assigned_clients) and the screen only changes after the
// database confirms. Case lists are merged with the latest server copy first, so two admins editing at once don't overwrite each other.
var _asView='staff',_asQuery='',_asRole='',_asFormerOpen=false,_ac=null;
var _asRoleLabel={junior:'Junior TX',senior:'Senior TX',qcd:'QCD',supervisor:'Supervisor',director:'Director',admin:'Admin'};
function _asParseAc(v){return Array.isArray(v)?v:(typeof v==='string'&&v?v.replace(/[{}]/g,'').split(',').map(function(x){return x.trim();}).filter(Boolean):[]);}
async function _asPatchUser(id,cols){var r=await sbFetch('users','PATCH',cols,'id=eq.'+encodeURIComponent(id));return Array.isArray(r)&&r.length===1;}
function _asCanAssign(u){return ['junior','senior','qcd','supervisor'].includes(u.role);}
function _asRank(u){var m={director:0,admin:1,supervisor:2,qcd:3,senior:4,junior:5};return m[u.role]!=null?m[u.role]:99;}
function _asSorted(list){return list.slice().sort(function(a,b){return _asRank(a)-_asRank(b)||(a.name||'').localeCompare(b.name||'');});}
function _asMatch(u){var q=_asQuery.trim().toLowerCase();if(_asRole&&u.role!==_asRole)return false;if(!q)return true;return ((u.name||'')+' '+(u.email||'')+' '+(u.username||'')).toLowerCase().indexOf(q)>=0;}
function _asUserRow(u,former){
  var ac=u.assignedClients||[];
  var tags=_asCanAssign(u)?(ac.length?ac.map(function(id){var c=DB.clients.find(function(x){return x.id===id;});return c?'<span style="font-size:.73rem;padding:2px 9px;border-radius:10px;background:var(--primary-light);color:#234b63">'+esc(c.name)+'</span>':'';}).join(' '):'<span style="font-size:.78rem;color:var(--muted)">none yet</span>'):'<span style="font-size:.78rem;color:var(--muted);font-style:italic">all cases</span>';
  var roleSel='<select class="role-select unlock-exempt" style="width:150px;flex:none" data-uid="'+u.id+'" onchange="changeRole(this.dataset.uid,this.value)">'+Object.keys(_asRoleLabel).map(function(r){return '<option value="'+r+'"'+(u.role===r?' selected':'')+'>'+_asRoleLabel[r]+'</option>';}).join('')+'</select>';
  var auth=u.authId?'<span style="font-size:.7rem;background:#e2f2df;color:#2f6b2c;padding:1px 7px;border-radius:9px;font-weight:600">✓ Secure login</span>':(former?'<span style="font-size:.7rem;background:#eef0f3;color:#6b7280;padding:1px 7px;border-radius:9px">old login</span>':'<span style="font-size:.7rem;background:#fbeecb;color:#8a6410;padding:1px 7px;border-radius:9px;font-weight:600">⚠ Legacy</span> <button style="font-size:.68rem;background:#e6a71f;color:#fff;border:none;padding:1px 8px;border-radius:5px;cursor:pointer" data-uid="'+u.id+'" onclick="showSetupAuthModal(this.dataset.uid)">Upgrade</button>');
  var btn=former?'<button class="btn btn-sm unlock-exempt" style="font-size:.72rem;background:#4fa14a;color:#fff;border:none;padding:3px 10px;border-radius:6px;white-space:nowrap" data-uid="'+u.id+'" onclick="reactivateUser(this.dataset.uid)">▶ Reactivate</button>'
    :'<button class="btn btn-sm btn-outline unlock-exempt" style="font-size:.72rem;color:#d84a3a;border-color:#eba99d;white-space:nowrap" data-uid="'+u.id+'" onclick="deactivateUser(this.dataset.uid)">Deactivate</button>';
  return '<div style="padding:10px 0;border-top:1px solid var(--border)'+(former?';opacity:.8':'')+'"><div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap"><div style="flex:1;min-width:170px"><div style="font-weight:600">'+esc(u.name)+'</div><div style="font-size:.76rem;color:var(--muted)">'+esc(u.email||u.username||'—')+' &nbsp;'+auth+'</div></div>'+roleSel+btn+'</div>'
    +(former?'':'<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:7px"><span style="font-size:.76rem;color:var(--muted)">Cases'+(_asCanAssign(u)?' ('+ac.length+')':'')+':</span>'+tags+(_asCanAssign(u)?'<button class="btn btn-outline btn-sm unlock-exempt" style="font-size:.72rem;padding:2px 10px" data-uid="'+u.id+'" onclick="_asEditCases(this.dataset.uid)">Edit cases</button>':'')+'</div>')+'</div>';
}
var _asGroupLabel={director:'Directors',admin:'Admins',supervisor:'Supervisors',qcd:'QCDs',senior:'Senior TX',junior:'Junior TX',other:'Other'};
function _asGroupHead(label,n){return '<div style="font-size:.72rem;font-weight:700;letter-spacing:.07em;text-transform:uppercase;color:var(--muted);padding:0 0 6px">'+esc(label)+' · '+n+'</div>';}
function _asListHtml(){
  if(_asView==='case')return _asCaseHtml();
  var all=_asSorted(DB.users.filter(_asMatch)),act=all.filter(function(u){return u.active!==false;}),form=all.filter(function(u){return u.active===false;});
  var known=['director','admin','supervisor','qcd','senior','junior'],h='';
  known.concat(['other']).forEach(function(r){
    var g=act.filter(function(u){return r==='other'?known.indexOf(u.role)<0:u.role===r;});if(!g.length)return;
    h+='<div class="card" style="margin-bottom:14px">'+_asGroupHead(_asGroupLabel[r],g.length)+g.map(function(u){return _asUserRow(u,false);}).join('')+'</div>';
  });
  if(!act.length)h+='<div class="card" style="margin-bottom:14px"><p style="color:var(--muted)">No staff match.</p></div>';
  if(form.length)h+='<div class="card"><details'+(_asFormerOpen?' open':'')+' ontoggle="_asFormerOpen=this.open"><summary style="cursor:pointer;font-size:.9rem;padding:2px 0">Former staff ('+form.length+') <span style="font-size:.76rem;color:var(--muted)">inactive accounts and old logins. Their names stay on past sessions.</span></summary>'+form.map(function(u){return _asUserRow(u,true);}).join('')+'</details></div>';
  return h;
}
function _asCaseHtml(){
  var q=_asQuery.trim().toLowerCase(),t=_todayLocal();
  var cs=(DB.clients||[]).filter(function(c){return !q||(c.name||'').toLowerCase().indexOf(q)>=0;});
  if(!cs.length)return '<div class="card"><p style="color:var(--muted)">No cases match.</p></div>';
  var supName={};(DB.users||[]).forEach(function(u){supName[u.id]=u.name;});
  var groups={},UN='__unassigned__';cs.forEach(function(c){var k=(c.supervisor&&supName[c.supervisor])?c.supervisor:UN;(groups[k]=groups[k]||[]).push(c);});
  var keys=Object.keys(groups).filter(function(k){return k!==UN;}).sort(function(a,b){return (supName[a]||'').localeCompare(supName[b]||'');});if(groups[UN])keys.push(UN);
  return keys.map(function(k){
    var rows=groups[k].sort(function(a,b){return (a.name||'').localeCompare(b.name||'');}).map(function(c){
      var txs=_asSorted((DB.users||[]).filter(function(u){return u.active!==false&&['junior','senior','qcd'].includes(u.role)&&(u.assignedClients||[]).includes(c.id);}));
      var cov=(DB.cover||[]).filter(function(r){return r.clientId===c.id&&r.date===t;}).map(function(r){return (DB.users||[]).find(function(u){return u.id===r.userId;});}).filter(Boolean);
      var chips=txs.map(function(u){return '<span style="font-size:.76rem;padding:2px 9px;border-radius:10px;background:#eef2f7;color:#374151">'+esc(u.name)+'</span>';}).join(' ')
        +cov.map(function(u){return ' <span style="font-size:.76rem;padding:2px 9px;border-radius:10px;background:#e3f3df;color:#2f6b2c">Cover today: '+esc(u.name)+'</span>';}).join('')
        +(!txs.length&&!cov.length?'<span style="font-size:.76rem;padding:2px 9px;border-radius:10px;background:#fbeecb;color:#8a6410">No therapist assigned</span>':'');
      return '<div style="padding:9px 0;border-top:1px solid var(--border);display:flex;align-items:center;gap:10px;flex-wrap:wrap"><div style="font-weight:600;min-width:90px">'+esc(c.name)+'</div><div style="flex:1;display:flex;gap:5px;flex-wrap:wrap">'+chips+'</div></div>';
    }).join('');
    return '<div class="card" style="margin-bottom:14px">'+_asGroupHead(k===UN?'Unassigned':supName[k],groups[k].length)+rows+'</div>';
  }).join('');
}
function _asStaffHtml(){
  var nAct=DB.users.filter(function(u){return u.active!==false;}).length;
  var bs=function(v,l){return '<button class="btn btn-sm '+(_asView===v?'btn-primary':'btn-outline')+' unlock-exempt" onclick="_asSetView(\''+v+'\')">'+l+'</button>';};
  var roleOpts='<option value="">All roles</option>'+Object.keys(_asRoleLabel).map(function(r){return '<option value="'+r+'"'+(_asRole===r?' selected':'')+'>'+_asRoleLabel[r]+'</option>';}).join('');
  return '<div class="card" style="margin-bottom:14px"><div style="display:flex;align-items:center;gap:10px;margin-bottom:10px;flex-wrap:wrap"><h3 style="flex:1;margin:0;min-width:140px">Staff &amp; Access</h3><button class="btn btn-green btn-sm" onclick="showAddUserModal()">＋ Add User</button></div>'
    +'<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px"><input type="text" id="as-q" class="unlock-exempt" placeholder="'+(_asView==='case'?'Search a case':'Search a name or email')+'" value="'+esc(_asQuery)+'" oninput="_asQ(this.value)" style="flex:1;min-width:160px">'
    +(_asView==='case'?'':'<select class="unlock-exempt" onchange="_asRoleF(this.value)" style="width:140px">'+roleOpts+'</select>')+'</div>'
    +'<div style="display:flex;align-items:center;gap:6px;margin-bottom:4px">'+bs('staff','By staff')+bs('case','By case')+'<span style="margin-left:auto;font-size:.76rem;color:var(--muted)">'+nAct+' active staff</span></div>'
    +'<p style="font-size:.78rem;color:var(--muted);margin:4px 0 0">'+(_asView==='case'?'Cases grouped by supervisor. Change assignments from By staff → Edit cases.':'Grouped by role. Junior/Senior TX only see assigned cases. Use Edit cases to change them.')+'</p></div>'
    +'<div id="as-list">'+_asListHtml()+'</div>';
}
function _asRefreshList(){var e=document.getElementById('as-list');if(e)e.innerHTML=_asListHtml();}
function _asQ(v){_asQuery=v;_asRefreshList();}
function _asRoleF(v){_asRole=v;_asRefreshList();}
function _asSetView(v){_asView=v;_asQuery='';render();}
// role / active: one column, confirmed before the screen changes
async function changeRole(userId,newRole){
  const u=DB.users.find(x=>x.id===userId);if(!u)return;
  if(userId===(currentUser&&currentUser.id)&&!['director','admin'].includes(newRole)){toast("You can't lower your own role.",'error');render();return;}
  if(!(await _asPatchUser(userId,{role:newRole}))){toast('⚠ Could not change the role. Nothing was changed — please check your connection and try again.','error',6000);render();return;}
  u.role=newRole;toast('Role updated ✓');render();
}
// edit cases: tick-list + Save
function _asEditCases(uid){
  const u=DB.users.find(x=>x.id===uid);if(!u)return;
  const cur=(u.assignedClients||[]).slice();
  _ac={uid:uid,sel:{},orig:{},q:''};cur.forEach(function(id){_ac.sel[id]=1;_ac.orig[id]=1;});
  modal('<div id="ac-box" style="width:100%;max-width:440px">'+_acHtml()+'</div>');
}
function _acHtml(){
  const u=DB.users.find(x=>x.id===_ac.uid)||{name:''};const q=_ac.q.trim().toLowerCase();
  const cs=(DB.clients||[]).slice().sort(function(a,b){return (a.name||'').localeCompare(b.name||'');}).filter(function(c){return !q||(c.name||'').toLowerCase().indexOf(q)>=0||_ac.sel[c.id];});
  const n=Object.keys(_ac.sel).length;
  return '<h3 style="margin-bottom:8px">Cases for '+esc(u.name)+'</h3><input type="text" id="ac-q" class="unlock-exempt" placeholder="Search a case" value="'+esc(_ac.q)+'" oninput="_acQ(this.value)" style="width:100%;margin-bottom:8px">'
    +'<div style="max-height:46vh;overflow-y:auto;display:flex;flex-wrap:wrap;gap:6px">'+cs.map(function(c){const on=!!_ac.sel[c.id];return '<button type="button" class="unlock-exempt" onclick="_acTog(\''+c.id+'\')" style="cursor:pointer;padding:5px 11px;border-radius:9px;font-size:.82rem;border:1.5px solid '+(on?'var(--primary)':'var(--border)')+';background:'+(on?'var(--primary-light)':'#fff')+';color:'+(on?'#0f4c6b':'var(--text)')+';font-weight:'+(on?'700':'400')+'">'+(on?'✓ ':'')+esc(c.name)+'</button>';}).join('')+'</div>'
    +'<div style="font-size:.8rem;color:var(--muted);margin-top:8px">'+n+' case'+(n===1?'':'s')+' ticked.</div>'
    +'<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px"><button class="btn btn-outline" onclick="closeModal()">Cancel</button><button class="btn btn-primary" onclick="_acSave()">Save</button></div>';
}
function _acDraw(){const b=document.getElementById('ac-box');if(!b)return;const f=document.activeElement&&document.activeElement.id==='ac-q';const pos=f?document.activeElement.selectionStart:0;b.innerHTML=_acHtml();if(f){const i=document.getElementById('ac-q');if(i){i.focus();try{i.setSelectionRange(pos,pos);}catch(e){}}}}
function _acQ(v){_ac.q=v;_acDraw();}
function _acTog(id){if(_ac.sel[id])delete _ac.sel[id];else _ac.sel[id]=1;_acDraw();}
async function _acSave(){
  const u=DB.users.find(x=>x.id===_ac.uid);if(!u)return;
  const added=Object.keys(_ac.sel).filter(function(id){return !_ac.orig[id];}),removed=Object.keys(_ac.orig).filter(function(id){return !_ac.sel[id];});
  if(!added.length&&!removed.length){closeModal();return;}
  // read the latest list first, apply only this change on top of it
  let latest=null;
  try{const rows=await sbFetch('users','GET',null,'select=assigned_clients&id=eq.'+encodeURIComponent(u.id));if(Array.isArray(rows)&&rows.length===1)latest=_asParseAc(rows[0].assigned_clients);}catch(e){}
  if(latest===null){toast('⚠ Could not read the latest list. Nothing was changed — please check your connection and try again.','error',6000);return;}
  let merged=latest.filter(function(id){return removed.indexOf(id)<0;});added.forEach(function(id){if(merged.indexOf(id)<0)merged.push(id);});
  if(!(await _asPatchUser(u.id,{assigned_clients:merged}))){toast('⚠ Could not save the cases. Nothing was changed — please check your connection and try again.','error',6000);return;}
  u.assignedClients=merged;closeModal();toast('Cases saved ✓');render();
}
function renderStorageBar(){
  try{
    const used=new Blob([localStorage.getItem(STORE_KEY)||'']).size;
    const pct=Math.round(used/5e6*100);
    const color=pct>80?'#d84a3a':pct>60?'#c98a12':'#4fa14a';
    const el=document.getElementById('storage-bar');
    if(el)el.innerHTML='<div style="display:flex;align-items:center;gap:8px"><span style="font-size:.8rem;color:var(--muted)">Storage used:</span><div style="flex:1;background:#e6e9ee;border-radius:4px;height:8px"><div style="width:'+Math.min(pct,100)+'%;background:'+color+';height:8px;border-radius:4px;transition:width .3s"></div></div><span style="font-size:.8rem;font-weight:600;color:'+color+'">'+Math.round(used/1024)+'KB / ~5MB ('+pct+'%)</span></div>';
  }catch(e){}
}
setTimeout(renderStorageBar,50);

async function createAuthUser(){
  const n=document.getElementById('au-n').value.trim();
  const emailEl=document.getElementById('au-email');
  const email=emailEl?emailEl.value.trim():'';
  const pw=document.getElementById('au-p').value;
  const role=document.getElementById('au-r').value;
  if(!n||!email||!pw){toast('All fields required','error');return;}
  if(pw.length<6){toast('Password must be at least 6 characters','error');return;}
  if(DB.users.find(x=>x.email===email)){toast('Email already in use','error');return;}
  toast('Creating account…');
  const {data,error}=await _signUpNoSwitch(email,pw);
  if(error){toast('⚠ '+error.message,'error',6000);return;}
  const authId=data.user&&data.user.id;
  if(!authId){toast('⚠ No ID returned — disable email confirmation in Supabase Auth → Settings → Auth','error',7000);return;}
  const nu={id:uid(),name:n,email,authId,role,assignedClients:[],active:true};
  DB.users.push(nu);
  await sbSaveUser(nu);
  toast(n+' added ✓ Share their email & temp password.','success',4000);
  document.getElementById('au-n').value='';
  if(emailEl)emailEl.value='';
  document.getElementById('au-p').value='';
  render();
}
function showSetupAuthModal(userId){
  const u=DB.users.find(x=>x.id===userId);if(!u)return;
  window._setupAuthId=userId;
  modal('<div style="padding:8px">'
    +'<h3 style="margin-bottom:8px">🔐 Upgrade Login for '+esc(u.name)+'</h3>'
    +'<p style="font-size:.83rem;color:var(--muted);margin-bottom:14px">Enter their email and a temp password. They can change it after logging in.</p>'
    +'<label style="display:block;margin-bottom:8px">Email<input id="sah-email" type="email" value="'+esc(u.email||'')+'" style="display:block;width:100%;margin-top:4px"></label>'
    +'<label style="display:block;margin-bottom:14px">Temp Password<input id="sah-pw" type="text" style="display:block;width:100%;margin-top:4px" placeholder="min 6 chars"></label>'
    +'<div style="display:flex;gap:8px">'
    +'<button class="btn btn-green" onclick="confirmSetupAuth()">Create Auth Account</button>'
    +'<button class="btn btn-outline" onclick="closeModal()">Cancel</button>'
    +'</div></div>');
}
async function confirmSetupAuth(){
  const email=document.getElementById('sah-email').value.trim();
  const pw=document.getElementById('sah-pw').value;
  const userId=window._setupAuthId;
  if(!email||!pw||pw.length<6){toast('Email and password (min 6 chars) required','error');return;}
  const u=DB.users.find(x=>x.id===userId);if(!u)return;
  toast('Creating auth account…');
  const {data,error}=await _signUpNoSwitch(email,pw);
  const authId=data&&data.user&&data.user.id;
  if(!authId){toast('⚠ '+(error?error.message:'No auth ID returned — email rate limit?'),'error',7000);return;}
  if(error)toast('⚠ Confirmation email failed (rate limit) — account created. Run SQL to confirm.','error',5000);
  u.email=email;u.authId=authId;u.password=null;
  const _saved=await sbSaveUser(u);
  if(_saved===null){toast('⚠ Auth account created but failed to save to database — check console.','error',8000);return;}
  closeModal();
  toast(u.name+' upgraded to secure login ✓','success',4000);
  render();
}
function showUpgradeModal(){
  const u=currentUser;if(!u)return;
  modal('<div style="padding:8px">'
    +'<h3 style="margin-bottom:8px">🔐 Upgrade Your Login</h3>'
    +'<p style="font-size:.83rem;color:var(--muted);margin-bottom:14px">Set your email and a new password. You\'ll use these to log in from now on.</p>'
    +'<label style="display:block;margin-bottom:8px">Your Email<input id="ug-email" type="email" value="'+esc(currentUser.email||'')+'" style="display:block;width:100%;margin-top:4px"></label>'
    +'<label style="display:block;margin-bottom:14px">New Password<input id="ug-pw" type="password" style="display:block;width:100%;margin-top:4px" placeholder="min 6 chars"></label>'
    +'<div style="display:flex;gap:8px">'
    +'<button class="btn btn-green" onclick="confirmUpgradeSelf()">Upgrade My Login</button>'
    +'<button class="btn btn-outline" onclick="closeModal()">Later</button>'
    +'</div></div>');
}
async function confirmUpgradeSelf(){
  const email=document.getElementById('ug-email').value.trim();
  const pw=document.getElementById('ug-pw').value;
  if(!email||!pw||pw.length<6){toast('Email and password (min 6 chars) required','error');return;}
  toast('Upgrading…');
  const {data,error}=await _supa.auth.signUp({email,password:pw,options:{emailRedirectTo:null}});
  const authId=data&&data.user&&data.user.id;
  if(!authId){toast('⚠ '+(error?error.message:'No auth ID returned'),'error',7000);return;}
  if(error)toast('⚠ Email could not be sent (rate limit) — account created! Ask admin to confirm via SQL.','error',5000);
  currentUser.email=email;currentUser.authId=authId;currentUser.password=null;
  await sbSaveUser(currentUser);
  closeModal();
  const b=document.getElementById('auth-upgrade-banner');if(b)b.remove();
  const cpBtn=document.getElementById('btn-change-pw');if(cpBtn)cpBtn.style.display='';
  toast('Login upgraded! Use your email next time ✓','success',5000);
}
async function sendPasswordReset(email){
  if(!email){toast('No email on file for this user','error');return;}
  const redirectTo=window.location.origin+window.location.pathname;
  const {error}=await _supa.auth.resetPasswordForEmail(email,{redirectTo});
  if(error){toast('⚠ '+error.message,'error',5000);return;}
  toast('Password reset email sent to '+email+' ✓','success',4000);
}
function showChangePasswordModal(){
  modal('<div style="padding:8px">'
    +'<h3 style="margin-bottom:8px">🔑 Change Password</h3>'
    +'<label style="display:block;margin-bottom:8px">New Password<input id="cp-pw" type="password" style="display:block;width:100%;margin-top:4px" placeholder="min 6 chars"></label>'
    +'<label style="display:block;margin-bottom:14px">Confirm<input id="cp-pw2" type="password" style="display:block;width:100%;margin-top:4px"></label>'
    +'<div style="display:flex;gap:8px">'
    +'<button class="btn btn-green" onclick="confirmChangePassword()">Save</button>'
    +'<button class="btn btn-outline" onclick="closeModal()">Cancel</button>'
    +'</div></div>');
}
async function confirmChangePassword(){
  const pw=document.getElementById('cp-pw').value;
  const pw2=document.getElementById('cp-pw2').value;
  if(!pw||pw.length<6){toast('Password must be at least 6 characters','error');return;}
  if(pw!==pw2){toast('Passwords do not match','error');return;}
  const {error}=await _supa.auth.updateUser({password:pw});
  if(error){toast('⚠ '+error.message,'error',5000);return;}
  closeModal();toast('Password updated ✓','success');
}

function deactivateUser(id){
  if(!currentUser||!['director','admin'].includes(currentUser.role)){toast('⚠ No permission');return;}
  if(id===currentUser.id){toast("Can't deactivate yourself",'error');return;}
  const u=DB.users.find(x=>x.id===id);
  if(!u)return;
  const name=u.name;
  window._pendingDeactivateId=id;
  modal('<div style="text-align:center;padding:10px"><div style="font-size:2rem;margin-bottom:8px">🔒</div><h3 style="margin-bottom:8px">Deactivate '+esc(name)+'?</h3><p style="color:var(--muted);margin-bottom:16px">They won\'t be able to log in. Account and all data are kept.</p><div style="display:flex;gap:8px;justify-content:center"><button class="btn btn-danger" onclick="closeModal();confirmDeactivate(window._pendingDeactivateId)">Deactivate</button><button class="btn btn-outline" onclick="closeModal()">Cancel</button></div></div>');
}
async function confirmDeactivate(id){
  const u=DB.users.find(x=>x.id===id);
  if(!u)return;
  if(!(await _asPatchUser(id,{active:false}))){toast('⚠ Could not deactivate this account. Nothing was changed — please check your connection and try again.','error',6000);return;}
  u.active=false;
  toast('Account deactivated ✓');
  render();
}
async function reactivateUser(id){
  if(!currentUser||!['director','admin'].includes(currentUser.role)){toast('⚠ No permission');return;}
  const u=DB.users.find(x=>x.id===id);
  if(!u)return;
  if(!(await _asPatchUser(id,{active:true}))){toast('⚠ Could not reactivate this account. Nothing was changed — please check your connection and try again.','error',6000);return;}
  u.active=true;
  toast('Account reactivated ✓');
  render();
}
function deleteUser(id){
  if(!currentUser||!['director','admin'].includes(currentUser.role)){toast('⚠ No permission');return;}
  if(id===currentUser.id){toast("Can't remove yourself",'error');return;}
  const u=DB.users.find(x=>x.id===id);
  const name=u?u.name:'this user';
  window._pendingDeleteId=id;
  modal('<div style="text-align:center;padding:10px"><div style="font-size:2rem;margin-bottom:8px">⚠️</div><h3 style="margin-bottom:8px">Remove '+esc(name)+'?</h3><p style="color:var(--muted);margin-bottom:16px">This cannot be undone.</p><div style="display:flex;gap:8px;justify-content:center"><button class="btn btn-danger" onclick="closeModal();sbDeleteUser(window._pendingDeleteId)">Yes, Remove</button><button class="btn btn-outline" onclick="closeModal()">Cancel</button></div></div>');
}
