// DGO-3D08C: bounded render policy. Pure helpers shared with the regression tests.
export const qualityScales = Object.freeze({low:.65,medium:1,high:1.25});
export const adaptiveLevels = Object.freeze([1,.9,.8,.7,.6]);
export function renderSize(width,height,quality,level=0,maxWidth=8192,maxHeight=8192){
  const w=Math.max(1,width),h=Math.max(1,height),base=qualityScales[quality]??1;
  const scale=Math.min(base*(adaptiveLevels[level]??1),maxWidth/w,maxHeight/h,Math.sqrt(3000000/(w*h)));
  return {width:Math.max(1,Math.floor(w*scale)),height:Math.max(1,Math.floor(h*scale)),scale};
}
export function newAdaptiveState(){return {level:0,slow:0,fast:0,cooldown:0};}
// Hysteresis: two slow samples to reduce resolution, five fast samples to try recovering it.
// Samples are rendered frames per second, not GPU timers. Don't adapt during idle/modal/hidden.
export function adaptiveStep(state,fps,target,enabled=true){
  if(!enabled)return newAdaptiveState();
  if(!Number.isFinite(fps)||fps<=0)return {...state,slow:0,fast:0};
  const s={...state};if(s.cooldown>0){s.cooldown--;s.slow=0;s.fast=0;return s;}
  s.slow=fps<target*.82?s.slow+1:0;s.fast=fps>=target*.95?s.fast+1:0;
  if(s.slow>=2&&s.level<adaptiveLevels.length-1){s.level++;s.slow=0;s.fast=0;s.cooldown=3;}
  else if(s.fast>=5&&s.level>0){s.level--;s.slow=0;s.fast=0;s.cooldown=5;}
  return s;
}
export function renderDeadline(now,deadline,target){
  const interval=1000/target;
  if(!deadline||now-deadline>interval*3)return now+interval;
  // Advance on the original timeline, tolerating sub-millisecond RAF jitter.
  return deadline+Math.max(1,Math.floor((now-deadline)/interval)+1)*interval;
}
export function renderAnimation({paused,software,flowCount,demo,motionEnabled,machineCount}){
  return !paused&&!software&&(flowCount>0||(demo&&motionEnabled&&machineCount>0));
}
