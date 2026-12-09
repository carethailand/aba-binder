function renderSessionEntry(){
  const ss_check=getSessState();

  const today=_todayLocal();
  const lessons=DB.lessons.filter(l=>l.clientId===selectedClientId).slice().sort((a,b)=>a.name.localeCompare(b.name));
  const active=lessons.filter(l=>l.phase!=='maintenance'&&l.phase!=='hold'&&l.phase!=='archived'&&!_stimOnlyLesson(l));
  active.sort(function(a,b){var sa=_isStarred(a.id)?0:1,sb=_isStarred(b.id)?0:1;return sa-sb||a.name.localeCompare(b.name);});
  const maint=lessons.filter(l=>l.phase==='maintenance');
  const held=lessons.filter(l=>l.phase==='hold');
  const blocks=active.map(l=>renderLessonSessionBlock(l)).join('');
  const maintBlock=maint.length?'<div class="card"><div style="display:flex;align-items:center;gap:8px;margin-bottom:8px"><h2 style="flex:1;margin:0">🔁 Maintenance Lessons</h2><button class="btn btn-outline btn-sm no-print" onclick="setTab(\'maintenance\')">Open Maintenance tab →</button></div><p style="font-size:.78rem;color:var(--muted);margin:0 0 10px">Maintenance data is recorded in the Maintenance tab.</p>'+maint.map(function(l){var _n=l.sds.flatMap(function(sd){return sd.targets;}).filter(function(t){return t.status==='mastered';}).length;return '<div class="cl-row" style="align-items:center"><span style="flex:1">'+esc(l.name)+' <span class="badge badge-green" style="font-size:.68rem">MAINT</span></span><span style="font-size:.76rem;color:var(--muted)">'+esc(l.maintenanceSchedule||'schedule not set')+(_n?' · '+_n+' target'+(_n>1?'s':''):'')+'</span></div>';}).join('')+'</div>':'';
  const heldBlock=held.length?'<div class="card"><div style="display:flex;align-items:center;gap:8px;margin-bottom:8px"><h2 style="flex:1;margin:0">⏸ Held Lessons</h2><span style="font-size:.76rem;color:var(--muted)">'+held.length+' paused</span></div><p style="font-size:.78rem;color:var(--muted);margin:0 0 10px">Paused — not recorded. A supervisor can resume them in Program Edit.</p>'+held.map(function(l){var _n=l.sds.flatMap(function(sd){return sd.targets;}).filter(function(t){return t.status!=='mastered';}).length;return '<div class="cl-row" style="align-items:center"><span style="flex:1">'+esc(l.name)+' <span class="badge" style="background:#fbeecb;color:#8a6410;border:1px solid #e8c14e;font-size:.68rem">ON HOLD</span></span><span style="font-size:.76rem;color:var(--muted)">'+(_n?_n+' target'+(_n>1?'s':''):'')+'</span></div>';}).join('')+'</div>':'';
  const txNotesCard='<div class="card" style="margin-top:14px">'
    +'<h2 style="margin-bottom:8px">📝 Session Notes</h2>'
    +'<p style="font-size:.78rem;color:var(--muted);margin-bottom:8px">Record anything significant from this session — behavior observations, client mood, parent communication, environment notes, etc. <strong>Tip:</strong> Type as you go — notes are kept until you End Session.</p>'
    +'<textarea id="tx-sess-notes" rows="4" placeholder="e.g. Client was distracted first 30 min, picked up pace after break. Mom mentioned no sleep last night. Tantrum at 2:15pm, resolved in ~3 min with extinction..." style="font-size:.84rem"></textarea>'
    +'</div>';
  // Parent note card — school sessions only
  const _ssNow=getSessState();
  const _parentNoteCard=(_ssNow.setting||'therapy')==='school'?
    '<div class="card" style="margin-top:14px;background:#fdf6e3;border:1px solid #f0d98f">'
    +'<h2 style="margin-bottom:6px">📝 Daily Parent Note</h2>'
    +'<p style="font-size:.78rem;color:var(--muted);margin-bottom:8px">Brief note visible to parents about how today went.</p>'
    +'<textarea id="parent-note-input" rows="3" placeholder="e.g. Great session today! AVM managed Phonics independently for the first time..." style="font-size:.84rem">'+esc(_ssNow.parentNote||'')+'</textarea>'
    +'</div>':'';
  return '<div style="background:#fff;border:1px solid var(--border);border-radius:10px;padding:8px 12px;margin-bottom:12px;display:flex;align-items:center;gap:12px;flex-wrap:wrap">'+'<div style="flex:1;min-width:170px">'+'<div style="display:flex;justify-content:space-between;font-size:.75rem;margin-bottom:3px">'+'<span style="font-weight:700;color:var(--text)">Session coverage</span>'+'<span id="cov-bar-lbl" style="color:var(--muted)">0 / 0 recorded</span></div>'+'<div style="height:9px;background:#e6e9ee;border-radius:5px;overflow:hidden">'+'<div id="cov-bar-fill" style="height:9px;width:0%;background:#e6e9ee;transition:width .2s,background .2s"></div></div></div>'+'<div id="draft-ts" style="font-size:.72rem;color:var(--muted);white-space:nowrap">Auto-saving\u2026</div>'+'</div>'+(blocks||'<div class="empty-state">No active lessons.</div>')+maintBlock+heldBlock+txNotesCard+_parentNoteCard;
}

function renderLessonSessionBlock(lesson){
  const supNote=lesson.supNotes&&lesson.supNotes.length?lesson.supNotes[lesson.supNotes.length-1]:null;
  const styleBadge='<span class="badge badge-gray">'+lesson.teachingStyle+'</span>';
  const phaseBadge='<span class="badge badge-'+(lesson.phase==='acquisition'?'blue':lesson.phase==='dt'?'purple':'green')+'">'+lesson.phase+'</span>';
  const _sbStar=_isStarred(lesson.id);
  const lessonMMark=lesson.sds.some(function(sd){return sd.targets.some(function(t){return t.status==='flagged';});})?'<span class="badge badge-yellow" title="A target in this lesson is ready to master">M</span>':'';
  let body='';
  body+=_lessonDriveHtml(lesson);
  if(supNote)body+='<div class="alert alert-info" style="margin-bottom:10px"><strong>Sup note ('+esc(fmtDateShort(supNote.date))+'):</strong><div style="margin-top:4px;white-space:normal">'+formatNoteText(supNote.text)+'</div></div>';

  if(lesson.phase==='acquisition'){
    _orderedSDs(lesson.sds).forEach(function(_p){const sd=_sdSess(_p[0]),si=_p[1];
      const activeTargets=sd.targets.filter(t=>t.status!=='mastered');
      const sessHasMastered=sd.targets.some(t=>t.status==='mastered');
      const sessHasHeld=sd.targets.some(t=>t.status==='on_hold');
      if(!activeTargets.length&&!sessHasMastered&&!sessHasHeld)return;
      const sdTsBadge=sd.teachingStyle?'<span class="badge badge-gray" style="font-size:.7rem">'+esc(sd.teachingStyle)+'</span>':'';
      const sdMMark=sd.targets.some(function(t){return t.status==='flagged';})?'<span class="badge badge-yellow" style="font-size:.72rem" title="A target here is ready to master">M</span>':'';
      body+='<details class="sd-block" data-sdid="'+sd.id+'"><summary class="sd-header"><span class="det-arrow" style="display:inline-block;transition:transform .15s;color:#234b63;font-size:.8rem;margin-right:2px">▶</span><h4>SD'+(si+1)+': '+esc(sd.sd)+'</h4>'+_sdTagHtml(sd)+sdTsBadge+sdMMark+'</summary><div class="sd-body"><p style="font-size:.82rem;color:#374151;margin-bottom:6px"><strong style="color:#234b63">R:</strong> '+esc(sd.response)+'</p>'+(sd.notes&&sd.notes.length?_noteFeed(sd.notes.map(function(n,k){return {n:n,i:k};}),{tone:'sd'}):'');
      activeTargets.forEach(t=>{ body+=renderTargetSessionEntry(lesson,sd,t); });
      body+=renderHoldSection(lesson,sd,false);
      body+=renderMasteredSection(lesson,sd,si,false);
      body+='</div></details>';
    });
  } else if(lesson.phase==='dt'){
    body+=renderDTSessionEntry(lesson);
  }

  // general note for lesson
  body+='<div style="margin-top:10px"><label>Lesson note (optional)</label><input type="text" id="lnote_'+lesson.id+'" placeholder="Overall note for this lesson..."></div>';
  return '<details class="lesson-card" style="margin-bottom:10px"><summary style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;cursor:pointer;padding:10px 14px;list-style:none;user-select:none"><span style="font-size:1.1rem;margin-right:4px">▶</span><h3 style="flex:1;margin:0">'+esc(lesson.name)+'</h3>'+(_sbStar?'<span class="badge" style="background:#fff4d6;color:#b8860b;border:1px solid #f0d98f">⭐ Priority</span>':'')+lessonMMark+phaseBadge+'</summary><div class="lesson-body" style="padding:12px 14px">'+body+'</div></details>';
}

// ── Target session entry ──
function _ftDotCell(ft){
  const cc=normFTCol(ft.result),lab=normFT(ft.result);
  return '<div style="display:flex;flex-direction:column;align-items:center;width:46px;flex:0 0 auto">'
    +'<div style="width:32px;height:32px;border-radius:50%;background:'+cc.bg+';color:'+cc.c+';display:flex;align-items:center;justify-content:center;font-size:.78rem;font-weight:700">'+lab+'</div>'
    +'<div style="font-size:.65rem;color:var(--muted);text-align:center;line-height:1.2;margin-top:2px">'+fmtDateShort(ft.date)+'<br>'+(ft.txName?esc(ft.txName.split(' ')[0]):'')+'</div></div>';
}
function _ftMarkerCell(color,label,title){
  return '<div style="display:flex;flex-direction:column;align-items:center;width:26px;flex:0 0 auto"'+(title?' title="'+esc(title)+'"':'')+'>'
    +'<div style="margin-top:5px;display:flex;flex-direction:column;align-items:center">'
    +'<div style="width:1.5px;height:15px;background:'+color+';opacity:.55"></div>'
    +'<svg width="15" height="12" viewBox="0 0 16 13" aria-hidden="true"><path d="M8 0 L16 13 L0 13 Z" fill="'+color+'"/></svg>'
    +'<div style="font-size:10px;color:'+(color==='#4fa14a'?'#2f6b2c':'#a35f0a')+';margin-top:2px;white-space:nowrap">'+label+'</div>'
    +'</div></div>';
}
function _ftStrip(lesson,target,points,label,sd){
  points=(points||[]).slice().sort(function(a,b){return a.date.localeCompare(b.date);});
  if(!points.length)return '';
  const marks=[];
  (target.dtStepChanges||[]).filter(function(c){return c.date;}).forEach(function(c){var st=(target.teachingSteps&&target.teachingSteps.length)?target.teachingSteps:((sd&&sd.teachingSteps)||[]);var nm=st[c.to||0];marks.push({date:c.date,color:'#EF9F27',label:'S'+((c.to||0)+1),text:'Step '+((c.to||0)+1)+(nm?': '+nm:'')});});
  if(target.masteredDate)marks.push({date:target.masteredDate,color:'#4fa14a',label:'M',text:'Mastered'});
  if(sd&&sd.modHistory)sd.modHistory.forEach(function(m){if(m.date)marks.push({date:m.date,color:'#8b5cf6',label:'✎',text:m.label||'Plan change'});});
  _brkList().forEach(function(b){if(points.some(function(p){return p.date<b.date;})&&points.some(function(p){return p.date>=b.date;}))marks.push({date:b.date,color:'#64748b',label:'\u23F8',text:_brkTxt(b)});}); // v-CZ breaks
  const byGap={};
  marks.forEach(function(m){
    var idx=points.findIndex(function(p){return p.date>=m.date;});
    if(idx<0)idx=points.length; // marker after the last dot -> show it at the end (was silently dropped)
    (byGap[idx]=byGap[idx]||[]).push(m);
  });
  var cells='';
  points.forEach(function(ft,i){
    if(byGap[i])byGap[i].forEach(function(m){cells+=_ftMarkerCell(m.color,m.label,_drFmtD(m.date)+' \u2014 '+m.text);});
    cells+=_ftDotCell(ft);
  });
  if(byGap[points.length])byGap[points.length].forEach(function(m){cells+=_ftMarkerCell(m.color,m.label,_drFmtD(m.date)+' \u2014 '+m.text);});
  // What each marker means, always visible (hover isn't possible on iPad / phone)
  var legend=marks.slice().sort(function(a,b){return a.date.localeCompare(b.date);}).map(function(m){return '<div><span style="font-weight:700;color:'+(m.color==='#4fa14a'?'#2f6b2c':m.color==='#8b5cf6'?'#6d28d9':m.color==='#64748b'?'#475569':'#a35f0a')+'">'+esc(m.label)+'</span> '+_drFmtD(m.date)+' \u2014 '+esc(m.text)+'</div>';}).join('');
  return '<div style="font-size:.72rem;color:var(--muted);margin:6px 0 3px">'+label+'</div>'
    +'<div class="scroll-newest" style="overflow-x:auto;padding-bottom:2px"><div style="display:inline-flex;align-items:flex-start;gap:2px">'+cells+'</div></div>'
    +(legend?'<div style="font-size:.74rem;color:#4b5563;line-height:1.5;margin:3px 0 4px">'+legend+'</div>':'');
}
function renderTargetSessionEntry(lesson,sd,target){
  // On-hold targets: no data input — the yellow renderHoldSection shows them below
  if(target.status==='on_hold') return '';
  const id=lesson.id+'_'+sd.id+'_'+target.id;
  const graphId='sg_'+id;
  // build mini graph data
  let html='<div class="target-block">';
  html+='<div style="display:flex;align-items:center;gap:8px;margin-bottom:8px">';
  html+='<strong style="flex:1;font-size:.88rem">🎯 '+esc(target.name)+'</strong>';
  // N/A checkbox removed — blank = not recorded
  if(target.dataType==='ta'){
    const _cm=target.chainingMode||'total';
    const _cmLabel=_cm==='forward'?'⬇ Forward Chaining':_cm==='backward'?'⬆ Backward Chaining':'↔ Total Task';
    html+='<span style="font-size:.75rem;background:#fbeecb;color:#8a6410;padding:2px 8px;border-radius:4px;font-weight:600">'+_cmLabel+'</span>';
    if(_cm!=='total'){
      const ci=getCurrentStepIndex(target);
      html+='<span style="font-size:.78rem;background:#fdf6e3;color:#8a6410;padding:2px 8px;border-radius:4px">📍 Step '+(ci+1)+'/'+target.taSteps.length+'</span>';
    }
  }
  if(target.teachingSteps&&target.teachingSteps.length){
    const curStep=target.teachingSteps[target.dtStepIndex||0]||target.teachingSteps[0];
    html+='<span style="font-size:.75rem;background:#e2f0f7;color:#1a6f94;padding:2px 8px;border-radius:4px;white-space:normal;word-break:break-word" title="'+esc(curStep)+'">📋 '+esc(curStep)+'</span>';
  }
  if(target.status==='flagged'){html+='<span class="target-status status-flagged" title="Ready to master">M</span>';}
  if(target.dataType!=='checklist'){html+='<button class="btn btn-xs btn-outline no-print" onclick="toggleSessionGraph(\''+graphId+'\',\''+lesson.id+'\',\''+sd.id+'\',\''+target.id+'\')">📊 Graph</button>';}
  html+='</div>';
  if(target.note)html+='<div style="background:#fdf6e3;border-left:3px solid #e6a71f;padding:5px 10px;font-size:.8rem;color:#8a6410;border-radius:0 4px 4px 0;margin-bottom:8px">📌 '+esc(target.note)+'</div>';

  // expandable graph
  if(target.dataType!=='checklist'){html+='<div id="'+graphId+'" class="session-graph-wrap hidden"><div class="chart-wrap" style="height:150px"><canvas id="c_'+graphId+'"></canvas></div></div>';}

  // data entry
  if(target.dataType==='percent'){
    html+='<div class="form-row" style="margin-bottom:0"><div class="fg-sm"><label>Correct</label><input type="number" id="cor_'+id+'" min="0" placeholder="0" style="width:70px" oninput="calcPct(\''+id+'\')"></div><div class="fg-sm"><label>Total trials</label><input type="number" id="tot_'+id+'" min="5" value="'+target.trialCount+'" style="width:70px" oninput="calcPct(\''+id+'\')"></div><div style="display:flex;align-items:flex-end;padding-bottom:9px"><span id="pctlbl_'+id+'" style="font-size:1rem;font-weight:700;color:var(--primary);min-width:50px"></span></div></div>';

  } else if(target.dataType==='ta'){
    const mode=target.chainingMode||'total';
    const teachIdx=getCurrentStepIndex(target);
    // Per-step history table (last 3 sessions, oldest→newest)
    const _sxSess=DB.sessions.filter(s=>s.clientId===selectedClientId).sort((a,b)=>a.date.localeCompare(b.date));
    const _sxRecent=[];
    _sxSess.forEach(s=>{
      s.lessonData&&s.lessonData.forEach(ld=>{
        if(ld.lessonId!==lesson.id)return;
        ld.targets&&ld.targets.forEach(te=>{
          if(te.targetId!==target.id||!te.steps)return;
          _sxRecent.push({date:s.date,tx:s.txName?s.txName.split(' ')[0]:'',steps:te.steps});
        });
      });
    });
    const _sxLast3=_sxRecent.slice(-3);
    const _sxLast2=_sxRecent.slice(-2);
    // Date header row
    if(_sxLast2.length){
      const _dateHdr='<div style="display:flex;align-items:center;gap:6px;padding:2px 0 4px;border-bottom:1px solid var(--border);margin-bottom:4px">'
        +'<span style="flex:1;font-size:.68rem;color:var(--muted)">Step</span>'
        +'<div style="display:flex;gap:4px">'
        +_sxLast2.map(sess=>'<span style="font-size:.65rem;color:var(--muted);min-width:22px;text-align:center;white-space:nowrap">'+fmtDateShort(sess.date)+'</span>').join('')
        +'</div>'
        +'<div style="flex-shrink:0;min-width:90px"></div>'
        +'</div>';
      html+=_dateHdr;
    }
    html+=target.taSteps.map((s,i)=>{
      const isMastered=isStepMastered(target,i);
      const isTeach=mode!=='total'&&i===teachIdx&&!isMastered;
      const rowBg=isTeach?'background:#fdf6e3;':'';
      const teachLabel=isTeach?'<span style="font-size:.68rem;color:#c98a12;font-weight:700;margin-left:3px">←TEACH</span>':'';
      const mastLabel=isMastered?'<span style="font-size:.68rem;color:#4fa14a;margin-left:3px">✓</span>':'';
      // history cells (last 2) — date shown as header only, not per row
      const histCells=_sxLast2.map(sess=>{
        const sr=sess.steps&&sess.steps[i];const res=sr?sr.result:'';
        const bg=res==='+'?'#e2f2df':res==='-'?'#fbe0da':res==='P'?'#fbeecb':'#eef1f4';
        const col=res==='+'?'#4fa14a':res==='-'?'#d84a3a':res==='P'?'#b88a10':'#94a0ae';
        return'<span style="background:'+bg+';color:'+col+';font-weight:700;font-size:.72rem;border-radius:4px;padding:1px 5px;min-width:22px;text-align:center;display:inline-block">'+(res||'—')+'</span>';
      }).join('');
      let ctrl='';
      if(isMastered){ctrl='<span style="font-size:.75rem;color:#4fa14a;white-space:nowrap">✓ mastered</span>';}
      else{ctrl='<div class="cpi-group"><button class="cpi-btn plus" data-id="ta_'+id+'_'+i+'" onclick="toggleCPI(this)">+</button><button class="cpi-btn P" data-id="ta_'+id+'_'+i+'" onclick="toggleCPI(this)">P</button><button class="cpi-btn minus" data-id="ta_'+id+'_'+i+'" onclick="toggleCPI(this)">−</button></div>';}
      return '<div class="ta-row" style="display:flex;align-items:center;gap:6px;flex-wrap:nowrap;'+rowBg+'">'
        +'<span style="flex:1;font-size:.78rem;min-width:0"><b>'+(i+1)+'.</b> '+esc(s)+teachLabel+mastLabel+'</span>'
        +(histCells?'<div style="display:flex;gap:4px;align-items:center">'+histCells+'</div>':'')
        +'<div style="flex-shrink:0">'+ctrl+'</div>'
        +'</div>';
    }).join('');

  } else if(target.dataType==='rating'){
    const rs=target.ratingScale||{min:1,max:5,labels:{}};
    html+='<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px">';
    for(let v=rs.min;v<=rs.max;v++){
      const lbl=rs.labels&&rs.labels[v]?rs.labels[v]:'';
      html+='<button class="cpi-btn" style="width:auto;padding:4px 10px;height:auto;line-height:1.4;font-size:.8rem;text-align:center" data-id="rt_'+id+'" data-val="'+v+'" onclick="toggleRating(this)"><strong>'+v+'</strong>'+(lbl?'<br><span style="font-size:.7rem;font-weight:400">'+esc(lbl)+'</span>':'')+'</button>';
    }
    html+='</div>';
  } else if(target.dataType==='tally'){
    const goalTxt=target.tallyGoal?(` — goal: ${target.tallyGoal}`+(target.tallyPeriod?` per ${target.tallyPeriod} min`:'')):''
    html+='<div style="margin-top:6px">';
    html+='<label style="font-size:.82rem;color:var(--muted)">Count observed'+goalTxt+'</label>';
    html+='<div style="display:flex;align-items:center;gap:8px;margin-top:4px">';
    html+='<button class="cpi-btn minus" style="font-size:1.2rem;width:36px;height:36px" onclick="adjustTally(\'dec_'+id+'\',\'tally_'+id+'\')">−</button>';
    html+='<input type="number" id="tally_'+id+'" min="0" value="" placeholder="0" style="width:70px;font-size:1.3rem;font-weight:700;text-align:center;border:2px solid var(--primary);border-radius:8px;padding:4px">';
    html+='<button class="cpi-btn plus" style="font-size:1.2rem;width:36px;height:36px" onclick="adjustTally(\'inc_'+id+'\',\'tally_'+id+'\')">\+</button>';
    html+='</div></div>';
  } else if(target.dataType==='checklist'){
    // First Trial only — C/P/I/N/A buttons are the sole data entry
    html+='<div style="margin-top:8px">';
    html+='<div style="font-size:.78rem;font-weight:600;color:var(--muted);letter-spacing:.05em;text-transform:uppercase;margin-bottom:8px">First Trial</div>';
    if(['junior','senior','qcd','supervisor','director'].includes(currentUser.role)){
      html+='<div style="display:flex;gap:6px;margin-bottom:6px">';
      html+='<button class="ft-btn" data-id="ft_'+id+'" data-val="C" onclick="toggleFT(this)" style="flex:1;padding:8px 0;font-size:.95rem;font-weight:700;border-radius:6px;border:1px solid var(--border);background:var(--bg);cursor:pointer">C</button>';
      html+='<button class="ft-btn" data-id="ft_'+id+'" data-val="P" onclick="toggleFT(this)" style="flex:1;padding:8px 0;font-size:.95rem;font-weight:700;border-radius:6px;border:1px solid var(--border);background:var(--bg);cursor:pointer">P</button>';
      html+='<button class="ft-btn" data-id="ft_'+id+'" data-val="I" onclick="toggleFT(this)" style="flex:1;padding:8px 0;font-size:.95rem;font-weight:700;border-radius:6px;border:1px solid var(--border);background:var(--bg);cursor:pointer">I</button>';
      html+='<button class="ft-btn" data-id="ft_'+id+'" data-val="N/A" onclick="toggleFT(this)" style="flex:1;padding:8px 0;font-size:.95rem;font-weight:700;border-radius:6px;border:1px solid var(--border);background:var(--bg);cursor:pointer">N/A</button>';
      html+='</div>';
    }
    html+=_ftStrip(lesson,target,target.firstTrialData||[],'Recent',sd);
    html+=_ftCriteriaProgress(lesson,target);
    html+='</div>';
  }

  // First Trial recorder — percent only
  if(target.dataType==='percent'){
  html+='<div class="ft-section" style="margin-top:10px;border-top:1px solid var(--border);padding-top:10px">';
  html+='<div style="font-size:.78rem;font-weight:600;color:var(--muted);letter-spacing:.05em;text-transform:uppercase;margin-bottom:8px">First Trial</div>';
  if(['junior','senior','qcd','supervisor','director'].includes(currentUser.role)){
    html+='<div style="display:flex;gap:6px;margin-bottom:6px">';
    html+='<button class="ft-btn" data-id="ft_'+id+'" data-val="C" onclick="toggleFT(this)" style="flex:1;padding:6px 0;font-size:.88rem;font-weight:600;border-radius:6px;border:1px solid var(--border);background:var(--bg);cursor:pointer">C</button>';
    html+='<button class="ft-btn" data-id="ft_'+id+'" data-val="P" onclick="toggleFT(this)" style="flex:1;padding:6px 0;font-size:.88rem;font-weight:600;border-radius:6px;border:1px solid var(--border);background:var(--bg);cursor:pointer">P</button>';
    html+='<button class="ft-btn" data-id="ft_'+id+'" data-val="I" onclick="toggleFT(this)" style="flex:1;padding:6px 0;font-size:.88rem;font-weight:600;border-radius:6px;border:1px solid var(--border);background:var(--bg);cursor:pointer">I</button>';
    html+='<button class="ft-btn" data-id="ft_'+id+'" data-val="N/A" onclick="toggleFT(this)" style="flex:1;padding:6px 0;font-size:.88rem;font-weight:600;border-radius:6px;border:1px solid var(--border);background:var(--bg);cursor:pointer">N/A</button>';
    html+='</div>';
  } else {
    html+='<p style="font-size:.78rem;color:var(--muted)">First trial recorded by TX during session.</p>';
  }
  // history dots (all roles see this)
  html+=_ftStrip(lesson,target,target.firstTrialData||[],'Data recorded',sd);
  html+='</div>';
  } // end First Trial recorder

  html+='</div>';

  return html;
}

function toggleFT(btn){
  const id=btn.dataset.id;
  // deselect all buttons for this target
  document.querySelectorAll('.ft-btn[data-id="'+id+'"]').forEach(function(b){
    b.style.background='var(--bg)';b.style.color='var(--text)';b.style.borderColor='var(--border)';b.classList.remove('ft-sel');
  });
  // select this one
  const val=btn.dataset.val;
  const col=val==='C'?{bg:'#e2f2df',c:'#0F6E56',b:'#5DCAA5'}:val==='P'?{bg:'#EEEDFE',c:'#534AB7',b:'#AFA9EC'}:val==='I'?{bg:'#fbe0da',c:'#b23a2a',b:'#ef8f6f'}:{bg:'#eef1f4',c:'#6b7280',b:'#cdd3db'};
  btn.style.background=col.bg;btn.style.color=col.c;btn.style.borderColor=col.b;btn.classList.add('ft-sel');
}

function calcPct(id){
  const corEl=document.getElementById('cor_'+id),totEl=document.getElementById('tot_'+id);
  const tot=parseFloat(totEl&&totEl.value)||0;
  let cor=parseFloat(corEl&&corEl.value)||0;
  if(tot>0&&cor>tot){cor=tot;if(corEl)corEl.value=tot;}
  const el=document.getElementById('pctlbl_'+id);
  if(el&&tot>0)el.textContent=Math.round(cor/tot*100)+'%';
}

const _graphDrawn={};
function toggleNA(id){
  const cb=document.getElementById('na_'+id);
  const block=cb&&cb.closest('.target-block');
  if(!block)return;
  const inputs=block.querySelectorAll('input:not([type=checkbox]),button.cpi-btn,textarea,select');
  inputs.forEach(el=>{el.disabled=cb.checked;el.style.opacity=cb.checked?'0.35':'1';});
  if(cb.checked){block.style.opacity='0.55';}else{block.style.opacity='1';}
}
function toggleSessionGraph(graphId,lessonId,sdId,targetId){
  const el=document.getElementById(graphId);
  if(!el)return;
  const isHidden=el.classList.contains('hidden');
  el.classList.toggle('hidden',!isHidden);
  el.classList.toggle('visible',isHidden);
  // draw chart first time it opens
  if(isHidden&&!_graphDrawn[graphId]){
    _graphDrawn[graphId]=true;
    const lesson=DB.lessons.find(l=>l.id===lessonId);
    if(!lesson)return;
    const sd=lesson.sds.find(s=>s.id===sdId);
    if(!sd)return;
    const target=sd.targets.find(t=>t.id===targetId);
    if(!target)return;
    setTimeout(()=>drawSessionGraph(lesson,sd,target,'c_'+graphId),120);
  }
}

function drawSessionGraph(lesson,sd,target,canvasId){
  const canvas=document.getElementById(canvasId);
  if(!canvas)return;
  const existingSess=Chart.getChart(canvas);if(existingSess)existingSess.destroy();
  const sessions=DB.sessions.filter(s=>s.clientId===selectedClientId&&(!graphMonth||s.date.slice(0,7)===graphMonth)).sort((a,b)=>a.date.localeCompare(b.date));
  const labels=[],vals=[],rawDates=[];
  sessions.forEach(s=>{
    s.lessonData&&s.lessonData.forEach(ld=>{
      if(ld.lessonId!==lesson.id)return;
      ld.targets&&ld.targets.forEach(t=>{
        if(t.targetId!==target.id)return;
        const v=t.pct!=null?t.pct:(t.rating!=null?t.rating:(t.count!=null?(t.count/(s.sessTime||2)):null));
        if(v!=null&&!t.na){labels.push(fmtDateShort(s.date)+'\n'+(s.txName||'').split(' ')[0]);vals.push(v);rawDates.push(s.date);}
      });
    });
  });
  if(!labels.length)return;
  const isRating=target.dataType==='rating';
  const isTally=target.dataType==='tally';
  const maxY=isRating?((target.ratingScale&&target.ratingScale.max||5)+0.5):isTally?Math.max(10,...(vals.length?vals:[10]))*1.2:108;
  const masteryLine=isRating?(target.ratingScale&&target.ratingScale.max||5):isTally?(target.tallyGoal||null):lesson.masteryRule.pct||80;
  // phase change lines
  const sgStepChanges=(target.dtStepChanges||[]).filter(c=>c.date);
  const sgPhaseLines=sgStepChanges.map(c=>{
    if(rawDates.length===0)return null;
    const sgSteps=target.teachingSteps||[];
    const _lbl='Step '+(c.to+1)+': '+(sgSteps[c.to]||'');
    // All-time view: pin by stored session count (disambiguates same-date sessions)
    if(c.sessionCount!=null&&!graphMonth){
      return{idx:Math.min(c.sessionCount,rawDates.length-1),label:_lbl};
    }
    // Month view (or legacy change without count): place by date within the visible points
    const sgAfterIdx=rawDates.findIndex(d=>d>=c.date);
    if(sgAfterIdx<0)return null;                       // change is newer than all visible sessions
    if(sgAfterIdx===0&&rawDates[0]!==c.date)return null; // change predates this window
    return{idx:sgAfterIdx,label:_lbl};
  }).filter(Boolean);
  const sgSdModLines=((sd&&sd.modHistory)||[]).map(function(m){
    if(!m.date||!rawDates.length)return null;
    const _ai=rawDates.findIndex(function(d){return d>=m.date;});
    return _ai>=0?{idx:_ai,label:m.label}:null;
  }).filter(Boolean).filter(function(v,i,a){return a.findIndex(function(x){return x.idx===v.idx;})===i;});
  const sgSdModPlugin=_makeModPlugin('sgSdMod',sgSdModLines);
  const sgPhasePlugin={id:'sgPhaseLines',afterDraw(chart){
    if(!sgPhaseLines.length)return;
    const ctx2=chart.ctx,xAxis=chart.scales.x,yAxis=chart.scales.y;
    sgPhaseLines.forEach(pl=>{
      if(pl.idx>=xAxis.ticks.length)return;
      const x=xAxis.getPixelForTick(pl.idx);
      ctx2.save();
      ctx2.strokeStyle='#e6a71f';ctx2.lineWidth=2;ctx2.setLineDash([5,3]);
      ctx2.beginPath();ctx2.moveTo(x,yAxis.top);ctx2.lineTo(x,yAxis.bottom);ctx2.stroke();
      ctx2.setLineDash([]);
      ctx2.font='bold 8px sans-serif';
      const tag=pl.label.length>16?pl.label.slice(0,15)+'…':pl.label;
      const tw=ctx2.measureText(tag).width+8;
      const tx=x-tw/2,ty=yAxis.bottom+16;
      ctx2.fillStyle='#e6a71f';
      ctx2.beginPath();ctx2.rect(tx,ty,tw,14);ctx2.fill();
      ctx2.fillStyle='#6e4e12';ctx2.textAlign='center';
      ctx2.fillText(tag,x,ty+10);
      ctx2.restore();
    });
  }};
  new Chart(canvas,{type:'line',data:{labels,datasets:[
    {label:'Score',data:vals,borderColor:'#1f8ec4',backgroundColor:'rgba(41,171,226,.1)',tension:0,fill:true,pointRadius:5,pointHoverRadius:7,segment:_brkSegment(_brkChartLines(rawDates))},
    {label:'Mastery',data:labels.map(()=>masteryLine),borderColor:'#4fa14a',borderDash:[4,4],pointRadius:0,fill:false}
  ]},plugins:[sgPhasePlugin,sgSdModPlugin,_makeClientBreakPlugin('clBrkSg',_brkChartLines(rawDates))],options:{responsive:true,maintainAspectRatio:false,layout:{padding:{top:18}},plugins:{legend:{display:false},tooltip:{callbacks:{label:ctx=>isRating?'Rating: '+ctx.parsed.y:isTally?(Math.round(ctx.parsed.y*10)/10)+'/hr':ctx.parsed.y+'%'}}},scales:{y:{beginAtZero:true,min:0,max:maxY,ticks:{stepSize:isRating?1:isTally?1:20,callback:v=>isRating?v:isTally?v:''+v+'%'},title:{display:true,text:isRating?'Rating':isTally?'Rate/hr':'% Correct',font:{size:10}}},x:{ticks:{font:{size:9},maxRotation:45,minRotation:30},title:{display:false}}}}});
}

// ── DT Session Entry ──
function renderDTSessionEntry(lesson){
  const dtSteps=lesson.teachingStyle==='DTT'?(lesson.dtType==='successive'?DT_SUCCESSIVE:DT_SIMULTANEOUS):[];
  if(!dtSteps.length)return'<p style="color:var(--muted);font-size:.87rem">DT phase active.</p>';
  const currentIdx=lesson.dtStepIndex||0;
  let html='<div class="phase-banner phase-dt">🔀 DT Phase — '+lesson.dtType.toUpperCase()+' &nbsp;|&nbsp; Step '+(currentIdx+1)+'/'+dtSteps.length+': <strong>'+dtSteps[currentIdx]+'</strong></div>';
  const id='dt_'+lesson.id;
  html+='<div class="dt-step-row active-dt">';
  html+='<p style="font-weight:600;font-size:.9rem;margin-bottom:10px">'+dtSteps[currentIdx]+'</p>';
  html+='<div class="form-row"><div style="flex:0 0 auto"><label>First trial</label><div class="cpi-group" style="margin-top:4px"><button class="cpi-btn plus" data-id="dtft_'+id+'" onclick="toggleCPI(this)">+</button><button class="cpi-btn minus" data-id="dtft_'+id+'" onclick="toggleCPI(this)">−</button></div></div><div class="fg-sm"><label>Correct trials</label><input type="number" id="dtcor_'+id+'" min="0" placeholder="0" style="width:70px" oninput="calcDtPct(\''+id+'\')"></div><div class="fg-sm"><label>Total trials</label><input type="number" id="dttot_'+id+'" min="0" placeholder="10" style="width:70px" oninput="calcDtPct(\''+id+'\')"></div><div style="display:flex;align-items:flex-end;padding-bottom:9px"><span id="dtpct_'+id+'" style="font-size:1rem;font-weight:700;color:var(--primary);min-width:50px"></span></div></div>';
  html+='</div>';
  return html;
}

function calcDtPct(id){
  const cor=parseFloat((document.getElementById('dtcor_'+id)||{}).value)||0;
  const tot=parseFloat((document.getElementById('dttot_'+id)||{}).value)||0;
  const el=document.getElementById('dtpct_'+id);
  if(el&&tot>0)el.textContent=Math.round(cor/tot*100)+'%';
}

// v-DJ: ONE count of "targets with data" for the Session coverage bar (_updateCoverageBar, js/50) and the
// End Session pop-up (confirmEndSession, js/20). It counts exactly what the Session screen shows: every active
// target of an acquisition lesson (not mastered, not on hold, not stimuli) and one DT step per DT lesson. "Has
// data" uses the same rules as saveSession (js/82): a typed number counts, including a tally of 0. Read only.
function _sessCoverage(){
  var total=0,done=0;
  DB.lessons.filter(function(l){return l.clientId===selectedClientId&&!_stimOnlyLesson(l);}).forEach(function(l){
    if(l.phase==='acquisition'){
      (l.sds||[]).forEach(function(sd){(sd.targets||[]).filter(function(t){return t.status!=='mastered'&&t.status!=='on_hold'&&!_isStimT(t);}).forEach(function(t){
        total++;
        var id=l.id+'_'+sd.id+'_'+t.id,has=false;
        if(t.dataType==='percent'){var e=document.getElementById('cor_'+id);has=!!(e&&e.value.trim()!=='');}
        else if(t.dataType==='rating'){has=!!document.querySelector('.cpi-btn[data-id="rt_'+id+'"].rating-sel');}
        else if(t.dataType==='tally'){var te=document.getElementById('tally_'+id);has=!!(te&&!isNaN(parseInt(te.value.trim())));}
        else if(t.dataType==='ta'){has=!!document.querySelector('.cpi-btn[data-id^="ta_'+id+'_"].sel');}
        else if(t.dataType==='checklist'){has=!!document.querySelector('.ft-btn[data-id="ft_'+id+'"].ft-sel');}
        if(has)done++;
      });});
    } else if(l.phase==='dt'&&l.teachingStyle==='DTT'){
      // the DT step box (renderDTSessionEntry): saved when First trial is tapped or Total trials is above 0
      total++;
      var did='dt_'+l.id;
      var ft=document.querySelector('.cpi-btn[data-id="dtft_'+did+'"].sel');
      var tot=parseInt((document.getElementById('dttot_'+did)||{}).value)||0;
      if(ft||tot>0)done++;
    }
  });
  return {total:total,done:done};
}

// ── Maintenance ──
function renderMaintenanceEntry(lesson){
  const allTargets=lesson.sds.flatMap(sd=>sd.targets.filter(t=>t.status==='mastered'));
  if(!allTargets.length)return'';
  // get last session result per target
  const lastResults={};
  DB.sessions.filter(s=>s.clientId===selectedClientId).sort((a,b)=>b.date.localeCompare(a.date)).forEach(s=>{
    s.lessonData&&s.lessonData.forEach(ld=>{
      if(ld.lessonId!==lesson.id)return;
      ld.targets&&ld.targets.forEach(t=>{
        if(t.dataType==='maintenance'&&!lastResults[t.targetId])
          lastResults[t.targetId]={result:t.result,date:s.date,txName:s.txName};
      });
    });
  });
  const supNote=lesson.supNotes&&lesson.supNotes.length?lesson.supNotes[lesson.supNotes.length-1]:null;
  const rows=allTargets.map(t=>{
    const last=lastResults[t.id];
    const lastBadge=last?'<span class="badge badge-'+(last.result==='+'?'green':last.result==='P'?'yellow':'red')+'" style="font-size:.72rem">'+last.result+' — '+fmtDateShort(last.date)+'</span>':'<span class="badge badge-gray" style="font-size:.72rem">No data</span>';
    return '<div class="cl-row"><span style="flex:1">'+esc(t.name)+'</span>'+lastBadge+'<div class="cpi-group"><button class="cpi-btn plus" data-id="mc_'+lesson.id+'_'+t.id+'" onclick="toggleCPI(this)">+</button><button class="cpi-btn P" data-id="mc_'+lesson.id+'_'+t.id+'" onclick="toggleCPI(this)">P</button><button class="cpi-btn minus" data-id="mc_'+lesson.id+'_'+t.id+'" onclick="toggleCPI(this)">−</button></div></div>';
  }).join('');
  return '<div class="checklist-wrap" style="margin-bottom:14px">'+(supNote?'<div class="alert alert-info" style="margin-bottom:8px;font-size:.82rem"><strong>Sup note:</strong> '+esc(supNote.text)+'</div>':'')+'<div style="display:flex;align-items:center;gap:8px;margin-bottom:8px"><strong>'+esc(lesson.name)+'</strong><span class="badge badge-green">MAINT</span><span style="font-size:.8rem;color:var(--muted)">'+esc(lesson.maintenanceSchedule||'schedule not set')+'</span></div><h4>📋 Maintenance Checklist</h4>'+rows+'</div>';
}

// ── CPI / Rating toggles ──
function toggleCPI(btn){
  const id=btn.dataset.id;
  document.querySelectorAll('.cpi-btn[data-id="'+id+'"]').forEach(b=>b.classList.remove('sel'));
  btn.classList.add('sel');
}
function adjustTally(action,inputId){const el=document.getElementById(inputId);if(!el)return;let v=parseInt(el.value)||0;if(action.startsWith('inc'))v++;else if(action.startsWith('dec')&&v>0)v--;el.value=v;}
function toggleRating(btn){
  const id=btn.dataset.id;
  document.querySelectorAll('.cpi-btn[data-id="'+id+'"]').forEach(b=>{b.classList.remove('rating-sel');b.style.background='';b.style.color='';b.style.borderColor='';});
  btn.classList.add('rating-sel');
  btn.style.background='#1f8ec4';btn.style.color='#fff';btn.style.borderColor='#1f8ec4';
}

// ── Chaining helpers ──
function getCurrentStepIndex(target){
  if(!target.chainingMode||target.chainingMode==='total')return -1;
  if(target.taStepOverride!=null)return target.taStepOverride;
  const steps=target.taSteps||[];
  if(target.chainingMode==='forward'){for(let i=0;i<steps.length;i++){if(!isStepMastered(target,i))return i;}return steps.length-1;}
  else{for(let i=steps.length-1;i>=0;i--){if(!isStepMastered(target,i))return i;}return 0;}
}
function isStepMastered(target,stepIdx){
  // Rule: 2 consecutive sessions with '+', across 2 different therapists
  const arr=(target.stepMasteryRecords||{})[stepIdx]||[];
  if(arr.length<2)return false;
  // Find the last 2 consecutive '+' entries; a '-' resets the streak
  let streak=[];
  for(let i=arr.length-1;i>=0;i--){
    if(arr[i].result==='+')streak.unshift(arr[i]);
    else break; // '-' breaks streak going backwards
  }
  if(streak.length<2)return false;
  // last 2 in streak must be from 2 different therapists
  const last2=streak.slice(-2);
  return last2[0].txId!==last2[1].txId;
}

// ── SAVE SESSION ──

