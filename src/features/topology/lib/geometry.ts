import type { Frame, Hole, Vec3 } from '../../../shared/types';
import { add, cross, length, mul, sub } from '../../../shared/vector';
import { boundaryPoint, frameHoles, holeBase, holeRimNodes } from '../../frames';

export type FaceNode = {
  key:string;
  frame:number;
  frameId:number;
  hole:-1|number;
  holeId:number|null;
  kind:'ring'|'hole';
  sealed:boolean;
  center:Vec3;
  rim:Vec3[];
  radius:number;
  plateArea:number;
};
export function polygonArea(points:Vec3[]):number {
  if(points.length<3)return 0;
  const c=points.reduce((s,p)=>add(s,p),{x:0,y:0,z:0});
  const center=mul(c,1/points.length);
  let area=0;
  for(let i=0;i<points.length;i++){
    const a=sub(points[i],center),b=sub(points[(i+1)%points.length],center);
    area+=length(cross(a,b))/2;
  }
  return area;
}
export function radiusOf(points:Vec3[]):number {
  if(!points.length)return 0;
  const c=points.reduce((s,p)=>add(s,p),{x:0,y:0,z:0});
  const center=mul(c,1/points.length);
  const r=points.reduce((s,p)=>s+length(sub(p,center)),0)/points.length;
  return Math.max(r,.012);
}
function loop(frame:Frame):Vec3[] {
  const n=56;
  return Array.from({length:n},(_,i)=>boundaryPoint(frame,i));
}
export function faceNodes(frames:Frame[]):FaceNode[] {
  const nodes:FaceNode[]=[];
  frames.forEach((frame,index)=>{
    const rim=loop(frame);
    nodes.push({key:`F${frame.id}`,frame:index,frameId:frame.id,hole:-1,holeId:null,kind:'ring',sealed:false,
      center:frame.center,rim,radius:radiusOf(rim),plateArea:polygonArea(rim)});
    frameHoles(frame).forEach((hole,holeIndex)=>{
      const holeRim=holeRimNodes(frame,hole,8);
      nodes.push({key:`F${frame.id}H${hole.id}`,frame:index,frameId:frame.id,hole:holeIndex,holeId:hole.id,kind:'hole',
        sealed:hole.sealed,center:holeBase(frame,hole),rim:holeRim,radius:radiusOf(holeRim),plateArea:polygonArea(holeRim)});
    });
  });
  return nodes;
}

export function nearestPair(a:Vec3[],b:Vec3[]):[Vec3,Vec3,number] {
  let best:[Vec3,Vec3,number]=[a[0],b[0],length(sub(a[0],b[0]))];
  for(const p of a)for(const q of b){const d=length(sub(p,q));if(d<best[2])best=[p,q,d];}
  return best;
}

