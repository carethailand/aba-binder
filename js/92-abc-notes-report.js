// v-DM: who may edit an ABC entry = the Program Checklist rule: supervisor/director (not view-only, not a limited
// cover day) any entry; junior/senior their own entries. Works any time (no session needed), like Edit Session.
function _abcCanEdit(a){if(!a||isViewOnly())return false;var r=currentUser&&currentUser.role;if(['supervisor','director'].includes(r))return !_coverSupLimited();if(['junior','senior'].includes(r))return (a.txId||'')===((currentUser&&currentUser.id)||'');return false;}
function _abcEdit(id){
  var a=(DB.abcData||[]).find(function(x){return x.id===id;});if(!a)return;
  if(!_abcCanEdit(a)){toast('You can edit your own ABC entries. Ask a supervisor to change others.','error',5000);return;}
  modal('<div style="max-width:520px"><h3 style="margin-bottom:4px">\u270f Edit ABC entry</h3>'
    +'<p style="font-size:.8rem;color:var(--muted);margin-bottom:12px">'+esc(fmtDateShort(a.date))+' \u00b7 '+esc(a.txName||'')+((a.setting==='shadow'||a.setting==='school')?' \u00b7 \ud83c\udfeb School':' \u00b7 \ud83e\udde9 1:1')+'</p>'
    +'<div class="form-row"><div class="fg"><label>A \u2014 Antecedent</label><input type="text" id="abce-a" value="'+esc(a.a||'')+'"></div></div>'
    +'<div class="form-row"><div class="fg"><label>B \u2014 Behavior</label><input type="text" id="abce-b" value="'+esc(a.b||'')+'"></div></div>'
    +'<div class="form-row"><div class="fg"><label>C \u2014 Consequence</label><input type="text" id="abce-c" value="'+esc(a.c||'')+'"></div></div>'
    +'<div class="form-row"><div class="fg-sm"><label>Frequency (count)</label><input type="number" id="abce-freq" min="0" value="'+(a.frequency!=null?a.frequency:'')+'" style="width:90px"></div><div class="fg-sm"><label>Duration (min)</label><input type="number" id="abce-dur" min="0" step="1" value="'+(a.duration!=null?a.duration:'')+'" style="width:90px"></div></div>'
    +'<div class="form-row"><div class="fg"><label>Narrative</label><textarea id="abce-n" rows="3">'+esc(a.narrative||'')+'</textarea></div></div>'
    +'<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px"><button class="btn btn-outline" onclick="closeModal()">Cancel</button><button class="btn btn-primary" id="abce-save" onclick="_abcSaveEdit(\''+a.id+'\')">\ud83d\udcbe Save changes</button></div></div>');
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
function renderABCTab(){
  const isSup=['supervisor','director'].includes(currentUser.role);
  const abcs=DB.abcData.filter(x=>x.clientId===selectedClientId).sort((a,b)=>b.date.localeCompare(a.date));
  const _abcEd=abcs.slice(0,50).some(_abcCanEdit);
  const rows=abcs.slice(0,50).map(a=>'<tr>'
    +'<td>'+fmtDateShort(a.date)+'</td>'
    +'<td>'+esc(a.txName)+'</td>'
    +'<td>'+esc(a.a)+'</td>'
    +'<td>'+esc(a.b)+'</td>'
    +'<td>'+esc(a.c)+'</td>'
    +'<td>'+(a.frequency!=null?a.frequency+' count':'—')+'</td>'
    +'<td>'+(a.duration!=null?a.duration+' min':'—')+'</td>'
    +'<td style="font-size:.78rem;max-width:160px;white-space:normal">'+(a.narrative?esc(a.narrative):'—')+'</td>'
    +((isSup||_abcEd)?'<td style="white-space:nowrap">'+(_abcCanEdit(a)?'<button class="btn btn-xs btn-outline no-print unlock-exempt" title="Edit this ABC entry" onclick="_abcEdit(\''+a.id+'\')">\u270f</button> ':'')+(isSup?'<button class="btn btn-xs btn-danger no-print" onclick="deleteABCEntry(\''+a.id+'\')">✕</button>':'')+'</td>':'')
    +'</tr>').join('')||'<tr><td colspan="9" style="text-align:center;color:var(--muted)">No data yet.</td></tr>';
  const _abcSS=getSessState();
  const defaultDate=_abcSS.date||_todayLocal();
  return '<div class="card no-print"><h2>Log ABC</h2>'
    +'<div class="form-row"><div class="fg-sm"><label>Date</label><input type="date" id="abc-date" value="'+defaultDate+'"></div></div>'
    +'<div class="form-row"><div class="fg"><label>A — Antecedent</label><input type="text" id="abc-a" placeholder="What happened before..."></div></div>'
    +'<div class="form-row"><div class="fg"><label>B — Behavior</label><input type="text" id="abc-b" placeholder="What the client did..."></div></div>'
    +'<div class="form-row"><div class="fg"><label>C — Consequence</label><input type="text" id="abc-c" placeholder="What happened after..."></div></div>'
    +'<div class="form-row">'
    +'<div class="fg-sm"><label>Frequency (count)</label><input type="number" id="abc-freq" min="0" placeholder="optional" style="width:90px"></div>'
    +'<div class="fg-sm"><label>Duration (min)</label><input type="number" id="abc-dur" min="0" step="1" placeholder="optional" style="width:90px"></div>'
    +'</div>'
    +'<div class="form-row"><div class="fg"><label>Narrative</label><textarea id="abc-narrative" rows="2" placeholder="Free-form description of the episode..."></textarea></div></div>'
    +'<button class="btn btn-primary" onclick="logABC()">Save ABC Entry</button></div>'
    +'<div class="card"><h2>ABC Log</h2><div style="overflow-x:auto"><table><thead><tr><th>Date</th><th>Tx</th><th>A</th><th>B</th><th>C</th><th>Freq</th><th>Dur</th><th>Narrative</th>'+((isSup||_abcEd)?'<th></th>':'')+'</tr></thead><tbody>'+rows+'</tbody></table></div></div>';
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
  if(!['junior','senior'].includes(currentUser.role)){toast('Only therapists can post team notes.');return;}
  var el=document.getElementById('comm-note-in');var t=el?el.value.trim():'';if(!t){toast('Type a note first');return;}
  var c=DB.clients.find(function(x){return x.id===selectedClientId;});if(!c.commNotes)c.commNotes=[];
  c.commNotes.push({id:uid(),kind:_workKind(),date:_workDate(),author:currentUser.name,role:currentUser.role,text:t});
  _noteSaved(sbSaveClient(c));_clearFieldDraft('comm-note-in');render();
}
function renderCommLog(){
  const c=DB.clients.find(function(x){return x.id===selectedClientId;});
  const ss=c.schoolShadow||{};
  let h='<div class="ss-tab"><h3 style="margin-bottom:4px">🗨 Team Notes — '+esc(c.name)+'</h3><p style="font-size:.8rem;color:var(--muted);margin-bottom:12px">Notes from therapists to the team; session and school-shadow notes gather here automatically.</p>';
  // v-DG: the three lists below use the shared notes look (_noteFeed); posting a team note is unchanged (addCommNote)
  h+='<div class="card"><div class="section-title">🗨 Notes to the team</div>';
  if(["junior","senior"].includes(currentUser.role))h+=_noteAddBox('comm-note-in','A heads-up, question, or concern for the team / supervisor...','onclick="addCommNote()"');
  h+=_noteFeed((c.commNotes||[]).map(function(n,k){return {n:n,i:k,tag:n.role?'<span>('+esc(n.role)+')</span>':'',btns:_noteBtns('comm',n,{cid:c.id})};}),{tone:'team'});
  h+='</div>';
  var _sessRow=function(s,body){return {n:{id:s.id,date:String(s.date||s.createdAt||'').slice(0,10),createdAt:s.createdAt},who:_nfWho({txName:s.txName}),body:body};};
  var sess=DB.sessions.filter(function(s){if((s.setting||'therapy')==='shadow'||s.clientId!==selectedClientId)return false;var hasN=s.notes&&(''+s.notes).trim();var hasLn=(s.lessonData||[]).some(function(ld){return ld.note&&(''+ld.note).trim();});return hasN||hasLn;});
  h+='<div class="card"><div class="section-title">📝 1:1 session notes ('+sess.length+')</div>';
  h+=_noteFeed(sess.map(function(s){var _ln=(s.lessonData||[]).filter(function(ld){return ld.note&&(''+ld.note).trim();}).map(function(ld){return '<p style="margin:0 0 6px 0;line-height:1.55"><strong>'+esc(ld.lessonName||'Lesson')+':</strong> '+esc(ld.note)+'</p>';}).join('');var _sn=(s.notes&&(''+s.notes).trim())?formatNoteText(s.notes):'';return _sessRow(s,_sn+_ln);}),{tone:'team'});
  h+='</div>';
  var _shadowSess=DB.sessions.filter(function(s){return s.clientId===selectedClientId&&s.notes&&(''+s.notes).trim()&&(s.setting||'therapy')==='shadow';});
  h+='<div class="card"><div class="section-title">🏫 School Shadow notes ('+_shadowSess.length+')</div>';
  h+=_noteFeed(_shadowSess.map(function(s){return _sessRow(s,formatNoteText(s.notes));}),{tone:'team'});
  h+='</div></div>';
  return h;
}
function renderNotesTab(){
  const c=DB.clients.find(x=>x.id===selectedClientId);
  const today=_todayLocal();
  const isSup=['supervisor','director'].includes(currentUser.role);

  // ── Reinforcer list ──
  const reinforcers=c.reinforcers||[];
  const rItems=reinforcers.map((r,i)=>'<div style="display:flex;align-items:center;gap:8px;padding:6px 10px;border-bottom:1px solid #eef1f4">'
    +'<span style="font-size:.9rem;flex:1">'+esc(r.name)+'</span>'
    +(r.type?'<span class="badge badge-gray" style="font-size:.72rem">'+esc(r.type)+'</span>':'')
    +(r.note?'<span style="font-size:.78rem;color:var(--muted);flex:2">'+esc(r.note)+'</span>':'')
    +(isSup?'<button class="btn btn-xs btn-danger no-print" onclick="deleteReinforcer('+i+')">✕</button>':'')
    +'</div>').join('') || '<p style="color:var(--muted);font-size:.84rem;padding:8px 10px">No reinforcers added yet.</p>';

  const rAddForm=isSup
    ?'<div style="display:flex;gap:8px;flex-wrap:wrap;padding:10px;border-top:1px solid #e6e9ee;align-items:flex-end">'
      +'<div class="fg"><label style="font-size:.78rem">Reinforcer name</label><input id="r-name" type="text" placeholder="e.g. iPad, bubbles, tickles" style="font-size:.84rem"></div>'
      +'<div class="fg-sm"><label style="font-size:.78rem">Type</label>'
      +'<select id="r-type" style="font-size:.84rem"><option value="">—</option>'
      +'<option>Tangible</option><option>Social</option><option>Activity</option><option>Edible</option><option>Sensory</option></select></div>'
      +'<div class="fg"><label style="font-size:.78rem">Notes (optional)</label><input id="r-note" type="text" placeholder="e.g. only effective when EO is high" style="font-size:.84rem"></div>'
      +'<button class="btn btn-green btn-sm" onclick="saveReinforcer()">+ Add</button>'
      +'</div>'
    :'';

  const rCard='<div class="card" style="margin-bottom:14px">'
    +'<div style="display:flex;align-items:center;gap:8px;margin-bottom:10px">'
    +'<h2 style="flex:1;margin:0">⭐ Reinforcer List</h2>'
    +(isSup?'<span style="font-size:.76rem;color:var(--muted)">Supervisor managed</span>':'')
    +'</div>'
    +'<div style="border:1px solid #e6e9ee;border-radius:8px;overflow:hidden">'+rItems+'</div>'
    +rAddForm
    +'</div>';

  // ── Notes feed — supervisor notes only (therapist session notes live with their sessions / Team Notes) ──
  // v-DG: shared notes look (_noteFeed): supervisor notes only, add box on top, newest on top, scroll box; saveNote is unchanged
  const rows=(c.notes||[]).map(function(n,i){return {n:n,i:i,tag:'<span class="sup-badge">SUP</span>',btns:_noteBtns('gen',n,{cid:c.id,idx:i})};}).filter(function(r){return r.n.type!=='therapist';});
  const addForm=isSup?_noteAddBox('note-t','Write note...','onclick="saveNote()"',{rows:3}):'';
  return rCard+'<div class="card"><h2>Notes Feed</h2>'+addForm+_noteFeed(rows)+'</div>';
}

function saveReinforcer(){
  if(!requireActiveSession())return;
  const name=(document.getElementById('r-name').value||'').trim();
  if(!name){toast('Enter a reinforcer name','error');return;}
  const c=DB.clients.find(x=>x.id===selectedClientId);
  if(!c.reinforcers)c.reinforcers=[];
  c.reinforcers.push({name,type:document.getElementById('r-type').value,note:(document.getElementById('r-note').value||'').trim()});
  saveData();toast('Reinforcer added ✓');render();
}

function deleteReinforcer(idx){if(!requireActiveSession())return;
  const c=DB.clients.find(x=>x.id===selectedClientId);
  if(!c.reinforcers)return;
  c.reinforcers.splice(idx,1);
  saveData();render();
}

function saveNote(){if(!requireActiveSession())return;const text=document.getElementById('note-t').value.trim();if(!text)return;const c=DB.clients.find(x=>x.id===selectedClientId);if(!c.notes)c.notes=[];c.notes.push({id:uid(),kind:_workKind(),date:(getActiveState().date||_todayLocal()),author:currentUser.id,authorName:currentUser.name,type:['supervisor','director'].includes(currentUser.role)?'supervisor':'therapist',text});_noteSaved(sbSaveClient(c));_clearFieldDraft('note-t');render();}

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
    return '<tr><td><strong>'+esc(l.name)+'</strong>'+(lIntro?'<br><span style="font-size:.72rem;color:var(--muted)">intro '+lIntro+'</span>':'')+'</td><td><span class="badge badge-'+(l.phase==='maintenance'?'green':l.phase==='dt'?'purple':'blue')+'">'+l.phase+'</span></td><td style="font-size:.8rem">'+mastList+'</td><td style="font-size:.8rem">'+activeT.length+' active</td><td>'+latest+'</td><td>'+(sn?esc(sn.text.slice(0,60)):'-')+'</td></tr>';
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
      return '<div style="margin-bottom:18px"><h4 style="font-size:.9rem;margin-bottom:8px">'+esc(bip.name)+' <span style="font-weight:600;font-size:.78rem;color:'+(cx==='shadow'?'#8a6410':'#1a6f94')+'">\u00b7 '+(cx==='shadow'?'🏫 School Shadow':'🧩 1:1')+'</span></h4>'+graphs+'</div>';
    }).join('');
  }).join('')||'<p style="color:var(--muted);font-size:.85rem">No BIPs defined.</p>';
  const sNotes=(c.notes||[]).filter(n=>n.type==='supervisor').sort((a,b)=>b.date.localeCompare(a.date)).slice(0,5).map(n=>'<div class="note-entry sup-note"><div class="note-meta">'+fmtDateShort(String(n.date||'').slice(0,10))+'</div><div class="note-text" style="white-space:normal">'+formatNoteText(n.text)+'</div></div>').join('');
  return '<div class="flex-end no-print" style="margin-bottom:12px;display:flex;gap:8px;justify-content:flex-end"><button class="btn btn-primary btn-sm" onclick="openReportBuilder()">📄 Day report</button><button class="btn btn-outline btn-sm" onclick="window.print()">🖨 Quick print</button></div><div style="max-width:780px;margin:0 auto"><div class="card" style="border:2px solid var(--primary)"><div style="text-align:center;margin-bottom:18px"><h1 style="font-size:1.4rem;color:var(--primary)">Progress Report</h1><p style="color:var(--muted)">Client: <strong>'+esc(c.name)+'</strong> &nbsp;|&nbsp; '+today+'</p><p style="font-size:.85rem;color:var(--muted)">By: '+esc(currentUser.name)+'</p></div><h3 style="margin-bottom:10px">Lessons</h3><table><thead><tr><th>Lesson</th><th>Phase</th><th>Mastered Targets</th><th>Active</th><th>Latest</th><th>Sup Note</th></tr></thead><tbody>'+lRows+'</tbody></table><hr><h3 style="margin:14px 0 10px">Behavior (BIP Graphs)</h3>'+bipGraphHtml+(sNotes?'<hr><h3 style="margin:14px 0 10px">General Notes</h3>'+sNotes:'')+'<hr><p style="font-size:.76rem;color:var(--muted);text-align:center">For questions contact your therapy team.</p></div></div>';
}

