function _svgChart(points,opts){
  if(!points||!points.length)return'';
  points=_brkApply(points);
  opts=opts||{};
  // v-ES (supervisor feedback 16 Dec 2026): a printed graph keeps the newest 15 data points (paper cannot scroll); older points and the
  // break lines among them drop off with them. opts.scroll (screen): every point, drawn wider in a box that opens at the newest end.
  var _dN=points.filter(function(p){return !p.brk;}).length;
  const _mp=opts.maxPts||15; // v-FM: the toilet graph prints up to 4 weeks (maxPts); every other graph keeps 15
  if(!opts.scroll&&_dN>_mp){var _c=0,_cut=0;for(var _k=points.length-1;_k>=0;_k--){if(!points[_k].brk&&++_c===_mp){_cut=_k;break;}}points=points.slice(_cut);}
  const _f=(opts.scroll&&_dN>15)?_dN/15:1;
  const W=Math.round(680*_f),H=130,pad=36;
  const min=opts.min!=null?opts.min:0,max=(opts.max!=null?opts.max:100);
  const color=opts.color||'#1f8ec4',suffix=opts.suffix||'';
  const n=points.length,xStep=(W-pad*2)/Math.max(n-1,1);
  const yS=function(v){return H-pad-((v-min)/((max-min)||1))*(H-pad*2);};
  const ticks=opts.ticks||[min,(min+max)/2,max];
  const grid=ticks.map(function(v){var y=yS(v).toFixed(1);var lab=opts.tickLabel?opts.tickLabel(v):(v+suffix);return '<line x1="'+pad+'" y1="'+y+'" x2="'+(W-pad)+'" y2="'+y+'" stroke="#eef1f4" stroke-width="1"/><text x="'+(pad-4)+'" y="'+y+'" text-anchor="end" dominant-baseline="middle" font-size="9" fill="#94a0ae">'+lab+'</text>';}).join('');
  const mastery=opts.mastery!=null?'<line x1="'+pad+'" y1="'+yS(opts.mastery).toFixed(1)+'" x2="'+(W-pad)+'" y2="'+yS(opts.mastery).toFixed(1)+'" stroke="#22c55e" stroke-width="1.5" stroke-dasharray="5,3"/>':'';
  // A break column ({brk:true,label}) ends the line; the next point starts a new piece (BIP breaks, v-BQ)
  var segs=[],cur=[];points.forEach(function(p,i){if(p.brk){if(cur.length)segs.push(cur);cur=[];}else cur.push((pad+i*xStep).toFixed(1)+','+yS(p.y).toFixed(1));});if(cur.length)segs.push(cur);
  const poly=segs.filter(function(sg){return sg.length>1;}).map(function(sg){return '<polyline points="'+sg.join(' ')+'" fill="none" stroke="'+color+'" stroke-width="2" stroke-linejoin="round"/>';}).join('');
  // v-FM: optional second line (opts.color2): the value p.y2 of each point (toilet graph: independent S next to success S + P). Without color2 nothing changes.
  var poly2='',dots2='';if(opts.color2){var segs2=[],cur2=[];points.forEach(function(p,i){if(p.brk){if(cur2.length)segs2.push(cur2);cur2=[];}else if(p.y2!=null)cur2.push((pad+i*xStep).toFixed(1)+','+yS(p.y2).toFixed(1));else{if(cur2.length)segs2.push(cur2);cur2=[];}});if(cur2.length)segs2.push(cur2);
    poly2=segs2.filter(function(sg){return sg.length>1;}).map(function(sg){return '<polyline points="'+sg.join(' ')+'" fill="none" stroke="'+opts.color2+'" stroke-width="2" stroke-linejoin="round"/>';}).join('');
    dots2=points.map(function(p,i){if(p.brk||p.y2==null)return '';return '<circle cx="'+(pad+i*xStep).toFixed(1)+'" cy="'+yS(p.y2).toFixed(1)+'" r="2.5" fill="'+opts.color2+'" stroke="white" stroke-width="1.5"/>';}).join('');}
  // v-FQ: opts.tidy (Progress Report): a break / plan label close to the one before it goes one line higher, and a date too close to the last date is left out. Without tidy nothing changes.
  // opts.pl (phase lines, js/88): same label step, line colour from p.col, and the last DATA point keeps its date when a line stands after it.
  var _ld=n-1;if(opts.pl)while(_ld>0&&points[_ld].brk)_ld--;
  // Labels that would touch go one to three rows higher (a two-line label fills two rows); _tp = extra room on top so the highest row is never cut off.
  var _up={},_tp=0;if(opts.tidy||opts.pl){var _re=[-999,-999,-999,-999,-999];points.forEach(function(p,i){if(!p.brk)return;
    var _x=pad+i*xStep,_t=p.ph?String(p.label||'Plan implemented').split('\n').slice(0,2):['\u27CB '+(p.label||'break')],_k=_t.length,_fit=p.ph&&opts.phFit;
    var _w=Math.max.apply(null,_t.map(function(q){return q.length;}))*(p.ph?5.4:4.8),_a=(_fit&&_x<pad+52)?_x+3:(_fit&&_x>W-pad-52)?_x-3-_w:_x-_w/2,_r=0,_free=function(r){for(var q=r;q<r+_k;q++)if(_a<_re[q]+4)return false;return true;};
    while(_r<3&&!_free(_r))_r++;for(var _q=_r;_q<_r+_k;_q++)_re[_q]=Math.max(_re[_q],_a+_w);
    _up[i]=_r*11;_tp=Math.max(_tp,21+_r*11+(_k-1)*9-pad);});}
  const brks=points.map(function(p,i){if(!p.brk)return '';var x=(pad+i*xStep).toFixed(1);var _u=_up[i]||0;
    if(p.ph&&(opts.phFit||String(p.label||'').indexOf('\n')>=0)){ // v-FM: phase label on one or two lines (\n); phFit keeps it inside the graph at the left / right edge; p.title = full text on hover
      var _ln=String(p.label||'Plan implemented').split('\n').slice(0,2),_xv=+x,_an='middle',_dx=0;
      if(opts.phFit){if(_xv<pad+52){_an='start';_dx=3;}else if(_xv>W-pad-52){_an='end';_dx=-3;}}
      return '<line x1="'+x+'" y1="'+(pad-8)+'" x2="'+x+'" y2="'+(H-pad)+'" stroke="'+(p.col||'#2f6b2c')+'" stroke-width="1.8" stroke-dasharray="6,4"/>'+_ln.map(function(t,q){return '<text x="'+(_xv+_dx).toFixed(1)+'" y="'+(pad-12-_u-(_ln.length-1-q)*9)+'" text-anchor="'+_an+'" font-size="9" font-weight="700" fill="'+(p.col||'#2f6b2c')+'">'+(q===0&&p.title?'<title>'+esc(p.title)+'</title>':'')+esc(t)+'</text>';}).join('');}
    if(p.ph)return '<line x1="'+x+'" y1="'+(pad-8)+'" x2="'+x+'" y2="'+(H-pad)+'" stroke="#2f6b2c" stroke-width="1.8" stroke-dasharray="6,4"/><text x="'+x+'" y="'+(pad-12)+'" text-anchor="middle" font-size="9" font-weight="700" fill="#2f6b2c">'+esc(p.label||'Plan implemented')+'</text>'; // v-EX
    return '<line x1="'+x+'" y1="'+(pad-8)+'" x2="'+x+'" y2="'+(H-pad)+'" stroke="#9aa3ad" stroke-width="1.5" stroke-dasharray="2,3"/><text x="'+x+'" y="'+(pad-12-_u)+'" text-anchor="middle" font-size="9" fill="#6b7280">\u27CB '+esc(p.label||'break')+'</text>';}).join('');
  const dots=points.map(function(p,i){if(p.brk)return '';return '<circle cx="'+(pad+i*xStep).toFixed(1)+'" cy="'+yS(p.y).toFixed(1)+'" r="3" fill="'+(p.color||color)+'" stroke="white" stroke-width="1.5"/>';}).join('');
  const stp=(opts.readable&&xStep>=30)?1:Math.max(1,Math.ceil(n/(9*_f))); // v-FM: readable graph = a date under every point when there is room
  const labels=points.map(function(p,i){if(p.brk)return '';if(opts.tidy&&i>0&&i<n-1&&(n-1-i)*xStep<34)return '';if(n<=6||i===0||i===_ld||i%stp===0){return '<text x="'+(pad+i*xStep).toFixed(1)+'" y="'+(H-9)+'" text-anchor="middle" font-size="9" fill="#6b7280">'+esc(_mmmD(p.date))+'</text>';}return'';}).join('');
  const _svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 '+(-_tp)+' '+W+' '+(H+_tp)+'" preserveAspectRatio="none" style="width:100%;height:auto;display:block;margin:6px 0"><rect'+(_tp?' y="'+(-_tp)+'"':'')+' width="'+W+'" height="'+(H+_tp)+'" fill="#f9fafb" rx="4"/>'+grid+mastery+brks+poly+poly2+dots+dots2+labels+'</svg>';
  if(_f===1&&!opts.readable)return _svg;   // v-FM: opts.readable (Toilet tab on a phone) = never smaller than its own size, the box scrolls sideways (newest end first)
  // the left axis numbers stay in view while the graph scrolls (same scale: viewBox width pad = pad/680 of the box)
  const _yax='<svg class="chw-yax" xmlns="http://www.w3.org/2000/svg" viewBox="0 '+(-_tp)+' '+pad+' '+(H+_tp)+'" preserveAspectRatio="none" style="width:'+(opts.readable?'max('+pad+'px,'+(Math.round(pad/680*10000)/100)+'%)':(Math.round(pad/680*10000)/100)+'%')+';height:auto;display:block;margin:6px 0" aria-hidden="true"><rect'+(_tp?' y="'+(-_tp)+'"':'')+' width="'+pad+'" height="'+((opts.readable?H-pad+8:H)+_tp)+'" fill="#f9fafb"/>'+ticks.map(function(v){var y=yS(v).toFixed(1);var lab=opts.tickLabel?opts.tickLabel(v):(v+suffix);return '<text x="'+(pad-4)+'" y="'+y+'" text-anchor="end" dominant-baseline="middle" font-size="9" fill="#94a0ae">'+lab+'</text>';}).join('')+'</svg>';
  return '<div class="chw-box"><div class="chw-scroll"><div class="chw-in" style="width:'+(Math.round(_f*1000)/10)+'%'+(opts.readable?';min-width:'+W+'px':'')+'">'+_svg+'</div></div>'+_yax+'</div><div class="chw-hint no-print">'+ic('chevron-left',12)+(opts.readable?' On a small screen slide sideways, the newest days are at the right':' Newest 15 of '+_dN+' shown, scroll back for older')+'</div>';
}
function _printHtml(html,pdfName){
  let _pf=document.getElementById('_print_frame');if(_pf)_pf.remove();
  _pf=document.createElement('iframe');_pf.id='_print_frame';_pf.style.cssText='position:fixed;left:-10000px;top:0;width:820px;height:1160px;border:none;opacity:0.01';
  document.body.appendChild(_pf);
  _pf.contentDocument.open();_pf.contentDocument.write(html);_pf.contentDocument.close();
  const _old=document.title;document.title=pdfName;
  setTimeout(function(){_pf.contentWindow.focus();_pf.contentWindow.print();setTimeout(function(){document.title=_old;},1500);},400);
}
// Printouts: one text size (11pt) for everything in the body; section headlines 2pt bigger. Graph labels keep their own size.
const _RPT_TYPE_CSS='.rbody *:not(svg):not(svg *){font-size:11pt!important}.rbody .sec-title{font-size:13pt!important}.rbody strong,.rbody b{font-weight:700}.rbody .ldet{margin-left:18px}';
function _reportShell(pdfTitle,subtitle,metaRowsHtml,bodyHtml){
  return '<!DOCTYPE html><html><head><meta charset="UTF-8"><title>'+pdfTitle+'</title>'
    +'<link href="https://fonts.googleapis.com/css2?family=Sarabun:wght@400;600;700&display=swap" rel="stylesheet">'
    +'<style>*{box-sizing:border-box;margin:0;padding:0}body{font-family:"Sarabun",system-ui,sans-serif;color:#1f2733;background:#fff}.page{padding:36px 48px;max-width:760px;margin:0 auto}.letterhead{text-align:center;padding-bottom:14px;margin-bottom:18px;border-bottom:2px solid #1f8ec4}.letterhead h1{font-size:1.15rem;font-weight:700;color:#1f8ec4;letter-spacing:.03em}.letterhead h2{font-size:.95rem;font-weight:600;margin-top:4px;color:#374151}.meta{width:100%;border-collapse:collapse;margin-bottom:20px}.meta td{font-size:.9rem;padding:3px 0}.meta td:first-child{font-weight:700;width:140px;color:#374151}.sec-title{font-size:.75rem;font-weight:800;text-transform:uppercase;letter-spacing:.07em;color:#6b7280;border-bottom:1.5px solid #e6e9ee;padding-bottom:5px;margin:20px 0 10px}.lesson-title{font-size:.82rem;font-weight:800;color:#1f8ec4;border-bottom:1.5px solid #b8dcef;padding-bottom:4px;margin:16px 0 8px}ul{margin:0 0 8px 20px}li{font-size:.86rem;line-height:1.55;margin-bottom:3px}p{font-size:.86rem;line-height:1.55;margin-bottom:5px}.footer{margin-top:36px;border-top:1px solid #e6e9ee;padding-top:12px;text-align:center;font-size:.7rem;color:#6b7280;line-height:1.7}@media print{.page{padding:20px 28px}}'+_RPT_TYPE_CSS+'</style></head><body>'
    +'<div class="page"><div class="letterhead"><img src="'+CARE_LOGO_URL+'" alt="CARE" style="height:58px;display:block;margin:0 auto 6px"><h1>CARE Learning Center Skills Enhancement School</h1><h2>'+esc(subtitle)+'</h2></div>'
    +'<table class="meta">'+metaRowsHtml+'</table>'+'<div class="rbody">'+bodyHtml+'</div>'
    +'<div class="footer">โรงเรียน เสริมทักษะ แคร์ เลิร์นนิ่ง เซ็นเตอร์, 296/1-3 พระราม 3 ซอย 14, ถนน พระราม 3, บางโคล่, บางคอแหลม กรุงเทพฯ 10120<br>CARE Learning Center Skills Enhancement School, 296/1-3 Rama3 Soi 14, Rama 3 Road, Bangkhlo, Bangkholaem, Bangkok 10120, Thailand<br>+66 (0) 2 689 1818, (0) 81 924 2238 | contact.info@carethailand.co.th | facebook.com/CAREThailandSchool | www.carethailand.co.th</div>'
    +'</div></body></html>';
}
// ── Day report + Print BIP (v-AQ). READ-ONLY: these functions only read DB and print — they never save anything. ──
function _drDaysBefore(d,n){var t=new Date(d+'T00:00');t.setDate(t.getDate()-n);return t.getFullYear()+'-'+('0'+(t.getMonth()+1)).slice(-2)+'-'+('0'+t.getDate()).slice(-2);}
// BIP plan section (label + text): same look in the app and on the printed BIP (v-BV)
function _bipBlock(label,val){
  if(!val||!val.trim())return'';
  const lines=val.split(/\n+/).filter(s=>s.trim());
  // Group lines: plain text → <p>, dash-prefixed → styled list items
  let bodyHtml='';
  // v-EV: text styling (bold / underline / highlights) -> the same lines through _rtFmt (js/85); text without tags: unchanged below
  if(_rtHas(val))bodyHtml=_rtFmt(val,'bip');
  else lines.forEach(function(line){
    const isBullet=line.match(/^[-•*]\s+/);
    if(isBullet){
      const txt=line.replace(/^[-•*]\s+/,'');
      bodyHtml+='<div style="display:flex;gap:7px;margin:0 0 6px 0;font-size:.84rem;line-height:1.55">'
        +'<span style="color:#1f8ec4;flex-shrink:0;margin-top:2px">▸</span>'
        +'<span>'+esc(txt)+'</span></div>';
    } else {
      const _lbM=line.match(/^([A-Za-z][^:]{1,50}?):(?:\s+(.+))?\s*$/);
      if(_lbM){bodyHtml+='<p style="font-size:.84rem;margin:0 0 7px 0;line-height:1.6;color:#374151"><strong style="color:#1f2733">'+esc(_lbM[1])+':</strong>'+(_lbM[2]?' '+esc(_lbM[2]):'')+'</p>';}
      else{bodyHtml+='<p style="font-size:.84rem;margin:0 0 7px 0;line-height:1.6;font-weight:500;color:#374151">'+esc(line)+'</p>';}
    }
  });
  return '<div style="margin-bottom:12px;border-left:3px solid #1f8ec4;padding:6px 0 2px 12px">'
    +'<div style="font-size:.72rem;font-weight:800;color:#1f8ec4;margin-bottom:6px;text-transform:uppercase;letter-spacing:.06em">'+label+'</div>'
    +bodyHtml+'</div>';
}
// Printed notes use the same look as the screen: bold "Label:", ▸ bullets (v-DA, shares _ssFmt)
function _drParas(txt,rich){return rich&&_rtHas(txt)?_rtFmt(txt,'print'):_ssFmt(txt);} // v-EV: rich = Sup Notes / BIP text keeps its styling on paper
function _drWho(n){return n?' <span style="color:#6b7280;font-size:.85em">— '+esc(n)+'</span>':'';}
function _drUserName(id){var u=(DB.users||[]).find(function(x){return x.id===id;});return u?u.name:'';}
function _drFmtD(d){if(!d)return'';var p=String(d).slice(0,10).split('-');if(p.length<3)return String(d);return ('0'+parseInt(p[2])).slice(-2)+'.'+('0'+parseInt(p[1])).slice(-2)+'.'+p[0].slice(2);} // v-DH: dd.mm.yy everywhere, same as notes (fmtDateShort)
function _drTdVal(t,td){if(td.rating!=null)return 'rating '+td.rating+'/'+_rsOf(t).max;if(td.pct!=null)return Math.round(td.pct)+'%';if(td.firstTrial)return _trLab(td.firstTrial,td.firstNR,td.firstPrompt)+(td.lastTrial?' (last trial '+_trLab(td.lastTrial,td.lastNR,td.lastPrompt)+')':'');if(td.count!=null)return td.count+'';return '';}
function _drCtxLabel(cx){return cx==='shadow'?'School Shadow':'1:1';}
// One target's graph from session entries [{date,sessTime,td}] (already limited to the date window)
// sd, D, from: the phase lines of this target up to day D (js/88)
function _drTargetChart(l,t,entries,sd,D,from){
  var put=function(p){var G=_plGroups(_plAll(sd,t),p,{from:from,to:D});return _plCols(p,G);};
  if(t.dataType==='percent'||t.dataType==='ta'){
    var pp=[];entries.forEach(function(e){if(e.td.pct!=null)pp.push({date:e.date,at:e.at,y:Math.round(e.td.pct)});});
    return pp.length?_svgChart(put(pp),{pl:1,phFit:1,min:0,max:100,ticks:[0,50,100],suffix:'%',mastery:(l.masteryRule&&l.masteryRule.pct)||80,color:'#1f8ec4'}):'';
  }
  if(t.dataType==='rating'){
    var rs=_rsOf(t);var rp=[];entries.forEach(function(e){if(e.td.rating!=null)rp.push({date:e.date,at:e.at,y:e.td.rating});});
    var rt=[];for(var r=rs.min;r<=rs.max;r++)rt.push(r);
    return rp.length?_svgChart(put(rp),{pl:1,phFit:1,min:rs.min,max:rs.max,ticks:rt,color:'#8b5cf6',mastery:_rsGoal(l,t)}):'';
  }
  if(t.dataType==='tally'){
    var tp=[];entries.forEach(function(e){if(e.td.count!=null)tp.push({date:e.date,at:e.at,y:+(e.td.count/(e.sessTime||1)).toFixed(1)});});
    if(!tp.length)return '';
    var mx=Math.max.apply(null,tp.map(function(p){return p.y;}));mx=(mx>0?mx*1.2:5);
    return _svgChart(put(tp),{pl:1,phFit:1,min:0,max:mx,ticks:[0,+(mx/2).toFixed(1),+mx.toFixed(1)],suffix:'/hr',color:'#e6a71f'});
  }
  if(t.dataType==='checklist'){
    var fp=[];entries.forEach(function(e){var nf=normFT(e.td.firstTrial);if(nf==='C')fp.push({date:e.date,at:e.at,y:2,color:'#4fa14a'});else if(nf==='P')fp.push({date:e.date,at:e.at,y:1,color:'#c98a12'});else if(nf==='I')fp.push({date:e.date,at:e.at,y:0,color:'#d84a3a'});});
    return fp.length?_svgChart(put(fp),{pl:1,phFit:1,min:0,max:2,ticks:[0,1,2],tickLabel:function(v){return v===2?'C':v===1?'P':'I';},color:'#1f8ec4'}):'';
  }
  return '';
}
// One graph per measurement for a BIP in one setting (logs already limited to the window and setting)
function _drBipCharts(b,logs,range){
  var names={frequency:'Frequency (count)',duration:'Duration (min)',rate:'Rate (per hr)'};
  var colors={frequency:'#d84a3a',duration:'#1f8ec4',rate:'#c98a12'};
  var goal=(b.goalValue!=null&&b.goalValue!=='')?parseFloat(b.goalValue):null;
  var out='';
  bipMeasList(b).forEach(function(meas){
    var byDate={},order=[];
    // v-EY: on the implemented date, logs saved before / after Implement are two points (Baseline / Intervention)
    logs.forEach(function(x){var v=bipValForMeas(x,meas);if(v==null)return;var k=x.date+(_bipInterv(b,x)?'|i':'|')+'|'+_bipSplit(b,x);if(!byDate[k]){byDate[k]=[];byDate[k].at=_bLogTs(x);order.push(k);}byDate[k].push(v);byDate[k].at=Math.min(byDate[k].at,_bLogTs(x));});
    if(!order.length)return;
    var gp=order.map(function(k){var a=byDate[k];var s=a.reduce(function(p,q){return p+q;},0);return {date:k.split('|')[0],at:a.at,iv:k.indexOf('|i')>0,y:+(meas==='frequency'?s:s/a.length).toFixed(2)};}).sort(function(p,q){return p.date.localeCompare(q.date)||p.at-q.at;});
    var mx=Math.max.apply(null,gp.map(function(p){return p.y;}));if(goal!=null&&goal>mx)mx=goal;mx=(mx>0?mx*1.2:5);
    var suf=meas==='rate'?'/hr':meas==='duration'?'min':'';
    var evs=gp.map(function(pt){return {t:pt.iv?'pi':'p',date:pt.date,p:pt};});
    (Array.isArray(b.breaks)?b.breaks:[]).forEach(function(bk){if(!bk.date)return;if(range&&range.from&&bk.date<range.from)return;if(range&&range.to&&bk.date>range.to)return;evs.push({t:'b',date:bk.date,label:bk.reason||'break'});});
    var _impD=_bipImplDate(b); // v-EX: Plan implemented line (plans before v-EX have none)
    if(_impD&&gp.some(function(q){return !q.iv;})&&(!range||!range.to||_impD<=range.to))evs.push({t:'ph',date:_impD,label:'Plan implemented '+_drFmtD(_impD)});
    var _rk={b:0,p:1,ph:2,pi:3}; // same day: break, Baseline point, the line, Intervention point
    evs.sort(function(a,c){if(a.date!==c.date)return a.date<c.date?-1:1;return _rk[a.t]-_rk[c.t];});
    var cols=[];evs.forEach(function(e){if(e.t==='ph'){cols.push({brk:true,ph:true,label:e.label});return;}if(e.t==='b'){cols.push({brk:true,label:e.label,date:e.date});return;}var prev=cols[cols.length-1];if(prev&&!prev.brk){var gap=Math.round((new Date(e.date+'T00:00')-new Date(prev.date+'T00:00'))/864e5);if(gap>28)cols.push({brk:true,label:Math.round(gap/7)+'w'});}cols.push(e.p);});
    // phase lines of plan edits (js/88), up to the last day of the report
    var G=_plGroups(_bipLines(b),gp,{from:(range&&range.from)||'',to:(range&&range.to)||''});
    G.slice().reverse().forEach(function(g){cols.splice(_bipCol(cols,g.idx,function(c){return !c.brk;},g.items[g.items.length-1].date),0,{brk:true,ph:true,label:_plTwo(g.label),title:g.label,col:g.col});});
    out+='<p style="margin:6px 0 0;font-size:.8rem;font-weight:600;color:'+colors[meas]+'">'+names[meas]+'</p>'
      +_svgChart(cols,Object.assign({min:0,max:mx,ticks:[0,+(mx/2).toFixed(1),+mx.toFixed(1)],suffix:suf,color:colors[meas],mastery:(goal!=null&&!isNaN(goal))?goal:null},G.length?{pl:1,phFit:1}:{}));
  });
  return out;
}
function _drPhaseLabel(e){var nm={acquisition:'Acquisition',dt:'DT',maintenance:'Maintenance',hold:'Hold',archived:'Archived'};
  if(e.to==='hold')return 'Lesson put on hold';if(e.from==='hold')return 'Lesson resumed \u2192 '+(nm[e.to]||e.to);if(e.to==='archived')return 'Lesson archived';
  if(e.to==='acquisition'&&(e.from==='maintenance'||e.from==='archived'))return 'Lesson reintroduced \u2192 Acquisition';return 'Phase: '+(nm[e.from]||e.from)+' \u2192 '+(nm[e.to]||e.to);}
function _drTxNames(date){return [...new Set((DB.sessions||[]).filter(function(s){return s.clientId===selectedClientId&&s.date===date;}).sort(_sessCmp).map(function(s){return s.txName;}).filter(Boolean))].join(', ');}
// v-ES (supervisor feedback 16 Dec 2026): Day report options. By default (any type) only the lessons the supervisor changed that day print,
// without data or graphs. Tick UPDATED = add data + graphs for those lessons only; tick ALL = data + graphs for every lesson (the old box).
// School observation prints only the School part (no 1:1 lessons or 1:1 behaviour) and the same two ticks mean School targets.
function _drOptTxt(type,which){
  var sch=type==='school';
  if(which==='upd')return 'Include UPDATED '+(sch?'School targets':'lessons')+' data &amp; graphs <span style="font-size:.72rem;color:#94a0ae">(only '+(sch?'targets':'lessons')+' you changed that day)</span>';
  return 'Include ALL '+(sch?'School Shadow':'lessons')+' data &amp; graphs <span style="font-size:.72rem;color:#94a0ae">('+(sch?'that day + since the last observation, with dashboard':'that day\u2019s scores + graphs: 4 weeks, or since the last clinic visit')+')</span>';
}
function _rbOneOf(el,otherId){if(el.checked){var o=document.getElementById(otherId);if(o)o.checked=false;}}
function _rbTypeChanged(type){
  var u=document.getElementById('rb-lupd-t'),a=document.getElementById('rb-lgraph-t'),r=document.getElementById('rb-ss-row');
  if(u)u.innerHTML=_drOptTxt(type,'upd');if(a)a.innerHTML=_drOptTxt(type,'all');
  if(r)r.style.display=type==='school'?'none':'flex';
  _rbTlAuto();
}
// v-FK: the Toilet training tick follows the date and type until the person ticks or unticks it themselves
function _rbTlAuto(){
  var cb=document.getElementById('rb-tl'),row=document.getElementById('rb-tl-row');if(!cb||!row)return;
  var c=DB.clients.find(function(x){return x.id===selectedClientId;});
  var t=(document.getElementById('rb-type')||{}).value||'overlap',d=(document.getElementById('rb-date')||{}).value||_workDate();
  row.style.display=t==='school'?'none':'flex';
  if(cb.dataset.auto==='1')cb.checked=typeof _tlPrintAuto==='function'&&_tlPrintAuto(c,d,t);
}
// true when the supervisor changed this lesson on day D in a visit the report shows (KOs = kind filter). Therapist-session items do not count. Read-only.
function _drLessonUpd(l,D,KOs){
  var ok=function(d,k){return d===D&&k!=='session'&&KOs(k);};
  if(ok(l.addedDate,l.addedKind))return true;
  if((l.phaseLog||[]).some(function(e){return ok(e.date,e.kind);}))return true;
  if((l.supNotes||[]).some(function(n){return ok(n.date,n.kind);}))return true;
  return (l.sds||[]).some(function(sd){
    if(ok(sd.addedDate,sd.addedKind))return true;
    if((sd.notes||[]).some(function(n){return ok(n.date,n.kind);}))return true;
    if((sd.modHistory||[]).some(function(m){return ok(m.date,m.kind);}))return true;
    return (sd.targets||[]).some(function(t){
      return (t.note&&ok(t.noteDate,t.noteKind))||ok(t.addedDate,t.addedKind)||(!t.addedDate&&ok(t.introducedDate,t.introducedKind))||ok(t.masteredDate,t.masteredKind)||ok(t.heldDate,t.heldKind)||ok(t.resumedDate,t.resumedKind)||(t.modHistory||[]).concat(t.dtStepChanges||[]).some(function(ch){return ok(ch.date,ch.kind);});
    });
  });
}
function _rbDateChanged(inp){var t=document.getElementById('rb-tx');if(t&&t.dataset.auto==='1')t.value=_drTxNames(inp.value);_rbTlAuto();}
// "Step 2: Random Rotation" — uses the target's own teaching steps, else the SD's (same as Edit Target)
function _drStepLbl(t,sd,i){var st=(t.teachingSteps&&t.teachingSteps.length)?t.teachingSteps:((sd&&sd.teachingSteps)||[]);var n=st[i];return 'Step '+(i+1)+(n?': '+esc(n):'');}
// BIP 4-week summary + trend for the Day report (v-BY). Daily values as on the graph (frequency = day total, rate/duration = day average).
// Uses only data after the latest break / plan change. Trend = best-fit line over the days: change start→end vs the average;
// >20% = Increasing/Decreasing, else Stable; very scattered = Variable; fewer than 4 days = not enough data. Describes the data only.
function _drBipTrend(b,inCx,D,from){
  var ms=bipMeasList(b),meas=ms.indexOf('rate')>=0?'rate':ms[0];
  var suf=meas==='rate'?'/hr':meas==='duration'?' min':'';
  var cut=from,cutWhy='',cutTs=0;
  (Array.isArray(b.breaks)?b.breaks:[]).forEach(function(k){if(k.date&&k.date>cut&&k.date<=D){cut=k.date;cutWhy='break';}});
  // a line with a time (ts) counts once there is a log after it; until then the trend shows the days that led to the change
  (b.modHistory||[]).slice().sort(function(p,q){return (p.ts||0)-(q.ts||0);}).forEach(function(m){if(!m.date||m.date>D||!(m.date>cut||(m.date===cut&&cutWhy==='plan change')))return;if(m.ts&&!inCx.some(function(x){return x.date<=D&&_plAfter(x.date,_bLogTs(x),m);}))return;cut=m.date;cutWhy='plan change';cutTs=m.ts||0;});
  var _impD=_bipImplDate(b);if(_impD&&_impD>cut&&_impD<=D){cut=_impD;cutWhy='plan implemented';} // v-EX
  var byDate={};inCx.forEach(function(x){if(x.date<cut||x.date>D)return;if(cutWhy==='plan change'&&cutTs&&!_plAfter(x.date,_bLogTs(x),{date:cut,ts:cutTs}))return;if(cutWhy==='plan implemented'&&!_bipInterv(b,x))return;/* v-EY */var v=bipValForMeas(x,meas);if(v==null)return;(byDate[x.date]=byDate[x.date]||[]).push(v);});
  var days=Object.keys(byDate).sort();
  var pts=days.map(function(d){var a=byDate[d],t=a.reduce(function(p,q){return p+q;},0);return {d:d,y:meas==='frequency'?t:t/a.length};});
  var r1=function(v){return Math.round(v*10)/10;};
  var goalTxt=b.goal?esc(b.goal):((b.goalValue!=null&&b.goalValue!=='')?esc(String(b.goalValue))+suf:'');
  var head='Last 4 weeks'+(cutWhy?' (since '+cutWhy+' '+_drFmtD(cut)+')':'');
  if(!pts.length)return '<p><strong>'+head+':</strong> no data'+(goalTxt?' · Goal: '+goalTxt:'')+'</p>';
  var n=pts.length,mean=pts.reduce(function(p,q){return p+q.y;},0)/n,hi=Math.max.apply(null,pts.map(function(p){return p.y;}));
  var trend='';
  if(n<4)trend='<span style="color:#6b7280">not enough data for a trend (needs 4 days)</span>';
  else if(mean===0)trend='→ Stable';
  else{
    var t0=new Date(pts[0].d+'T00:00').getTime(),xs=pts.map(function(p){return (new Date(p.d+'T00:00').getTime()-t0)/864e5;});
    var mx=xs.reduce(function(p,q){return p+q;},0)/n,sxx=0,sxy=0;
    xs.forEach(function(x,i){sxx+=(x-mx)*(x-mx);sxy+=(x-mx)*(pts[i].y-mean);});
    var sl=sxx?sxy/sxx:0,a=mean-sl*mx,chg=(sl*(xs[n-1]-xs[0]))/mean;
    var res=Math.sqrt(xs.reduce(function(p,x,i){var e=pts[i].y-(a+sl*x);return p+e*e;},0)/n)/mean;
    trend=res>0.75?'〰 Variable':chg>0.2?'↑ Increasing':chg<-0.2?'↓ Decreasing':'→ Stable';
  }
  return '<p><strong>'+head+':</strong> '+n+' day'+(n===1?'':'s')+' · average '+r1(mean)+suf+' · highest '+r1(hi)+suf+(goalTxt?' · Goal: '+goalTxt:'')+' · <strong>'+trend+'</strong></p>';
}
function _drBehVal(x){return x.count!=null?x.count+'':x.rate!=null?x.rate+'/hr':x.duration!=null?x.duration+' min':'';}
function openReportBuilder(){
  const c=DB.clients.find(function(x){return x.id===selectedClientId;});if(!c)return;
  const today=_workDate(); // a visit for an earlier day opens that day's report
  modal('<div style="max-width:480px">'
   +'<h3 style="margin-bottom:6px">'+ic('printer',18)+' Day report — '+esc(c.name)+'</h3>'
   +'<p style="font-size:.8rem;color:#6b7280;margin-bottom:14px;line-height:1.5">Prints the notes, behavior and the lessons the supervisor changed on the chosen date (no lesson graphs unless ticked below). Supervisor updates are filtered by Type (e.g. Clinic only); School observation prints the School part only.</p>'
   +'<div style="display:grid;grid-template-columns:88px 1fr;gap:9px 10px;align-items:center;font-size:.85rem;margin-bottom:14px">'
     +'<label style="color:#6b7280">Date</label><input id="rb-date" type="date" value="'+today+'" onchange="_rbDateChanged(this)">'
     +'<label style="color:#6b7280">Time</label><input id="rb-time" type="text" placeholder="e.g. 13:30-15:30">'
     +'<label style="color:#6b7280">Therapist</label><input id="rb-tx" type="text" placeholder="(optional)" data-auto="1" oninput="this.dataset.auto=0" value="'+esc(_drTxNames(today))+'">'
     +'<label style="color:#6b7280">Type</label><select id="rb-type" onchange="_rbTypeChanged(this.value)"><option value="overlap">Overlap</option><option value="clinic">Clinic</option><option value="school">School observation</option><option value="all">All visits (whole day)</option></select>'
   +'</div>'
   +'<div style="display:flex;align-items:center;gap:10px;padding:9px 0;border-top:1px solid #eef1f4"><label style="flex:1;display:flex;align-items:center;gap:8px;font-size:.88rem;cursor:pointer"><input type="checkbox" id="rb-lupd" onchange="_rbOneOf(this,\'rb-lgraph\')"> <span id="rb-lupd-t">'+_drOptTxt('overlap','upd')+'</span></label></div>'
   +'<div style="display:flex;align-items:center;gap:10px;padding:9px 0;border-top:1px solid #eef1f4"><label style="flex:1;display:flex;align-items:center;gap:8px;font-size:.88rem;cursor:pointer"><input type="checkbox" id="rb-lgraph" onchange="_rbOneOf(this,\'rb-lupd\')"> <span id="rb-lgraph-t">'+_drOptTxt('overlap','all')+'</span></label></div>'
   +'<div id="rb-ss-row" style="display:flex;align-items:center;gap:10px;padding:9px 0;border-top:1px solid #eef1f4"><label style="flex:1;display:flex;align-items:center;gap:8px;font-size:.88rem;cursor:pointer"><input type="checkbox" id="rb-ss"> Include School Shadow data &amp; graphs <span style="font-size:.72rem;color:#94a0ae">(that day + 4 weeks, with dashboard)</span></label></div>'
   +'<div style="display:flex;align-items:center;gap:10px;padding:9px 0;border-top:1px solid #eef1f4"><label style="flex:1;display:flex;align-items:center;gap:8px;font-size:.88rem;cursor:pointer"><input type="checkbox" id="rb-maint"> Include maintenance probes &amp; stimuli checklist <span style="font-size:.72rem;color:#94a0ae">(last 3 probes; stimuli that day)</span></label></div>'
   +'<div style="display:flex;align-items:center;gap:10px;padding:9px 0;border-top:1px solid #eef1f4;border-bottom:1px solid #eef1f4"><label style="flex:1;display:flex;align-items:center;gap:8px;font-size:.88rem;cursor:pointer"><input type="checkbox" id="rb-reinf"> Add reinforcer list <span style="font-size:.72rem;color:#94a0ae">(whole list)</span></label></div>'
   +((typeof _tlPrintHas==='function'&&_tlPrintHas(c))?'<div id="rb-tl-row" style="display:flex;align-items:center;gap:10px;padding:9px 0;border-bottom:1px solid #eef1f4"><label style="flex:1;display:flex;align-items:center;gap:8px;font-size:.88rem;cursor:pointer"><input type="checkbox" id="rb-tl" data-auto="1" onchange="this.dataset.auto=0"'+(_tlPrintAuto(c,today,'overlap')?' checked':'')+'> <span>Include toilet training <span style="font-size:.72rem;color:#94a0ae">(schedule, that day\u2019s changes and Program notes, toilet reinforcers, 4-week success graph; ticked by itself when changed that day)</span></span></label></div>':'')
   +'<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:16px"><button class="btn btn-primary" onclick="buildAndPrintReport()">Preview / Print</button><button class="btn btn-outline" onclick="closeModal()">Cancel</button></div>'
   +'</div>');
  // In a visit: preselect its type (Clinic / Overlap / School) so the report shows that visit's updates
  try{var _sv=getSupState();if(_sv&&_sv.started&&_sv.clientId===selectedClientId){var _rt=document.getElementById('rb-type');if(_rt){_rt.value=(_sv.setting==='school')?'school':(_sv.supType||'overlap');_rt.dispatchEvent(new Event('change'));}}}catch(e){}
}
// Builds the Day report for o={date,time,tx,type,withData (ALL),updData (UPDATED, v-ES),ssData,maint,reinf}. Used by Report \u2192 Day report AND by Finish & Preview (same format everywhere). Read-only.
function _dayReportHtml(o){
  const c=DB.clients.find(function(x){return x.id===selectedClientId;});if(!c)return null;
  const D=o.date||_todayLocal();
  const from=_drDaysBefore(D,27); // graphs: the 4 weeks up to and including the report day
  const _time=o.time||'',_tx=o.tx||'',_type=o.type||'overlap';
  const subtitle=_type==='school'?'School Observation Notes':_type==='clinic'?'Clinic Notes':_type==='all'?'Supervision Notes':'Overlap Notes';
  // Supervisor updates made in a DIFFERENT visit type that day are left out. Unlabelled items (saved before v-BI) and
  // items made in therapist sessions ('session') always show. Session data and behavior are whole-day.
  const KO=function(k){return !k||k==='session'||_type==='all'||k===_type;};
  // v-CB: school content. With the School Shadow box ticked, all of the day's school notes/updates print, whatever visit they were made in.
  const KOs=function(k){return !!o.ssData||KO(k);};
  const showCx=function(cx){return cx==='shadow'?(_type==='school'||_type==='clinic'||_type==='all'||!!o.ssData):(_type!=='school');};
  let meta='<tr><td>Client:</td><td>'+esc(c.name)+'</td></tr>'
    +'<tr><td>Date:</td><td>'+_drFmtD(D)+'</td></tr>'
    +'<tr><td>Time:</td><td>'+esc(_time)+'</td></tr>'
    +(_tx?'<tr><td>Therapist:</td><td>'+esc(_tx)+'</td></tr>':'')
    +'<tr><td>'+(_type==='overlap'?'Overlapped by':'By')+':</td><td>'+esc(currentUser.name)+'</td></tr>'
    +'<tr><td>Type:</td><td>'+esc(_type==='all'?'all visits':_type)+'</td></tr>';
  const none=function(t){return '<p style="color:#94a0ae;font-style:italic">'+t+'</p>';};
  let body='';
  // 1. Supervisor notes written for this day
  const notes=(c.notes||[]).filter(function(n){return n.type==='supervisor'&&n.date===D&&KO(n.kind);});
  // v-EZ: General notes first (every note before v-EZ is General), then Parent notes under their own label; with no Parent notes the block is exactly as before
  const _nOne=function(n){return '<div style="margin-bottom:8px">'+_drParas(n.text,1)+'</div>';};
  const _nG=notes.filter(function(n){return n.cat!=='parent';}),_nP=notes.filter(function(n){return n.cat==='parent';});
  body+='<div class="sec-title">Notes</div>'+(notes.length?_nG.map(_nOne).join('')+(_nP.length?'<div style="font-weight:700;color:#553a96;margin:8px 0 4px">Parent</div>'+_nP.map(_nOne).join(''):''):none('No supervisor notes on this day.'));
  // 2. Behavior: that day's behavior notes + each BIP/setting with data that day (4-week graphs, labelled 1:1 / School Shadow)
  let bh='';
  const bNotes=(c.behaviorNotes||[]).filter(function(n){return n.date===D;});
  if(bNotes.length)bh+='<div class="lesson-title">Behavior notes</div><div class="ldet">'+bNotes.map(function(n){return '<div style="margin-bottom:6px">'+_drParas(n.text)+'</div>';}).join('')+'</div>';
  (DB.bips||[]).filter(function(b){return b.clientId===selectedClientId;}).forEach(function(b){
    const allB=DB.behaviors.filter(function(x){return x.clientId===selectedClientId&&x.bipId===b.id;});
    const mods=(b.modHistory||[]).filter(function(m){return m.date===D;});
    let shown=false;
    _bipCtxList(b).filter(showCx).forEach(function(cx){
      const inCx=allB.filter(function(x){return _ctx(x.setting)===cx;});
      const dayLogs=inCx.filter(function(x){return x.date===D;});
      bh+='<div class="lesson-title">'+esc(b.name)+' · '+_drCtxLabel(cx)+'</div><div class="ldet">';
      if(!shown&&mods.length)bh+=mods.map(function(m){return '<p><strong>Plan change:</strong> '+esc(m.label||'')+'</p>';}).join('');
      if(!shown&&_bipIsBase(b))bh+='<p><strong>Phase:</strong> Baseline (plan not implemented yet)</p>'; // v-EX
      else if(!shown&&_bipImplDate(b)===D)bh+='<p><strong>Plan implemented today</strong>'+(b.impl.note?': '+esc(b.impl.note):'')+'</p>';
      shown=true;
      if(dayLogs.length)bh+='<p><strong>Today:</strong> '+dayLogs.map(function(x){return esc(_drBehVal(x))+(x.function&&(b.functions||[]).length>1?' ('+esc(bipFnLabel(x.function))+')':'')+(x.txName?' — '+esc(x.txName):'');}).join(', ')+'</p>';
      else{const prevL=inCx.filter(function(x){return x.date<D;}).sort(function(a,b2){return b2.date.localeCompare(a.date);});
        bh+='<p style="color:#6b7280"><strong>Today:</strong> no data'+(prevL.length?' · last recorded '+_drFmtD(prevL[0].date)+' ('+esc(_drBehVal(prevL[0]))+')':' · nothing recorded yet')+'</p>';}
      bh+=_drBipTrend(b,inCx,D,from);
      const win=inCx.filter(function(x){return x.date>=from&&x.date<=D;}).sort(function(a,b2){return a.date.localeCompare(b2.date);});
      bh+=(win.length?_drBipCharts(b,win,{from:from,to:D}):'')+'</div>';
    });
  });
  body+='<div class="sec-title">Behavior</div>'+(bh||none('No behavior notes or data on this day.'));
  // 3. Lessons: anything dated this day + that day's session data (4-week graphs)
  const cs=DB.sessions.filter(function(s){return s.clientId===selectedClientId;});
  const sessD=cs.filter(function(s){return s.date===D;});
  // v-CG: lesson graphs cover the last 4 weeks, or back to the last clinic visit if that is earlier (Clinic / All reports, max 3 months)
  let lfrom=from,_lastClinic='';
  if((o.withData||o.updData)&&(_type==='clinic'||_type==='all')){_lastClinic=_drLastObs(c,D,'clinic');if(_lastClinic){const _cap=_drDaysBefore(D,92);const _f=_lastClinic<_cap?_cap:_lastClinic;if(_f<lfrom)lfrom=_f;}}
  const sessWin=cs.filter(function(s){return s.date>=lfrom&&s.date<=D;});
  const _isSch=_type==='school';
  const withData=!!o.withData&&!_isSch,updOn=!!o.updData&&!_isSch,maintOn=!!o.maint;
  let lh='';
  DB.lessons.filter(function(l){return l.clientId===selectedClientId;}).sort(function(a,b){return (a.name||'').localeCompare(b.name||'');}).forEach(function(l){
    let inner='',stimOnly='';
    const _upd=_drLessonUpd(l,D,KO),showData=withData||(updOn&&_upd); // v-ES
    if(l.addedDate===D&&KO(l.addedKind))inner+='<p style="color:#1a6f94"><strong>New lesson</strong></p>';
    (l.phaseLog||[]).filter(function(e){return e.date===D&&KO(e.kind);}).forEach(function(e){inner+='<p style="color:'+(e.to==='hold'?'#8a6410':'#1a6f94')+'"><strong>'+_drPhaseLabel(e)+'</strong></p>';});
    var _lm={};(l.sds||[]).forEach(function(sd){(sd.modHistory||[]).forEach(function(m){if(m.lv==='lesson'&&m.date===D&&KO(m.kind)&&!_lm[m.id]){_lm[m.id]=1;inner+='<p><strong>Modification (whole lesson):</strong> '+esc(m.label||'')+'</p>';}});}); // the same line sits on every SD: printed once
    (l.supNotes||[]).filter(function(n){return n.date===D&&KO(n.kind);}).forEach(function(n){inner+='<div style="margin:4px 0"><strong>Program note:</strong>'+_drParas(n.text)+'</div>';});
    sessD.forEach(function(s){const ld=(s.lessonData||[]).find(function(x){return x.lessonId===l.id;});if(ld&&ld.note&&String(ld.note).trim())inner+='<div style="margin:4px 0"><strong>Session note'+(s.txName?' ('+esc(s.txName)+')':'')+':</strong>'+_drParas(ld.note)+'</div>';});
    if(showData){try{inner+=_drDtLesson(l,cs,sessD,lfrom,D);}catch(e){console.warn('DT data skipped',e);}}
    const multiSD=(l.sds||[]).length>1;
    (l.sds||[]).forEach(function(sd,si){
      let sdi='';
      if(sd.addedDate===D&&KO(sd.addedKind))sdi+='<p style="color:#1a6f94"><strong>New SD'+(multiSD?'':':')+'</strong> '+(multiSD?'':esc(sd.sd||''))+(sd.response?' <span style="color:#6b7280">(R: '+esc(sd.response)+')</span>':'')+'</p>';
      (sd.notes||[]).filter(function(n){return n.date===D&&KO(n.kind);}).forEach(function(n){sdi+='<div style="margin:4px 0"><strong>'+(multiSD?'Note':'SD note'+(sd.sd?' ('+esc(sd.sd)+')':''))+':</strong>'+_drParas(n.text)+'</div>';});
      (sd.modHistory||[]).filter(function(m){return m.lv!=='lesson'&&m.date===D&&KO(m.kind);}).forEach(function(m){sdi+='<p><strong>Modification:</strong> '+esc(m.label||'')+'</p>';});
      (sd.targets||[]).forEach(function(t){
        if(t.noteDate===D&&KO(t.noteKind)&&t.note)sdi+='<div style="margin:4px 0"><strong>Target note ('+esc(t.name)+'):</strong>'+_drParas(t.note)+'</div>';
        if((t.addedDate===D&&KO(t.addedKind))||(!t.addedDate&&t.introducedDate===D&&KO(t.introducedKind)))sdi+='<p style="color:#1a6f94"><strong>New target:</strong> '+esc(t.name)+'</p>';
        (t.modHistory||[]).filter(function(m){return m.date===D&&KO(m.kind);}).forEach(function(m){sdi+='<p><strong>Modification ('+esc(t.name)+'):</strong> '+esc(m.label||'')+'</p>';});
        if(t.masteredDate===D&&KO(t.masteredKind))sdi+='<p style="color:#2f6b2c"><strong>Mastered:</strong> '+esc(t.name)+'</p>';
        if(t.heldDate===D&&KO(t.heldKind))sdi+='<p style="color:#8a6410"><strong>On hold:</strong> '+esc(t.name)+'</p>';
        if(t.resumedDate===D&&KO(t.resumedKind))sdi+='<p><strong>Resumed:</strong> '+esc(t.name)+'</p>';
        (t.dtStepChanges||[]).filter(function(ch){return ch.date===D&&KO(ch.kind);}).forEach(function(ch){sdi+='<p><strong>Teaching step:</strong> '+esc(t.name)+' — '+_drStepLbl(t,sd,ch.from||0)+' → '+_drStepLbl(t,sd,ch.to||0)+'</p>';});
        const stimDay=[];sessD.forEach(function(s){const ld=(s.lessonData||[]).find(function(x){return x.lessonId===l.id;});const m=ld&&ld.stim&&ld.stim[t.id];if(m)Object.keys(m).forEach(function(k){if(m[k])stimDay.push(esc(_stimResolve(t,k))+' '+esc(m[k]));});});
        if(maintOn&&stimDay.length){var _sl='<p style="margin:6px 0 2px"><strong>'+esc(t.name)+' \u2014 stimuli checklist:</strong> '+stimDay.join(', ')+'</p>';sdi+=_sl;stimOnly+=_sl;}
        if(!showData)return;
        const dayVals=[];
        sessD.forEach(function(s){const ld=(s.lessonData||[]).find(function(x){return x.lessonId===l.id;});if(!ld)return;(ld.targets||[]).forEach(function(td){if(td.targetId===t.id&&!td.na){const v=_drTdVal(t,td);if(v)dayVals.push(esc(v)+(s.txName?' — '+esc(s.txName):''));}});});
        const entries=[];
        sessWin.forEach(function(s){const ld=(s.lessonData||[]).find(function(x){return x.lessonId===l.id;});if(!ld)return;(ld.targets||[]).forEach(function(td){if(td.targetId===t.id&&!td.na)entries.push({date:s.date,at:_sessSavedAt(s),sessTime:s.sessTime,td:td});});});
        if(!dayVals.length&&!entries.length)return; // v-CG: no data that day AND none in the period -> skip
        entries.sort(function(a,b){return a.date.localeCompare(b.date)||a.at-b.at;});
        const _dv=dayVals.length?dayVals.join(', '):(function(){var e=entries[entries.length-1],v=_drTdVal(t,e.td);return '<span style="color:#6b7280">no data on this day · last '+_drFmtD(e.date)+(v?': '+esc(v):'')+'</span>';})();
        sdi+='<p style="margin:8px 0 2px"><strong>'+esc(t.name)+_drStepAt(t,sd,D)+':</strong> '+_dv+'</p>'+_drTargetChart(l,t,entries,sd,D,lfrom);
        // First Trial: the last 4 results up to this day (v-BY)
        const ftAll=[];cs.filter(function(s){return s.date<=D;}).sort(_sessCmp).forEach(function(s){const ld=(s.lessonData||[]).find(function(x){return x.lessonId===l.id;});if(!ld)return;(ld.targets||[]).forEach(function(td){if(td.targetId===t.id&&!td.na&&td.firstTrial)ftAll.push({date:s.date,r:normFT(td.firstTrial),lab:_trLab(td.firstTrial,td.firstNR,td.firstPrompt),nr:!!td.firstNR});});});
        if(ftAll.length)sdi+='<p style="margin:2px 0 6px"><strong>First trial (last '+Math.min(4,ftAll.length)+'):</strong> '+ftAll.slice(-4).map(function(f){var c=_trCol(f.r,f.nr);return '<span style="display:inline-block;padding:0 6px;border-radius:4px;font-weight:700;color:'+c.c+';background:'+c.bg+'">'+esc(f.lab||f.r)+'</span> <span style="color:#6b7280">'+_drFmtD(f.date)+'</span>';}).join(' · ')+'</p>';
      });
      // 2+ SDs: group this SD's updates under an 'SD#:' heading so notes are not mixed up between SDs
      // v-FN: the R (response) prints under the SD, like on the screen (Songg 22 Dec). One SD: its SD / R line shows when lesson data prints.
      const _sdR=sd.response?'<div style="margin:0 0 2px"><strong>R:</strong> '+esc(sd.response)+'</div>':'';
      if(sdi)inner+=multiSD?'<div style="margin:8px 0 2px"><strong>SD'+(si+1)+':</strong> '+esc(sd.sd||'')+'</div>'+_sdR+'<div class="ldet">'+sdi+'</div>'
        :((showData&&(sd.sd||sd.response)?'<div style="margin:8px 0 2px"><strong>SD:</strong> '+esc(sd.sd||'')+'</div>'+_sdR:'')+sdi);
    });
    if(!withData&&!_upd)inner=stimOnly; // v-ES: a lesson the supervisor did not change that day only keeps its (ticked) stimuli / maintenance lines
    if(maintOn){try{inner+=_drMaint(l,cs,D);}catch(e){console.warn('maintenance skipped',e);}}
    if(inner)lh+='<div class="lesson-title">'+esc(l.name)+'</div><div class="ldet">'+inner+'</div>';
  });
  if(lh&&(withData||updOn))lh='<p style="color:#6b7280;margin:0 0 6px">Graphs: '+(lfrom<from&&_lastClinic?'since the last clinic visit ('+_drFmtD(_lastClinic)+')':'last 4 weeks')+'</p>'+lh;
  if(!_isSch)body+='<div class="sec-title">Lessons</div>'+(lh||none(withData?'No lesson updates or session data on this day.':'No lesson changes by the supervisor on this day.')); // v-ES: School observation = School part only
  // v-FK: Toilet training (1:1 only; tick box, ticked by itself when the toilet program was changed that day)
  if(o.toilet&&!_isSch&&typeof _tlReportSec==='function'){try{body+=_tlReportSec(c,D,KO);}catch(e){console.warn('toilet section skipped',e);}}
  // School Shadow observation notes for this day (section only appears when there are some)
  const _ssc=c.schoolShadow||{};
  const ssNotes=(_ssc.notes||[]).filter(function(n){return n.date===D&&KOs(n.kind);});
  const _ssNotesH=ssNotes.length?'<div class="lesson-title">School notes</div><div class="ldet">'+ssNotes.map(function(n){return '<div style="margin-bottom:8px">'+_drParas(n.text)+'</div>';}).join('')+'</div>':'';
  let ssh='';const _ssUpdIds={};
  [['school',_ssc.targets||[],'School target'],['net',_ssc.net||[],'NET']].forEach(function(g){
    g[1].forEach(function(t){
      let ti='';
      if(t.masteredDate===D&&KOs(t.masteredKind))ti+='<p style="color:#2f6b2c"><strong>Mastered</strong></p>';
      if(t.heldDate===D&&KOs(t.heldKind))ti+='<p style="color:#8a6410"><strong>On hold</strong></p>';
      if(t.resumedDate===D&&KOs(t.resumedKind))ti+='<p><strong>Resumed</strong></p>';
      _ssTNotes(_ssc,t.id,g[0]).filter(function(n){return n.date===D&&KOs(n.kind);}).reverse().forEach(function(n){ti+='<div style="margin:4px 0"><strong>Note:</strong>'+_drParas(n.text)+'</div>';});
      if(ti)_ssUpdIds[t.id]=1;
      if(ti)ssh+='<div class="lesson-title">'+g[2]+': '+esc(t.name)+'</div><div class="ldet">'+(g[0]==='net'&&t.sd?'<p style="color:#6b7280">SD: '+esc(t.sd)+'</p>':'')+ti+'</div>';
    });
  });
  // v-ES: on a School observation report the two lesson ticks mean School: ALL = the whole School Shadow data (as the School box), UPDATED = data + graphs
  // only for the School / NET targets the supervisor changed that day (a read-only copy of the setup with just those targets)
  const _ssAll=!!o.ssData||(_isSch&&!!o.withData),_ssUpd=_isSch&&!!o.updData&&!_ssAll;
  if(_ssAll||_ssUpd){try{
    const _lo=_drLastSchoolObs(c,D);
    const ssFrom=_lo?(function(){var f=_drDaysBefore(_lo,-1),cap=_drDaysBefore(D,92);return f<cap?cap:f;})():from;
    const ssLbl=_lo?'Since last observation ('+_drFmtD(_lo)+')':'Last 4 weeks';
    if(_ssAll)ssh=_drSsSummary(_ssc,D,ssFrom,ssLbl)+ssh+_drSsData(_ssc,D,ssFrom,ssLbl);
    else if(Object.keys(_ssUpdIds).length){var _f=Object.assign({},_ssc,{targets:(_ssc.targets||[]).filter(function(t){return _ssUpdIds[t.id];}),net:(_ssc.net||[]).filter(function(t){return _ssUpdIds[t.id];})});ssh+=_drSsData(_f,D,ssFrom,ssLbl);}
  }catch(e){console.warn('school data skipped',e);}}
  // v-CD: recommendations + observation notes by subject (that day) on School observation / All reports, or with the School Shadow box ticked
  let _ssTop=_ssNotesH,_ssEnd='';
  if(_type==='school'||_type==='all'||o.ssData){try{const _ob=_drSsObs(_ssc,D);_ssTop+=_ob.recs;_ssEnd=_ob.subj;}catch(e){console.warn('observation notes skipped',e);}}
  ssh=_ssTop+ssh+_ssEnd;
  if(ssh)body+='<div class="sec-title">School Shadow</div>'+ssh;
  // 4. Reinforcer list (optional, whole list)
  if(o.reinf&&(c.reinforcers||[]).length){
    body+='<div class="sec-title">Reinforcers</div><ul>'+c.reinforcers.map(function(r){return '<li>'+esc(r.name)+(r.type?' ('+esc(r.type)+')':'')+'</li>';}).join('')+'</ul>';
  }
  const _safe=(c.name||'Client').replace(/[^\w฀-๿ ]+/g,' ').replace(/\s+/g,' ').trim()||'Client';
  const pdfName='CARE '+_safe+' day report '+D;
  return {html:_reportShell(pdfName,subtitle,meta,body),pdfName:pdfName};
}
// v-CC: the latest school-observation date before D = latest date of anything made in a 'school' visit
// (notes, target changes, mastery, lesson updates…). '' if none found. Read-only.
function _drLastSchoolObs(c,D){return _drLastObs(c,D,'school');}
// v-CG: latest date before D of anything made in a visit of this kind ('school' / 'clinic' / 'overlap'). Read-only.
function _drLastObs(c,D,kind){
  var best='';
  var walk=function(o,depth){
    if(!o||typeof o!=='object'||depth>8)return;
    if(Array.isArray(o)){o.forEach(function(x){walk(x,depth+1);});return;}
    Object.keys(o).forEach(function(k){
      var v=o[k];
      if(v===kind&&(k==='kind'||/Kind$/.test(k))){
        var d=k==='kind'?o.date:o[k.replace(/Kind$/,'Date')];
        if(typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&d<D&&d>best)best=d;
      }else if(v&&typeof v==='object')walk(v,depth+1);
    });
  };
  walk(c,0);
  (DB.lessons||[]).forEach(function(l){if(l.clientId===c.id)walk(l,0);});
  (DB.bips||[]).forEach(function(b){if(b.clientId===c.id)walk(b,0);});
  return best;
}
// v-CX: Day report block for one School Shadow rating target
function _drRtData(ss,t,D,from,lbl){
  var sc=_ssScale(t),log=ss.log||{};
  var slotById={},slotOrder={};(ss.slots||[]).forEach(function(x){slotById[x.id]=x;});_ssSortSlots(ss.slots).forEach(function(x,i){slotOrder[x.id]=i;});
  var dayCells=function(d){var e=log[d];if(!e)return [];var _tt=_ssTT(ss,d),grid=(_tt.grid&&_tt.grid[_ssWeekday(d)])||{},_sm=_tt===ss?slotById:_ssSlotMap(_tt);var out=[];
    Object.keys(e.cells||{}).forEach(function(k){var v=e.cells[k];if(!/^\d+$/.test(v||''))return;var u=k.indexOf('_');if(u<0||k.slice(0,u)!==t.id)return;var sid=k.slice(u+1);var sl=_sm[sid];out.push({sid:sid,subj:grid[sid]||(sl&&sl.time)||'',v:+v});});
    out.sort(function(a,b){return (slotOrder[a.sid]==null?999:slotOrder[a.sid])-(slotOrder[b.sid]==null?999:slotOrder[b.sid]);});return out;};
  var a=_ssRtAgg(ss,t,function(d){return d>=from&&d<=D;});var today=dayCells(D);
  if(!today.length&&!a.all.n&&(t.status||'active')!=='active')return '';
  var avg=function(L){var sm=0;L.forEach(function(x){sm+=x.v;});return L.length?sm/L.length:null;};
  var ti='';
  if(today.length)ti+='<p><strong>Today:</strong> average '+_ssAvgTxt(avg(today))+' / '+sc.max+(log[D]&&log[D].tx?' · recorded by '+esc(log[D].tx):'')+'</p><p>'+today.map(function(x){return (x.subj?esc(x.subj)+' ':'')+'<span style="display:inline-block;padding:0 6px;border-radius:4px;font-weight:700;color:#1b5f86;background:#e3f1fa">'+x.v+'</span>';}).join(' · ')+'</p>';
  else{var prev=Object.keys(log).filter(function(d){return d<D&&dayCells(d).length;}).sort().pop();ti+='<p style="color:#6b7280"><strong>Today:</strong> no data'+(prev?' · last recorded '+_drFmtD(prev)+' (average '+_ssAvgTxt(avg(dayCells(prev)))+' / '+sc.max+')':' · nothing recorded yet')+'</p>';}
  if(a.all.n)ti+='<p style="margin-top:6px"><strong>'+esc(lbl)+':</strong> '+a.days.length+' school day'+(a.days.length!==1?'s':'')+' · average '+_ssAvgTxt(_ssAvg(a.all))+' / '+sc.max+'</p>'+_ssRtBody(a,t,true);
  return '<div class="lesson-title">School rating data: '+esc(t.name)+'</div><div class="ldet">'+ti+'</div>';
}
// v-CC: school targets summary — current targets + changes from `from` to D (dates shown)
function _drSsSummary(ss,D,from,lbl){
  if(!ss)return '';
  var all=[];(ss.targets||[]).forEach(function(t){all.push({t:t,net:false});});(ss.net||[]).forEach(function(t){all.push({t:t,net:true});});
  if(!all.length)return '';
  var nm=function(x){return esc(x.t.name)+(x.net?' (NET)':(_ssIsRt(x.t)?' (rating)':''));};
  var inW=function(d){return d&&d>=from&&d<=D;};
  var cur=all.filter(function(x){var st=x.t.status||'active';if(x.t.addedDate&&x.t.addedDate>D)return false;if(st==='active')return !(x.t.resumedDate&&x.t.resumedDate>D&&x.t.heldDate&&x.t.heldDate<=D&&x.t.heldDate<x.t.resumedDate);return (st==='mastered'&&x.t.masteredDate&&x.t.masteredDate>D)||(st!=='mastered'&&x.t.heldDate&&x.t.heldDate>D);}); // as of D (a past report must not use today's status)
  var row=function(label,col,key){var L=all.filter(function(x){return inW(x.t[key]);}).sort(function(a,b){return a.t[key].localeCompare(b.t[key]);});
    return L.length?'<p><strong style="color:'+col+'">'+label+':</strong> '+L.map(function(x){return nm(x)+' <span style="color:#6b7280">('+_drFmtD(x.t[key])+')</span>';}).join(' · ')+'</p>':'';};
  var ch=row('Mastered','#2f6b2c','masteredDate')+row('New target','#1a6f94','addedDate')+row('On hold','#8a6410','heldDate')+row('Resumed','#374151','resumedDate');
  var h='<p><strong>Current targets:</strong></p>'+(cur.length?'<ol style="margin:0 0 6px 22px">'+cur.map(function(x){return '<li>'+nm(x)+'</li>';}).join('')+'</ol>':'<p style="color:#6b7280">none active</p>');
  h+=ch?'<p style="margin-top:6px;color:#6b7280">'+esc(lbl)+':</p>'+ch:'<p style="color:#6b7280">No target changes — '+esc(lbl.charAt(0).toLowerCase()+lbl.slice(1))+'.</p>';
  return '<div class="lesson-title">School targets</div><div class="ldet">'+h+'</div>';
}
// School Shadow data for the Day report (v-BZ). Read-only. ss = client.schoolShadow, D = report day, from = 4 weeks back.
function _drSsData(ss,D,from,lbl){
  lbl=lbl||'Last 4 weeks';
  if(!ss)return '';
  var log=ss.log||{},netLog=ss.netLog||{};
  var slotById={};(ss.slots||[]).forEach(function(x){slotById[x.id]=x;});
  var slotOrder={};_ssSortSlots(ss.slots).forEach(function(x,i){slotOrder[x.id]=i;});
  var COL={C:['#2f6b2c','#dff0d8'],P:['#8a6410','#fbeecb'],'-':['#a32d2d','#f8dcdc'],NR:['#5b4a9c','#ece8f7']};
  var badge=function(v,cd){var ok=_ssCodeOk(v,cd);var c=COL[(ok&&cd==='NR')?'NR':v]||['#374151','#eef1f4'];return '<span style="display:inline-block;padding:0 6px;border-radius:4px;font-weight:700;color:'+c[0]+';background:'+c[1]+'">'+esc(ok?cd:(v==='-'?'I':v))+'</span>';}; // v-EO: I / NR / prompt code
  // cells for one target on one day -> [{sid,subj,v}] in timetable order
  var dayCells=function(tid,d){
    var e=log[d];if(!e)return [];var cells=e.cells||{};var _tt=_ssTT(ss,d),grid=(_tt.grid&&_tt.grid[_ssWeekday(d)])||{},_sm=_tt===ss?slotById:_ssSlotMap(_tt);var out=[];
    Object.keys(cells).forEach(function(k){var v=cells[k];if(v!=='C'&&v!=='P'&&v!=='-')return;var u=k.indexOf('_');if(u<0||k.slice(0,u)!==tid)return;var sid=k.slice(u+1);var sl=_sm[sid];out.push({sid:sid,subj:grid[sid]||(sl&&sl.time)||'',v:v,c:(e.codes||{})[k]||''});});
    out.sort(function(a,b){return (slotOrder[a.sid]==null?999:slotOrder[a.sid])-(slotOrder[b.sid]==null?999:slotOrder[b.sid]);});
    return out;
  };
  var winDays=Object.keys(log).filter(function(d){return d>=from&&d<=D;}).sort();
  var html='';
  (ss.targets||[]).forEach(function(t){
    if(_ssIsRt(t)){html+=_drRtData(ss,t,D,from,lbl);return;}
    var today=dayCells(t.id,D);
    var agg={c:0,op:0},subj={},bucket={Morning:{c:0,op:0},Lunch:{c:0,op:0},Afternoon:{c:0,op:0}},pts=[];
    winDays.forEach(function(d){
      var dc=dayCells(t.id,d);if(!dc.length)return;var dd={c:0,op:0};
      dc.forEach(function(x){var inc=function(o){o.op++;if(x.v==='C')o.c++;};inc(dd);inc(agg);if(x.subj){if(!subj[x.subj])subj[x.subj]={c:0,op:0};inc(subj[x.subj]);}var sl=slotById[x.sid];if(sl&&sl.time)inc(bucket[_ssBucket(sl.time)]);});
      pts.push({date:d,y:_ssPctOf(dd)});
    });
    if(!today.length&&!pts.length&&(t.status||'active')!=='active')return;
    var ti='';
    if(today.length){
      var tc=today.filter(function(x){return x.v==='C';}).length;
      ti+='<p><strong>Today:</strong> '+tc+' of '+today.length+' independent ('+Math.round(tc/today.length*100)+'%)'+(log[D]&&log[D].tx?' · recorded by '+esc(log[D].tx):'')+'</p>'
        +'<p>'+today.map(function(x){return (x.subj?esc(x.subj)+' ':'')+badge(x.v,x.c);}).join(' · ')+'</p>';
    }else{
      var prev=Object.keys(log).filter(function(d){return d<D&&dayCells(t.id,d).length;}).sort().pop();
      ti+='<p style="color:#6b7280"><strong>Today:</strong> no data'+(prev?(function(){var pc=dayCells(t.id,prev);var c=pc.filter(function(x){return x.v==='C';}).length;return ' · last recorded '+_drFmtD(prev)+' ('+Math.round(c/pc.length*100)+'%)';})():' · nothing recorded yet')+'</p>';
    }
    if(pts.length){
      ti+='<p style="margin-top:6px"><strong>'+esc(lbl)+':</strong> '+pts.length+' school day'+(pts.length!==1?'s':'')+' · '+_ssPctOf(agg)+'% independent</p>'
        +_svgChart(pts,{min:0,max:100,ticks:[0,50,100],suffix:'%',mastery:80,color:'#1f8ec4'});
      var sRows=Object.keys(subj).sort(function(x,y){return _ssPctOf(subj[y])-_ssPctOf(subj[x]);}).map(function(nm){return _ssBar(nm,_ssPctOf(subj[nm]));}).join('');
      var bRows=['Morning','Lunch','Afternoon'].filter(function(b){return bucket[b].op>0;}).map(function(b){return _ssBar(b,_ssPctOf(bucket[b]));}).join('');
      var hs=101,hS=null;Object.keys(subj).forEach(function(nm){var p=_ssPctOf(subj[nm]);if(p<hs){hs=p;hS=nm;}});
      var hb=101,hB=null;['Morning','Lunch','Afternoon'].forEach(function(b){if(bucket[b].op>0){var p=_ssPctOf(bucket[b]);if(p<hb){hb=p;hB=b;}}});
      if(sRows||bRows)ti+='<div style="-webkit-print-color-adjust:exact;print-color-adjust:exact;display:grid;grid-template-columns:1fr 1fr;gap:16px;margin:8px 0;page-break-inside:avoid">'
        +'<div><div style="font-size:.7rem;text-transform:uppercase;letter-spacing:.04em;color:#94a0ae;margin-bottom:6px">By subject</div>'+(sRows||'<p style="color:#94a0ae">—</p>')+'</div>'
        +'<div><div style="font-size:.7rem;text-transform:uppercase;letter-spacing:.04em;color:#94a0ae;margin-bottom:6px">By time of day</div>'+(bRows||'<p style="color:#94a0ae">—</p>')+'</div></div>';
      if(hS||hB)ti+='<p style="-webkit-print-color-adjust:exact;print-color-adjust:exact;background:#faeeda;border:1px solid #FAC775;border-radius:6px;padding:4px 10px;color:#633806">Hardest: '+(hS?'<strong>'+esc(hS)+' ('+hs+'%)</strong>':'')+(hS&&hB?' &amp; ':'')+(hB?'<strong>'+hB+' ('+hb+'%)</strong>':'')+'</p>';
    }
    html+='<div class="lesson-title">School target data: '+esc(t.name)+'</div><div class="ldet">'+ti+'</div>';
  });
  (ss.net||[]).forEach(function(nn){
    // v-EB: NET is one data point per session (_ssNetGraph / _ssNetPts, js/70): two sessions on one day = two dots
    var pts=_ssNetGraph(netLog,nn.id,from,D).map(function(q){return {date:q.date,y:q.y};});
    var tdp=_ssNetPts(netLog[D],nn.id);
    if(!tdp.length&&!pts.length&&(nn.status||'active')!=='active')return;
    var ni=nn.sd?'<p style="color:#6b7280">SD: '+esc(nn.sd)+(nn.r?' · R: '+esc(nn.r):'')+'</p>':'';
    if(tdp.length)tdp.forEach(function(q,qi){ni+='<p><strong>Today'+(tdp.length>1?' ('+(qi+1)+' of '+tdp.length+')':'')+':</strong> '+q.c+' of '+q.t+' correct ('+q.pct+'%)'+(q.tx?' · recorded by '+esc(q.tx):'')+'</p>';});
    else{var pv=Object.keys(netLog).filter(function(d){return d<D&&_ssNetPts(netLog[d],nn.id).length;}).sort().pop();
      ni+='<p style="color:#6b7280"><strong>Today:</strong> no data'+(pv?' · last recorded '+_drFmtD(pv)+' ('+_ssNetPts(netLog[pv],nn.id).slice(-1)[0].pct+'%)':' · nothing recorded yet')+'</p>';}
    if(pts.length){var nDays=Object.keys(pts.reduce(function(o,q){o[q.date]=1;return o;},{})).length;ni+='<p style="margin-top:6px"><strong>'+esc(lbl)+':</strong> '+nDays+' day'+(nDays!==1?'s':'')+(pts.length!==nDays?' ('+pts.length+' sessions)':'')+' · average '+Math.round(pts.reduce(function(a,q){return a+q.y;},0)/pts.length)+'%</p>'+_svgChart(pts,{min:0,max:100,ticks:[0,50,100],suffix:'%',mastery:80,color:'#1f8ec4'});}
    html+='<div class="lesson-title">NET data: '+esc(nn.name)+'</div><div class="ldet">'+ni+'</div>';
  });
  return html;
}
// v-CA: which teaching step a target was on at date D -> ' (Step 2: name)' or '' if the target has no steps
function _drStepAt(t,sd,D){
  var st=(t.teachingSteps&&t.teachingSteps.length)?t.teachingSteps:((sd&&sd.teachingSteps)||[]);
  if(!st.length)return '';
  var ch=(t.dtStepChanges||[]).slice().sort(function(a,b){return (a.date||'').localeCompare(b.date||'');});
  var idx=t.dtStepIndex||0;
  if(ch.length){var before=ch.filter(function(c){return (c.date||'')<=D;});idx=before.length?(before[before.length-1].to||0):(ch[0].from||0);}
  return ' ('+_drStepLbl(t,sd,idx)+')';
}
// v-CA: DT-phase lesson data for the Day report (lessonData[].dtData). '' when no DT data that day.
function _drDtLesson(l,cs,sessD,from,D){
  var today=[];sessD.forEach(function(s){var ld=(s.lessonData||[]).find(function(x){return x.lessonId===l.id;});if(ld&&ld.dtData)today.push({s:s,d:ld.dtData});});
  var anyWin=cs.some(function(s){return s.date>=from&&s.date<=D&&(s.lessonData||[]).some(function(x){return x.lessonId===l.id&&x.dtData;});});
  if(!today.length&&!anyWin)return ''; // v-CG: graph still shows when the period has DT data
  var ftB=function(r){var c=normFTCol(r);return '<span style="display:inline-block;padding:0 6px;border-radius:4px;font-weight:700;color:'+c.c+';background:'+c.bg+'">'+esc(r==='-'?'−':r)+'</span>';};
  var out=today.map(function(x){var d=x.d;var bits=[];
    if(d.stepName)bits.push('Step '+((d.stepIndex||0)+1)+': '+esc(d.stepName));
    if(d.firstTrial)bits.push('First trial '+ftB(d.firstTrial));
    if(d.total)bits.push(d.correct+' of '+d.total+' correct ('+d.pct+'%)');
    if(x.s.txName)bits.push(esc(x.s.txName));
    return '<p style="margin:8px 0 2px"><strong>DT'+(l.dtType?' · '+esc(l.dtType):'')+':</strong> '+bits.join(' · ')+'</p>';}).join('');
  if(!out)out='<p style="margin:8px 0 2px"><strong>DT'+(l.dtType?' · '+esc(l.dtType):'')+':</strong> <span style="color:#6b7280">no data on this day</span></p>';
  var all=cs.filter(function(s){return s.date<=D;}).sort(_sessCmp).map(function(s){var ld=(s.lessonData||[]).find(function(x){return x.lessonId===l.id;});return ld&&ld.dtData?{date:s.date,d:ld.dtData}:null;}).filter(Boolean);
  var pts=all.filter(function(x){return x.date>=from&&x.d.pct!=null;}).map(function(x){return {date:x.date,y:x.d.pct};});
  if(pts.length)out+=_svgChart(pts,{min:0,max:100,ticks:[0,50,100],suffix:'%',mastery:80,color:'#1f8ec4'});
  var ft=all.filter(function(x){return x.d.firstTrial;}).slice(-4);
  if(ft.length)out+='<p style="margin:2px 0 6px"><strong>First trial (last '+ft.length+'):</strong> '+ft.map(function(x){return ftB(x.d.firstTrial)+' <span style="color:#6b7280">'+_drFmtD(x.date)+'</span>';}).join(' · ')+'</p>';
  return out;
}
// v-CA: maintenance probes — last 3 (+ / P / -) per mastered target, up to D. Maintenance-phase lessons list every
// mastered target ("no probes yet" if none); other lessons only list mastered targets that have probes.
function _drMaint(l,cs,D){
  var isM=l.phase==='maintenance';
  var sorted=cs.filter(function(s){return s.date<=D;}).sort(_sessCmp);
  var col={'+':['#2f6b2c','#e2f2df'],'P':['#8a6410','#fbeecb'],'-':['#b23a2a','#fbe0da']};
  var rows=[];
  (l.sds||[]).forEach(function(sd){(sd.targets||[]).forEach(function(t){
    if(t.status!=='mastered'||_isStimT(t))return;
    var pr=[];sorted.forEach(function(s){var ld=(s.lessonData||[]).find(function(x){return x.lessonId===l.id;});if(!ld)return;(ld.targets||[]).forEach(function(td){if(td.targetId===t.id&&td.dataType==='maintenance'&&td.result)pr.push({date:s.date,r:td.result});});});
    if(!pr.length&&!isM)return;
    rows.push('<p style="margin:2px 0">'+esc(t.name)+': '+(pr.length?pr.slice(-3).map(function(p){var c=col[p.r]||['#374151','#eef1f4'];return '<span style="display:inline-block;padding:0 6px;border-radius:4px;font-weight:700;color:'+c[0]+';background:'+c[1]+'">'+(p.r==='-'?'−':esc(p.r))+'</span> <span style="color:#6b7280">'+_drFmtD(p.date)+'</span>';}).join(' · '):'<span style="color:#6b7280">no probes yet</span>')+'</p>');
  });});
  if(!rows.length)return '';
  return '<div style="margin:8px 0 4px"><strong>Maintenance probes (last 3):</strong></div>'+rows.join('');
}
// v-CG: before printing, add sessions saved on other devices since this client was opened. ADDS ONLY sessions this
// device doesn't have — never replaces or removes one, so nothing on this device can be overwritten. Read-only on the server.
async function _drFetchNewSessions(cid){
  if(!cid||!_clientLoaded[cid])return 0;
  try{
    var rows=await Promise.race([_sbFetchAll('sessions','select=*&client_id=eq.'+encodeURIComponent(cid)+'&order=date.asc,id.asc'),new Promise(function(r){setTimeout(function(){r(null);},8000);})]);
    if(!rows||!Array.isArray(rows))return 0;
    var have={};(DB.sessions||[]).forEach(function(x){if(x&&x.id)have[x.id]=1;});
    var add=rows.map(rowToSession).filter(function(x){return x&&x.id&&x.clientId===cid&&!have[x.id];});
    if(add.length)DB.sessions=(DB.sessions||[]).concat(add);
    return add.length;
  }catch(e){console.warn('session refresh skipped',e);return 0;}
}
async function buildAndPrintReport(){
  const gv=function(id){const e=document.getElementById(id);return e?e.value:'';};
  const gc=function(id){const e=document.getElementById(id);return e?e.checked:false;};
  const opts={date:gv('rb-date')||_todayLocal(),time:gv('rb-time'),tx:gv('rb-tx'),type:gv('rb-type')||'overlap',withData:gc('rb-lgraph'),updData:gc('rb-lupd'),ssData:gv('rb-type')!=='school'&&gc('rb-ss'),maint:gc('rb-maint'),reinf:gc('rb-reinf'),toilet:gv('rb-type')!=='school'&&gc('rb-tl')};
  if(opts.withData||opts.updData){toast('Getting the latest sessions…');await _drFetchNewSessions(selectedClientId);}
  if(opts.toilet&&typeof _tlEnsure==='function')await _tlEnsure(selectedClientId);   // v-FM: the toilet success graph needs this child's trips
  const r=_dayReportHtml(opts);
  if(!r)return;
  closeModal();
  _printHtml(r.html,r.pdfName);
}
// ── Print full BIP (plan + graphs) for a chosen date range ──
function openPrintBIP(){
  const c=DB.clients.find(function(x){return x.id===selectedClientId;});if(!c)return;
  const bips=(DB.bips||[]).filter(function(b){return b.clientId===selectedClientId;});
  if(!bips.length){toast('No BIPs to print');return;}
  const today=_todayLocal();
  modal('<div style="max-width:440px">'
   +'<h3 style="margin-bottom:14px">'+ic('printer',18)+' Print BIP — '+esc(c.name)+'</h3>'
   +'<div style="display:grid;grid-template-columns:88px 1fr;gap:9px 10px;align-items:center;font-size:.85rem;margin-bottom:14px">'
     +'<label style="color:#6b7280">BIP</label><select id="pb-bip"><option value="">All BIPs</option>'+_pbGroups(bips).map(function(g){return '<option value="'+esc(g.name.trim().toLowerCase())+'">'+esc(g.name)+'</option>';}).join('')+'</select>'
     +'<label style="color:#6b7280">Data from</label><input id="pb-from" type="date" value="'+_drDaysBefore(today,90)+'">'
     +'<label style="color:#6b7280">to</label><input id="pb-to" type="date" value="'+today+'">'
   +'</div>'
   +'<div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn btn-primary" onclick="printBIP()">Preview / Print</button><button class="btn btn-outline" onclick="closeModal()">Cancel</button></div>'
   +'</div>');
}
function _pbGroups(bips){
  // Group BIPs that share a name (e.g. a 1:1 'Tantrum' and a School 'Tantrum') so the plan prints once
  var groups=[],byKey={};
  bips.forEach(function(b){var k=(b.name||'').trim().toLowerCase();if(!byKey[k]){byKey[k]={name:b.name,bips:[]};groups.push(byKey[k]);}byKey[k].bips.push(b);});
  groups.forEach(function(g){g.bips.sort(function(x,y){return (_bipCtxList(x)[0]==='shadow'?1:0)-(_bipCtxList(y)[0]==='shadow'?1:0);});});
  return groups;
}
function printBIP(){
  const c=DB.clients.find(function(x){return x.id===selectedClientId;});if(!c)return;
  const gv=function(id){const e=document.getElementById(id);return e?e.value:'';};
  const only=gv('pb-bip'),F=gv('pb-from'),T=gv('pb-to')||_todayLocal();
  const all=(DB.bips||[]).filter(function(b){return b.clientId===selectedClientId;});
  const groups=_pbGroups(all).filter(function(g){return !only||g.name.trim().toLowerCase()===only;});
  const blk=function(label,txt,tx){if(tx)return _bipBlock(label,String(txt||''));return txt&&String(txt).trim()?'<p style="margin:6px 0 1px"><strong>'+label+'</strong></p>'+_drParas(txt,1):'';};
  let body='';
  groups.forEach(function(g){
    // Plan text: first non-empty value, 1:1 version first
    const pick=function(f){for(var i=0;i<g.bips.length;i++){var v=g.bips[i][f];if(Array.isArray(v)?v.length:(v&&String(v).trim()))return v;}return '';};
    const ctxs=[];g.bips.forEach(function(b){_bipCtxList(b).forEach(function(cx){if(ctxs.indexOf(cx)<0)ctxs.push(cx);});});
    ctxs.sort(function(x,y){return (x==='shadow'?1:0)-(y==='shadow'?1:0);});
    body+='<div class="sec-title">'+esc(g.name)+' <span style="font-weight:400;font-size:.85em">('+ctxs.map(_drCtxLabel).join(' + ')+')</span></div>';
    const fns=(pick('functions')||[]).map(function(f){return bipFnLabel(f);}).join(', ');
    const goal=pick('goal'),gd=pick('goalDeadline'),base=pick('baseline');
    let ov=blk('Definition',pick('description'))+(fns?'<p style="margin:6px 0 1px"><strong>Functions:</strong> '+esc(fns)+'</p>':'')
      +(goal?'<p style="margin:6px 0 1px"><strong>Goal:</strong> '+esc(goal)+(gd?' (by '+esc(gd)+')':'')+'</p>':'')
      +(base?'<p style="margin:6px 0 1px"><strong>Baseline:</strong> '+esc(base)+'</p>':'')
      +(function(){var bb=g.bips.find(function(x){return _bipIsBase(x)||_bipImplDate(x);});if(!bb)return '';return '<p style="margin:6px 0 1px"><strong>Phase:</strong> '+(_bipIsBase(bb)?'Baseline (plan not implemented yet)':'Plan implemented '+_drFmtD(_bipImplDate(bb))+(bb.impl.note?' · '+esc(bb.impl.note):''))+'</p>';})(); // v-EX
    const prev=blk('Environment Setup',pick('competing'),1)+blk('Antecedent Modification',pick('antecedent'),1);
    const teach=blk('Replacement Behavior',pick('replacement'),1)+blk('Teaching Strategy',pick('teachingStrategy'),1);
    const resp=blk('Consequence Manipulation',pick('consequence'),1)+blk('Extinction',pick('extinction'),1)+blk('Safety Plan',pick('safety'),1);
    if(ov)body+='<div class="lesson-title">Overview</div><div class="ldet">'+ov+'</div>';
    if(prev)body+='<div class="lesson-title">Prevention</div><div class="ldet">'+prev+'</div>';
    if(teach)body+='<div class="lesson-title">Teaching</div><div class="ldet">'+teach+'</div>';
    if(resp)body+='<div class="lesson-title">Response</div><div class="ldet">'+resp+'</div>';
    const mods=[];g.bips.forEach(function(b){(b.modHistory||[]).forEach(function(m){if(m.date&&(!F||m.date>=F)&&m.date<=T)mods.push(m);});});
    mods.sort(function(x,y){return x.date.localeCompare(y.date);});
    if(mods.length)body+='<div class="lesson-title">Plan changes</div><div class="ldet">'+mods.map(function(m){return '<p>'+_drFmtD(m.date)+' — '+esc(m.label||'')+'</p>';}).join('')+'</div>';
    ctxs.forEach(function(cx){
      g.bips.filter(function(b){return _bipCtxList(b).indexOf(cx)>=0;}).forEach(function(b){
        const logs=DB.behaviors.filter(function(x){return x.clientId===selectedClientId&&x.bipId===b.id&&_ctx(x.setting)===cx&&(!F||x.date>=F)&&x.date<=T;}).sort(function(a,b2){return a.date.localeCompare(b2.date);});
        body+='<div class="lesson-title">Data · '+_drCtxLabel(cx)+'</div><div class="ldet">'
          +(logs.length?'<p style="font-size:.8rem;color:#6b7280">'+logs.length+' record'+(logs.length===1?'':'s')+' from '+_drFmtD(logs[0].date)+' to '+_drFmtD(logs[logs.length-1].date)+'</p>'+_drBipCharts(b,logs,{from:F,to:T}):'<p style="color:#94a0ae;font-style:italic">No data in this range.</p>')+'</div>';
      });
    });
  });
  const meta='<tr><td>Client:</td><td>'+esc(c.name)+'</td></tr>'
    +'<tr><td>Data range:</td><td>'+(F?_drFmtD(F):'start')+' – '+_drFmtD(T)+'</td></tr>'
    +'<tr><td>Printed by:</td><td>'+esc(currentUser.name)+'</td></tr>'
    +'<tr><td>Printed on:</td><td>'+_drFmtD(_todayLocal())+'</td></tr>';
  const _safe=(c.name||'Client').replace(/[^\w฀-๿ ]+/g,' ').replace(/\s+/g,' ').trim()||'Client';
  const pdfName='CARE '+_safe+' BIP '+T;
  closeModal();
  _printHtml(_reportShell(pdfName,'Behavior Intervention Plan',meta,body),pdfName);
}

