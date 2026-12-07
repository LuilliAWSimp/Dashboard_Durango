// DGO-3D06: existing Durango read-only API contract. No SQL, writes or credentials in source.
export const LIVE_HOSTS = new Set(['durango.dashboardrsrc.com.mx','localhost','127.0.0.1','100.102.159.109']);
export function liveAllowed(location) {
  return LIVE_HOSTS.has(location.hostname) && (location.protocol === 'https:' || (location.protocol === 'http:' && location.hostname !== 'durango.dashboardrsrc.com.mx'));
}
export const emptyReading = (label='Sin datos', stamp=null) => ({flow:null,total:null,state:'none',label,stamp});
const numeric = x => typeof x==='number' && Number.isFinite(x) ? x : null;
const firstNumber = (...values) => values.map(numeric).find(v=>v!==null) ?? null;
const identity = x => typeof x==='number'||typeof x==='string'?String(x):'';
export function decodeSnapshot(payload, equipment) {
  if (!payload || !['sqlserver_bos','sqlserver_sp'].includes(payload.source_status)) throw new Error('La fuente de planta no está disponible.');
  if (!['wells','production_lines','flows'].every(k=>Array.isArray(payload[k]))) throw new Error('Respuesta de planta incompatible.');
  const rows = [...payload.wells,...payload.production_lines,...payload.flows].filter(r=>r&&typeof r==='object');
  return new Map(equipment.map(e=>{
    const candidates=rows.filter(r=>e.sensorId===null? r.operational_key===e.key && r.sensor_id==null : identity(r.sensor_id)===String(e.sensorId) && (!r.operational_key||r.operational_key===e.key));
    if(candidates.length!==1) return [e.key,emptyReading(candidates.length?'Identidad ambigua':'Sin datos')];
    const r=candidates[0], rawStamp=r.last_update||r.ultima_lectura||r.updated;
    // Source timestamps are displayed verbatim as local plant time, not reinterpreted in the browser timezone.
    const stamp=typeof rawStamp==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(rawStamp)?rawStamp:null;
    const comm=String(r.communication_status||r.communicationType||'').toLowerCase();
    const current=String(r.current_state_status||'').toLowerCase();
    if(r.reading_stale===true||['stale_data','warning','communication'].includes(comm))return [e.key,emptyReading('Lectura no reciente',stamp)];
    if(r.current_reading_available===false||['no_data','offline'].includes(comm)||current==='no_data'||!['normal','online','operational'].includes(comm))return [e.key,emptyReading('Sin datos',stamp)];
    if(!stamp)return [e.key,emptyReading('Sin fecha de lectura')];
    const total=firstNumber(r.current_totalizer_m3,r.totalizador_m3);
    const flow=r.flow_unit==='L/s'?firstNumber(r.current_flow,r.flow_lps,r.flow):null;
    if(flow===null||flow<0) return [e.key,{...emptyReading('Caudal no disponible',stamp),total}];
    const active=flow>0 && current==='operational';
    return [e.key,{flow,total,state:active?'active':'off',label:active?'Con flujo':flow===0?'Sin flujo':'Caudal sin actividad confirmada',stamp}];
  }));
}
export function demoReading(e){const [flow,total]=e.demo;return {flow,total,state:flow===null?'none':flow===0?'off':'active',label:flow===null?'Sin datos':flow===0?'Sin flujo':'Con flujo',stamp:null};}
export function sessionHeaders(location, read, recovered='', human=false){
  const h={'Accept':'application/json'};
  const browser=read('arca_dgo_browser_session')||recovered;
  if(browser)h['X-ARCA-Browser-Session']=browser;
  if(location.protocol==='http:' && ['localhost','127.0.0.1','100.102.159.109'].includes(location.hostname)){
    const local=read('arca_dgo_bos_local_session');if(local)h['X-ARCA-Local-Session']=local;
  }
  if(human)h['X-ARCA-User-Activity']='1';
  return h;
}
