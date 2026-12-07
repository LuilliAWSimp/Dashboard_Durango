// DGO-3D07: single-equipment historical GET, plant-local dates, explicit gaps.
export const historyMetrics={flow:{field:'flow',label:'Caudal promedio',unit:'L/s'},total:{field:'total',label:'Totalizador al cierre',unit:'m³'},volume:{field:'volume',label:'Volumen validado',unit:'m³'}};
const histNumber=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0?v:null;
const histDayPattern=/^\d{4}-\d{2}-\d{2}$/;
const histStampPattern=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/;
export function plantDay(now=new Date()){
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Mexico_City',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
  const get=k=>parts.find(p=>p.type===k).value;return `${get('year')}-${get('month')}-${get('day')}`;
}
export function shiftDay(day,n){const d=new Date(day+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);}
function validDay(day){return typeof day==='string'&&histDayPattern.test(day)&&Number.isFinite(Date.parse(day+'T00:00:00Z'))&&new Date(day+'T00:00:00Z').toISOString().slice(0,10)===day;}
export function historyQuery(e,start,end,aggregation,today=plantDay()){
  const limits={quarter_hour:7,hourly:7,daily:31};
  if(!validDay(start)||!validDay(end)||start>end||end>today)throw Error('Selecciona un periodo válido, sin fechas futuras.');
  const days=(Date.parse(end)-Date.parse(start))/86400000+1;
  if(!Object.hasOwn(limits,aggregation)||days>limits[aggregation])throw Error(`El periodo permite hasta ${limits[aggregation]||7} días con esta agrupación.`);
  const module=e.type==='well'?'well':e.type==='line'?'line':'flow';
  const sensor_id=String(e.sensorId??e.key);
  const params=new URLSearchParams({module,sensor_id,start_date:start,end_date:end,aggregation,force_refresh:'false'});
  return {module,sensor_id,start,end,aggregation,days,path:'/water/history?'+params.toString()};
}
const missingHistoryStates=new Set(['no_data','stale_data','no_history','future_interval','legacy_configuration_pending']);
const knownHistorySources=new Set(['readings_minute','bos_fallback','dbo.SensorsBOS_Tanque','dbo.SensorsBOS_Lavadoras','no_data','legacy_configuration_pending']);
const timeMs=stamp=>Date.parse(stamp+'Z'); // Only for spacing; timestamps are plant-local wall clock, not UTC conversions.
export function decodeHistory(payload,e,q){
  if(!payload||!knownHistorySources.has(payload.source_status)||payload.module!==q.module||payload.start_date!==q.start||payload.end_date!==q.end||payload.aggregation!==q.aggregation||payload.operational_key!==e.key|| (e.sensorId===null?payload.sensor_id!==null:String(payload.sensor_id)!==String(e.sensorId))||payload.flow_unit!=='L/s'||!Array.isArray(payload.points))throw Error('La respuesta histórica no corresponde al equipo o periodo solicitado.');
  const step={quarter_hour:900000,hourly:3600000,daily:86400000}[q.aggregation];
  const begin=timeMs(q.start+'T00:00:00'),finish=timeMs(shiftDay(q.end,1)+'T00:00:00');
  const points=new Map();let previous=-Infinity;
  for(const p of payload.points){
    const stamp=p?.bucket_start;
    if(typeof stamp!=='string'||!histStampPattern.test(stamp)||p.aggregation!==q.aggregation||String(p.sensor_id)!==q.sensor_id)throw Error('Intervalo histórico incompatible.');
    const ms=timeMs(stamp);
    if(!Number.isFinite(ms)||ms<begin||ms>=finish||(ms-begin)%step!==0||ms<=previous)throw Error('Intervalos históricos fuera de orden o periodo.');previous=ms;
    const has=typeof p.samples==='number'&&p.samples>0&&!missingHistoryStates.has(p.data_status);
    points.set(ms,{stamp,flow:has?histNumber(p.flow_avg_lps):null,total:has?histNumber(p.totalizer_close_m3):null,volume:has&&p.volume_reliable===true?histNumber(p.validated_volume_m3):null});
  }
  // Preserve missing buckets without filling future intervals.
  const effective=typeof payload.effective_end_at==='string'&&histStampPattern.test(payload.effective_end_at)?timeMs(payload.effective_end_at):Math.min(finish,previous+step);
  const endAt=Number.isFinite(effective)?Math.min(finish,effective):finish;
  const result=[];
  for(let t=begin;t<endAt;t+=step){result.push(points.get(t)||{stamp:new Date(t).toISOString().slice(0,19),flow:null,total:null,volume:null});}
  return {points:result,notice:typeof payload.legacy_notice==='string'?payload.legacy_notice:'',future:payload.has_future_intervals===true};
}
export function metricStats(points,metric){const values=points.map(p=>p[metric]).filter(v=>v!==null);return values.length?{min:Math.min(...values),max:Math.max(...values),last:values.at(-1),count:values.length}:{min:null,max:null,last:null,count:0};}
export function demoHistory(e,q,now=new Date()){
  const step={quarter_hour:900000,hourly:3600000,daily:86400000}[q.aggregation],begin=timeMs(q.start+'T00:00:00'),end=timeMs(shiftDay(q.end,1)+'T00:00:00');
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Mexico_City',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(now);const part=k=>parts.find(p=>p.type===k).value;
  const effective=Math.min(end,timeMs(plantDay(now)+'T'+part('hour')+':'+part('minute')+':'+part('second')));let total=e.demo[1]??0;const points=[];
  for(let t=begin,i=0;t<effective;t+=step,i++){
    const base=e.demo[0],gap=base===null||i%17===6,flow=gap?null:base===0||i%13===4?0:Math.max(0,base*(.8+.23*Math.sin(i*.8)));const volume=flow===null?null:flow*Math.min(step,effective-t)/1000000;
    if(volume!==null)total+=volume;points.push({stamp:new Date(t).toISOString().slice(0,19),flow,total:gap?null:total,volume});
  }
  return {points,notice:'Serie ficticia de demostración. No corresponde a mediciones de planta.',future:effective<end};
}
export function nextRetry(failures){return [3000,8000,20000,60000][Math.min(Math.max(failures-1,0),3)];}
