import type { Frame, Vec3 } from '../../../shared/types';
import { add, length, mul, sub } from '../../../shared/vector';
import { boundaryPoint, frameHoles, holeRimNodes, SLICES } from '../../frames';

export type HoleMouth = { frame:number; center:Vec3; radius:number; phase:number; half:number };
export type FrameBody = {
  frame:number; frameId:number; points:Vec3[]; center:Vec3; radius:number;
  thickness:number; tube:number; mouths:HoleMouth[];
};
export type Obstacles = FrameBody[];
export type BlockReason='frame-body'|'wire'|null;

export const TUBE_RATIO=.05;
export const TIP_WINDOW=.16;

export function obstacleSet(frames:Frame[]):Obstacles {
  return frames.map((frame,index)=>{
    const mouths:HoleMouth[]=frameHoles(frame).map(hole=>{
      const rim=holeRimNodes(frame,hole,8);
      const center=boundaryPoint(frame,hole.phase*SLICES);
      const rimRadius=rim.reduce((sum,p)=>sum+length(sub(p,center)),0)/rim.length;
      const radius=Math.max(rimRadius*1.25,hole.width*frame.radius*2.4);
      return {frame:index,center,radius,phase:hole.phase,half:hole.width*2.1};
    });
    const tube=TUBE_RATIO*frame.radius;
    return {
      frame:index,frameId:frame.id,
      points:Array.from({length:SLICES},(_,i)=>boundaryPoint(frame,i)),
      center:frame.center,radius:frame.radius,
      thickness:tube*1.6,tube,mouths,
    };
  });
}
function inMouth(point:Vec3,body:FrameBody):boolean {
  return body.mouths.some(mouth=>length(sub(point,mouth.center))<=mouth.radius);
}
function nearWire(point:Vec3,body:FrameBody):number {
  let distance=Infinity;
  for(const p of body.points)distance=Math.min(distance,length(sub(p,point)));
  return distance;
}
export function sampleBlocked(point:Vec3,obstacles:Obstacles):BlockReason {
  for(const body of obstacles){
    if(Math.abs(point.y-body.center.y)>=body.thickness)continue;
    const radial=length(sub({x:point.x,y:body.center.y,z:point.z},body.center));
    if(radial>=body.radius-body.tube){
      if(nearWire(point,body)<body.tube)return 'wire';
      continue;
    }
    if(!inMouth(point,body))return 'frame-body';
  }
  return null;
}
export function segmentBlocked(a:Vec3,b:Vec3,obstacles:Obstacles,samples=36):BlockReason {
  const total=length(sub(b,a));
  if(total<1e-5)return 'frame-body';
  for(let k=1;k<samples;k++){
    const reason=sampleBlocked(add(a,mul(sub(b,a),k/samples)),obstacles);
    if(reason)return reason;
  }
  return null;
}
export function mouthAt(point:Vec3,obstacles:Obstacles):HoleMouth|null {
  for(const body of obstacles)for(const mouth of body.mouths)
    if(length(sub(point,mouth.center))<=mouth.radius*1.02)return mouth;
  return null;
}
