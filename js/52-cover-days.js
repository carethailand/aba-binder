// ── COVER DAYS (v-CN) ──
// A cover grant = rows in case_cover (one per day). On a cover day the person works the case like an assigned therapist;
// from `readFrom` until then they can read it (read-only). Access switches itself off the day after the last cover day.
function _cvRow(r){return{id:r.id,clientId:r.client_id,userId:r.user_id,date:r.cover_date,readFrom:r.read_from,grantedBy:r.granted_by||''};}
function _cvAdd(d,n){var p=d.split('-');var t=new Date(+p[0],+p[1]-1,+p[2]+n);return t.getFullYear()+'-'+('0'+(t.getMonth()+1)).slice(-2)+'-'+('0'+t.getDate()).slice(-2);}
function _cvFmt(d){var p=d.split('-');var m=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];return (+p[2])+' '+m[+p[1]-1];}
// 'record' = today is a cover day; 'read' = inside the read-ahead window before a cover day; '' = no cover
function _coverMode(cid,uid){uid=uid||(currentUser&&currentUser.id);if(!uid||!cid)return '';var t=_todayLocal(),m='';(DB.cover||[]).forEach(function(r){if(r.clientId!==cid||r.userId!==uid)return;if(r.date===t)m='record';else if(m!=='record'&&r.readFrom<=t&&t<r.date)m='read';});return m;}
function _coverNext(cid,uid){var t=_todayLocal(),best='';(DB.cover||[]).forEach(function(r){if(r.clientId===cid&&r.userId===uid&&r.date>t&&(!best||r.date<best))best=r.date;});return best;}
function _coverTag(cid){var m=_coverMode(cid);if(!m)return '';var isA=(currentUser.assignedClients||[]).includes(cid);if(isA)return '';
  return ' <span style="font-size:.68rem;font-weight:600;border-radius:6px;padding:2px 7px;vertical-align:middle;background:'+(m==='record'?'#e3f3df':'#eef2f7')+';color:'+(m==='record'?'#2f6b2c':'#516070')+'">'+(m==='record'?'Covering today':'Read only until '+_cvFmt(_coverNext(cid,currentUser.id)))+'</span>';}
// a supervisor running a cover session on another supervisor's case: sessions only, no program changes
function _coverSupLimited(){return !!(currentUser&&currentUser.role==='supervisor'&&selectedClientId&&!(currentUser.assignedClients||[]).includes(selectedClientId)&&_coverMode(selectedClientId)==='record');}
function _viewOnlyWhy(){var r=currentUser&&currentUser.role;if(['junior','senior','qcd','supervisor'].includes(r)&&_coverMode(selectedClientId)==='read')return 'covering from '+_cvFmt(_coverNext(selectedClientId,currentUser.id))+' - you can read this case now and record on your cover days';return r==='supervisor'?'not assigned to this client':r==='qcd'?'QCD observer':'admin view';}
function _cvCanManage(c){var r=currentUser&&currentUser.role;if(!c||!r)return false;if(r==='admin'||r==='director')return true;return r==='supervisor'&&((c.supervisor||'')===currentUser.id||(currentUser.assignedClients||[]).includes(c.id));}
function _cvBtnHtml(c){if(!_cvCanManage(c))return '';var n=(DB.cover||[]).filter(function(r){return r.clientId===c.id&&r.date>=_todayLocal();}).length;return '<button class="btn btn-outline btn-sm no-print unlock-exempt" onclick="_cvOpen(\''+c.id+'\')" title="Give a therapist cover days for this case">Cover'+(n?' · '+n+' day'+(n>1?'s':''):'')+'</button>';}
// v-CO: admin page "Cover" tab - all planned cover from today on, by date
function _cvAdminHtml(){
  var t=_todayLocal(),rows=(DB.cover||[]).filter(function(r){return r.date>=t;}).sort(function(a,b){return a.date.localeCompare(b.date)||String(a.clientId).localeCompare(String(b.clientId));});
  var byDate={};rows.forEach(function(r){(byDate[r.date]=byDate[r.date]||[]).push(r);});
  var body=Object.keys(byDate).sort().map(function(d){
    var items=byDate[d].map(function(r){
      var c=(DB.clients||[]).find(function(x){return x.id===r.clientId;})||{name:'Unknown case'},u=(DB.users||[]).find(function(x){return x.id===r.userId;})||{name:'Unknown',role:''};
      return '<div style="display:flex;align-items:center;gap:10px;padding:8px 0;border-top:1px solid var(--border);flex-wrap:wrap"><div style="flex:1;min-width:160px"><b>'+esc(c.name)+'</b> <span style="color:var(--muted)">covered by</span> <b>'+esc(u.name)+'</b>'+(u.role?' <span style="font-size:.72rem;color:var(--muted)">('+esc(u.role)+')</span>':'')+'</div>'
        +'<div style="font-size:.75rem;color:var(--muted)">'+(r.readFrom&&r.readFrom<r.date?'reads from '+_cvFmt(r.readFrom):'')+'</div>'
        +'<button class="btn btn-outline btn-sm unlock-exempt" style="color:#d84a3a;border-color:#eba99d" title="Remove this cover day" onclick="_cvRemove(\''+r.id+'\')">Remove</button></div>';
    }).join('');
    return '<div style="margin-bottom:14px"><div style="font-weight:700;font-size:.9rem;margin-bottom:2px">'+(d===t?'Today · ':'')+_cvFmt(d)+' <span style="font-weight:400;color:var(--muted);font-size:.78rem">'+d.slice(0,4)+'</span></div>'+items+'</div>';
  }).join('');
  return '<div class="card"><div style="display:flex;align-items:center;gap:10px;margin-bottom:6px;flex-wrap:wrap"><h3 style="flex:1;margin:0">Cover</h3>'
    +'<button class="btn btn-outline btn-sm unlock-exempt" onclick="_cvReload()" title="Fetch the latest cover days">'+ic('refresh',14)+' Refresh</button>'
    +'<button class="btn btn-green btn-sm unlock-exempt" onclick="_cvPickCase()">'+ic('plus',14)+' Add cover</button></div>'
    +'<p style="font-size:.8rem;color:var(--muted);margin-bottom:12px">Planned cover from today on. A covering person can read the case from the date shown, and record on their cover days.</p>'
    +(body||'<p style="color:var(--muted);padding:14px 0">No cover planned. Press Add cover to plan some.</p>')+'</div>';
}
function _cvPickCase(){
  var opts='<option value="">Choose a case…</option>'+(DB.clients||[]).slice().sort(function(a,b){return (a.name||'').localeCompare(b.name||'');}).map(function(c){return '<option value="'+c.id+'">'+esc(c.name)+'</option>';}).join('');
  modal('<h3 style="margin-bottom:10px">Add cover</h3><label style="font-size:.82rem;color:var(--muted)">Which case needs cover?</label><select id="cv-case" style="display:block;width:100%;box-sizing:border-box;margin:3px 0 14px">'+opts+'</select><div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn btn-outline" onclick="closeModal()">Cancel</button><button class="btn btn-primary" onclick="_cvPickNext()">Next</button></div>');
}
function _cvPickNext(){var v=(document.getElementById('cv-case')||{}).value;if(!v){toast('Choose a case first.','error');return;}_cvOpen(v);}
async function _cvReload(){
  try{var r=await sbFetch('case_cover','GET',null,'select=*&cover_date=gte.'+_cvAdd(_todayLocal(),-1)+'&order=cover_date.asc');
    if(!Array.isArray(r)){toast('⚠ Could not refresh just now. Please check your connection and try again.','error',5000);return;}
    DB.cover=r.map(_cvRow);toast('Cover list updated ✓');render();
  }catch(e){toast('⚠ Could not refresh just now. Please check your connection and try again.','error',5000);}
}
var _cv=null;
function _cvOpen(cid){var c=DB.clients.find(function(x){return x.id===cid;});if(!_cvCanManage(c)){toast('Only the case supervisor, a director or an admin can set cover.');return;}
  _cv={cid:cid,uid:'',sel:{},month:_todayLocal().slice(0,7),from:'',touched:false};modal('<div id="cv-box" style="width:100%;max-width:420px">'+_cvHtml()+'</div>');}
function _cvStaff(cid){var roles=['junior','senior','qcd','supervisor','director'];return (DB.users||[]).filter(function(u){return u.active!==false&&roles.includes(u.role)&&!(u.assignedClients||[]).includes(cid);}).sort(function(a,b){return (a.name||'').localeCompare(b.name||'');});}
function _cvAutoFrom(){var days=Object.keys(_cv.sel).sort();if(!days.length)return '';var f=_cvAdd(days[0],-3);var t=_todayLocal();return f<t?t:f;}
function _cvHtml(){
  var c=DB.clients.find(function(x){return x.id===_cv.cid;})||{},t=_todayLocal();
  var staff=_cvStaff(_cv.cid);
  var opts='<option value="">Choose a person…</option>'+staff.map(function(u){return '<option value="'+u.id+'"'+(_cv.uid===u.id?' selected':'')+'>'+esc(u.name)+' ('+u.role+')</option>';}).join('');
  var y=+_cv.month.slice(0,4),m=+_cv.month.slice(5,7);
  var first=new Date(y,m-1,1),lead=(first.getDay()+6)%7,dim=new Date(y,m,0).getDate();
  var mn=['January','February','March','April','May','June','July','August','September','October','November','December'][m-1];
  var cells=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(function(h){return '<div style="font-size:.7rem;color:var(--muted);text-align:center">'+h+'</div>';}).join('');
  for(var i=0;i<lead;i++)cells+='<div></div>';
  for(var d=1;d<=dim;d++){
    var ds=_cv.month+'-'+('0'+d).slice(-2),past=ds<t,on=!!_cv.sel[ds];
    cells+='<button type="button" '+(past?'disabled ':'onclick="_cvPick(\''+ds+'\')" ')+'style="padding:7px 0;border-radius:7px;font-size:.82rem;cursor:'+(past?'default':'pointer')+';border:'+(on?'2px solid #1a6f94':ds===t?'1.5px solid #1a6f94':'1px solid var(--border)')+';background:'+(on?'#d9ecf7':past?'#f3f4f6':'#fff')+';color:'+(past?'#a8b0ba':on?'#0f4c6b':'inherit')+';font-weight:'+(on?'700':'400')+'">'+d+'</button>';
  }
  var days=Object.keys(_cv.sel).sort(),from=_cv.touched&&_cv.from?_cv.from:_cvAutoFrom();
  var sum=days.length?'Covering '+days.length+' day'+(days.length>1?'s':'')+': '+days.map(_cvFmt).join(', ')+'.':'Tap the days that need cover.';
  var fromRow=days.length?'<div style="margin-top:10px;font-size:.82rem"><label>Can read the case from <input type="date" id="cv-from" value="'+from+'" min="'+t+'" max="'+days[0]+'" onchange="_cvFrom(this.value)" style="margin-left:4px;max-width:100%;box-sizing:border-box"></label><div style="color:var(--muted);font-size:.74rem;margin-top:2px">Read-only until the first cover day; recording starts on the cover days.</div></div>':'';
  // already planned
  var planned={};(DB.cover||[]).filter(function(r){return r.clientId===_cv.cid&&r.date>=t;}).forEach(function(r){(planned[r.userId]=planned[r.userId]||[]).push(r);});
  var pl=Object.keys(planned).map(function(uid){var u=(DB.users||[]).find(function(x){return x.id===uid;})||{name:'Unknown'};
    return '<div style="margin-top:6px;font-size:.82rem"><b>'+esc(u.name)+'</b>: '+planned[uid].sort(function(a,b){return a.date.localeCompare(b.date);}).map(function(r){return '<span style="display:inline-flex;align-items:center;gap:3px;background:#eef2f7;border-radius:6px;padding:2px 4px 2px 8px;margin:2px 3px 2px 0">'+_cvFmt(r.date)+'<button type="button" title="Remove this day" onclick="_cvRemove(\''+r.id+'\')" style="border:none;background:none;cursor:pointer;color:#a3392b;font-size:.9rem;line-height:1;padding:0 3px">'+ic('x',12)+'</button></span>';}).join('')+'</div>';}).join('');
  return '<h3 style="margin-bottom:10px">Cover for '+esc(c.name||'this case')+'</h3>'
   +'<label style="font-size:.82rem;color:var(--muted)">Who is covering</label><select onchange="_cv.uid=this.value" style="display:block;width:100%;box-sizing:border-box;margin:3px 0 12px">'+opts+'</select>'
   +'<div style="display:flex;align-items:center;gap:6px;margin-bottom:6px"><button type="button" class="btn btn-outline btn-sm" onclick="_cvMonth(-1)" aria-label="Previous month">'+ic('chevron-left',16)+'</button><div style="flex:1;text-align:center;font-weight:600;font-size:.9rem">'+mn+' '+y+'</div><button type="button" class="btn btn-outline btn-sm" onclick="_cvMonth(1)" aria-label="Next month">'+ic('chevron-right',16)+'</button></div>'
   +'<div style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px">'+cells+'</div>'
   +'<div style="font-size:.82rem;margin-top:10px;color:var(--muted)">'+sum+'</div>'+fromRow
   +(pl?'<div style="margin-top:14px;padding-top:10px;border-top:1px solid var(--border)"><div style="font-size:.74rem;font-weight:700;letter-spacing:.05em;color:var(--muted);text-transform:uppercase">Already planned</div>'+pl+'</div>':'')
   +'<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px"><button class="btn btn-outline" onclick="closeModal()">Cancel</button><button class="btn btn-primary" onclick="_cvSave()">Save cover</button></div>';
}
function _cvDraw(){var b=document.getElementById('cv-box');if(b)b.innerHTML=_cvHtml();}
function _cvMonth(n){var y=+_cv.month.slice(0,4),m=+_cv.month.slice(5,7)+n;var d=new Date(y,m-1,1);_cv.month=d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2);_cvDraw();}
function _cvPick(d){if(_cv.sel[d])delete _cv.sel[d];else _cv.sel[d]=1;_cvDraw();}
function _cvFrom(v){_cv.from=v;_cv.touched=!!v;_cvDraw();}
async function _cvSave(){
  var c=DB.clients.find(function(x){return x.id===_cv.cid;});if(!_cvCanManage(c))return;
  var days=Object.keys(_cv.sel).sort(),t=_todayLocal();
  if(!_cv.uid){toast('Choose who is covering.','error');return;}
  if(!days.length){toast('Tap at least one day.','error');return;}
  var from=_cv.touched&&_cv.from?_cv.from:_cvAutoFrom();if(from<t)from=t;if(from>days[0])from=days[0];
  var rows=days.map(function(d){return{id:'cv-'+_cv.cid+'-'+_cv.uid+'-'+d,client_id:_cv.cid,user_id:_cv.uid,cover_date:d,read_from:from,granted_by:currentUser.id};});
  var r=await sbUpsert('case_cover',rows);
  if(r===null)return;
  if(!DB.cover)DB.cover=[];
  rows.forEach(function(x){var row=_cvRow(x);var i=DB.cover.findIndex(function(y){return y.id===row.id;});if(i>=0)DB.cover[i]=row;else DB.cover.push(row);});
  toast('Cover saved ✓');closeModal();render();
}
async function _cvRemove(id){
  var row=(DB.cover||[]).find(function(x){return x.id===id;});if(!row)return;
  var c=DB.clients.find(function(x){return x.id===row.clientId;});if(!_cvCanManage(c))return;
  if(!(await _sbDel('case_cover',id))){toast('⚠ Could not remove this cover day. Nothing was changed — please check your connection and try again.','error',6000);return;}
  DB.cover=DB.cover.filter(function(x){return x.id!==id;});
  if(_cv&&document.getElementById('cv-box'))_cvDraw();
  render();
}
