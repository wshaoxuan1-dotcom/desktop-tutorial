'use strict';
const Review=(()=>{
 const fields=[
 ['Output Voltage','输出电压','V'],['Output Current','输出电流','A'],
 ['Voltage - Supply','供电范围','V'],['Capacitance','电容量','F'],
 ['Resistance','阻值','Ω'],['Voltage Rated','额定电压','V'],
 ['Tolerance','容差'],['Output Type','输出类型'],['Operating Temperature','温度范围'],
 ['Power(Watts)','功率','W'],['Temperature Coefficient','温度系数'],
 ['Voltage Dropout','压差'],['Output Configuration','输出极性'],
 ['Number of Resistors','电阻器数'],['Circuit Type','内部连接'],['Inductance','电感量','H']
 ];
 const tidy=v=>String(v??'').trim();
 const norm=v=>tidy(v).toUpperCase();
 function resistance(v){
  const s=tidy(v).replace(/\s+/g,'').replace(/(?:Ω|[Oo][Hh][Mm][Ss]?)$/,'');
  // RKM codes: 4K7, R22, 10K. Keep m (milli) distinct from M (mega).
  const m=s.match(/^(\d*)([RrKkMm])(\d*)$/);
  if(m&&(m[1]||m[3]))return (m[1]||'0')+(m[3]?'.'+m[3]:'')+(/[Rr]/.test(m[2])?'':m[2])+'Ω';
  if(/^\d+(?:\.\d+)?[kKmM]$/.test(s))return s+'Ω';
  return tidy(v);
 }
 function wiring(part,props){
  const raw=tidy(part.pairs),edges=new Set(),pins=new Set(part.pins.map(p=>String(p[0]))),degree=new Map();
  const fail=reason=>({reason,edges:[]});
  if(!raw)return fail('请按手册填写端子对');
  if(pins.size!==part.pins.length||!pins.size)return fail('缺少可靠的脚号');
  for(const pair of raw.replace(/\s*[-–—]\s*/g,'-').split(/[,，;；\s]+/)){
   const m=pair.match(/^([A-Za-z0-9]+)-([A-Za-z0-9]+)$/);
   if(!m)return fail('端子对格式应为 1-8,2-7');
   const [a,b]=m.slice(1).sort();
   if(!pins.has(a)||!pins.has(b)||a===b)return fail('脚号不存在或两端相同');
   if(edges.has(a+'-'+b))return fail('同一端子对被重复填写');
   edges.add(a+'-'+b);
   for(const p of [a,b])degree.set(p,(degree.get(p)||0)+1);
  }
  const count=Number(props['Number of Resistors']);
  if(count>0&&edges.size!==count)return fail('端子对数与电阻器数不一致');
  if(degree.size!==pins.size)return fail('尚有未核实的引脚');
  const type=norm(props['Circuit Type']);
  if(/^(独立|隔离|ISOLATED|INDEPENDENT)$/.test(type)&&[...degree.values()].some(n=>n!==1))return fail('独立排阻不应共用端子');
  if(/^(共端|公共端|BUSSED|BUSED)$/.test(type)&&![...degree.values()].includes(edges.size))return fail('未找到公共端');
  return {edges:[...edges].sort()};
 }
 const aliases={
  'Resistance':['Resistance (Ohms)','阻值','电阻值'],'Capacitance':['容值','电容量'],
  'Voltage Rated':['Voltage Rating','Rated Voltage','额定电压','耐压'],
  'Power(Watts)':['Power Rating','单个元件功率','额定功率','功率'],
  'Number of Resistors':['电阻器数'],'Tolerance':['精度','容差'],
  'Temperature Coefficient':['温度系数'],'Inductance':['电感量','感值'],
  'Output Voltage':['输出电压'],'Output Current':['输出电流'],'Circuit Type':['电路类型','内部连接']
 };
 const profiles={
  排阻:['Resistance','Number of Resistors','Tolerance','Power(Watts)','Circuit Type'],
  电阻:['Resistance','Tolerance','Power(Watts)'],电容:['Capacitance','Voltage Rated','Tolerance'],
  电感:['Inductance'],输出器件:['Output Voltage']
 };
 function attributes(part){
  const p={...part.props},desc={};
  for(const entry of tidy(p.Description).split(/[;；\n]/)){
   const m=entry.match(/^\s*([^:：]+)[:：]\s*(.+)$/);
   if(m)desc[m[1].trim()]=m[2].trim();
  }
  for(const [key,names] of Object.entries(aliases)){
   const found=[key,...names].map(k=>p[k]||desc[k]).find(v=>tidy(v));
   if(found)p[key]=found;
  }
  for(const v of [p.Value,p['LCSC Part Name']]){
   if(!p.Resistance&&(/^(RP|RN|R)\d/i.test(part.ref||p.Designator)||p['Number of Resistors'])&&resistance(v)!==tidy(v))p.Resistance=resistance(v);
   const match=tidy(v).match(/^(\d+(?:\.\d+)?\s*[pnuμµmkKM]?(Ω|F|H|ohms?))(?=\s|$)/);
   if(match)p[({F:'Capacitance',H:'Inductance'})[match[2]]||'Resistance']||=match[1];
  }
  return p;
 }
 function kind(part){
  if(part.confirmedKind)return part.confirmedKind;
  const p=attributes(part),ref=norm(part.ref||p.Designator);
  if(Number(p['Number of Resistors'])>1||/RES-ARRAY|排阻|电阻阵列/i.test([p.FootprintName,p.Description].join(' '))||/^(RP|RN)\d/.test(ref))return '排阻';
  if(p['Output Voltage'])return '输出器件';
  if(/^C\d/.test(ref)||p.Capacitance&&!p.Resistance)return '电容';
  if(/^R\d/.test(ref)||p.Resistance&&!p.Capacitance)return '电阻';
  if(/^L\d/.test(ref)||p.Inductance)return '电感';
  if(/^LED\d/.test(ref))return '发光二极管';
  if(/^J\d/.test(ref))return '连接器';
  return '';
 }
 function mismatch(c,d){const a=kind(c),b=kind(d);return !!(a&&b&&a!==b)}
 function parameters(c){
  const p=attributes(c);
  return fields.filter(([key])=>tidy(p[key])).map(([key,label])=>label+' '+p[key]);
 }
 function equal(a,b,unit){
  if(unit==='Ω'){a=resistance(a);b=resistance(b)}
  if(tidy(a)===tidy(b))return true;
  if(!unit)return false;
  function scalar(x){
   const m=tidy(x).replace(/ohms?$/i,'Ω').match(/^([-+]?\d+(?:\.\d+)?)\s*([pnuμµmkKM]?)([AVFΩWH])$/);
   if(!m||m[3]!==unit)return NaN;
   return Number(m[1])*({'':1,p:1e-12,n:1e-9,u:1e-6,μ:1e-6,µ:1e-6,m:1e-3,k:1e3,K:1e3,M:1e6}[m[2]]);
  }
  const x=scalar(a),y=scalar(b);
  return Number.isFinite(x)&&Number.isFinite(y)&&Math.abs(x-y)<=1e-12*Math.max(Math.abs(x),Math.abs(y));
 }
 function assess(c,d){
  const issues=[],unknown=[],matches=[],conflicts=[],supply=[];
  const category=kind(c),other=kind(d),blocked=mismatch(c,d);
  const original=attributes(c),replacement=attributes(d);
  if(blocked)issues.push('类别不兼容 · '+category+' → '+other);
  else if(!category||!other)unknown.push('需确认器件类别，请核对型号与数据手册');
  const same=!!(norm(c.sku)&&norm(c.sku)===norm(d.sku)||norm(c.mpn)&&norm(c.mpn)===norm(d.mpn));
  if(!tidy(c.mpn)||!tidy(d.mpn))unknown.push('型号缺失');
  if(!d.sku||/^C99\d{7,}$/i.test(d.sku))supply.push('需核实供应商编号');
  const packageStart=[issues.length,unknown.length];
  if(!norm(c.pkg)||!norm(d.pkg)||/^(SMD|DIP|THROUGH HOLE|SMT)$/.test(norm(c.pkg)))unknown.push('缺准确封装');
  else if(norm(c.pkg)!==norm(d.pkg)){
   const compact=v=>norm(v).replace(/[\s-]/g,'');
   (compact(c.pkg)===compact(d.pkg)?unknown:issues).push('封装 '+c.pkg+' → '+d.pkg+'，核实焊盘');
  }
  else matches.push('封装同名，尺寸待核');
  const packageState=issues.length>packageStart[0]?'名称不同':unknown.length>packageStart[1]?'待核尺寸':'同名 · 待核尺寸';
  const pinStart=[issues.length,unknown.length];
  const source=new Map(c.pins.map(([n,name])=>[n,name])),target=new Map();
  if(!source.size||source.size!==c.pins.length)unknown.push('原引脚数据不完整');
  if(d.partial||!d.pins.length)unknown.push('符号引脚未完整取得');
  for(const [n,name] of d.pins){
   if(!n||target.has(n))unknown.push('脚号缺失或重复 '+n);
   target.set(n,name);
  }
  for(const [n,name,net] of c.pins){
   const alt=target.get(n);
   if(!target.has(n)&&d.pins.length&&!d.partial){issues.push('缺少 '+n+' 脚');conflicts.push(n)}
   else if(!norm(name)||!norm(alt)){if(!d.partial)unknown.push(n+' 脚信息缺失')}
   else if(norm(name)!==norm(alt)){issues.push(n+' 脚 '+(net||'未标网')+' · '+name+' → '+alt);conflicts.push(n)}
  }
  for(const n of target.keys())if(!source.has(n))issues.push('额外引脚 '+n);
  let topology;
  if(category==='排阻'&&!blocked){
   const left=wiring(c,original),right=wiring(d,replacement);
   const changed=[];
   topology={left,right,changed};
   if(left.reason||right.reason){
    unknown.push('内部连接 · '+[left.reason&&'原件'+left.reason,right.reason&&'候选'+right.reason].filter(Boolean).join('；'));
   }else{
    for(const edge of new Set([...left.edges,...right.edges])){
     if(left.edges.includes(edge)===right.edges.includes(edge))continue;
     changed.push(edge);
     for(const id of edge.split('-'))if(source.has(id)&&!conflicts.includes(id))conflicts.push(id);
    }
    if(changed.length)issues.push('内部端子配对不一致 · 涉及 '+conflicts.join('、')+' 脚');
    else matches.push('已填写的 '+left.edges.length+' 组端子配对一致');
   }
  }
  const pinState=issues.length>pinStart[0]?'存在差异':unknown.length>pinStart[1]?'待核对':'脚号与名称一致';
  const paramStart=[issues.length,unknown.length];
  let count=0;
  for(const [key,label,unit] of fields){
   if(blocked)break;
   const a=tidy(original[key]),b=tidy(replacement[key]);
   if(!a&&!b){
    if(profiles[category]?.includes(key))unknown.push(label+'缺失，请查双方数据手册');
    continue;
   }
   const msg=label+' · '+(a||'未知')+' → '+(b||'未知');
   if(!a||!b)unknown.push(msg);
   else if(!equal(a,b,unit))issues.push(msg+'，请复核');
   else{count++;matches.push(msg)}
  }
  if(!blocked&&!count&&issues.length===paramStart[0]&&unknown.length===paramStart[1])unknown.push('缺少电气参数，请核对双方数据手册');
  const electrical=blocked?'类别不符':issues.length>paramStart[0]?'存在差异':unknown.length>paramStart[1]?'待补参数':'已比项一致';
  const group=same?3:issues.length?2:unknown.length?1:0;
  return {same,group,label:['优先复核','需补资料','存在差异','原料对照'][group],issues,unknown,matches,conflicts,supply,blocked,packageState,pinState,electrical,topology};
 }
 function compare(a,b){
  const x=a.review,y=b.review;
  return x.group-y.group||x.issues.length-y.issues.length||x.unknown.length-y.unknown.length||y.matches.length-x.matches.length||a.mpn.localeCompare(b.mpn);
 }
 function keyword(mpn){
  const value=tidy(mpn);
  return value.match(/^[a-z]{1,6}\d{3,6}/i)?.[0]||value;
 }
 return {assess,equal,compare,keyword,attributes,kind,mismatch,parameters,profiles,fields};
})();
if(typeof module!=='undefined')module.exports=Review;
