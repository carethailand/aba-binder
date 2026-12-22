// v-DM: who may edit an ABC entry = the Program Checklist rule: supervisor/director (not view-only, not a limited
// cover day) any entry; junior/senior their own entries. Works any time (no session needed), like Edit Session.
function _abcCanEdit(a){if(!a||isViewOnly())return false;var r=currentUser&&currentUser.role;if(['supervisor','director'].includes(r))return !_coverSupLimited();if(['junior','senior'].includes(r))return (a.txId||'')===((currentUser&&currentUser.id)||'');return false;}
// v-DY (redesign step B2): ABC look = coloured A / B / C blocks, count + minutes + narrative folded under "More", the log as cards.
// LOOK ONLY: every box id (abc-date, abc-a/b/c, abc-freq, abc-dur, abc-narrative, abce-*) and every save function is unchanged.
var _abcMoreOpen=false;
function _abcMoreTog(el){_abcMoreOpen=!!el.open;}
function _abcBlk(l,name,hint,id,val,ph){return '<div class="abc-blk abc-'+l.toLowerCase()+'"><div class="abc-hd"><i>'+l+'</i><span>'+name+'<small>'+hint+'</small></span></div><input type="text" id="'+id+'" value="'+esc(val||'')+'" placeholder="'+esc(ph||'')+'"></div>';}
// the setting a new ABC entry will be saved under (same order logABC uses), or null when no session is running here. Read only.
function _abcCtxNow(){var s=getSessState();if(s.started&&s.clientId===selectedClientId)return _ctx(s.setting||'therapy');if(['supervisor','director'].includes(currentUser&&currentUser.role)){var v=getSupState();if(v.started&&v.clientId===selectedClientId)return _ctx(v.setting||'therapy');}return null;}
function _abcEdit(id){
  var a=(DB.abcData||[]).find(function(x){return x.id===id;});if(!a)return;
  if(!_abcCanEdit(a)){toast('You can edit your own ABC entries. Ask a supervisor to change others.','error',5000);return;}
  var sh=(a.setting==='shadow'||a.setting==='school');
  modal('<div style="max-width:520px"><h3 style="margin-bottom:4px">'+ic('pencil',18)+' Edit ABC entry</h3>'
    +'<p style="font-size:.8rem;color:var(--muted);margin-bottom:12px">'+esc(fmtDateShort(a.date))+' · '+esc(a.txName||'')+' · '+_icSetting(sh,14)+' '+(sh?'School':'1:1')+'</p>'
    +_abcBlk('A','Antecedent','what happened before','abce-a',a.a,'')
    +_abcBlk('B','Behavior','what the child did','abce-b',a.b,'')
    +_abcBlk('C','Consequence','what happened after','abce-c',a.c,'')
    +'<div class="form-row" style="margin-top:12px"><div class="fg-sm"><label>Frequency (count)</label><input type="number" id="abce-freq" min="0" value="'+(a.frequency!=null?a.frequency:'')+'" style="width:90px"></div><div class="fg-sm"><label>Duration (min)</label><input type="number" id="abce-dur" min="0" step="1" value="'+(a.duration!=null?a.duration:'')+'" style="width:90px"></div></div>'
    +'<div class="form-row"><div class="fg"><label>Narrative</label><textarea id="abce-n" rows="3">'+esc(a.narrative||'')+'</textarea></div></div>'
    +'<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px"><button class="btn btn-outline" onclick="closeModal()">Cancel</button><button class="btn btn-primary" id="abce-save" onclick="_abcSaveEdit(\''+a.id+'\')">Save changes</button></div></div>');
}
var _abcEditBusy=false;
async function _abcSaveEdit(id){
  if(_abcEditBusy)return;
  var a=(DB.abcData||[]).find(function(x){return x.id===id;});if(!a){closeModal();return;}
  if(!_abcCanEdit(a)){toast('You can edit your own ABC entries. Ask a supervisor to change others.','error',5000);return;}
  var g=function(k){var el=document.getElementById(k);return el?el.value:'';};
  var A=g('abce-a').trim(),B=g('abce-b').trim(),C=g('abce-c').trim();
  if(!A&&!B&&!C){toast('Fill in at least A, B, or C.','error');return;}
  // change a copy; the entry on screen is updated only after the database confirmed the save
  var copy=Object.assign({},a,{a:A,b:B,c:C,narrative:g('abce-n').trim()});
  var f=g('abce-freq'),d=g('abce-dur');
  if(f!=='')copy.frequency=parseInt(f);else delete copy.frequency;
  if(d!=='')copy.duration=Math.round(parseFloat(d));else delete copy.duration;
  _abcEditBusy=true;var r=null;try{r=await sbSaveABC(copy);}catch(e){r=null;}_abcEditBusy=false;
  if(r===null){toast('\u26a0 Not saved \u2014 check your connection and press Save changes again.','error',6000);return;}
  Object.keys(a).forEach(function(k){delete a[k];});Object.assign(a,copy);
  closeModal();toast('ABC entry updated \u2713','success');render();
}
var _abcMoOpen={};
function _abcMoName(k){var m=String(k).match(/^(\d{4})-(\d{2})$/);if(!m)return k;return ['January','February','March','April','May','June','July','August','September','October','November','December'][+m[2]-1]+' '+m[1];}
function renderABCTab(){
  const isSup=['supervisor','director'].includes(currentUser.role);
  const abcs=DB.abcData.filter(x=>x.clientId===selectedClientId).sort((a,b)=>b.date.localeCompare(a.date));
  const cardOf=a=>{
    const sh=(a.setting==='shadow'||a.setting==='school');
    const btns=((_abcCanEdit(a)?'<button class="btn btn-xs btn-outline no-print unlock-exempt" title="Edit this ABC entry" aria-label="Edit this ABC entry" onclick="_abcEdit(\''+a.id+'\')">'+ic('pencil',15)+'</button> ':'')+(isSup?'<button class="btn btn-xs btn-danger no-print" title="Delete this ABC entry" aria-label="Delete this ABC entry" onclick="deleteABCEntry(\''+a.id+'\')">'+ic('x',15)+'</button>':''));
    const nums=(a.frequency!=null?'<span class="bip-chip">'+a.frequency+' count</span>':'')+(a.duration!=null?'<span class="bip-chip">'+a.duration+' min</span>':'');
    return '<div class="abc-card '+(sh?'sb-ms':'sb-m1')+'"><div class="abc-top"><b>'+fmtDateShort(a.date)+'</b><span class="abc-by">'+esc(a.txName||'')+'</span><span class="abc-set">'+_icSetting(sh,13)+' '+(sh?'School':'1:1')+'</span><span class="abc-btns">'+btns+'</span></div>'
      +'<div class="abc-row"><i class="ai a">A</i><span>'+esc(a.a||'—')+'</span></div>'
      +'<div class="abc-row"><i class="ai b">B</i><span>'+esc(a.b||'—')+'</span></div>'
      +'<div class="abc-row"><i class="ai c">C</i><span>'+esc(a.c||'—')+'</span></div>'
      +(nums?'<div class="bip-chips" style="margin:6px 0 0">'+nums+'</div>':'')
      +(a.narrative?'<div class="abc-narr">'+esc(a.narrative)+'</div>':'')
      +'</div>';
  };
  // v-ES (supervisor feedback 16 Dec 2026): the log is grouped into month cards, newest month first. This month is open, older months
  // closed (tap to open; the choice is kept in memory only while the app is open). Look only: same entries, same buttons.
  const _moNow=_todayLocal().slice(0,7),_moOrder=[],_moBy={};
  abcs.forEach(a=>{const k=String(a.date||'').slice(0,7)||'—';if(!_moBy[k]){_moBy[k]=[];_moOrder.push(k);}_moBy[k].push(a);});
  const cards=_moOrder.map(k=>{
    const op=(k in _abcMoOpen)?_abcMoOpen[k]:(k===_moNow);
    const n=_moBy[k].length;
    return '<details class="abc-mo" data-mo="'+esc(k)+'"'+(op?' open':'')+' ontoggle="_abcMoOpen[this.dataset.mo]=this.open"><summary><span class="det-arrow">'+ic('chevron-right',14)+'</span><b>'+esc(_abcMoName(k))+'</b><span class="abc-mo-n">'+n+' entr'+(n===1?'y':'ies')+'</span></summary><div class="abc-list">'+_moBy[k].map(cardOf).join('')+'</div></details>';
  }).join('')||'<p class="bip-hint">No data yet.</p>';
  const _abcSS=getSessState();
  const defaultDate=_abcSS.date||_todayLocal();
  const _cx=_abcCtxNow();
  const _more=_abcMoreOpen||(function(){try{return !!localStorage.getItem('care_fd:'+selectedClientId+':abc-narrative');}catch(e){return false;}})();   // a saved typed-text copy opens the fold so it can be seen
  return '<div class="card no-print abc-form'+(_cx?(_cx==='shadow'?' sb-ms':' sb-m1'):'')+'"><div class="abc-head"><h2>Log ABC</h2><div class="fg-sm"><label>Date</label><input type="date" id="abc-date" value="'+defaultDate+'"></div></div>'
    +(_cx?'<div class="bip-logto" style="margin-bottom:6px">'+_icSetting(_cx==='shadow',16)+' Logging to: '+(_cx==='shadow'?'SCHOOL SHADOW':'1:1 THERAPY')+' data</div>':'')
    +_abcBlk('A','Antecedent','what happened before','abc-a','','What happened before...')
    +_abcBlk('B','Behavior','what the child did','abc-b','','What the client did...')
    +_abcBlk('C','Consequence','what happened after','abc-c','','What happened after...')
    +'<details class="abc-more"'+(_more?' open':'')+' ontoggle="_abcMoreTog(this)"><summary><span class="det-arrow">'+ic('chevron-right',14)+'</span> More (optional): count, minutes, narrative</summary>'
    +'<div class="abc-more-b"><div class="bip-fields"><div class="bip-fld"><label>Frequency (count)</label>'+_bipStep('abc-freq','')+'</div><div class="bip-fld"><label>Duration (min)</label>'+_bipStep('abc-dur','')+'</div></div>'
    +'<div class="bip-fld" style="margin-top:10px"><label>Narrative</label><textarea id="abc-narrative" rows="3" placeholder="Free-form description of the episode..."></textarea></div></div></details>'
    +'<button class="btn btn-primary abc-save" onclick="logABC()">Save ABC Entry</button></div>'
    +'<div class="card"><h2>ABC Log</h2>'+cards+'</div>';
}

function logABC(){
  if(!requireActiveSession())return;
  const freq=document.getElementById('abc-freq').value;
  const dur=document.getElementById('abc-dur').value;
  const dateEl=document.getElementById('abc-date');
  const _finalSS=getSessState();
  const entryDate=dateEl?dateEl.value:(_finalSS.date||_todayLocal());
  const a=document.getElementById('abc-a').value.trim();
  const b=document.getElementById('abc-b').value.trim();
  const c=document.getElementById('abc-c').value.trim();
  if(!a&&!b&&!c){toast('Fill in at least A, B, or C.','error');return;}
  // v-DM: setting = the session running on this case, else a supervisor's visit on this case (School observation -> School)
  var _abcSet='therapy';if(_finalSS.started&&_finalSS.clientId===selectedClientId)_abcSet=_finalSS.setting||'therapy';else if(['supervisor','director'].includes(currentUser.role)){var _sv=getSupState();if(_sv.started&&_sv.clientId===selectedClientId)_abcSet=_sv.setting||'therapy';}
  const entry={id:uid(),clientId:selectedClientId,date:entryDate,setting:_abcSet,parentNote:_finalSS.parentNote||'',txId:currentUser.id,txName:currentUser.name,a,b,c,
    narrative:document.getElementById('abc-narrative').value.trim()};
  if(freq!=='')entry.frequency=parseInt(freq);
  if(dur!=='')entry.duration=Math.round(parseFloat(dur));
  DB.abcData.push(entry);sbSaveABC(entry);_clearFieldDraft('abc-narrative');toast('ABC entry saved ✓');render();
}
async function deleteABCEntry(id){
  if(!['supervisor','director'].includes(currentUser.role)){toast('⚠ No permission');return;}
  if(!confirm('Delete this ABC entry?'))return;
  if(!(await _sbDel('abc_data',id))){toast('⚠ Could not delete this ABC entry. Nothing was changed — please check your connection and try again.','error',6000);return;}
  DB.abcData=DB.abcData.filter(a=>a.id!==id);
  toast('Deleted ✓');render();
}
function addCommNote(){
  if(!['junior','senior','qcd'].includes(currentUser.role)){toast('Only therapists can post team notes.');return;}
  var el=document.getElementById('comm-note-in');var t=el?el.value.trim():'';if(!t){toast('Type a note first');return;}
  var c=DB.clients.find(function(x){return x.id===selectedClientId;});if(!c.commNotes)c.commNotes=[];
  c.commNotes.push({id:uid(),kind:_workKind(),date:_workDate(),author:currentUser.name,role:currentUser.role,text:t});
  _noteSaved(sbSaveClient(c));_clearFieldDraft('comm-note-in');render();
}
function renderCommLog(){
  const c=DB.clients.find(function(x){return x.id===selectedClientId;});
  const ss=c.schoolShadow||{};
  let h='<div class="ss-tab"><h3 style="margin-bottom:4px;display:flex;align-items:center;gap:6px">'+ic('messages',18)+' Team Notes — '+esc(c.name)+'</h3><p style="font-size:.8rem;color:var(--muted);margin-bottom:12px">Notes from therapists to the team; 1:1 session notes gather here automatically. School Shadow session notes are on the School Shadow tab.</p>';
  // v-DG: the three lists below use the shared notes look (_noteFeed); posting a team note is unchanged (addCommNote)
  h+='<div class="card"><div class="section-title" style="display:flex;align-items:center;gap:6px">'+ic('messages',16)+' Communication board</div>';
  if(["junior","senior","qcd"].includes(currentUser.role))h+=_noteAddBox('comm-note-in','A heads-up, question, or concern for the team / supervisor...','onclick="addCommNote()"');
  h+=_noteFeed((c.commNotes||[]).map(function(n,k){return {n:n,i:k,tag:n.role?'<span>('+esc(n.role)+')</span>':'',btns:_noteBtns('comm',n,{cid:c.id})};}),{tone:'team'});
  h+='</div>';
  var _sessRow=function(s,body){return {n:{id:s.id,date:String(s.date||s.createdAt||'').slice(0,10),createdAt:s.createdAt},who:_nfWho({txName:s.txName}),body:body};};
  var sess=DB.sessions.filter(function(s){if((s.setting||'therapy')==='shadow'||s.clientId!==selectedClientId)return false;var hasN=s.notes&&(''+s.notes).trim();var hasLn=(s.lessonData||[]).some(function(ld){return ld.note&&(''+ld.note).trim();});return hasN||hasLn;});
  h+='<div class="card"><div class="section-title" style="display:flex;align-items:center;gap:6px">'+ic('file-text',16)+' 1:1 session notes ('+sess.length+')</div>';
  h+=_noteFeed(sess.map(function(s){var _ln=(s.lessonData||[]).filter(function(ld){return ld.note&&(''+ld.note).trim();}).map(function(ld){return '<p style="margin:0 0 6px 0;line-height:1.55"><strong>'+esc(ld.lessonName||'Lesson')+':</strong> '+esc(ld.note)+'</p>';}).join('');var _sn=(s.notes&&(''+s.notes).trim())?formatNoteText(s.notes):'';return _sessRow(s,_sn+_ln);}),{tone:'team'});
  h+='</div>';
  // v-ES (supervisor feedback 16 Dec 2026): School Shadow session notes moved to the School Shadow tab (_ssSessNotesFeed, js/70); look only
  h+='</div>';
  return h;
}
function renderNotesTab(){
  const c=DB.clients.find(x=>x.id===selectedClientId);
  const today=_todayLocal();
  const isSup=['supervisor','director'].includes(currentUser.role);

  // ── Reinforcer list (v-FF: one card function, also used by the Toilet tab with its own list) ──
  const rCard=_rfCardHtml(c,isSup,'reinforcers');

  // ── Sup Notes — supervisor notes only (therapist session notes live with their sessions / Team Notes) ──
  // v-DG: shared notes look (_noteFeed); v-EV: text styling drawn by _rtNote, style buttons + preview on the add box (rich)
  // v-EZ: Sup Notes by day. One feed, newest day first; each day is a folded card (newest open) with General on top and
  // Parent under it. LOOK ONLY except ONE new label on a new note (cat: 'general' / 'parent', saveNote). Old notes
  // (no cat) are General and are never rewritten. Screen state (_snCatSel, _snFilt, _snOpen, _snShow) is memory only.
  const addForm=isSup?_snAddHtml()+_noteAddBox('note-t','Write note...','onclick="saveNote()"',{rows:3,rich:true}):'';
  if(isSup)setTimeout(_rtPrevAll,0); // a typed-text copy put back by render() shows its preview too (look only)
  return '<div class="card sn-card"><h2>'+ic('message',20)+' Sup Notes</h2>'+addForm+'<div id="sn-feed">'+_snFeedHtml(c)+'</div></div>'+rCard;
}
// v-FF: the Reinforcer list card, ONE function for two lists: 'reinforcers' (Sup Notes, the child's main list) and
// 'toiletReinforcers' (Toilet tab, toilet-only list). Same look, same boxes (the two tabs are never on screen together),
// same handlers given the list key. Open / closed is kept per list, in memory only (_rfOpen[key]).
function _rfKey(k){return k==='toiletReinforcers'?k:'reinforcers';}
function _rfCardHtml(c,isSup,key){
  key=_rfKey(key);var K="'"+key+"'";
  const reinforcers=(c&&c[key])||[];
  const rItems=reinforcers.map((r,i)=>'<div style="display:flex;align-items:center;gap:8px;padding:6px 10px;border-bottom:1px solid #eef1f4">'
    +'<span style="font-size:.9rem;flex:1">'+esc(_rfName(r))+'</span>'
    +(r.type?'<span class="badge badge-gray" style="font-size:.72rem">'+esc(r.type)+'</span>':'')
    +(r.note?'<span style="font-size:.78rem;color:var(--muted);flex:2">'+esc(r.note)+'</span>':'')
    +(isSup?'<span class="rf-edit no-print"><button class="btn btn-xs btn-outline" title="Edit reinforcer" aria-label="Edit reinforcer" onclick="editReinforcer('+i+','+K+')">'+ic('pencil',14)+'</button><button class="btn btn-xs btn-danger" title="Delete reinforcer" aria-label="Delete reinforcer" onclick="deleteReinforcer('+i+','+K+')">✕</button></span>':'')
    +'</div>').join('') || '<p style="color:var(--muted);font-size:.84rem;padding:8px 10px">No reinforcers added yet.</p>';

  const rAddForm=isSup
    ?'<div style="display:flex;gap:8px;flex-wrap:wrap;padding:10px;border-top:1px solid #e6e9ee;align-items:flex-end">'
      +'<div class="fg"><label style="font-size:.78rem">Reinforcer name</label><input id="r-name" type="text" placeholder="e.g. iPad, bubbles, tickles" style="font-size:.84rem"></div>'
      +'<div class="fg-sm"><label style="font-size:.78rem">Type</label>'
      +'<select id="r-type" style="font-size:.84rem"><option value="">—</option>'
      +'<option>Tangible</option><option>Social</option><option>Activity</option><option>Edible</option><option>Sensory</option></select></div>'
      +'<div class="fg"><label style="font-size:.78rem">Notes (optional)</label><input id="r-note" type="text" placeholder="'+(key==='toiletReinforcers'?'e.g. only after an independent success':'e.g. only effective when EO is high')+'" style="font-size:.84rem"></div>'
      +'<button class="btn btn-green btn-sm" onclick="saveReinforcer('+K+')">+ Add</button>'
      +'</div>'
    :'';

  // v-EZ: the Reinforcer list sits UNDER the notes, folded, with its count (open / closed kept in memory only, _rfOpen)
  return '<details class="card rf-fold"'+(_rfOpen[key]?' open':'')+' ontoggle="_rfOpen['+K+']=this.open">'
    +'<summary class="rf-sum"><span class="det-arrow">▶</span>'+ic('star',18)+'<span class="rf-tt">Reinforcer list</span><span class="sn-cnt sn-cnt-n">'+reinforcers.length+'</span>'
    +(isSup?'<span class="rf-mg">Supervisor managed</span>':'')
    +'</summary><div class="rf-body">'
    +(key==='toiletReinforcers'?'<p class="tl-rfnote">This list is only for the toileting program: reinforcers to use for toilet trips. The child\'s main reinforcer list stays in Sup Notes.</p>':'')
    +'<div class="rf-scroll" style="border:1px solid #e6e9ee;border-radius:8px">'+rItems+'</div>'
    +rAddForm
    +'</div></details>';
}
// ── v-EZ: Sup Notes by day (look + one label on new notes) ──
var _snCatSel='g',_snFilt='all',_snOpen={},_snShow={},_rfOpen={};
function _snCatOf(n){return n&&n.cat==='parent'?'p':'g';}   // no label (every note before v-EZ) = General
function _snCatLab(k){return k==='p'?'Parent':'General';}
function _snKindLab(k){return ({clinic:'Clinic visit',overlap:'1:1 Overlap',school:'School observation',session:'Session'})[k]||'';}
function _snAddHtml(){
  var p=_snCatSel==='p',d=(getActiveState().date||_todayLocal());
  return '<div class="sn-addrow no-print"><span class="sn-seg" role="group" aria-label="Note type">'
    +'<button type="button" class="sn-g'+(p?'':' on')+'" data-c="g" onclick="_snSetCat(\'g\')" aria-pressed="'+(!p)+'">'+ic('file-text',15)+' General</button>'
    +'<button type="button" class="sn-p'+(p?' on':'')+'" data-c="p" onclick="_snSetCat(\'p\')" aria-pressed="'+p+'">'+ic('users',15)+' Parent</button></span>'
    +'<span class="sn-hint" id="sn-hint">Saved to: <b class="sn-t'+(p?'p':'g')+'">'+_snCatLab(_snCatSel)+'</b> · '+esc(fmtDateShort(d))+'</span></div>';
}
// the switch changes only the buttons and the hint (no redraw, so the typed text is never touched)
function _snSetCat(k){
  _snCatSel=k==='p'?'p':'g';
  Array.prototype.forEach.call(document.querySelectorAll('.sn-addrow .sn-seg button'),function(b){var on=b.getAttribute('data-c')===_snCatSel;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on?'true':'false');});
  var h=document.getElementById('sn-hint');if(h){var b=h.querySelector('b');if(b){b.textContent=_snCatLab(_snCatSel);b.className='sn-t'+_snCatSel;}}
  var t=document.getElementById('note-t');if(t)t.placeholder=_snCatSel==='p'?'Write a Parent note (talking with the parents, home practice)...':'Write note...';
}
function _snSetFilt(f){_snFilt=f;_snRedraw();}
function _snMore(){var cid=selectedClientId;_snShow[cid]=(_snShow[cid]||10)+10;_snRedraw();}
function _snRedraw(){var el=document.getElementById('sn-feed');var c=DB.clients.find(function(x){return x.id===selectedClientId;});if(el&&c)el.innerHTML=_snFeedHtml(c);}
function _snDow(d){var x=new Date(d+'T00:00:00');return isNaN(x)?'':['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][x.getDay()];}
function _snFeedHtml(c){
  var all=(c.notes||[]).map(function(n,i){return {n:n,i:i};}).filter(function(r){return r.n&&r.n.type!=='therapist';});
  var f=_snFilt,ng=0,np=0;all.forEach(function(r){if(_snCatOf(r.n)==='p')np++;else ng++;});
  var seg='<div class="sn-filt no-print unlock-exempt"><span class="sn-hint">Show</span><span class="sn-seg">'
    +[['all','All ('+all.length+')','a'],['g','General ('+ng+')','g'],['p','Parent ('+np+')','p']].map(function(o){return '<button type="button" class="sn-'+o[2]+(f===o[0]?' on':'')+'" onclick="_snSetFilt(\''+o[0]+'\')" aria-pressed="'+(f===o[0])+'">'+o[1]+'</button>';}).join('')+'</span></div>';
  if(!all.length)return '<p class="nf-empty">No notes yet.</p>';
  var shown=all.filter(function(r){return f==='all'||_snCatOf(r.n)===f;});
  if(!shown.length)return seg+'<p class="nf-empty">No '+_snCatLab(f)+' notes yet.</p>';
  var days={},order=[];
  shown.forEach(function(r){var d=String(r.n.date||'').slice(0,10);if(!days[d]){days[d]=[];order.push(d);}days[d].push(r);});
  order.sort(function(a,b){return b.localeCompare(a);});
  var lim=_snShow[c.id]||10,h=seg;
  var row=function(r){return {n:r.n,i:r.i,btns:_noteBtns('gen',r.n,{cid:c.id,idx:r.i}),body:_rtNote(r.n.text||'')};};
  order.forEach(function(d,k){
    var list=days[d],g=list.filter(function(r){return _snCatOf(r.n)==='g';}),p=list.filter(function(r){return _snCatOf(r.n)==='p';});
    var key=c.id+'|'+d,op=(key in _snOpen)?_snOpen[key]:(k===0);
    var kinds=[];list.forEach(function(r){var kl=_snKindLab(r.n.kind);if(kl&&kinds.indexOf(r.n.kind)<0)kinds.push(r.n.kind);});
    var head='<summary class="sn-dsum"><span class="det-arrow">▶</span><span class="sn-dd">'+(d?esc((_snDow(d)+' '+fmtDateShort(d)).trim()):'No date')+'</span>'
      +'<span class="sn-dks">'+kinds.map(function(kd){return '<span class="sn-dk'+(kd==='school'?' sc':'')+'">'+ic(kd==='school'?'school':'user',12)+' '+_snKindLab(kd)+'</span>';}).join('')
        +(kinds.length>1?'<span class="sn-dk sn-dk-more" title="'+esc(kinds.slice(1).map(_snKindLab).join(', '))+'">+'+(kinds.length-1)+'</span>':'')+'</span>' // phones: first visit type + "+1"
      // counts = small circles in the General / Parent colour (number only; the words are in the title and for screen readers)
      +'<span class="sn-dc">'+(g.length?'<span class="sn-dot sn-dot-g" title="'+g.length+' General" aria-label="'+g.length+' General">'+g.length+'</span>':'')+(p.length?'<span class="sn-dot sn-dot-p" title="'+p.length+' Parent" aria-label="'+p.length+' Parent">'+p.length+'</span>':'')+'</span></summary>';
    var blk=function(rs,cat){return rs.length?'<div class="sn-blk"><div class="sn-bh sn-t'+cat+'">'+ic(cat==='p'?'users':'file-text',13)+' '+_snCatLab(cat)+'</div>'+_noteFeed(rs.map(row),{flat:1,nodate:1,tone:cat==='p'?'par':''})+'</div>':'';};
    h+='<details class="sn-day'+(k>=lim?' sn-hid':'')+'" data-k="'+esc(key)+'"'+(op?' open':'')+' ontoggle="_snOpen[this.dataset.k]=this.open">'+head+'<div class="sn-dbody">'+blk(g,'g')+blk(p,'p')+'</div></details>';
  });
  if(order.length>lim)h+='<button type="button" class="btn btn-outline sn-older no-print unlock-exempt" onclick="_snMore()">Show older days ('+(order.length-lim)+')</button>';
  return h;
}
// printing shows every day and the Reinforcer list; the open / closed state comes back afterwards
window.addEventListener('beforeprint',function(){Array.prototype.forEach.call(document.querySelectorAll('details.sn-day:not([open]),details.rf-fold:not([open])'),function(d){d.open=true;d.setAttribute('data-pc','1');});});
window.addEventListener('afterprint',function(){Array.prototype.forEach.call(document.querySelectorAll('details.sn-day[data-pc],details.rf-fold[data-pc]'),function(d){d.removeAttribute('data-pc');d.open=false;});});

function saveReinforcer(key){
  key=_rfKey(key);
  if(!requireActiveSession())return;
  const name=(document.getElementById('r-name').value||'').trim();
  if(!name){toast('Enter a reinforcer name','error');return;}
  const c=DB.clients.find(x=>x.id===selectedClientId);
  if(!c[key])c[key]=[];
  c[key].push({name,type:document.getElementById('r-type').value,note:(document.getElementById('r-note').value||'').trim()});
  _rfOpen[key]=true;saveData();toast('Reinforcer added ✓');render();
}

// ── v-ET: edit a reinforcer (same people and same rule as Add: supervisor / director with a visit or session on this case) ──
// Saved on a FRESH copy of the list read from the database (_clientListEdit), so a reinforcer someone else added meanwhile is kept.
// The screen changes only after the database confirms.
var _rfEd=null;
function _rfName(r){return typeof r==='string'?r:((r&&r.name)||'');}
function _rfSame(a,b){return JSON.stringify(a)===JSON.stringify(b);}
function editReinforcer(idx,key){
  key=_rfKey(key);
  if(!['supervisor','director'].includes(currentUser&&currentUser.role))return;
  if(!requireActiveSession())return;
  const c=DB.clients.find(x=>x.id===selectedClientId);const r=c&&(c[key]||[])[idx];if(r==null)return;
  const o=typeof r==='string'?{name:r}:r;
  _rfEd={cid:c.id,idx:idx,key:key,orig:JSON.parse(JSON.stringify(r))};
  const types=['Tangible','Social','Activity','Edible','Sensory'];
  modal('<div style="width:100%;max-width:440px"><h3 style="margin-bottom:12px">Edit reinforcer</h3>'
    +'<label style="font-size:.82rem">Reinforcer name<input id="rfe-name" type="text" value="'+esc(o.name||'')+'"></label>'
    +'<label style="font-size:.82rem;margin-top:8px">Type<select id="rfe-type"><option value="">—</option>'+types.map(function(t){return '<option'+(o.type===t?' selected':'')+'>'+t+'</option>';}).join('')+(o.type&&types.indexOf(o.type)<0?'<option selected>'+esc(o.type)+'</option>':'')+'</select></label>'
    +'<label style="font-size:.82rem;margin-top:8px">Notes (optional)<input id="rfe-note" type="text" value="'+esc(o.note||'')+'"></label>'
    +'<div style="display:flex;gap:8px;margin-top:14px"><button id="rfe-save" class="btn btn-primary" onclick="saveEditReinforcer()">Save</button><button class="btn btn-outline" onclick="closeModal()">Cancel</button></div></div>');
}
async function saveEditReinforcer(){
  if(!_rfEd||!['supervisor','director'].includes(currentUser&&currentUser.role))return;
  if(!requireActiveSession())return;
  const name=(document.getElementById('rfe-name').value||'').trim();
  if(!name){toast('Enter a reinforcer name','error');return;}
  const nv={name:name,type:document.getElementById('rfe-type').value,note:(document.getElementById('rfe-note').value||'').trim()};
  const ed=_rfEd,orig=ed.orig;
  const _o=typeof orig==='string'?{name:orig}:orig;
  if(_o.name===nv.name&&(_o.type||'')===nv.type&&(_o.note||'')===nv.note){closeModal();return;} // nothing changed
  const b=document.getElementById('rfe-save');if(b)b.disabled=true;
  // find the same reinforcer in the fresh list: same place first, else the first exact match; gone if someone changed or removed it
  const res=await _clientListEdit(ed.cid,_rfKey(ed.key),function(list){
    var i=(ed.idx<list.length&&_rfSame(list[ed.idx],orig))?ed.idx:list.findIndex(function(x){return _rfSame(x,orig);});
    if(i<0)return false;
    var keep=typeof list[i]==='object'&&list[i]?list[i]:{};
    list[i]=Object.assign({},keep,nv,{editedBy:currentUser.name,editedDate:_workDate(),editedKind:_workKind()});
    return true;});
  if(res==='ok'){_rfEd=null;closeModal();toast('Reinforcer saved ✓');render();return;}
  if(res==='gone'){_rfEd=null;closeModal();toast('That reinforcer was already changed or removed. The list has been refreshed.','error',6000);render();return;}
  if(b)b.disabled=false;
  toast('\u26A0 Could not save the reinforcer. Nothing was changed. Please check your connection and try again.','error',6000);
}
function deleteReinforcer(idx,key){key=_rfKey(key);if(!requireActiveSession())return;
  const c=DB.clients.find(x=>x.id===selectedClientId);
  if(!c[key])return;
  c[key].splice(idx,1);
  saveData();render();
}

function saveNote(){if(!requireActiveSession())return;const text=document.getElementById('note-t').value.trim();if(!text)return;const c=DB.clients.find(x=>x.id===selectedClientId);if(!c.notes)c.notes=[];c.notes.push({id:uid(),kind:_workKind(),date:(getActiveState().date||_todayLocal()),author:currentUser.id,authorName:currentUser.name,type:['supervisor','director'].includes(currentUser.role)?'supervisor':'therapist',cat:(_snCatSel==='p'?'parent':'general'),text});_noteSaved(sbSaveClient(c));_clearFieldDraft('note-t');render();}

function renderReport(){
  const c=DB.clients.find(x=>x.id===selectedClientId);
  const today=_todayLocal();
  const lessons=DB.lessons.filter(l=>l.clientId===selectedClientId);
  const sessions=DB.sessions.filter(s=>s.clientId===selectedClientId).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,20);
  const lRows=lessons.map(l=>{
    const allT=l.sds.flatMap(sd=>sd.targets);
    const mastTargets=allT.filter(t=>t.status==='mastered');
    const activeT=allT.filter(t=>t.status!=='mastered'&&t.status!=='on_hold');
    let latest='—';
    for(const s of sessions){const ld=s.lessonData&&s.lessonData.find(x=>x.lessonId===l.id);if(ld&&ld.targets){const sc=ld.targets.filter(t=>t.pct!=null);if(sc.length){latest=Math.round(sc.reduce((a,t)=>a+t.pct,0)/sc.length)+'%';break;}}}
    const mastList=mastTargets.length
      ?'<div style="font-size:.75rem;font-weight:600;color:#2f6b2c;margin-bottom:2px">'+mastTargets.length+' mastered</div><div style="font-size:.72rem;color:#374151;line-height:1.5">'+mastTargets.map(t=>esc(t.name)).join(', ')+'</div>'
      :'<span style="color:var(--muted);font-size:.78rem">none yet</span>';
    const activeList=activeT.map(t=>'<div style="font-size:.72rem;margin:1px 0"><span style="background:#e2f0f7;color:#234b63;border-radius:4px;padding:1px 6px">'+esc(t.name)+'</span>'+(t.introducedDate?' <span style="color:var(--muted)">intro '+fmtDateShort(t.introducedDate)+'</span>':'')+'</div>').join('')||'<span style="color:var(--muted);font-size:.78rem">none</span>';
    const sn=l.supNotes&&l.supNotes.length?l.supNotes[l.supNotes.length-1]:null;
    const lIntro=l.sds.flatMap(sd=>sd.targets).map(t=>t.introducedDate).filter(Boolean).sort()[0]||'';
    return '<tr><td><strong>'+esc(l.name)+'</strong>'+(lIntro?'<br><span style="font-size:.72rem;color:var(--muted)">intro '+_drFmtD(lIntro)+'</span>':'')+'</td><td><span class="badge badge-'+(l.phase==='maintenance'?'green':l.phase==='dt'?'purple':'blue')+'">'+l.phase+'</span></td><td style="font-size:.8rem">'+mastList+'</td><td style="font-size:.8rem">'+activeT.length+' active</td><td>'+latest+'</td><td>'+(sn?esc(sn.text.slice(0,60)):'-')+'</td></tr>';
  }).join('')||'<tr><td colspan="6">No lessons.</td></tr>';
  const bips=(DB.bips||[]).filter(b=>b.clientId===selectedClientId);
  const bipGraphHtml=bips.map(bip=>{
    const allMeas=bipMeasList(bip);
    const measColors={frequency:'#d84a3a',duration:'#1f8ec4',rate:'#c98a12'};
    const measYLabels={frequency:'Frequency (count)',duration:'Duration (min)',rate:'Rate (per hr)'};
    return _bipCtxList(bip).map(function(cx){
      const logs=DB.behaviors.filter(b=>b.clientId===selectedClientId&&b.bipId===bip.id&&_ctx(b.setting)===cx&&(!graphMonth||b.date.slice(0,7)===graphMonth));
      const sfx='_'+(cx==='shadow'?'s':'o');
      const graphs=allMeas.map(m=>'<div style="margin-bottom:8px"><div style="font-size:.78rem;font-weight:600;color:'+measColors[m]+'">'+measYLabels[m]+'</div>'+(logs.length>=1?'<div style="height:130px"><canvas id="bxch_'+bip.id+'_'+m+sfx+'"></canvas></div>':'<p style="font-size:.76rem;color:var(--muted)">No data yet.</p>')+'</div>').join('');
      return '<div style="margin-bottom:18px"><h4 style="font-size:.9rem;margin-bottom:8px">'+esc(bip.name)+' <span style="font-weight:600;font-size:.78rem;color:'+(cx==='shadow'?'#8a6410':'#1a6f94')+'">\u00b7 '+(cx==='shadow'?_icSetting(true,13)+' School Shadow':_icSetting(false,13)+' 1:1')+'</span></h4>'+graphs+'</div>';
    }).join('');
  }).join('')||'<p style="color:var(--muted);font-size:.85rem">No BIPs defined.</p>';
  const sNotes=(c.notes||[]).filter(n=>n.type==='supervisor').sort((a,b)=>b.date.localeCompare(a.date)).slice(0,5).map(n=>'<div class="note-entry sup-note"><div class="note-meta">'+fmtDateShort(String(n.date||'').slice(0,10))+(_snCatOf(n)==='p'?' \u00b7 <b class="sn-tp">Parent</b>':'')+'</div><div class="note-text" style="white-space:normal">'+_rtNote(n.text)+'</div></div>').join('');
  return '<div class="flex-end no-print" style="margin-bottom:12px;display:flex;gap:8px;justify-content:flex-end"><button class="btn btn-primary btn-sm" onclick="openReportBuilder()">'+ic('file-text',15)+' Day report</button><button class="btn btn-outline btn-sm" onclick="window.print()">'+ic('printer',15)+' Quick print</button></div><div style="max-width:780px;margin:0 auto"><div class="card" style="border:2px solid var(--primary)"><div style="text-align:center;margin-bottom:18px"><h1 style="font-size:1.4rem;color:var(--primary)">Progress Report</h1><p style="color:var(--muted)">Client: <strong>'+esc(c.name)+'</strong> &nbsp;|&nbsp; '+_drFmtD(today)+'</p><p style="font-size:.85rem;color:var(--muted)">By: '+esc(currentUser.name)+'</p></div><h3 style="margin-bottom:10px">Lessons</h3><div style="overflow-x:auto"><table><thead><tr><th>Lesson</th><th>Phase</th><th>Mastered Targets</th><th>Active</th><th>Latest</th><th>Sup Note</th></tr></thead><tbody>'+lRows+'</tbody></table></div><hr><h3 style="margin:14px 0 10px">Behavior (BIP Graphs)</h3>'+bipGraphHtml+(sNotes?'<hr><h3 style="margin:14px 0 10px">General Notes</h3>'+sNotes:'')+'<hr><p style="font-size:.76rem;color:var(--muted);text-align:center">For questions contact your therapy team.</p></div></div>';
}

