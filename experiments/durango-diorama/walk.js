// DGO-3D09. Conceptual pedestrian bounds, not a surveyed site or safety plan.
export const walkStart=()=>({x:-13.5,z:0,yaw:Math.PI/2,pitch:-.055});
export const walkEye=1.65,walkFov=Math.PI*65/180,walkNear=.06,walkFar=100;
const bound=(v,min,max)=>Math.max(min,Math.min(max,v));
export function walkLook(w,dx,dy){return {...w,yaw:Math.atan2(Math.sin(w.yaw+dx),Math.cos(w.yaw+dx)),pitch:bound(w.pitch+dy,-1.15,1.15)};}
export function walkObstacles(equipment,network){
 const boxes=equipment.map(e=>{const [w,d]=({well:[4.5,4.55],line:[4.48,4.55],washer:[5.1,4.65],syrup:[6.35,4.85]})[e.type];return [e.x-w/2,e.x+w/2,e.z-d/2,e.z+d/2];});
 // The low manifolds and their supports are blocked; the overhead crossing is traversable.
 if(network){boxes.push([-11.82,16.9,-2.5,-1.99],[-10.48,16.9,7.84,8.42],[16.08,17.18,-2.5,-1.37],[16.08,17.18,1.37,8.42]);for(const e of equipment){const x=e.x+1.84,z=e.z+1.25,end=e.z<0?-2.24:8.13;boxes.push([x-.28,x+.28,Math.min(z,end)-.15,Math.max(z,end)+.15]);}}
 for(const x of [-14,-7,0,7,14])for(const z of [-9.48,9.48])boxes.push([x-.12,x+.12,z-.12,z+.12]);
 return boxes;
}
export function walkFree(x,z,boxes){const r=.22;return x>=-16.8&&x<=16.8&&z>=-10.15&&z<=10.15&&!boxes.some(([a,b,c,d])=>x>a-r&&x<b+r&&z>c-r&&z<d+r);}
export function walkMove(w,forward,strafe,distance,boxes){
 const length=Math.hypot(forward,strafe);if(!length||!Number.isFinite(distance)||distance<=0)return w;
 const f=forward/Math.max(1,length),s=strafe/Math.max(1,length),dx=(Math.sin(w.yaw)*f-Math.cos(w.yaw)*s)*distance,dz=(Math.cos(w.yaw)*f+Math.sin(w.yaw)*s)*distance;
 // Small substeps prevent tunneling and allow sliding along a boundary.
 const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.12));let x=w.x,z=w.z;
 for(let i=0;i<steps;i++){if(walkFree(x+dx/steps,z,boxes))x+=dx/steps;if(walkFree(x,z+dz/steps,boxes))z+=dz/steps;}
 return {...w,x,z};
}
export function walkFocus(e){return {x:bound(e.x,-15.8,15.8),z:0,yaw:e.z<0?Math.PI:0,pitch:-.045};}
export function walkBasis(w,aspect){
 const sy=Math.sin(w.yaw),cy=Math.cos(w.yaw),sp=Math.sin(w.pitch),cp=Math.cos(w.pitch),halfH=Math.tan(walkFov/2);
 return {eye:[w.x,walkEye,w.z],right:[-cy,0,sy],up:[-sy*sp,cp,-cy*sp],back:[-sy*cp,-sp,-cy*cp],halfH,halfW:halfH*aspect};
}
export function walkProject(p,b,width,height){const q=p.map((v,i)=>v-b.eye[i]),dot=(a,c)=>a.reduce((n,v,i)=>n+v*c[i],0),depth=-dot(q,b.back);if(depth<=walkNear||depth>=walkFar)return [Infinity,Infinity];return [(dot(q,b.right)/(b.halfW*depth)+1)*width/2,(1-dot(q,b.up)/(b.halfH*depth))*height/2];}
