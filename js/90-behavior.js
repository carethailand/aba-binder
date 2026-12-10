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
// BIP — tab switching
// ═══════════════════════════════════════════════════════
function switchBIPTab(bipId,tab){
  const card=document.getElementById('bip_'+bipId);
  if(!card)return;
  card.querySelectorAll('.bip-tab-btn').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));
  card.querySelectorAll('.bip-tab-pane').forEach(p=>p.classList.toggle('hidden',p.dataset.pane!==tab));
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
function renderBehaviorTab(){
  if(!DB.bips)DB.bips=[];
  // TX must have session started to log BIP data
  const _isTX=currentUser&&['junior','senior'].includes(currentUser.role);
  const _ss=getSessState();
  const _sessStarted=_ss&&_ss.started&&_ss.clientId===selectedClientId;
  
  const behCtx=_currentBehCtx();
  const _bhSessCtx=_behSessCtx();
  const _canLog=(_bhSessCtx!=null)&&(_bhSessCtx===behCtx);
  // Viewing one setting during a session in the other: a log would land on the other graph, so offer a switch instead (v-BR)
  const _ctxNm=function(c){return c==='shadow'?'🏫 School Shadow':'🧩 1:1';};
  const _switchMsg=(_bhSessCtx!=null&&_bhSessCtx!==behCtx)?'<div class="no-print" style="font-size:.8rem;color:#6b4e0c;background:#fdf6e3;border:1px solid #f0dca8;border-radius:8px;padding:10px;margin-bottom:12px;line-height:1.5">You are looking at the <strong>'+_ctxNm(behCtx)+'</strong> graph, but this is a <strong>'+_ctxNm(_bhSessCtx)+'</strong> session. <button class="btn btn-xs btn-primary" style="margin-left:4px" onclick="_setBehCtx(\''+_bhSessCtx+'\')">Switch to '+_ctxNm(_bhSessCtx)+' to log</button></div>':'';
  const _ctxToggle='<div style="display:inline-flex;border:1px solid var(--border);border-radius:8px;overflow:hidden;margin-right:8px">'
    +'<button class="btn btn-xs no-print" style="border:none;border-radius:0;'+(behCtx==='1:1'?'background:#1f8ec4;color:#fff':'background:#fff;color:#234b63')+'" onclick="_setBehCtx(\'1:1\')">🧩 1:1</button>'
    +'<button class="btn btn-xs no-print" style="border:none;border-radius:0;'+(behCtx==='shadow'?'background:#c98a12;color:#fff':'background:#fff;color:#8a6410')+'" onclick="_setBehCtx(\'shadow\')">🏫 School Shadow</button></div>';
  const bips=DB.bips.filter(b=>b.clientId===selectedClientId&&bipAppears(b,behCtx));
  const today=_todayLocal();
  const addBipBtn='<button class="btn btn-outline btn-sm no-print" onclick="openPrintBIP()">🖨 Print BIP</button>'+(['supervisor','director'].includes(currentUser.role)?' <button class="btn btn-green btn-sm no-print" onclick="showAddBIP()">+ Add BIP</button>':'');
  const measLabels={frequency:'Frequency (count)',duration:'Avg Duration (min)',rate:'Rate (per hr)'};
  const measColors={frequency:'#d84a3a',duration:'#1f8ec4',rate:'#c98a12'};
  const measYLabels={frequency:'Count',duration:'Avg Duration (min)',rate:'Rate/hr'};

  const bipCards=bips.map(bip=>{
    const allMeas=bipMeasList(bip);
    const allFns=Array.isArray(bip.functions)&&bip.functions.length?bip.functions:['unknown'];
    const logs=DB.behaviors.filter(b=>b.clientId===selectedClientId&&b.bipId===bip.id&&_ctx(b.setting)===behCtx&&(!graphMonth||b.date.slice(0,7)===graphMonth)).sort((a,b)=>a.date.localeCompare(b.date));
    const _isSup2=['supervisor','director'].includes(currentUser.role);
    const _copySchBtn='';
    const editBipBtn=_isSup2?'<button class="btn btn-xs btn-outline no-print" onclick="event.stopPropagation();editBIP(\''+bip.id+'\')">✏ Edit</button> <button class="btn btn-xs btn-danger no-print" onclick="event.stopPropagation();deleteBIP(\''+bip.id+'\')">✕</button> <button class="btn btn-xs btn-outline no-print" onclick="event.stopPropagation();markBIPBreak(\''+bip.id+'\')" title="Mark sick / absence break">⟋ Break</button> <button class="btn btn-xs btn-outline no-print" onclick="event.stopPropagation();markBIPChange(\''+bip.id+'\')" title="Mark a plan change on the graph">✎ Change</button> '+_copySchBtn:'';
    const fnBadges=allFns.map(f=>'<span style="background:'+bipFnColor(f)+'22;color:'+bipFnColor(f)+';border:1px solid '+bipFnColor(f)+'44;border-radius:4px;padding:1px 7px;font-size:.74rem;font-weight:600">'+bipFnLabel(f)+'</span>').join(' ');
    const bipSettingBadge=_bipCtxList(bip).map(function(cx){return cx==='shadow'?'<span style="background:#fbeecb;color:#8a6410;border-radius:4px;padding:1px 7px;font-size:.72rem;font-weight:600">🏫 Shadow</span>':'<span style="background:#e2f0f7;color:#234b63;border-radius:4px;padding:1px 7px;font-size:.72rem;font-weight:600">🧩 1:1</span>';}).join(' ');
    const lastEntry=logs.length?logs[logs.length-1]:null;
    const lastBadges=lastEntry?allMeas.map(m=>{const v=bipValForMeas(lastEntry,m);return v!=null?'<span class="badge badge-gray" style="font-size:.72rem">'+measLabels[m].split(' ')[0]+': '+bipVal(lastEntry,m)+'</span>':''}).join(' '):'';

    // ── Tab 1: Overview ──
    const goalLine=bip.goal?'<div style="margin-top:6px;font-size:.82rem"><strong>Goal:</strong> '+esc(bip.goal)+(bip.goalDeadline?' <span style="color:var(--muted)">by '+bip.goalDeadline+'</span>':'')+'</div>':'';
    const baselineLine=bip.baseline?'<div style="font-size:.82rem;margin-top:4px"><strong>Baseline:</strong> '+esc(bip.baseline)+'</div>':'';
    const progressLine=bip.currentProgress?'<div style="font-size:.82rem;margin-top:4px"><strong>Current:</strong> '+esc(bip.currentProgress)+'</div>':'';
    const tab1='<div class="bip-tab-pane" data-pane="overview">'
      +'<div style="margin-bottom:10px"><strong style="font-size:.82rem;color:var(--muted)">DEFINITION</strong><p style="font-size:.84rem;margin-top:4px">'+esc(bip.description||'—')+'</p></div>'
      +'<div style="margin-bottom:10px"><strong style="font-size:.82rem;color:var(--muted)">FUNCTIONS</strong><div style="margin-top:4px;display:flex;gap:6px;flex-wrap:wrap">'+fnBadges+'</div></div>'
      +'<div style="margin-bottom:6px"><strong style="font-size:.82rem;color:var(--muted)">MEASUREMENT</strong><div style="margin-top:4px;display:flex;gap:6px;flex-wrap:wrap">'+allMeas.map(m=>'<span class="badge" style="background:'+measColors[m]+'22;color:'+measColors[m]+';border:1px solid '+measColors[m]+'44">'+measLabels[m]+'</span>').join('')+'</div></div>'
      +goalLine+baselineLine+progressLine
      +'</div>';

    // ── Tab 2: Prevention ──
    const mkSection=(label,key,placeholder)=>{
      const val=bip[key]||'';
      const boxStyle='margin-bottom:14px;border:1px solid #e6e9ee;border-radius:8px;overflow:hidden';
      const hdrStyle='background:#f5f6f8;padding:6px 12px;font-size:.78rem;font-weight:700;color:#1f8ec4;border-bottom:1px solid #e6e9ee;letter-spacing:.03em';
      if(['supervisor','director'].includes(currentUser.role)){
        return '<div style="'+boxStyle+'">'
          +'<div style="'+hdrStyle+'">'+label+'</div>'
          +'<textarea id="bip_'+key+'_'+bip.id+'" rows="'+_taRows(val,5)+'" oninput="_autoGrow(this)" onfocus="_autoGrow(this)" style="margin:0;border:none;border-radius:0;font-size:.9rem;line-height:1.55;resize:vertical;width:100%;box-sizing:border-box;padding:10px 12px;background:#fff" placeholder="'+placeholder+'" onchange="saveBIPField(\''+bip.id+'\',\''+key+'\',this.value)">'+esc(val)+'</textarea>'
          +'</div>';
      }
      if(!val)return'';
      const paras=val.split(/\n+/).filter(s=>s.trim());
      const paraHtml=paras.map(p=>{
        const isBullet=p.match(/^[-•*]\s+/);
        if(isBullet){const txt=p.replace(/^[-•*]\s+/,'');return'<div style="display:flex;gap:7px;margin:0 0 6px 0;font-size:.84rem;line-height:1.55"><span style="color:#1f8ec4;flex-shrink:0;margin-top:2px">▸</span><span>'+esc(txt)+'</span></div>';}
        const _lbM=p.match(/^([A-Za-z][^:]{1,50}?):\s+(.+)$/);
        if(_lbM)return'<p style="font-size:.84rem;margin:0 0 8px 0;line-height:1.55"><strong style="color:#1f2733">'+esc(_lbM[1])+':</strong> '+esc(_lbM[2])+'</p>';
        return'<p style="font-size:.84rem;margin:0 0 8px 0;line-height:1.55">'+esc(p)+'</p>';
      }).join('');
      return '<div style="'+boxStyle+'">'
        +'<div style="'+hdrStyle+'">'+label+'</div>'
        +'<div style="padding:10px 12px">'+paraHtml+'</div></div>';
    };
    const tab2='<div class="bip-tab-pane hidden" data-pane="prevention">'
      +mkSection('Environment Setup','competing','Physical arrangements, competing items, access modifications...')
      +mkSection('Antecedent Modification','antecedent','Environmental changes and antecedent strategies to prevent the behavior...')
      +'</div>';

    // ── Tab 3: Teaching ──
    const tab3='<div class="bip-tab-pane hidden" data-pane="teaching">'
      +mkSection('Replacement Behavior','replacement','Target replacement behavior and how to teach it (FCT, skills training, etc.)...')
      +'</div>';

    // ── Tab 4: Response ──
    const tab4='<div class="bip-tab-pane hidden" data-pane="response">'
      +mkSection('Consequence Manipulation','consequence','How to respond during and after the behavior (reinforcement, extinction)...')
      +mkSection('Safety Plan','safety','Steps if behavior escalates or poses safety risk...')
      +'</div>';

    // ── Tab 5: Data ──
    // Log form - function selector if multiple functions
    const fnSelector=allFns.length>1
      ?'<div class="fg-sm"><label>Function</label><select id="bxfn_'+bip.id+'" style="width:auto">'
        +allFns.map(f=>'<option value="'+f+'">'+bipFnLabel(f)+'</option>').join('')
        +'</select></div>'
      :'';
    const freqField='<div class="fg-sm"><label>Count</label><input type="number" id="bxfreq_'+bip.id+'" min="0" placeholder="0" style="width:70px"></div>';
    const durField='<div class="fg-sm"><label>Duration</label><input type="text" id="bxdur_'+bip.id+'" min="0" placeholder="e.g. 1:15" style="width:90px"><div style="font-size:.7rem;color:var(--muted);margin-top:2px">0:05 = 5 sec · 1:15 = 1 min 15 sec</div></div>';
    const rateField='<div class="fg-sm"><label>Count (for rate)</label><input type="number" id="bxcnt_'+bip.id+'" min="0" placeholder="0" style="width:70px"></div>'
      // No therapist session = a supervision visit: its hours aren't in the top bar, so ask here (v-BS)
      +(_sessStarted?'':'<div class="fg-sm"><label>Hours watched</label><input type="number" id="bxhrs_'+bip.id+'" step=".25" min=".25" max="12" placeholder="hrs" value="'+esc(String((getSupState().clientId===selectedClientId&&getSupState().bipHrs)||''))+'" style="width:70px"></div>');
    const logFields=allMeas.map(m=>m==='frequency'?freqField:m==='duration'?durField:rateField).join('');
    const logForm='<div style="background:#f5f6f8;border-radius:8px;padding:10px;margin-bottom:12px">'
      +'<div class="form-row" style="margin-bottom:0">'
      +fnSelector
      +logFields
      +'<div class="fg"><label>Notes</label><input type="text" id="bxn_'+bip.id+'" placeholder="Brief note..."></div>'
      +'<div style="display:flex;align-items:flex-end"><button class="btn btn-primary btn-sm" onclick="logBIP(\''+bip.id+'\')">Log</button></div>'
      +'</div></div>';
    // Graph canvases — one per measurement, stacked
    const graphHtml='<div style="font-size:.74rem;color:var(--muted);margin-bottom:6px">Showing '+_ctxNm(behCtx)+' data</div>'+((bip.functions&&bip.functions.length>1)?'<div style="font-size:.72rem;color:var(--muted);margin-bottom:6px">Each colored line = one behavior function (see legend).</div>':'')+allMeas.map(m=>'<div style="margin-bottom:16px">'
      +'<div style="font-size:.78rem;font-weight:600;color:'+measColors[m]+';margin-bottom:4px">'+measLabels[m]+'</div>'
      +(logs.length>=1?'<div style="height:180px"><canvas id="bxch_'+bip.id+'_'+m+'"></canvas></div>'
        :'<p style="font-size:.78rem;color:var(--muted)">No data recorded yet.</p>')
      +'</div>').join('');
    const tab5='<div class="bip-tab-pane hidden" data-pane="data">'+(_canLog?logForm:_switchMsg||'<div style="font-size:.8rem;color:var(--muted);background:#f5f6f8;border-radius:8px;padding:10px;margin-bottom:12px">Start a '+(behCtx==='shadow'?'School Shadow':'1:1')+' session to log here.</div>')+graphHtml+'</div>';

    // ── Tab nav ──
    const tabNav='<div class="bip-tab-nav">'
      +'<button class="bip-tab-btn active" data-tab="overview" onclick="switchBIPTab(\''+bip.id+'\',\'overview\')">Overview</button>'
      +'<button class="bip-tab-btn" data-tab="prevention" onclick="switchBIPTab(\''+bip.id+'\',\'prevention\')">Prevention</button>'
      +'<button class="bip-tab-btn" data-tab="teaching" onclick="switchBIPTab(\''+bip.id+'\',\'teaching\')">Teaching</button>'
      +'<button class="bip-tab-btn" data-tab="response" onclick="switchBIPTab(\''+bip.id+'\',\'response\')">Response</button>'
      +'<button class="bip-tab-btn" data-tab="data" onclick="switchBIPTab(\''+bip.id+'\',\'data\')">📊 Data</button>'
      +'</div>';

    // ── TX: single-page read view ──
    const _bipSecColors={Prevention:'#4fa14a',Teaching:'#7c3aed',Response:'#d84a3a',Data:'#0369a1'};
    const txSectionHdr=(label,icon)=>{
      const col=_bipSecColors[label]||'#1f2733';
      return '<div style="display:flex;align-items:center;gap:6px;margin:18px 0 8px;padding:5px 10px;background:'+col+'18;border-radius:6px;border-left:3px solid '+col+'">'
        +'<span style="font-size:.95rem">'+icon+'</span>'
        +'<span style="font-size:.78rem;font-weight:800;color:'+col+';letter-spacing:.05em;text-transform:uppercase">'+label+'</span>'
        +'</div>';
    };
    const txBlock=_bipBlock;
    // TX collapsible sections (Stage 4): Data open by default, plan sections collapsed
    const _txSec=(label,icon,col,content,isOpen)=>{
      if(!content||!content.trim())return'';
      return '<details class="bip-sec"'+(isOpen?' open':'')+' style="border-left:3px solid '+col+'">'
        +'<summary><span class="det-arrow">▶</span><span style="color:'+col+';font-weight:800">'+icon+' '+label+'</span></summary>'
        +'<div class="bip-sec-body">'+content+'</div></details>';
    };
    const _txOverview='<div style="display:flex;flex-wrap:wrap;gap:16px">'
      +(bip.description?'<div style="flex:2;min-width:200px"><div style="font-size:.75rem;font-weight:700;color:var(--muted);margin-bottom:3px">DEFINITION</div><p style="font-size:.84rem;line-height:1.55;margin:0">'+esc(bip.description)+'</p></div>':'')
      +'<div style="flex:1;min-width:160px">'
      +'<div style="font-size:.75rem;font-weight:700;color:var(--muted);margin-bottom:5px">FUNCTIONS</div>'
      +'<div style="display:flex;gap:4px;flex-wrap:wrap;margin-bottom:8px">'+fnBadges+'</div>'
      +(bip.goal?'<div style="font-size:.78rem"><strong>Goal:</strong> '+esc(bip.goal)+(bip.goalDeadline?' <span style="color:var(--muted)">by '+bip.goalDeadline+'</span>':'')+'</div>':'')
      +(bip.baseline?'<div style="font-size:.78rem;margin-top:2px"><strong>Baseline:</strong> '+esc(bip.baseline)+'</div>':'')
      +'</div></div>';
    const txBody=
      _txSec('Overview','📋','#234b63',_txOverview,false)
      +_txSec('Prevention','🛡','#4fa14a',txBlock('Environment Setup',bip.competing)+txBlock('Antecedent Modification',bip.antecedent),false)
      +_txSec('Teaching','📚','#7c3aed',txBlock('Replacement Behavior',bip.replacement),false)
      +_txSec('Response','⚡','#d84a3a',txBlock('Consequence Manipulation',bip.consequence)+txBlock('Safety Plan',bip.safety),false)
      +_txSec('Data','📊','#0369a1',(_switchMsg||logForm)+(logs.length>=1?graphHtml:'<p style="font-size:.78rem;color:var(--muted)">No '+_ctxNm(behCtx)+' data recorded yet.</p>'),true);

    const bodyContent=['supervisor','director'].includes(currentUser.role)
      ? tabNav+tab1+tab2+tab3+tab4+tab5
      : txBody;

    return '<details class="card" id="bip_'+bip.id+'" style="margin-bottom:12px">'
      +'<summary style="display:flex;align-items:center;gap:8px;cursor:pointer;list-style:none;user-select:none">'
      +'<span class="det-arrow" style="display:inline-block;transition:transform .15s;font-size:.85rem">▶</span>'
      +'<h2 style="flex:1;margin:0;font-size:1rem">'+esc(bip.name)+'</h2>'
      +fnBadges+' '+lastBadges+' '+editBipBtn
      +'</summary>'
      +'<div style="margin-top:12px">'+bodyContent+'</div>'
      +'</details>';
  }).join('')||(['supervisor','director'].includes(currentUser.role)?'<p style="color:var(--muted)">No BIPs yet. Add one above.</p>':'<p style="color:var(--muted)">No behaviors tracked.</p>');

  return _behaviorNotesCard()+'<div class="card"><div style="display:flex;align-items:center;gap:8px;margin-bottom:16px"><h2 style="flex:1;margin:0">🔴 Behavior Intervention Plans</h2>'+_ctxToggle+addBipBtn+'</div>'+_bipWaitHtml()+bipCards+'</div>';
}

// ═══════════════════════════════════════════════════════
// BIP — log
// ═══════════════════════════════════════════════════════
function logBIP(bipId){
  if(!requireActiveSession())return;
  if(!DB.bips)DB.bips=[];
  const bip=DB.bips.find(b=>b.id===bipId);if(!bip)return;
  const isSup2=['supervisor','director'].includes(currentUser.role);
  const date=getActiveState().date||_todayLocal();
  const notes=((document.getElementById('bxn_'+bipId)||{}).value||'').trim();
  const allMeas=bipMeasList(bip);
  const allFns=Array.isArray(bip.functions)&&bip.functions.length?bip.functions:['unknown'];
  const fnEl=document.getElementById('bxfn_'+bipId);
  const fn=fnEl?fnEl.value:(allFns[0]||'unknown');
  // v-DM: same order as the screen (_behSessCtx / getActiveState): a session running on this case first (also a
  // supervisor's as-therapist session), then a supervision visit. Before, a supervisor's as-therapist School Shadow
  // log took the visit's setting (none -> 'therapy'), so it was saved as 1:1 and missing from the School graph.
  const _logSetting=(()=>{
    const ss=getSessState();if(ss.started&&ss.clientId===selectedClientId)return ss.setting||'therapy';
    if(['supervisor','director'].includes(currentUser.role)){const sv=getSupState();if(sv.started&&sv.clientId===selectedClientId)return sv.setting||'therapy';}
    return 'therapy';
  })();
  const entry={id:uid(),clientId:selectedClientId,bipId,date,function:fn,txId:currentUser.id,txName:currentUser.name,setting:_logSetting,notes};
  const freqEl=document.getElementById('bxfreq_'+bipId);
  const durEl=document.getElementById('bxdur_'+bipId);
  const cntEl=document.getElementById('bxcnt_'+bipId);
  if(allMeas.includes('frequency')) entry.count=parseInt(freqEl&&freqEl.value)||0;
  if(allMeas.includes('rate')){
    const sessTimeEl=document.getElementById('ss-time');
    // A therapist session has its hours in the top bar; a supervision visit types them next to the count.
    // (Before v-BS a visit fell back to 1 hour, so the raw count was graphed as the rate.)
    const hrsEl=sessTimeEl?null:document.getElementById('bxhrs_'+bipId);
    // v-DI: no fallback to 1 hour in a session either; the hours must be typed in the top bar.
    const sessHrs=sessTimeEl?_hrsOk(sessTimeEl.value):(hrsEl?parseFloat(hrsEl.value)||0:1);
    if(sessTimeEl&&!sessHrs){_hrsNeed('ss-time','Type the session hours in the top bar first, so the rate per hour is right');return;}
    if(hrsEl&&!(sessHrs>0)){toast('Type the hours you watched, so the rate per hour is right');try{hrsEl.focus();}catch(e){}return;}
    if(hrsEl)updateSupState('bipHrs',sessHrs);
    const cnt=parseInt(cntEl&&cntEl.value)||0;
    entry.count=(entry.count||0)+cnt;
    entry.rate=sessHrs>0?Math.round(cnt/sessHrs*10)/10:null;
    // v-DI: remember this session's rate logs (id -> count) so a later change of the session hours redoes their rate
    if(sessTimeEl&&entry.rate!=null){try{var _sr=getSessState();if(_sr.started&&_sr.clientId===selectedClientId){_sr.bipRate=_sr.bipRate||{};_sr.bipRate[entry.id]=cnt;setSessState(_sr);}}catch(e){}}
  }
  if(allMeas.includes('duration')){
    // Parse duration: accepts plain minutes (e.g. "2", "1.5") or m:ss (e.g. "1:30") or bare seconds (e.g. "90s" or "90")
    const _rawDur=(durEl&&durEl.value||'').trim();
    let totalDur=0;
    if(_rawDur){
      const _mss=_rawDur.match(/^(\d+):(\d{1,2})$/);
      const _sec=_rawDur.match(/^(\d+)s$/i);
      if(_mss) totalDur=parseInt(_mss[1])+(parseInt(_mss[2])/60);
      else if(_sec) totalDur=parseInt(_sec[1])/60;
      else totalDur=parseFloat(_rawDur)||0;
    }
    totalDur=Math.round(totalDur*100)/100;
    entry.duration=totalDur;
    const occurrences=entry.count||parseInt(cntEl&&cntEl.value)||1;
    entry.avgDuration=totalDur>0?Math.round(totalDur/occurrences*100)/100:0;
  }
  DB.behaviors.push(entry);
  // Always save to local draft first — data is safe even if network fails
  saveBIPDraft(entry);
  showSaveStatus('saving');
  sbUpsert('behaviors',{id:entry.id,client_id:entry.clientId,bip_id:entry.bipId,date:entry.date,func:entry.function,count:entry.count!=null?entry.count:null,duration:entry.duration!=null?entry.duration:null,avg_duration:entry.avgDuration!=null?entry.avgDuration:null,rate:entry.rate!=null?entry.rate:null,notes:JSON.stringify({text:entry.notes||'',setting:entry.setting||'therapy'}),tx_id:entry.txId||null,tx_name:entry.txName||null})
    .then(function(r){
      if(r===null){
        // Kept on this device; it sends by itself (_bipSendPending, js/82) and again at End & Save
        showSaveStatus('pending','BIP log kept on this device \u2014 it sends by itself when the connection is back');
        _bipPendingNote();
      } else {
        // v-DK: saved \u2014 remove THIS log from the device copy only (never other waiting logs of the same day)
        _bipDraftDrop(entry.id);
        showSaveStatus('saved','BIP log saved');
        if(_bipPendingCount())_bipSendPending();
      }
    });
  toast('Logged '+esc(bip.name)+' ('+bipFnLabel(fn)+')');
  render();
  requestAnimationFrame(()=>requestAnimationFrame(()=>{const _b=DB.bips.find(b=>b.id===bipId);if(_b)drawBIPChart(_b);}));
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
  logs.forEach(function(b){var k=b.date+'|'+(b.txName||'');if(!_sessMeta[k]){_sessMeta[k]={date:b.date,tx:b.txName||''};_sessKeys.push(k);}});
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
        var vals=logs.filter(function(b){return (b.date+'|'+(b.txName||''))===c.key&&(b.function===fn||(allFns.length===1&&!b.function));}).map(function(b){return bipValForMeas(b,meas);}).filter(function(v){return v!=null;});
        return _agg(vals);
      });
      return{label:bipFnLabel(fn),data:fData,borderColor:color,backgroundColor:'transparent',tension:0,fill:false,pointRadius:4,borderWidth:2,borderDash:fi===0?[]:(fi===1?[6,4]:[2,3]),spanGaps:true,segment:{borderColor:function(ctx){return _spansBreak(ctx.p0DataIndex,ctx.p1DataIndex)?'rgba(0,0,0,0)':color;}}};
    });

    // goal line
    if(bip.goalValue!=null){
      datasets.push({label:'Goal',data:labels.map(()=>parseFloat(bip.goalValue)),borderColor:'#4fa14a',borderDash:[4,4],pointRadius:0,fill:false,borderWidth:1.5,spanGaps:true});
    }

    const yLabel=measYLabels[meas]||meas;
    new Chart(canvas,{type:'line',data:{labels,datasets},plugins:[bipModPlugin,bipBreakPlugin],options:{responsive:true,maintainAspectRatio:false,layout:{padding:{top:16}},
      plugins:{legend:{display:allFns.length>1||bip.goalValue!=null,labels:{boxWidth:12,font:{size:10}}},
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
    +'<label style="margin-top:10px">Operational Definition<textarea id="nb-d" rows="4" oninput="_autoGrow(this)" placeholder="Define topography, onset/offset, separation rule..."></textarea></label>'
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
    +'<label style="margin-top:8px;font-weight:600;font-size:.85rem">Appears in</label><div style="display:flex;gap:16px;margin-top:6px"><label style="font-weight:400;display:flex;align-items:center;gap:5px"><input type="checkbox" id="nb-ctx-1" '+(_addCtx!=='shadow'?'checked':'')+'> 🧩 1:1</label><label style="font-weight:400;display:flex;align-items:center;gap:5px"><input type="checkbox" id="nb-ctx-s" '+(_addCtx==='shadow'?'checked':'')+'> 🏫 School Shadow</label></div>'
    +'<div style="display:flex;gap:8px;margin-top:16px"><button class="btn btn-green" onclick="saveBIP()">Save</button><button class="btn btn-outline" onclick="closeModal()">Cancel</button></div>',{tall:true});
}

function saveBIP(){if(!requireActiveSession())return;
  if(!DB.bips)DB.bips=[];
  const name=document.getElementById('nb-n').value.trim();if(!name){toast('Name required','error');return;}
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
    appearsIn:(function(){var a=[];if((document.getElementById('nb-ctx-1')||{}).checked)a.push('1:1');if((document.getElementById('nb-ctx-s')||{}).checked)a.push('shadow');return a.length?a:['1:1'];})()
  });
  saveData();render();closeModal();
}

function editBIP(bipId){if(!requireActiveSession())return;
  const bip=DB.bips.find(b=>b.id===bipId);if(!bip)return;
  const _ecx=_bipCtxList(bip);
  const fns=bip.functions||['unknown'];
  const meas=bipMeasList(bip);
  const fnChecks=BIP_FUNCTIONS.map(f=>'<label style="font-weight:400;display:flex;align-items:center;gap:4px"><input type="checkbox" id="eb-fn-'+f.id+'" value="'+f.id+'"'+(fns.includes(f.id)?' checked':'')+'>'+f.label+'</label>').join('');
  modal('<h3 style="margin-bottom:14px">Edit BIP — '+esc(bip.name)+'</h3>'
    +'<label>Behavior name<input id="eb-n" type="text" value="'+esc(bip.name)+'"></label>'
    +'<label style="margin-top:10px">Operational Definition<textarea id="eb-d" rows="'+_taRows(bip.description,4)+'" oninput="_autoGrow(this)" onfocus="_autoGrow(this)">'+esc(bip.description||'')+'</textarea></label>'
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
    +'<label style="margin-top:8px;font-weight:600;font-size:.85rem">Appears in</label><div style="display:flex;gap:16px;margin-top:6px"><label style="font-weight:400;display:flex;align-items:center;gap:5px"><input type="checkbox" id="eb-ctx-1" onchange="_bipCtxWarn(\''+bipId+'\')" '+(_ecx.indexOf('1:1')>=0?'checked':'')+'> 🧩 1:1</label><label style="font-weight:400;display:flex;align-items:center;gap:5px"><input type="checkbox" id="eb-ctx-s" onchange="_bipCtxWarn(\''+bipId+'\')" '+(_ecx.indexOf('shadow')>=0?'checked':'')+'> 🏫 School Shadow</label></div><div id="eb-ctx-warn"></div>'
    +'<div style="display:flex;gap:8px;margin-top:16px"><button class="btn btn-green" onclick="saveEditBIP(\''+bipId+'\')">Save</button><button class="btn btn-outline" onclick="closeModal()">Cancel</button></div>',{tall:true});
}

// v-DN: un-ticking 1:1 or School Shadow on a plan that already has logs of that setting hides those logs from every
// graph (they stay saved). Warn while ticking, and ask once more on Save. Look only: never changes or moves logs.
function _bipCtxNew(){var a=[];if((document.getElementById('eb-ctx-1')||{}).checked)a.push('1:1');if((document.getElementById('eb-ctx-s')||{}).checked)a.push('shadow');return a.length?a:['1:1'];}
function _bipCtxHidden(bipId,list){var by={'1:1':0,shadow:0};(DB.behaviors||[]).forEach(function(b){if(b.bipId===bipId&&list.indexOf(_ctx(b.setting))<0)by[_ctx(b.setting)]++;});return by;}
function _bipCtxWarnTxt(by){var p=[];if(by['1:1'])p.push(by['1:1']+' 🧩 1:1 log'+(by['1:1']>1?'s':''));if(by.shadow)p.push(by.shadow+' 🏫 School log'+(by.shadow>1?'s':''));return p.length?('⚠ '+p.join(' and ')+' of this plan will stop showing on every graph. They stay saved, but nobody will see them. Tick the setting again to keep them visible.'):'';}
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

