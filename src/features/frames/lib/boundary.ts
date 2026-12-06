import type { Frame, Hole, Vec3 } from '../../../shared/types';
import { add, length, lerp, mul } from '../../../shared/vector';

export const SLICES=56;
export const NEUTRAL_HOLE:Omit<Hole,'id'>={phase:.34,width:.1,pullA:.2,pullB:.2,sealed:false};

export function boundaryPoint(frame:Frame,index:number):Vec3 {
  const phase=(index/SLICES+frame.turn/360)%1;
  let x:number,z:number;
  if(frame.kind==='circle') {
    x=Math.cos(phase*Math.PI*2);z=Math.sin(phase*Math.PI*2);
  } else {
    const sides=frame.kind==='square'?4:3;
    const pos=phase*sides,a=Math.floor(pos),t=pos-a;
    const p=lerp({x:Math.cos(a*Math.PI*2/sides),y:0,z:Math.sin(a*Math.PI*2/sides)},
      {x:Math.cos((a+1)*Math.PI*2/sides),y:0,z:Math.sin((a+1)*Math.PI*2/sides)},t);
    x=p.x;z=p.z;
  }
  return {x:frame.center.x+x*frame.radius,y:frame.center.y,z:frame.center.z+z*frame.radius};
}
export function boundaries(frames:Frame[]) {
  return frames.map(f=>Array.from({length:SLICES},(_,i)=>boundaryPoint(f,i)));
}
export function frameHoles(frame:Frame):Hole[] {
  return Array.isArray(frame.holes)?frame.holes:[];
}
export function holeBase(frame:Frame,hole:Hole):Vec3 {
  return boundaryPoint(frame,hole.phase*SLICES);
}
function radial(frame:Frame,point:Vec3):Vec3 {
  const v={x:point.x-frame.center.x,y:0,z:point.z-frame.center.z};
  const n=length(v)||1;
  return mul(v,1/n);
}
export function holeRimNodes(frame:Frame,hole:Hole,count=8):Vec3[] {
  const base=holeBase(frame,hole);
  const u=radial(frame,base);
  const tangent={x:-u.z,y:0,z:u.x};
  const pull=(hole.pullA-hole.pullB)*.22;
  const inset=pull-.10;
  const center=add(base,mul(u,inset*frame.radius));
  const rx=hole.width*frame.radius*.62*(1+hole.pullA*.9);
  const ry=hole.width*frame.radius*.62*(1+hole.pullB*.9);
  return Array.from({length:count},(_,i)=>{
    const a=i/count*Math.PI*2;
    return add(add(center,mul(u,Math.cos(a)*rx)),mul(tangent,Math.sin(a)*ry));
  });
}
