import type { Frame, Vec3 } from '../../../shared/types';
import { add, length, mul, sub } from '../../../shared/vector';
import { holeBase } from '../../frames';
import { type FaceNode, nearestPair } from './geometry';
import { type Obstacles, obstacleSet, segmentBlocked, mouthAt } from './obstacles';

export type Strand = { points:Vec3[]; length:number; via:'direct'|'opening'|'around'; blocked:boolean };
export type Clearance = { obstacles:Obstacles; anchorWindow:number };

export function contactContext(frames:Frame[]):Clearance {
  const maxRadius=Math.max(...frames.map(frame=>frame.radius));
  return {obstacles:obstacleSet(frames),anchorWindow:maxRadius*.03};
}
function mouthEnd(point:Vec3,ctx:Clearance):boolean {
  return mouthAt(point,ctx.obstacles)!==null;
}
function wireEnd(point:Vec3,ctx:Clearance):boolean {
  for(const body of ctx.obstacles){
    if(Math.abs(point.y-body.center.y)>body.thickness)continue;
    const radial=length(sub({x:point.x,y:body.center.y,z:point.z},body.center));
    if(Math.abs(radial-body.radius)>body.tube*1.6)continue;
    let best=Infinity;
    for(const p of body.points)best=Math.min(best,length(sub(p,point)));
    if(best<body.tube*1.2)return true;
  }
  return false;
}
function tipClip(point:Vec3,next:Vec3,ctx:Clearance):Vec3 {
  const total=length(sub(next,point))||1;
  const window=Math.min(total,ctx.anchorWindow);
  if(window<=0)return point;
  return add(point,mul(sub(next,point),window/total));
}
function pathClear(points:Vec3[],ctx:Clearance):boolean {
  if(points.length<2)return false;
  const start=points[0],end=points[points.length-1];
  const startOpen=mouthEnd(start,ctx)||wireEnd(start,ctx);
  const endOpen=mouthEnd(end,ctx)||wireEnd(end,ctx);
  for(let i=0;i<points.length-1;i++){
    let a=points[i],b=points[i+1];
    if(i===0&&startOpen)a=tipClip(a,b,ctx);
    if(i===points.length-2&&endOpen)b=tipClip(b,a,ctx);
    if(length(sub(b,a))<1e-6)continue;
    if(segmentBlocked(a,b,ctx.obstacles))return false;
  }
  return true;
}
function lengthOf(points:Vec3[]):number {
  return points.slice(1).reduce((sum,p,i)=>sum+length(sub(p,points[i])),0);
}
function rimPair(a:FaceNode,b:FaceNode):[Vec3,Vec3] {
  const [pa,pb]=nearestPair(a.rim,b.rim);
  return [pa,pb];
}
function mouthPoint(node:FaceNode,frames:Frame[]):Vec3|null {
  if(node.hole<0)return null;
  return holeBase(frames[node.frame],frames[node.frame].holes[node.hole]);
}
function variantPaths(a:FaceNode,b:FaceNode,frames:Frame[]):{points:Vec3[];via:Strand['via']}[] {
  const [na,nb]=rimPair(a,b);
  const paths:{points:Vec3[];via:Strand['via']}[]=[{points:[na,nb],via:'direct'}];
  const ma=mouthPoint(a,frames),mb=mouthPoint(b,frames);
  if(ma)paths.push({points:[ma,nb],via:'opening'});
  if(mb)paths.push({points:[na,mb],via:'opening'});
  if(ma&&mb)paths.push({points:[ma,mb],via:'opening'});
  const size=Math.max(...frames.map(frame=>frame.radius));
  const direction=sub(nb,na),unit=mul(direction,1/(length(direction)||1));
  const side={x:unit.z,y:0,z:-unit.x};
  const lift={x:0,y:size*.6,z:0};
  const middle=mul(add(na,nb),.5);
  for(const sign of [1,-1])for(const depth of [.45,.8,1.15]){
    paths.push({points:[na,add(add(middle,mul(side,sign*depth*size)),lift),nb],via:'around'});
  }
  for(const sign of [1,-1]){
    const bulge=add(middle,mul(side,sign*size*.85));
    paths.push({points:[na,add(bulge,lift),add(bulge,mul(lift,-.35)),nb],via:'around'});
    paths.push({points:[na,add(add(middle,mul(side,sign*size*1.2)),add(lift,lift)),nb],via:'around'});
  }
  return paths;
}
export function contactVariants(a:FaceNode,b:FaceNode,frames:Frame[],ctx=contactContext(frames)):Strand[] {
  const accepted:Strand[]=[];
  const seen=new Set<string>();
  for(const path of variantPaths(a,b,frames)){
    if(!pathClear(path.points,ctx))continue;
    const key=path.points.map(p=>`${p.x.toFixed(3)},${p.y.toFixed(3)},${p.z.toFixed(3)}`).join('|');
    if(seen.has(key))continue;
    seen.add(key);
    accepted.push({points:path.points,length:lengthOf(path.points),via:path.via,blocked:false});
  }
  accepted.sort((left,right)=>left.length-right.length);
  return accepted;
}
export function bestContact(a:FaceNode,b:FaceNode,frames:Frame[],ctx?:Clearance):Strand|null {
  return contactVariants(a,b,frames,ctx)[0]??null;
}
