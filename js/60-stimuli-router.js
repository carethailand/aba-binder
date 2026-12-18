// ════════════════════════════════════════════════
// STIMULI CHECKLIST (v-AY)
// Supervisor turns on "Use stimulus list" for a target (t.stimOn, starting list t.stimuli, hidden t.stimHidden).
// During a 1:1 session, taps are kept in a LOCAL draft (care_stim:<clientId>) and written into the session
// record at End & Save (lessonData[].stim = {targetId:{stimulus:'+'|'−'|'P'|''}}). Therapists never edit the
// lesson itself — new stimuli live in session records, so the shared list = supervisor list + every stimulus used.
// ════════════════════════════════════════════════
var _stimOpen={};
const _STIM_CYCLE=['','+','−','P'];
function _stimKey(){return 'care_stim:'+(selectedClientId||'');}
function _stimDraftGet(){try{var d=JSON.parse(localStorage.getItem(_stimKey())||'null');return d&&typeof d==='object'?d:null;}catch(e){return null;}}
function _stimDraftSet(d){try{localStorage.setItem(_stimKey(),JSON.stringify(d));}catch(e){}}
function _stimDraftClear(cid){try{localStorage.removeItem('care_stim:'+(cid||selectedClientId||''));}catch(e){}}
function _stimSessActive(){var s=getSessState();return !!(s&&s.started&&s.clientId===selectedClientId&&(s.setting||'therapy')!=='shadow');}
// Draft marks for the current session (ignored if they belong to a different session date)
function _stimDraftMarks(){var s=getSessState();var d=_stimDraftGet();if(!d||!d.lessons)return {};if(s&&s.date&&d.date&&d.date!==s.date)return {};return d.lessons;}
// Called by saveSession: this lesson's marks, or null
function _stimForLesson(lessonId,dateA,dateB){
  var d=_stimDraftGet();if(!d||!d.lessons||!d.lessons[lessonId])return null;
  if(d.date&&d.date!==dateA&&d.date!==dateB)return null;
  var out={},any=false;
  Object.keys(d.lessons[lessonId]).forEach(function(tid){var m=d.lessons[lessonId][tid];if(m&&Object.keys(m).length){out[tid]=JSON.parse(JSON.stringify(m));any=true;}});
  return any?out:null;
}
function _stimHasMarks(stim){return !!stim&&Object.keys(stim).some(function(t){var m=stim[t]||{};return Object.keys(m).some(function(k){return !!m[k];});});}
function _stimTargets(){
  var out=[];
  DB.lessons.filter(function(l){return l.clientId===selectedClientId&&l.phase!=='archived';}).forEach(function(l){
    (l.sds||[]).forEach(function(sd){(sd.targets||[]).forEach(function(t){if(t.stimOn||_isStimT(t))out.push({l:l,sd:sd,t:t});});});
  });
  return out;
}
function _stimHasAny(){return _stimTargets().length>0;}
// Shared list: supervisor's list first, then every stimulus ever used in a session (oldest first), then today's draft
function _stimNames(l,t,todayMarks){
  var names=_stimPastNames(l,t),seen={};names.forEach(function(n){seen[n.toLowerCase()]=1;});
  Object.keys(todayMarks||{}).forEach(function(k){var n=_stimResolve(t,k).trim();if(n&&!seen[n.toLowerCase()]){seen[n.toLowerCase()]=1;names.push(n);}});
  return names;
}
function _stimCls(v){return v==='+'?'background:#e2f2df;color:#2f6b2c;border-color:#9fd08f':v==='−'?'background:#fbe4e1;color:#a3392b;border-color:#eba99d':v==='P'?'background:#fbeecb;color:#8a6410;border-color:#e8c14e':'background:#fff;color:#374151;border-color:#d5dae1';}
function renderStimuliTab(){
  var items=_stimTargets();
  if(!items.length)return '<div class="card"><div class="empty-state">No stimulus lists yet.<br><small>A supervisor can turn on “Use stimulus list” for a target in Program Edit → Edit target.</small></div></div>';
  var active=_stimSessActive();
  var isSup=['supervisor','director'].includes(currentUser.role);
  var marksAll=_stimDraftMarks();
  var html=active?'':'<div class="alert alert-warn no-print" style="margin-bottom:12px">Start a 1:1 session to mark stimuli. History is shown below.</div>';
  items.forEach(function(it){
    var l=it.l,t=it.t,key=l.id+'_'+t.id;
    var today=_stimResolveMarks(t,(marksAll[l.id]&&marksAll[l.id][t.id])||{});
    var hidden=(t.stimHidden||[]).map(function(x){return String(x).toLowerCase();});
    var names=_stimNames(l,t,today);
    var shown=names.filter(function(n){return hidden.indexOf(n.toLowerCase())<0;});
    var used=shown.filter(function(n){return !!today[n];}).length;
    var open=!!_stimOpen[key];
    html+='<div class="card" style="padding:0;margin-bottom:10px;overflow:hidden">'
      +'<div onclick="_stimToggle(\''+key+'\')" style="display:flex;align-items:center;gap:10px;padding:12px 16px;cursor:pointer">'
      +'<span style="color:var(--muted);width:14px">'+(open?'▾':'▸')+'</span>'
      +'<div style="flex:1"><div style="font-weight:600">'+esc(l.name)+'</div><div style="font-size:.82rem;color:var(--muted)">'+esc(t.name)+'</div></div>'
      +'<span style="font-size:.78rem;background:#eef1f4;color:#374151;border-radius:6px;padding:2px 8px">'+used+' / '+shown.length+' today</span>'+(isSup?'<button class="no-print" title="Edit target" onclick="event.stopPropagation();editTarget(\''+l.id+'\',\''+_stimSdId(l,t.id)+'\',\''+t.id+'\')" style="border:1px solid #b8dcef;background:#fff;color:#1f8ec4;border-radius:6px;padding:2px 8px;cursor:pointer;font-size:.8rem">\u270F</button>':'')+(isSup?'<button class="no-print" title="'+(_isStimT(t)?'Delete target':'Turn off stimulus list')+'" onclick="event.stopPropagation();_stimDeleteAsk(\''+l.id+'\',\''+t.id+'\')" style="border:1px solid #eba99d;background:#fff;color:#a3392b;border-radius:6px;padding:2px 8px;cursor:pointer;font-size:.8rem">\uD83D\uDDD1</button>':'')+'</div>';
    if(open){
      html+='<div style="border-top:1px solid var(--border);padding:12px 16px">';
      // today: tap chips
      html+='<div style="display:flex;flex-wrap:wrap;gap:6px">'+shown.map(function(n){
        var i=names.indexOf(n),v=today[n]||'';
        return '<button type="button" class="no-print" '+(active?'onclick="_stimTap(\''+l.id+'\',\''+t.id+'\','+i+')"':'disabled')+' style="border:1.5px solid;border-radius:8px;padding:7px 12px;font-size:.88rem;cursor:'+(active?'pointer':'default')+';'+_stimCls(v)+'">'+esc(n)+' <b>'+(v||'·')+'</b></button>';
      }).join('')+(shown.length?'':'<span style="font-size:.84rem;color:var(--muted)">No stimuli yet — add the first one below.</span>')+'</div>';
      if(active)html+='<div class="no-print" style="display:flex;gap:8px;margin-top:10px;max-width:420px"><input type="text" id="stim-add-'+key+'" placeholder="New stimulus" onkeydown="if(event.key===\'Enter\')_stimAdd(\''+l.id+'\',\''+t.id+'\')"><button class="btn btn-outline btn-sm" style="white-space:nowrap" onclick="_stimAdd(\''+l.id+'\',\''+t.id+'\')">+ Add stimulus</button></div>'
        +'<div style="font-size:.74rem;color:var(--muted);margin-top:6px">Tap: blank → + → − → P → blank. Saved with the session when you press End &amp; Save.</div>';
      // history grid
      var sess=DB.sessions.filter(function(s){var ld=(s.lessonData||[]).find(function(x){return x.lessonId===l.id;});return s.clientId===selectedClientId&&_stimSessVisible(t,s)&&ld&&ld.stim&&ld.stim[t.id];}).sort(_sessCmp).slice(-12);
      var pastL=_stimPastNames(l,t).map(function(x){return x.toLowerCase();});
      var cols=sess.map(function(s){var ld=s.lessonData.find(function(x){return x.lessonId===l.id;});return {h:_drFmtD(s.date)+'<br>'+esc((s.txName||'').split(' ')[0]),m:_stimResolveMarks(t,ld.stim[t.id]||{})};});
      if(active)cols.push({h:'Today',m:today});
      if(cols.length&&names.length){
        html+='<div style="font-size:.78rem;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.05em;margin:14px 0 6px">History</div>'
          +'<div class="scroll-newest" style="overflow-x:auto"><table style="border-collapse:collapse;width:auto;min-width:100%"><tr><td style="position:sticky;left:0;background:#e2f0f7;font-weight:700;padding:6px 10px;min-width:120px">Stimulus</td>'
          +cols.map(function(c){return '<td style="background:#e2f0f7;text-align:center;font-size:.72rem;font-weight:600;padding:4px 6px;min-width:48px;white-space:nowrap">'+c.h+'</td>';}).join('')+'</tr>'
          +names.map(function(n,ri){var isH=hidden.indexOf(n.toLowerCase())>=0;var bg=ri%2?'#fff':'#f7f9fb';
            var canRen=isSup||(active&&pastL.indexOf(n.toLowerCase())<0);
            return '<tr><td style="position:sticky;left:0;background:'+bg+';padding:6px 10px;font-size:.86rem;white-space:nowrap;'+(isH?'color:#94a0ae':'')+'">'+esc(n)
              +(canRen?' <button class="no-print" title="Rename" onclick="_stimRename(\''+l.id+'\',\''+t.id+'\','+names.indexOf(n)+')" style="border:none;background:none;color:#1f8ec4;cursor:pointer;font-size:.8rem">\u270E</button>':'')
              +(isSup?' <button class="no-print" title="'+(isH?'Show again':'Hide from tap list')+'" onclick="_stimHide(\''+l.id+'\',\''+t.id+'\','+names.indexOf(n)+')" style="border:none;background:none;color:#94a0ae;cursor:pointer;font-size:.75rem">'+(isH?'show':'hide')+'</button>':'')+'</td>'
              +cols.map(function(c){var v=c.m[n]||'';return '<td style="text-align:center;background:'+bg+';padding:4px"><span style="display:inline-block;min-width:22px;border:1px solid;border-radius:4px;padding:1px 4px;font-size:.8rem;'+(v?_stimCls(v):'border-color:transparent')+'">'+(v||'')+'</span></td>';}).join('')+'</tr>';}).join('')
          +'</table></div>';
      }
      if(isSup)html+='<div class="no-print" style="margin-top:10px;display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap"><button class="btn btn-outline btn-sm" onclick="_stimExport(\''+l.id+'\',\''+t.id+'\')">\u21E9 Export</button><button class="btn btn-outline btn-sm" style="color:#a3392b;border-color:#eba99d" onclick="_stimClearAsk(\''+l.id+'\',\''+t.id+'\')">Clear checklist</button></div>';
      html+='</div>';
    }
    html+='</div>';
  });
  return '<div class="card" style="background:none;border:none;padding:0"><h2 style="margin-bottom:12px">Stimuli Checklist</h2>'+html+'</div>';
}
function _stimToggle(key){_stimOpen[key]=!_stimOpen[key];render();}
function _stimEnsure(lId,tId){var s=getSessState();var d=_stimDraftGet()||{};if(!d.lessons||(d.date&&s.date&&d.date!==s.date))d={date:s.date||_todayLocal(),lessons:{}};if(!d.date)d.date=s.date||_todayLocal();if(!d.lessons[lId])d.lessons[lId]={};if(!d.lessons[lId][tId])d.lessons[lId][tId]={};return d;}
function _stimTap(lId,tId,idx){
  if(!_stimSessActive()){toast('Start a 1:1 session first','error');return;}
  var l=DB.lessons.find(function(x){return x.id===lId;});if(!l)return;
  var t=null;(l.sds||[]).forEach(function(sd){(sd.targets||[]).forEach(function(x){if(x.id===tId)t=x;});});if(!t)return;
  var d=_stimEnsure(lId,tId);var m=d.lessons[lId][tId];
  var n=_stimNames(l,t,m)[idx];if(!n)return;
  var key=Object.keys(m).find(function(k){return _stimResolve(t,k)===n;})||n;
  var v=m[key]||'';m[key]=_STIM_CYCLE[(_STIM_CYCLE.indexOf(v)+1)%_STIM_CYCLE.length];
  _stimDraftSet(d);render();
}
function _stimAdd(lId,tId){
  if(!_stimSessActive()){toast('Start a 1:1 session first','error');return;}
  var el=document.getElementById('stim-add-'+lId+'_'+tId);var n=((el&&el.value)||'').trim();
  if(!n){toast('Type a stimulus name first','error');return;}
  var l=DB.lessons.find(function(x){return x.id===lId;});if(!l)return;
  var t=null;(l.sds||[]).forEach(function(sd){(sd.targets||[]).forEach(function(x){if(x.id===tId)t=x;});});if(!t)return;
  var d=_stimEnsure(lId,tId);var m=d.lessons[lId][tId];
  if(_stimNames(l,t,m).some(function(x){return x.toLowerCase()===n.toLowerCase();})){toast('That stimulus is already on the list','error');return;}
  m[n]='';_stimDraftSet(d);_stimOpen[lId+'_'+tId]=true;render();
}
function _stimHide(lId,tId,idx){
  if(!['supervisor','director'].includes(currentUser.role))return;
  if(!requireActiveSession())return;
  var l=DB.lessons.find(function(x){return x.id===lId;});if(!l)return;
  var t=null;(l.sds||[]).forEach(function(sd){(sd.targets||[]).forEach(function(x){if(x.id===tId)t=x;});});if(!t)return;
  var n=_stimNames(l,t,{})[idx];if(!n)return;
  if(!Array.isArray(t.stimHidden))t.stimHidden=[];
  var k=n.toLowerCase(),i=t.stimHidden.map(function(x){return String(x).toLowerCase();}).indexOf(k);
  if(i>=0)t.stimHidden.splice(i,1);else t.stimHidden.push(n);
  sbSaveLesson(l);render();
}
// Supervisor setup block inside Edit Target
function _stimEditBlock(t){
  if(!['supervisor','director'].includes(currentUser.role))return '';
  return '<div style="background:#f0faed;border:1px solid #c6e6bf;border-radius:8px;padding:12px;margin-top:10px">'
    +'<label style="display:flex;align-items:center;gap:8px;font-weight:600;font-size:.85rem;cursor:pointer"><input type="checkbox" id="et-stim-on" style="width:auto"'+((t.stimOn||_isStimT(t))?' checked':'')+(_isStimT(t)?' disabled':'')+'> Use stimulus list <span style="font-weight:400;color:var(--muted)">(shows in the Stimuli Checklist tab)</span></label>'
    +'<label style="font-weight:600;font-size:.85rem;display:block;margin-top:8px;margin-bottom:4px">Starting stimuli <span style="font-weight:400;color:var(--muted)">(one per line, optional — therapists can add more)</span></label>'
    +'<textarea id="et-stim-list" rows="4" placeholder="Cat\nDog\nBird">'+esc((t.stimuli||[]).join('\n'))+'</textarea></div>';
}
// ── Stimuli Checklist v-AZ: "Stimuli checklist" data type, renaming, export & clear ──
function _isStimT(t){return !!t&&t.dataType==='stimuli';}
function _stimOnlyLesson(l){var all=[];(l.sds||[]).forEach(function(sd){all=all.concat(sd.targets||[]);});return all.length>0&&all.every(_isStimT);}
// Session screen: an SD without its stimuli-checklist targets (they are recorded only in the Stimuli Checklist tab)
function _sdSess(sd){return (sd.targets||[]).some(_isStimT)?Object.assign({},sd,{targets:sd.targets.filter(function(t){return !_isStimT(t);})}):sd;}
// Supervisor renames are stored as t.stimRename {oldname(lowercase): newName}; old session records are never rewritten
function _stimResolve(t,n){var r=t.stimRename||{};var k=String(n||'');var g=0;while(r[k.toLowerCase()]&&g++<20)k=r[k.toLowerCase()];return k;}
function _stimResolveMarks(t,m){var o={};Object.keys(m||{}).forEach(function(k){var nk=_stimResolve(t,k);if(m[k]||!(nk in o))o[nk]=m[k];});return o;}
// Sessions cleared by "Export & clear" stay saved but are no longer shown
function _stimSessVisible(t,s){var a=t.stimArchive;return !a||!(s.date<a.at||(a.sessIds||[]).indexOf(s.id)>=0);}
function _stimPastNames(l,t){
  var names=[],seen={};var add=function(n){n=String(n||'').trim();if(!n)return;var k=n.toLowerCase();if(seen[k])return;seen[k]=1;names.push(n);};
  (t.stimuli||[]).forEach(add);
  DB.sessions.filter(function(s){return s.clientId===selectedClientId&&_stimSessVisible(t,s);}).sort(function(a,b){return a.date.localeCompare(b.date);}).forEach(function(s){
    var ld=(s.lessonData||[]).find(function(x){return x.lessonId===l.id;});if(ld&&ld.stim&&ld.stim[t.id])Object.keys(ld.stim[t.id]).forEach(function(k){add(_stimResolve(t,k));});
  });
  return names;
}
function _stimFind(lId,tId){var l=DB.lessons.find(function(x){return x.id===lId;});if(!l)return null;var t=null;(l.sds||[]).forEach(function(sd){(sd.targets||[]).forEach(function(x){if(x.id===tId)t=x;});});return t?{l:l,t:t}:null;}
function _stimCsvCell(v){v=String(v==null?'':v);return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v;}
function _stimExport(lId,tId){
  var f=_stimFind(lId,tId);if(!f)return;var l=f.l,t=f.t;
  var c=DB.clients.find(function(x){return x.id===selectedClientId;})||{};
  var sess=DB.sessions.filter(function(s){var ld=(s.lessonData||[]).find(function(x){return x.lessonId===l.id;});return s.clientId===selectedClientId&&_stimSessVisible(t,s)&&ld&&ld.stim&&ld.stim[t.id];}).sort(function(a,b){return a.date.localeCompare(b.date);});
  var names=_stimPastNames(l,t);
  var cols=sess.map(function(s){var ld=s.lessonData.find(function(x){return x.lessonId===l.id;});return {d:_drFmtD(s.date),tx:(s.txName||''),m:_stimResolveMarks(t,ld.stim[t.id])};});
  var rows=[['Stimulus'].concat(cols.map(function(x){return x.d;})),[''].concat(cols.map(function(x){return x.tx;}))];
  names.forEach(function(n){rows.push([n].concat(cols.map(function(x){return x.m[n]||'';})));});
  var csv='﻿'+rows.map(function(r){return r.map(_stimCsvCell).join(',');}).join('\r\n');
  var fn=('Stimuli '+(c.name||'')+' '+l.name+' '+t.name+' '+_todayLocal()).replace(/[\\/:*?"<>|]+/g,' ').replace(/\s+/g,' ').trim()+'.csv';
  var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.download=fn;document.body.appendChild(a);a.click();
  setTimeout(function(){URL.revokeObjectURL(a.href);a.remove();},1000);
  toast('List exported ✓');
}
// ── v-BA: in-app dialogs (the browser's own OK/Cancel pop-ups can be blocked), simpler Export / Clear / Delete ──
function _stimSdId(l,tId){var id=null;(l.sds||[]).forEach(function(sd){if((sd.targets||[]).some(function(x){return x.id===tId;}))id=sd.id;});return id;}
function _stimRename(lId,tId,idx){
  var f=_stimFind(lId,tId);if(!f)return;var l=f.l,t=f.t;
  var names=_stimNames(l,t,_stimResolveMarks(t,(_stimDraftMarks()[lId]||{})[tId]||{}));var n=names[idx];if(!n)return;
  var newToday=_stimPastNames(l,t).map(function(x){return x.toLowerCase();}).indexOf(n.toLowerCase())<0;
  if(!newToday&&!['supervisor','director'].includes(currentUser.role)){toast('Only a supervisor can rename a stimulus that is already in use','error',4000);return;}
  modal('<div style="max-width:380px"><h3 style="margin-bottom:10px">Rename stimulus</h3>'
    +'<input type="text" id="stim-ren" value="'+esc(n)+'" onkeydown="if(event.key===\'Enter\')_stimRenameSave(\''+lId+'\',\''+tId+'\','+idx+')">'
    +'<div id="stim-ren-err" style="color:var(--danger);font-size:.8rem;margin-top:6px"></div>'
    +'<div style="display:flex;gap:8px;margin-top:12px"><button class="btn btn-primary" onclick="_stimRenameSave(\''+lId+'\',\''+tId+'\','+idx+')">Save</button><button class="btn btn-outline" onclick="closeModal()">Cancel</button></div></div>');
  setTimeout(function(){var e=document.getElementById('stim-ren');if(e){e.focus();e.select();}},50);
}
function _stimRenameSave(lId,tId,idx){
  var f=_stimFind(lId,tId);if(!f)return;var l=f.l,t=f.t;
  var names=_stimNames(l,t,_stimResolveMarks(t,(_stimDraftMarks()[lId]||{})[tId]||{}));var n=names[idx];if(!n){closeModal();return;}
  var nn=((document.getElementById('stim-ren')||{}).value||'').trim();var err=document.getElementById('stim-ren-err');
  if(!nn){if(err)err.textContent='Type a name first';return;}
  if(nn===n){closeModal();return;}
  if(names.some(function(x){return x!==n&&x.toLowerCase()===nn.toLowerCase();})){if(err)err.textContent='That name is already on the list';return;}
  var newToday=_stimPastNames(l,t).map(function(x){return x.toLowerCase();}).indexOf(n.toLowerCase())<0;
  if(newToday){var d=_stimEnsure(lId,tId);var m=d.lessons[lId][tId];var key=Object.keys(m).find(function(k){return _stimResolve(t,k)===n;})||n;var v=m[key]||'';delete m[key];m[nn]=v;_stimDraftSet(d);closeModal();render();return;}
  if(!requireActiveSession())return;
  if(!t.stimRename||typeof t.stimRename!=='object')t.stimRename={};
  delete t.stimRename[nn.toLowerCase()];t.stimRename[n.toLowerCase()]=nn;
  if(Array.isArray(t.stimuli))t.stimuli=t.stimuli.map(function(x){return x.toLowerCase()===n.toLowerCase()?nn:x;});
  if(Array.isArray(t.stimHidden))t.stimHidden=t.stimHidden.map(function(x){return String(x).toLowerCase()===n.toLowerCase()?nn:x;});
  sbSaveLesson(l);closeModal();toast('Renamed ✓');render();
}
function _stimClearAsk(lId,tId){
  if(!requireActiveSession())return;
  var f=_stimFind(lId,tId);if(!f)return;
  modal('<div style="max-width:420px"><h3 style="margin-bottom:8px">Clear checklist — '+esc(f.t.name)+'?</h3>'
    +'<p style="font-size:.85rem;color:var(--muted);line-height:1.5;margin-bottom:14px">The card stays and starts fresh. Past marks stay saved in their sessions but are no longer shown here. Export first if you want a copy.</p>'
    +'<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-outline" onclick="_stimExport(\''+lId+'\',\''+tId+'\')">⇩ Export</button><button class="btn btn-danger" onclick="_stimDoClear(\''+lId+'\',\''+tId+'\')">Clear checklist</button><button class="btn btn-outline" onclick="closeModal()">Cancel</button></div></div>');
}
function _stimDoClear(lId,tId){
  if(!requireActiveSession())return;
  var f=_stimFind(lId,tId);if(!f)return;var l=f.l,t=f.t;
  var ids=DB.sessions.filter(function(s){var ld=(s.lessonData||[]).find(function(x){return x.lessonId===l.id;});return s.clientId===selectedClientId&&ld&&ld.stim&&ld.stim[t.id];}).map(function(s){return s.id;});
  t.stimArchive={at:_todayLocal(),sessIds:ids};t.stimuli=[];t.stimHidden=[];t.stimRename={};
  sbSaveLesson(l);closeModal();toast('Checklist cleared ✓');render();
}
function _stimDeleteAsk(lId,tId){
  if(!requireActiveSession())return;
  var f=_stimFind(lId,tId);if(!f)return;var t=f.t;
  if(_isStimT(t)){
    modal('<div style="max-width:420px"><h3 style="margin-bottom:8px">Delete target — '+esc(t.name)+'?</h3>'
      +'<p style="font-size:.85rem;color:var(--muted);line-height:1.5;margin-bottom:14px">This removes the target and its card. Past marks stay saved in their sessions but will no longer be shown. Export first if you want a copy.</p>'
      +'<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-outline" onclick="_stimExport(\''+lId+'\',\''+tId+'\')">⇩ Export</button><button class="btn btn-danger" onclick="deleteTarget(\''+lId+'\',\''+_stimSdId(f.l,tId)+'\',\''+tId+'\')">Delete target</button><button class="btn btn-outline" onclick="closeModal()">Cancel</button></div></div>');
  }else{
    modal('<div style="max-width:420px"><h3 style="margin-bottom:8px">Turn off the stimulus list — '+esc(t.name)+'?</h3>'
      +'<p style="font-size:.85rem;color:var(--muted);line-height:1.5;margin-bottom:14px">This target also records scores on the Session screen, so it is not deleted — only its stimulus list is turned off. The list and history stay saved and come back if you turn it on again (Edit target).</p>'
      +'<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-outline" onclick="_stimExport(\''+lId+'\',\''+tId+'\')">⇩ Export</button><button class="btn btn-danger" onclick="_stimTurnOff(\''+lId+'\',\''+tId+'\')">Turn off list</button><button class="btn btn-outline" onclick="closeModal()">Cancel</button></div></div>');
  }
}
function _stimTurnOff(lId,tId){if(!requireActiveSession())return;var f=_stimFind(lId,tId);if(!f)return;f.t.stimOn=false;sbSaveLesson(f.l);closeModal();toast('Stimulus list turned off');render();}
function renderTab(){
  if(selectedTab==='session')return renderSessionEntry();
  if(selectedTab==='stimuli')return renderStimuliTab();
  if(selectedTab==='schoolinfo')return renderSchoolInfoTab();
  if(selectedTab==='schoolshadow')return renderSchoolShadowTab();
  if(selectedTab==='checklist')return renderProgramChecklist();
  if(selectedTab==='lessons')return renderLessonsView();
  if(selectedTab==='maintenance')return renderMaintenanceTab();
  if(selectedTab==='behavior')return renderBehaviorTab();
  if(selectedTab==='abc')return renderABCTab();
  if(selectedTab==='commlog')return renderCommLog();
  if(selectedTab==='notes')return renderNotesTab();
  if(selectedTab==='report')return renderReport();
  if(selectedTab==='toilet')return renderToiletTab(); // v-FF (js/94)
  return '';
}
function renderSupLocked(tabName){
  return '<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:320px;gap:16px">'
    +'<div style="font-size:3rem;color:var(--muted)">'+ic('lock',48)+'</div>'
    +'<h3 style="margin:0;color:var(--muted)">'+tabName+' is locked</h3>'
    +'<p style="color:var(--muted);font-size:.9rem;text-align:center;max-width:320px">Start a supervision session from the Checklist tab to unlock editing.</p>'
    +'<button class="btn btn-primary" onclick="selectedTab=\'checklist\';render()">Go to Checklist</button>'
    +'</div>';
}

// ════════════════════════════════════════════════
// SESSION ENTRY
// ════════════════════════════════════════════════
