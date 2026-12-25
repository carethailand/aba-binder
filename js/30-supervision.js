function getSupState(){try{return JSON.parse(sessionStorage.getItem(SUP_KEY))||{};}catch(e){return{};}}
function setSupState(o){sessionStorage.setItem(SUP_KEY,JSON.stringify(o));}
function clearSupState(){sessionStorage.removeItem(SUP_KEY);sessionStorage.removeItem('sup_snap');}
function updateSupState(key,val){const s=getSupState();s[key]=val;setSupState(s);}
function cancelSupervision(){clearSupState();sessionStorage.removeItem('sup_snap');render();}
// v-DH: the visit Cancel button asks first (it sits next to Finish & Preview). Read-only: cancelSupervision itself is unchanged.
function confirmCancelSupervision(){
  var sv=getSupState(),n=0;try{n=getPendingBIPLogs(sv.clientId||selectedClientId,sv.date||'').length;}catch(e){}
  modal('<div style="text-align:center;padding:10px;max-width:420px">'
    +'<h3 style="margin-bottom:8px">Cancel this visit?</h3>'
    +'<p style="color:var(--muted);margin-bottom:10px;line-height:1.5">The visit ends with no Finish &amp; Preview summary, and the team does not get the \u201cSupervisor updated\u201d notice. Notes and changes you already saved stay saved.</p>'
    +(n?'<p style="color:#b23a2a;font-weight:600;margin-bottom:10px;line-height:1.5">'+n+' BIP log'+(n>1?'s are':' is')+' not sent to the database yet. '+(n>1?'They stay':'It stays')+' on this device and '+(n>1?'send':'sends')+' by '+(n>1?'themselves':'itself')+' when the connection is back.</p>':'')
    +'<div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:6px">'
    +'<button class="btn btn-primary" onclick="closeModal()">Keep the visit</button>'
    +'<button class="btn btn-danger" onclick="closeModal();cancelSupervision()">Yes, cancel visit</button>'
    +'</div></div>');
}
function dismissSupNotif(){
  const c=DB.clients.find(x=>x.id===selectedClientId);
  if(c)delete c.supNotif;
  saveData();render();
}

// v-CD: School Shadow part of the supervision snapshot (ids -> text / status), and the changes since it. Read-only.
function _ssSnap(c){
  var ss=(c&&c.schoolShadow)||{},o={notes:{},tnotes:{},snotes:{},recs:{},targets:{},net:{}};
  (ss.notes||[]).forEach(function(n){if(n&&n.id)o.notes[n.id]=n.text||'';});
  ['tnotes','snotes','recs'].forEach(function(k){_ssMapList(ss[k]).forEach(function(n){o[k][n.id]=n.text||'';});});
  (ss.targets||[]).forEach(function(t){if(t&&t.id)o.targets[t.id]=t.status||'active';});
  (ss.net||[]).forEach(function(t){if(t&&t.id)o.net[t.id]=t.status||'active';});
  return o;
}
function _ssSupChanges(a,b,c){
  var ss=(c&&c.schoolShadow)||{},items=[];a=a||{};b=b||{};
  var cut=function(t){t=String(t||'');return t.length>200?t.slice(0,200)+'…':t;};
  var nm=function(list,id){var t=(list||[]).find(function(x){return x&&x.id===id;});return t?t.name:'';};
  var diff=function(k,lbl){var A=a[k]||{},B=b[k]||{};
    Object.keys(B).forEach(function(id){if(!(id in A))items.push({label:'New '+lbl(id),value:cut(B[id])});else if(A[id]!==B[id])items.push({label:'Edited '+lbl(id),value:cut(B[id])});});
    Object.keys(A).forEach(function(id){if(!(id in B))items.push({label:'Deleted '+lbl(id),value:cut(A[id])});});};
  diff('notes',function(){return 'school note';});
  diff('recs',function(){return 'recommendation';});
  diff('snotes',function(id){var n=(ss.snotes||{})[id];return 'subject note'+(n&&n.subj?' — '+n.subj:'');});
  diff('tnotes',function(id){var n=(ss.tnotes||{})[id];var t=n?nm(n.scope==='net'?ss.net:ss.targets,n.tid):'';return 'target note'+(t?' — '+t:'');});
  [['targets','School target',ss.targets],['net','NET target',ss.net]].forEach(function(g){var A=a[g[0]]||{},B=b[g[0]]||{};
    Object.keys(B).forEach(function(id){var n=nm(g[2],id);
      if(!(id in A))items.push({label:g[1]+' added: '+n,value:''});
      else if(A[id]!==B[id])items.push({label:g[1]+' '+(B[id]==='mastered'?'mastered':B[id]==='on_hold'?'put on hold':'resumed')+': '+n,value:''});});
    Object.keys(A).forEach(function(id){if(!(id in B))items.push({label:g[1]+' removed',value:''});});});
  return items;
}
function snapshotClient(){
  // Deep snapshot of everything changeable for this client
  const c=DB.clients.find(x=>x.id===selectedClientId);
  if(!c)return{clientNotes:[],reinforcers:[],lessons:[],bips:[]};
  const lessons=DB.lessons.filter(l=>l.clientId===selectedClientId).slice().sort((a,b)=>a.name.localeCompare(b.name));
  const bips=(DB.bips||[]).filter(b=>b.clientId===selectedClientId);
  return JSON.parse(JSON.stringify({
    clientNotes:c.notes||[],
    reinforcers:c.reinforcers||[],
    school:_ssSnap(c),
    toilet:(typeof _tlSnap==='function')?_tlSnap(c):null,   // v-FL
    lessons:lessons.map(l=>({
      id:l.id,name:l.name,phase:l.phase,supNotes:l.supNotes||[],ed:_plRecs(l).map(r=>r.id),
      sds:l.sds.map(sd=>({id:sd.id,notes:JSON.parse(JSON.stringify(sd.notes||[])),targets:sd.targets.map(t=>({
        id:t.id,name:t.name,status:t.status,dtStepIndex:t.dtStepIndex,
        teachingSteps:t.teachingSteps||[]
      }))}))
    })),
    bips:bips.map(b=>({
      id:b.id,name:b.name,description:b.description,functions:b.functions,
      antecedent:b.antecedent,competing:b.competing,replacement:b.replacement,
      teachingStrategy:b.teachingStrategy,consequence:b.consequence,
      extinction:b.extinction,safety:b.safety,goal:b.goal,baseline:b.baseline,ln:(b.modHistory||[]).map(m=>m.id)
    }))
  }));
}

function startSupervision(){
  const d=(document.getElementById('sv-date')||{}).value||_todayLocal();
  const ty=(document.getElementById('sv-type')||{}).value||'overlap';
  const snap=snapshotClient();
  const _supSet=(document.getElementById('sv-setting')||{}).value||'therapy';
  try{sessionStorage.setItem('sup_snap',JSON.stringify(snap));}catch(e){console.warn('Snap too large for sessionStorage',e);}
  _behViewCtx=null;setSupState({clientId:selectedClientId,date:d,supType:ty,setting:_supSet,started:true});
  render();
}
var _supSessSetting='therapy'; // v-CR: 1:1 | Shadow choice for a supervisor's as-therapist session
var _supSessHrs=''; // v-DI: Hours typed in the "Cover as therapist" panel (kept over a redraw, empty for each new session)
function startSessionAsSup(){
  // v-CR: own cases any day, other supervisors' cases only on a cover day (directors: any)
  var _okS=currentUser.role==='director'||(currentUser.assignedClients||[]).includes(selectedClientId)||_coverMode(selectedClientId)==='record';
  if(!_okS){toast('⚠ You can run a session on your own cases, or on a day you have been given cover for this case.','error',6000);return;}
  const _h=_hrsOk((document.getElementById('sv-hrs')||{}).value);
  if(!_h){_hrsNeed('sv-hrs','Type the session hours first, then press Start session');return;}
  _supSessHrs='';
  if(typeof hideUnsavedBanner==='function')hideUnsavedBanner();
  const d=(document.getElementById('sv-date')||{}).value||_todayLocal();
  const _set=_supSessSetting==='shadow'?'shadow':'therapy';
  _ssViewDate='';_behViewCtx=null;setSessState({clientId:selectedClientId,date:d,sessTime:_h,sessType:'individual',setting:_set,started:true});
  selectedTab=_set==='shadow'?'schoolshadow':'session';
  render();setTimeout(function(){_brkAfterStart(d);},50);
}


// ── SVG sparkline for supervision PDF ──
function makeSVGSparkline(scores,masteryPct){
  // scores: [{date,pct}], masteryPct: number
  if(!scores||!scores.length)return'';
  const W=320,H=80,pad=30;
  const vals=scores.map(s=>s.pct);
  const min=0,max=100;
  const xStep=(W-pad*2)/(Math.max(scores.length-1,1));
  const yScale=v=>H-pad-(v-min)/(max-min)*(H-pad*2);
  // polyline points
  const pts=scores.map((s,i)=>(pad+i*xStep).toFixed(1)+','+yScale(s.pct).toFixed(1)).join(' ');
  // mastery line y
  const my=yScale(masteryPct||80).toFixed(1);
  // x-axis labels (every point if <=5, else first/last)
  const labels=scores.map((s,i)=>{
    const x=(pad+i*xStep).toFixed(1);
    const y=(H-8).toFixed(1);
    if(scores.length<=5||i===0||i===scores.length-1)
      return'<text x="'+x+'" y="'+y+'" text-anchor="middle" font-size="9" fill="#6b7280">'+s.date.slice(5)+'</text>';
    return'';
  }).join('');
  // y-axis labels
  const yLabels=[0,25,50,75,100].map(v=>{
    const y=yScale(v).toFixed(1);
    return'<text x="'+(pad-4)+'" y="'+y+'" text-anchor="end" dominant-baseline="middle" font-size="9" fill="#94a0ae">'+v+'%</text>';
  }).join('');
  // dots
  const dots=scores.map((s,i)=>{
    const cx=(pad+i*xStep).toFixed(1),cy=yScale(s.pct).toFixed(1);
    return'<circle cx="'+cx+'" cy="'+cy+'" r="3" fill="#1f8ec4" stroke="white" stroke-width="1.5"/>';
  }).join('');
  return'<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+H+'" style="display:block;margin:6px 0">'
    +'<rect width="'+W+'" height="'+H+'" fill="#f5f6f8" rx="4"/>'
    +'<line x1="'+pad+'" y1="'+pad+'" x2="'+pad+'" y2="'+(H-pad)+'" stroke="#e6e9ee" stroke-width="1"/>'
    +'<line x1="'+pad+'" y1="'+(H-pad)+'" x2="'+(W-pad)+'" y2="'+(H-pad)+'" stroke="#e6e9ee" stroke-width="1"/>'
    +yLabels
    +'<line x1="'+pad+'" y1="'+my+'" x2="'+(W-pad)+'" y2="'+my+'" stroke="#22c55e" stroke-width="1.5" stroke-dasharray="5,3"/>'
    +'<polyline points="'+pts+'" fill="none" stroke="#1f8ec4" stroke-width="2" stroke-linejoin="round"/>'
    +dots+labels
    +'</svg>';
}
async function finishSupervision(){
  const sv=getSupState();
  if(!sv.started){clearSupState();render();return;}
  if(!sv.snap)console.warn('No snapshot found — changes list may be incomplete.');
  const _isSchoolSup=(sv.setting||'therapy')==='school';
  let snap=sv.snap;try{if(!snap){const _s=sessionStorage.getItem('sup_snap');if(_s)snap=JSON.parse(_s);}}catch(e){}
  const now=snapshotClient();
  const changes=[];
  const c=DB.clients.find(x=>x.id===selectedClientId);

  // ── Notes ──
  const newNotes=(c.notes||[]).filter(n=>!snap.clientNotes.find(o=>o.id===n.id));
  if(newNotes.length)changes.push({section:'Client Notes',items:newNotes.map(n=>({label:n.date+' ('+n.authorName+')',value:n.text}))});

  // ── Reinforcers ──
  // v-ET: old reinforcers may be plain text; compare by name either way (_rfO). Edited during the visit (same name, new type or notes) = Changed; renamed = Added + Removed
  const _rfO=r=>typeof r==='string'?{name:r}:(r||{});
  const _sR=snap.reinforcers.map(_rfO),_cR=(c.reinforcers||[]).map(_rfO);
  const newR=_cR.filter(r=>!_sR.find(o=>o.name===r.name));
  const delR=_sR.filter(r=>!_cR.find(o=>o.name===r.name));
  const rItems=[];
  newR.forEach(r=>rItems.push({label:'Added: '+r.name+(r.type?' ('+r.type+')':''),value:r.note||''}));
  delR.forEach(r=>rItems.push({label:'Removed: '+r.name,value:''}));
  const _rfEq=(a,b)=>a.name===b.name&&(a.type||'')===(b.type||'')&&(a.note||'')===(b.note||'');
  _cR.forEach(r=>{if(r.name&&_sR.some(x=>x.name===r.name)&&!_sR.some(x=>_rfEq(x,r)))rItems.push({label:'Changed: '+r.name+(r.type?' ('+r.type+')':''),value:r.note||''});});
  if(rItems.length)changes.push({section:'Reinforcer List',items:rItems});

  // ── School Shadow (v-CD): notes, subject notes, recommendations, target notes, target changes ──
  // Only when the visit's snapshot has a school part (a visit started on an older version is skipped, not miscounted).
  try{if(snap&&snap.school){const _sc=_ssSupChanges(snap.school,now.school,c);if(_sc.length)changes.push({section:'School Shadow',items:_sc});}}catch(e){console.warn('school changes skipped',e);}
  // ── Toilet training (v-FL): schedule / status entries, Program notes and the toilet reinforcer list changed in this visit ──
  try{if(snap&&snap.toilet&&!_isSchoolSup&&typeof _tlSupChanges==='function'){const _tc=_tlSupChanges(snap.toilet,c);if(_tc.length)changes.push({section:'Toilet training',items:_tc});}}catch(e){console.warn('toilet changes skipped',e);}

  // ── Lessons ──
  const lessons=DB.lessons.filter(l=>l.clientId===selectedClientId);
  lessons.forEach(l=>{
    const snapL=snap.lessons.find(x=>x.id===l.id);
    const lItems=[];
    // Phase change
    if(snapL&&snapL.phase!==l.phase)lItems.push({_sd:-1,label:'Phase changed: '+snapL.phase+' → '+l.phase,value:''});
    // New sup notes
    const snapNotes=snapL?snapL.supNotes||[]:[];
    const newSN=(l.supNotes||[]).filter(n=>!snapNotes.find(o=>o.date===n.date&&o.text===n.text));
    newSN.forEach(n=>{
      // Gather recent session data for all targets in this lesson
      const sessLines=[];
      l.sds.forEach(sd2=>{
        sd2.targets.forEach(t2=>{
          const scores=[];
          DB.sessions.filter(s=>s.clientId===selectedClientId).forEach(s=>{
            const ld=s.lessonData&&s.lessonData.find(x=>x.lessonId===l.id);
            if(!ld)return;
            (ld.targets||[]).forEach(td=>{
              if(td.targetId===t2.id&&td.pct!=null&&!td.na)
                scores.push({date:s.date,pct:Math.round(_rsTdPct(t2,td))});
            });
          });
          if(scores.length) sessLines.push({name:t2.name,scores:scores.slice(-8),masteryPct:t2.dataType==='rating'?_rsPct(t2,_rsGoal(l,t2)):(l.masteryRule&&l.masteryRule.pct||80)});
        });
      });
      // Build HTML detail with note text + sparkline charts
      const noteParas=n.text.split(/\n+/).filter(s=>s.trim()).map(p=>'<p style="font-size:.83rem;margin:0 0 5px 0;line-height:1.55">'+esc(p)+'</p>').join('');
      const graphsHtml=sessLines.map(g=>'<div style="margin-top:8px"><div style="font-size:.78rem;font-weight:600;color:#374151;margin-bottom:2px">'+esc(g.name)+'</div>'+makeSVGSparkline(g.scores,g.masteryPct)+'</div>').join('');
      lItems.push({_sd:-1,label:'New program note',value:n.text,html:noteParas+(graphsHtml?'<div style="margin-top:6px;border-top:1px solid #eef1f4;padding-top:6px"><div style="font-size:.74rem;font-weight:700;color:#6b7280;text-transform:uppercase;letter-spacing:.04em;margin-bottom:4px">Session Data</div>'+graphsHtml+'</div>':'')});
    });
    // Edits and phase lines made in this visit (js/88), once each. A visit started on an older version has no list: skipped.
    if(snapL&&snapL.ed)_plVisit(l,snapL.ed).forEach(x=>lItems.push(x));
    // Target changes
    l.sds.forEach(function(sd,si){
      const snapSd=snapL&&snapL.sds.find(x=>x.id===sd.id);
      const _newTgts=[];
      sd.targets.forEach(t=>{
        const snapT=snapSd&&snapSd.targets.find(x=>x.id===t.id);
        if(!snapT){
          _newTgts.push(t);
        }
        else{
          if(snapT.status!==t.status){
          // Get recent scores for this target
          const tScores=[];
          DB.sessions.filter(s=>s.clientId===selectedClientId).forEach(s=>{
            const ld=s.lessonData&&s.lessonData.find(x=>x.lessonId===l.id);
            if(!ld)return;
            (ld.targets||[]).forEach(td=>{if(td.targetId===t.id&&td.pct!=null&&!td.na)tScores.push(s.date.slice(5)+' '+Math.round(_rsTdPct(t,td))+'%');});
          });
          const scoreStr=tScores.length?'\nRecent data: '+tScores.slice(-5).join(', '):'';
          lItems.push({_sd:si,label:'SD'+(si+1)+' · '+t.name+': status '+snapT.status+' → '+t.status,value:'SD: '+(sd.sd||'—')+'\nR: '+(sd.response||'—')+scoreStr});
        }
          if((snapT.dtStepIndex||0)!==(t.dtStepIndex||0))lItems.push({_sd:si,label:'SD'+(si+1)+' · '+t.name+': step advanced to step '+((t.dtStepIndex||0)+1),value:'Lesson: '+l.name+'\nSD: '+(sd.sd||'—')+'\nStep: '+(t.teachingSteps&&t.teachingSteps[t.dtStepIndex||0]||'')});
        }
      });
      if(_newTgts.length){
        const _nl=['Lesson: '+l.name];
        if(sd.sd)_nl.push('SD: '+sd.sd);
        if(sd.response)_nl.push('R: '+sd.response);
        _nl.push(_newTgts.length+' new target'+(_newTgts.length>1?'s':'')+' added:');
        _newTgts.forEach(function(t){
          var tl='\u2022 '+t.name;
          if(t.dataType)tl+=' \u2014 '+t.dataType+(t.dataType==='percent'&&t.trialCount?' ('+t.trialCount+' trials)':'');
          if(t.teachingSteps&&t.teachingSteps.length){var ci=t.dtStepIndex||0;tl+=' \u00b7 Step '+(ci+1)+': '+(t.teachingSteps[ci]||t.teachingSteps[0]);}
          var es=[];
          DB.sessions.filter(function(s){return s.clientId===selectedClientId;}).forEach(function(s){var ld=s.lessonData&&s.lessonData.find(function(x){return x.lessonId===l.id;});if(!ld)return;(ld.targets||[]).forEach(function(td){if(td.targetId===t.id&&td.pct!=null&&!td.na)es.push(s.date.slice(5)+' '+Math.round(_rsTdPct(t,td))+'%');});});
          if(es.length)tl+=' \u00b7 recent: '+es.slice(-5).join(', ');
          _nl.push(tl);
        });
        lItems.push({_sd:si,label:_newTgts.length===1?'SD'+(si+1)+' · New target added: '+_newTgts[0].name:'SD'+(si+1)+' · '+_newTgts.length+' new targets added',value:_nl.join('\n')});
      }
    });
    // New SD notes added during this supervision
    l.sds.forEach(function(sd,si){
      const snapSd2=snapL&&snapL.sds.find(function(x){return x.id===sd.id;});
      const snapSDNotes=snapSd2?snapSd2.notes||[]:[];
      const newSDNotes=(sd.notes||[]).filter(function(n){
        return!snapSDNotes.find(function(o){return o.date===n.date&&o.text===n.text&&o.authorId===n.authorId;});
      });
      newSDNotes.forEach(function(n){
        lItems.push({_sd:si,label:'SD'+(si+1)+' · note added ('+esc(sd.sd||'SD')+')',value:n.text});
      });
    });
    if(lItems.length){lItems.sort(function(a,b){return (a._sd==null?-1:a._sd)-(b._sd==null?-1:b._sd);});changes.push({section:'Program: '+l.name,items:lItems});}
  });

  // ── BIPs ──
  const bips=(DB.bips||[]).filter(b=>b.clientId===selectedClientId);
  const bipFields=['description','competing','antecedent','replacement','teachingStrategy','consequence','extinction','safety','goal','baseline','functions'];
  const bipLabels={description:'Definition',antecedent:'Antecedent Modification',competing:'Environment Setup',replacement:'Replacement Behavior',teachingStrategy:'Teaching Strategy',consequence:'Consequence Manipulation',extinction:'Extinction Protocol',safety:'Safety Plan',goal:'Goal',baseline:'Baseline',functions:'Functions'};
  bips.forEach(b=>{
    const snapB=snap.bips.find(x=>x.id===b.id);
    const bItems=[];
    if(!snapB){bItems.push({label:'New BIP added',value:b.name});}
    else{
      bipFields.forEach(f=>{
        const ov=snapB[f],nv=b[f];
        const ovs=Array.isArray(ov)?ov.join(', '):(ov||'');
        const nvs=Array.isArray(nv)?nv.join(', '):(nv||'');
        if(ovs!==nvs){
          // Build html: bold label then value paragraphs
          const lbl=bipLabels[f]||f;
          const paras=nvs.split(/\n+/).filter(s=>s.trim());
          const paraHtml=paras.map(p=>'<p style="font-size:.83rem;margin:0 0 5px 0;line-height:1.55">'+esc(p)+'</p>').join('');
          const html='<p style="font-size:.8rem;font-weight:700;color:#1f2733;margin:0 0 4px 0">'+esc(lbl)+'</p>'+paraHtml;
          bItems.push({label:bipLabels[f]||f,value:nvs,html:html});
        }
      });
      if(snapB.ln)(b.modHistory||[]).forEach(m=>{if(m.id&&snapB.ln.indexOf(m.id)<0)bItems.push({label:'Phase line: '+(m.label||'Plan changed'),value:''});});
    }
    if(bItems.length){
      // Any BIP change → include full current BIP
      const allFieldsHtml=bipFields.map(f=>{
        const val=Array.isArray(b[f])?b[f].join(', '):(b[f]||'');
        if(!val)return'';
        const lbl=bipLabels[f]||f;
        const paras=val.split(/\n+/).filter(s=>s.trim());
        const paraHtml=paras.map(p=>'<p style="font-size:.83rem;margin:0 0 5px 0;line-height:1.55">'+esc(p)+'</p>').join('');
        return'<div style="margin-bottom:8px"><p style="font-size:.8rem;font-weight:700;color:#1f8ec4;margin:0 0 3px 0">'+esc(lbl)+'</p>'+paraHtml+'</div>';
      }).join('');
      const changedFields=bItems.map(x=>x.label).join(', ');
      const summaryHtml='<div style="margin-bottom:10px;padding:6px 10px;background:#fbeecb;border-radius:6px;font-size:.78rem;color:#8a6410"><strong>Updated fields:</strong> '+esc(changedFields)+'</div>';
      changes.push({section:'BIP: '+b.name,items:[{label:'Full BIP (updated)',html:summaryHtml+allFieldsHtml}]});
    }
  });

  // Store changes (for the therapist notification count) — the preview/PDF itself is the Day report for sv.date
  window._supChanges={changes,sv,clientName:c.name};
  _drFetchNewSessions(selectedClientId).then(function(n){if(n)_supPreviewRefresh();}); // v-CG: sessions saved on other devices

  // ── Preview modal: the Day report for this date, same as Report \u2192 Day report ──
  const totalChanges=changes.reduce((a,s)=>a+s.items.length,0);
  modal('<div style="max-width:760px">'
    +'<div style="display:flex;align-items:center;gap:10px;margin-bottom:12px">'
    +'<h3 style="flex:1;margin:0;display:flex;align-items:center;gap:6px">'+ic('file-text',18)+' Supervision Summary</h3>'
    +'<span style="background:#eef6fb;color:#1a6f94;border-radius:6px;padding:3px 10px;font-size:.8rem;font-weight:700">'+totalChanges+' change'+(totalChanges!==1?'s':'')+'</span>'
    +'</div>'
    +'<div style="font-size:.8rem;color:var(--muted);margin-bottom:14px;padding-bottom:10px;border-bottom:1px solid #eef1f4">'+esc(c.name)+' · <strong>'+(sv.supType||'overlap')+'</strong> · '+fmtDateShort(sv.date)+' · '+esc(currentUser.name)+'</div>'
    +'<div style="display:flex;align-items:center;gap:8px;margin-bottom:12px">'+'<label style="font-size:.82rem;color:var(--muted);white-space:nowrap">Time (for report):</label>'+'<input id="sup-time-input" type="text" placeholder="e.g. 13:30-15:30" oninput="_supPreviewRefresh()" style="flex:1;max-width:200px;padding:4px 8px;font-size:.82rem">'+'</div>'
    +'<div style="display:flex;align-items:center;gap:8px;margin-bottom:12px"><label style="font-size:.82rem;color:var(--muted);white-space:nowrap">Therapist:</label><input id="sup-tx-input" type="text" placeholder="(optional)" value="'+esc(_drTxNames(sv.date))+'" oninput="_supPreviewRefresh()" style="flex:1;max-width:320px;padding:4px 8px;font-size:.82rem"></div>'
    +'<div style="display:flex;flex-wrap:wrap;gap:6px 18px;margin-bottom:10px;font-size:.84rem"><label style="display:flex;align-items:center;gap:6px;cursor:pointer"><input type="checkbox" id="sup-lupd" style="width:auto" onchange="_rbOneOf(this,\'sup-lgraph\');_supPreviewRefresh()"> '+_drOptTxt(sv.setting==='school'?'school':'overlap','upd')+'</label><label style="display:flex;align-items:center;gap:6px;cursor:pointer"><input type="checkbox" id="sup-lgraph" style="width:auto" onchange="_rbOneOf(this,\'sup-lupd\');_supPreviewRefresh()"> '+_drOptTxt(sv.setting==='school'?'school':'overlap','all')+'</label>'+(sv.setting==='school'?'':'<label style="display:flex;align-items:center;gap:6px;cursor:pointer"><input type="checkbox" id="sup-ss" style="width:auto" onchange="_supPreviewRefresh()"> Include School Shadow data &amp; graphs</label>')+'<label style="display:flex;align-items:center;gap:6px;cursor:pointer"><input type="checkbox" id="sup-maint" style="width:auto" onchange="_supPreviewRefresh()"> Include maintenance probes &amp; stimuli checklist</label><label style="display:flex;align-items:center;gap:6px;cursor:pointer"><input type="checkbox" id="sup-reinf" style="width:auto" onchange="_supPreviewRefresh()"> Add reinforcer list</label>'+((sv.setting!=='school'&&typeof _tlPrintHas==='function'&&_tlPrintHas(c))?'<label style="display:flex;align-items:center;gap:6px;cursor:pointer"><input type="checkbox" id="sup-tl" style="width:auto" onchange="_supPreviewRefresh()"'+(_tlPrintAuto(c,sv.date,sv.supType||'overlap')?' checked':'')+'> Include toilet training</label>':'')+'</div>'
    +(changes.length?'':'<div style="font-size:.8rem;color:#8a6410;background:#fbeecb;border-radius:6px;padding:6px 10px;margin-bottom:10px">No new changes in this visit \u2014 the report below shows everything recorded for this day.</div>')
    +'<iframe id="sup-preview" title="Report preview" style="width:100%;height:55vh;border:1px solid #e6e9ee;border-radius:8px;background:#fff"></iframe>'
    +'<div style="display:flex;gap:8px;margin-top:16px;justify-content:flex-end;flex-wrap:wrap">'
    +'<button class="btn btn-primary" onclick="printSupPDF()">'+ic('printer',16)+' Print / Download PDF</button>'
    +'<button class="btn btn-outline" onclick="closeModal();clearSupState();render()">Close Without Printing</button>'
    +'<button class="btn btn-outline" onclick="closeModal()">← Back to Editing</button>'
    +'</div></div>');
  _supPreviewRefresh();
}
function _supReportOpts(){
  const sv=(window._supChanges&&window._supChanges.sv)||getSupState();
  const g=function(id){return document.getElementById(id);};
  const txEl=g('sup-tx-input');
  const tx=txEl?txEl.value:_drTxNames(sv.date);
  return {date:sv.date,time:(g('sup-time-input')||{}).value||'',tx:tx,type:(sv.setting==='school'?'school':(sv.supType||'overlap')),withData:!!(g('sup-lgraph')&&g('sup-lgraph').checked),updData:!!(g('sup-lupd')&&g('sup-lupd').checked),ssData:!!(g('sup-ss')&&g('sup-ss').checked),maint:!!(g('sup-maint')&&g('sup-maint').checked),reinf:!!(g('sup-reinf')&&g('sup-reinf').checked),toilet:sv.setting!=='school'&&!!(g('sup-tl')&&g('sup-tl').checked)};
}
function _supPreviewRefresh(){try{const f=document.getElementById('sup-preview');if(!f)return;const _o=_supReportOpts();const r=_dayReportHtml(_o);if(r)f.srcdoc=r.html;
  // v-FM: the toilet success graph needs this child's trips: load them once, then draw the preview again (a failed load = no second draw, no loop)
  if(_o.toilet&&typeof _tlEnsure==='function'&&typeof _tlState!=='undefined'){const _cid=selectedClientId,_st=_tlState[_cid];if(!(_st&&_st.loaded))_tlEnsure(_cid).then(function(ok){if(ok)_supPreviewRefresh();});}}catch(e){console.warn('preview failed',e);}}

const CARE_LOGO_URL='data:image/png;base64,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';
async function printSupPDF(){
  const {changes,sv}=window._supChanges||{};
  if(!sv)return;
  const c=DB.clients.find(x=>x.id===selectedClientId);
  const totalChanges=(changes||[]).reduce((a,s)=>a+s.items.length,0);
  if(_supReportOpts().toilet&&typeof _tlEnsure==='function')await _tlEnsure(selectedClientId);   // v-FM: the toilet success graph needs this child's trips
  const _r=_dayReportHtml(_supReportOpts());
  if(_r)_printHtml(_r.html,_r.pdfName);
  // Set TX notification
  if(c&&totalChanges){
    c.supNotif={date:sv.date,supType:sv.supType||'overlap',count:totalChanges,by:currentUser.name};
    if((changes||[]).some(function(s){return s.section==='Toilet training';}))c.supNotif.toilet=true;   // v-FL: banner says 'incl. toilet program'
    saveData();
  }
  // Retry any pending BIP logs from this supervision visit
  const _svState=getSupState();
  const _pendingSupBIP=getPendingBIPLogs(_svState.clientId||selectedClientId,_svState.date||'');
  if(_pendingSupBIP.length){
    showSaveStatus('saving','Syncing '+_pendingSupBIP.length+' pending BIP log(s)...');
    // v-DK: each log leaves the device only when THAT log is confirmed (never by child + date)
    let _supFail=0;
    for(const _pe of _pendingSupBIP){if(!(await _bipSendOne(_pe,true)))_supFail++;}
    if(_supFail)showSaveStatus('pending',_supFail+' BIP log(s) still waiting \u2014 kept on this device, they send by themselves when the connection is back');
    else showSaveStatus('saved','BIP logs sent \u2713');
  }
  closeModal();
  clearSupState();
  render();
}

// ── Report builder (print anytime, no supervision needed) ──
// v-FN: graph day labels as day.month (19.12), the app's date style (was 'Dec 19'); printed graphs, the toilet graph and the archive file use it
function _mmmD(d){var pp=(d||'').split('-');if(pp.length<3)return d;return ('0'+(+pp[2])).slice(-2)+'.'+('0'+(+pp[1])).slice(-2);}
