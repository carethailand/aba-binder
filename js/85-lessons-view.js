// ════════════════════════════════════════════════
// LESSONS VIEW
// ════════════════════════════════════════════════
function renderLessonsView(){
  const lessons=DB.lessons.filter(l=>l.clientId===selectedClientId).slice().sort((a,b)=>a.name.localeCompare(b.name));
  const addBtn=(['supervisor','director'].includes(currentUser.role)?_tlPeBtn():'')+(['supervisor','director'].includes(currentUser.role)?'<button class="btn btn-green btn-sm no-print" onclick="showAddLesson()">+ Add Lesson</button>':''); // v-FF: Toilet training button (js/94, only before it is set up)
  const active=lessons.filter(l=>l.phase!=='maintenance'&&l.phase!=='hold'&&l.phase!=='archived');
  active.sort(function(a,b){var sa=_isStarred(a.id)?0:1,sb=_isStarred(b.id)?0:1;return sa-sb||a.name.localeCompare(b.name);});
  const maint=lessons.filter(l=>l.phase==='maintenance');
  const held=lessons.filter(l=>l.phase==='hold');
  const archived=lessons.filter(l=>l.phase==='archived');
  const section=(title,color,items)=>items.length?'<div style="margin-bottom:6px"><div style="font-size:.72rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:'+color+';margin-bottom:8px;padding:4px 0;border-bottom:2px solid currentColor">'+title+' ('+items.length+')</div>'+items.map(renderLessonCard).join('')+'</div>':'';
  const cards=(section(ic('book',14)+' Active',  '#1f8ec4',active)
              +section(ic('circle-check',14)+' Maintenance','#4fa14a',maint)
              +section(ic('pause',14)+' On Hold','#c98a12',held)
              +section(ic('archive',14)+' Archived','#6b7280',archived))
              ||'<div class="empty-state">No lessons yet.</div>';

  return '<div style="display:flex;align-items:center;gap:10px;margin-bottom:16px;flex-wrap:wrap"><h2 style="flex:1">Lessons</h2>'+addBtn+'</div>'+_tlPeRow()+cards+'<div id="modal-area"></div>'; // v-FF: _tlPeRow = the Toilet training row (js/94), empty until it is set up
}

function renderMasteredSection(lesson,sd,si,supView){
  const mastered=sd.targets.filter(t=>t.status==='mastered');
  if(!mastered.length)return '';
  if(supView){
    const rows=mastered.map(t=>{
      const steps=t.teachingSteps||[];
      const curStep=steps.length?'Step '+((t.dtStepIndex||0)+1)+': '+(steps[t.dtStepIndex||0]||'—'):'—';
      const editBtn='<button class="btn btn-xs btn-outline no-print unlock-exempt" onclick="editTarget(\''+lesson.id+'\',\''+sd.id+'\',\''+t.id+'\')" title="Edit target">'+ic('pencil',14)+'</button>'
        +' <button class="btn btn-xs btn-outline no-print" style="font-size:.72rem" onclick="setTargetStatus(\''+lesson.id+'\',\''+sd.id+'\',\''+t.id+'\',\'in_progress\')" title="Reopen">'+ic('undo',14)+'</button>';
      const chartId='lch_'+lesson.id+'_'+sd.id+'_'+t.id;
      return '<details class="mastered-target-detail" data-mdet="'+lesson.id+'|'+sd.id+'|'+t.id+'">'
        +'<summary>'
        +'<span style="font-weight:600">'+ic('circle-check',15)+' '+esc(t.name)+'</span>'
        +'<span style="color:var(--muted);font-size:.74rem;margin-left:6px">'+(t.introducedDate||'—')+' '+ic('arrow-right',12)+' '+(t.masteredDate||'—')+'</span>'
        +'<span style="font-size:.74rem;background:#e2f0f7;color:#1a6f94;border-radius:4px;padding:1px 6px;margin-left:auto">'+esc(curStep)+'</span>'
        +' '+editBtn
        +'</summary>'
        +(t.dataType!=='checklist'?'<div class="chart-wrap" id="wrap_'+chartId+'" style="height:140px"><canvas id="'+chartId+'" style="height:140px"></canvas></div>':'')
        +'</details>';
    }).join('');
    return '<div class="mastered-section"><div class="mastered-section-header">'+ic('circle-check',15)+' Mastered ('+mastered.length+')</div>'+rows+'</div>';
  } else {
    const _lastMc={};
    DB.sessions.filter(function(s){return s.clientId===selectedClientId;}).sort(function(a,b){return b.date.localeCompare(a.date);}).forEach(function(s){
      (s.lessonData||[]).forEach(function(ld){
        if(ld.lessonId!==lesson.id)return;
        (ld.targets||[]).forEach(function(t){
          if(t.dataType==='maintenance'&&!_lastMc[t.targetId])_lastMc[t.targetId]={result:t.result,date:s.date};
        });
      });
    });
    const rows=mastered.map(function(t){
      const last=_lastMc[t.id];
      const lastBadge=last?'<span class="badge badge-'+(last.result==='+'?'green':last.result==='P'?'yellow':'red')+'" style="font-size:.7rem">'+last.result+' \u00b7 '+fmtDateShort(last.date)+'</span>':'<span class="badge badge-gray" style="font-size:.7rem">no probe yet</span>';
      return '<div class="cl-row" style="align-items:center;gap:8px"><span style="flex:1;font-weight:500">'+esc(t.name)+'</span>'+lastBadge+'<div class="cpi-group"><button class="cpi-btn plus" data-id="mc_'+lesson.id+'_'+t.id+'" onclick="toggleCPI(this)">+</button><button class="cpi-btn P" data-id="mc_'+lesson.id+'_'+t.id+'" onclick="toggleCPI(this)">P</button><button class="cpi-btn minus" data-id="mc_'+lesson.id+'_'+t.id+'" onclick="toggleCPI(this)">\u2212</button></div></div>';
    }).join('');
    return '<details class="mastered-drop" style="border:1px solid #cfe6c9;border-radius:8px;overflow:hidden;margin-top:8px;background:#fff"><summary style="cursor:pointer;list-style:none;display:flex;align-items:center;gap:8px;background:#eaf7e8;color:#2f6b2c;font-weight:600;font-size:.82rem;padding:8px 12px"><span class="det-arrow" style="display:inline-block;transition:transform .15s;font-size:.8rem">▶</span>'+ic('circle-check',15)+' Mastered ('+mastered.length+') <span style="font-weight:400;color:#3f8f3b;font-size:.72rem">— maintenance probe</span></summary><div style="padding:4px 4px 6px">'+rows+'</div></details>';
  }
}

function renderHoldSection(lesson,sd,supView){
  const held=sd.targets.filter(t=>t.status==='on_hold');
  if(!held.length)return '';
  if(supView){
    const rows=held.map(t=>{
      const eb='<button class="btn btn-xs btn-outline no-print unlock-exempt" onclick="editTarget(\''+lesson.id+'\',\''+sd.id+'\',\''+t.id+'\')" title="Edit target">'+ic('pencil',14)+'</button>'
        +' <button class="btn btn-xs btn-outline no-print" style="font-size:.72rem" onclick="setTargetStatus(\''+lesson.id+'\',\''+sd.id+'\',\''+t.id+'\',\'in_progress\')" title="Resume">'+ic('player-play',14)+' Resume</button>';
      return '<div style="display:flex;align-items:center;gap:8px;padding:6px 10px;border-bottom:1px solid #e6e9ee;font-size:.8rem">'
        +'<span style="flex:1;font-weight:600">'+ic('pause',15)+' '+esc(t.name)+'</span>'
        +'<span style="color:var(--muted);font-size:.74rem">'+(t.introducedDate||'—')+'</span>'
        +' '+eb+'</div>';
    }).join('');
    return '<div class="mastered-section" style="border-color:#f0d98f;margin-top:8px">'
      +'<div class="mastered-section-header" style="background:#fdf6e3;color:#8a6410">'+ic('pause',15)+' On Hold ('+held.length+')</div>'
      +rows+'</div>';
  } else {
    const rows=held.map(t=>{
      return '<tr><td><strong>'+esc(t.name)+'</strong></td><td style="color:var(--muted)">'+(t.introducedDate||'—')+'</td></tr>';
    }).join('');
    return '<div class="mastered-section" style="border-color:#f0d98f;margin-top:8px">'
      +'<div class="mastered-section-header" style="background:#fdf6e3;color:#8a6410">'+ic('pause',15)+' On Hold ('+held.length+')</div>'
      +'<table class="mastered-table"><thead><tr><th>Target</th><th>Introduced</th></tr></thead><tbody>'+rows+'</tbody></table></div>';
  }
}

function renderLessonCard(lesson){
  const phase=lesson.phase;
  const _lflag=lesson.sds.some(function(sd){return sd.targets.some(function(t){return t.status==='flagged';});});
  const _lstar=_isStarred(lesson.id);const _canStar=['supervisor','director'].includes(currentUser.role);
  const _starBtn=_canStar?('<button type="button" class="lc-star no-print unlock-exempt'+(_lstar?' on':'')+'" title="'+(_lstar?'Remove priority':'Mark as priority for TX')+'" aria-label="Priority" onclick="event.stopPropagation();toggleStarLesson(\''+lesson.id+'\')">'+ic('star',20)+'</button>'):(_lstar?'<span class="lc-starr">'+ic('star',18)+'</span>':'');
  const phaseBannerHtml='<div class="phase-banner phase-'+phase+'">'+(phase==='acquisition'?ic('book',16)+' ACQUISITION':phase==='dt'?ic('repeat',16)+' DT — '+(lesson.dtType||'').toUpperCase()+(lesson.dtStepIndex!=null?' | Step '+((lesson.dtStepIndex||0)+1)+': '+((lesson.dtType==='successive'?DT_SUCCESSIVE:DT_SIMULTANEOUS)[lesson.dtStepIndex||0]||''):''):phase==='archived'?ic('archive',16)+' ARCHIVED':ic('circle-check',16)+' MAINTENANCE — '+esc(lesson.maintenanceSchedule||''))+'</div>';
  const supNotesHtml=_noteFeed((lesson.supNotes||[]).map(function(n,ni){return {n:n,i:ni,btns:_noteBtns('lsn',n,{lid:lesson.id,idx:ni})};}));


  const sdsHtml=_orderedSDs(lesson.sds).map(function(_p){const sd=_sdSess(_p[0]),si=_p[1]; // Stimuli checklist targets live in the Stimuli Checklist tab
    const tHtml=sd.targets.filter(t=>t.status!=='mastered'&&t.status!=='on_hold').map(t=>{
      const isFlagged=t.status==='flagged';
      const chartId='lch_'+lesson.id+'_'+sd.id+'_'+t.id;
      const isTHold=t.status==='on_hold';
      const isTMast=t.status==='mastered';
      const editBtn=!['supervisor','director'].includes(currentUser.role)?''
        :'<button class="btn btn-xs btn-outline no-print unlock-exempt" onclick="editTarget(\''+lesson.id+'\',\''+sd.id+'\',\''+t.id+'\')" title="Edit target">'+ic('pencil',14)+'</button>'
        +(['supervisor','director'].includes(currentUser.role)&&!isTMast&&!isTHold
          ?'<button class="btn btn-xs btn-green no-print" style="padding:2px 7px" onclick="setTargetStatus(\''+lesson.id+'\',\''+sd.id+'\',\''+t.id+'\',\'mastered\')" title="Mark mastered">'+ic('check',14)+' Mastered</button>'
          :(['supervisor','director'].includes(currentUser.role)&&isTMast?'<button class="btn btn-xs btn-outline no-print" style="padding:2px 7px" onclick="setTargetStatus(\''+lesson.id+'\',\''+sd.id+'\',\''+t.id+'\',' + '\'in_progress\')" title="Un-master">'+ic('undo',14)+' Reopen</button>':'')
        )
        +(isTHold
          ?'<button class="btn btn-xs btn-outline no-print" style="padding:2px 7px" onclick="setTargetStatus(\''+lesson.id+'\',\''+sd.id+'\',\''+t.id+'\',' + '\'in_progress\')" title="Resume">'+ic('player-play',14)+' Resume</button>'
          :(!isTMast?'<button class="btn btn-xs no-print" style="padding:2px 7px;background:#fbeecb;color:#8a6410;border:1px solid #e8c14e" onclick="setTargetStatus(\''+lesson.id+'\',\''+sd.id+'\',\''+t.id+'\',' + '\'on_hold\')" title="Put on hold">'+ic('pause',14)+' Hold</button>':'')
        );
      let chainInfo='';
      if(t.dataType==='ta'){
        const _cm=t.chainingMode||'total';
        const _cmLabel=_cm==='forward'?ic('arrow-down',14)+' Forward':_cm==='backward'?ic('arrow-up',14)+' Backward':ic('arrows-horizontal',14)+' Total Task';
        let _chainHeader='<span style="font-size:.77rem;background:#fbeecb;color:#8a6410;padding:2px 8px;border-radius:4px;font-weight:600">'+_cmLabel+'</span>';
        if(_cm!=='total'){
          const ci=getCurrentStepIndex(t);
          const mCount=t.taSteps.filter((_,i)=>isStepMastered(t,i)).length;
          _chainHeader+=' <span style="font-size:.77rem;color:var(--muted)">'+ic('pin',14)+' Step '+(ci+1)+'/'+t.taSteps.length+' &nbsp;|&nbsp; '+ic('check',13)+' '+mCount+' mastered</span>';
        }
        // Per-step history table — last 3 sessions oldest→newest
        const _taSess=DB.sessions.filter(s=>s.clientId===selectedClientId).sort((a,b)=>a.date.localeCompare(b.date));
        const _taRecent=[];
        _taSess.forEach(s=>{
          s.lessonData&&s.lessonData.forEach(ld=>{
            if(ld.lessonId!==lesson.id)return;
            ld.targets&&ld.targets.forEach(te=>{
              if(te.targetId!==t.id||!te.steps)return;
              _taRecent.push({date:s.date,tx:s.txName?s.txName.split(' ')[0]:'',steps:te.steps});
            });
          });
        });
        const _taLast3=_taRecent.slice(-3);
        let _stepTable='';
        if(_taLast3.length&&t.taSteps&&t.taSteps.length){
          const _hdrCols=_taLast3.map(s=>'<th style="text-align:center;font-size:.68rem;color:var(--muted);padding:2px 6px;white-space:nowrap">'+fmtDateShort(s.date)+'<br>'+s.tx+'</th>').join('');
          const _rows=t.taSteps.map((step,si)=>{
            const isMast=(t.stepMasteryRecords&&t.stepMasteryRecords[si]&&isStepMastered(t,si));
            const _cols=_taLast3.map(sess=>{
              const sr=sess.steps&&sess.steps[si];
              const res=sr?sr.result:'';
              // v-EF: C / I / NR or the prompt code (old + / - / P results read the same: + = C, - = I, P = P)
              const _cc=res?_trCol(res,sr.nr,sr.pc):{c:'#94a0ae',bg:'#eef1f4'};
              const bg=_cc.bg,col=_cc.c;
              const disp=res?_trLab(res,sr.nr,sr.pc):'—';
              return'<td style="text-align:center;padding:2px 6px;background:'+bg+';color:'+col+';font-weight:700;font-size:.78rem">'+disp+'</td>';
            }).join('');
            const stepBg=isMast?'#f0faed':'';
            const stepCol=isMast?'#4fa14a':'inherit';
            return'<tr style="background:'+stepBg+'"><td style="font-size:.75rem;padding:2px 8px;color:'+stepCol+'">'+(isMast?ic('check',12)+' ':''+(si+1)+'. ')+esc(step)+'</td>'+_cols+'</tr>';
          }).join('');
          _stepTable='<div style="margin-top:6px;margin-bottom:8px;overflow-x:auto"><table style="width:100%;border-collapse:collapse;border:1px solid var(--border);border-radius:6px;overflow:hidden"><thead><tr style="background:#f5f6f8"><th style="text-align:left;font-size:.72rem;padding:3px 8px;color:var(--muted)">Step</th>'+_hdrCols+'</tr></thead><tbody>'+_rows+'</tbody></table></div>';
        }
        chainInfo='<div style="margin-bottom:6px">'+_chainHeader+_stepTable+'</div>';
      }
      let ratingInfo='';
      if(t.dataType==='tally'&&t.tallyGoal){ratingInfo='<p style="font-size:.75rem;color:var(--muted);margin-bottom:4px">Goal: '+t.tallyGoal+(t.tallyPeriod?' per '+t.tallyPeriod+' min':'')+'</p>';}
      if(t.dataType==='rating'){const _rs=_rsOf(t);ratingInfo='<p style="font-size:.75rem;color:var(--muted);margin-bottom:4px">Scale: '+[_rs.min+'–'+_rs.max].concat(Object.entries(_rs.labels).filter(([k,v])=>v&&String(v)!==k).map(([k,v])=>k+'='+esc(String(v)))).join(' · ')+' · Mastery: '+(_rsGoal(lesson,t)<_rs.max?_rsGoal(lesson,t)+' or above':_rs.max)+'</p>';}
      return '<div class="target-block" style="margin-bottom:8px"><div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-bottom:6px"><span style="flex:1;min-width:170px;font-weight:600;font-size:.87rem">'+esc(t.name)+'</span><span class="badge badge-'+(t.dataType==='ta'?'green':t.dataType==='rating'?'purple':t.dataType==='tally'?'orange':'blue')+'">'+dtLabel(t.dataType)+'</span>'+(t.teachingSteps&&t.teachingSteps.length?'<span class="badge" style="background:#e2f0f7;color:#1a6f94;font-size:.72rem" title="Current teaching step">'+ic('pin',13)+' Step '+((t.dtStepIndex||0)+1)+': '+(t.teachingSteps[t.dtStepIndex||0]||'')+'</span>':'')+'<span class="target-status status-'+t.status+'">'+t.status.replace(/_/g,' ')+'</span>'+editBtn+'</div>'+chainInfo+ratingInfo+(t.note?'<div style="background:#fdf6e3;border-left:3px solid #e6a71f;padding:5px 10px;font-size:.8rem;color:#8a6410;border-radius:0 4px 4px 0;margin-bottom:6px">'+ic('pin',14)+' '+esc(t.note)+'</div>':'')+_critBanner(lesson,sd,t,'edit')+(t.introducedDate?'<p style="font-size:.75rem;color:var(--muted)">Introduced: '+fmtDateShort(t.introducedDate)+(t.masteredDate?' | Mastered: '+fmtDateShort(t.masteredDate):'')+'</p>':'')+_ftStrip(lesson,t,t.firstTrialData||[],'Data recorded',sd)
      +(t.dataType!=='checklist'?'<div class="chart-wrap" id="wrap_lch_'+lesson.id+'_'+sd.id+'_'+t.id+'" style="height:140px"><canvas id="'+chartId+'" style="height:140px"></canvas></div>':'')+'</div>';
    }).join('');
    const mastHtml=renderMasteredSection(lesson,sd,si,true);
    const holdHtml=renderHoldSection(lesson,sd,true);
    const sdStyleBadge=_tsTag(sd.teachingStyle); // v-ES bigger coloured DTT / NET tag
    const _sdFlag=sd.targets.some(function(t){return t.status==='flagged';});
    const _isSup=['supervisor','director'].includes(currentUser.role);
    const _sdNotes=sd.notes||[];
    let sdNotesHtml='';
    // v-DG: shared notes look; the add box (supervisors) sits above the list, newest note right under it
    if(_isSup)sdNotesHtml+=_noteAddBox('sdnadd_'+sd.id,'Add SD note for TX…','onclick="addSDNote(\''+lesson.id+'\',\''+sd.id+'\')"');
    if(_sdNotes.length)sdNotesHtml+=_noteFeed(_sdNotes.map(function(n,ni){return {n:n,i:ni,btns:_noteBtns('sd',n,{lid:lesson.id,sid:sd.id,idx:ni})};}),{tone:'sd'});
    if(sdNotesHtml)sdNotesHtml='<div style="margin-bottom:10px">'+sdNotesHtml+'</div>';
    return '<details class="sd-block" data-sdid="'+sd.id+'"><summary class="sd-header"><span class="det-arrow" style="display:inline-block;transition:transform .15s;color:#234b63;font-size:.8rem;margin-right:2px">▶</span><h4>SD'+(si+1)+': '+esc(sd.sd)+'</h4>'+_sdTagHtml(sd)+sdStyleBadge+(_sdFlag?'<span class="badge badge-yellow" style="font-size:.72rem" title="A target here is ready to master">M</span>':'')+(_isSup?'<button class="btn btn-xs btn-outline no-print unlock-exempt" onclick="event.stopPropagation();editSD(\''+lesson.id+'\',\''+sd.id+'\')">'+ic('pencil',13)+' SD</button> <button class="btn btn-xs btn-outline no-print unlock-exempt" onclick="event.stopPropagation();markSDChange(\''+lesson.id+'\',\''+sd.id+'\')" title="Mark a plan change on the graph">'+ic('chart-line',13)+' Change</button> <button class="btn btn-xs btn-outline no-print unlock-exempt" onclick="event.stopPropagation();addTarget(\''+lesson.id+'\',\''+sd.id+'\')">+ Target</button> <button class="btn btn-xs no-print unlock-exempt" style="background:#fbeecb;color:#8a6410;border:1px solid #e8c14e" onclick="event.stopPropagation();setSDStatus(\''+lesson.id+'\',\''+sd.id+'\',\'on_hold\')" title="Put all targets on hold">'+ic('pause',13)+' Hold SD</button> <button class="btn btn-xs btn-green no-print unlock-exempt" onclick="event.stopPropagation();setSDStatus(\''+lesson.id+'\',\''+sd.id+'\',\'mastered\')" title="Mark all targets mastered">'+ic('check',13)+' Master SD</button> <button class="btn btn-xs no-print unlock-exempt" style="background:#fbe0da;color:#a3392b;border:1px solid #e6b3aa" onclick="event.stopPropagation();deleteSD(\''+lesson.id+'\',\''+sd.id+'\')" title="Delete this SD">'+ic('trash',14)+'</button>':'')+' </summary><div class="sd-body"><p style="font-size:.82rem;color:#374151;margin-bottom:6px"><strong style="color:#234b63">R:</strong> '+esc(sd.response)+'</p>'+sdNotesHtml+tHtml+holdHtml+mastHtml+'</div></details>';
  }).join('');

  // Status buttons (supervisor only)
  const isActive=phase==='acquisition'||phase==='active'||phase==='dt';
  const isMaint=phase==='maintenance';
  const isHold=phase==='hold';
  const isArchived=phase==='archived';
  const _isSupR=['supervisor','director'].includes(currentUser.role);
  const _phKey=isMaint?'maint':isHold?'hold':isArchived?'arch':'active';
  const _phLab={active:'Introduced',maint:'Maintenance',hold:'Hold',arch:'Archived'}[_phKey];
  const _phIc={active:'book',maint:'circle-check',hold:'pause',arch:'archive'}[_phKey];
  const statusBtns=_isSupR
    ?'<button type="button" class="lc-pill lc-p-'+_phKey+' no-print" onclick="event.stopPropagation();_lcSheet(\''+lesson.id+'\',\'status\')" title="Change status" aria-label="Status: '+_phLab+'. Tap to change">'+ic(_phIc,15)+'<span>'+_phLab+'</span>'+ic('chevron-down',14)+'</button>'
     +'<span class="print-only badge badge-gray">'+_phLab+'</span>'
    :'<span class="badge badge-'+(isActive?'blue':isMaint?'green':isArchived?'gray':'yellow')+'">'+(isActive?'Active':isMaint?'Maintenance':isArchived?'Archived':'On Hold')+'</span>';
  const supBtns=_isSupR?'<button type="button" class="btn btn-outline btn-sm lc-edit no-print" onclick="event.stopPropagation();editLesson(\''+lesson.id+'\')">'+ic('pencil',15)+' Edit</button><button type="button" class="btn btn-outline btn-sm lc-more no-print" onclick="event.stopPropagation();_lcSheet(\''+lesson.id+'\',\'more\')" title="More" aria-label="More">'+ic('dots',18)+'</button>':'';
  return '<details class="lesson-card" data-lid="'+lesson.id+'" style="margin-bottom:12px'+(isHold?';opacity:.6':'')+'"><summary style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;cursor:pointer;padding:10px 14px;list-style:none;user-select:none"><span class="det-arrow" style="display:inline-block;transition:transform .15s;font-size:.85rem">▶</span>'+_starBtn+'<h3 style="flex:1;min-width:140px">'+esc(lesson.name)+'</h3>'+(_lflag?'<span class="badge badge-yellow" title="A target here met criteria — awaiting review">M</span>':'')+(['supervisor','director'].includes(currentUser.role)?'':('<span class="badge badge-gray">'+lesson.teachingStyle+'</span>'))+'<span class="lc-ctl">'+statusBtns+supBtns+'</span>'+'</summary><div class="lesson-body" style="padding:12px 14px">'+phaseBannerHtml+(lesson.purpose?'<p style="font-size:.82rem;color:var(--muted);font-style:italic;margin-bottom:8px">'+esc(lesson.purpose)+'</p>':'')+_lessonDriveHtml(lesson)+'<div class="section-title">General Notes</div>'+(['supervisor','director'].includes(currentUser.role)?_noteAddBox('lnadd_'+lesson.id,'Update, change in procedure…','onclick="addLessonNoteBox(\''+lesson.id+'\')"'):'')+supNotesHtml+'<hr>'+sdsHtml+'</div></details>';
}

/* ══ Program Edit lesson row: status pill + "..." menu (v-EP, redesign step B6a) ══
   LOOK ONLY. The pill and the menu only OPEN a list; each row calls the same function the old button called
   (setLessonStatus, showReintroduceModal, addNewSD, deleteLesson), which still check requireActiveSession and ask before deleting.
   The sheet lives outside the page (#lc-sheet, like #pk-sheet) and is closed BEFORE the function runs. Nothing here saves. */
function _lcClose(){var h=document.getElementById('lc-sheet');if(h){h.className='unlock-exempt';h.innerHTML='';}}
function _lcRow(icn,lab,sub,js,cls){return '<button type="button" class="lc-r'+(cls?' '+cls:'')+'"'+(js?' onclick="'+js+'"':' disabled')+'>'+ic(icn,20)+'<span class="lc-rt"><b>'+lab+'</b>'+(sub?'<small>'+sub+'</small>':'')+'</span>'+(cls==='cur'?ic('check',18):'')+'</button>';}
function _lcSheet(lid,kind){
  if(!['supervisor','director'].includes(currentUser.role))return;
  var l=DB.lessons.find(function(x){return x.id===lid;});if(!l)return;
  var host=document.getElementById('lc-sheet');
  if(!host){host=document.createElement('div');host.id='lc-sheet';document.body.appendChild(host);}
  var cur=l.phase==='maintenance'?'maintenance':l.phase==='hold'?'hold':l.phase==='archived'?'archived':'active';
  var go=function(fn){return "_lcClose();"+fn+"('"+lid+"'";};
  var st=function(key,icn,lab,sub){var on=cur===key;return _lcRow(icn,lab,sub,on?'':go('setLessonStatus')+",'"+key+"')",on?'cur':'');};
  var body,sl;
  if(kind==='status'){
    sl='Change status';
    body=st('active','book','Introduced','Shows in the Session tab')+st('maintenance','circle-check','Maintenance','Moves to Maintenance')+st('hold','pause','Hold','Pause this lesson')+st('archived','archive','Archived','Retire: mastered, no more data');
  }else{
    sl='More';
    body=(cur==='maintenance'?_lcRow('refresh','Reintroduce','Back to teaching',go('showReintroduceModal')+')'):'')+_lcRow('plus','+ SD','Add a new SD to this lesson',go('addNewSD')+')')+_lcRow('trash','Delete lesson','Asks you to confirm first',go('deleteLesson')+')','del');
  }
  host.className='unlock-exempt on';
  host.innerHTML='<div class="pk-bk" onclick="_lcClose()"></div><div class="pk-pan" role="dialog" aria-label="'+esc(l.name)+'"><div class="pk-pt"><span>'+esc(l.name)+'</span><button type="button" class="pk-x" onclick="_lcClose()" aria-label="Close">'+ic('x',18)+'</button></div><div class="pk-sl">'+sl+'</div>'+body+'</div>';
}

function _lessonDriveHtml(lesson){
  var c=DB.clients.find(function(x){return x.id===selectedClientId;});
  var url=(c.driveLinks||{})[lesson.id]||'';
  var isSup=['supervisor','director'].includes(currentUser.role);
  if(!url&&!isSup)return '';
  var link=url?'<a href="'+esc(url)+'" target="_blank" rel="noopener" style="color:#1f8ec4;text-decoration:none;font-size:.8rem;white-space:nowrap">'+ic('paperclip',14)+' Stimuli folder</a>':'<span style="font-size:.78rem;color:var(--muted)">No stimuli link</span>';
  var edit=isSup?' <button class="btn btn-xs btn-outline no-print unlock-exempt" onclick="setLessonDrive(\''+lesson.id+'\')">'+(url?ic('pencil',14):'+ Link')+'</button>':'';
  return '<div style="margin:0 0 8px;display:flex;align-items:center;gap:8px;flex-wrap:wrap">'+link+edit+'</div>';
}
function setLessonDrive(lid){
  if(!['supervisor','director'].includes(currentUser.role))return;
  var c=DB.clients.find(function(x){return x.id===selectedClientId;});var cur=(c.driveLinks||{})[lid]||'';
  modal('<h3 style="margin-bottom:8px">Stimuli folder link</h3><p style="font-size:.8rem;color:var(--muted);margin-bottom:8px">Paste a Google Drive (or any) folder/file URL. It opens in a new tab — nothing is uploaded here.</p><label>URL<input id="dl-u" type="url" placeholder="https://drive.google.com/..." value="'+esc(cur)+'"></label><div style="display:flex;gap:8px;margin-top:14px"><button class="btn btn-primary" onclick="saveLessonDrive(\''+lid+'\')">Save</button>'+(cur?'<button class="btn" style="color:#a3392b;border:1px solid #e6b3aa;background:#fff" onclick="saveLessonDrive(\''+lid+'\',true)">Remove</button>':'')+'<button class="btn btn-outline" onclick="closeModal()">Cancel</button></div>');
}
function saveLessonDrive(lid,remove){
  var c=DB.clients.find(function(x){return x.id===selectedClientId;});if(!c.driveLinks)c.driveLinks={};
  if(remove){delete c.driveLinks[lid];}
  else{var u=((document.getElementById('dl-u')||{}).value||'').trim();if(u&&!/^https?:\/\//i.test(u)){toast('Link must start with http:// or https://');return;}if(u){c.driveLinks[lid]=u;}else{delete c.driveLinks[lid];}}
  sbSaveClient(c);closeModal();render();
}
function _isStarred(lid){var c=DB.clients.find(function(x){return x.id===selectedClientId;});return !!(c.starred&&c.starred[lid]);}
function toggleStarLesson(lid){
  if(!['supervisor','director'].includes(currentUser.role))return;
  var c=DB.clients.find(function(x){return x.id===selectedClientId;});if(!c.starred)c.starred={};
  if(c.starred[lid]){delete c.starred[lid];}else{c.starred[lid]=true;}
  sbSaveClient(c);render();
}
// ── NOTES: edit / delete everywhere (v-CV) ──
// Notes are changed on the LATEST saved copy (re-read first), so another person's new note is never lost, and the screen changes only after the save worked.
var _nreg=[],_nx=null;
function _noteOwn(n){var u=currentUser;if(!u||!n)return false;return !!((n.authorId&&n.authorId===u.id)||(n.author&&(n.author===u.id||n.author===u.name))||(n.authorName&&n.authorName===u.name));}
// supervisors/directors: any note on a case they can edit; therapists: their own notes; admin may also delete team notes (as before)
function _noteCan(n,kind,action){
  var r=currentUser&&currentUser.role;if(!r)return false;
  if(kind==='comm'&&action==='del'&&r==='admin')return true;
  if(['supervisor','director'].includes(r))return !_coverSupLimited()&&!isViewOnly();
  if(['junior','senior','qcd'].includes(r))return !isViewOnly()&&_noteOwn(n);
  return false;
}
function _nFind(list,r){
  if(r.id){var i=list.findIndex(function(x){return x&&x.id===r.id;});if(i>=0)return i;}
  var best=-1,bd=1e9;
  list.forEach(function(x,k){if(x&&(x.date||'')===r.d&&((x.text||'').trim())===r.t){var dd=Math.abs(k-(r.idx==null?0:r.idx));if(dd<bd){bd=dd;best=k;}}});
  return best;
}
function _noteList(r){
  var c=DB.clients.find(function(x){return x.id===(r.ctx&&r.ctx.cid);})||{};
  if(r.kind==='gen')return c.notes||[];
  if(r.kind==='beh')return c.behaviorNotes||[];
  if(r.kind==='comm')return c.commNotes||[];
  if(r.kind==='tln')return c.toiletNotes||[]; // v-FF: Toilet tab Program notes
  var l=DB.lessons.find(function(x){return x.id===(r.ctx&&r.ctx.lid);});if(!l)return [];
  if(r.kind==='lsn')return l.supNotes||[];
  if(r.kind==='sd'){var sd=(l.sds||[]).find(function(x){return x.id===r.ctx.sid;});return sd?(sd.notes||[]):[];}
  return [];
}
function _noteCur(r){var l=_noteList(r),i=_nFind(l,r);return i<0?null:(l[i].text||'');}
function _noteBtns(kind,n,ctx){
  var ce=_noteCan(n,kind,'edit'),cd=_noteCan(n,kind,'del');if(!ce&&!cd)return '';
  ctx=ctx||{};if(!ctx.cid)ctx.cid=selectedClientId;
  var i=_nreg.push({kind:kind,ctx:ctx,id:n.id||'',d:n.date||'',t:(n.text||'').trim(),idx:ctx.idx,own:{authorId:n.authorId,author:n.author,authorName:n.authorName}})-1;
  return '<span class="note-btns no-print">'+(ce?'<button type="button" class="nb unlock-exempt" title="Edit note" onclick="_noteEdit('+i+')" aria-label="Edit note">'+ic('pencil',14)+'</button>':'')+(cd?'<button type="button" class="nb nb-del unlock-exempt" title="Delete note" onclick="_noteDel('+i+')" aria-label="Delete note">'+ic('trash',14)+'</button>':'')+'</span>';
}
// ── v-DG: ONE look for every notes list and add-note box (Sup Notes, Team Notes, lesson + SD notes, Behavior, School Shadow) ──
// LOOK ONLY: these never save. Each list still passes its own edit/delete buttons and its own add handler, unchanged.
// Same everywhere: newest on top (date, then the one added last), fixed-height scroll box (prints in full),
// date as dd.mm.yy, first name, "(edited)", the same ✏ / 🗑 buttons, the same empty text. Only the accent colour
// follows the area (tone: '' supervisor green, 'team' blue, 'sd' yellow, 'beh' red, 'ss' School Shadow grey).
// row = {n: the note, i: its real position (tie-break for old notes), who, tag (html after the name), btns (html), body (html, default formatNoteText)}
function _nfSort(a,b){return String(b.n.date||'').slice(0,10).localeCompare(String(a.n.date||'').slice(0,10))||(_sessSavedAt(b.n)-_sessSavedAt(a.n))||((b.i||0)-(a.i||0));}
function _nfWho(n){
  var nm=n&&(n.authorName||n.txName)||'';
  if(!nm&&n){var id=n.authorId||n.author;var u=id&&(DB.users||[]).find(function(x){return x.id===id;});nm=u?u.name:((n.author&&!/^[0-9a-z-]{12,}$/.test(n.author))?n.author:'');}
  return String(nm||'').trim().split(' ')[0];
}
function _nfBtns(ed,del){
  if(!ed&&!del)return '';
  return '<span class="note-btns no-print">'+(ed?'<button type="button" class="nb" title="Edit note" onclick="'+ed+'" aria-label="Edit note">'+ic('pencil',14)+'</button>':'')+(del?'<button type="button" class="nb nb-del" title="Delete note" onclick="'+del+'" aria-label="Delete note">'+ic('trash',14)+'</button>':'')+'</span>';
}
function _noteFeed(rows,o){
  o=o||{};
  if(!rows||!rows.length)return '<p class="nf-empty">'+esc(o.empty||'No notes yet.')+'</p>';
  rows=rows.map(function(r,k){if(r.i==null)r.i=k;return r;}).sort(_nfSort);
  // v-EZ: o.flat = no fixed-height scroll box (Sup Notes day cards); o.nodate = the day card already shows the date
  return '<div class="nf-box'+(o.tone?' nf-'+o.tone:'')+(o.flat?' nf-flat':'')+'">'+rows.map(function(r){
    var n=r.n||{},who=r.who!=null?r.who:_nfWho(n);
    return '<div class="nf-item"><div class="nf-meta">'+(o.nodate?'':'<span class="nf-when">'+esc(fmtDateShort(String(n.date||'').slice(0,10)))+'</span>')
      +(who?'<span>'+(o.nodate?'':'· ')+esc(who)+'</span>':'')+(r.tag||'')+((n.editedDate||n.editedBy)?'<span class="note-ed">(edited)</span>':'')+(r.btns||'')+'</div>'
      +'<div class="nf-text">'+(r.body!=null?r.body:formatNoteText(n.text||''))+'</div></div>';
  }).join('')+'</div>';
}
// add-note box: same look and the same button word everywhere; the box id and the handler stay what each list had (typed-text drafts use the id)
function _noteAddBox(id,ph,btnAttrs,o){
  o=o||{};
  // v-EV: o.rich = Sup Notes: style buttons above (supervisors / directors only) and a preview below; same box id, same handler
  var rt=o.rich&&_rtCan();
  return (rt?_rtBar(id):'')+'<div class="nf-add no-print"><textarea id="'+id+'" rows="'+(o.rows||2)+'" placeholder="'+esc(ph||'Write a note…')+'"'+(rt?' data-rt="note" oninput="_rtPrev(this)"':'')+'></textarea><button type="button" class="btn btn-sm btn-primary" '+btnAttrs+'>'+(o.label||'Add')+'</button></div>'+(rt?_rtPrevBox(id,'note',''):'');
}
// ── v-EV: text styling (bold, underline, yellow and green highlight) in Sup Notes and the BIP plan text ──
// Kept as short tags INSIDE the same plain text: [b]..[/b] bold, [u]..[/u] underline, [y]..[/y] yellow, [g]..[/g] green.
// Nothing new is saved and no save path changed: a note / plan section is still one text. Screens, printouts and the
// archive file turn the tags into styling (_rtFmt); text without tags is drawn by the old functions, exactly as before.
// Only supervisors / directors get the buttons (_rtCan); everyone sees the styling. LOOK ONLY: never save in here,
// except that the buttons send the usual input / change events of the box (so drafts, the preview and saveBIPField see it).
function _rtCan(){var r=currentUser&&currentUser.role;return r==='supervisor'||r==='director';}
function _rtHas(t){return /\[\/?[bugy]\]/i.test(String(t||''));}
// tags out, styles per character: {t: the text people read, s: one style number per character (1 bold, 2 underline, 4 yellow, 8 green)}
function _rtParse(text){
  text=String(text||'');
  var vis=[],st=[],nb=0,nu=0,hl=[],last=0,m,re=/\[(\/?)([bugy])\]/gi;
  var add=function(s){var h=hl.length?hl[hl.length-1]:'',k=(nb>0?1:0)|(nu>0?2:0)|(h==='y'?4:h==='g'?8:0);for(var i=0;i<s.length;i++){vis.push(s.charAt(i));st.push(k);}};
  while((m=re.exec(text))){
    add(text.slice(last,m.index));last=re.lastIndex;
    var cl=!!m[1],t=m[2].toLowerCase();
    if(t==='b')nb=Math.max(0,nb+(cl?-1:1));
    else if(t==='u')nu=Math.max(0,nu+(cl?-1:1));
    else if(!cl)hl.push(t);
    else{var k=hl.lastIndexOf(t);if(k>=0)hl.splice(k,1);}
  }
  add(text.slice(last));
  return {t:vis.join(''),s:st};
}
// inline styles (not classes) so the printed pages and the archive file look the same; highlights print in colour
function _rtStyle(k){var a=[];if(k&1)a.push('font-weight:700');if(k&2)a.push('text-decoration:underline');if(k&12)a.push('background:'+(k&8?'#b9f6ca':'#fff176')+';border-radius:2px;-webkit-print-color-adjust:exact;print-color-adjust:exact');return a.join(';');}
function _rtSeg(P,a,b){
  var out='',i=a;
  while(i<b){var k=P.s[i],j=i;while(j<b&&P.s[j]===k)j++;var tx=esc(P.t.slice(i,j));out+=k?'<span class="rt" style="'+_rtStyle(k)+'">'+tx+'</span>':tx;i=j;}
  return out;
}
// one line of text with no line structure (BIP definition in the Overview)
function _rtInl(t){if(!_rtHas(t))return esc(t);var P=_rtParse(t);return _rtSeg(P,0,P.t.length);}
// the same line rules as the three old formatters, read on the text WITHOUT tags, so "- " bullets and bold "Label:" still work:
// look 'note' = formatNoteText (Sup Notes on screen), 'bip' = the body of _bipBlock (BIP plan, screen + printed BIP), 'print' = _ssFmt (Day report)
function _rtFmt(text,look){
  var P=_rtParse(text),L=[],re=/[^\n]+/g,m;
  while((m=re.exec(P.t))){if(m[0].trim())L.push({o:m.index,s:m[0]});}
  return L.map(function(x){
    var line=x.s,o=x.o;
    if(look==='print'){var lead=line.length-line.replace(/^\s+/,'').length;line=line.trim();o+=lead;}
    var S=function(a,b){return _rtSeg(P,o+a,o+b);},bm=line.match(/^[-•*]\s+/),lm,off;
    if(look==='bip'){
      if(bm)return '<div style="display:flex;gap:7px;margin:0 0 6px 0;font-size:.84rem;line-height:1.55"><span style="color:#1f8ec4;flex-shrink:0;margin-top:2px">▸</span><span>'+S(bm[0].length,line.length)+'</span></div>';
      lm=line.match(/^([A-Za-z][^:]{1,50}?):(?:\s+(.+))?\s*$/);
      if(lm){off=lm[2]?line.indexOf(lm[2],lm[1].length+1):0;return '<p style="font-size:.84rem;margin:0 0 7px 0;line-height:1.6;color:#374151"><strong style="color:#1f2733">'+S(0,lm[1].length)+':</strong>'+(lm[2]?' '+S(off,off+lm[2].length):'')+'</p>';}
      return '<p style="font-size:.84rem;margin:0 0 7px 0;line-height:1.6;font-weight:500;color:#374151">'+S(0,line.length)+'</p>';
    }
    if(look==='print'){
      if(bm)return '<div style="display:flex;gap:7px;margin:0 0 3px;line-height:1.5"><span style="color:#1f8ec4;flex-shrink:0">▸</span><span>'+S(bm[0].length,line.length)+'</span></div>';
      if(/^rec\s*:/i.test(line))return '<p style="margin:0 0 3px;line-height:1.5;font-style:italic">'+S(0,line.length)+'</p>';
      lm=line.match(/^([A-Za-z฀-๿][^:]{0,50}?):(?:\s+(.+))?$/);
      if(lm){off=lm[2]?line.indexOf(lm[2],lm[1].length+1):0;return '<p style="margin:0 0 3px;line-height:1.5"><strong>'+S(0,lm[1].length)+':</strong>'+(lm[2]?' '+S(off,off+lm[2].length):'')+'</p>';}
      return '<p style="margin:0 0 3px;line-height:1.5">'+S(0,line.length)+'</p>';
    }
    if(bm)return '<div style="display:flex;gap:7px;margin:0 0 5px 0;line-height:1.55"><span style="color:var(--sup);flex-shrink:0;margin-top:2px">▸</span><span>'+S(bm[0].length,line.length)+'</span></div>';
    lm=line.match(/^([^:\n]{1,60}?):(?:\s+(.+?))?\s*$/);
    if(lm){off=lm[2]?line.indexOf(lm[2],lm[1].length+1):0;return '<p style="margin:0 0 6px 0;line-height:1.55"><strong>'+S(0,lm[1].length)+':</strong>'+(lm[2]?' '+S(off,off+lm[2].length):'')+'</p>';}
    return '<p style="margin:0 0 6px 0;line-height:1.55">'+S(0,line.length)+'</p>';
  }).join('');
}
// Sup Notes on screen: styled when it has tags, else the old formatNoteText
function _rtNote(t){return _rtHas(t)?_rtFmt(t,'note'):formatNoteText(t);}
// the style buttons above a writing box (supervisors / directors only). mousedown is stopped so the selection stays in the box
function _rtBar(id){
  if(!_rtCan())return '';
  var b=function(tag,lab,tt,cls){return '<button type="button" class="rt-btn'+(cls?' '+cls:'')+'" title="'+tt+'" aria-label="'+tt+'" onmousedown="event.preventDefault()" onclick="_rtWrap(\''+id+'\',\''+tag+'\')">'+lab+'</button>';};
  return '<div class="rt-bar no-print" role="toolbar" aria-label="Text style">'+b('b','<b>B</b>','Bold')+b('u','<u>U</u>','Underline')
    +b('y','<span class="rt-sw" style="background:#fff176">A</span>','Yellow highlight')+b('g','<span class="rt-sw" style="background:#b9f6ca">A</span>','Green highlight')
    +b('x','Clear','Remove styling (from the selected text, or the whole box when nothing is selected)','rt-clr')+'<span class="rt-tip">Select words, then tap a style</span></div>';
}
function _rtPrevBox(id,look,val){var h=_rtHas(val)?'<div class="rt-prev-l">Preview</div>'+_rtFmt(val,look):'';return '<div class="rt-prev no-print" id="'+id+'_rtp"'+(h?'':' style="display:none"')+'>'+h+'</div>';}
function _rtPrev(el){
  if(!el||!el.id)return;var p=document.getElementById(el.id+'_rtp');if(!p)return;var v=el.value||'';
  if(_rtHas(v)){p.innerHTML='<div class="rt-prev-l">Preview</div>'+_rtFmt(v,el.getAttribute('data-rt')||'note');p.style.display='';}else{p.innerHTML='';p.style.display='none';}
}
function _rtPrevAll(){try{document.querySelectorAll('textarea[data-rt]').forEach(_rtPrev);}catch(e){}}
// bold / underline / highlight the selected words (each line on its own, so bullets and "Label:" keep working); tap again to take it off.
// Nothing selected: puts an empty pair in and the cursor between, so the next words typed get the style. 'x' = take styling off.
function _rtWrap(id,tag){
  var el=document.getElementById(id);if(!el||el.disabled||el.readOnly||!_rtCan())return;
  var v=el.value,a=el.selectionStart,b=el.selectionEnd,TAG=/\[\/?[bugy]\]/gi,m;
  if(a==null){a=b=v.length;}
  if(tag==='x'){
    if(a===b){el.value=v.replace(TAG,'');el.setSelectionRange(0,0);}
    else{
      while((m=v.slice(0,a).match(/\[\/?[bugy]\]$/i)))a-=m[0].length; // tags right before / after the selection go too
      while((m=v.slice(b).match(/^\[\/?[bugy]\]/i)))b+=m[0].length;
      var mid=v.slice(a,b).replace(TAG,'');el.value=v.slice(0,a)+mid+v.slice(b);el.setSelectionRange(a,a+mid.length);
    }
  }else{
    var o='['+tag+']',c='[/'+tag+']',sel=v.slice(a,b),lo=sel.toLowerCase();
    if(a===b){el.value=v.slice(0,a)+o+c+v.slice(b);el.setSelectionRange(a+o.length,a+o.length);}
    else if(v.slice(Math.max(0,a-o.length),a).toLowerCase()===o&&v.slice(b,b+c.length).toLowerCase()===c){
      el.value=v.slice(0,a-o.length)+sel+v.slice(b+c.length);el.setSelectionRange(a-o.length,b-o.length);
    }else if(lo.indexOf(o)===0&&lo.slice(-c.length)===c&&sel.length>=o.length+c.length){
      var inner=sel.slice(o.length,sel.length-c.length);el.value=v.slice(0,a)+inner+v.slice(b);el.setSelectionRange(a,a+inner.length);
    }else{
      var w=sel.split('\n').map(function(l){var mm=l.match(/^(\s*)([\s\S]*?)(\s*)$/);return mm[2]?mm[1]+o+mm[2]+c+mm[3]:l;}).join('\n');
      el.value=v.slice(0,a)+w+v.slice(b);el.setSelectionRange(a,a+w.length);
    }
  }
  try{el.focus();}catch(e){}
  try{el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));}catch(e){}
}
function _noteEdit(i){
  var r=_nreg[i];if(!r)return;var cur=_noteCur(r);
  if(cur===null){toast('That note is no longer here.','error');render();return;}
  _nx={r:r};
  var rt=r.kind==='gen'&&_rtCan(); // v-EV: Sup Notes edit gets the style buttons + preview (supervisors / directors)
  // v-EZ: a Sup Note can move between General and Parent here (_nx.cat0 = what it is now; only a change is saved)
  var sw='';if(r.kind==='gen'){var _l=_noteList(r),_k=_nFind(_l,r),_c=(_k>=0&&_l[_k].cat==='parent')?'p':'g';_nx.cat0=_c;_nx.cat=_c;
    sw='<div class="sn-addrow sn-ed"><span class="sn-seg" role="group" aria-label="Note type"><button type="button" class="sn-g'+(_c==='g'?' on':'')+'" data-c="g" onclick="_nxCat(\'g\')">'+ic('file-text',15)+' General</button><button type="button" class="sn-p'+(_c==='p'?' on':'')+'" data-c="p" onclick="_nxCat(\'p\')">'+ic('users',15)+' Parent</button></span></div>';}
  modal('<div style="width:100%;max-width:460px"><h3 style="margin-bottom:10px">Edit note</h3>'+sw+(rt?_rtBar('nx-t'):'')+'<textarea id="nx-t" rows="5" style="width:100%"'+(rt?' data-rt="note" oninput="_rtPrev(this)"':'')+'>'+esc(cur)+'</textarea>'+(rt?_rtPrevBox('nx-t','note',cur):'')+'<div style="display:flex;gap:8px;margin-top:12px"><button class="btn btn-primary" onclick="_noteSaveEdit()">Save</button><button class="btn btn-outline" onclick="closeModal()">Cancel</button></div></div>');
}
function _nxCat(k){if(!_nx)return;_nx.cat=k==='p'?'p':'g';Array.prototype.forEach.call(document.querySelectorAll('.sn-ed .sn-seg button'),function(b){b.classList.toggle('on',b.getAttribute('data-c')===_nx.cat);});}
async function _noteSaveEdit(){
  var r=_nx&&_nx.r;if(!r)return;var el=document.getElementById('nx-t');var txt=el?el.value.trim():'';
  if(!txt){toast("A note can't be empty. Use Delete to remove it.",'error');return;}
  var cat=(r.kind==='gen'&&_nx.cat&&_nx.cat!==_nx.cat0)?(_nx.cat==='p'?'parent':'general'):''; // v-EZ: label written only when it was changed
  _noteDone(await _noteApply(r,'edit',txt,cat),'Note updated ✓','save the change');
}
function _noteDel(i){
  var r=_nreg[i];if(!r)return;var cur=_noteCur(r);
  if(cur===null){toast('That note is no longer here.','error');render();return;}
  _nx={r:r};
  var shown=cur.length>300?cur.slice(0,300)+'…':cur;
  modal('<div style="width:100%;max-width:460px"><h3 style="margin-bottom:8px">Delete this note?</h3><div style="background:#f5f6f8;border-radius:8px;padding:8px 10px;font-size:.85rem;max-height:30vh;overflow-y:auto;'+(r.kind==='gen'&&_rtHas(shown)?'">'+_rtFmt(shown,'note'):'white-space:pre-wrap">'+esc(shown))+'</div><p style="font-size:.82rem;color:var(--muted);margin:10px 0 0">This can\'t be undone.</p><div style="display:flex;gap:8px;margin-top:14px"><button class="btn btn-danger" onclick="_noteDoDel()">Delete</button><button class="btn btn-outline" onclick="closeModal()">Cancel</button></div></div>');
}
async function _noteDoDel(){var r=_nx&&_nx.r;if(!r)return;_noteDone(await _noteApply(r,'del'),'Note deleted ✓','delete the note');}
// v-DH: the ONE message for a new note, everywhere. Shown only when the save is confirmed; a failed save
// already shows the red "Save failed" badge. Look only: it waits on the save each list already makes.
function _noteSaved(p,msg){try{Promise.resolve(p).then(function(ok){if(ok)toast(msg||'Note saved ✓');},function(){});}catch(e){}}
// lesson / SD notes are saved by the background sync (saveData): watch for that lesson to be confirmed saved (read-only)
function _noteSavedLesson(lId,msg){
  var t0=Date.now();
  (function chk(){
    var l=DB.lessons.find(function(x){return x.id===lId;});if(!l)return;
    var ok=false;try{ok=_recBaseline['lessons:'+lId]===JSON.stringify(lessonToRow(l));}catch(e){}
    if(ok){toast(msg||'Note saved ✓');return;}
    if(Date.now()-t0<20000)setTimeout(chk,500);
  })();
}
function _noteDone(res,okMsg,what){
  if(res==='ok'){closeModal();toast(okMsg);render();return;}
  if(res==='gone'){closeModal();toast('That note was already changed or removed. The list has been refreshed.','error',6000);render();return;}
  if(res==='denied'){closeModal();toast("You can't change this note.",'error');return;}
  toast('⚠ Could not '+what+'. Nothing was changed — please check your connection and try again.','error',6000);
}
async function _noteApply(r,mode,newText,cat){
  if(!_noteCan(r.own||{},r.kind,mode==='del'?'del':'edit'))return 'denied';
  var fn=function(list){var i=_nFind(list,r);if(i<0)return false;
    if(mode==='del')list.splice(i,1);
    else{list[i].text=newText;list[i].editedBy=currentUser.name;list[i].editedDate=_todayLocal();if(cat&&r.kind==='gen')list[i].cat=cat;} // v-EZ: cat only for Sup Notes, only when changed
    return true;};
  if(r.kind==='gen'||r.kind==='beh'||r.kind==='comm'||r.kind==='tln')return await _clientListEdit(r.ctx.cid,{gen:'notes',beh:'behaviorNotes',comm:'commNotes',tln:'toiletNotes'}[r.kind],fn);
  return await _lessonNoteEdit(r,fn);
}
async function _clientListEdit(cid,key,fn){
  var c=DB.clients.find(function(x){return x.id===cid;});if(!c)return 'gone';
  try{
    // v-ET: save any unsaved local change of this client first (like _lessonNoteEdit), so continuing from the saved copy loses nothing
    if(_recBaseline['clients:'+cid]!==JSON.stringify(clientToRow(c))){if((await sbSaveClient(c))!==true)return 'fail';}
    var rows=await sbFetch('clients','GET',null,'select=*&id=eq.'+encodeURIComponent(cid));
    if(!Array.isArray(rows)||rows.length!==1)return 'fail';
    var srv=rowToClient(rows[0]);
    var list=JSON.parse(JSON.stringify(srv[key]||[]));
    if(fn(list)===false){c[key]=list;return 'gone';}
    var old=c[key];c[key]=list;
    var res=await sbSaveClient(c);
    if(res!==true){c[key]=old;return 'fail';} // v-ET: sbSaveClient returns false (never null) on a failed save
    return 'ok';
  }catch(e){return 'fail';}
}
async function _lessonNoteEdit(r,fn){
  var l=DB.lessons.find(function(x){return x.id===r.ctx.lid;});if(!l)return 'gone';
  var adopt=function(srv){var k=DB.lessons.findIndex(function(x){return x.id===srv.id;});if(k>=0)DB.lessons[k]=srv;_recBaseline['lessons:'+srv.id]=JSON.stringify(lessonToRow(srv));};
  try{
    // save any unsaved local change first, so nothing is lost when we continue from the saved copy
    if(_recBaseline['lessons:'+l.id]!==JSON.stringify(lessonToRow(l))){var f=await sbSaveLesson(l);if(f===null)return 'fail';}
    var rows=await sbFetch('lessons','GET',null,'select=*&id=eq.'+encodeURIComponent(l.id));
    if(!Array.isArray(rows)||rows.length!==1)return 'fail';
    var srv=rowToLesson(rows[0]),list;
    if(r.kind==='lsn'){if(!srv.supNotes)srv.supNotes=[];list=srv.supNotes;}
    else{var sd=(srv.sds||[]).find(function(x){return x.id===r.ctx.sid;});if(!sd)return 'gone';if(!sd.notes)sd.notes=[];list=sd.notes;}
    if(fn(list)===false){adopt(srv);return 'gone';}
    var res=await sbSaveLesson(srv);if(res===null)return 'fail';
    adopt(srv);return 'ok';
  }catch(e){return 'fail';}
}
// School Shadow observation notes: edit (delete already exists and asks first)
function _ssNoteEdit(id){
  if(!_ssCanSetup())return;var ss=_ssGet();var n=(ss.notes||[]).find(function(x){return x.id===id;});if(!n)return;
  _nx={ss:id};
  modal('<div style="width:100%;max-width:460px"><h3 style="margin-bottom:10px">Edit note</h3><textarea id="nx-t" rows="5" style="width:100%">'+esc(n.text||'')+'</textarea><div style="display:flex;gap:8px;margin-top:12px"><button class="btn btn-primary" onclick="_ssNoteSaveEdit()">Save</button><button class="btn btn-outline" onclick="closeModal()">Cancel</button></div></div>');
}
function _ssNoteSaveEdit(){
  if(!_ssCanSetup())return;var id=_nx&&_nx.ss;var ss=_ssGet();var n=(ss.notes||[]).find(function(x){return x.id===id;});if(!n){closeModal();return;}
  var el=document.getElementById('nx-t');var txt=el?el.value.trim():'';if(!txt){toast("A note can't be empty. Use Delete to remove it.",'error');return;}
  n.text=txt;n.editedBy=currentUser.name;n.editedDate=_todayLocal();_ssSave();closeModal();toast('Note updated ✓');render();
}
function addBehaviorNote(){
  if(!['supervisor','director'].includes(currentUser.role)){toast('Only supervisors can add behavior notes.');return;}
  var el=document.getElementById('beh-note-in');var txt=el?el.value.trim():'';if(!txt){toast('Type a note first');return;}
  var c=DB.clients.find(function(x){return x.id===selectedClientId;});if(!c.behaviorNotes)c.behaviorNotes=[];
  c.behaviorNotes.push({id:uid(),kind:_workKind(),date:_workDate(),authorId:currentUser.id,authorName:currentUser.name,text:txt});
  _noteSaved(sbSaveClient(c));_clearFieldDraft('beh-note-in');render();
}
function _behaviorNotesCard(){
  var c=DB.clients.find(function(x){return x.id===selectedClientId;});
  var isSup=['supervisor','director'].includes(currentUser.role);
  // v-DG: shared notes look (add box above, newest on top, scroll box); the add handler is unchanged
  var list=_noteFeed((c.behaviorNotes||[]).map(function(nn,k){return {n:nn,i:k,btns:_noteBtns('beh',nn,{cid:c.id})};}),{tone:'beh'});
  var addBox=isSup?_noteAddBox('beh-note-in','Unexpected behavior a sup noticed — no formal BIP needed...','onclick="addBehaviorNote()"'):'';
  return '<div class="card"><div style="display:flex;align-items:center;gap:8px;margin-bottom:8px"><h2 style="flex:1;margin:0;font-size:1.05rem;display:flex;align-items:center;gap:8px">'+ic('file-text',20)+' Behavior Notes</h2><span style="font-size:.74rem;color:var(--muted)">informal · '+(isSup?'you can add':'read only')+'</span></div><p style="font-size:.76rem;color:var(--muted);margin:0 0 8px">For unexpected behavior worth noting that doesn’t need a full BIP. Visible to the whole team.</p>'+addBox+list+'</div>';
}
function renderHeldLessonReadOnly(lesson){
  var body='';
  _orderedSDs(lesson.sds).forEach(function(_p){var sd=_p[0],si=_p[1];
    var tg=sd.targets.map(function(t){return '<div style="font-size:.8rem;margin:2px 0"><span class="target-status status-'+t.status+'" style="font-size:.7rem">'+t.status.replace(/_/g,' ')+'</span> '+esc(t.name)+(t.note?' <span style="color:#8a6410">— '+ic('pin',13)+' '+esc(t.note)+'</span>':'')+'</div>';}).join('');
    body+='<div style="margin-bottom:8px"><div style="font-weight:600;font-size:.83rem;color:#234b63">SD'+(si+1)+': '+esc(sd.sd)+'</div><div style="font-size:.8rem;color:#374151;margin:2px 0"><strong>R:</strong> '+esc(sd.response)+'</div>'+tg+'</div>';
  });
  return '<details class="lesson-card" style="margin-bottom:8px;opacity:.9"><summary style="display:flex;align-items:center;gap:8px;cursor:pointer;padding:9px 13px;list-style:none"><span style="font-size:1rem">▶</span><h3 style="flex:1;margin:0;font-size:1rem">'+esc(lesson.name)+'</h3><span class="badge" style="background:#fbeecb;color:#8a6410;border:1px solid #e8c14e">'+ic('pause',14)+' ON HOLD</span></summary><div style="padding:10px 14px"><p style="font-size:.78rem;color:var(--muted);margin-bottom:8px">Paused — review only, no data recorded.</p>'+_lessonDriveHtml(lesson)+body+'</div></details>';
}
function fmtDateShort(d){
  // d = 'YYYY-MM-DD' → '06.06.26'
  if(!d)return'';
  const parts=d.split('-');if(parts.length<3)return d;
  return parts[2]+'.'+parts[1]+'.'+parts[0].slice(2);
}
function _makeModPlugin(pid,lines){
  return {id:pid,afterDraw:function(chart){
    if(!lines||!lines.length)return;
    const c2=chart.ctx,xA=chart.scales.x,yA=chart.scales.y;
    lines.forEach(function(pl){
      if(pl.idx>=xA.ticks.length)return;
      const x=xA.getPixelForTick(pl.idx);
      c2.save();
      c2.strokeStyle='#8b5cf6';c2.lineWidth=2;c2.setLineDash([2,3]);
      c2.beginPath();c2.moveTo(x,yA.top);c2.lineTo(x,yA.bottom);c2.stroke();
      c2.setLineDash([]);
      c2.font='bold 8px sans-serif';
      const tag=pl.label?('✎ '+pl.label):'✎ Plan edited';const tw=c2.measureText(tag).width+8;
      c2.fillStyle='#8b5cf6';
      c2.beginPath();c2.rect(x-tw/2,yA.top-1,tw,13);c2.fill();
      c2.fillStyle='#fff';c2.textAlign='center';
      c2.fillText(tag,x,yA.top+8);
      c2.restore();
    });
  }};
}
// v-ES (supervisor feedback 16 Dec 2026): a screen graph shows the newest 15 points; older points sit to the left and the box scrolls back.
// Look only: the chart still gets ALL points (phase, change and break lines keep their places), it is only drawn wider than its box.
// The box opens at the newest end (direction:rtl on .chw-scroll). Used by the lesson, session and BIP graphs (js/80, js/90).
// v-ES (supervisor feedback 16 Dec 2026): the teaching style tag (DTT / NET) on a lesson part, bigger and coloured so it is easy to see. Look only.
function _tsTag(st){st=String(st||'').trim();if(!st)return '';var u=st.toUpperCase();return '<span class="ts-tag'+(u==='DTT'?' ts-dtt':u==='NET'?' ts-net':'')+'">'+esc(st)+'</span>';}
var _CH_WIN=15,_chAxReg=false;
function _chWin(canvas,n){
  if(!canvas||!canvas.parentElement)return;
  var inner=canvas.parentElement.classList.contains('chw-in')?canvas.parentElement:null;
  var p=inner?inner.parentElement.parentElement:canvas.parentElement;
  var wide=n>_CH_WIN;
  if(!wide&&!inner)return;
  if(!inner){
    var sc=document.createElement('div');sc.className='chw-sc';
    inner=document.createElement('div');inner.className='chw-in';
    p.insertBefore(sc,canvas);sc.appendChild(inner);inner.appendChild(canvas);
    if(getComputedStyle(p).position==='static')p.style.position='relative';
  }
  inner.style.width=wide?(Math.round(n/_CH_WIN*1000)/10)+'%':'100%';
  // a still copy of the left axis (numbers) stays in view while the graph scrolls (painted by the chwAxis plugin after each draw)
  var ax=p.querySelector(':scope>canvas.chw-ax');
  if(wide&&!ax){ax=document.createElement('canvas');ax.className='chw-ax';ax.setAttribute('aria-hidden','true');p.appendChild(ax);}
  if(!wide&&ax)ax.remove();
  if(!_chAxReg&&window.Chart){_chAxReg=true;Chart.register({id:'chwAxis',afterDraw:function(chart){
    try{var inn=chart.canvas.parentElement;if(!inn||!inn.classList.contains('chw-in'))return;
      var box=inn.parentElement&&inn.parentElement.parentElement;var a=box&&box.querySelector(':scope>canvas.chw-ax');var ya=chart.scales&&chart.scales.y;if(!a||!ya)return;
      var dpr=chart.currentDevicePixelRatio||1,w=Math.max(10,Math.floor(ya.right)-6),h=Math.min(chart.height,Math.ceil(ya.bottom)+6); // numbers only: stop before the dots and the date row
      a.width=Math.round(w*dpr);a.height=Math.round(h*dpr);a.style.width=w+'px';a.style.height=h+'px';
      var g=a.getContext('2d');g.fillStyle=(getComputedStyle(document.documentElement).getPropertyValue('--card')||'').trim()||'#fff';g.fillRect(0,0,a.width,a.height);
      g.drawImage(chart.canvas,0,0,a.width,a.height,0,0,a.width,a.height);
    }catch(e){}
  }});}
  var hint=p.nextElementSibling,has=!!(hint&&hint.classList.contains('chw-hint'));
  if(wide){var txt=ic('chevron-left',12)+' Newest '+_CH_WIN+' of '+n+' shown, scroll back for older';if(has)hint.innerHTML=txt;else p.insertAdjacentHTML('afterend','<div class="chw-hint no-print">'+txt+'</div>');}
  else if(has)hint.remove();
}
// v-FQ: the goal of a tally target as a number PER HOUR, because every tally graph is per hour. The goal is typed as a count per N minutes
// (5 per 30 min = 10 per hour). No minutes typed = the goal is read as per hour, as before. Text other than 'hour' (very old records) = no line.
// Used by the graphs in js/80, js/85 and the Progress Report (js/93). Look only.
function _tallyGoalHr(t){
  var g=t&&+t.tallyGoal,p=t&&t.tallyPeriod;if(!(g>0))return null;
  if(p==null||p===''||p==='hour')return g;
  var m=parseInt(p,10);return m>0?Math.round(g*600/m)/10:null;
}
function drawLessonChart(lesson,sd,target){
  if(target.dataType==='checklist')return; // no graph for First Trial targets
  const chartId='lch_'+lesson.id+'_'+sd.id+'_'+target.id;
  const wrapEl=document.getElementById('wrap_'+chartId);
  const canvas=document.getElementById(chartId);
  if(!canvas){if(wrapEl)wrapEl.innerHTML='<p style="font-size:.78rem;color:var(--muted);padding:8px 0">No data yet.</p>';return;}
  // Set explicit pixel dimensions — walk up DOM to find a visible ancestor (details may be collapsed)
  let _w=0;let _el=wrapEl;while(_el&&_w<10){_w=_el.offsetWidth;_el=_el.parentElement;}
  canvas.width=_w||document.getElementById('app').offsetWidth||400;
  canvas.height=140;
  const existing=Chart.getChart(canvas);if(existing)existing.destroy();
  const sessions=DB.sessions.filter(s=>s.clientId===selectedClientId&&(!graphMonth||s.date.slice(0,7)===graphMonth)).sort((a,b)=>a.date.localeCompare(b.date));
  const labels=[],vals=[],sessionDates=[];
  sessions.forEach(s=>{s.lessonData&&s.lessonData.forEach(ld=>{if(ld.lessonId!==lesson.id)return;ld.targets&&ld.targets.forEach(t=>{if(t.targetId!==target.id)return;if(t.na)return;
const v=t.pct!=null?t.pct:(t.rating!=null?t.rating:(t.count!=null?(target.dataType==='tally'?t.count/(s.sessTime||4):t.count):null));if(v!=null){labels.push(fmtDateShort(s.date)+'\n'+(s.txName||'').split(' ')[0]);sessionDates.push(s.date);vals.push(target.dataType==='rating'?t.rating:v);}});});});
  if(!labels.length){if(wrapEl)wrapEl.innerHTML='<p style="font-size:.78rem;color:var(--muted);padding:8px 0">'+ic('chart-line',14)+' No session data yet for this target.</p>';return;}
  if(wrapEl)wrapEl.style.border='1px solid #1f8ec4';
  const isRating=target.dataType==='rating';
  const isTally=target.dataType==='tally';
  const maxY=isRating?(_rsOf(target).max+0.5):isTally?Math.max(10,_tallyGoalHr(target)||0,...(vals.length?vals:[10]))*1.2:108;
  const masteryLine=isRating?_rsGoal(lesson,target):isTally?_tallyGoalHr(target):lesson.masteryRule.pct||80;
  // Phase change lines: find indices where dtStepChanges happened
  const stepChanges=(target.dtStepChanges||[]).filter(c=>c.date);
  const phaseLines=stepChanges.map(c=>{
    if(sessionDates.length===0)return null;
    const steps=target.teachingSteps||[];
    const _lbl='Step '+(c.to+1)+': '+(steps[c.to]||'');
    // All-time view: pin by stored session count (disambiguates same-date sessions)
    if(c.sessionCount!=null&&!graphMonth){
      return{idx:Math.min(c.sessionCount,sessionDates.length-1),label:_lbl};
    }
    // Month view (or legacy change without count): place by date within the visible points
    const afterIdx=sessionDates.findIndex(d=>d>=c.date);
    if(afterIdx<0)return null;                          // change is newer than all visible sessions
    if(afterIdx===0&&sessionDates[0]!==c.date)return null; // change predates this window
    return{idx:afterIdx,label:_lbl};
  }).filter(Boolean);
  const sdModLines=((sd&&sd.modHistory)||[]).map(function(m){
    if(!m.date||!sessionDates.length)return null;
    const _ai=sessionDates.findIndex(function(d){return d>=m.date;});
    return _ai>=0?{idx:_ai,label:m.label}:null;
  }).filter(Boolean).filter(function(v,i,a){return a.findIndex(function(x){return x.idx===v.idx;})===i;});
  const sdModPlugin=_makeModPlugin('sdMod',sdModLines);
  // Custom plugin: draw vertical phase change lines + labels
  const phaseLinePlugin={id:'phaseLines',afterDraw(chart){
    const ctx2=chart.ctx,xAxis=chart.scales.x,yAxis=chart.scales.y;
    phaseLines.forEach(pl=>{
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
  _chWin(canvas,labels.length);
  new Chart(canvas,{type:'line',data:{labels,datasets:[
    {label:'Score',data:vals,borderColor:'#1f8ec4',backgroundColor:'rgba(41,171,226,.1)',tension:0,fill:true,pointRadius:5,pointHoverRadius:7,segment:_brkSegment(_brkChartLines(sessionDates))},
    {label:'Mastery '+masteryLine+(isRating?'':isTally?'/hr':'%'),data:labels.map(()=>masteryLine),borderColor:'#4fa14a',borderDash:[4,4],pointRadius:0,borderWidth:1.5,fill:false}
  ]},plugins:[phaseLinePlugin,sdModPlugin,_makeClientBreakPlugin('clBrk',_brkChartLines(sessionDates))],options:{responsive:true,maintainAspectRatio:false,layout:{padding:{top:18}},plugins:{legend:{display:false},tooltip:{callbacks:{title:ctx=>ctx[0].label.replace('\n',' — '),label:ctx=>isRating?'Rating: '+ctx.parsed.y:isTally?(Math.round(ctx.parsed.y*10)/10)+'/hr':ctx.parsed.y+'% correct'}}},scales:{y:{beginAtZero:true,min:0,max:maxY,ticks:{stepSize:isRating?1:isTally?undefined:20,callback:v=>isRating?v:isTally?(Math.round(v*10)/10)+'/hr':v+'%'},title:{display:true,text:isRating?'Rating':isTally?'Rate (/hr)':'% Correct',font:{size:10}}},x:{ticks:{font:{size:9},maxRotation:45,minRotation:30},title:{display:false}}}}});
}

