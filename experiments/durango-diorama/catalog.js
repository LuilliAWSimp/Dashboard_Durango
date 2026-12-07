// Derived from frontend/src/config/plantCapabilities.ts in supplied Durango archive.
// Positions and demo readings are intentionally not physical or operational data.
export const equipment = [
 {key:'pozo_1',name:'Pozo 1',group:'Pozos',sensorId:1001,x:-13,z:-5,type:'well',demo:[14.28,582.16]},
 {key:'pozo_2',name:'Pozo 2',group:'Pozos',sensorId:1051,x:-8,z:-5,type:'well',demo:[9.46,391.42]},
 {key:'linea_1',name:'Línea 1',group:'Líneas',sensorId:2002,x:-1,z:-5,type:'line',demo:[4.62,184.32]},
 {key:'linea_3',name:'Línea 3',group:'Líneas',sensorId:2006,x:4,z:-5,type:'line',demo:[3.28,127.19]},
 {key:'linea_4',name:'Línea 4',group:'Líneas',sensorId:2008,x:9,z:-5,type:'line',demo:[0,83.51]},
 {key:'linea_5',name:'Línea 5',group:'Líneas',sensorId:2010,x:14,z:-5,type:'line',demo:[5.12,209.35]},
 {key:'lavadora_linea_2',name:'Lavadora Línea 2',group:'Lavadoras',sensorId:2004,x:-12,z:5,type:'washer',demo:[2.36,96.31]},
 {key:'lavadora_vidrio',name:'Lavadora Vidrio',group:'Lavadoras',sensorId:null,x:-6.5,z:5,type:'washer',demo:[null,null]},
 {key:'lavadora_ref_pet',name:'Lavadora Ref Pet',group:'Lavadoras',sensorId:null,x:-1,z:5,type:'washer',demo:[null,null]},
 {key:'jarabes',name:'Jarabes',group:'Jarabes',sensorId:3004,x:10,z:5,type:'syrup',demo:[1.84,72.18]},
];
export const status = e => e.demo[0]===null?'none':e.demo[0]===0?'off':'active';
export const statusText = e => ({none:'Sin datos',off:'Sin flujo',active:'Con flujo'})[status(e)];
export const fmt = n => n===null?'—':n.toLocaleString('es-MX',{minimumFractionDigits:2,maximumFractionDigits:2});
