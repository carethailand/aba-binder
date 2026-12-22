function renderMaintenanceTab(){
  const lessons=DB.lessons.filter(l=>l.clientId===selectedClientId&&l.phase==='maintenance');
  if(!lessons.length)return '<div class="empty-state">No lessons on maintenance yet.<br><small>Supervisor can move a lesson to Maintenance from the Program Edit tab.</small></div>';
  const maintHtml=lessons.map(lesson=>{
    const allMastered=lesson.sds.flatMap(sd=>sd.targets).filter(t=>t.status==='mastered');
    const rows=allMastered.map(t=>{
      // find last maintenance result from sessions
      const lastResult=(()=>{
        const sess=DB.sessions.filter(s=>s.clientId===selectedClientId).sort((a,b)=>b.date.localeCompare(a.date));
        for(const s of sess){
          const ld=s.lessonData&&s.lessonData.find(x=>x.lessonId===lesson.id);
          if(!ld)continue;
          const te=ld.targets&&ld.targets.find(x=>x.targetId===t.id&&x.dataType==='maintenance');
          if(te)return{result:te.result,date:s.date,tx:s.txName};
        }
        return null;
      })();
      const badge=lastResult?'<span class="badge badge-'+(lastResult.result==='+'?'green':lastResult.result==='-'?'red':'gray')+'" style="font-size:.72rem">'+lastResult.result+' '+lastResult.date.slice(5)+'</span>':'<span style="font-size:.75rem;color:var(--muted)">no data</span>';
      return '<div class="cl-row"><span style="flex:1;font-size:.87rem">'+esc(t.name)+'</span>'+badge+'<div class="cpi-group"><button class="cpi-btn plus" onclick="recordMaintMark(\''+lesson.id+'\',\''+t.id+'\',\'+\')">+</button><button class="cpi-btn P" onclick="recordMaintMark(\''+lesson.id+'\',\''+t.id+'\',\'P\')">P</button><button class="cpi-btn minus" onclick="recordMaintMark(\''+lesson.id+'\',\''+t.id+'\',\'-\')">−</button></div></div>';
    }).join('');
    const schedule=lesson.maintenanceSchedule?'<span style="font-size:.78rem;color:var(--muted);margin-left:8px">&#x1F4C5; '+esc(lesson.maintenanceSchedule)+'</span>':'';
    const _reintroMaintBtn=['supervisor','director'].includes(currentUser.role)
      ?'<button class="btn btn-sm no-print" style="margin-left:8px;background:#fbeecb;color:#8a6410;border:1px solid #e8c14e;font-weight:600" onclick="event.stopPropagation();showReintroduceModal(\''+lesson.id+'\')">&#x1F504; Reintroduce</button>'
      :'';
    return '<details class="lesson-card" data-lid="'+lesson.id+'" style="margin-bottom:10px"><summary style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;cursor:pointer;padding:10px 14px;list-style:none;user-select:none"><span class="det-arrow" style="display:inline-block;transition:transform .15s;font-size:1.1rem;margin-right:4px">▶</span><h3 style="flex:1;margin:0">'+esc(lesson.name)+'</h3><span style="font-size:.72rem;color:var(--muted)">'+allMastered.length+' target'+(allMastered.length!==1?'s':'')+'</span>'+schedule+_reintroMaintBtn+'</summary><div class="lesson-body" style="padding:12px 14px">'+(rows||'<p style="color:var(--muted);font-size:.85rem">No mastered targets yet.</p>')+'</div></details>';
  }).join('');
  return '<div style="margin-bottom:16px"><h2>'+ic('repeat',20)+' Maintenance Lessons</h2><p style="font-size:.82rem;color:var(--muted)">Tap +, P, or − to record — each mark saves immediately.</p></div>'+maintHtml;
}

// ════════════════════════════════════════════════
// BEHAVIOR / ABC / NOTES / REPORT
// ════════════════════════════════════════════════
// ════════════════════════════════════════════════
// PROGRAM CHECKLIST TAB
// ════════════════════════════════════════════════
function renderProgramChecklist(){
  const allLessons=DB.lessons.filter(l=>l.clientId===selectedClientId&&l.phase!=='archived').slice().sort((a,b)=>a.name.localeCompare(b.name));
  if(!allLessons.length)return '<div class="empty-state">No lessons yet.</div>';
  const inProg=allLessons.filter(l=>l.phase!=='maintenance'&&l.phase!=='hold');
  const maintL=allLessons.filter(l=>l.phase==='maintenance');
  const holdL=allLessons.filter(l=>l.phase==='hold');
  const _ckRole=currentUser&&currentUser.role;
  const _ckSupAll=['supervisor','director'].includes(_ckRole)&&!isViewOnly()&&!_coverSupLimited();

  function _grid(lessonSet, sessList, opts){
    opts=opts||{};
    let initRow='<tr><td style="background:#e2f0f7;font-weight:700;min-width:150px;padding:7px 10px;position:sticky;left:0;z-index:3">Session</td>';
    sessList.forEach(function(s){
      const parts=s.date.split('-');
      const ddmmyy=parts[2]+'.'+parts[1]+'.'+parts[0].slice(2);
      const firstName=s.txName?s.txName.split(' ')[0]:'';
      const _ckOwn=['junior','senior'].includes(_ckRole)&&((s.txId||'')===((currentUser&&currentUser.id)||''));
      const _ckAct=opts.allowEdit&&(_ckSupAll||_ckOwn);
      const _icons=_ckAct?'<div class="no-print" style="white-space:nowrap;margin-top:2px"><span onclick="_editSessById(\''+s.id+'\')" title="Edit session" style="cursor:pointer;font-size:.74rem;color:#1f8ec4;padding:0 3px" title="Edit this session">'+ic('pencil',13)+'</span><span onclick="_delSessById(\''+s.id+'\')" title="Delete session" style="cursor:pointer;font-size:.74rem;color:#a3392b;padding:0 3px" title="Delete this session">'+ic('trash',13)+'</span></div>':'';
      initRow+='<td style="text-align:center;background:#e2f0f7;padding:4px 6px;min-width:52px;vertical-align:middle"><div style="white-space:nowrap;font-size:.72rem;font-weight:600;line-height:1.5">'+esc(ddmmyy)+'<br>'+esc(firstName)+'</div>'+_icons+'</td>';
    });
    initRow+='</tr>';
    const spacer='<tr><td style="height:10px;background:#eef1f4" colspan="'+(sessList.length+1)+'"></td></tr>';
    const sMap={};
    sessList.forEach(function(s){
      const map={};
      (s.lessonData||[]).forEach(function(ld){
        if(opts.maint){
          if((ld.targets||[]).some(function(t){return t.dataType==='maintenance'&&t.result!=null;}))map[ld.lessonId]='ran';
        } else {
          const nonMaint=(ld.targets||[]).filter(function(t){return t.dataType!=='maintenance';});
          if(ld.dtData){map[ld.lessonId]='ran';}
          else if(nonMaint.length>0){
            const allNA=nonMaint.every(function(t){return t.na;});
            const hasRealData=nonMaint.some(function(t){return !t.na&&(t.pct!=null||t.count!=null||t.rating!=null||t.steps!=null||t.firstTrial!=null||t.lastTrial!=null);});
            map[ld.lessonId]=allNA?'na':(hasRealData?'ran':'na');
          }
          if(map[ld.lessonId]!=='ran'&&_stimHasMarks(ld.stim))map[ld.lessonId]='ran';
        }
      });
      sMap[s.id]=map;
    });
    const rows=lessonSet.map(function(l,i){
      const rowBg=i%2===0?'#f0faed':'#ffffff';
      let row='<tr><td style="padding:7px 10px;font-size:.87rem;background:'+rowBg+';border-right:2px solid #b8dcef;position:sticky;left:0;z-index:2;min-width:150px">'+esc(l.name)+'</td>';
      sessList.forEach(function(s){
        const cv=sMap[s.id]&&sMap[s.id][l.id];
        if(cv==='ran'){row+='<td style="text-align:center;background:'+rowBg+';padding:6px"><div style="width:22px;height:22px;background:#4fa14a;border-radius:4px;display:flex;align-items:center;justify-content:center;margin:0 auto;color:#fff;font-size:.8rem">✓</div></td>';}
        else if(cv==='na'){row+='<td style="text-align:center;background:'+rowBg+';padding:6px"><div style="width:22px;height:22px;background:#e6e9ee;border-radius:4px;display:flex;align-items:center;justify-content:center;margin:0 auto;color:#6b7280;font-size:.72rem;font-weight:700">N/A</div></td>';}
        else{row+='<td style="text-align:center;background:'+rowBg+';padding:6px"><div style="width:22px;height:22px;border:2px solid #d5dae1;border-radius:4px;margin:0 auto"></div></td>';}
      });
      row+='</tr>';
      return row;
    }).join('');
    return '<div class="scroll-newest" style="overflow-x:auto"><table style="border-collapse:collapse;width:auto;min-width:100%">'+initRow+spacer+rows+'</table></div>';
  }

  const inSess=DB.sessions.filter(s=>s.clientId===selectedClientId&&s.sessType!=='maintenance'&&(s.setting||'therapy')!=='shadow').sort(_sessCmp).slice(-30);
  const mSess=DB.sessions.filter(s=>s.clientId===selectedClientId&&s.sessType==='maintenance'&&(s.setting||'therapy')!=='shadow').sort(_sessCmp).slice(-20);
  const _secHead=function(txt,color){return '<div style="font-size:.8rem;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:'+color+';margin:18px 0 8px;border-top:1px solid var(--border);padding-top:14px">'+txt+'</div>';};

  let out='<div class="card"><div class="chk-head" style="display:flex;align-items:center;gap:8px;margin-bottom:14px"><h2 style="flex:1;min-width:0">Program Checklist</h2>'+(!isViewOnly()?'<button class="btn btn-outline btn-sm no-print unlock-exempt" onclick="editLastSession()" title="Edit a recent 1:1 session (works any time). School days are edited in the School Shadow tab.">'+ic('pencil',14)+' Edit 1:1 session</button>':'')+'</div>';

  out+='<div style="font-size:.8rem;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:#2f6b2c;margin:2px 0 8px">▶ In-progress lessons ('+inProg.length+')</div>';
  out+= inProg.length ? (inSess.length?_grid(inProg,inSess,{allowEdit:true}):'<p style="color:var(--muted);font-size:.85rem">No 1:1 sessions recorded yet.</p>') : '<p style="color:var(--muted);font-size:.85rem">No in-progress lessons.</p>';

  out+=_secHead(ic('repeat',14)+' Maintenance lessons ('+maintL.length+')','#1a6f94');
  if(maintL.length){
    out+= mSess.length ? _grid(maintL,mSess,{maint:true}) : '<p style="color:var(--muted);font-size:.85rem">No maintenance probes yet — record them on the Maintenance tab (then a ✓ shows here per probe day).</p>';
  } else { out+='<p style="color:var(--muted);font-size:.85rem">No maintenance lessons.</p>'; }

  out+=_secHead(ic('pause',14)+' Hold lessons ('+holdL.length+')','#8a6410');
  if(holdL.length){
    out+=holdL.map(function(l){
      var resumeBtn=(['supervisor','director'].includes(_ckRole)&&!isViewOnly()&&!_coverSupLimited())?' <button class="btn btn-xs btn-outline no-print unlock-exempt" style="font-size:.72rem" onclick="setLessonStatus(\''+l.id+'\',\'active\')" title="Resume this lesson">▶ Resume</button>':'';
      return '<div class="cl-row" style="align-items:center"><span style="flex:1">'+esc(l.name)+' <span class="badge" style="background:#fbeecb;color:#8a6410;border:1px solid #e8c14e;font-size:.68rem">ON HOLD</span></span>'+resumeBtn+'</div>';
    }).join('');
  } else { out+='<p style="color:var(--muted);font-size:.85rem">No lessons on hold.</p>'; }

  out+='</div>';
  return out;
}

