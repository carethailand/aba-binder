function _medRowHtml(m){m=m||{};return '<div class="med-row"><input class="med-name" type="text" list="med-common" placeholder="Medication" value="'+esc(m.name||'')+'"><input class="med-dose" type="text" placeholder="Dose" value="'+esc(m.dose||'')+'"><input class="med-time" type="text" placeholder="Time" value="'+esc(m.time||'')+'"><label class="med-sw"><span class="med-sl">Started</span><input class="med-start" type="date" max="'+_todayLocal()+'" value="'+esc(/^\d{4}-\d{2}-\d{2}$/.test(m.start||'')?m.start:'')+'" title="Date started" aria-label="Date started"></label><button type="button" class="btn btn-xs" style="color:#a3392b;border:1px solid #e6b3aa;background:#fff" onclick="this.parentElement.remove()" title="Remove this row" aria-label="Remove this row">'+ic('x',14)+'</button></div>';}
function _svcRowHtml(x){x=x||{};return '<div class="svc-row" style="display:grid;grid-template-columns:1.2fr 1fr .8fr auto;gap:6px;margin-bottom:6px"><input class="svc-name" type="text" placeholder="Service" value="'+esc(x.name||'')+'"><input class="svc-provider" type="text" placeholder="Provider" value="'+esc(x.provider||'')+'"><input class="svc-freq" type="text" placeholder="Frequency" value="'+esc(x.freq||'')+'"><button type="button" class="btn btn-xs" style="color:#a3392b;border:1px solid #e6b3aa;background:#fff" onclick="this.parentElement.remove()" title="Remove this row" aria-label="Remove this row">'+ic('x',14)+'</button></div>';}
// v-ES: common ASD / ADHD medicines offered as suggestions in the Medication box (generic name + common brand). Look only: staff can still
// type any name, and the box saves the same plain text as before.
var _MED_COMMON=['Methylphenidate (Ritalin)','Methylphenidate long-acting (Concerta)','Atomoxetine (Strattera)','Guanfacine (Intuniv)','Clonidine (Catapres)','Lisdexamfetamine (Vyvanse)','Risperidone (Risperdal)','Aripiprazole (Abilify)','Melatonin','Sertraline (Zoloft)','Fluoxetine (Prozac)','Sodium valproate (Depakine)','Levetiracetam (Keppra)'];
function _medDatalist(){return '<datalist id="med-common">'+_MED_COMMON.map(function(n){return '<option value="'+esc(n)+'">';}).join('')+'</datalist>';}
function _addMedRow(){var el=document.getElementById('meds-container');if(el)el.insertAdjacentHTML('beforeend',_medRowHtml());}
// v-ET: one medicine line for read-only views (start date shown as dd.mm.yy when there is one)
function _medLine(m){m=m||{};return '<div style="font-size:.85rem">'+esc(m.name||'')+' — '+esc(m.dose||'')+' ('+esc(m.time||'')+')'+(m.start?' <span style="color:var(--muted)">· started '+esc(fmtDateShort(m.start))+'</span>':'')+'</div>';}
// v-ET: who may change date of birth and diagnosis (Songg 16 Dec 2026: supervisor, director, admin)
function _ciCanDobDx(){return !!currentUser&&['admin','supervisor','director'].includes(currentUser.role);}
function _ciAgeLive(){var d=document.getElementById('ci-dob'),o=document.getElementById('ci-age');if(!d||!o)return;var a=_ageTxt(d.value);o.textContent=a?'Age '+a:'';}
function _addSvcRow(){var el=document.getElementById('svcs-container');if(el)el.insertAdjacentHTML('beforeend',_svcRowHtml());}
// v-ET: DOB + diagnosis in the Case Info edit view. Supervisor / director / admin get boxes; a senior sees them as text.
function _ciDobDxHtml(c){
  if(_ciCanDobDx())return '<div class="form-row" style="margin-top:8px"><div class="fg"><label>Date of birth<input id="ci-dob" type="date" max="'+_todayLocal()+'" value="'+esc(/^\d{4}-\d{2}-\d{2}$/.test(c.dob||'')?c.dob:'')+'" oninput="_ciAgeLive()"></label><span id="ci-age" style="font-size:.78rem;color:var(--muted)">'+(_ageTxt(c.dob)?'Age '+esc(_ageTxt(c.dob)):'')+'</span></div><div class="fg"><label>Diagnosis<input id="ci-dx" type="text" value="'+esc(c.diagnosis||'')+'" placeholder="e.g. ASD"></label></div></div>';
  return '<p style="font-size:.72rem;color:var(--muted);margin-top:4px">Date of birth and diagnosis can be changed by a supervisor, director or admin.</p>'+(c.dob||c.diagnosis?'<div style="font-size:.85rem;margin-top:6px">'+(c.dob?'<span style="color:var(--muted)">DOB:</span> '+esc(c.dob)+(_ageTxt(c.dob)?' (age '+esc(_ageTxt(c.dob))+')':'')+' &nbsp; ':'')+(c.diagnosis?'<span style="color:var(--muted)">Diagnosis:</span> '+esc(c.diagnosis):'')+'</div>':'');
}
function renderSchoolInfoTab(){
  const c=DB.clients.find(x=>x.id===selectedClientId);
  const ci=c.schoolInfo||{};
  const canEdit=['admin','supervisor','director','senior'].includes(currentUser.role);
  const _map=function(a){return a?'<a href="https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(a)+'" target="_blank" style="color:#1f8ec4;text-decoration:none;white-space:nowrap;display:inline-flex;align-items:center;gap:4px">'+ic('map-pin',14)+' View on Google Maps</a>':'';};
  if(!canEdit){
    const row=function(l,v){return v?'<div style="font-size:.85rem;margin-bottom:3px"><span style="color:var(--muted)">'+l+':</span> '+esc(v)+'</div>':'';};
    let h='<div style="padding:4px 0"><h3 style="margin-bottom:12px;display:flex;align-items:center;gap:8px">'+ic('info-circle',18)+' Case Info — '+esc(c.name)+'</h3>';
    h+='<div class="card"><div class="section-title">General</div>'+row('DOB',c.dob?(c.dob+(_ageTxt(c.dob)?' (age '+_ageTxt(c.dob)+')':'')):'')+row('Diagnosis',c.diagnosis)+row('Language',ci.language)+row('Guardian',ci.guardian)+'</div>';
    h+='<div class="card"><div class="section-title">School</div>'+row('School',ci.schoolName)+row('Class / Room',ci.className)+row('Class Teacher',ci.teacher)+row('TA',ci.ta)+row('Grade / Year',ci.grade)+row('Shadow',ci.shadow)+row('Days / Hours',ci.daysHours)+row('Therapist break',ci.breakTime)+row('Academic Year',ci.academicYear)+'</div>';
    if((ci.meds||[]).length)h+='<div class="card"><div class="section-title">Medication</div>'+ci.meds.map(_medLine).join('')+'</div>';
    if((ci.services||[]).length)h+='<div class="card"><div class="section-title">Current services</div>'+ci.services.map(function(x){return '<div style="font-size:.85rem">'+esc(x.name||'')+' — '+esc(x.provider||'')+' ('+esc(x.freq||'')+')</div>';}).join('')+'</div>';
    if(ci.homeAddr||ci.schoolAddr)h+='<div class="card"><div class="section-title">Addresses</div>'+(ci.homeAddr?'<div style="font-size:.85rem;margin-bottom:4px"><span style="color:var(--muted)">Home:</span> '+esc(ci.homeAddr)+' '+_map(ci.homeAddr)+'</div>':'')+(ci.schoolAddr?'<div style="font-size:.85rem"><span style="color:var(--muted)">School:</span> '+esc(ci.schoolAddr)+' '+_map(ci.schoolAddr)+'</div>':'')+'</div>';
    if(ci.notes)h+='<div class="card"><div class="section-title">Notes</div><div style="font-size:.85rem;white-space:pre-wrap">'+esc(ci.notes)+'</div></div>';
    return h+'</div>';
  }
  let h='<div class="caseinfo-edit" oninput="_ciMarkDirty()" style="padding:4px 0"><h3 style="margin-bottom:12px;display:flex;align-items:center;gap:8px">'+ic('info-circle',18)+' Case Info — '+esc(c.name)+'</h3>';
  h+='<div class="card"><div class="section-title">General</div><div class="form-row"><div class="fg"><label>Language<input id="ci-language" type="text" value="'+esc(ci.language||'')+'" placeholder="e.g. Thai / English"></label></div><div class="fg"><label>Guardian / contact<input id="ci-guardian" type="text" value="'+esc(ci.guardian||'')+'" placeholder="Name · phone"></label></div></div>'+_ciDobDxHtml(c)+'</div>';
  h+='<div class="card"><div class="section-title">School</div><label>School Name<input id="si-school" type="text" value="'+esc(ci.schoolName||'')+'"></label><div class="form-row" style="margin-top:8px"><div class="fg"><label>Class / Room<input id="si-class" type="text" value="'+esc(ci.className||'')+'"></label></div><div class="fg"><label>Grade / Year<input id="ci-grade" type="text" value="'+esc(ci.grade||'')+'"></label></div></div><div class="form-row" style="margin-top:8px"><div class="fg"><label>Class Teacher<input id="si-teacher" type="text" value="'+esc(ci.teacher||'')+'"></label></div><div class="fg"><label>TA name<input id="ci-ta" type="text" value="'+esc(ci.ta||'')+'"></label></div></div><div class="form-row" style="margin-top:8px"><div class="fg"><label>Shadow(s)<input id="ci-shadow" type="text" value="'+esc(ci.shadow||'')+'"></label></div><div class="fg"><label>Days / Hours<input id="ci-dayshours" type="text" value="'+esc(ci.daysHours||'')+'" placeholder="Mon-Fri 8:30-14:30"></label></div></div><div class="form-row" style="margin-top:8px"><div class="fg"><label>Therapist break time<input id="ci-break" type="text" value="'+esc(ci.breakTime||'')+'" placeholder="e.g. 12:00-12:30"></label></div><div class="fg"><label>Academic Year<input id="si-year" type="text" value="'+esc(ci.academicYear||'')+'" placeholder="2025-2026"></label></div></div></div>';
  h+='<div class="card"><div style="display:flex;align-items:center;gap:8px"><div class="section-title" style="flex:1;margin:0">Medication</div><button class="btn btn-xs btn-outline" onclick="_addMedRow()">+ Add row</button></div><div class="med-row med-head"><span>Medication</span><span>Dose</span><span>Time</span><span>Started</span><span></span></div><div id="meds-container">'+(ci.meds||[]).map(_medRowHtml).join('')+'</div>'+_medDatalist()+'</div>';
  h+='<div class="card"><div style="display:flex;align-items:center;gap:8px"><div class="section-title" style="flex:1;margin:0">Current services</div><button class="btn btn-xs btn-outline" onclick="_addSvcRow()">+ Add row</button></div><div style="font-size:.7rem;color:var(--muted);margin:6px 0 6px;display:grid;grid-template-columns:1.2fr 1fr .8fr auto;gap:6px"><span>Service</span><span>Provider</span><span>Frequency</span><span></span></div><div id="svcs-container">'+(ci.services||[]).map(_svcRowHtml).join('')+'</div></div>';
  h+='<div class="card"><div class="section-title">Addresses</div><label>Home address<input id="ci-homeaddr" type="text" value="'+esc(ci.homeAddr||'')+'"></label><label style="margin-top:8px">School address<input id="ci-schooladdr" type="text" value="'+esc(ci.schoolAddr||'')+'"></label><p style="font-size:.72rem;color:var(--muted);margin-top:4px">A "View on Google Maps" link is generated from each address.</p></div>';
  h+='<div class="card"><div class="section-title">Notes</div><textarea id="si-notes" rows="3">'+esc(ci.notes||'')+'</textarea></div>';
  h+='<div class="ci-savebar no-print" style="position:sticky;bottom:0;z-index:6;margin:16px -4px 0;padding:10px 12px;background:rgba(255,255,255,.97);backdrop-filter:blur(4px);border-top:1px solid var(--border);display:flex;align-items:center;gap:10px;flex-wrap:wrap">'
    +'<span id="ci-save-note" style="flex:1;min-width:120px;font-size:.8rem;color:var(--muted)">All changes saved</span>'
    +'<button id="ci-save-btn" class="btn btn-primary" onclick="saveSchoolInfo()">Save Case Info</button>'
  +'</div></div>';
  return h;
}
function _ciMarkDirty(){try{var b=document.getElementById('ci-save-btn');var n=document.getElementById('ci-save-note');if(b){b.textContent='Save changes';b.style.boxShadow='0 0 0 3px rgba(245,158,11,.4)';}if(n){n.textContent='\u25CF Unsaved changes \u2014 tap Save';n.style.color='#b45309';n.style.fontWeight='600';}}catch(e){}}
async function saveSchoolInfo(){
  const c=DB.clients.find(x=>x.id===selectedClientId);if(!c)return;
  const gv=function(id){var e=document.getElementById(id);return e?e.value.trim():'';};
  const _ymd=/^\d{4}-\d{2}-\d{2}$/,_today=_todayLocal();
  // v-ET: date of birth + diagnosis (supervisor / director / admin only; boxes only exist for them)
  var _dobEl=document.getElementById('ci-dob'),_dxEl=document.getElementById('ci-dx'),_dob=null,_dx=null;
  if(_ciCanDobDx()&&_dobEl&&_dxEl){
    _dob=_dobEl.value.trim();_dx=_dxEl.value.trim();
    if(_dob&&(!_ymd.test(_dob)||_dob>_today)){toast('Please check the date of birth (it cannot be in the future).','error',5000);return;}
    if((!_dob&&c.dob)||(!_dx&&c.diagnosis)){if(!confirm('You are clearing the '+((!_dob&&c.dob)?'date of birth':'diagnosis')+'. Save anyway?'))return;}
  }
  const meds=[];var _badStart=false;
  document.querySelectorAll('#meds-container .med-row').forEach(function(r){var n=r.querySelector('.med-name').value.trim(),d=r.querySelector('.med-dose').value.trim(),t=r.querySelector('.med-time').value.trim(),se=r.querySelector('.med-start'),st=se?se.value.trim():'';
    if(st&&(!_ymd.test(st)||st>_today))_badStart=true;
    if(n||d||t||st){var m={name:n,dose:d,time:t};if(st)m.start=st;meds.push(m);}});
  if(_badStart){toast('Please check the medicine start dates (they cannot be in the future).','error',5000);return;}
  const svcs=[];document.querySelectorAll('#svcs-container .svc-row').forEach(function(r){var n=r.querySelector('.svc-name').value.trim(),pr=r.querySelector('.svc-provider').value.trim(),f=r.querySelector('.svc-freq').value.trim();if(n||pr||f)svcs.push({name:n,provider:pr,freq:f});});
  if(_dob!==null){c.dob=_dob;c.diagnosis=_dx;}
  c.schoolInfo=Object.assign({},c.schoolInfo||{},{schoolName:gv('si-school'),className:gv('si-class'),grade:gv('ci-grade'),teacher:gv('si-teacher'),ta:gv('ci-ta'),shadow:gv('ci-shadow'),daysHours:gv('ci-dayshours'),breakTime:gv('ci-break'),academicYear:gv('si-year'),language:gv('ci-language'),guardian:gv('ci-guardian'),homeAddr:gv('ci-homeaddr'),schoolAddr:gv('ci-schooladdr'),notes:gv('si-notes'),meds:meds,services:svcs});
  var _btn=document.getElementById('ci-save-btn');if(_btn)_btn.disabled=true;
  // v-ET: "saved" only after the database confirms; on a failure the change stays on this device and is retried (sbSaveClient keeps the baseline)
  var ok=false;try{ok=await sbSaveClient(c);}catch(e){ok=false;}
  if(ok){_clearFieldDraft('si-notes');toast('Case info saved ✓');render();return;}
  render();_ciMarkDirty();
  var n=document.getElementById('ci-save-note');if(n)n.textContent='\u26A0 Not saved yet \u2014 check the connection and tap Save again';
  toast('\u26A0 Case Info was not saved. Check your connection and tap Save again.','error',6000);
}
