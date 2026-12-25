function defaultData(){
  const cid1=uid();
  const lid1=uid();
  const sid1=uid();
  const tid1=uid();

  const clients=[
    {id:cid1, name:'Demo Client', diagnosis:'ASD', dob:'2019-07-22', assignedTx:[]}
  ];

  const lessons=[
    {id:lid1, clientId:cid1, name:'Following 1-Step Instructions', phase:'acquisition',
     teachingStyle:'DTT', purpose:'Following simple 1-step verbal instructions',
     maintenanceSchedule:'', dtType:'successive', dtStepIndex:0,
     masteryRule:{pct:80,sessions:3,therapists:2},
     supNotes:[],
     sds:[
       {id:sid1, sd:'Tx says instruction with gesture cue', response:'Client complies within 5 seconds',
        teachingStyle:'DTT',
        targets:[
          {id:tid1, name:'Sit down', dataType:'percent', trialCount:10, status:'not_started',
           introducedDate:'', masteredDate:'', teachingSteps:['Massed Trials (FP)','Massed Trials (PP)','Massed Trials (Gesture)','Random Rotation'],
           dtStepIndex:0, dtStepChanges:[], stepMasteryRecords:{}, taSteps:[], chainingMode:'total', ratingScale:null, tallyGoal:null, tallyPeriod:null}
        ]}
     ]}
  ];

  return {
    users: DB.users, // keep existing users
    clients,
    lessons,
    bips:[],
    sessions:[],
    behaviors:[],
    abcData:[]
  };
}


// ════════════════════════════════════════════════
// UTILS
// ════════════════════════════════════════════════
function uid(){return Math.random().toString(36).slice(2,9)+Date.now().toString(36);}
// Order sessions that share a date by when they were saved: server created_at, else the save time inside the id (uid ends with Date.now() in base 36)
function _sessSavedAt(s){if(s&&s.createdAt){var t=Date.parse(s.createdAt);if(!isNaN(t))return t;}var id=String((s&&s.id)||'');if(id.length>=9){var n=parseInt(id.slice(-8),36);if(n>1.5e12&&n<4.1e12)return n;}return 0;}
function _sessCmp(a,b){return a.date.localeCompare(b.date)||(_sessSavedAt(a)-_sessSavedAt(b))||String(a.id).localeCompare(String(b.id));}
function dtLabel(dt){return dt==='percent'?'% Correct':dt==='ta'?'Task Analysis':dt==='rating'?'Rating Scale':dt==='tally'?'Tally':dt==='checklist'?'First Trial':dt==='stimuli'?'Stimuli checklist':dt||'';}
// 1:1 rating targets: the ONE place that reads a scale. ratingScale = {min:0|1, max, labels, mastery?}; no mastery = the lesson's Mastery %.
function _rsOf(t){var r=(t&&t.ratingScale)||{},mn=r.min!=null?+r.min:1,mx=r.max!=null?+r.max:5;return {min:mn,max:mx>mn?mx:mn+1,labels:r.labels||{},mastery:r.mastery!=null?+r.mastery:null};}
function _rsPct(t,v){var s=_rsOf(t);return Math.round((v-s.min)/(s.max-s.min)*100);}
function _rsTdPct(t,td){return t&&t.dataType==='rating'&&td.rating!=null?_rsPct(t,td.rating):td.pct;}
function _rsMet(lesson,t,v){var s=_rsOf(t);return s.mastery!=null?v>=s.mastery:_rsPct(t,v)>=((lesson&&lesson.masteryRule&&lesson.masteryRule.pct)||80);}
function _rsGoal(lesson,t){var s=_rsOf(t);for(var v=s.min;v<=s.max;v++)if(_rsMet(lesson,t,v))return v;return s.max;} // the lowest rating that counts for mastery (graph line)
function esc(s){return(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
function normFT(r){return r==='+'?'C':r==='-'?'I':r||'?';}
function normFTCol(r){const n=normFT(r);return n==='C'?{c:'#2f6b2c',bg:'#e2f2df'}:n==='P'?{c:'#8a6410',bg:'#fbeecb'}:n==='I'?{c:'#b23a2a',bg:'#fbe0da'}:{c:'#6b7280',bg:'#eef1f4'};}
function formatNoteText(text){
  if(!text||!text.trim())return esc(text)||'';
  const lines=text.split(/\n+/).filter(function(s){return s.trim();});
  return lines.map(function(line){
    const isBullet=line.match(/^[-\u2022*]\s+/);
    if(isBullet){
      const txt=line.replace(/^[-\u2022*]\s+/,'');
      return'<div style="display:flex;gap:7px;margin:0 0 5px 0;line-height:1.55"><span style="color:var(--sup);flex-shrink:0;margin-top:2px">\u25b8</span><span>'+esc(txt)+'</span></div>';
    }
    const lbM=line.match(/^([^:\n]{1,60}?):(?:\s+(.+?))?\s*$/);
    if(lbM)return'<p style="margin:0 0 6px 0;line-height:1.55"><strong>'+esc(lbM[1])+':</strong>'+(lbM[2]?' '+esc(lbM[2]):'')+'</p>';
    return'<p style="margin:0 0 6px 0;line-height:1.55">'+esc(line)+'</p>';
  }).join('');
}
// opts.tall: long forms (Add/Edit BIP) — the whole window scrolls from the top instead of a small inner box, so it works on iPad (v-BX)
function modal(html,opts){var m=document.getElementById('modal-area');if(!m){m=document.createElement('div');m.id='modal-area';document.body.appendChild(m);}var tall=opts&&opts.tall;m.innerHTML='<div style="position:fixed;inset:0;background:rgba(0,0,0,.45);display:flex;align-items:'+(tall?'flex-start':'center')+';justify-content:center;z-index:999;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;padding:20px"><div class="unlock-exempt" style="background:#fff;padding:26px;border-radius:14px;width:520px;max-width:100%;'+(tall?'margin-bottom:40vh':'max-height:90vh;overflow-y:auto')+'">'+html+'</div></div>';}
// Writing boxes that grow with their text (no tiny inner scroll box)
function _autoGrow(el){if(!el||!el.offsetParent)return;el.style.height='auto';el.style.height=(el.scrollHeight+4)+'px';}
function _taRows(v,min){v=String(v||'');var r=0;v.split('\n').forEach(function(l){r+=Math.max(1,Math.ceil(l.length/70));});return Math.max(min||4,Math.min(r+1,40));}
function closeModal(){document.querySelectorAll('[id="modal-area"]').forEach(function(m){m.innerHTML='';});}
function toast(msg,typeOrDur,dur){
  // Accepts: toast(msg) | toast(msg,dur) | toast(msg,type) | toast(msg,type,dur)
  let duration=2500;
  if(typeof typeOrDur==='number'){duration=typeOrDur;}
  else if(typeof typeOrDur==='string'&&typeof dur==='number'){duration=dur;}
  const el=document.getElementById('toast');
  if(!el)return;
  el.textContent=msg;
  el.style.background=(typeOrDur==='error')?'#d84a3a':(typeOrDur==='success')?'#4fa14a':'#1f2733';
  el.style.display='block';
  setTimeout(()=>el.style.display='none',duration);
}
