function renderABCTab(){
  const isSup=['supervisor','director'].includes(currentUser.role);
  const abcs=DB.abcData.filter(x=>x.clientId===selectedClientId).sort((a,b)=>b.date.localeCompare(a.date));
  const rows=abcs.slice(0,50).map(a=>'<tr>'
    +'<td>'+fmtDateShort(a.date)+'</td>'
    +'<td>'+esc(a.txName)+'</td>'
    +'<td>'+esc(a.a)+'</td>'
    +'<td>'+esc(a.b)+'</td>'
    +'<td>'+esc(a.c)+'</td>'
    +'<td>'+(a.frequency!=null?a.frequency+' count':'—')+'</td>'
    +'<td>'+(a.duration!=null?a.duration+' min':'—')+'</td>'
    +'<td style="font-size:.78rem;max-width:160px;white-space:normal">'+(a.narrative?esc(a.narrative):'—')+'</td>'
    +(isSup?'<td><button class="btn btn-xs btn-danger no-print" onclick="deleteABCEntry(\''+a.id+'\')">✕</button></td>':'')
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
    +'<div class="card"><h2>ABC Log</h2><div style="overflow-x:auto"><table><thead><tr><th>Date</th><th>Tx</th><th>A</th><th>B</th><th>C</th><th>Freq</th><th>Dur</th><th>Narrative</th>'+(isSup?'<th></th>':'')+'</tr></thead><tbody>'+rows+'</tbody></table></div></div>';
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
  const entry={id:uid(),clientId:selectedClientId,date:entryDate,setting:_finalSS.setting||'therapy',parentNote:_finalSS.parentNote||'',txId:currentUser.id,txName:currentUser.name,a,b,c,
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
  sbSaveClient(c);_clearFieldDraft('comm-note-in');render();
}
function renderCommLog(){
  const c=DB.clients.find(function(x){return x.id===selectedClientId;});
  const ss=c.schoolShadow||{};
  let h='<div class="ss-tab"><h3 style="margin-bottom:4px">🗨 Team Notes — '+esc(c.name)+'</h3><p style="font-size:.8rem;color:var(--muted);margin-bottom:12px">Notes from therapists to the team; session and school-shadow notes gather here automatically.</p>';
  if(["junior","senior"].includes(currentUser.role))h+='<div class="card"><div class="section-title">Post a note to the team</div><div style="display:flex;gap:6px;align-items:flex-start"><textarea id="comm-note-in" rows="2" placeholder="A heads-up, question, or concern for the team / supervisor..." style="flex:1;font-size:.84rem"></textarea><button class="btn btn-primary no-print" onclick="addCommNote()">Post</button></div>';
  var team=(c.commNotes||[]).slice().sort(function(a,b){return (''+(b.date||'')).localeCompare(''+(a.date||''));});
  h+=team.length?('<div style="margin-top:10px">'+team.map(function(n){return '<div style="border-left:3px solid #1f8ec4;background:#eef6fb;border-radius:0 6px 6px 0;padding:6px 10px;margin-bottom:6px"><div style="font-size:.72rem;color:#1a6f94;font-weight:600;margin-bottom:2px">'+esc(_fmtWhen(n.date))+' · '+esc((n.author||'').split(' ')[0])+(n.role?' ('+esc(n.role)+')':'')+' '+_noteBtns('comm',n,{cid:c.id})+'</div><div style="font-size:.83rem;line-height:1.5">'+formatNoteText(n.text)+'</div></div>';}).join('')+'</div>'):'<p style="font-size:.8rem;color:var(--muted);margin-top:8px">No notes posted here yet \u2014 session and school-shadow notes appear below.</p>';
  h+='</div>';
  var sess=DB.sessions.filter(function(s){if((s.setting||'therapy')==='shadow'||s.clientId!==selectedClientId)return false;var hasN=s.notes&&(''+s.notes).trim();var hasLn=(s.lessonData||[]).some(function(ld){return ld.note&&(''+ld.note).trim();});return hasN||hasLn;}).slice().sort(function(a,b){return (''+(b.createdAt||b.date)).localeCompare(''+(a.createdAt||a.date));});
  h+='<div class="card"><div class="section-title">📝 1:1 session notes ('+sess.length+')</div>';
  h+=sess.length?sess.map(function(s){var _ln=(s.lessonData||[]).filter(function(ld){return ld.note&&(''+ld.note).trim();}).map(function(ld){return '<div style="margin-top:6px"><b style="color:#234b63">'+esc(ld.lessonName||'Lesson')+':</b> '+esc(ld.note)+'</div>';}).join('');var _sn=(s.notes&&(''+s.notes).trim())?'<div>'+formatNoteText(s.notes)+'</div>':'';return '<details style="border:1px solid #e6e9ee;border-radius:8px;margin-bottom:6px"><summary style="cursor:pointer;padding:7px 10px;font-size:.82rem;list-style:none"><strong>'+_fmtWhen(s.createdAt||s.date)+'</strong>'+(s.txName?' · '+esc(s.txName.split(' ')[0]):'')+'</summary><div style="padding:0 10px 8px;font-size:.83rem;line-height:1.5">'+_sn+_ln+'</div></details>';}).join(''):'<p style="font-size:.8rem;color:var(--muted);margin:0">No session notes yet.</p>';
  h+='</div>';
  var _shadowSess=DB.sessions.filter(function(s){return s.clientId===selectedClientId&&s.notes&&(''+s.notes).trim()&&(s.setting||'therapy')==='shadow';}).map(function(s){return {date:s.createdAt||s.date,author:s.txName,text:s.notes};});
  var ssn=_shadowSess.slice().sort(function(a,b){return (''+(b.date||'')).localeCompare(''+(a.date||''));});
  h+='<div class="card"><div class="section-title">🏫 School Shadow notes ('+ssn.length+')</div>';
  h+=ssn.length?ssn.map(function(n){return '<details style="border:1px solid #e6e9ee;border-radius:8px;margin-bottom:6px"><summary style="cursor:pointer;padding:7px 10px;font-size:.82rem;list-style:none"><strong>'+esc(_fmtWhen(n.date))+'</strong>'+(n.author?' · '+esc((n.author||'').split(' ')[0]):'')+'</summary><div style="padding:0 10px 8px;font-size:.83rem;line-height:1.5">'+formatNoteText(n.text)+'</div></details>';}).join(''):'<p style="font-size:.8rem;color:var(--muted);margin:0">No school shadow notes yet.</p>';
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
  const supNotes=(c.notes||[]).map(function(n,i){return {id:n.id,idx:i,date:n.date,label:'<span class="sup-badge">SUP</span> '+esc(n.authorName||''),text:n.text,type:n.type==='therapist'?'therapist':'supervisor',authorId:n.authorId,authorName:n.authorName,edited:n.editedDate};}).filter(function(n){return n.type!=='therapist';});
  // newest date on top; notes from the same day: the one added last on top (idx = real position in c.notes, kept for the edit/delete buttons)
  const allNotes=supNotes.sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))||(b.idx-a.idx));
  const feed=allNotes.map(n=>'<div class="note-entry '+(n.type==='supervisor'?'sup-note':'')+'">'
    +'<div class="note-meta">'+n.label+' \u00b7 '+n.date+' '+_noteBtns('gen',n,{cid:c.id,idx:n.idx})+(n.edited?' <span class="note-ed">(edited)</span>':'')+'</div>'
    +'<div class="note-text" style="white-space:normal">'+formatNoteText(n.text)+'</div></div>').join('');
  const addForm=isSup
    ?'<div class="card no-print"><h2>Add General Note</h2><div class="form-row"><div class="fg"><textarea id="note-t" rows="3" placeholder="Write note..."></textarea></div></div><button class="btn btn-primary" onclick="saveNote()">Save</button></div>'
    :'';

  // General Notes feed sits in a fixed-height scroll box (.gn-scroll) so a long history does not push the page down
  return rCard+addForm+'<div class="card"><h2>Notes Feed</h2>'+(feed?'<div class="gn-scroll">'+feed+'</div>':'<div class="empty-state">No notes yet.</div>')+'</div>';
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

function saveNote(){if(!requireActiveSession())return;const text=document.getElementById('note-t').value.trim();if(!text)return;const c=DB.clients.find(x=>x.id===selectedClientId);if(!c.notes)c.notes=[];c.notes.push({id:uid(),kind:_workKind(),date:(getActiveState().date||_todayLocal()),author:currentUser.id,authorName:currentUser.name,type:['supervisor','director'].includes(currentUser.role)?'supervisor':'therapist',text});sbSaveClient(c);_clearFieldDraft('note-t');toast('Saved ✓');render();}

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
    const activeList=activeT.map(t=>'<div style="font-size:.72rem;margin:1px 0"><span style="background:#e2f0f7;color:#234b63;border-radius:4px;padding:1px 6px">'+esc(t.name)+'</span>'+(t.introducedDate?' <span style="color:var(--muted)">intro '+t.introducedDate+'</span>':'')+'</div>').join('')||'<span style="color:var(--muted);font-size:.78rem">none</span>';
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
  const sNotes=(c.notes||[]).filter(n=>n.type==='supervisor').sort((a,b)=>b.date.localeCompare(a.date)).slice(0,5).map(n=>'<div class="note-entry sup-note"><div class="note-meta">'+n.date+'</div><div class="note-text" style="white-space:normal">'+formatNoteText(n.text)+'</div></div>').join('');
  return '<div class="flex-end no-print" style="margin-bottom:12px;display:flex;gap:8px;justify-content:flex-end"><button class="btn btn-primary btn-sm" onclick="openReportBuilder()">📄 Day report</button><button class="btn btn-outline btn-sm" onclick="window.print()">🖨 Quick print</button></div><div style="max-width:780px;margin:0 auto"><div class="card" style="border:2px solid var(--primary)"><div style="text-align:center;margin-bottom:18px"><h1 style="font-size:1.4rem;color:var(--primary)">Progress Report</h1><p style="color:var(--muted)">Client: <strong>'+esc(c.name)+'</strong> &nbsp;|&nbsp; '+today+'</p><p style="font-size:.85rem;color:var(--muted)">By: '+esc(currentUser.name)+'</p></div><h3 style="margin-bottom:10px">Lessons</h3><table><thead><tr><th>Lesson</th><th>Phase</th><th>Mastered Targets</th><th>Active</th><th>Latest</th><th>Sup Note</th></tr></thead><tbody>'+lRows+'</tbody></table><hr><h3 style="margin:14px 0 10px">Behavior (BIP Graphs)</h3>'+bipGraphHtml+(sNotes?'<hr><h3 style="margin:14px 0 10px">General Notes</h3>'+sNotes:'')+'<hr><p style="font-size:.76rem;color:var(--muted);text-align:center">For questions contact your therapy team.</p></div></div>';
}

