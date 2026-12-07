// DGO-3D08: observed volume comparison. Real data never imply a closed hydraulic balance.
export const overviewGroups=[{key:'wells',label:'Pozos',group:'Pozos',color:'#1789c2'},{key:'lines',label:'Líneas',group:'Líneas',color:'#20b9d0'},{key:'washers',label:'Lavadoras',group:'Lavadoras',color:'#8b79dd'},{key:'jarabes',label:'Jarabes',group:'Jarabes',color:'#34ad82'}];
const ovNum=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0?v:null;
export function overviewPath(day){if(!/^\d{4}-\d{2}-\d{2}$/.test(day))throw Error('Fecha inválida');return '/water/dashboard/balance?'+new URLSearchParams({start_date:day,end_date:day,include_history:'false',include_energy_water:'false',force_refresh:'false'});}
function matchPeriod(r,e){return r&&r.operational_key===e.key&&(e.sensorId===null?r.sensor_id==null:String(r.sensor_id)===String(e.sensorId));}
export function decodeOverview(payload,equipment,day){
 const p=payload?.period_data,b=payload?.balance;
 if(!p||p.start_date!==day||p.end_date!==day||!['operational','partial_bos_fallback','legacy_configuration_pending'].includes(p.source_status)||!Array.isArray(p.items)||!b||typeof b.contract!=='object')throw Error('Periodo no disponible');
 const rows=equipment.map(e=>{
  const matches=p.items.filter(r=>matchPeriod(r,e));const r=matches.length===1?matches[0]:null;
  const value=r?ovNum(r.validated_volume_m3):null;
  // Use only the existing validated period volume. Preserve known partial volumes as such.
  const valid=value!==null&&r.volume_reliable===true;
  const partial=value!==null&&(!valid||r.has_discontinuities===true||r.data_reliable===false||p.crosses_scada_cutover===true||p.source_status==='partial_bos_fallback');
  return {key:e.key,name:e.name,group:e.group,value:valid||partial?value:null,partial,complete:valid&&!partial};
 });
 return {day,stamp:typeof p.effective_end_at==='string'?p.effective_end_at:null,partialDay:p.has_future_intervals===true,notice:typeof p.legacy_notice==='string'?p.legacy_notice:'',rows,groups:overviewSummary(rows),demo:false};
}
export function overviewSummary(rows){return overviewGroups.map(g=>{const rr=rows.filter(r=>r.group===g.group),available=rr.filter(r=>r.value!==null),complete=rr.length>0&&rr.every(r=>r.complete);return {...g,value:available.length?available.reduce((s,r)=>s+r.value,0):null,available:available.length,count:rr.length,complete};});}
export function overviewRatio(value,base,complete=true){return complete&&ovNum(value)!==null&&ovNum(base)!==null&&base>0?value/base*100:null;}
export function demoOverview(equipment,day){const example={pozo_1:60,pozo_2:40,linea_1:24,linea_3:16,linea_4:0,linea_5:18,lavadora_linea_2:10,lavadora_vidrio:8,lavadora_ref_pet:4,jarabes:8};const rows=equipment.map(e=>({key:e.key,name:e.name,group:e.group,value:example[e.key]??null,complete:example[e.key]!=null,partial:false}));return {day,stamp:null,partialDay:false,notice:'Escenario ficticio de 100 m³; independiente de las lecturas instantáneas.',rows,groups:overviewSummary(rows),demo:true};}
export function demoPartition(data){if(!data?.demo)return null;const [base,...groups]=data.groups;if(!base.complete||!groups.every(g=>g.complete)||base.value<=0)return null;const sum=groups.reduce((a,g)=>a+g.value,0);if(sum>base.value)return null;return {sum,remainder:base.value-sum};}
export function overviewCurrent(equipment,reading){const wells=equipment.filter(e=>e.type==='well').map(reading),all=equipment.map(reading),flows=wells.filter(r=>ovNum(r.flow)!==null);return {flow:flows.length?flows.reduce((s,r)=>s+r.flow,0):null,wellsWithFlow:wells.filter(r=>r.state==='active').length,wellsAvailable:flows.length,wellsCount:wells.length,available:all.filter(r=>r.flow!==null||r.total!==null).length,count:all.length};}
