// ── Archive / Restore ────────────────────────────────────────────────────────
function showArchiveModal(){
  // Build client list
  const canArchive=['supervisor','director','admin'].includes(currentUser.role);
  if(!canArchive){toast('Only supervisors, directors, and admins can archive data.','error');return;}
  const clientOpts=DB.clients.map(c=>'<option value="'+c.id+'">'+esc(c.name)+'</option>').join('');
  modal('<div>'
    +'<h3 style="margin-bottom:12px">📦 Archive Client Data</h3>'
    +'<p style="font-size:.83rem;color:var(--muted);margin-bottom:14px">Downloads one read-only file with everything for this client and these months: every tab, all notes and graphs, and the complete record. Afterwards you choose whether to keep the records in the binder (recommended) or remove them.</p>'
    +'<div class="form-row">'
    +'<div class="fg"><label>Client<select id="arch-client">'+clientOpts+'</select></label></div>'
    +'</div>'
    +'<div class="form-row">'
    +'<div class="fg-sm"><label>From<input type="month" id="arch-from" style="padding:5px 8px;border:1px solid var(--border);border-radius:6px;font-size:.85rem"></label></div>'
    +'<div class="fg-sm"><label>To<input type="month" id="arch-to" style="padding:5px 8px;border:1px solid var(--border);border-radius:6px;font-size:.85rem"></label></div>'
    +'</div>'
    +'<div style="display:flex;gap:8px;margin-top:16px;justify-content:flex-end">'
    +'<button class="btn btn-outline" onclick="closeModal()">Cancel</button>'
    +'<button class="btn btn-primary" onclick="runArchive()">📦 Generate & Archive</button>'
    +'</div>'
    +'</div>');
}

async function runArchive(){
  const clientId=(document.getElementById('arch-client')||{}).value;
  const fromVal=(document.getElementById('arch-from')||{}).value;
  const toVal=(document.getElementById('arch-to')||{}).value;
  if(!clientId||!fromVal||!toVal){toast('Fill in all fields.','error');return;}
  if(fromVal>toVal){toast('From date must be before To date.','error');return;}
  const client=DB.clients.find(c=>c.id===clientId);
  if(!client){toast('Client not found.','error');return;}
  closeModal();
  toast('Collecting everything for this client…');
  // v-DC: everything is read fresh from the database; if any read fails, no file is made (never a half archive)
  const D=await _arcCollect(clientId,fromVal,toVal);
  if(!D){toast('⚠ Could not read all of this client’s records, so no archive was made. Please check your connection and try again.','error',9000);return;}
  if(!D.sessions.length&&!D.behaviors.length&&!D.abc.length){toast('No session, behavior, or ABC data found for that period.','error');return;}
  const html=buildOfflineArchiveHTML(D);
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([html],{type:'text/html'}));
  const fname=(client.name.replace(/[^a-z0-9]/gi,'_'))+'_archive_'+fromVal+'_to_'+toVal+'.html';
  a.download=fname;document.body.appendChild(a);a.click();a.remove();
  _arcAfter(D,fname);
}

// v-DC: read EVERYTHING for one client fresh from the database (not the screen copy). null = a read failed.
async function _arcCollect(cid,fromVal,toVal){
  const e=encodeURIComponent(cid),q='client_id=eq.'+e+'&order=date.asc,id.asc';
  let r;
  try{r=await Promise.all([
    sbFetch('clients','GET',null,'select=*&id=eq.'+e),
    sbFetch('lessons','GET',null,'select=*&client_id=eq.'+e),
    sbFetch('bips','GET',null,'select=*&client_id=eq.'+e),
    _sbFetchAll('sessions','select=*&'+q),
    _sbFetchAll('behaviors','select=*&'+q),
    _sbFetchAll('abc_data','select=*&'+q)
  ]);}catch(x){return null;}
  if(r.some(function(x){return !Array.isArray(x);})||!r[0].length)return null;
  const fromDate=fromVal+'-01',toDate=toVal+'-31';
  const inR=function(x){var d=String(x.date||'').slice(0,10);return d>=fromDate&&d<=toDate;};
  const staff={};(DB.users||[]).forEach(function(u){staff[u.id]=u.name;});
  return {kind:'care-binder-archive',v:1,app:APP_VERSION,made:_todayLocal(),madeBy:(currentUser&&currentUser.name)||'',
    from:fromVal,to:toVal,fromDate:fromDate,toDate:toDate,staff:staff,
    client:rowToClient(r[0][0]),lessons:r[1].map(rowToLesson),bips:r[2].map(rowToBIP),
    sessions:r[3].map(rowToSession).filter(inR),behaviors:r[4].map(rowToBehavior).filter(inR),abc:r[5].map(rowToABC).filter(inR)};
}

// v-DC: the archive file = the complete record (as data) + a read-only viewer that shows every tab, offline.
function buildOfflineArchiveHTML(D){
  const json=JSON.stringify(D).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
  const title=esc((D.client&&D.client.name)||'')+' — Archive '+esc(D.from)+' to '+esc(D.to);
  return '<!DOCTYPE html>\n<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+'</title></head><body>'
    +'<div id="arc-root"><p style="font-family:sans-serif;padding:20px">Opening the archive… If nothing appears, open this file in Safari or Chrome.</p></div>'
    +'<script type="application/json" id="arc-data">'+json+'<\/script>'
    +'<script>'+_arcViewer.toString()+'\ntry{_arcViewer(JSON.parse(document.getElementById("arc-data").textContent));}catch(e){document.getElementById("arc-root").innerHTML="<p style=\\"font-family:sans-serif;color:#b23a2a;padding:20px\\">This archive could not be shown ("+String(e&&e.message||e).replace(/</g,"&lt;")+"). The complete record is still saved inside this file.</p>";}<\/script>'
    +'</body></html>';
}

// v-DC: after the download: Keep (default) or Remove, inside the app. Never a browser pop-up (it can close by itself).
let _arcPending=null;
function _arcAfter(D,fname){
  _arcPending=D;const n=D.sessions.length,b=D.behaviors.length,a=D.abc.length;
  modal('<div><h3 style="margin-bottom:10px">📦 Archive file made</h3>'
    +'<p style="font-size:.88rem;margin-bottom:8px">It is in your Downloads as <strong>'+esc(fname)+'</strong>. Please open it and check it shows this client’s tabs.</p>'
    +'<p style="font-size:.82rem;color:var(--muted);margin-bottom:6px">In the file: '+n+' session'+(n===1?'':'s')+', '+b+' behavior log entr'+(b===1?'y':'ies')+', '+a+' ABC entr'+(a===1?'y':'ies')+', plus the case info, every lesson and BIP, all notes and School Shadow.</p>'
    +'<div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;margin-top:16px">'
    +'<button class="btn btn-outline" style="color:#a3392b;border-color:#e6b4ab" onclick="_arcDelAsk()">Remove from the binder…</button>'
    +'<button class="btn btn-primary" onclick="_arcKeep()">Keep everything in the binder</button></div></div>');
}
function _arcKeep(){_arcPending=null;closeModal();toast('✓ Archive saved — everything is still in the binder.');}
function _arcDelAsk(){
  const D=_arcPending;if(!D){closeModal();return;}const n=D.sessions.length,b=D.behaviors.length,a=D.abc.length,t=n+b+a;
  modal('<div><h3 style="margin-bottom:10px;color:#a3392b">Remove '+t+' record'+(t===1?'':'s')+' from the binder?</h3>'
    +'<p style="font-size:.88rem;margin-bottom:8px">This removes '+n+' session'+(n===1?'':'s')+', '+b+' behavior log entr'+(b===1?'y':'ies')+' and '+a+' ABC entr'+(a===1?'y':'ies')+' ('+esc(D.from)+' to '+esc(D.to)+') from the database, for everyone. <strong>It cannot be undone.</strong></p>'
    +'<p style="font-size:.82rem;color:var(--muted);margin-bottom:6px">Only do this after you have opened the archive file and checked it. Case info, lessons, BIPs, notes and School Shadow stay in the binder.</p>'
    +'<div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;margin-top:16px">'
    +'<button class="btn btn-outline" onclick="_arcAfter(_arcPending,\'the archive file\')">Back</button>'
    +'<button class="btn" style="background:#a3392b;color:#fff" onclick="_arcDelete()">Yes, remove '+t+' record'+(t===1?'':'s')+'</button></div></div>');
}
async function _arcDelete(){
  const D=_arcPending;_arcPending=null;closeModal();if(!D)return;
  toast('Removing archived records from the database…');
  // v-CI: remove from the screen ONLY what the database confirmed; report honestly if anything could not be removed
  var _kS={},_kB={},_kA={},_bad=0;
  for(const s of D.sessions){if(await _sbDel('sessions',s.id))_kS[s.id]=1;else _bad++;}
  for(const bx of D.behaviors){if(await _sbDel('behaviors',bx.id))_kB[bx.id]=1;else _bad++;}
  for(const ax of D.abc){if(await _sbDel('abc_data',ax.id))_kA[ax.id]=1;else _bad++;}
  DB.sessions=DB.sessions.filter(s=>!_kS[s.id]);
  DB.behaviors=(DB.behaviors||[]).filter(b=>!_kB[b.id]);
  DB.abcData=(DB.abcData||[]).filter(a=>!_kA[a.id]);
  if(_bad)toast('⚠ Archive only partly done: '+_bad+' record'+(_bad>1?'s':'')+' could not be removed from the database and were kept. Your archive file is safe. Please check your connection and run the archive again for the same dates.','error',12000);
  else toast('✓ Archive complete — '+D.sessions.length+' sessions, '+D.behaviors.length+' behavior records, and '+D.abc.length+' ABC entries removed from the database.');
  render();
}

// v-DC: FULL offline archive viewer. This function is copied (as text) into every archive file and runs there,
// offline, on the record saved inside the file. It must stay self-contained: no app helpers, no network.
function _arcViewer(D){
  var E=function(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');};
  var FD=function(d){if(!d)return'';var p=String(d).slice(0,10).split('-');return p.length<3?String(d):p[2]+'.'+p[1]+'.'+p[0].slice(2);};
  var C=D.client||{},from=D.fromDate||'',to=D.toDate||'9999';
  var inP=function(d){d=String(d||'').slice(0,10);return !!d&&d>=from&&d<=to;};
  var who=function(n){if(!n)return'';var st=D.staff||{};return n.authorName||st[n.authorId]||st[n.author]||n.author||n.by||n.byName||'';};
  var byDate=function(a,b){return String(a.date||'').localeCompare(String(b.date||''));};
  var newest=function(a,b){return String(b.date||'').localeCompare(String(a.date||''));};
  var mapList=function(m){if(!m)return[];if(Array.isArray(m))return m.filter(Boolean);return Object.keys(m).map(function(k){return m[k];}).filter(function(x){return x&&typeof x==='object';});};
  var FMT=function(text){return String(text||'').split(/\n+/).filter(function(l){return l.trim();}).map(function(line){line=line.trim();
    if(/^[-•*]\s+/.test(line))return '<div class="bl"><span>▸</span><span>'+E(line.replace(/^[-•*]\s+/,''))+'</span></div>';
    var m=line.match(/^([A-Za-z฀-๿][^:]{0,50}?):(?:\s+(.+))?$/);
    if(m)return '<p><strong>'+E(m[1])+':</strong>'+(m[2]?' '+E(m[2]):'')+'</p>';
    return '<p>'+E(line)+'</p>';}).join('');};
  var box=function(title,body,sub){return '<section class="card"><h3>'+title+(sub?'<small>'+sub+'</small>':'')+'</h3><div class="cb">'+body+'</div></section>';};
  var none=function(t){return '<p class="muted">'+E(t)+'</p>';};
  var kv=function(rows){rows=rows.filter(function(r){return r[1]!=null&&String(r[1]).trim()!=='';});return rows.length?'<table class="kv">'+rows.map(function(r){return '<tr><th>'+E(r[0])+'</th><td>'+(r[2]?r[1]:E(r[1]))+'</td></tr>';}).join('')+'</table>':'';};
  var noteList=function(arr,extra){arr=(arr||[]).slice().sort(newest);if(!arr.length)return none('No notes in this period.');
    return arr.map(function(n){var meta=[FD(n.date),who(n),n.type||'',n.kind||'',n.role||'',extra?extra(n):''].filter(Boolean).map(E).join(' · ');
      return '<div class="note"><div class="nm">'+meta+(n.editedDate?' <em>(edited '+E(FD(n.editedDate))+(n.editedBy?' by '+E(n.editedBy):'')+')</em>':'')+'</div>'+FMT(n.text)+'</div>';}).join('');};
  var table=function(head,rows){if(!rows.length)return '';return '<div class="tw"><table class="grid"><thead><tr>'+head.map(function(h){return '<th>'+E(h)+'</th>';}).join('')+'</tr></thead><tbody>'+rows.map(function(r){return '<tr>'+r.map(function(c){return '<td>'+c+'</td>';}).join('')+'</tr>';}).join('')+'</tbody></table></div>';};
  // simple line graph: pts=[{l:label,v:number}], opts {suffix,color,max}
  var chart=function(pts,o){o=o||{};var n=pts.length;if(!n)return '';var W=640,H=170,pl=40,pr=12,pt=16,pb=46,iW=W-pl-pr,iH=H-pt-pb;
    var mx=o.max||Math.max.apply(null,pts.map(function(p){return p.v;}).concat([1]))*1.2;var col=o.color||'#1f8ec4',suf=o.suffix||'';
    var X=function(i){return pl+(n>1?i*iW/(n-1):iW/2);},Y=function(v){return pt+iH-(v/mx)*iH;};var g='';
    for(var i=0;i<=4;i++){var v=mx/4*i,y=Y(v);g+='<line x1="'+pl+'" y1="'+y+'" x2="'+(pl+iW)+'" y2="'+y+'" stroke="#e6e9ee"/><text x="'+(pl-4)+'" y="'+(y+3)+'" text-anchor="end" font-size="9" fill="#94a0ae">'+(Math.round(v*10)/10)+suf+'</text>';}
    var step=Math.max(1,Math.ceil(n/24));var line=pts.map(function(p,i){return X(i)+','+Y(p.v);}).join(' ');
    pts.forEach(function(p,i){g+='<circle cx="'+X(i)+'" cy="'+Y(p.v)+'" r="3" fill="'+col+'"><title>'+E(p.l)+': '+p.v+suf+'</title></circle>';
      if(i%step===0||i===n-1){var lx=X(i),ly=pt+iH+8;g+='<text transform="rotate(-45,'+lx+','+ly+')" x="'+lx+'" y="'+ly+'" text-anchor="end" font-size="8.5" fill="#6b7280">'+E(p.l)+'</text>';}});
    (o.marks||[]).forEach(function(m){var idx=-1;pts.forEach(function(p,i){if(p.d<m.d)idx=i;});if(idx<0||idx>=n-1)return;var x=(X(idx)+X(idx+1))/2;g+='<line x1="'+x+'" y1="'+pt+'" x2="'+x+'" y2="'+(pt+iH)+'" stroke="#9ca3af" stroke-dasharray="4 3"/><text x="'+(x+3)+'" y="'+(pt+9)+'" font-size="8.5" fill="#6b7280">'+E(m.t)+'</text>';});
    return '<svg viewBox="0 0 '+W+' '+H+'" class="chart"><polyline points="'+line+'" fill="none" stroke="'+col+'" stroke-width="2"/>'+g+'<line x1="'+pl+'" y1="'+pt+'" x2="'+pl+'" y2="'+(pt+iH)+'" stroke="#cdd3db"/><line x1="'+pl+'" y1="'+(pt+iH)+'" x2="'+(pl+iW)+'" y2="'+(pt+iH)+'" stroke="#cdd3db"/></svg>';};
  var first=function(s){return String(s||'').split(' ')[0];};
  var SKIP={id:1,by:1,byId:1,authorId:1,txId:1,tid:1,sdId:1,targetId:1,lessonId:1,ts:1};
  var txt=function(v){if(v==null)return '';if(Array.isArray(v))return v.map(txt).filter(Boolean).join('; ');if(typeof v==='object')return Object.keys(v).filter(function(k){return !SKIP[k]&&v[k]!=null&&v[k]!=='';}).map(function(k){return k+': '+txt(v[k]);}).join(', ');return String(v);};
  var chg=function(m){return [E(FD(m.date)),E(m.label||m.text||m.change||m.reason||m.note||'Plan change'),E(m.byName||(D.staff||{})[m.by]||''),E(m.kind||'')];};
  var scaleTxt=function(sc){if(!sc||typeof sc!=='object')return '';var lb=sc.labels||{};var ks=Object.keys(lb).filter(function(k){return lb[k];});return (sc.min!=null?sc.min:1)+'\u2013'+(sc.max!=null?sc.max:5)+(ks.length?' ('+ks.map(function(k){return k+' '+lb[k];}).join(', ')+')':'');};
  var ST={in_progress:'In progress',mastered:'Mastered',hold:'On hold',archived:'Archived',active:'Active',maintenance:'Maintenance'};var stx=function(s){return ST[s]||s||'';};
  var lessons=(D.lessons||[]).slice().sort(function(a,b){return String(a.name).localeCompare(String(b.name));});
  var sessions=(D.sessions||[]).slice().sort(function(a,b){return String(a.date).localeCompare(String(b.date))||String(a.createdAt||'').localeCompare(String(b.createdAt||''));});
  var lessonById={},targetById={};lessons.forEach(function(l){lessonById[l.id]=l;(l.sds||[]).forEach(function(sd){(sd.targets||[]).forEach(function(t){targetById[t.id]=t;});});});
  var breaks=mapList(C.breaks).filter(function(b){return b.date;}).sort(byDate);
  var brkMarks=breaks.map(function(b){return {d:b.date,t:(b.label||'Break')+(b.days?' · '+b.days+' days':'')};});
  var SETTING={therapy:'1:1 Therapy',shadow:'School Shadow',school:'School visit'},STYPE={individual:'Session',maintenance:'Maintenance probes',overlap:'Overlap'};
  var stimName=function(t,k){var r=(t&&t.stimRename)||{},x=String(k||''),g=0;while(r[x.toLowerCase()]&&g++<20)x=r[x.toLowerCase()];return x;};
  // one recorded target -> readable result
  var val=function(te){if(te.na)return 'N/A';if(te._skipped)return 'skipped';var p=[];
    if(te.pct!=null)p.push(te.pct+'%'+(te.total!=null?' ('+(te.correct!=null?te.correct:'?')+'/'+te.total+')':''));
    if(te.rating!=null)p.push('rating '+te.rating);if(te.count!=null)p.push('count '+te.count);if(te.result)p.push(te.result);
    if(te.steps&&te.steps.length)p.push('steps: '+te.steps.map(function(s,i){return (s.name||s.step||('Step '+(i+1)))+' '+(s.result||'–');}).join(', ')+(te.teachIdx!=null?' (teaching step '+(te.teachIdx+1)+')':''));
    if(te.firstTrial)p.push('first trial '+te.firstTrial);return p.join(' · ')||'—';};
  var tVal=function(te,t,s){if(te.na||te._skipped)return null;if(te.pct!=null)return +te.pct;if(te.rating!=null)return +te.rating;if(te.count!=null)return (t&&t.dataType==='tally'&&s.sessTime)?Math.round(te.count/s.sessTime*10)/10:+te.count;
    if(te.steps&&te.steps.length)return Math.round(te.steps.filter(function(x){return x.result==='+';}).length/te.steps.length*100);return null;};
  var tabs=[];var add=function(id,label,html){tabs.push({id:id,l:label,h:html});};

  /* ── CASE INFO ── */
  (function(){var si=C.schoolInfo||{};var lab={schoolName:'School',academicYear:'Academic year',className:'Class / Room',grade:'Grade',teacher:'Teacher',ta:'TA',shadow:'Shadow',guardian:'Guardian',homeAddr:'Home address',schoolAddr:'School address',language:'Language',meds:'Medication',services:'Other services',daysHours:'Days / hours',breakTime:'Break time',notes:'Notes'};
    var lv=function(v){return Array.isArray(v)?v.map(function(x){return typeof x==='object'&&x?[x.name,x.freq,x.provider].filter(Boolean).join(' · ')||txt(x):String(x);}).filter(Boolean).join('\n'):v;};var rows=Object.keys(lab).map(function(k){return [lab[k],lv(si[k])];});Object.keys(si).forEach(function(k){if(!lab[k]&&typeof si[k]!=='object')rows.push([k,si[k]]);});
    var h=box('Client',kv([['Name',C.name],['Date of birth',C.dob],['Diagnosis',C.diagnosis],['Supervisor',(D.staff||{})[C.supervisor]||C.supervisor],['Archive period',FD(from)+' → '+FD(to)],['Made',FD(D.made)+(D.madeBy?' by '+D.madeBy:'')],['Binder version',D.app]]));
    h+=box('Case Info',kv(rows.map(function(r){return [r[0],r[1]==null?'':FMT(r[1]),1];}))||none('No case info.'));
    var rf=(C.reinforcers||[]).map(function(r){return typeof r==='string'?[E(r),'','']:[E(r.name),E(r.type||''),E(r.note||'')];});
    h+=box('Reinforcers',table(['Reinforcer','Type','Note'],rf)||none('None listed.'));
    var dl=C.driveLinks||{};var dk=Object.keys(dl);
    if(dk.length)h+=box('Linked files',dk.map(function(k){var v=dl[k];var u=typeof v==='string'?v:(v&&v.url)||'';return '<p>'+(lessonById[k]?E(lessonById[k].name)+': ':'')+E(u)+'</p>';}).join(''));
    h+=box('Breaks (sick / absent / holiday)',table(['Date','Label','Days since last session','Added by'],breaks.map(function(b){return [E(FD(b.date)),E(b.label||''),E(b.days!=null?b.days:''),E(b.by||'')];}))||none('No breaks.'));
    var cnt=[['Sessions',sessions.length],['Behavior log entries',(D.behaviors||[]).length],['ABC entries',(D.abc||[]).length],['Lessons',lessons.length],['BIPs',(D.bips||[]).length]];
    h+=box('What this archive holds',kv(cnt.map(function(r){return [r[0],String(r[1])];})));
    add('info','🗂 Case Info',h);})();

  /* ── CHECKLIST: every session, one table per month ── */
  (function(){if(!sessions.length){add('checklist','☑ Checklist',none('No sessions in this period.'));return;}
    var months={};sessions.forEach(function(s){var m=String(s.date).slice(0,7);(months[m]=months[m]||[]).push(s);});var h='';
    Object.keys(months).sort().forEach(function(m){var ss=months[m];
      var head='<tr><th class="sticky">Lesson</th>'+ss.map(function(s){return '<th>'+E(FD(s.date))+'<br><small>'+E(first(s.txName))+'</small></th>';}).join('')+'</tr>';
      var rows=lessons.map(function(l){return '<tr><td class="sticky">'+E(l.name)+'</td>'+ss.map(function(s){var ld=(s.lessonData||[]).find(function(x){return x.lessonId===l.id;});var v='';
        if(ld){var nm=(ld.targets||[]).filter(function(t){return t.dataType!=='maintenance';});if(nm.length)v=nm.every(function(t){return t.na;})?'<span class="na">N/A</span>':'<span class="ok">✓</span>';else if(ld.stim)v='<span class="ok">✓</span>';}
        return '<td class="c">'+v+'</td>';}).join('')+'</tr>';}).join('');
      h+=box(E(m),'<div class="tw"><table class="grid chk"><thead>'+head+'</thead><tbody>'+rows+'</tbody></table></div>');});
    add('checklist','☑ Checklist',h);})();

  /* ── SESSIONS: every session in full ── */
  (function(){var beh=D.behaviors||[],abc=D.abc||[],bipName={};(D.bips||[]).forEach(function(b){bipName[b.id]=b.name;});
    var h=sessions.slice().reverse().map(function(s){var body=kv([['Therapist',s.txName],['Hours',s.sessTime],['Type',STYPE[s.sessType]||s.sessType],['Setting',SETTING[s.setting]||s.setting],['Saved',s.createdAt?String(s.createdAt).replace('T',' ').slice(0,16):'']]);
      if(s.notes)body+='<h4>Session notes</h4>'+FMT(s.notes);if(s.parentNote)body+='<h4>Parent note</h4>'+FMT(s.parentNote);
      (s.lessonData||[]).forEach(function(ld){var l=lessonById[ld.lessonId];
        var rows=(ld.targets||[]).map(function(te){return [E(te.targetName||(targetById[te.targetId]||{}).name||''),E(te.dataType||''),E(val(te))];});
        body+='<h4>'+E(ld.lessonName||(l&&l.name)||'Lesson')+'</h4>'+(ld.note?'<div class="note">'+FMT(ld.note)+'</div>':'')+table(['Target','Type','Result'],rows);
        if(ld.stim)Object.keys(ld.stim).forEach(function(tid){var t=targetById[tid],m=ld.stim[tid]||{};var ks=Object.keys(m).filter(function(k){return m[k];});
          if(ks.length)body+='<p><strong>Stimuli – '+E((t&&t.name)||'')+':</strong> '+ks.map(function(k){return E(stimName(t,k))+' '+E(m[k]);}).join(', ')+'</p>';});});
      (s.bipData||[]).forEach(function(b){body+='<p><strong>BIP:</strong> '+E(txt(b))+'</p>';});
      (s.abcData||[]).forEach(function(a){body+='<p><strong>ABC:</strong> '+E(txt(a))+'</p>';});
      var bx=beh.filter(function(b){return b.date===s.date&&(!b.txId||!s.txId||b.txId===s.txId);});
      if(bx.length)body+='<h4>Behavior logged this day</h4>'+table(['Behavior','Count','Rate','Duration','Notes'],bx.map(function(b){return [E(bipName[b.bipId]||''),E(b.count!=null?b.count:''),E(b.rate!=null?b.rate+'/hr':''),E(b.duration!=null?b.duration+' min':''),FMT(b.notes)];}));
      var ax=abc.filter(function(a){return a.date===s.date&&(!a.txId||!s.txId||a.txId===s.txId);});
      if(ax.length)body+='<h4>ABC this day</h4>'+table(['A','B','C','Narrative'],ax.map(function(a){return [E(a.a),E(a.b),E(a.c),FMT(a.narrative)];}));
      return '<details class="card"><summary><strong>'+E(FD(s.date))+'</strong> · '+E(s.txName||'')+' · '+E(SETTING[s.setting]||s.setting||'')+(s.sessType&&s.sessType!=='individual'?' · '+E(STYPE[s.sessType]||s.sessType):'')+'</summary><div class="cb">'+body+'</div></details>';}).join('');
    add('sessions','📝 Sessions',(h?'<p class="muted">Newest first. Tap a session to open it. Printing opens them all.</p>'+h:none('No sessions in this period.')));})();

  /* ── PROGRAM: every lesson, its setup, notes, history and graphs ── */
  (function(){var PH={acquisition:'Acquisition',dt:'DT',maintenance:'Maintenance',hold:'On hold',archived:'Archived'};
    var h=lessons.map(function(l){var body=kv([['Phase',PH[l.phase]||l.phase],['Teaching style',l.teachingStyle],['Purpose',l.purpose],['Mastery rule',l.masteryRule?(l.masteryRule.pct+'% for '+l.masteryRule.sessions+' sessions, '+l.masteryRule.therapists+' therapists'):''],['Maintenance schedule',l.maintenanceSchedule],['DT step',l.phase==='dt'?String((l.dtStepIndex||0)+1):'']]);
      var pl=(l.phaseLog||[]).slice().sort(byDate);if(pl.length)body+='<h4>Lesson history</h4>'+table(['Date','From','To','By'],pl.map(function(e){return [E(FD(e.date)),E(PH[e.from]||e.from),E(PH[e.to]||e.to),E(e.byName||'')];}));
      var sn=(l.supNotes||[]).filter(function(n){return inP(n.date);});if(sn.length)body+='<h4>Supervisor notes</h4>'+noteList(sn);
      (l.sds||[]).forEach(function(sd){body+='<div class="sd"><h4>SD: '+E(sd.sd)+'</h4>'+kv([['Response',sd.response],['Teaching style',sd.teachingStyle],['Added',sd.addedDate?FD(sd.addedDate)+(sd.addedKind?' ('+sd.addedKind+')':''):''],['Teaching steps',(sd.teachingSteps||[]).map(function(x){return typeof x==='string'?x:(x.name||x.text||txt(x));}).join(' → ')]]);
        var sdn=(sd.notes||[]).filter(function(n){return inP(n.date);});if(sdn.length)body+='<h5>Target notes</h5>'+noteList(sdn);
        if((sd.modHistory||[]).length)body+='<h5>Changes</h5>'+table(['Date','Change','By','Visit'],sd.modHistory.slice().sort(byDate).map(chg));
        (sd.targets||[]).forEach(function(t){var dates=[['Introduced',t.introducedDate,t.introducedKind],['Mastered',t.masteredDate,t.masteredKind],['Put on hold',t.heldDate,t.heldKind],['Resumed',t.resumedDate,t.resumedKind],['Added',t.addedDate,t.addedKind],['Keep active until',t.keepActiveUntil]].filter(function(x){return x[1];}).map(function(x){return x[0]+' '+FD(x[1])+(x[2]?' ('+x[2]+')':'');}).join(' · ');
          var tb='<div class="tg"><div class="tn">'+E(t.name)+' <span class="pill">'+E(t.dataType)+'</span> <span class="pill">'+E(stx(t.status))+'</span></div>';
          tb+=kv([['Dates',dates],['Trials per session',t.trialCount],['Tally goal',t.tallyGoal!=null?t.tallyGoal+(t.tallyPeriod?' per '+t.tallyPeriod:''):''],['Rating scale',scaleTxt(t.ratingScale)],['TA steps',(t.taSteps||[]).join(' → ')],['Chaining',t.taSteps&&t.taSteps.length?t.chainingMode:''],['Teaching steps',(t.teachingSteps||[]).map(function(x){return typeof x==='string'?x:(x.name||x.text||txt(x));}).join(' → ')],['Note',t.note?t.note+(t.noteDate?' ('+FD(t.noteDate)+')':''):''],['Stimuli list',(t.stimuli||[]).map(function(x){return typeof x==='string'?x:(x.name||txt(x));}).join(', ')]]);
          if((t.dtStepChanges||[]).length)tb+='<h5>DT step changes</h5>'+table(['Date','Change','Reason','Sessions','By','Visit'],t.dtStepChanges.slice().sort(byDate).map(function(c){return [E(FD(c.date)),E(c.from!=null&&c.to!=null?('Step '+(+c.from+1)+' → '+(+c.to+1)):txt(c)),E(c.reason||''),E(c.sessionCount!=null?c.sessionCount:''),E(c.byName||(D.staff||{})[c.by]||''),E(c.kind||'')];}));
          var pts=[];sessions.forEach(function(s){(s.lessonData||[]).forEach(function(ld){if(ld.lessonId!==l.id)return;(ld.targets||[]).forEach(function(te){if(te.targetId!==t.id)return;var v=tVal(te,t,s);if(v!=null)pts.push({d:s.date,l:FD(s.date)+' '+first(s.txName),v:v});});});});
          if(pts.length&&t.dataType!=='checklist'&&t.dataType!=='maintenance')tb+=chart(pts,{suffix:t.dataType==='rating'?'':t.dataType==='tally'?'':'%',max:(t.dataType==='percent'||t.dataType==='ta')?100:null,color:t.dataType==='rating'?'#8b5cf6':t.dataType==='tally'?'#e6a71f':'#1f8ec4',marks:brkMarks});
          var ft=(t.firstTrialData||[]).filter(function(f){return inP(f.date);}).sort(byDate);
          if(ft.length)tb+='<h5>First trial ('+ft.length+')</h5><div class="ft">'+ft.map(function(f){var r=f.result==='+'?'C':f.result==='-'?'I':f.result;return '<span class="d d'+E(r)+'" title="'+E(FD(f.date)+' '+(f.txName||''))+'">'+E(r)+'<small>'+E(FD(f.date))+'<br>'+E(first(f.txName))+'</small></span>';}).join('')+'</div>';
          var sm=t.stepMasteryRecords||{};var smr=[];Object.keys(sm).forEach(function(k){var nm=(t.taSteps||[])[+k]!=null?(+k+1)+'. '+t.taSteps[+k]:(/^\d+$/.test(k)?'Step '+(+k+1):k);(Array.isArray(sm[k])?sm[k]:[sm[k]]).forEach(function(r){smr.push([E(nm),E(r&&r.date?FD(r.date):''),E(r&&r.result!=null?r.result:txt(r)),E(r&&((D.staff||{})[r.txId]||r.txName)||'')]);});});if(smr.length)tb+='<h5>Step mastery records</h5>'+table(['Step','Date','Result','Therapist'],smr);
          body+=tb+'</div>';});
        body+='</div>';});
      return '<details class="card"><summary><strong>'+E(l.name)+'</strong> · '+E(PH[l.phase]||l.phase)+'</summary><div class="cb">'+body+'</div></details>';}).join('');
    add('program','📋 Program',h?'<p class="muted">Every lesson, including on-hold, maintenance and archived ones.</p>'+h:none('No lessons.'));})();

  /* ── MAINTENANCE probes ── */
  (function(){var by={};sessions.forEach(function(s){(s.lessonData||[]).forEach(function(ld){(ld.targets||[]).forEach(function(te){if(te.dataType!=='maintenance')return;var k=ld.lessonId+'|'+te.targetId;(by[k]=by[k]||{l:ld.lessonName,t:te.targetName,rows:[]}).rows.push([E(FD(s.date)),E(s.txName||''),E(val(te))]);});});});
    var ks=Object.keys(by);add('maint','🔁 Maintenance',ks.length?ks.map(function(k){var x=by[k];return box(E(x.t),table(['Date','Therapist','Result'],x.rows),E(x.l));}).join(''):none('No maintenance probes in this period.'));})();

  /* ── STIMULI checklist ── */
  (function(){var h='';lessons.forEach(function(l){(l.sds||[]).forEach(function(sd){(sd.targets||[]).forEach(function(t){
      var rows=[];sessions.forEach(function(s){var ld=(s.lessonData||[]).find(function(x){return x.lessonId===l.id;});var m=ld&&ld.stim&&ld.stim[t.id];if(!m)return;Object.keys(m).forEach(function(k){if(m[k])rows.push([E(FD(s.date)),E(s.txName||''),E(stimName(t,k)),E(m[k])]);});});
      if(rows.length||(t.stimuli||[]).length)h+=box(E(t.name),(t.stimArchive?'<p class="muted">List cleared on '+E(FD(t.stimArchive.at))+'</p>':'')+(table(['Date','Therapist','Stimulus','Mark'],rows)||none('No marks in this period.')),E(l.name));});});});
    if(h)add('stim','🏷 Stimuli',h);})();

  /* ── BEHAVIOR (BIP) ── */
  (function(){var beh=D.behaviors||[];var lab={description:'Description',antecedent:'Antecedent strategies',competing:'Competing behavior',replacement:'Replacement behavior',teachingStrategy:'Teaching strategy',consequence:'Consequence strategies',extinction:'Extinction',safety:'Safety',goal:'Goal',baseline:'Baseline',supNote:'Supervisor note'};
    var h=(D.bips||[]).map(function(b){var logs=beh.filter(function(x){return x.bipId===b.id;}).sort(byDate);
      var body=kv([['Setting',SETTING[b.setting]||b.setting],['Shows in',(b.appearsIn||[]).join(', ')],['Functions',(b.functions||[]).join(', ')],['Measured by',(b.measurements||[b.measurement]).filter(Boolean).join(', ')],['Created',FD(b.createdDate)]]);
      Object.keys(lab).forEach(function(k){if(b[k]&&String(b[k]).trim())body+='<h5>'+lab[k]+'</h5>'+FMT(b[k]);});
      if((b.breaks||[]).length)body+='<h5>Plan breaks</h5>'+table(['Date','Reason'],b.breaks.map(function(x){return [E(FD(x.date)),E(x.reason||'')];}));
      if((b.modHistory||[]).length)body+='<h5>Plan changes</h5>'+table(['Date','Change','By','Visit'],b.modHistory.slice().sort(byDate).map(chg));
      var mk=brkMarks.concat((b.breaks||[]).map(function(x){return {d:x.date,t:x.reason||'Plan change'};}));
      var pc=logs.filter(function(x){return x.count!=null;}).map(function(x){return {d:x.date,l:FD(x.date)+' '+first(x.txName),v:+x.count};});
      var pr=logs.filter(function(x){return x.rate!=null;}).map(function(x){return {d:x.date,l:FD(x.date)+' '+first(x.txName),v:+x.rate};});
      var pd=logs.filter(function(x){return x.duration!=null;}).map(function(x){return {d:x.date,l:FD(x.date)+' '+first(x.txName),v:+x.duration};});
      if(pc.length)body+='<h5>Count</h5>'+chart(pc,{color:'#d84a3a',marks:mk});if(pr.length)body+='<h5>Rate (per hour)</h5>'+chart(pr,{color:'#c2410c',marks:mk});if(pd.length)body+='<h5>Duration (minutes)</h5>'+chart(pd,{color:'#e6a71f',suffix:'m',marks:mk});
      body+='<h5>All entries ('+logs.length+')</h5>'+(table(['Date','Setting','Count','Rate','Duration','Avg duration','Function','Therapist','Notes'],logs.map(function(x){return [E(FD(x.date)),E(SETTING[x.setting]||x.setting||''),E(x.count!=null?x.count:''),E(x.rate!=null?x.rate:''),E(x.duration!=null?x.duration:''),E(x.avgDuration!=null?x.avgDuration:''),E(x.function||''),E(x.txName||''),FMT(x.notes)];}))||none('No entries in this period.'));
      return '<details class="card" open><summary><strong>'+E(b.name)+'</strong></summary><div class="cb">'+body+'</div></details>';}).join('');
    var bn=(C.behaviorNotes||[]).filter(function(n){return inP(n.date);});
    h+=box('Behavior notes',noteList(bn));
    add('bip','🔔 Behavior',h);})();

  /* ── ABC ── */
  (function(){var a=(D.abc||[]).slice().sort(byDate);add('abc','🔠 ABC',table(['Date','Setting','Therapist','A','B','C','Freq','Duration','Narrative'],a.map(function(x){return [E(FD(x.date)),E(SETTING[x.setting]||x.setting||''),E(x.txName||''),E(x.a),E(x.b),E(x.c),E(x.frequency!=null?x.frequency:''),E(x.duration!=null?x.duration+' min':''),FMT(x.narrative)];}))||none('No ABC entries in this period.'));})();

  /* ── NOTES ── */
  add('supnotes','💬 Sup Notes',noteList((C.notes||[]).filter(function(n){return inP(n.date);})));
  add('team','🗨 Team Notes',noteList((C.commNotes||[]).filter(function(n){return inP(n.date);})));

  /* ── SCHOOL SHADOW ── */
  (function(){var ss=C.schoolShadow;if(!ss||typeof ss!=='object'){return;}var h='';var DAYS=['mon','tue','wed','thu','fri'],DL={mon:'Mon',tue:'Tue',wed:'Wed',thu:'Thu',fri:'Fri'};
    var tmin=function(t){var m=String(t||'').match(/(\d{1,2})[:.]?(\d{2})?/);return m?(+m[1])*60+(+(m[2]||0)):9999;};
    var slots=(ss.slots||[]).slice().sort(function(a,b){return tmin(a.time)-tmin(b.time);});var grid=ss.grid||{};
    if(slots.length)h+=box('Timetable',table(['Time'].concat(DAYS.map(function(d){return DL[d];})),slots.map(function(sl){return [E(sl.time)].concat(DAYS.map(function(d){return E((grid[d]||{})[sl.id]||'');}));})));
    var tl=function(arr){return table(['Target','SD','R','Type','Status','Added'],(arr||[]).map(function(t){return [E(t.name),E(t.sd||''),E(t.r||''),E(t.kind==='rating'?('rating '+scaleTxt(t.scale)):'first trial'),E(stx(t.status)),E(t.addedDate?FD(t.addedDate):'')];}));};
    var tn={};(ss.targets||[]).concat(ss.net||[]).forEach(function(t){tn[t.id]=t.name;});var sl={};slots.forEach(function(s){sl[s.id]=s.time;});
    h+=box('School targets',tl(ss.targets)||none('None.'))+box('NET targets',tl(ss.net)||none('None.'));
    var log=ss.log||{},days=Object.keys(log).filter(inP).sort().reverse();
    if(days.length)h+=days.map(function(d){var e=log[d]||{},cells=e.cells||{};var wd=['sun','mon','tue','wed','thu','fri','sat'][new Date(d+'T00:00').getDay()];var rowsByT={};
      Object.keys(cells).forEach(function(k){var i=k.lastIndexOf('_');var tid=k.slice(0,i),sid=k.slice(i+1);(rowsByT[tid]=rowsByT[tid]||{})[sid]=cells[k];});
      var used=slots.filter(function(s){return Object.keys(rowsByT).some(function(t){return rowsByT[t][s.id]!=null;});});
      var head=['Target'].concat(used.map(function(s){return s.time+((grid[wd]||{})[s.id]?' '+(grid[wd]||{})[s.id]:'');}));
      var rows=Object.keys(rowsByT).map(function(tid){return [E(tn[tid]||tid)].concat(used.map(function(s){return E(rowsByT[tid][s.id]||'');}));});
      return '<details class="card"><summary><strong>'+E(FD(d))+'</strong> · school day'+(e.tx?' · '+E(e.tx):'')+'</summary><div class="cb">'+(table(head,rows)||none('No boxes filled.'))+'</div></details>';}).join('');
    var nl=ss.netLog||{},nd=Object.keys(nl).filter(inP).sort().reverse();
    if(nd.length)h+=box('NET records',table(['Date','Target','Correct','Trials','%','Recorded by'],[].concat.apply([],nd.map(function(d){var x=nl[d]||{},data=x.data||{};return Object.keys(data).map(function(id){var v=data[id]||{};return [E(FD(d)),E(tn[id]||id),E(v.c!=null?v.c:''),E(v.t!=null?v.t:''),E(v.pct!=null?v.pct+'%':''),E(x.tx||'')];});}))));
    h+=box('School notes',noteList((ss.notes||[]).filter(function(n){return inP(n.date);})));
    h+=box('Recommendations',noteList(mapList(ss.recs).filter(function(n){return inP(n.date);})));
    var subj={};mapList(ss.obsSubj).forEach(function(s){subj[s.id]=s.name;});
    h+=box('Observation notes by subject',noteList(mapList(ss.snotes).filter(function(n){return inP(n.date);}),function(n){return subj[n.subj]||n.subj||'';}));
    h+=box('Notes on school targets',noteList(mapList(ss.tnotes).filter(function(n){return inP(n.date);}),function(n){return tn[n.tid]||'';}));
    if(!days.length&&!nd.length&&!slots.length&&!(ss.targets||[]).length)return;
    add('school','🏫 School Shadow',h);})();

  /* ── FULL RECORD ── */
  add('record','💾 Full record','<section class="card"><h3>The complete record</h3><div class="cb"><p>Everything above comes from the complete record saved inside this file: the case, every lesson, BIP, session, behavior log and ABC entry of the period, exactly as the binder stored them. Nothing is left out, even details the pages above do not show.</p><p style="margin-top:10px"><button id="arc-dl" type="button">Download the complete record (.json)</button></p><p class="muted" style="margin-top:8px">Keep this file private: it holds a child’s clinical record.</p></div></section>');

  var st='*{box-sizing:border-box;margin:0;padding:0}body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;background:#eef1f4;color:#1f2733;font-size:14px}'
    +'.top{background:linear-gradient(135deg,#1a6f94,#1f8ec4);color:#fff;padding:14px 18px}.top h1{font-size:1.15rem}.top p{font-size:.8rem;opacity:.9;margin-top:3px}'
    +'.banner{background:#fdf6e3;border-bottom:1px solid #e8c14e;padding:8px 18px;font-size:.8rem;color:#8a6410}'
    +'.tabs{display:flex;gap:2px;background:#fff;border-bottom:2px solid #e6e9ee;padding:0 10px;overflow-x:auto;position:sticky;top:0;z-index:2}.tabs button{padding:10px 12px;font-size:.84rem;color:#6b7280;background:none;border:none;border-bottom:2px solid transparent;margin-bottom:-2px;white-space:nowrap;cursor:pointer;font-family:inherit}.tabs button.on{color:#1f8ec4;border-bottom-color:#1f8ec4;font-weight:700}'
    +'.pane{display:none;padding:14px;max-width:1100px;margin:0 auto}.pane.on{display:block}.pane>h2{display:none}'
    +'.card{background:#fff;border:1px solid #e6e9ee;border-radius:10px;margin-bottom:12px;overflow:hidden}.card h3,.card>summary{background:#f5f6f8;padding:9px 14px;border-bottom:1px solid #e6e9ee;font-size:.92rem;cursor:pointer}.card h3 small{font-weight:400;color:#6b7280;margin-left:8px}.cb{padding:10px 14px}'
    +'h4{font-size:.86rem;margin:12px 0 5px;color:#234b63}h5{font-size:.8rem;margin:10px 0 4px;color:#374151}p{line-height:1.5;margin:0 0 3px}.muted{color:#6b7280;font-size:.82rem;margin-bottom:8px}'
    +'.bl{display:flex;gap:7px;line-height:1.5;margin:0 0 3px}.bl span:first-child{color:#1f8ec4}'
    +'.note{border-left:3px solid #b8dcef;background:#f8fbfd;padding:6px 10px;margin:6px 0;border-radius:0 6px 6px 0}.nm{font-size:.74rem;color:#6b7280;margin-bottom:3px}'
    +'table.kv{border-collapse:collapse;margin:4px 0 6px;width:100%}table.kv th{text-align:left;vertical-align:top;color:#6b7280;font-weight:500;padding:3px 12px 3px 0;width:190px;font-size:.82rem}table.kv td{padding:3px 0;font-size:.85rem}'
    +'.tw{overflow-x:auto;margin:4px 0 8px}table.grid{border-collapse:collapse;font-size:.8rem;min-width:100%}table.grid th{background:#f5f6f8;text-align:left;padding:5px 8px;border-bottom:1px solid #e6e9ee;white-space:nowrap}table.grid td{padding:5px 8px;border-bottom:1px solid #eef1f4;vertical-align:top}'
    +'table.chk td.c,table.chk th{text-align:center}.sticky{position:sticky;left:0;background:#fff;text-align:left!important;min-width:150px}.ok{display:inline-block;width:20px;height:20px;line-height:20px;background:#4fa14a;color:#fff;border-radius:4px}.na{font-size:.65rem;color:#6b7280;background:#e6e9ee;border-radius:4px;padding:2px 4px}'
    +'.sd{border-top:1px solid #eef1f4;margin-top:8px;padding-top:4px}.tg{background:#f5f6f8;border:1px solid #e6e9ee;border-radius:8px;padding:8px 10px;margin:8px 0}.tn{font-weight:600;margin-bottom:4px}.pill{font-size:.7rem;font-weight:400;background:#e6e9ee;border-radius:4px;padding:1px 6px;color:#374151}'
    +'.chart{width:100%;height:auto;display:block;margin:4px 0}.ft{display:flex;flex-wrap:wrap;gap:6px}.ft .d{width:44px;text-align:center;font-weight:700;font-size:.8rem;border-radius:6px;padding:3px 0;background:#eef1f4}.ft .d small{display:block;font-weight:400;font-size:.58rem;color:#6b7280;line-height:1.25}.dC{color:#2f6b2c;background:#e2f2df!important}.dP{color:#8a6410;background:#fbeecb!important}.dI{color:#b23a2a;background:#fbe0da!important}'
    +'pre{white-space:pre-wrap;font-size:.72rem;background:#f5f6f8;padding:6px;border-radius:6px}#arc-dl{padding:8px 14px;border-radius:8px;border:1px solid #1f8ec4;background:#1f8ec4;color:#fff;font-size:.85rem;cursor:pointer}'
    +'@media (max-width:600px){table.kv th{width:120px}.pane{padding:10px}}'
    +'@media print{body{background:#fff}.tabs,#arc-dl{display:none}.pane{display:block!important;page-break-before:always}.pane>h2{display:block;font-size:1.05rem;margin:4px 0 10px}.card{break-inside:auto}.top,.ok,.dC,.dP,.dI{-webkit-print-color-adjust:exact;print-color-adjust:exact}}';
  var html='<style>'+st+'</style><div class="top"><h1>📋 '+E(C.name)+'</h1><p>'+E(C.diagnosis||'')+' · Archive '+E(FD(from))+' → '+E(FD(to))+' · made '+E(FD(D.made))+'</p></div>'
    +'<div class="banner">👁 Read-only archive. Nothing here can be changed. Keep this file private.</div>'
    +'<div class="tabs">'+tabs.map(function(t,i){return '<button type="button" data-t="'+t.id+'"'+(i?'':' class="on"')+'>'+t.l+'</button>';}).join('')+'</div>'
    +tabs.map(function(t,i){return '<div class="pane'+(i?'':' on')+'" id="p-'+t.id+'"><h2>'+t.l+'</h2>'+t.h+'</div>';}).join('');
  var root=document.getElementById('arc-root')||document.body;root.innerHTML=html;document.title=(C.name||'')+' — Archive '+(D.from||'')+' to '+(D.to||'');
  Array.prototype.forEach.call(document.querySelectorAll('.tabs button'),function(b){b.onclick=function(){Array.prototype.forEach.call(document.querySelectorAll('.tabs button,.pane'),function(x){x.classList.remove('on');});b.classList.add('on');document.getElementById('p-'+b.getAttribute('data-t')).classList.add('on');window.scrollTo(0,0);};});
  var opened=[];window.addEventListener('beforeprint',function(){opened=[];Array.prototype.forEach.call(document.querySelectorAll('details:not([open])'),function(d){d.open=true;opened.push(d);});});
  window.addEventListener('afterprint',function(){opened.forEach(function(d){d.open=false;});opened=[];});
  var dl=document.getElementById('arc-dl');if(dl)dl.onclick=function(){var src=document.getElementById('arc-data').textContent;var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([src],{type:'application/json'}));a.download=String(C.name||'client').replace(/[^a-z0-9]/gi,'_')+'_record_'+(D.from||'')+'_to_'+(D.to||'')+'.json';document.body.appendChild(a);a.click();a.remove();};
}


async function restoreArchive(file){
  const r=new FileReader();
  r.onload=async e=>{
    try{
      const arc=JSON.parse(e.target.result);
      const sessions=arc.sessions||[];
      const behaviors=arc.behaviors||[];
      if(!sessions.length&&!behaviors.length){toast('No session data found in file.','error');return;}
      if(!confirm('Load '+sessions.length+' sessions and '+behaviors.length+' behavior records from archive '+arc.archiveUpTo+'?\nThis will merge into current data.'))return;

      // Merge — skip duplicates
      const existIds=new Set(DB.sessions.map(s=>s.id));
      const newSess=sessions.filter(s=>!existIds.has(s.id));
      const existBxIds=new Set(DB.behaviors.map(b=>b.id));
      const newBx=behaviors.filter(b=>!existBxIds.has(b.id));

      // Save to Supabase
      for(const s of newSess) await sbUpsert('sessions',sessionToRow(s));
      for(const bx of newBx) await sbUpsert('behaviors',{id:bx.id,client_id:bx.clientId,bip_id:bx.bipId,date:bx.date,func:bx.function,count:bx.count!=null?bx.count:null,duration:bx.duration!=null?bx.duration:null,avg_duration:bx.avgDuration!=null?bx.avgDuration:null,rate:bx.rate!=null?bx.rate:null,notes:bx.notes,tx_id:bx.txId,tx_name:bx.txName});

      DB.sessions=[...DB.sessions,...newSess].sort((a,b)=>a.date.localeCompare(b.date));
      DB.behaviors=[...DB.behaviors,...newBx].sort((a,b)=>a.date.localeCompare(b.date));

      toast('Restored '+newSess.length+' sessions ✓');
      render();
    }catch(x){toast('Invalid archive file.','error');}
  };
  r.readAsText(file);
}
async function exportDB(){toast('Preparing full export\u2026');const _all=await Promise.all([_sbFetchAll('sessions','select=*&order=date.asc,id.asc'),_sbFetchAll('behaviors','select=*&order=date.asc,id.asc'),_sbFetchAll('abc_data','select=*&order=date.asc,id.asc')]);if(_all.some(function(x){return x===null;})){toast('\u26A0 Full export failed \u2014 check connection and try again','error',6000);return;}const _exp=Object.assign({},DB,{sessions:_all[0].map(rowToSession),behaviors:_all[1].map(rowToBehavior),abcData:_all[2].map(rowToABC)});delete _exp.sessSummary;const b=new Blob([JSON.stringify(_exp,null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='aba_backup_'+_todayLocal()+'.json';a.click();}

