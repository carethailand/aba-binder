// ═══════════════════════════════════════════════════════
// BIP — helpers
// ═══════════════════════════════════════════════════════
const BIP_FUNCTIONS=[
  {id:'tangible',label:'Tangible',color:'#c98a12'},
  {id:'escape',label:'Escape/Avoidance',color:'#d84a3a'},
  {id:'attention',label:'Attention',color:'#1f8ec4'},
  {id:'sensory',label:'Sensory/Automatic',color:'#0891b2'},
  {id:'unknown',label:'Unknown',color:'#6b7280'}
];
function bipFnColor(id){return(BIP_FUNCTIONS.find(f=>f.id===id)||{color:'#6b7280'}).color;}
function bipFnLabel(id){return(BIP_FUNCTIONS.find(f=>f.id===id)||{label:id}).label;}

function bipMeasList(bip){
  if(bip.measurements&&bip.measurements.length)return bip.measurements;
  if(bip.measurement==='multiple')return['frequency','duration'];
  return[bip.measurement||'frequency'];
}
function bipValForMeas(b,meas){
  if(meas==='frequency')return b.count!=null?b.count:null;
  if(meas==='duration'){
    if(b.avgDuration!=null)return b.avgDuration;
    if(b.duration==null)return null;
    const cnt=b.count||1;
    return Math.round(b.duration/cnt*10)/10;
  }
  if(meas==='rate')return b.rate!=null?Math.round(b.rate*10)/10:null;
  return null;
}
function bipVal(b,meas){
  const v=bipValForMeas(b,meas);
  if(v==null)return'—';
  if(meas==='frequency')return v+' ct';
  if(meas==='duration')return v+' min';
  if(meas==='rate')return v+'/hr';
  return v;
}

// ═══════════════════════════════════════════════════════
// BIP — render
// ═══════════════════════════════════════════════════════
function _ctx(st){return (st==='shadow'||st==='school')?'shadow':'1:1';}
function _bipCtxList(b){if(Array.isArray(b.appearsIn)&&b.appearsIn.length)return b.appearsIn;return (b.setting==='shadow'||b.setting==='school')?['shadow']:['1:1'];}
function bipAppears(b,ctx){return _bipCtxList(b).indexOf(ctx)>=0;}
var _behViewCtx=null;
function _behSessCtx(){var se=getSessState();if(se.started&&se.clientId===selectedClientId)return _ctx(se.setting);if(['supervisor','director'].includes(currentUser&&currentUser.role||'')){var sv=getSupState();if(sv.started&&sv.clientId===selectedClientId)return _ctx(sv.setting);}return null;}
function _currentBehCtx(){return _behViewCtx||_behSessCtx()||'1:1';}
function _setBehCtx(c){_behViewCtx=c;render();}
// v-DY (redesign step B2): LOOK AND ORDER ONLY, plus ONE count box in the log form (see logBIP).
// Each plan card = Log | Plan | Graphs. Which pane / card / section is open is kept in memory only (never saved) so a redraw keeps it.
var _bipTabSel={},_bipOpenSel={},_bipSecOpen={};
function _bipTog(id,el){_bipOpenSel[id]=!!el.open;}
function _bipSecTog(k,el){_bipSecOpen[k]=!!el.open;}
function _bipCtxNm(c){return _icSetting(c==='shadow',14)+' '+(c==='shadow'?'School Shadow':'1:1');}
// Count box shared by the BIP log form and the ABC form: the same small - / + box as the Session screen (adjustTally, js/80)
// v-EW: fn = the tally function the buttons call (default adjustTally; the BIP log rows use _bipTally so − on a blank box keeps it blank)
function _bipStep(id,after,fn){fn=fn||'adjustTally';return '<div class="bip-step"><button type="button" class="cpi-btn minus" aria-label="One less" onclick="'+fn+'(\'dec_'+id+'\',\''+id+'\');'+(after||'')+'">−</button>'
  +'<input type="number" id="'+id+'" min="0" inputmode="numeric" placeholder="'+(fn==='_bipTally'?'–':'0')+'"'+(after?' oninput="'+after+'"':'')+'>'
  +'<button type="button" class="cpi-btn plus" aria-label="One more" onclick="'+fn+'(\'inc_'+id+'\',\''+id+'\');'+(after||'')+'">+</button></div>';}
// v-EW (supervisor feedback 7a): the log form has ONE ROW PER FUNCTION of the plan (box ids bxcnt_<bipId>_<i>, bxdur_<bipId>_<i>,
// bxrate_<bipId>_<i>; i = place of the function in the plan's list). Blank row = not logged; a typed 0 is logged.
function _bipFns(bip){return Array.isArray(bip.functions)&&bip.functions.length?bip.functions:['unknown'];}
function _bipTally(action,id){var el=document.getElementById(id);if(!el)return;if(action.indexOf('dec')===0&&String(el.value).trim()==='')return;adjustTally(action,id);}
function _bipLogLbl(n,many,cx){var to=cx==='shadow'?'School Shadow':'1:1 therapy';return (many&&n>0)?('Log '+n+' function'+(n>1?'s':'')+' to '+to):('Log to '+to);}
// Live "rate per hour" line under each count + the Log button's words. Reads only: same hours source as logBIP (top bar hours, else the visit's Hours watched box).
function _bipLogUpd(bipId){
  var bip=(DB.bips||[]).find(function(b){return b.id===bipId;});if(!bip)return;
  var fns=_bipFns(bip),hasRate=bipMeasList(bip).indexOf('rate')>=0;
  var st=document.getElementById('ss-time'),hb=document.getElementById('bxhrs_'+bipId);
  var h=st?_hrsOk(st.value):(hb?(parseFloat(hb.value)||0):0);
  var n=0;
  fns.forEach(function(f,i){
    var k=bipId+'_'+i,ce=document.getElementById('bxcnt_'+k),de=document.getElementById('bxdur_'+k);
    var cv=ce?String(ce.value).trim():'',dv=de?String(de.value).trim():'';
    if(cv!==''||dv!=='')n++;
    var re=document.getElementById('bxrate_'+k);
    if(re&&hasRate)re.textContent=cv===''?'':(h>0?('Rate: '+(Math.round((parseInt(cv)||0)/h*10)/10)+' per hour ('+h+' h)'):'Rate = count ÷ hours. Type the hours first.');
  });
  var b=document.getElementById('bxlog_'+bipId);if(b)b.textContent=_bipLogLbl(n,fns.length>1,_currentBehCtx());
}
function _bipRatePrev(bipId){_bipLogUpd(bipId);} // older name, kept
function switchBIPTab(bipId,tab){
  _bipTabSel[bipId]=tab;
  const card=document.getElementById('bip_'+bipId);
  if(!card)return;
  card.querySelectorAll('.bip-seg-btn').forEach(b=>b.classList.toggle('on',b.dataset.tab===tab));
  card.querySelectorAll('.bip-tab-pane').forEach(p=>p.classList.toggle('hidden',p.dataset.pane!==tab));
  if(tab==='gr'){var bp=(DB.bips||[]).find(function(x){return x.id===bipId;});if(bp)requestAnimationFrame(function(){drawBIPChart(bp);});}
}
function renderBehaviorTab(){
  if(!DB.bips)DB.bips=[];
  const _ss=getSessState();
  const _sessStarted=_ss&&_ss.started&&_ss.clientId===selectedClientId;   // a therapist session (hours come from the top bar)
  const isSup=['supervisor','director'].includes(currentUser.role);
  const behCtx=_currentBehCtx();
  const _bhSessCtx=_behSessCtx();
  const _canLog=(_bhSessCtx!=null)&&(_bhSessCtx===behCtx);
  const _cxCls=function(c){return c==='shadow'?'sb-ms':'sb-m1';};
  const _day=getActiveState().date||_todayLocal();   // same day logBIP writes
  // Viewing one setting during a session in the other: a log would land on the other graph, so offer a switch instead (v-BR)
  const _switchMsg=(_bhSessCtx!=null&&_bhSessCtx!==behCtx)?'<div class="bip-note bip-warn no-print">You are looking at the <strong>'+_bipCtxNm(behCtx)+'</strong> graph, but this is a <strong>'+_bipCtxNm(_bhSessCtx)+'</strong> session. <button class="btn btn-xs btn-primary" onclick="_setBehCtx(\''+_bhSessCtx+'\')">Switch to '+_bipCtxNm(_bhSessCtx)+' to log</button></div>':'';
  const _ctxToggle='<div class="bip-ctx no-print">'
    +'<button class="bip-ctx-b bip-c1'+(behCtx==='1:1'?' on':'')+'" onclick="_setBehCtx(\'1:1\')">'+ic('user',16)+' 1:1</button>'
    +'<button class="bip-ctx-b bip-cs'+(behCtx==='shadow'?' on':'')+'" onclick="_setBehCtx(\'shadow\')">'+ic('school',16)+' School Shadow</button></div>';
  const bips=DB.bips.filter(b=>b.clientId===selectedClientId&&bipAppears(b,behCtx));
  const addBipBtn='<button class="btn btn-outline btn-sm no-print" onclick="openPrintBIP()">'+ic('printer',16)+' Print BIP</button>'+(isSup?' <button class="btn btn-green btn-sm no-print" onclick="showAddBIP()">'+ic('plus',16)+' Add BIP</button>':'');
  const measLabels={frequency:'Frequency (count)',duration:'Avg Duration (min)',rate:'Rate (per hr)'};
  const measShort={frequency:'Frequency',duration:'Duration',rate:'Rate'};
  const measColors={frequency:'#d84a3a',duration:'#1f8ec4',rate:'#c98a12'};

  const bipCards=bips.map(bip=>{
    const allMeas=bipMeasList(bip);
    const allFns=Array.isArray(bip.functions)&&bip.functions.length?bip.functions:['unknown'];
    const ctxLogs=DB.behaviors.filter(b=>b.clientId===selectedClientId&&b.bipId===bip.id&&_ctx(b.setting)===behCtx);
    const logs=ctxLogs.filter(b=>(!graphMonth||b.date.slice(0,7)===graphMonth)).sort((a,b)=>a.date.localeCompare(b.date));
    const fnBadges=allFns.map(f=>'<span class="bip-fn" style="background:'+bipFnColor(f)+'22;color:'+bipFnColor(f)+';border:1px solid '+bipFnColor(f)+'44">'+bipFnLabel(f)+'</span>').join(' ');
    const lastEntry=logs.length?logs[logs.length-1]:null;
    const hasCnt=allMeas.includes('frequency')||allMeas.includes('rate');
    const hasRate=allMeas.includes('rate'),hasDur=allMeas.includes('duration');
    const todayLogs=ctxLogs.filter(b=>b.date===_day).sort((a,b)=>_bLogTs(b)-_bLogTs(a));
    const todayN=todayLogs.reduce((a,b)=>a+(b.count||0),0);
    // v-EX (supervisor feedback 7e): a NEW plan starts in Baseline; a supervisor / director presses Implement plan (Graphs tab).
    // Plans made before v-EX have no phase = already implemented: no tag, no line, nothing changes for them.
    const _isBase=_bipIsBase(bip),_impD=_bipImplDate(bip);
    const _blS=_isBase?_bipBaseSum(bip,behCtx):null;
    const _blNote=function(txt){return '<div class="bip-blnote no-print">'+ic('clock',16)+'<div>'+txt+'</div></div>';};
    const chips='<div class="bip-chips">'
      +(hasCnt?'<span class="bip-chip">Today <b>'+todayN+'</b></span>':'')
      +(lastEntry?allMeas.map(m=>{const v=bipValForMeas(lastEntry,m);return v!=null?'<span class="bip-chip">'+measShort[m]+' <b>'+bipVal(lastEntry,m)+'</b></span>':'';}).join('')+'<span class="bip-chip">Last '+fmtDateShort(lastEntry.date)+'</span>':'<span class="bip-chip">No data yet</span>')
      +'</div>';

    // ── Log pane (v-EW, supervisor feedback 7a): ONE ROW PER FUNCTION, each with its own Count box (frequency; rate is count / hours)
    // and Duration box (minutes) when the plan measures them; one note and one Log button that logs every filled row at once.
    // Blank row = not logged; a typed 0 is logged. Each filled row is saved by logBIP as one normal BIP log for that function.
    const _many=allFns.length>1,_upd='_bipLogUpd(\''+bip.id+'\')';
    const fnRows=allFns.map(function(f,i){
      const k=bip.id+'_'+i;
      return '<div class="bip-frow">'
        +'<div class="bip-fnl"><span class="bip-dot" style="background:'+bipFnColor(f)+'"></span>'+esc(bipFnLabel(f))+'</div>'
        +(hasCnt?'<div class="bip-fld bip-fc"><label>Count</label>'+_bipStep('bxcnt_'+k,_upd,'_bipTally')+'</div>':'')
        +(hasDur?'<div class="bip-fld bip-fd"><label>Duration (minutes)</label><input type="text" id="bxdur_'+k+'" inputmode="decimal" placeholder="Duration (min)" aria-label="Duration in minutes" oninput="'+_upd+'"></div>':'')
        +(hasRate?'<div class="bip-rate" id="bxrate_'+k+'"></div>':'')
        +'</div>';
    }).join('');
    // No therapist session = a supervision visit: its hours aren't in the top bar, so ask here (v-BS); only a rate needs hours
    const hrsField=(hasRate&&!_sessStarted)?'<div class="bip-fields"><div class="bip-fld"><label>Hours watched</label><input type="number" id="bxhrs_'+bip.id+'" step=".25" min=".25" max="12" placeholder="hrs" oninput="'+_upd+'" value="'+esc(String((getSupState().clientId===selectedClientId&&getSupState().bipHrs)||''))+'"></div><div class="bip-hint">Rate = count ÷ hours</div></div>':'';
    const ents=todayLogs.map(b=>{
      const parts=[];if(b.count!=null)parts.push(b.count+' ct');if(b.duration!=null&&b.duration>0)parts.push(b.duration+' min');if(b.rate!=null)parts.push(Math.round(b.rate*10)/10+'/hr');
      const fnc=bipFnColor(b.function||'unknown');
      return '<div class="bip-ent">'+(_many?'<span class="bip-fn" style="background:'+fnc+'22;color:'+fnc+';border:1px solid '+fnc+'44">'+esc(bipFnLabel(b.function||'unknown'))+'</span> ':'')+'<b>'+(parts.join(' · ')||'0')+'</b>'+(b.notes?' · '+esc(b.notes):'')+' <span>'+esc((b.txName||'').split(' ')[0])+'</span></div>';
    }).join('');
    const logForm='<div class="bip-log '+_cxCls(behCtx)+'">'
      +'<div class="bip-logto">'+_icSetting(behCtx==='shadow',16)+' Logging to: '+(behCtx==='shadow'?'SCHOOL SHADOW':'1:1 THERAPY')+' data</div>'
      +'<div class="bip-meas">This plan measures: '+allMeas.map(m=>'<b>'+measShort[m]+'</b>').join(' · ')+(hasDur?' <span class="bip-mu">(duration: 1:15 = 1 min 15 sec also works)</span>':'')+'</div>'
      +'<div class="bip-hint bip-blank">Blank = not logged. Type 0 if you watched and it did not happen.</div>'
      +hrsField
      +'<div class="bip-frows'+(hasDur?' dur':'')+'">'+fnRows+'</div>'
      +'<input type="text" class="bip-note-in" id="bxn_'+bip.id+'" placeholder="Brief note (optional)">'
      +'<button class="btn btn-primary bip-logbtn" id="bxlog_'+bip.id+'" onclick="logBIP(\''+bip.id+'\')">'+_bipLogLbl(0,_many,behCtx)+'</button>'
      +'<div class="bip-sub">Logged today</div>'+(ents||'<div class="bip-hint">Nothing logged yet.</div>')
      +'</div>';
    const tab=_bipTabSel[bip.id]||(_canLog?'log':'gr');
    const _pc=function(n){return 'bip-tab-pane'+(tab===n?'':' hidden');};
    const logPane='<div class="'+_pc('log')+'" data-pane="log">'+(_isBase?_blNote('<b>Baseline:</b> log as usual. The plan has not started yet.'):'')+(_canLog?logForm:(_switchMsg||'<div class="bip-note">Start a '+(behCtx==='shadow'?'School Shadow':'1:1')+' session to log here.</div>'))+'</div>';

    // ── Plan pane: Overview / Prevention (Antecedent) / Teaching (Replacement) / Response (Consequence) ──
    const goalLine=(bip.goal?'<div class="bip-line"><strong>Goal:</strong> '+esc(bip.goal)+(bip.goalDeadline?' <span class="bip-mu">by '+bip.goalDeadline+'</span>':'')+'</div>':'')
      +((bip.baseline||_isBase)?'<div class="bip-line"><strong>Baseline:</strong> '+esc(bip.baseline||'')+(_isBase?' <span class="bip-mu">'+(bip.baseline?'(':'')+'collecting: '+_bipSumShort(_blS)+(bip.baseline?')':'')+'</span>':'')+'</div>':'')
      +(_impD?'<div class="bip-line"><strong>Plan implemented:</strong> '+esc(fmtDateShort(_impD))+'</div>':'')
      +(bip.currentProgress?'<div class="bip-line"><strong>Current:</strong> '+esc(bip.currentProgress)+'</div>':'');
    const ovHtml='<div class="bip-ov"><div class="bip-ovc">'+(bip.description?'<div class="bip-cap">DEFINITION</div><div class="bip-def">'+_rtFmt(bip.description,'note')+'</div>':'')+'</div>'
      +'<div class="bip-ovc"><div class="bip-cap">FUNCTIONS</div><div class="bip-fns">'+fnBadges+'</div>'
      +'<div class="bip-cap">MEASUREMENT</div><div class="bip-fns">'+allMeas.map(m=>'<span class="badge" style="background:'+measColors[m]+'22;color:'+measColors[m]+';border:1px solid '+measColors[m]+'44">'+measLabels[m]+'</span>').join('')+'</div>'+goalLine+'</div></div>';
    // supervisors edit the text in place (saved by saveBIPField, unchanged); everyone else reads it
    const mkSection=(label,key,placeholder)=>{
      const val=bip[key]||'';
      if(isSup){
        // v-ES (supervisor feedback 16 Dec 2026): supervisors read the same look as therapists (_bipBlock). The pencil (or + Add when empty)
        // opens the edit box, sized to the text; it still saves with saveBIPField when the box is left (unchanged), Done closes it.
        if(!_bipEdOpen[bip.id+':'+key]){
          return val.trim()
            ?'<div class="bip-vw">'+_bipBlock(label,val)+'<button type="button" class="btn btn-xs btn-outline no-print bip-vw-ed" title="Edit '+label+'" aria-label="Edit '+label+'" onclick="_bipEdTog(\''+bip.id+'\',\''+key+'\',true)">'+ic('pencil',14)+'</button></div>'
            :'<div class="bip-vw bip-vw0"><div class="bip-vw0-l">'+label+'</div><button type="button" class="btn btn-xs btn-outline no-print" onclick="_bipEdTog(\''+bip.id+'\',\''+key+'\',true)">'+ic('plus',14)+' Add</button></div>';
        }
        return '<div class="bip-edbox"><div class="bip-edhd" style="display:flex;align-items:center;gap:8px"><span style="flex:1">'+label+'</span><button type="button" class="btn btn-xs btn-primary no-print" onclick="_bipEdTog(\''+bip.id+'\',\''+key+'\',false)">Done</button></div>'
          +_rtBar('bip_'+key+'_'+bip.id) // v-EV: style buttons + preview; the box still saves with saveBIPField on change (unchanged)
          +'<textarea id="bip_'+key+'_'+bip.id+'" data-rt="bip" rows="'+_taRows(val,2)+'" oninput="_autoGrow(this);_rtPrev(this)" onfocus="_autoGrow(this)" placeholder="'+placeholder+'" onchange="saveBIPField(\''+bip.id+'\',\''+key+'\',this.value)">'+esc(val)+'</textarea>'+_rtPrevBox('bip_'+key+'_'+bip.id,'bip',val)+'</div>';
      }
      return _bipBlock(label,val);
    };
    const _sec=(k,label,sub,icon,col,content,alwaysShow)=>{
      if(!alwaysShow&&(!content||!content.trim()))return'';
      const key=bip.id+':'+k;
      const open=_bipSecOpen[key]!==undefined?_bipSecOpen[key]:(k==='resp');
      return '<details class="bip-sec"'+(open?' open':'')+' ontoggle="_bipSecTog(\''+key+'\',this)" style="border-left:4px solid '+col+'">'
        +'<summary><span class="det-arrow">'+ic('chevron-right',14)+'</span><span style="color:'+col+';font-weight:800;display:inline-flex;align-items:center;gap:6px">'+ic(icon,16)+' '+label+(sub?' <span class="bip-sub2">'+sub+'</span>':'')+'</span></summary>'
        +'<div class="bip-sec-body">'+content+'</div></details>';
    };
    const _blEmpty='<div class="bip-blempty">The plan will be added in the implementation phase.</div>';
    const _secC=function(c){return (!isSup&&_isBase&&!(c&&c.trim()))?_blEmpty:c;};
    const supBtns=isSup?'<div class="bip-acts no-print"><button class="btn btn-sm btn-outline" onclick="editBIP(\''+bip.id+'\')">'+ic('pencil',15)+' Edit</button> <button class="btn btn-sm btn-danger" onclick="deleteBIP(\''+bip.id+'\')" title="Delete this BIP">'+ic('trash',15)+' Delete</button></div>':'';
    const planPane='<div class="'+_pc('plan')+'" data-pane="plan">'+supBtns
      +_sec('ov','Overview','','clipboard','#234b63',ovHtml,true)
      +_sec('prev','Prevention','(Antecedent)','shield','#4f8a5b',_secC(mkSection('Environment Setup','competing','Physical arrangements, competing items, access modifications...')+mkSection('Antecedent Modification','antecedent','Environmental changes and antecedent strategies to prevent the behavior...')),isSup||_isBase)
      +_sec('teach','Teaching','(Replacement)','book','#7a56c8',_secC(mkSection('Replacement Behavior','replacement','Target replacement behavior and how to teach it (FCT, skills training, etc.)...')),isSup||_isBase)
      +_sec('resp','Response','(Consequence)','bolt','#c9473a',_secC(mkSection('Consequence Manipulation','consequence','How to respond during and after the behavior (reinforcement, extinction)...')+mkSection('Safety Plan','safety','Steps if behavior escalates or poses safety risk...')),isSup||_isBase)
      +'</div>';

    // ── Graphs pane: one canvas per measurement (ids unchanged: drawBIPChart finds them) ──
    const graphHtml=(_isBase?_blNote('<b>Baseline.</b> '+(_blS.n?_blS.n+' session'+(_blS.n>1?'s':'')+' so far, '+_bipAvgTxt(_blS)+'. ':'No data yet. ')+(isSup?'Press Implement plan when the baseline is steady.':'Keep logging as usual.')):'')+'<div class="bip-hint" style="margin-bottom:6px">Showing '+_bipCtxNm(behCtx)+' data</div>'+((bip.functions&&bip.functions.length>1)?'<div class="bip-hint" style="margin-bottom:6px">Each colored line = one behavior function (see legend).</div>':'')+allMeas.map(m=>'<div style="margin-bottom:16px">'
      +'<div style="font-size:.8rem;font-weight:700;color:'+measColors[m]+';margin-bottom:4px">'+measLabels[m]+'</div>'
      +(logs.length>=1?'<div style="height:180px"><canvas id="bxch_'+bip.id+'_'+m+'"></canvas></div>':'<p class="bip-hint">No data recorded yet.</p>')
      +'</div>').join('');
    const implBtn=!isSup?'':(_isBase?'<button class="btn btn-sm btn-impl" onclick="showBIPImplement(\''+bip.id+'\')">'+ic('player-play',15)+' Implement plan</button> '
      :(_impD?'<button class="btn btn-sm btn-outline" onclick="showBIPImplement(\''+bip.id+'\')" title="Change the date or go back to baseline">'+ic('pencil',15)+' Implemented '+esc(fmtDateShort(_impD))+' · change or undo</button> ':''));
    const grBtns=isSup?'<div class="bip-acts no-print">'+implBtn+'<button class="btn btn-sm btn-outline" onclick="markBIPBreak(\''+bip.id+'\')" title="Mark sick / absence break">'+ic('pause',15)+' Break</button> <button class="btn btn-sm btn-outline" onclick="markBIPChange(\''+bip.id+'\')" title="Mark a plan change on the graph">'+ic('pencil',15)+' Change</button></div>':'';
    const grPane='<div class="'+_pc('gr')+'" data-pane="gr">'+graphHtml+grBtns+'</div>';

    const seg='<div class="bip-seg no-print">'+[['log','Log'],['plan','Plan'],['gr','Graphs']].map(t=>'<button class="bip-seg-btn'+(t[0]===tab?' on':'')+'" data-tab="'+t[0]+'" onclick="switchBIPTab(\''+bip.id+'\',\''+t[0]+'\')">'+t[1]+'</button>').join('')+'</div>';
    const panes=logPane+planPane+grPane;
    const open=_bipOpenSel[bip.id]!==undefined?_bipOpenSel[bip.id]:(bips.length===1);
    return '<details class="card bipc '+_cxCls(behCtx)+'" id="bip_'+bip.id+'"'+(open?' open':'')+' ontoggle="_bipTog(\''+bip.id+'\',this)">'
      +'<summary><span class="det-arrow">'+ic('chevron-right',16)+'</span><h2>'+esc(bip.name)+'</h2>'+_bipPhaseTag(bip)+'<span class="bip-fns">'+fnBadges+'</span></summary>'
      +'<div class="bip-body">'+chips+seg+panes+'</div>'
      +'</details>';
  }).join('')||(isSup?'<p style="color:var(--muted)">No BIPs yet. Add one above.</p>':'<p style="color:var(--muted)">No behaviors tracked.</p>');

  return _behaviorNotesCard()+'<div class="card"><div class="bip-head"><h2>Behavior Intervention Plans</h2><div class="bip-head-b">'+addBipBtn+'</div></div>'+_ctxToggle+_bipWaitHtml()+bipCards+'</div>';
}

// ═══════════════════════════════════════════════════════
// BIP — log
// ═══════════════════════════════════════════════════════
function logBIP(bipId){
  if(!requireActiveSession())return;
  if(!DB.bips)DB.bips=[];
  const bip=DB.bips.find(b=>b.id===bipId);if(!bip)return;
  const date=getActiveState().date||_todayLocal();
  const notes=((document.getElementById('bxn_'+bipId)||{}).value||'').trim();
  const allMeas=bipMeasList(bip);
  const allFns=_bipFns(bip);
  const hasCnt=allMeas.includes('frequency')||allMeas.includes('rate'),hasRate=allMeas.includes('rate'),hasDur=allMeas.includes('duration');
  // v-DM: same order as the screen (_behSessCtx / getActiveState): a session running on this case first (also a
  // supervisor's as-therapist session), then a supervision visit. Before, a supervisor's as-therapist School Shadow
  // log took the visit's setting (none -> 'therapy'), so it was saved as 1:1 and missing from the School graph.
  const _logSetting=(()=>{
    const ss=getSessState();if(ss.started&&ss.clientId===selectedClientId)return ss.setting||'therapy';
    if(['supervisor','director'].includes(currentUser.role)){const sv=getSupState();if(sv.started&&sv.clientId===selectedClientId)return sv.setting||'therapy';}
    return 'therapy';
  })();
  // v-EW: one row per function. Read every row FIRST; a row with both boxes blank is not logged (a typed 0 is logged).
  const rows=[];
  allFns.forEach(function(fn,i){
    const k=bipId+'_'+i;
    const cntEl=document.getElementById('bxcnt_'+k),durEl=document.getElementById('bxdur_'+k);
    const cRaw=cntEl?String(cntEl.value).trim():'',dRaw=durEl?String(durEl.value).trim():'';
    if(cRaw===''&&dRaw==='')return;
    rows.push({fn:fn,cnt:Math.max(0,parseInt(cRaw)||0),dRaw:dRaw});
  });
  if(!rows.length){toast('Type a number first (type 0 if it did not happen)','error');return;}
  // Hours for a rate are checked ONCE, before anything is saved (nothing is logged if they are missing).
  let sessHrs=null,sessTimeEl=null;
  if(hasRate){
    sessTimeEl=document.getElementById('ss-time');
    // A therapist session has its hours in the top bar; a supervision visit types them in the Hours watched box.
    // (Before v-BS a visit fell back to 1 hour, so the raw count was graphed as the rate.)
    const hrsEl=sessTimeEl?null:document.getElementById('bxhrs_'+bipId);
    // v-DI: no fallback to 1 hour in a session either; the hours must be typed in the top bar.
    sessHrs=sessTimeEl?_hrsOk(sessTimeEl.value):(hrsEl?parseFloat(hrsEl.value)||0:1);
    if(sessTimeEl&&!sessHrs){_hrsNeed('ss-time','Type the session hours in the top bar first, so the rate per hour is right');return;}
    if(hrsEl&&!(sessHrs>0)){toast('Type the hours you watched, so the rate per hour is right');try{hrsEl.focus();}catch(e){}return;}
    if(hrsEl)updateSupState('bipHrs',sessHrs);
  }
  // Each filled row = one normal BIP log for that function (exactly what logging the functions one by one made before v-EW).
  // v-DY: ONE count. It is the frequency; a plan set to Rate divides the same number by the session hours. The raw count is always stored.
  // The note is saved once, on the first row.
  const entries=rows.map(function(r,j){
    const entry={id:uid(),clientId:selectedClientId,bipId,date,function:r.fn,txId:currentUser.id,txName:currentUser.name,setting:_logSetting,notes:j===0?notes:''};
    if(hasCnt)entry.count=r.cnt;
    if(hasRate)entry.rate=sessHrs>0?Math.round(r.cnt/sessHrs*10)/10:null;
    if(hasDur){
      const totalDur=_bipParseDur(r.dRaw);
      entry.duration=totalDur;
      const occurrences=entry.count||r.cnt||1;
      entry.avgDuration=totalDur>0?Math.round(totalDur/occurrences*100)/100:0;
    }
    return entry;
  });
  // v-DI: remember this session's rate logs (id -> count) so a later change of the session hours redoes their rate
  if(hasRate&&sessTimeEl){try{var _sr=getSessState();if(_sr.started&&_sr.clientId===selectedClientId){_sr.bipRate=_sr.bipRate||{};entries.forEach(function(e){if(e.rate!=null)_sr.bipRate[e.id]=e.count;});setSessState(_sr);}}catch(e){}}
  // Always save to the local draft first — data is safe even if the network fails. Each log leaves the device copy only
  // when the database confirmed THAT log (v-DK); a log not confirmed sends by itself later (_bipSendPending, js/82) and at End & Save.
  entries.forEach(function(e){DB.behaviors.push(e);saveBIPDraft(e);});
  showSaveStatus('saving');
  Promise.all(entries.map(function(entry){
    return Promise.resolve(sbUpsert('behaviors',_bipRow(entry))).then(function(r){
      if(r===null)return false;
      _bipDraftDrop(entry.id);
      return true;
    },function(){return false;});
  })).then(function(oks){
    if(oks.every(function(x){return x;})){
      showSaveStatus('saved','BIP log saved');
      if(_bipPendingCount())_bipSendPending();
    } else {
      showSaveStatus('pending','BIP log kept on this device \u2014 it sends by itself when the connection is back');
      _bipPendingNote();
    }
  });
  toast('Logged '+esc(bip.name)+' ('+entries.map(function(e){return bipFnLabel(e.function)+(e.count!=null?' '+e.count:'');}).join(', ')+')');
  render();
  requestAnimationFrame(()=>requestAnimationFrame(()=>{const _b=DB.bips.find(b=>b.id===bipId);if(_b)drawBIPChart(_b);}));
}
// Duration typed in the log form: plain minutes ("2", "1.5"), m:ss ("1:30") or seconds ("90s"). Same rules as before v-EW.
function _bipParseDur(raw){
  raw=String(raw||'').trim();
  let totalDur=0;
  if(raw){
    const _mss=raw.match(/^(\d+):(\d{1,2})$/);
    const _sec=raw.match(/^(\d+)s$/i);
    if(_mss) totalDur=parseInt(_mss[1])+(parseInt(_mss[2])/60);
    else if(_sec) totalDur=parseInt(_sec[1])/60;
    else totalDur=parseFloat(raw)||0;
  }
  return Math.round(totalDur*100)/100;
}
// v-DI: the session hours were changed while the session runs. Redo the rate (count / new hours) of every BIP
// rate log made in THIS session (logBIP keeps their ids + counts in the session state), on screen, in the
// not-yet-sent copy on this device, and in the database. A log that cannot be re-sent now is kept on this
// device and sent again at End & Save (same retry as any BIP log that failed during the session).
function _bipRow(e){return {id:e.id,client_id:e.clientId,bip_id:e.bipId,date:e.date,func:e.function,count:e.count!=null?e.count:null,duration:e.duration!=null?e.duration:null,avg_duration:e.avgDuration!=null?e.avgDuration:null,rate:e.rate!=null?e.rate:null,notes:JSON.stringify({text:e.notes||'',setting:e.setting||'therapy'}),tx_id:e.txId||null,tx_name:e.txName||null};}
function _bipRerateSession(h){
  if(!(h>0))return;
  var ss=getSessState();var m=ss.bipRate||{};var ids=Object.keys(m);if(!ids.length)return;
  var draft=getBIPDraft();var dCh=false;var changed=[];var bipIds={};
  ids.forEach(function(id){
    var r=Math.round((+m[id]||0)/h*10)/10;
    (draft.pending||[]).forEach(function(p){if(p.id===id&&p.rate!=null&&p.rate!==r){p.rate=r;p._rr=1;dCh=true;}});
    var e=(DB.behaviors||[]).find(function(x){return x.id===id;});
    if(!e||e.rate==null||e.rate===r)return;
    e.rate=r;changed.push(e);bipIds[e.bipId]=1;
  });
  if(dCh){try{localStorage.setItem(BIP_DRAFT_KEY,JSON.stringify(draft));}catch(err){console.warn('BIP draft update failed',err);}}
  if(!changed.length)return;
  showSaveStatus('saving','Updating BIP rates for the new hours...');
  Promise.all(changed.map(function(e){
    return sbUpsert('behaviors',_bipRow(e)).then(function(res){
      if(res===null){var d2=getBIPDraft();if(!(d2.pending||[]).some(function(p){return p.id===e.id;}))saveBIPDraft(Object.assign(JSON.parse(JSON.stringify(e)),{_rr:1}));return false;}
      return true;
    },function(){var d2=getBIPDraft();if(!(d2.pending||[]).some(function(p){return p.id===e.id;}))saveBIPDraft(Object.assign(JSON.parse(JSON.stringify(e)),{_rr:1}));return false;});
  })).then(function(oks){
    if(oks.every(function(x){return x;}))showSaveStatus('saved','BIP rates updated for '+h+' h');
    else showSaveStatus('pending','BIP rates kept on this device \u2014 will sync at End Session');
  });
  if(selectedTab==='behavior'){render();requestAnimationFrame(function(){requestAnimationFrame(function(){Object.keys(bipIds).forEach(function(bid){var _b=DB.bips.find(function(b){return b.id===bid;});if(_b)drawBIPChart(_b);});});});}
}

// ═══════════════════════════════════════════════════════
// BIP — save field on-the-fly (sup)
// ═══════════════════════════════════════════════════════
// v-ES: which plan text boxes a supervisor has open for editing (memory only, never saved). Closing saves first if the text changed
// and the box's own change event has not done it yet (same saveBIPField as before).
var _bipEdOpen={};
function _bipEdTog(bipId,key,open){
  var k=bipId+':'+key;
  if(!open){var el=document.getElementById('bip_'+key+'_'+bipId);var bip=DB.bips.find(function(b){return b.id===bipId;});if(el&&bip&&(bip[key]||'')!==el.value)saveBIPField(bipId,key,el.value);}
  _bipEdOpen[k]=!!open;render();
  if(open)setTimeout(function(){var el=document.getElementById('bip_'+key+'_'+bipId);if(el){el.focus();_autoGrow(el);}},60);
}
function saveBIPField(bipId,field,value){if(!requireActiveSession())return;
  const bip=DB.bips.find(b=>b.id===bipId);if(!bip)return;
  bip[field]=value;saveData();
}

// ═══════════════════════════════════════════════════════
// BIP — draw charts
// ═══════════════════════════════════════════════════════
function _bLogTs(b){var t=parseInt((''+(b.id||'')).slice(7),36);return isNaN(t)?0:t;}
function markSDChange(lid,sdid){
  if(!['supervisor','director'].includes(currentUser.role)){toast('Only supervisors can mark plan changes.');return;}
  var l=DB.lessons.find(function(x){return x.id===lid;});if(!l)return;var sd=(l.sds||[]).find(function(x){return x.id===sdid;});if(!sd)return;if(!Array.isArray(sd.modHistory))sd.modHistory=[];
  sd.modHistory.forEach(function(m){if(!m.id)m.id=uid();});
  var existing=sd.modHistory.slice().sort(function(a,b){return (''+a.date).localeCompare(''+b.date);}).map(function(m){return '<div style="display:flex;align-items:center;gap:8px;font-size:.82rem;margin-bottom:4px"><span style="flex:1">'+esc(fmtDateShort(m.date))+' — '+esc(m.label||'plan change')+'</span><button class="btn btn-xs" style="color:#a3392b;border:1px solid #e6b3aa;background:#fff" data-l="'+lid+'" data-sd="'+sdid+'" data-id="'+m.id+'" onclick="delSDChange(this)">✕</button></div>';}).join('')||'<p style="font-size:.8rem;color:var(--muted)">No plan changes marked.</p>';
  modal('<h3 style="margin-bottom:8px">Mark plan change</h3><div style="margin-bottom:10px">'+existing+'</div><div style="display:flex;gap:8px;align-items:flex-end;flex-wrap:wrap"><label style="font-size:.8rem">Date<input id="chg-date" type="date" value="'+_workDate()+'" style="display:block"></label><label style="font-size:.8rem;flex:1;min-width:160px">Label<input id="chg-label" type="text" placeholder="e.g. faded prompt, added SD-R" style="display:block;width:100%"></label></div><div style="display:flex;gap:8px;margin-top:12px;justify-content:flex-end"><button class="btn btn-primary" data-l="'+lid+'" data-sd="'+sdid+'" onclick="addSDChange(this)">Add change</button><button class="btn btn-outline" onclick="closeModal()">Close</button></div>');
}
function addSDChange(btn){
  var l=DB.lessons.find(function(x){return x.id===btn.dataset.l;});if(!l)return;var sd=(l.sds||[]).find(function(x){return x.id===btn.dataset.sd;});if(!sd)return;if(!Array.isArray(sd.modHistory))sd.modHistory=[];
  var d=(document.getElementById('chg-date')||{}).value;var lb=((document.getElementById('chg-label')||{}).value||'').trim();
  if(!d){toast('Pick a date');return;}
  sd.modHistory.push({id:uid(),kind:_workKind(),date:d,label:lb,by:currentUser.id,byName:currentUser.name});
  saveData();closeModal();render();
}
function delSDChange(btn){
  var l=DB.lessons.find(function(x){return x.id===btn.dataset.l;});if(!l)return;var sd=(l.sds||[]).find(function(x){return x.id===btn.dataset.sd;});if(!sd)return;
  sd.modHistory=(sd.modHistory||[]).filter(function(m){return m.id!==btn.dataset.id;});
  saveData();markSDChange(l.id,sd.id);
}
function markBIPChange(bipId){
  if(!['supervisor','director'].includes(currentUser.role)){toast('Only supervisors can mark plan changes.');return;}
  var bip=(DB.bips||[]).find(function(x){return x.id===bipId;});if(!bip)return;if(!Array.isArray(bip.modHistory))bip.modHistory=[];
  bip.modHistory.forEach(function(m){if(!m.id)m.id=uid();});
  var existing=bip.modHistory.slice().sort(function(a,b){return (''+a.date).localeCompare(''+b.date);}).map(function(m){return '<div style="display:flex;align-items:center;gap:8px;font-size:.82rem;margin-bottom:4px"><span style="flex:1">'+esc(fmtDateShort(m.date))+' — '+esc(m.label||'plan change')+'</span><button class="btn btn-xs" style="color:#a3392b;border:1px solid #e6b3aa;background:#fff" data-bip="'+bipId+'" data-id="'+m.id+'" onclick="delBIPChange(this)">✕</button></div>';}).join('')||'<p style="font-size:.8rem;color:var(--muted)">No plan changes marked.</p>';
  modal('<h3 style="margin-bottom:8px">Mark plan change — '+esc(bip.name)+'</h3><div style="margin-bottom:10px">'+existing+'</div><div style="display:flex;gap:8px;align-items:flex-end;flex-wrap:wrap"><label style="font-size:.8rem">Date<input id="chg-date" type="date" value="'+_workDate()+'" style="display:block"></label><label style="font-size:.8rem;flex:1;min-width:160px">Label<input id="chg-label" type="text" placeholder="e.g. changed extinction, new reinforcer" style="display:block;width:100%"></label></div><div style="display:flex;gap:8px;margin-top:12px;justify-content:flex-end"><button class="btn btn-primary" data-bip="'+bipId+'" onclick="addBIPChange(this)">Add change</button><button class="btn btn-outline" onclick="closeModal()">Close</button></div>');
}
function addBIPChange(btn){
  var bip=(DB.bips||[]).find(function(x){return x.id===btn.dataset.bip;});if(!bip)return;if(!Array.isArray(bip.modHistory))bip.modHistory=[];
  var d=(document.getElementById('chg-date')||{}).value;var lb=((document.getElementById('chg-label')||{}).value||'').trim();
  if(!d){toast('Pick a date');return;}
  bip.modHistory.push({id:uid(),kind:_workKind(),date:d,label:lb,by:currentUser.id,byName:currentUser.name});
  sbSaveBIP(bip);closeModal();render();
}
function delBIPChange(btn){
  var bip=(DB.bips||[]).find(function(x){return x.id===btn.dataset.bip;});if(!bip)return;
  bip.modHistory=(bip.modHistory||[]).filter(function(m){return m.id!==btn.dataset.id;});
  sbSaveBIP(bip);markBIPChange(bip.id);
}
function markBIPBreak(bipId){
  if(!['supervisor','director'].includes(currentUser.role)){toast('Only supervisors can mark breaks.');return;}
  var bip=(DB.bips||[]).find(function(x){return x.id===bipId;});if(!bip)return;if(!Array.isArray(bip.breaks))bip.breaks=[];
  var existing=bip.breaks.slice().sort(function(a,b){return (''+a.date).localeCompare(''+b.date);}).map(function(bk){return '<div style="display:flex;align-items:center;gap:8px;font-size:.82rem;margin-bottom:4px"><span style="flex:1">'+esc(fmtDateShort(bk.date))+' — '+esc(bk.reason||'break')+'</span><button class="btn btn-xs" style="color:#a3392b;border:1px solid #e6b3aa;background:#fff" data-bip="'+bipId+'" data-id="'+bk.id+'" onclick="delBIPBreak(this)">✕</button></div>';}).join('')||'<p style="font-size:.8rem;color:var(--muted)">No breaks marked.</p>';
  modal('<h3 style="margin-bottom:8px">Mark a break — '+esc(bip.name)+'</h3><p style="font-size:.8rem;color:var(--muted);margin-bottom:8px">Breaks the graph line where data collection paused (illness, absence). Gaps over 4 weeks break automatically.</p><div style="margin-bottom:10px">'+existing+'</div><div style="display:flex;gap:8px;align-items:flex-end;flex-wrap:wrap"><label style="font-size:.8rem">Date<input id="brk-date" type="date" value="'+_workDate()+'" style="display:block"></label><label style="font-size:.8rem">Reason<select id="brk-reason" style="display:block"><option value="sick">Sick</option><option value="away">Away</option><option value="other">Other</option></select></label><button class="btn btn-primary" data-bip="'+bipId+'" onclick="addBIPBreak(this)">Add break</button></div><div style="text-align:right;margin-top:12px"><button class="btn btn-outline" onclick="closeModal()">Close</button></div>');
}
function addBIPBreak(btn){
  var bip=(DB.bips||[]).find(function(x){return x.id===btn.dataset.bip;});if(!bip)return;if(!Array.isArray(bip.breaks))bip.breaks=[];
  var d=(document.getElementById('brk-date')||{}).value;var r=(document.getElementById('brk-reason')||{}).value||'break';
  if(!d){toast('Pick a date');return;}
  bip.breaks.push({id:uid(),date:d,reason:r});
  sbSaveBIP(bip);closeModal();render();
}
function delBIPBreak(btn){
  var bip=(DB.bips||[]).find(function(x){return x.id===btn.dataset.bip;});if(!bip)return;
  bip.breaks=(bip.breaks||[]).filter(function(x){return x.id!==btn.dataset.id;});
  sbSaveBIP(bip);markBIPBreak(bip.id);
}
// ═══════════════════════════════════════════════════════
// BIP — baseline -> Implement (v-EX, supervisor feedback 7e)
// Saved: bip.phase='baseline' on a NEW plan, and bip.impl={date,by,byName,kind,at,note?} once implemented (both inside sup_note, js/10).
// No phase and no impl (every plan made before v-EX) = implemented, no line. BIP logs are never touched.
// ═══════════════════════════════════════════════════════
function _bipIsBase(b){return !!b&&b.phase==='baseline';}
function _bipImplDate(b){return (b&&!_bipIsBase(b)&&b.impl&&b.impl.date)||'';}
// v-EY: is this log in the Intervention part? After the implemented date: yes. ON that date: only logs saved AFTER Implement was pressed
// (impl.at; the log's save time is in its id, _bLogTs), so a session logged before pressing (or earlier the same day) stays Baseline.
function _bipInterv(b,x){var d=_bipImplDate(b);if(!d||!x||!x.date)return false;if(x.date!==d)return x.date>d;var at=b.impl&&b.impl.at;return !at||_bLogTs(x)>at;}
// Baseline summary of ONE setting: the same points as the graph (one per date + therapist) before the implemented date
// (endD = the date picked in the Implement pop-up: every log up to and ON that date, they are all saved before pressing; all points while in baseline)
function _bipBaseSum(b,cx,endD){
  var ms=bipMeasList(b),meas=ms.indexOf('frequency')>=0?'frequency':ms[0],end=endD||_bipImplDate(b);
  var by={},keys=[];
  (DB.behaviors||[]).forEach(function(x){if(x.clientId!==b.clientId||x.bipId!==b.id||_ctx(x.setting)!==cx)return;if(endD?x.date>endD:(end&&_bipInterv(b,x)))return;var v=bipValForMeas(x,meas);if(v==null)return;var k=x.date+'|'+(x.txName||'');if(!by[k]){by[k]=[];keys.push(k);}by[k].push(v);});
  keys.sort();
  if(!keys.length)return {n:0,meas:meas,cx:cx};
  var vals=keys.map(function(k){var a=by[k],s=a.reduce(function(p,q){return p+q;},0);return meas==='frequency'?s:s/a.length;});
  var r1=function(v){return Math.round(v*10)/10;};
  return {n:keys.length,meas:meas,cx:cx,from:keys[0].split('|')[0],to:keys[keys.length-1].split('|')[0],avg:r1(vals.reduce(function(p,q){return p+q;},0)/vals.length),lo:r1(Math.min.apply(null,vals)),hi:r1(Math.max.apply(null,vals))};
}
function _bipAvgTxt(S){return S.meas==='rate'?('average '+S.avg+' per hour'):S.meas==='duration'?('average '+S.avg+' min'):('average '+S.avg+' per session');}
function _bipSumShort(S){return S&&S.n?(S.n+' session'+(S.n>1?'s':'')+', '+_bipAvgTxt(S)):'no data yet';}
// The text the pop-up can put in the plan's Baseline line
function _bipSumTxt(S){if(!S||!S.n)return '';var nm={frequency:'Frequency',rate:'Rate',duration:'Duration'};return nm[S.meas]+' '+_bipAvgTxt(S)+' (lowest '+S.lo+', highest '+S.hi+'), '+S.n+' session'+(S.n>1?'s':'')+' '+fmtDateShort(S.from)+(S.to!==S.from?' – '+fmtDateShort(S.to):'')+(S.cx==='shadow'?' (School Shadow)':' (1:1)');}
function _bipSumBox(S){var cn=S.cx==='shadow'?'School Shadow':'1:1';return S.n?'Baseline ('+cn+'): <b>'+S.n+' session'+(S.n>1?'s':'')+'</b> ('+esc(fmtDateShort(S.from))+(S.to!==S.from?' – '+esc(fmtDateShort(S.to)):'')+')<br>'+({frequency:'Frequency',rate:'Rate',duration:'Duration'})[S.meas]+': <b>'+_bipAvgTxt(S)+'</b> (lowest '+S.lo+', highest '+S.hi+')':'No baseline data in '+cn+' before this date.';}
function _bipSumRedo(bipId){var b=(DB.bips||[]).find(function(x){return x.id===bipId;});var el=document.getElementById('bi-sum'),d=(document.getElementById('bi-date')||{}).value||'';if(!b||!el)return;var S=_bipBaseSum(b,_currentBehCtx(),d);el.innerHTML=_bipSumBox(S);var cl=document.getElementById('bi-copyl');if(cl)cl.style.display=S.n?'flex':'none';}
function _bipPhaseTag(b){
  if(_bipIsBase(b))return '<span class="bip-phase bl">'+ic('clock',13)+' BASELINE</span>';
  var d=_bipImplDate(b);return d?'<span class="bip-phase im">'+ic('circle-check',13)+' IMPLEMENTED '+esc(fmtDateShort(d))+'</span>':'';
}
// Re-read ONE plan from the database, change it with fn, save, and only then show it (same idea as _arcLessonEdit for lessons).
// Unsaved changes of this plan on this device are sent first. Returns 'ok' | 'fail' | 'gone' (fn returned false: nothing saved).
async function _bipFreshEdit(bipId,fn){
  var b=(DB.bips||[]).find(function(x){return x.id===bipId;});if(!b)return 'gone';
  var adopt=function(srv){
    ['currentProgress'].forEach(function(k){if(srv[k]===undefined&&b[k]!==undefined)srv[k]=b[k];}); // screen-only value stays (goalValue / goalDeadline are saved in sup_note since v-FB)
    var k=DB.bips.findIndex(function(x){return x.id===srv.id;});if(k>=0)DB.bips[k]=srv;_recBaseline['bips:'+srv.id]=JSON.stringify(bipToRow(srv));
  };
  try{
    if(_recBaseline['bips:'+b.id]!==JSON.stringify(bipToRow(b))){var f=await sbSaveBIP(b);if(f===null)return 'fail';}
    var rows=await sbFetch('bips','GET',null,'select=*&id=eq.'+encodeURIComponent(b.id));
    if(!Array.isArray(rows)||rows.length!==1)return 'fail';
    var srv=rowToBIP(rows[0]);
    if(fn(srv)===false){adopt(srv);return 'gone';}
    var res=await sbSaveBIP(srv);if(res===null)return 'fail';
    adopt(srv);return 'ok';
  }catch(e){return 'fail';}
}
function showBIPImplement(bipId){
  if(!['supervisor','director'].includes(currentUser.role)){toast('Only supervisors and directors can implement a plan.');return;}
  var b=(DB.bips||[]).find(function(x){return x.id===bipId;});if(!b)return;
  var impD=_bipImplDate(b);
  var btns='<div style="display:flex;gap:8px;margin-top:16px;justify-content:flex-end;flex-wrap:wrap" id="bi-btns">';
  if(impD){
    modal('<h3 style="margin-bottom:8px">Plan implemented · '+esc(b.name)+'</h3>'
      +'<p class="bip-hint" style="font-size:.82rem;margin-bottom:6px">Implemented on '+esc(fmtDateShort(impD))+(b.impl.byName?' by '+esc(b.impl.byName):'')+'. The graph line moves if you change the date.</p>'
      +(b.impl.note?'<p style="font-size:.84rem;margin-bottom:6px"><strong>Note:</strong> '+esc(b.impl.note)+'</p>':'')
      +'<label style="font-size:.84rem">Date implemented<input id="bi-date" type="date" value="'+esc(impD)+'" style="display:block"></label>'
      +btns+'<button class="btn btn-outline" style="color:#a3392b;margin-right:auto" onclick="applyBIPImplement(\''+bipId+'\',\'back\')">'+ic('undo',15)+' Back to baseline</button>'
      +'<button class="btn btn-outline" onclick="closeModal()">Cancel</button><button class="btn btn-primary" onclick="applyBIPImplement(\''+bipId+'\',\'date\')">Save</button></div>');
    return;
  }
  if(!_bipIsBase(b))return;
  var cx=_currentBehCtx(),d0=_workDate(),S=_bipBaseSum(b,cx,d0),sum=_bipSumTxt(S),has=!!(b.baseline&&b.baseline.trim());
  modal('<h3 style="margin-bottom:8px">Implement plan · '+esc(b.name)+'</h3>'
    +'<div class="bip-blsum" id="bi-sum">'+_bipSumBox(S)+'</div>'
    +'<label style="font-size:.84rem;margin-top:10px">Date the plan starts <span class="bip-mu" style="font-weight:400">(logs already saved for this date stay in Baseline)</span><input id="bi-date" type="date" value="'+esc(d0)+'" style="display:block" onchange="_bipSumRedo(\''+bipId+'\')"></label>'
    +('<label id="bi-copyl" style="display:'+(sum?'flex':'none')+';gap:8px;align-items:flex-start;font-size:.84rem;font-weight:500;margin-top:10px"><input type="checkbox" id="bi-copy"'+(has?'':' checked')+' style="margin-top:3px"> <span>Put this summary in the plan\'s Baseline line'+(has?' <span class="bip-mu">(replaces: '+esc(b.baseline)+')</span>':'')+'</span></label>')
    +'<label style="font-size:.84rem;margin-top:10px">Note (optional)<input id="bi-note" type="text" maxlength="200" placeholder="e.g. baseline steady, starting the plan" style="display:block;width:100%"></label>'
    +btns+'<button class="btn btn-outline" onclick="closeModal()">Cancel</button><button class="btn btn-impl" onclick="applyBIPImplement(\''+bipId+'\',\'impl\')">'+ic('player-play',15)+' Implement</button></div>');
}
var _bipImplBusy=false;
// mode: 'impl' (baseline -> implemented), 'date' (change the implemented date), 'back' (implemented -> baseline). The screen changes only after the save is confirmed.
async function applyBIPImplement(bipId,mode){
  if(_bipImplBusy)return;
  if(!['supervisor','director'].includes(currentUser.role))return;
  var b=(DB.bips||[]).find(function(x){return x.id===bipId;});if(!b)return;
  var d=(document.getElementById('bi-date')||{}).value||'';
  if(mode!=='back'&&!/^\d{4}-\d{2}-\d{2}$/.test(d)){toast('Pick a date','error');return;}
  var note=((document.getElementById('bi-note')||{}).value||'').trim().slice(0,200);
  var sumTxt=(mode==='impl'&&(document.getElementById('bi-copy')||{}).checked)?_bipSumTxt(_bipBaseSum(b,_currentBehCtx(),d)):'';
  var bx=document.getElementById('bi-btns');if(bx)bx.querySelectorAll('button').forEach(function(x){x.disabled=true;});
  _bipImplBusy=true;
  var r;
  try{
    r=await _bipFreshEdit(bipId,function(srv){
      if(mode==='back'){if(srv.phase==='baseline')return false;srv.phase='baseline';srv.impl=null;return;}
      if(mode==='date'){if(srv.phase==='baseline'||!srv.impl||!srv.impl.date)return false;srv.impl=Object.assign({},srv.impl,{date:d,edBy:currentUser.id,edByName:currentUser.name,edAt:Date.now()});return;}
      if(srv.phase!=='baseline')return false;
      srv.phase='';srv.impl={date:d,by:currentUser.id,byName:currentUser.name,kind:_workKind(),at:Date.now()};if(note)srv.impl.note=note;
      if(sumTxt)srv.baseline=sumTxt;
    });
  }finally{_bipImplBusy=false;}
  if(r==='ok'){closeModal();toast(mode==='back'?'Back to baseline ✓':mode==='date'?'Date changed ✓':'Plan implemented ✓');render();return;}
  if(r==='gone'){closeModal();toast('This plan was changed on another device. Nothing was saved here, please look again.','error',5000);render();return;}
  if(bx)bx.querySelectorAll('button').forEach(function(x){x.disabled=false;});
  toast('❌ Could not save. Nothing was changed, please try again.','error',5000);
}
// Screen graph phase: ph={base:true} shades the whole graph "Baseline"; ph={idx,n,label} draws the green line before column idx,
// shades the baseline part and writes "Baseline" / "Intervention" above. null = nothing (plans made before v-EX).
function _makePhasePlugin(pid,ph){
  return {id:pid,ph:ph,beforeDatasetsDraw:function(chart){
    if(!ph)return;var c2=chart.ctx,a=chart.chartArea,xA=chart.scales.x;
    var lx=ph.base?a.right:_phaseX(xA,a,ph);
    c2.save();c2.fillStyle='rgba(185,178,162,.16)';c2.fillRect(a.left,a.top,lx-a.left,a.bottom-a.top);c2.restore();
  },afterDraw:function(chart){
    if(!ph)return;var c2=chart.ctx,a=chart.chartArea,xA=chart.scales.x;
    c2.save();c2.font='bold 10px sans-serif';c2.textAlign='center';c2.textBaseline='top';
    if(ph.base){c2.fillStyle='#5d6470';c2.fillText('Baseline',(a.left+a.right)/2,a.top+3);c2.restore();return;}
    var lx=_phaseX(xA,a,ph);
    if(lx-a.left>50){c2.fillStyle='#5d6470';c2.fillText('Baseline',(a.left+lx)/2,a.top+3);}
    if(a.right-lx>60){c2.fillStyle='#2f6b2c';c2.fillText('Intervention',(lx+a.right)/2,a.top+3);}
    c2.strokeStyle='#2f6b2c';c2.lineWidth=2;c2.setLineDash([6,4]);
    c2.beginPath();c2.moveTo(lx,a.top);c2.lineTo(lx,a.bottom);c2.stroke();c2.setLineDash([]);
    c2.font='9px sans-serif';c2.textBaseline='top';c2.fillStyle='#2f6b2c';
    var tw=c2.measureText(ph.label).width;
    if(lx+4+tw<=a.right){c2.textAlign='left';c2.fillText(ph.label,lx+4,a.top+16);}else{c2.textAlign='right';c2.fillText(ph.label,lx-4,a.top+16);}
    c2.restore();
  }};
}
function _phaseX(xA,a,ph){
  var n=xA.ticks.length;if(!n)return a.right;
  if(ph.idx>=n){var last=xA.getPixelForTick(n-1),step=n>1?last-xA.getPixelForTick(n-2):(a.right-a.left);return Math.min(last+step/2,a.right-1);}
  return (xA.getPixelForTick(ph.idx-1)+xA.getPixelForTick(ph.idx))/2;
}
function _makeBreakPlugin(pid,breaks){
  return {id:pid,afterDraw:function(chart){
    if(!breaks||!breaks.length)return;
    var c2=chart.ctx,xA=chart.scales.x,yA=chart.scales.y;
    breaks.forEach(function(bk){
      if(bk.idx>=xA.ticks.length)return;
      var x=xA.getPixelForTick(bk.idx);
      c2.save();
      c2.strokeStyle='#9aa3ad';c2.lineWidth=2;c2.setLineDash([2,3]);
      c2.beginPath();c2.moveTo(x,yA.top);c2.lineTo(x,yA.bottom);c2.stroke();
      c2.restore();
    });
  }};
}
function drawBIPChart(bip,_cxOv,_idSfx){
  const allMeas=bipMeasList(bip);
  const allFns=Array.isArray(bip.functions)&&bip.functions.length?bip.functions:['unknown'];
  const _chartCtx=_cxOv||_currentBehCtx();
  const logs=DB.behaviors.filter(b=>b.clientId===selectedClientId&&b.bipId===bip.id&&_ctx(b.setting)===_chartCtx&&(!graphMonth||b.date.slice(0,7)===graphMonth)).sort((a,b)=>a.date.localeCompare(b.date)||_bLogTs(a)-_bLogTs(b));
  if(logs.length<1)return;
  // group logs into unique sessions (date + therapist) so each function aligns on the same x
  const _sessKeys=[];const _sessMeta={};
  const _impD=_bipImplDate(bip),_isBl=_bipIsBase(bip);
  const _sKey=function(b){return b.date+'|'+(b.txName||'')+(_impD?(_bipInterv(bip,b)?'|i':'|b'):'');}; // v-EY: same day, before / after Implement = two points
  logs.forEach(function(b){var k=_sKey(b);if(!_sessMeta[k]){_sessMeta[k]={date:b.date,tx:b.txName||'',iv:_impD?_bipInterv(bip,b):false};_sessKeys.push(k);}});
  const _logDates=_sessKeys.map(function(k){return _sessMeta[k].date;});
  const _daysBetween=function(d1,d2){return Math.round((new Date(d2+'T00:00')-new Date(d1+'T00:00'))/86400000);};
  var _events=_sessKeys.map(function(k){return {type:'session',key:k,date:_sessMeta[k].date};});
  (Array.isArray(bip.breaks)?bip.breaks:[]).forEach(function(bk){if(bk.date)_events.push({type:'break',date:bk.date,label:bk.reason||'break',manual:true});});
  _brkList().forEach(function(bk){if(_logDates.length&&bk.date>_logDates[0]&&bk.date<=_logDates[_logDates.length-1])_events.push({type:'break',date:bk.date,label:_brkTxt(bk),manual:true});}); // v-CZ client-level breaks
  _events.sort(function(a,b){if(a.date!==b.date)return a.date<b.date?-1:1;return (a.type==='break'?0:1)-(b.type==='break'?0:1);});
  var _cols=[];
  _events.forEach(function(ev){
    if(ev.type==='session'){
      var prev=_cols[_cols.length-1];
      if(prev&&prev.type==='session'){var gap=_daysBetween(prev.date,ev.date);if(gap>28)_cols.push({type:'break',label:Math.round(gap/7)+'w',auto:true});}
      _cols.push(ev);
    }else{_cols.push(ev);}
  });
  var _breakIdx=[];_cols.forEach(function(c,i){if(c.type==='break')_breakIdx.push(i);});
  var _breakCells=_breakIdx.map(function(i){return {idx:i};});
  // The line must stop at a break. Chart.js treats the empty break column as a segment end-point (spanGaps), so include the ends (v-BP fix).
  var _spansBreak=function(a,b){var lo=Math.min(a,b),hi=Math.max(a,b);for(var i=0;i<_breakIdx.length;i++){if(_breakIdx[i]>=lo&&_breakIdx[i]<=hi)return true;}return false;};
  const bipModLines=((bip.modHistory)||[]).map(function(m){
    if(!m.date)return null;
    var ci=-1;for(var i=0;i<_cols.length;i++){if(_cols[i].type==='session'&&_cols[i].date>=m.date){ci=i;break;}}
    return ci>=0?{idx:ci,label:m.label}:null;
  }).filter(Boolean).filter(function(v,i,a){return a.findIndex(function(x){return x.idx===v.idx;})===i;});
  const bipModPlugin=_makeModPlugin('bipMod',bipModLines);
  const bipBreakPlugin=_makeBreakPlugin('bipBreak',_breakCells);
  // v-EX: Baseline -> Implement. _phIdx = first column on / after the implemented date (= number of columns when it is after the last point).
  var _phIdx=-1;
  if(_impD){for(var _pi=0;_pi<_cols.length;_pi++){if(_cols[_pi].type==='session'&&_sessMeta[_cols[_pi].key].iv){_phIdx=_pi;break;}}if(_phIdx<0)_phIdx=_cols.length;}
  const _spansPh=function(a,b){return _phIdx>0&&_phIdx<_cols.length&&Math.min(a,b)<_phIdx&&Math.max(a,b)>=_phIdx;};
  const bipPhasePlugin=_makePhasePlugin('bipPhase',_isBl?{base:true}:(_phIdx>0?{idx:_phIdx,n:_cols.length,label:'Plan implemented '+fmtDateShort(_impD)}:null));
  const measLabels={frequency:'Frequency (count)',duration:'Avg Duration (min)',rate:'Rate (per hr)'};
  const measColors={frequency:'#d84a3a',duration:'#1f8ec4',rate:'#c98a12'};
  const measYLabels={frequency:'Count',duration:'Avg Duration (min)',rate:'Rate/hr'};

  allMeas.forEach(meas=>{
    const canvas=document.getElementById('bxch_'+bip.id+'_'+meas+(_idSfx||''));
    if(!canvas)return;
    const wrap=canvas.parentElement;
    let _bw=0;let _bel=wrap;while(_bel&&_bw<10){_bw=_bel.offsetWidth;_bel=_bel.parentElement;}
    canvas.width=_bw||document.getElementById('app').offsetWidth||400;
    canvas.height=180;
    const existing=Chart.getChart(canvas);if(existing)existing.destroy();

    // x-axis = unique sessions; each function plotted at the same x for the same session
    const labels=_cols.map(function(c){return c.type==='break'?('⟋ '+(c.label||'break')):(fmtDateShort(c.date)+'\n'+((_sessMeta[c.key]&&_sessMeta[c.key].tx)?_sessMeta[c.key].tx.split(' ')[0]:''));});
    const _agg=function(arr){if(!arr||!arr.length)return null;var sum=arr.reduce(function(a,x){return a+x;},0);return meas==='frequency'?sum:sum/arr.length;};
    const datasets=allFns.map(function(fn,fi){
      const color=bipFnColor(fn);
      const fData=_cols.map(function(c){
        if(c.type!=='session')return null;
        var vals=logs.filter(function(b){return _sKey(b)===c.key&&(b.function===fn||(allFns.length===1&&!b.function));}).map(function(b){return bipValForMeas(b,meas);}).filter(function(v){return v!=null;});
        return _agg(vals);
      });
      return{label:bipFnLabel(fn),data:fData,borderColor:color,backgroundColor:'transparent',tension:0,fill:false,pointRadius:4,borderWidth:2,borderDash:fi===0?[]:(fi===1?[6,4]:[2,3]),spanGaps:true,segment:{borderColor:function(ctx){return (_spansBreak(ctx.p0DataIndex,ctx.p1DataIndex)||_spansPh(ctx.p0DataIndex,ctx.p1DataIndex))?'rgba(0,0,0,0)':color;}}};
    });

    // goal line
    if(bip.goalValue!=null){
      datasets.push({label:'Goal',data:labels.map(()=>parseFloat(bip.goalValue)),borderColor:'#4fa14a',borderDash:[4,4],pointRadius:0,fill:false,borderWidth:1.5,spanGaps:true});
    }

    const yLabel=measYLabels[meas]||meas;
    _chWin(canvas,labels.length); // v-ES: newest 15 in view, scroll back for older
    new Chart(canvas,{type:'line',data:{labels,datasets},plugins:[bipModPlugin,bipBreakPlugin,bipPhasePlugin],options:{responsive:true,maintainAspectRatio:false,layout:{padding:{top:16}},
      plugins:{legend:{display:allFns.length>1||bip.goalValue!=null,align:labels.length>_CH_WIN?'end':'center',labels:{boxWidth:12,font:{size:10}}},
        tooltip:{callbacks:{title:ctx=>ctx[0].label}}},
      scales:{y:{beginAtZero:true,grace:'8%',title:{display:true,text:yLabel,font:{size:10}}},
        x:{ticks:{font:{size:9},maxRotation:45,minRotation:30}}}}});
  });
}

// ═══════════════════════════════════════════════════════
// BIP — add / edit modals
// ═══════════════════════════════════════════════════════
function copyBIPToSchool(bipId){if(!requireActiveSession())return;
  const src=DB.bips.find(b=>b.id===bipId);if(!src)return;
  const copy=JSON.parse(JSON.stringify(src));
  copy.id=uid();
  copy.setting='school';
  copy.createdDate=_todayLocal();
  if(!DB.bips)DB.bips=[];
  DB.bips.push(copy);
  saveData();
  toast('Copied to School BIP ✓ — switch to School session to view and edit it.');
}
function showAddBIP(){if(!requireActiveSession())return;
  const _addCtx=_currentBehCtx();
  const fnChecks=BIP_FUNCTIONS.map(f=>'<label style="font-weight:400;display:flex;align-items:center;gap:4px"><input type="checkbox" id="nb-fn-'+f.id+'" value="'+f.id+'"> '+f.label+'</label>').join('');
  modal('<h3 style="margin-bottom:14px">Add Behavior (BIP)</h3>'
    +'<label>Behavior name<input id="nb-n" type="text" placeholder="e.g. Tantrum"></label>'
    +'<label style="margin-top:10px">Operational Definition'+_rtBar('nb-d')+'<textarea id="nb-d" data-rt="bip" rows="4" oninput="_autoGrow(this);_rtPrev(this)" placeholder="Define topography, onset/offset, separation rule..."></textarea></label>'+_rtPrevBox('nb-d','bip','')
    +'<div style="margin-top:10px"><label style="font-weight:600;font-size:.85rem">Functions (select all that apply)</label>'
    +'<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:6px">'+fnChecks+'</div></div>'
    +'<div style="margin-top:10px"><label style="font-weight:600;font-size:.85rem">Measurement (select all that apply)</label>'
    +'<div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:6px">'
    +'<label style="font-weight:400;display:flex;align-items:center;gap:4px"><input type="checkbox" id="nb-mfreq" value="frequency"> Frequency (count)</label>'
    +'<label style="font-weight:400;display:flex;align-items:center;gap:4px"><input type="checkbox" id="nb-mdur" value="duration"> Duration (min)</label>'
    +'<label style="font-weight:400;display:flex;align-items:center;gap:4px"><input type="checkbox" id="nb-mrate" value="rate"> Rate (per hr)</label>'
    +'</div></div>'
    +'<div style="display:flex;gap:10px;margin-top:10px">'
    +'<label style="flex:1">Goal<input id="nb-goal" type="text" placeholder="e.g. ≤1/hr, <5 min duration"></label>'
    +'<label style="flex:0 0 130px">Goal Deadline<input id="nb-gdate" type="date"></label>'
    +'</div>'
    +'<label style="margin-top:8px">Baseline<input id="nb-base" type="text" placeholder="e.g. 3/hr, 10 min avg"></label>'
    +'<label style="margin-top:8px">Goal value (for graph line, numeric)<input id="nb-gval" type="number" step="0.1" placeholder="e.g. 1"></label>'
    +'<label style="margin-top:8px;font-weight:600;font-size:.85rem">Appears in</label><div style="display:flex;gap:16px;margin-top:6px"><label style="font-weight:400;display:flex;align-items:center;gap:5px"><input type="checkbox" id="nb-ctx-1" '+(_addCtx!=='shadow'?'checked':'')+'> '+_icSetting(false,14)+' 1:1</label><label style="font-weight:400;display:flex;align-items:center;gap:5px"><input type="checkbox" id="nb-ctx-s" '+(_addCtx==='shadow'?'checked':'')+'> '+_icSetting(true,14)+' School Shadow</label></div>'
    +_bipStartHtml()
    +'<div style="display:flex;gap:8px;margin-top:16px"><button class="btn btn-green" onclick="saveBIP()">Save</button><button class="btn btn-outline" onclick="closeModal()">Cancel</button></div>',{tall:true});
}

// v-FA: how a NEW plan starts (Add BIP pop-up, supervisors / directors only, the same people who press Implement plan).
// 'Collect baseline' (default) = phase:'baseline' as since v-EX. 'Start plan now' = saved already implemented:
// impl={date,by,byName,kind,start:'now',made} with NO impl.at, so every log on that date counts as plan (no Baseline part).
function _bipStartHtml(){
  if(!['supervisor','director'].includes(currentUser.role))return '';
  var rb='font-weight:400;display:flex;align-items:flex-start;gap:6px;font-size:.86rem';
  return '<div style="margin-top:12px"><label style="font-weight:600;font-size:.85rem">How does this plan start?</label>'
    +'<div style="display:flex;flex-direction:column;gap:6px;margin-top:6px">'
    +'<label style="'+rb+'"><input type="radio" name="nb-start" id="nb-start-bl" value="baseline" checked onchange="_bipStartTog()" style="margin-top:3px"> <span><b>Collect baseline</b> <span class="bip-hint">(starts in Baseline; press Implement plan later)</span></span></label>'
    +'<label style="'+rb+'"><input type="radio" name="nb-start" id="nb-start-now" value="now" onchange="_bipStartTog()" style="margin-top:3px"> <span><b>Start plan now</b> <span class="bip-hint">(saved as implemented; no Baseline part)</span></span></label>'
    +'</div><label id="nb-impl-l" style="display:none;font-size:.84rem;margin-top:8px">Date the plan starts<input id="nb-impl-d" type="date" value="'+esc(_workDate())+'" style="display:block"></label></div>';
}
function _bipStartTog(){var n=document.getElementById('nb-start-now'),l=document.getElementById('nb-impl-l');if(l)l.style.display=(n&&n.checked)?'block':'none';}

function saveBIP(){if(!requireActiveSession())return;
  if(!DB.bips)DB.bips=[];
  const name=document.getElementById('nb-n').value.trim();if(!name){toast('Name required','error');return;}
  // v-FA: Start plan now (only supervisors / directors see the choice; checked again here)
  const _stNow=['supervisor','director'].includes(currentUser.role)&&!!(document.getElementById('nb-start-now')||{}).checked;
  const _stD=_stNow?((document.getElementById('nb-impl-d')||{}).value||''):'';
  if(_stNow&&!/^\d{4}-\d{2}-\d{2}$/.test(_stD)){toast('Pick the date the plan starts','error');return;}
  const measIdMap={frequency:'nb-mfreq',duration:'nb-mdur',rate:'nb-mrate'};
  const measurements=['frequency','duration','rate'].filter(m=>{const el=document.getElementById(measIdMap[m]);return el&&el.checked;});
  if(!measurements.length){toast('Select at least one measurement','error');return;}
  const functions=BIP_FUNCTIONS.map(f=>f.id).filter(id=>{const el=document.getElementById('nb-fn-'+id);return el&&el.checked;});
  const gvalEl=document.getElementById('nb-gval');
  DB.bips.push({
    id:uid(),clientId:selectedClientId,
    name,
    description:document.getElementById('nb-d').value.trim(),
    measurements,measurement:measurements[0],
    functions:functions.length?functions:['unknown'],
    goal:document.getElementById('nb-goal').value.trim(),
    goalDeadline:document.getElementById('nb-gdate').value||'',
    goalValue:gvalEl&&gvalEl.value?parseFloat(gvalEl.value):null,
    baseline:document.getElementById('nb-base').value.trim(),
    createdDate:_todayLocal(),
    setting:'therapy',
    phase:_stNow?'':'baseline', // v-EX: a new plan starts in Baseline; Implement plan (Graphs tab) starts it. v-FA: unless Start plan now
    ...(_stNow?{impl:{date:_stD,by:currentUser.id,byName:currentUser.name,kind:_workKind(),start:'now',made:Date.now()}}:{}),
    appearsIn:(function(){var a=[];if((document.getElementById('nb-ctx-1')||{}).checked)a.push('1:1');if((document.getElementById('nb-ctx-s')||{}).checked)a.push('shadow');return a.length?a:['1:1'];})()
  });
  saveData();render();closeModal();
  if(_stNow)toast('Plan saved as implemented from '+fmtDateShort(_stD)+' ✓');
}

function editBIP(bipId){if(!requireActiveSession())return;
  const bip=DB.bips.find(b=>b.id===bipId);if(!bip)return;
  const _ecx=_bipCtxList(bip);
  const fns=bip.functions||['unknown'];
  const meas=bipMeasList(bip);
  const fnChecks=BIP_FUNCTIONS.map(f=>'<label style="font-weight:400;display:flex;align-items:center;gap:4px"><input type="checkbox" id="eb-fn-'+f.id+'" value="'+f.id+'"'+(fns.includes(f.id)?' checked':'')+'>'+f.label+'</label>').join('');
  modal('<h3 style="margin-bottom:14px">Edit BIP — '+esc(bip.name)+'</h3>'
    +'<label>Behavior name<input id="eb-n" type="text" value="'+esc(bip.name)+'"></label>'
    +'<label style="margin-top:10px">Operational Definition'+_rtBar('eb-d')+'<textarea id="eb-d" data-rt="bip" rows="'+_taRows(bip.description,4)+'" oninput="_autoGrow(this);_rtPrev(this)" onfocus="_autoGrow(this)">'+esc(bip.description||'')+'</textarea></label>'+_rtPrevBox('eb-d','bip',bip.description||'')
    +'<div style="margin-top:10px"><label style="font-weight:600;font-size:.85rem">Functions</label>'
    +'<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:6px">'+fnChecks+'</div></div>'
    +'<div style="margin-top:10px"><label style="font-weight:600;font-size:.85rem">Measurement</label>'
    +'<div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:6px">'
    +'<label style="font-weight:400;display:flex;align-items:center;gap:4px"><input type="checkbox" id="eb-mfreq"'+(meas.includes('frequency')?' checked':'')+'>  Frequency</label>'
    +'<label style="font-weight:400;display:flex;align-items:center;gap:4px"><input type="checkbox" id="eb-mdur"'+(meas.includes('duration')?' checked':'')+'>  Duration</label>'
    +'<label style="font-weight:400;display:flex;align-items:center;gap:4px"><input type="checkbox" id="eb-mrate"'+(meas.includes('rate')?' checked':'')+'>  Rate</label>'
    +'</div></div>'
    +'<div style="display:flex;gap:10px;margin-top:10px">'
    +'<label style="flex:1">Goal<input id="eb-goal" type="text" value="'+esc(bip.goal||'')+'"></label>'
    +'<label style="flex:0 0 130px">Deadline<input id="eb-gdate" type="date" value="'+(bip.goalDeadline||'')+'"></label>'
    +'</div>'
    +'<label style="margin-top:8px">Baseline<input id="eb-base" type="text" value="'+esc(bip.baseline||'')+'"></label>'
    +'<label style="margin-top:8px">Goal value (numeric, for graph line)<input id="eb-gval" type="number" step="0.1" value="'+(bip.goalValue!=null?bip.goalValue:'')+'"></label>'
    +'<label style="margin-top:8px;font-weight:600;font-size:.85rem">Appears in</label><div style="display:flex;gap:16px;margin-top:6px"><label style="font-weight:400;display:flex;align-items:center;gap:5px"><input type="checkbox" id="eb-ctx-1" onchange="_bipCtxWarn(\''+bipId+'\')" '+(_ecx.indexOf('1:1')>=0?'checked':'')+'> '+_icSetting(false,14)+' 1:1</label><label style="font-weight:400;display:flex;align-items:center;gap:5px"><input type="checkbox" id="eb-ctx-s" onchange="_bipCtxWarn(\''+bipId+'\')" '+(_ecx.indexOf('shadow')>=0?'checked':'')+'> '+_icSetting(true,14)+' School Shadow</label></div><div id="eb-ctx-warn"></div>'
    +'<div style="display:flex;gap:8px;margin-top:16px"><button class="btn btn-green" onclick="saveEditBIP(\''+bipId+'\')">Save</button><button class="btn btn-outline" onclick="closeModal()">Cancel</button></div>',{tall:true});
}

// v-DN: un-ticking 1:1 or School Shadow on a plan that already has logs of that setting hides those logs from every
// graph (they stay saved). Warn while ticking, and ask once more on Save. Look only: never changes or moves logs.
function _bipCtxNew(){var a=[];if((document.getElementById('eb-ctx-1')||{}).checked)a.push('1:1');if((document.getElementById('eb-ctx-s')||{}).checked)a.push('shadow');return a.length?a:['1:1'];}
function _bipCtxHidden(bipId,list){var by={'1:1':0,shadow:0};(DB.behaviors||[]).forEach(function(b){if(b.bipId===bipId&&list.indexOf(_ctx(b.setting))<0)by[_ctx(b.setting)]++;});return by;}
function _bipCtxWarnTxt(by){var p=[];if(by['1:1'])p.push(by['1:1']+' 1:1 log'+(by['1:1']>1?'s':''));if(by.shadow)p.push(by.shadow+' School log'+(by.shadow>1?'s':''));return p.length?('⚠ '+p.join(' and ')+' of this plan will stop showing on every graph. They stay saved, but nobody will see them. Tick the setting again to keep them visible.'):'';}
function _bipCtxWarn(bipId,ask){
  var el=document.getElementById('eb-ctx-warn');if(!el)return 0;
  var list=_bipCtxNew(),by=_bipCtxHidden(bipId,list),t=_bipCtxWarnTxt(by),n=by['1:1']+by.shadow;
  el.innerHTML=n?('<div style="margin-top:8px;background:#fdeae4;border:1px solid #f0b8aa;border-left:3px solid #d84a3a;border-radius:6px;padding:7px 10px;font-size:.8rem;color:#8a3a2e">'+esc(t)
    +(ask?'<div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap"><button type="button" class="btn btn-sm btn-outline" onclick="window._ebCtxOk=\''+bipId+':'+list.join(',')+'\';saveEditBIP(\''+bipId+'\')">Save anyway</button></div>':'')+'</div>'):'';
  return n;
}
function saveEditBIP(bipId){if(!requireActiveSession())return;
  const bip=DB.bips.find(b=>b.id===bipId);if(!bip)return;
  // v-DN: ask once more before a change of the ticks hides saved logs (see _bipCtxWarn)
  if(document.getElementById('eb-ctx-warn')){var _ckList=_bipCtxNew();if(window._ebCtxOk!==bipId+':'+_ckList.join(',')&&_bipCtxWarn(bipId,true)>0){try{document.getElementById('eb-ctx-warn').scrollIntoView({block:'nearest'});}catch(e){}return;}}
  window._ebCtxOk=null;
  const _beforeBIP=JSON.stringify({name:bip.name,description:bip.description||'',measurements:bip.measurements||[],functions:bip.functions||[],goal:bip.goal||'',goalDeadline:bip.goalDeadline||'',goalValue:(bip.goalValue==null?null:bip.goalValue),baseline:bip.baseline||''});
  bip.name=document.getElementById('eb-n').value.trim()||bip.name;
  bip.description=document.getElementById('eb-d').value.trim();
  const eMeasIdMap={frequency:'eb-mfreq',duration:'eb-mdur',rate:'eb-mrate'};
  const newMeas=['frequency','duration','rate'].filter(m=>{const el=document.getElementById(eMeasIdMap[m]);return el&&el.checked;});
  if(newMeas.length){bip.measurements=newMeas;bip.measurement=newMeas[0];}
  const newFns=BIP_FUNCTIONS.map(f=>f.id).filter(id=>{const el=document.getElementById('eb-fn-'+id);return el&&el.checked;});
  if(newFns.length)bip.functions=newFns;
  bip.goal=document.getElementById('eb-goal').value.trim();
  bip.goalDeadline=document.getElementById('eb-gdate').value||'';
  const gvalEl=document.getElementById('eb-gval');
  bip.goalValue=gvalEl&&gvalEl.value!==''?parseFloat(gvalEl.value):null;
  bip.baseline=document.getElementById('eb-base').value.trim();
  var _eai=[];if((document.getElementById('eb-ctx-1')||{}).checked)_eai.push('1:1');if((document.getElementById('eb-ctx-s')||{}).checked)_eai.push('shadow');bip.appearsIn=_eai.length?_eai:['1:1'];
  /* plan-change is now manual (markBIPChange) */
  saveData();render();closeModal();
}

function deleteBIP(bipId){
  modal('<div style="text-align:center;padding:10px"><div style="font-size:2rem;margin-bottom:8px">⚠️</div><h3 style="margin-bottom:8px">Delete BIP?</h3><p style="color:var(--muted);margin-bottom:16px">This deletes the BIP and all logged data. Cannot be undone.</p><div style="display:flex;gap:8px;justify-content:center"><button class="btn btn-danger" onclick="closeModal();_doDeleteBIP(\''+bipId+'\')">Delete</button><button class="btn btn-outline" onclick="closeModal()">Cancel</button></div></div>');
  return;
}
async function _doDeleteBIP(bipId){if(!requireActiveSession())return;
  if(!DB.bips)DB.bips=[];
  // v-CI: the database must confirm the BIP is gone BEFORE anything changes on screen
  const logsToDelete=(DB.behaviors||[]).filter(b=>b.bipId===bipId);
  if(!(await _sbDel('bips',bipId))){toast('⚠ Could not delete this BIP. Nothing was changed — please check your connection and try again.','error',6000);return;}
  const _rl=await Promise.all(logsToDelete.map(b=>_sbDel('behaviors',b.id)));
  const _gone={};let _left=0;
  logsToDelete.forEach(function(b,i){if(_rl[i])_gone[b.id]=1;else _left++;});
  DB.bips=DB.bips.filter(b=>b.id!==bipId);
  DB.behaviors=(DB.behaviors||[]).filter(b=>!(b.bipId===bipId&&_gone[b.id]));
  if(_left)toast('⚠ BIP deleted, but '+_left+' of its log entries could not be removed and remain saved. Please tell your supervisor.','error',9000);
  else toast('BIP deleted ✓');
  render();
}

