// ── Mastery actions ──
function setTargetStatus(lId,sId,tId,status){if(!requireActiveSession())return;
  const l=DB.lessons.find(x=>x.id===lId);if(!l)return;
  const sd=l.sds.find(x=>x.id===sId);if(!sd)return;
  const t=sd.targets.find(x=>x.id===tId);if(!t)return;
  const today=_workDate();
  if(status==='mastered'){
    t.status='mastered';t.masteredDate=today;t.masteredKind=_workKind();
    toast('✓ Target mastered: '+t.name);
  } else if(status==='on_hold'){
    t._prevStatus=t.status;t.status='on_hold';t.heldDate=today;t.heldKind=_workKind();
    toast('⏸ Target on hold: '+t.name);
  } else if(status==='in_progress'){
    if(t.status==='on_hold')t.resumedDate=today;t.resumedKind=_workKind();
    t.status='in_progress';
    toast('▶ Target resumed: '+t.name);
  }
  saveData();render();
}
function _sdRank(sd){
  const all=sd.targets||[];
  if(!all.length)return 0;
  if(all.some(function(t){return t.status==='in_progress'||t.status==='flagged'||t.status==='not_started';}))return 0;
  if(all.every(function(t){return t.status==='mastered';}))return 2;
  return 1;
}
function _sdTagHtml(sd){
  var r=_sdRank(sd);
  if(r===2)return '<span style="background:#e2f2df;color:#2f6b2c;font-size:.7rem;font-weight:700;padding:2px 9px;border-radius:10px">\u2713 Mastered</span>';
  if(r===1)return '<span style="background:#fbeecb;color:#8a6410;font-size:.7rem;font-weight:700;padding:2px 9px;border-radius:10px">\u23F8 On Hold</span>';
  return '';
}
function _orderedSDs(sds){
  return (sds||[]).map(function(sd,i){return [sd,i];}).sort(function(a,b){return _sdRank(a[0])-_sdRank(b[0]);});
}
function setSDStatus(lId,sId,status){if(!requireActiveSession())return;
  const l=DB.lessons.find(function(x){return x.id===lId;});if(!l)return;
  const sd=l.sds.find(function(x){return x.id===sId;});if(!sd)return;
  const today=_workDate();
  const targets=sd.targets||[];
  if(status==='on_hold'){
    const aff=targets.filter(function(t){return t.status!=='on_hold'&&t.status!=='mastered';});
    if(!aff.length){toast('No active targets to hold in this SD');return;}
    if(!confirm('Put all '+aff.length+' active target(s) in this SD on hold?'))return;
    aff.forEach(function(t){t._prevStatus=t.status;t.status='on_hold';t.heldDate=today;t.heldKind=_workKind();});
    toast('\u23F8 '+aff.length+' target(s) put on hold');
  } else if(status==='mastered'){
    const aff=targets.filter(function(t){return t.status!=='mastered';});
    if(!aff.length){toast('All targets already mastered');return;}
    if(!confirm('Mark all '+aff.length+' target(s) in this SD as mastered?'))return;
    aff.forEach(function(t){t.status='mastered';t.masteredDate=today;t.masteredKind=_workKind();});
    toast('\u2713 '+aff.length+' target(s) mastered');
  } else if(status==='in_progress'){
    const aff=targets.filter(function(t){return t.status==='on_hold';});
    aff.forEach(function(t){t.status='in_progress';t.resumedDate=today;t.resumedKind=_workKind();});
    toast('\u25B6 '+aff.length+' target(s) resumed');
  }
  saveData();render();
}
function confirmMastery(lId,sId,tId){if(!requireActiveSession())return;
  const l=DB.lessons.find(x=>x.id===lId),sd=l.sds.find(x=>x.id===sId),t=sd.targets.find(x=>x.id===tId);
  t.status='mastered';t.masteredDate=_workDate();t.masteredKind=_workKind();
  const allMastered=l.sds.every(s=>s.targets.every(x=>x.status==='mastered'));
  saveData();toast(allMastered?'🎉 All targets mastered! Consider advancing phase.':'✓ Target mastered',allMastered?4000:2500);render();
}
function rejectMastery(lId,sId,tId){if(!requireActiveSession())return;const l=DB.lessons.find(x=>x.id===lId),sd=l.sds.find(x=>x.id===sId),t=sd.targets.find(x=>x.id===tId);t.status='in_progress';var _ka=new Date();_ka.setDate(_ka.getDate()+7);t.keepActiveUntil=_ka.getFullYear()+'-'+('0'+(_ka.getMonth()+1)).slice(-2)+'-'+('0'+_ka.getDate()).slice(-2);saveData();toast('Kept active — no Criteria met banner for 7 days');render();}
function showReintroduceModal(lId){if(!requireActiveSession())return;
  const lesson=DB.lessons.find(x=>x.id===lId);
  if(!lesson)return;
  const masteredTargets=[];
  lesson.sds.forEach(function(sd){
    sd.targets.forEach(function(t){
      if(t.status==='mastered')masteredTargets.push({sd,t});
    });
  });
  if(!masteredTargets.length){
    modal('<div style="padding:16px"><h3 style="margin-bottom:10px">Reintroduce: '+esc(lesson.name)+'</h3><p style="color:var(--muted)">No mastered targets to reintroduce.</p><button class="btn btn-outline" style="margin-top:12px" onclick="closeModal()">Close</button></div>');
    return;
  }
  let rowsHtml='';
  masteredTargets.forEach(function(item,i){
    const t=item.t;
    const steps=t.teachingSteps&&t.teachingSteps.length?t.teachingSteps:[];
    const stepOpts=steps.length
      ?'<select id="ri_step_'+i+'" style="font-size:.8rem;margin-top:4px;width:100%;border:1px solid var(--border);border-radius:6px;padding:3px 6px"><option value="0">(start from Step 1)</option>'
        +steps.map(function(s,si){return'<option value="'+si+'">Step '+(si+1)+': '+esc(s.slice(0,50))+'</option>';}).join('')
        +'</select>'
      :'<span style="font-size:.75rem;color:var(--muted)">No teaching steps</span>';
    rowsHtml+='<div style="padding:10px 0;border-bottom:1px solid var(--border)">'
      +'<label style="display:flex;align-items:flex-start;gap:8px;cursor:pointer">'
      +'<input type="checkbox" id="ri_chk_'+i+'" style="margin-top:2px;width:16px;height:16px;flex-shrink:0">'
      +'<div style="flex:1">'
      +'<div style="font-size:.88rem;font-weight:600">'+esc(t.name)+'</div>'
      +'<div style="font-size:.75rem;color:var(--muted);margin-bottom:4px">SD: '+esc(item.sd.sd||'')+'</div>'
      +stepOpts
      +'</div></label></div>';
  });
  window._reintroData={lId:lId,pairs:masteredTargets.map(function(x){return{sdId:x.sd.id,tId:x.t.id};})};
  modal('<div style="max-height:80vh;overflow-y:auto">'
    +'<h3 style="margin-bottom:4px">'+ic('refresh',18)+' Reintroduce: '+esc(lesson.name)+'</h3>'
    +'<p style="font-size:.8rem;color:var(--muted);margin-bottom:12px">Select targets to reintroduce. Lesson will move back to <strong>Acquisition</strong>. Unchecked targets stay mastered.</p>'
    +'<div style="margin-bottom:14px">'+rowsHtml+'</div>'
    +'<div style="display:flex;gap:8px">'
    +'<button class="btn btn-primary" onclick="saveReintroduce()">'+ic('check',15)+' Confirm Reintroduce</button>'
    +'<button class="btn btn-outline" onclick="closeModal()">Cancel</button>'
    +'</div></div>');
}

function saveReintroduce(){if(!requireActiveSession())return;
  const _rd=window._reintroData||{};
  const lId=_rd.lId, pairs=_rd.pairs||[];
  const lesson=DB.lessons.find(x=>x.id===lId);
  if(!lesson)return;
  let anySelected=false;
  pairs.forEach(function(p,i){
    const chk=document.getElementById('ri_chk_'+i);
    if(!chk||!chk.checked)return;
    anySelected=true;
    const stepEl=document.getElementById('ri_step_'+i);
    const stepIdx=stepEl?parseInt(stepEl.value)||0:0;
    lesson.sds.forEach(function(sd){
      if(sd.id!==p.sdId)return;
      const t=sd.targets.find(function(x){return x.id===p.tId;});
      if(!t)return;
      t.status='in_progress';
      t.dtStepIndex=stepIdx;
      // clear step mastery records so advancement tracking restarts
      t.stepMasteryRecords={};_taRestart(t);
    });
  });
  if(!anySelected){toast('Select at least one target to reintroduce.','error');return;}
  _logPhase(lesson,lesson.phase,'acquisition');lesson.phase='acquisition';
  saveData();
  closeModal();
  render();
  toast('Lesson reintroduced — moved back to Acquisition ✓');
}


// Dated record of lesson phase changes (hold, maintenance, archive, reintroduce…) for the Day report. Saved in lessons.phase_log.
function _logPhase(l,from,to){if(!l||from===to)return;if(!Array.isArray(l.phaseLog))l.phaseLog=[];l.phaseLog.push({kind:_workKind(),date:_workDate(),from:from||'',to:to||'',byName:(currentUser&&currentUser.name)||''});}
function setLessonStatus(lId,status){if(!requireActiveSession())return;
  const l=DB.lessons.find(x=>x.id===lId);if(!l)return;
  if(status==='maintenance'&&l.phase!=='maintenance'){
    const sched=prompt('Maintenance schedule (e.g. twice a week):',l.maintenanceSchedule||'twice a week');
    if(sched===null)return; // cancelled
    l.maintenanceSchedule=sched;
  }
  const _fromPhase=l.phase;
  if(status==='active'&&(l.phase==='hold'||l.phase==='archived')){
    // coming off hold/archived — restore previous phase
    l.phase=l._prevPhase||'acquisition';
    delete l._prevPhase;
  } else if(status==='hold'||status==='archived'){
    l._prevPhase=l.phase;
    l.phase=status;
  } else {
    l.phase=status==='active'?'acquisition':status;
  }
  _logPhase(l,_fromPhase,l.phase);
  saveData();
  const labels={active:'Introduced ✓',maintenance:'On Maintenance ✓',hold:'On Hold ✓',archived:'Archived ✓'};
  toast(labels[status]||'Updated');
  render();
}

function advancePhase(lId){if(!requireActiveSession())return;
  const l=DB.lessons.find(x=>x.id===lId);
  const next=l.phase==='acquisition'?(l.teachingStyle==='NET'?'maintenance':'dt'):l.phase==='dt'?'maintenance':'acquisition';
  if(next==='maintenance'){const s=prompt('Maintenance schedule:','twice a week');if(!s)return;l.maintenanceSchedule=s;}
  _logPhase(l,l.phase,next);l.phase=next;saveData();toast('Phase → '+next.toUpperCase());render();
}

// ── Skip DT step (supervisor only) ──
function skipDTStep(lId){if(!requireActiveSession())return;
  if(currentUser.role!=='supervisor'){toast('Supervisors only','error');return;}
  const l=DB.lessons.find(x=>x.id===lId);
  const dtSteps=l.dtType==='successive'?DT_SUCCESSIVE:DT_SIMULTANEOUS;
  if((l.dtStepIndex||0)<dtSteps.length-1){l.dtStepIndex=(l.dtStepIndex||0)+1;saveData();toast('Skipped to: '+dtSteps[l.dtStepIndex]);render();}
}

// ── Add lesson modal ──
function showAddLesson(){
  modal('<h3 style="margin-bottom:14px">Add Lesson</h3>'+
  '<div class="form-row"><div class="fg"><label>Lesson name<input id="nl-name" type="text"></label></div></div>'+
  
  
  '<div class="form-row"><div class="fg-sm"><label>Mastery %<input id="nl-pct" type="number" value="80"></label></div><div class="fg-sm"><label>Sessions<input id="nl-sess" type="number" value="3"></label></div><div class="fg-sm"><label>Therapists<input id="nl-tx" type="number" value="2"></label></div></div>'+
  '<hr style="margin:12px 0"><h4 style="margin-bottom:10px">First SD-R Pair</h4>'+
  '<label>SD<textarea id="nl-sd" rows="2"></textarea></label>'+
  '<label style="margin-top:8px">Response<textarea id="nl-r" rows="2"></textarea></label>'+
  '<hr style="margin:12px 0"><h4 style="margin-bottom:10px">First Target</h4>'+
  '<label>Target name<input id="nl-tname" type="text" placeholder="e.g. Target 1"></label>'+
  '<div class="form-row" style="margin-top:8px"><div class="fg"><label>Data type<select id="nl-dtype" onchange="toggleTAFields()"><option value="percent">% Correct</option><option value="ta">Task Analysis (Chaining)</option><option value="rating">Rating Scale</option><option value="tally">Tally (raw count)</option><option value="checklist">First Trial</option><option value="stimuli">Stimuli checklist</option></select></label></div><div class="fg-sm" id="nl-trials-wrap"><label>Trial count<input id="nl-trials" type="number" value="10"></label></div></div>'+
  '<div id="nl-ta-wrap" style="display:none"><label>Chaining mode<select id="nl-chain"><option value="forward">Forward</option><option value="backward">Backward</option><option value="total">Total Task</option></select></label><label style="margin-top:8px">Steps (one per line)<textarea id="nl-steps" rows="5"></textarea></label></div>'+
  '<div id="nl-rating-wrap" style="display:none">'+_rsForm(null,null)+'</div>'+
  '<div id="nl-tally-wrap" style="display:none"><div class="form-row" style="margin-top:6px"><div class="fg-sm"><label>Goal count<input id="nl-tally-goal" type="number" min="1" placeholder="e.g. 30"></label></div><div class="fg-sm"><label>Per (min)<input id="nl-tally-period" type="number" min="1" placeholder="e.g. 60"></label></div></div></div>'+
  '<label style="margin-top:8px">Initial supervisor note<textarea id="nl-snote" rows="2"></textarea></label>'+
  '<div style="display:flex;gap:8px;margin-top:16px"><button class="btn btn-green" onclick="saveNewLesson()">Save</button><button class="btn btn-outline" onclick="closeModal()">Cancel</button></div>');
}
// 1:1 rating scale box (new lesson, Add target, Edit target): same rules as School Shadow (_ssTargetModal). Start 0 or 1, top number,
// label per number, and the rating that counts for mastery. The scale is fixed once the target exists; labels and mastery can change.
function _rsForm(t,l){
  var s=_rsOf(t),lab={};for(var k in s.labels)if(s.labels[k]&&String(s.labels[k])!==k)lab[k]=s.labels[k];
  window._rsLabInit=lab;
  var scale=t?'<div style="font-size:.84rem;color:#4b5563">Scale: <strong>'+s.min+'–'+s.max+'</strong> <span style="color:#94a0ae">(fixed once created; you can still change the labels and mastery)</span></div><input type="hidden" id="rs-lo" value="'+s.min+'"><input type="hidden" id="rs-hi" value="'+s.max+'">'
    :'<div style="display:flex;gap:14px;flex-wrap:wrap;align-items:center"><label style="margin:0;display:flex;align-items:center;gap:6px">Starts at <select id="rs-lo" onchange="_rsChg(1)" style="width:auto"><option value="1">1</option><option value="0">0</option></select></label><label style="margin:0;display:flex;align-items:center;gap:6px">Top number <select id="rs-hi" onchange="_rsChg()" style="width:auto">'+_ssTopOpts(1,5)+'</select></label></div>';
  var ru=l&&l.masteryRule;
  return '<div style="background:#f5f6f8;border-radius:8px;padding:12px;margin-top:8px">'+scale
    +(t?'<div style="height:8px"></div>':'<div style="font-size:.76rem;color:#8a6410;background:#fff4d6;border-radius:8px;padding:7px 10px;margin:8px 0;line-height:1.5">A higher number is better. Start at 0 only when 0 is a real result: its label is then required.</div>')
    +'<div style="font-size:.78rem;color:var(--muted)">Label for each number</div><div id="rs-labs">'+_rsLabRows(s.min,s.max,lab)+'</div>'
    +'<label style="margin-top:10px">Mastery rating<select id="rs-mast">'+(t&&s.mastery==null?'<option value="">Lesson rule, '+((ru&&ru.pct)||80)+'% (rating '+_rsGoal(l,t)+(_rsGoal(l,t)<s.max?' or above':'')+')</option>':'')+_rsMastOpts(s.min,s.max,s.mastery!=null?s.mastery:(t?null:s.max))+'</select></label>'
    +'<div style="font-size:.76rem;color:var(--muted);margin-top:4px;line-height:1.5">'+(ru?'Ready to master when the last '+ru.sessions+' sessions all reach this rating, with at least '+ru.therapists+' therapist'+(ru.therapists>1?'s':'')+' (from the lesson).':'Used instead of Mastery % for this target. Sessions and Therapists above still count.')+'</div></div>';
}
function _rsLabRows(lo,hi,lab){var h='';for(var v=lo;v<=hi;v++)h+='<div style="display:flex;gap:8px;align-items:center;margin-top:4px"><span style="width:20px;text-align:center;font-weight:700">'+v+'</span><input class="rs-lab" data-v="'+v+'" type="text" maxlength="60" value="'+esc(String(lab[v]||''))+'" placeholder="'+(v===0?'Required: what does 0 mean?':'Label (optional)')+'" style="flex:1"></div>';return h;}
function _rsMastOpts(lo,hi,cur){var h='';for(var v=lo+1;v<=hi;v++)h+='<option value="'+v+'"'+(v===cur?' selected':'')+'>'+v+(v<hi?' or above':'')+'</option>';return h;}
function _rsChg(start){
  var lo=+document.getElementById('rs-lo').value,hiE=document.getElementById('rs-hi'),mE=document.getElementById('rs-mast'),top=+mE.options[mE.options.length-1].value,m=+mE.value;
  if(start)hiE.innerHTML=_ssTopOpts(lo,Math.min(Math.max(+hiE.value,lo+1),lo===0?4:5));
  var hi=+hiE.value;
  document.querySelectorAll('#rs-labs .rs-lab').forEach(function(i){window._rsLabInit[i.dataset.v]=i.value;}); // typed labels are kept while the scale changes
  document.getElementById('rs-labs').innerHTML=_rsLabRows(lo,hi,window._rsLabInit);
  mE.innerHTML=_rsMastOpts(lo,hi,m===top?hi:Math.min(Math.max(m,lo+1),hi));
}
// Reads the box. Returns null (and says why) when it cannot be saved.
function _rsRead(){
  var lo=+document.getElementById('rs-lo').value,hi=+document.getElementById('rs-hi').value,m=document.getElementById('rs-mast').value,lab={};
  document.querySelectorAll('#rs-labs .rs-lab').forEach(function(i){var x=i.value.trim();if(x)lab[i.dataset.v]=x;});
  if(lo===0&&!lab['0']){toast('Add a label for 0 so everyone knows what it means.','error');return null;}
  var r={min:lo,max:hi,labels:lab};if(m!=='')r.mastery=+m;return r;
}
function toggleDTField(){document.getElementById('nl-dt-wrap').style.display=document.getElementById('nl-style').value==='NET'?'none':'';}
function toggleTAFields(){const v=document.getElementById('nl-dtype').value;document.getElementById('nl-ta-wrap').style.display=v==='ta'?'':'none';document.getElementById('nl-rating-wrap').style.display=v==='rating'?'':'none';const _tw=document.getElementById('nl-trials-wrap');if(_tw)_tw.style.display=v==='tally'?'none':'';const _tlw=document.getElementById('nl-tally-wrap');if(_tlw)_tlw.style.display=v==='tally'?'':'none';}

function saveNewLesson(){if(!requireActiveSession())return;
  const name=document.getElementById('nl-name').value.trim();if(!name){toast('Name required','error');return;}
  const style='DTT';
  const dtype=document.getElementById('nl-dtype').value;
  const taSteps=dtype==='ta'?document.getElementById('nl-steps').value.split('\n').map(s=>s.trim()).filter(Boolean):[];
  const chain=dtype==='ta'?(document.getElementById('nl-chain').value||'total'):'total';
  const rl=dtype==='rating'?_rsRead():null;if(dtype==='rating'&&!rl)return;
  const _nlTg=document.getElementById('nl-tally-goal'),_nlTp=document.getElementById('nl-tally-period');
  const tallyGoal=dtype==='tally'&&_nlTg?(parseInt(_nlTg.value)||null):null;
  const tallyPeriod=dtype==='tally'&&_nlTp?(parseInt(_nlTp.value)||null):null;
  const snote=document.getElementById('nl-snote').value.trim();
  DB.lessons.push({
    id:uid(),clientId:selectedClientId,addedDate:_workDate(),addedKind:_workKind(),name,teachingStyle:style,
    phase:'acquisition',maintenanceSchedule:'',dtType:'successive',dtStepIndex:0,dtStepRecords:{},
    masteryRule:{pct:parseInt(document.getElementById('nl-pct').value)||80,sessions:parseInt(document.getElementById('nl-sess').value)||3,therapists:parseInt(document.getElementById('nl-tx').value)||2},
    sds:[{id:uid(),addedDate:_workDate(),addedKind:_workKind(),sd:document.getElementById('nl-sd').value.trim(),response:document.getElementById('nl-r').value.trim(),teachingStyle:style,
      targets:[{id:uid(),name:document.getElementById('nl-tname').value.trim()||'Target 1',dataType:dtype,taSteps,chainingMode:chain,stepMasteryRecords:{},ratingScale:rl,tallyGoal,tallyPeriod,status:'in_progress',introducedDate:_workDate(),introducedKind:_workKind(),addedDate:_workDate(),addedKind:_workKind(),masteredDate:'',trialCount:parseInt(document.getElementById('nl-trials').value)||10}]}],
    supNotes:snote?[{kind:_workKind(),date:_workDate(),author:currentUser.id,text:snote}]:[]
  });
  saveData();render();
}


// ── Add SD only (lesson level) ──
function addNewSD(lId){
  const l=DB.lessons.find(x=>x.id===lId);
  modal('<h3 style="margin-bottom:12px">Add SD to: '+esc(l.name)+'</h3>'
    +'<label>SD text<textarea id="ns-sd" rows="2" placeholder="e.g. Instruction is given..."></textarea></label>'
    +'<label style="margin-top:8px">Response (R)<textarea id="ns-r" rows="2" placeholder="e.g. Client responds..."></textarea></label>'
    +'<div style="display:flex;gap:8px;margin-top:14px">'
    +'<div style="margin-top:10px"><label style="font-weight:600;font-size:.85rem;display:block;margin-bottom:4px">Teaching Steps <span style="font-weight:400;color:var(--muted);font-size:.78rem">(one per line — pre-fills targets)</span></label><textarea id="ns-tsteps" rows="4" placeholder="e.g.\nMassed Trials (FP)\nRandom Rotation" style="font-size:.82rem"></textarea></div>'
    +'<button class="btn btn-green" onclick="saveNewSD(\''+lId+'\')">' + 'Save</button>'
    +'<button class="btn btn-outline" onclick="closeModal()">Cancel</button></div>');
}
function saveNewSD(lId){
  const l=DB.lessons.find(x=>x.id===lId);
  const sd=document.getElementById('ns-sd').value.trim();
  const r=document.getElementById('ns-r').value.trim();
  if(!sd)return;
  const sdTeachingSteps=(document.getElementById('ns-tsteps')||{value:''}).value.split('\n').map(s=>s.trim()).filter(Boolean);
  l.sds.push({id:uid(),addedDate:_workDate(),addedKind:_workKind(),sd,response:r,teachingStyle:'DTT',teachingSteps:sdTeachingSteps,targets:[]});
  saveData();closeModal();render();
}

// ── Add Target to specific SD ──
function addTarget(lId,sId){if(!requireActiveSession())return;
  const l=DB.lessons.find(x=>x.id===lId),sd=l.sds.find(x=>x.id===sId);
  const _sdSteps=(sd.teachingSteps||[]).join('\n');
  modal('<h3 style="margin-bottom:12px">Add Target</h3>'
    +'<p style="font-size:.82rem;color:var(--muted);margin-bottom:10px">SD: <strong>'+esc(sd.sd)+'</strong></p>'
    +'<label>Target name<input id="at-n" type="text" placeholder="e.g. 2-step instruction"></label>'
    +'<div class="form-row" style="margin-top:8px">'
    +'<div class="fg"><label>Data type<select id="at-dt" onchange="var v=this.value;document.getElementById(&quot;at-ta&quot;).style.display=v===&quot;ta&quot;?&quot;&quot;:&quot;none&quot;;document.getElementById(&quot;at-rt&quot;).style.display=v===&quot;rating&quot;?&quot;&quot;:&quot;none&quot;;var _tw=document.getElementById(&quot;at-tr-wrap&quot;);if(_tw)_tw.style.display=v===&quot;tally&quot;?&quot;none&quot;:&quot;&quot;;var _tlw=document.getElementById(&quot;at-tally&quot;);if(_tlw)_tlw.style.display=v===&quot;tally&quot;?&quot;&quot;:&quot;none&quot;;"><option value=\"percent\">% Correct</option><option value=\"ta\">Task Analysis</option><option value=\"rating\">Rating Scale</option><option value=\"tally\">Tally (raw count)</option><option value=\"checklist\">First Trial</option><option value=\"stimuli\">Stimuli checklist</option></select></label></div>'
    +'<div class="fg-sm"><label>Trials<input id="at-tr" type="number" value="10"></label></div></div>'
    +'<div id="at-ta" style="display:none"><label>Chain mode<select id="at-cm"><option value="forward">Forward</option><option value="backward">Backward</option><option value="total">Total Task</option></select></label><label style="margin-top:6px">Steps (one per line)<textarea id="at-st" rows="4"></textarea></label></div>'
    +'<div id="at-rt" style="display:none">'+_rsForm(null,l)+'</div>'
    +'<div id="at-tally" style="display:none"><div class="form-row" style="margin-top:6px"><div class="fg-sm"><label>Goal count<input id="at-tally-goal" type="number" min="1" placeholder="e.g. 30"></label></div><div class="fg-sm"><label>Per (min)<input id="at-tally-period" type="number" min="1" placeholder="e.g. 60"></label></div></div></div>'
    +'<div style="margin-top:10px">'
    +'<label style="font-weight:600;font-size:.85rem;display:block;margin-bottom:4px">Teaching Steps <span style="font-weight:400;color:var(--muted);font-size:.78rem">(one per line — for DTT step tracking)</span></label>'
    +'<textarea id="at-tsteps" rows="4" placeholder="e.g.\nMassed Trials\nExpanded Trials\nRandom Rotation\nGeneralization" style="font-size:.82rem">'+esc(_sdSteps)+'</textarea>'
    +'</div>'
    +'<div style="display:flex;gap:8px;margin-top:14px">'
    +'<button class="btn btn-green" onclick="saveAddTarget(\''+lId+'\',\''+sId+'\')">' + 'Save</button>'
    +'<button class="btn btn-outline" onclick="closeModal()">Cancel</button></div>');
}
function saveAddTarget(lId,sId){
  const l=DB.lessons.find(x=>x.id===lId),sd=l.sds.find(x=>x.id===sId);
  const dtype=document.getElementById('at-dt').value;
  const taSteps=dtype==='ta'?document.getElementById('at-st').value.split('\n').map(s=>s.trim()).filter(Boolean):[];
  const rl=dtype==='rating'?_rsRead():null;if(dtype==='rating'&&!rl)return;
  const tallyGoal=dtype==='tally'?(parseInt(document.getElementById('at-tally-goal').value)||null):null;
  const tallyPeriod=dtype==='tally'?(parseInt(document.getElementById('at-tally-period').value)||null):null;
  const teachingSteps=(document.getElementById('at-tsteps')||{value:''}).value.split('\n').map(s=>s.trim()).filter(Boolean);
  const newT={id:uid(),name:document.getElementById('at-n').value.trim()||'New target',dataType:dtype,taSteps,chainingMode:dtype==='ta'?document.getElementById('at-cm').value:'total',stepMasteryRecords:{},ratingScale:rl,tallyGoal,tallyPeriod,status:'not_started',introducedDate:'',addedDate:_workDate(),addedKind:_workKind(),masteredDate:'',trialCount:parseInt(document.getElementById('at-tr').value)||10,teachingSteps,dtStepIndex:0,dtStepChanges:[],firstTrialData:[]};
  sd.targets.push(newT);
  sbSaveLesson(l);closeModal();render();
}

// ── Add SD/Target ──
function addSDTarget(lId){
  const l=DB.lessons.find(x=>x.id===lId);
  modal('<h3 style="margin-bottom:12px">Add to: '+esc(l.name)+'</h3>'+
  '<label>Add to SD<select id="at-sd"><option value="new">+ New SD</option>'+l.sds.map((s,i)=>'<option value="'+s.id+'">Existing SD'+(i+1)+': '+esc(s.sd.slice(0,40))+'</option>').join('')+'</select></label>'+
  '<div id="at-new-wrap"><hr style="margin:10px 0"><label>SD text<textarea id="at-sd-t" rows="2"></textarea></label><label style="margin-top:8px">Response<textarea id="at-r-t" rows="2"></textarea></label><label style="margin-top:8px">Teaching Style<select id="at-ts"><option value="DTT">DTT — Discrete Trial Training</option><option value="NET">NET — Natural Environment Teaching</option></select></label></div>'+
  '<hr style="margin:10px 0"><label>Target name<input id="at-n" type="text"></label>'+
  '<div class="form-row" style="margin-top:8px"><div class="fg"><label>Data type<select id="at-dt" onchange="var v=this.value;document.getElementById(&quot;at-ta&quot;).style.display=v===&quot;ta&quot;?&quot;&quot;:&quot;none&quot;;document.getElementById(&quot;at-rt&quot;).style.display=v===&quot;rating&quot;?&quot;&quot;:&quot;none&quot;;var _tw2=document.getElementById(&quot;at-tr-wrap&quot;);if(_tw2)_tw2.style.display=v===&quot;tally&quot;?&quot;none&quot;:&quot;&quot;;var _tlw2=document.getElementById(&quot;at-tally&quot;);if(_tlw2)_tlw2.style.display=v===&quot;tally&quot;?&quot;&quot;:&quot;none&quot;;"><option value=\"percent\">% Correct</option><option value=\"ta\">Task Analysis</option><option value=\"rating\">Rating Scale</option><option value=\"tally\">Tally (raw count)</option><option value=\"checklist\">Program Checklist</option></select></label><div class=\"fg-sm\"><label>Trials<input id=\"at-tr\" type=\"number\" value=\"10\"></label></div></div>'+
  '<div id="at-ta" style="display:none"><label>Chain mode<select id="at-cm"><option value="forward">Forward</option><option value="backward">Backward</option><option value="total">Total Task</option></select></label><label style="margin-top:6px">Steps (one per line)<textarea id="at-st" rows="4"></textarea></label></div>'+
  '<div id="at-rt" style="display:none">'+[1,2,3,4,5].map(i=>'<div class="form-row" style="margin-bottom:4px"><div class="fg-xs"><label>'+i+'</label></div><div class="fg"><input id="at-rl'+i+'" placeholder="'+['Full physical','Partial physical','Gestural','Verbal','Independent'][i-1]+'"></div></div>').join('')+'</div>'+
  '<div style="display:flex;gap:8px;margin-top:14px"><button class="btn btn-green" onclick="saveAddSDTarget(\''+lId+'\')">Save</button><button class="btn btn-outline" onclick="closeModal()">Cancel</button></div>');
  document.getElementById('at-sd').addEventListener('change',function(){document.getElementById('at-new-wrap').style.display=this.value==='new'?'':'none';});
}
function saveAddSDTarget(lId){
  const l=DB.lessons.find(x=>x.id===lId);
  const sdSel=document.getElementById('at-sd').value;
  const dtype=document.getElementById('at-dt').value;
  const taSteps=dtype==='ta'?document.getElementById('at-st').value.split('\n').map(s=>s.trim()).filter(Boolean):[];
  const rl=dtype==='rating'?{min:1,max:5,labels:{1:document.getElementById('at-rl1').value||'1',2:document.getElementById('at-rl2').value||'2',3:document.getElementById('at-rl3').value||'3',4:document.getElementById('at-rl4').value||'4',5:document.getElementById('at-rl5').value||'5'}}:null;
  const tallyGoal=dtype==='tally'?(parseInt(document.getElementById('at-tally-goal').value)||null):null;
  const tallyPeriod=dtype==='tally'?(parseInt(document.getElementById('at-tally-period').value)||null):null;
  const teachingSteps=(document.getElementById('at-tsteps')||{value:''}).value.split('\n').map(s=>s.trim()).filter(Boolean);
  const newT={id:uid(),name:document.getElementById('at-n').value.trim()||'New target',dataType:dtype,taSteps,chainingMode:document.getElementById('at-cm')&&dtype==='ta'?document.getElementById('at-cm').value:'total',stepMasteryRecords:{},ratingScale:rl,tallyGoal,tallyPeriod,status:'not_started',introducedDate:'',addedDate:_workDate(),addedKind:_workKind(),masteredDate:'',trialCount:parseInt(document.getElementById('at-tr').value)||10,teachingSteps,dtStepIndex:0,dtStepChanges:[],firstTrialData:[]};
  const atTs=(document.getElementById('at-ts')||{}).value||'DTT';
  if(sdSel==='new'){l.sds.push({id:uid(),addedDate:_workDate(),addedKind:_workKind(),sd:document.getElementById('at-sd-t').value.trim(),response:document.getElementById('at-r-t').value.trim(),teachingStyle:atTs,targets:[newT]});}
  else{l.sds.find(s=>s.id===sdSel).targets.push(newT);}
  saveData();render();
}


// ── Edit SD ──
function editSD(lId,sId){if(!requireActiveSession())return;
  const l=DB.lessons.find(x=>x.id===lId),sd=l.sds.find(x=>x.id===sId);
  const existingSteps=(sd.teachingSteps||[]).join('\n');
  const curStyle=sd.teachingStyle||'DTT';
  const styleOpts=['DTT','NET','DTT+NET','Other'].map(s=>'<option value="'+s+'"'+(s===curStyle?' selected':'')+'>'+s+'</option>').join('');
  modal('<h3 style="margin-bottom:12px">Edit SD</h3>'
    +'<label>SD text<textarea id="esd-sd" rows="2">'+esc(sd.sd)+'</textarea></label>'
    +'<label style="margin-top:8px">Response<textarea id="esd-r" rows="2">'+esc(sd.response)+'</textarea></label>'
    +'<div style="margin-top:10px"><label style="font-weight:600;font-size:.85rem;display:block;margin-bottom:4px">Teaching Style</label>'
    +'<select id="esd-ts" style="width:100%;margin-bottom:10px">'+styleOpts+'</select></div>'
    +'<div><label style="font-weight:600;font-size:.85rem;display:block;margin-bottom:4px">Teaching Steps <span style="font-weight:400;color:var(--muted);font-size:.78rem">(one per line — pre-fills all targets)</span></label>'
    +'<textarea id="esd-tsteps" rows="4" style="font-size:.82rem">'+esc(existingSteps)+'</textarea></div>'+_plBox()
    +'<div style="display:flex;gap:8px;margin-top:14px">'
    +'<button class="btn btn-primary" onclick="saveEditSD(this)">Save</button>'
    +'<button class="btn btn-outline" onclick="closeModal()">Cancel</button></div>');
  _plOpen({lv:'sd',lid:lId,sid:sId},{sd:()=>_plVal('esd-sd'),r:()=>_plVal('esd-r'),style:()=>_plVal('esd-ts'),steps:()=>_plLines('esd-tsteps').join('\n')});
}
function addSDNote(lId,sId){if(!requireActiveSession())return;
  const el=document.getElementById('sdnadd_'+sId);
  if(!el||!el.value.trim())return;
  saveSDNote(lId,sId,el.value);
  el.value='';_noteSavedLesson(lId);
  render();
}
function saveSDNote(lId,sId,val){if(!requireActiveSession())return;
  const _txt=(val||'').trim();if(!_txt)return;
  const l=DB.lessons.find(x=>x.id===lId);if(!l)return;
  const sd=l.sds.find(x=>x.id===sId);if(!sd)return;
  if(!sd.notes)sd.notes=[];
  const _today=_workDate();
  // update existing entry for today from same author, otherwise push new
  const _existing=sd.notes.find(function(n){return n.date===_today&&n.authorId===currentUser.id;});
  if(_existing){_existing.text=_txt;}
  else{sd.notes.push({id:uid(),kind:_workKind(),date:_today,authorId:currentUser.id,authorName:currentUser.name,text:_txt});}
  saveData();
}
// one Edit, one Save (js/88 _plSave): fresh copy, only the changed fields, edit recorded, line only when ticked
function saveEditSD(btn){if(!requireActiveSession())return;
  const v={sd:_plVal('esd-sd'),r:_plVal('esd-r'),ts:_plVal('esd-ts')||'DTT',st:_plLines('esd-tsteps')};
  return _plSave(btn,function(srv,sd,t,has){
    if(has.sd&&v.sd)sd.sd=v.sd;if(has.r)sd.response=v.r;if(has.style)sd.teachingStyle=v.ts;if(has.steps)sd.teachingSteps=v.st;
  });
}
function _elRule(){return {pct:parseInt(_plVal('el-p'))||80,sessions:parseInt(_plVal('el-ss'))||3,therapists:parseInt(_plVal('el-tx'))||2};}
// ── Edit lesson / target ──
function editLesson(lId){if(!requireActiveSession())return;
  const l=DB.lessons.find(x=>x.id===lId);
  modal('<h3 style="margin-bottom:12px">Edit: '+esc(l.name)+'</h3>'+
  '<label>Name<input id="el-n" type="text" value="'+esc(l.name)+'"></label>'+
  '<label style="margin-top:8px">Purpose / Goal<textarea id="el-pur" rows="2" placeholder="e.g. Increase compliance with adult instructions...">'+esc(l.purpose||'')+'</textarea></label>'+
  '<div class="form-row" style="margin-top:8px"><div class="fg-sm"><label>Mastery %<input id="el-p" type="number" value="'+l.masteryRule.pct+'"></label></div><div class="fg-sm"><label>Sessions<input id="el-ss" type="number" value="'+l.masteryRule.sessions+'"></label></div><div class="fg-sm"><label>Therapists<input id="el-tx" type="number" value="'+l.masteryRule.therapists+'"></label></div></div>'+
  _plBox()+'<div style="display:flex;gap:8px;margin-top:16px"><button class="btn btn-primary" onclick="saveEditLesson(this)">Save</button><button class="btn btn-outline" onclick="closeModal()">Cancel</button></div>');
  _plOpen({lv:'lesson',lid:lId},{lname:()=>_plVal('el-n'),purpose:()=>_plVal('el-pur'),rule:()=>{const r=_elRule();return r.pct+'%, '+r.sessions+' session'+(r.sessions===1?'':'s')+', '+r.therapists+' therapist'+(r.therapists===1?'':'s');}});
}
function saveEditLesson(btn){if(!requireActiveSession())return;
  const v={n:_plVal('el-n'),p:_plVal('el-pur'),rule:_elRule()};
  return _plSave(btn,function(srv,sd,t,has){if(has.lname&&v.n)srv.name=v.n;if(has.purpose)srv.purpose=v.p;if(has.rule)srv.masteryRule=v.rule;});
}

function deleteLesson(lId){if(!requireActiveSession())return;
  if(!['supervisor','director'].includes(currentUser.role)){toast('Only supervisors can delete lessons.');return;}
  const l=DB.lessons.find(function(x){return x.id===lId;});if(!l)return;
  const n=DB.sessions.filter(function(s){return s.clientId===selectedClientId&&(s.lessonData||[]).some(function(ld){return ld.lessonId===lId&&(ld.dtData||(ld.targets||[]).some(function(t){return t.pct!=null||t.count!=null||t.rating!=null||t.steps!=null||t.firstTrial!=null||t.lastTrial!=null;}));});}).length;
  const warn=n>0?'<div style="background:#fbe0da;border:1px solid #e6b3aa;border-radius:8px;padding:10px;margin:10px 0;font-size:.82rem;color:#7a2b20"><strong>'+ic('alert-triangle',15)+' This lesson has recorded data in '+n+' session'+(n>1?'s':'')+'.</strong><br>Deleting removes the lesson and all its SDs/targets. Data already recorded stays in the database but will no longer show in graphs or the checklist.<br><br>Consider <strong>Hold</strong> or <strong>Maintenance</strong> instead — those keep everything visible.</div>':'<p style="font-size:.82rem;color:var(--muted);margin:10px 0">This lesson has no recorded data. It will be permanently removed.</p>';
  modal('<h3 style="margin-bottom:6px;color:#a3392b">'+ic('trash',18)+' Delete lesson</h3>'+
    '<p style="font-size:.9rem;margin-bottom:2px"><strong>'+esc(l.name)+'</strong></p>'+warn+
    '<label style="font-weight:600;font-size:.82rem;display:block;margin-bottom:4px">Type <strong>DELETE</strong> to confirm</label>'+
    '<input id="dellsn-confirm" type="text" autocomplete="off" style="width:100%" placeholder="DELETE">'+
    '<div style="display:flex;gap:8px;margin-top:14px">'+
    '<button class="btn" style="background:#d84a3a;color:#fff;border:none" onclick="confirmDeleteLesson(\''+lId+'\')">Delete permanently</button>'+
    '<button class="btn btn-outline" onclick="closeModal()">Cancel</button></div>');
}
async function confirmDeleteLesson(lId){
  const inp=document.getElementById('dellsn-confirm');
  if(!inp||inp.value.trim().toUpperCase()!=='DELETE'){toast('Type DELETE to confirm.');return;}
  // after a save of this lesson that is still on its way
  if(!(await _lesTurn(lId,function(){return _sbDel('lessons',lId);}))){toast('⚠ Could not delete this lesson. Nothing was changed — please check your connection and try again.','error',6000);return;}
  DB.lessons=DB.lessons.filter(function(x){return x.id!==lId;});
  saveData();closeModal();render();toast('Lesson deleted.');
}
function deleteSD(lId,sId){if(!requireActiveSession())return;
  if(!['supervisor','director'].includes(currentUser.role)){toast('Only supervisors can delete SDs.');return;}
  const l=DB.lessons.find(function(x){return x.id===lId;});if(!l)return;
  const sd=(l.sds||[]).find(function(x){return x.id===sId;});if(!sd)return;
  if((l.sds||[]).length<=1){toast('This is the only SD — delete the whole lesson instead.');return;}
  const tids=(sd.targets||[]).map(function(t){return t.id;});
  const n=DB.sessions.filter(function(s){return s.clientId===selectedClientId&&(s.lessonData||[]).some(function(ld){return ld.lessonId===lId&&(ld.targets||[]).some(function(t){return tids.indexOf(t.targetId)>=0&&(t.pct!=null||t.count!=null||t.rating!=null||t.steps!=null||t.firstTrial!=null||t.lastTrial!=null);});});}).length;
  const warn=n>0?'<div style="background:#fbe0da;border:1px solid #e6b3aa;border-radius:8px;padding:10px;margin:10px 0;font-size:.82rem;color:#7a2b20"><strong>'+ic('alert-triangle',15)+' This SD has recorded data in '+n+' session'+(n>1?'s':'')+'.</strong><br>Deleting removes the SD and its targets. Recorded data stays in the database but will no longer display. Consider <strong>Hold SD</strong> instead.</div>':'<p style="font-size:.82rem;color:var(--muted);margin:10px 0">This SD has no recorded data. It will be permanently removed.</p>';
  modal('<h3 style="margin-bottom:6px;color:#a3392b">'+ic('trash',18)+' Delete SD</h3>'+
    '<p style="font-size:.9rem;margin-bottom:2px"><strong>'+esc(sd.sd)+'</strong></p>'+warn+
    '<label style="font-weight:600;font-size:.82rem;display:block;margin-bottom:4px">Type <strong>DELETE</strong> to confirm</label>'+
    '<input id="delsd-confirm" type="text" autocomplete="off" style="width:100%" placeholder="DELETE">'+
    '<div style="display:flex;gap:8px;margin-top:14px">'+
    '<button class="btn" style="background:#d84a3a;color:#fff;border:none" onclick="confirmDeleteSD(\''+lId+'\',\''+sId+'\')">Delete permanently</button>'+
    '<button class="btn btn-outline" onclick="closeModal()">Cancel</button></div>');
}
function confirmDeleteSD(lId,sId){
  const inp=document.getElementById('delsd-confirm');
  if(!inp||inp.value.trim().toUpperCase()!=='DELETE'){toast('Type DELETE to confirm.');return;}
  const l=DB.lessons.find(function(x){return x.id===lId;});if(!l)return;
  l.sds=(l.sds||[]).filter(function(x){return x.id!==sId;});
  sbSaveLesson(l);closeModal();render();toast('SD deleted.');
}
function showMeetCriteria(lId,sId,tId){if(!requireActiveSession())return;
  // v-EU: seniors, supervisors and directors (_mcCan). A senior moves ONLY to the next step and only when the current
  // step met criteria; supervisors / directors may still pick any step. The last step never moves here: it becomes Ready to master.
  if(!_mcCan()){toast('Only a senior therapist or a supervisor can move a target to the next step.','error',4000);return;}
  const l=DB.lessons.find(x=>x.id===lId),sd=l&&l.sds.find(x=>x.id===sId),t=sd&&sd.targets.find(x=>x.id===tId);if(!t)return;
  const steps=t.teachingSteps||[];
  if(!steps.length){toast('No teaching steps defined for this target. Supervisor can add them in Edit Target.');return;}
  const cur=t.dtStepIndex!=null?t.dtStepIndex:0;
  const isSup=['supervisor','director'].includes(currentUser.role);
  let pick;
  if(isSup){
    const opts=steps.map(function(s,i){
      const isCur=i===cur;
      return '<option value="'+i+'"'+(i===cur+1?' selected':'')+(isCur?' disabled':'')+'>Step '+(i+1)+': '+esc(s)+(isCur?' (current)':'')+'</option>';
    }).join('');
    pick='<label style="font-weight:600;font-size:.85rem">Move to step:</label><select id="mc-step" style="width:100%;margin-top:6px">'+opts+'</select>';
  } else {
    if(!_mcStepReady(l,t)){toast((t.status==='flagged'||cur>=steps.length-1)?'This is the last step: when it meets criteria it shows Ready to master and waits for a supervisor.':'This step has not met criteria yet.','error',5000);return;}
    pick='<input type="hidden" id="mc-step" value="'+(cur+1)+'"><div style="background:#e2f0f7;color:#234b63;border-radius:10px;padding:10px 12px;font-size:.88rem">Move to <strong>Step '+(cur+2)+': '+esc(steps[cur+1]||'')+'</strong></div>';
  }
  modal('<h3 style="margin-bottom:4px">'+ic('target',18)+' Meet criteria</h3>'+
    '<p style="font-size:.83rem;color:var(--muted);margin-bottom:12px">Target: <strong>'+esc(t.name)+'</strong><br>Current step: <strong>Step '+(cur+1)+': '+esc(steps[cur]||'—')+'</strong></p>'+
    pick+
    '<div style="display:flex;gap:8px;margin-top:14px">'+
    '<button class="btn btn-primary" id="mc-go" onclick="applyMeetCriteria(\''+lId+'\',\''+sId+'\',\''+tId+'\','+cur+')">Confirm</button>'+
    '<button class="btn btn-outline" onclick="closeModal()">Cancel</button></div>');
}
// v-EU: saved on a FRESH copy of the lesson (_arcLessonEdit: re-read, change, sbSaveLesson), so a stale screen copy never
// overwrites someone else's lesson change. The screen changes only after the database confirmed. Refused if the target
// moved since the pop-up opened (from), or (senior) the step no longer meets criteria on the saved copy.
async function applyMeetCriteria(lId,sId,tId,from){if(!requireActiveSession())return;
  if(!_mcCan())return;
  const el=document.getElementById('mc-step');if(!el)return;
  const newIdx=parseInt(el.value,10);if(isNaN(newIdx))return;
  const go=document.getElementById('mc-go');if(go){if(go.disabled)return;go.disabled=true;go.textContent='Saving…';}
  // keep this session's taps over the redraw: save the draft now (the page is settled), and cancel a draft write still
  // waiting from a tap, which could otherwise run between the redraw and the taps being put back and save a blank screen
  if(selectedTab==='session'&&typeof saveSessionDraft==='function'){saveSessionDraft();try{if(typeof _draftInputTimer!=='undefined'&&_draftInputTimer){clearTimeout(_draftInputTimer);_draftInputTimer=null;}}catch(e){}}
  const isSup=['supervisor','director'].includes(currentUser.role);
  const today=_workDate(),kind=_workKind();
  const sessCountNow=DB.sessions.filter(s=>s.clientId===selectedClientId&&s.lessonData&&s.lessonData.some(ld=>ld.lessonId===lId&&ld.targets&&ld.targets.some(tt=>tt.targetId===tId&&(tt.pct!=null||tt.rating!=null)&&!tt.na))).length;
  let why='',name='',stepTxt='';
  const res=await _arcLessonEdit(lId,function(srv){
    const sd2=(srv.sds||[]).find(x=>x.id===sId);const t2=sd2&&(sd2.targets||[]).find(x=>x.id===tId);
    if(!t2){why='gone';return false;}
    const cur2=t2.dtStepIndex||0,steps2=t2.teachingSteps||[];
    if(from!=null&&cur2!==from){why='moved';return false;}
    if(newIdx<0||newIdx>=steps2.length||newIdx===cur2){why='bad';return false;}
    if(!isSup&&(newIdx!==cur2+1||!_mcStepReady(srv,t2))){why='notmet';return false;}
    if(!t2.dtStepChanges)t2.dtStepChanges=[];
    t2.dtStepChanges.push({ts:Date.now(),kind:kind,from:cur2,to:newIdx,date:today,sessionCount:sessCountNow,by:currentUser.id,byName:currentUser.name,reason:'meet_criteria'});
    t2.dtStepIndex=newIdx;name=t2.name;stepTxt=steps2[newIdx]||'';
  });
  if(res==='ok'){closeModal();render();toast('✅ '+name+' → Step '+(newIdx+1)+': '+stepTxt,4000);return;}
  if(res==='gone'){closeModal();render();
    toast(why==='moved'?'This target was already moved to another step by someone else. The screen now shows the saved step.':why==='notmet'?'This step does not meet criteria on the saved record. Nothing was changed.':'This target changed on another device. Nothing was changed — please look again.','error',6000);return;}
  if(go){go.disabled=false;go.textContent='Confirm';}
  toast('⚠ Could not save the step change. Nothing was changed — please check your connection and try again.','error',6000);
}
function editTarget(lId,sId,tId){if(!requireActiveSession())return;
  const l=DB.lessons.find(x=>x.id===lId),sd=l.sds.find(x=>x.id===sId),t=sd.targets.find(x=>x.id===tId);
  const tSteps=t.teachingSteps&&t.teachingSteps.length?t.teachingSteps:(sd.teachingSteps||[]);
  const cur=t.dtStepIndex!=null?t.dtStepIndex:0;
  const supSection=['supervisor','director'].includes(currentUser.role)?
    '<div style="background:#e2f0f7;border:1px solid #b8dcef;border-radius:8px;padding:12px;margin-top:10px">'+
    '<label style="font-weight:600;font-size:.85rem;display:block;margin-bottom:4px">Teaching Steps <span style="font-weight:400;color:var(--muted)">(one per line)</span></label>'+
    '<textarea id="et-tsteps" rows="5" placeholder="e.g.\nMT alone\nMT with unknown distracter\nRandom Rotation">'+esc(tSteps.join('\n'))+'</textarea>'+
    '<label style="font-weight:600;font-size:.85rem;display:block;margin-top:8px;margin-bottom:4px">Current Step</label>'+
    '<select id="et-dtstep" style="width:100%">'+
    (tSteps.length?tSteps.map(function(s,i){return'<option value="'+i+'"'+(i===cur?' selected':'')+'>Step '+(i+1)+': '+s+'</option>';}).join(''):'<option value="0">— define steps above first —</option>')+
    '</select></div>':
    (tSteps.length?'<div style="background:#e2f0f7;border:1px solid #b8dcef;border-radius:8px;padding:10px;margin-top:10px;font-size:.85rem"><strong>Current Teaching Step:</strong> Step '+(cur+1)+': '+(tSteps[cur]||'—')+'</div>':'');
  modal('<h3 style="margin-bottom:12px">Edit Target</h3>'+
  '<label>Name<input id="et-n" type="text" value="'+esc(t.name)+'"></label>'+
  '<div class="form-row" style="margin-top:8px"><div class="fg-sm"><label>Trial count<input id="et-tr" type="number" value="'+t.trialCount+'"></label></div><div class="fg"><label>Status<select id="et-st"><option value="not_started"'+(t.status==='not_started'?' selected':'')+'>Not started</option><option value="in_progress"'+(t.status==='in_progress'?' selected':'')+'>In progress</option><option value="mastered"'+(t.status==='mastered'?' selected':'')+'>Mastered</option>'+(['not_started','in_progress','mastered'].includes(t.status)?'':'<option value="'+esc(t.status||'')+'" selected>'+(t.status==='flagged'?'Ready to master':t.status==='on_hold'?'On hold':esc(t.status||''))+'</option>')+'</select></label></div></div>'
  +(['supervisor','director'].includes(currentUser.role)?'<div class="form-row" style="margin-top:8px"><div class="fg"><label>Data type<select id="et-dtype" onchange="document.getElementById(\'et-rs\').style.display=this.value===\'rating\'?\'\':\'none\'"><option value="percent"'+(t.dataType==="percent"?' selected':'')+'>% Correct</option><option value="ta"'+(t.dataType==="ta"?' selected':'')+'>Task Analysis (Chaining)</option><option value="rating"'+(t.dataType==="rating"?' selected':'')+'>Rating Scale</option><option value="tally"'+(t.dataType==="tally"?' selected':'')+'>Tally (raw count)</option><option value="checklist"'+(t.dataType==="checklist"?' selected':'')+'>First Trial</option><option value="stimuli"'+(t.dataType==="stimuli"?' selected':'')+'>Stimuli checklist</option></select></label></div></div><div id="et-rs" style="display:'+(t.dataType==='rating'?'':'none')+'">'+_rsForm(t.dataType==='rating'?t:null,l)+'</div>':'')+(t.dataType==='ta'?'<label style="margin-top:8px">TA Steps<textarea id="et-st2" rows="5">'+esc(t.taSteps.join('\n'))+'</textarea></label>'+(['supervisor','director'].includes(currentUser.role)?'<label style="margin-top:8px">Chaining label<select id="et-chain" style="width:100%">'+[['forward','Forward'],['backward','Backward'],['total','Total Task']].map(function(x){return '<option value="'+x[0]+'"'+((t.chainingMode||'total')===x[0]?' selected':'')+'>'+x[1]+'</option>';}).join('')+'</select></label><p class="pl-h">The label does not move the focus step. '+_taFocusTxt(t)+'. Change it with the Focus step button on the target.</p>':'')
    :'')+
  // v-FN: a tally target's goal (count + per minutes) can be changed after it is made (Songg 22 Dec); supervisors / directors, like Add target
  ((['supervisor','director'].includes(currentUser.role)&&t.dataType==='tally')?'<div class="form-row" style="margin-top:8px"><div class="fg-sm"><label>Goal count<input id="et-tally-goal" type="number" min="1" placeholder="e.g. 30" value="'+(t.tallyGoal!=null?esc(String(t.tallyGoal)):'')+'"></label></div><div class="fg-sm"><label>Per (min)<input id="et-tally-period" type="number" min="1" placeholder="e.g. 60" value="'+(t.tallyPeriod!=null&&!isNaN(parseInt(t.tallyPeriod))?esc(String(parseInt(t.tallyPeriod))):'')+'"></label></div></div>':'')+
  (['supervisor','director'].includes(currentUser.role)?'<label style="margin-top:8px">Target Notes <span style="font-weight:400;color:var(--muted);font-size:.8rem">(visible to TX)</span><textarea id="et-note" rows="3" placeholder="Specific instructions...">'+esc(t.note||'')+'</textarea></label>':'')+
  supSection+_stimEditBlock(t)+_plBox()+
  '<div style="display:flex;gap:8px;margin-top:14px"><button class="btn btn-primary" onclick="saveEditTarget(this)">Save</button><button class="btn btn-outline" onclick="closeModal()">Cancel</button>'+(['supervisor','director'].includes(currentUser.role)?'<button class="btn btn-outline unlock-exempt" style="margin-left:auto;color:#d84a3a;border-color:#d84a3a" onclick="confirmDeleteTarget(\''+lId+'\',\''+sId+'\',\''+tId+'\')">'+ic('trash',15)+' Delete</button>':'')+'</div>');
  const get={name:()=>_plVal('et-n'),trials:()=>_plVal('et-tr'),status:()=>_plVal('et-st')},E=id=>document.getElementById(id);
  if(t.dataType==='rating'&&E('rs-mast'))get.scale=()=>[...document.querySelectorAll('#rs-labs .rs-lab')].map(i=>i.value.trim()?i.dataset.v+' = '+i.value.trim():'').filter(Boolean).join(', ')+' · mastery '+(_plVal('rs-mast')||'from the lesson');
  if(E('et-tally-goal'))get.goal=()=>(_plVal('et-tally-goal')||'none')+(_plVal('et-tally-period')?' per '+_plVal('et-tally-period')+' min':'');
  if(E('et-note'))get.note=()=>_plVal('et-note');
  if(E('et-st2'))get.tasteps=()=>_plLines('et-st2').join('\n');
  if(E('et-chain'))get.chain=()=>_taLabel({chainingMode:_plVal('et-chain')});
  if(E('et-tsteps'))get.steps=()=>_plLines('et-tsteps').join('\n');
  if(E('et-stim-on'))get.stim=()=>(E('et-stim-on').checked?'on':'off')+(_plLines('et-stim-list').length?': '+_plLines('et-stim-list').join(', '):'');
  _plOpen({lv:'target',lid:lId,sid:sId,tid:tId},get);_PL.type=t.dataType;
}
function saveEditTarget(btn){if(!requireActiveSession()||!_PL)return;
  const lId=_PL.ctx.lid,tId=_PL.ctx.tid,sup=['supervisor','director'].includes(currentUser.role),E=id=>document.getElementById(id);
  // rating box (supervisors / directors): read before anything is changed, so a missing 0 label stops the save cleanly
  const dt=E('et-dtype')?E('et-dtype').value:'';let rs=null;
  if(dt==='rating'){rs=_rsRead();if(!rs)return;}
  // everything on the form is read now, before the save waits for the network
  const v={name:_plVal('et-n'),tr:parseInt(_plVal('et-tr')),st:_plVal('et-st'),note:_plVal('et-note'),ta:_plLines('et-st2'),chain:_plVal('et-chain'),steps:E('et-tsteps')?_plLines('et-tsteps'):null,
    goal:parseInt(_plVal('et-tally-goal'))||null,per:parseInt(_plVal('et-tally-period')),stimOn:!!(E('et-stim-on')&&E('et-stim-on').checked),stim:_plLines('et-stim-list')};
  const l=DB.lessons.find(x=>x.id===lId),cur=l&&(l.sds||[]).flatMap(x=>x.targets||[]).find(x=>x.id===tId);if(!cur)return;
  const step0=cur.dtStepIndex||0,step1=E('et-dtstep')?(parseInt(E('et-dtstep').value)||0):step0;
  const newType=!!(sup&&dt&&dt!==_PL.type),moved=!newType&&sup&&step1!==step0;
  const scNow=moved?DB.sessions.filter(s=>s.clientId===selectedClientId&&s.lessonData&&s.lessonData.some(ld=>ld.lessonId===lId&&ld.targets&&ld.targets.some(tt=>tt.targetId===tId&&(tt.pct!=null||tt.rating!=null)&&!tt.na))).length:0;
  return _plSave(btn,function(srv,sd,t,has,e){
    if(has.name&&v.name)t.name=v.name;
    if(newType){
      // Put existing target on hold (preserves all data), create a new target with the same name and the new data type
      t.status='on_hold';
      sd.targets.push({id:uid(),name:t.name,dataType:dt,taSteps:[],chainingMode:'forward',stepMasteryRecords:{},ratingScale:dt==='rating'?rs:null,tallyGoal:null,tallyPeriod:null,status:'in_progress',introducedDate:e.date,introducedKind:e.kind,addedDate:e.date,addedKind:e.kind,masteredDate:'',trialCount:t.trialCount||10,teachingSteps:t.teachingSteps||[],dtStepIndex:0,dtStepChanges:[],firstTrialData:[],note:t.note||''});
      return;
    }
    if(has.scale&&rs)t.ratingScale=rs;
    if(has.trials&&v.tr)t.trialCount=v.tr;
    if(has.status)t.status=v.st;
    if(has.note){t.note=v.note;t.noteDate=e.date;t.noteKind=e.kind;}
    if(has.chain&&v.chain){t.taFocus=_taIsAll(t)?'all':_taFocus(t);t.chainingMode=v.chain;} // only the label: the focus stays where it is
    if(has.tasteps){_taRemap(t,t.taSteps||[],v.ta);t.taSteps=v.ta;}
    if(v.steps&&(has.steps||!(t.teachingSteps&&t.teachingSteps.length)))t.teachingSteps=v.steps; // steps shown from the SD are kept on the target, as before
    if(has.goal){
      t.tallyGoal=v.goal;
      // an older non-number period (not minutes) is kept when the box is left empty; a typed number replaces it
      t.tallyPeriod=v.per>0?v.per:((t.tallyPeriod!=null&&isNaN(parseInt(t.tallyPeriod)))?t.tallyPeriod:null);
    }
    if(has.stim){t.stimOn=v.stimOn;t.stimuli=v.stim;}
    if(moved){
      if(!t.dtStepChanges)t.dtStepChanges=[];
      t.dtStepChanges.push({ts:e.ts,kind:e.kind,from:t.dtStepIndex||0,to:step1,date:e.date,sessionCount:scNow,by:e.by,byName:e.byName,reason:'manual_edit'});
      t.dtStepIndex=step1;
    }
    if(has.steps&&(t.dtStepIndex||0)>=t.teachingSteps.length)t.dtStepIndex=0; // the current step was taken out of the list
  },{force:newType||moved,msg:newType?'Data type changed. The first target is on hold, a new target was made.':''});
}
function confirmDeleteTarget(lId,sId,tId){
  const l=DB.lessons.find(x=>x.id===lId),sd=l&&l.sds.find(x=>x.id===sId),t=sd&&sd.targets.find(x=>x.id===tId);
  if(!t)return;
  modal('<h3 style="margin-bottom:8px;color:#d84a3a">Delete Target?</h3>'+
    '<p style="margin-bottom:16px">Delete <strong>'+esc(t.name)+'</strong>? This cannot be undone — all data recorded for this target will also be lost.</p>'+
    '<div style="display:flex;gap:8px"><button class="btn btn-outline" style="color:#d84a3a;border-color:#d84a3a" onclick="deleteTarget(\''+lId+'\',\''+sId+'\',\''+tId+'\')">Yes, delete</button><button class="btn btn-outline" onclick="closeModal()">Cancel</button></div>');
}
function deleteTarget(lId,sId,tId){
  const l=DB.lessons.find(x=>x.id===lId),sd=l&&l.sds.find(x=>x.id===sId);
  if(!sd)return;
  sd.targets=sd.targets.filter(x=>x.id!==tId);
  sbSaveLesson(l);
  closeModal();
  render();
  toast('Target deleted.');
}
function addLessonNote(lId){
  modal('<h3 style="margin-bottom:12px">General Notes</h3><label><textarea id="sn-t" rows="4" placeholder="Update, change in procedure..."></textarea></label><div style="display:flex;gap:8px;margin-top:14px"><button class="btn btn-green" onclick="saveLessonNote(\''+lId+'\')">Save</button><button class="btn btn-outline" onclick="closeModal()">Cancel</button></div>');
}
// v-DH: the add box above the lesson's General Notes (same as every notes list). Saves exactly like saveLessonNote.
function addLessonNoteBox(lId){if(!requireActiveSession())return;
  var el=document.getElementById('lnadd_'+lId);var text=el?el.value.trim():'';if(!text){toast('Type a note first');return;}
  var l=DB.lessons.find(function(x){return x.id===lId;});if(!l)return;if(!l.supNotes)l.supNotes=[];
  l.supNotes.push({id:uid(),kind:_workKind(),date:_workDate(),author:currentUser.id,authorName:currentUser.name,text:text});
  el.value='';saveData();_noteSavedLesson(lId);render();
}
function saveLessonNote(lId){if(!requireActiveSession())return;const text=document.getElementById('sn-t').value.trim();if(!text)return;const l=DB.lessons.find(x=>x.id===lId);if(!l.supNotes)l.supNotes=[];l.supNotes.push({id:uid(),kind:_workKind(),date:_workDate(),author:currentUser.id,authorName:currentUser.name,text});saveData();render();}

// ════════════════════════════════════════════════
// MAINTENANCE TAB
// ════════════════════════════════════════════════
async function recordMaintMark(lessonId,targetId,result){
  if(!requireActiveSession())return;
  const lesson=DB.lessons.find(function(l){return l.id===lessonId;});
  if(!lesson)return;
  let tgt=null,sdId=null;
  lesson.sds.forEach(function(sd){sd.targets.forEach(function(t){if(t.id===targetId){tgt=t;sdId=sd.id;}});});
  if(!tgt)return;
  const isSup=['supervisor','director'].includes(currentUser.role);
  const st=getActiveState();
  const date=st.date||_todayLocal();
  const setting=st.setting||'therapy';
  const existing=DB.sessions.find(function(s){return s.clientId===selectedClientId&&s.date===date&&(s.setting||'therapy')===setting&&s.sessType==='maintenance';});
  const rec=existing?JSON.parse(JSON.stringify(existing)):{id:uid(),clientId:selectedClientId,date:date,txId:currentUser.id,txName:currentUser.name,sessTime:st.sessTime||null,sessType:'maintenance',setting:setting,parentNote:null,notes:null,lessonData:[]};
  rec.txId=currentUser.id;rec.txName=currentUser.name;
  if(!rec.lessonData)rec.lessonData=[];
  let ld=rec.lessonData.find(function(x){return x.lessonId===lessonId;});
  if(!ld){ld={lessonId:lessonId,lessonName:lesson.name,targets:[]};rec.lessonData.push(ld);}
  if(!ld.targets)ld.targets=[];
  ld.targets=ld.targets.filter(function(t){return!(t.targetId===targetId&&t.dataType==='maintenance');});
  ld.targets.push({targetId:targetId,targetName:tgt.name,sdId:sdId,dataType:'maintenance',result:result});
  showSaveStatus('saving','Saving maintenance...');
  const saveRes=await sbSaveSession(sessionToRow(rec));
  if(saveRes===null){toast('⚠ Maintenance save failed — check connection','error',5000);showSaveStatus('error','Maintenance save failed');return;}
  if(existing){const i=DB.sessions.indexOf(existing);if(i>=0)DB.sessions[i]=rec;else DB.sessions.push(rec);}
  else{DB.sessions.push(rec);}
  showSaveStatus('saved','Maintenance saved ✓');
  toast('Maintenance saved ✓');
  render();
}
