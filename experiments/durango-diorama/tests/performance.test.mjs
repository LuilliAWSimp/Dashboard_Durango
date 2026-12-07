import test from 'node:test';import assert from 'node:assert/strict';
import {renderSize,newAdaptiveState,adaptiveStep,renderDeadline,renderAnimation} from '../performance.js';
test('render size preserves quality, bounds pixels and hardware dimensions',()=>{
 assert.deepEqual(renderSize(1000,600,'high'),{width:1250,height:750,scale:1.25});
 assert.deepEqual(renderSize(1000,600,'medium',2),{width:800,height:480,scale:.8});
 let p=renderSize(8000,4000,'high',0,2048,1024);assert.ok(p.width<=2048&&p.height<=1024&&p.width*p.height<=3000000);
 p=renderSize(4000,3000,'high');assert.ok(p.width*p.height<=3000000);assert.ok(p.width>0&&p.height>0);
});
test('adaptive resolution reacts to sustained slow samples and recovers with hysteresis',()=>{
 let s=newAdaptiveState();s=adaptiveStep(s,25,60);assert.equal(s.level,0);s=adaptiveStep(s,25,60);assert.equal(s.level,1);
 for(let i=0;i<3;i++)s=adaptiveStep(s,60,60);assert.equal(s.level,1);
 for(let i=0;i<4;i++)s=adaptiveStep(s,60,60);assert.equal(s.level,1);s=adaptiveStep(s,60,60);assert.equal(s.level,0);
 for(let i=0;i<40;i++)s=adaptiveStep(s,10,60);assert.equal(s.level,4);assert.equal(adaptiveStep(s,10,60,false).level,0);
});
test('frame deadline stays on cadence and does not attempt catch-up bursts',()=>{
 const d=renderDeadline(100,0,60);assert.ok(Math.abs(d-116.6667)<.001);
 assert.ok(Math.abs(renderDeadline(116.6,d,60)-133.3333)<.001);
 assert.equal(renderDeadline(1000,d,30),1000+1000/30);
});
test('animation runs only for active pulses or explicitly enabled demo machines',()=>{
 const base={paused:false,software:false,flowCount:0,demo:false,motionEnabled:true,machineCount:6};
 assert.equal(renderAnimation(base),false);assert.equal(renderAnimation({...base,flowCount:1}),true);
 assert.equal(renderAnimation({...base,demo:true}),true);assert.equal(renderAnimation({...base,demo:true,motionEnabled:false}),false);
 assert.equal(renderAnimation({...base,flowCount:1,paused:true}),false);assert.equal(renderAnimation({...base,flowCount:1,software:true}),false);
});
