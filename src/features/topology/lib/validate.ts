import type { Frame, Scheme, Vec3 } from '../../../shared/types';
import { add, length, mul, sub } from '../../../shared/vector';
import { obstacleSet, sampleBlocked, mouthAt, TUBE_RATIO } from './obstacles';

export type Violation = { contact:string; at:number; reason:string; distance:number };
export type Validation = { ok:boolean; violations:Violation[]; margins:{contact:string;minimum:number}[] };

function samplePolyline(points:Vec3[],count=140):{point:Vec3;t:number}[] {
  const segments=points.slice(1).map((p,i)=>({a:points[i],b:p,d:length(sub(p,points[i]))}));
  const total=segments.reduce((sum,segment)=>sum+segment.d,0)||1;
  const out:{point:Vec3;t:number}[]=[];
  for(let k=0;k<=count;k++){
    const target=total*k/count;
    let travelled=0,point=points[points.length-1];
    for(const segment of segments){
      if(travelled+segment.d>=target){
        point=add(segment.a,mul(sub(segment.b,segment.a),(target-travelled)/(segment.d||1)));
        break;
      }
      travelled+=segment.d;
    }
    out.push({point,t:k/count});
  }
  return out;
}
function onWire(point:Vec3,frames:Frame[]):boolean {
  return frames.some(frame=>{
    if(Math.abs(point.y-frame.center.y)>=TUBE_RATIO*frame.radius*2)return false;
    const radial=length(sub({x:point.x,y:frame.center.y,z:point.z},frame.center));
    if(Math.abs(radial-frame.radius)>TUBE_RATIO*frame.radius*1.5)return false;
    let best=Infinity;
    for(let i=0;i<56;i++){
      const p=add({x:frame.center.x,y:frame.center.y,z:frame.center.z},{x:Math.cos(i/56*Math.PI*2)*frame.radius,y:0,z:Math.sin(i/56*Math.PI*2)*frame.radius});
      best=Math.min(best,length(sub(p,point)));
    }
    return best<TUBE_RATIO*frame.radius*1.15;
  });
}
function wireDistance(point:Vec3,frames:Frame[]):number {
  let best=Infinity;
  for(const frame of frames){
    if(Math.abs(point.y-frame.center.y)>TUBE_RATIO*frame.radius*3)continue;
    for(let i=0;i<56;i++){
      const a=add({x:frame.center.x,y:frame.center.y,z:frame.center.z},{x:Math.cos(i/56*Math.PI*2)*frame.radius,y:0,z:Math.sin(i/56*Math.PI*2)*frame.radius});
      const b=add({x:frame.center.x,y:frame.center.y,z:frame.center.z},{x:Math.cos((i+1)/56*Math.PI*2)*frame.radius,y:0,z:Math.sin((i+1)/56*Math.PI*2)*frame.radius});
      best=Math.min(best,pointSegment(point,a,b));
    }
  }
  return best;
}
function pointSegment(point:Vec3,a:Vec3,b:Vec3):number {
  const ab=sub(b,a);
  const denom=ab.x*ab.x+ab.y*ab.y+ab.z*ab.z||1;
  const ap=sub(point,a);
  const t=Math.max(0,Math.min(1,(ap.x*ab.x+ap.y*ab.y+ap.z*ab.z)/denom));
  return length(sub(point,add(a,mul(ab,t))));
}
export function validateScheme(scheme:Scheme,strands:Map<string,{points:Vec3[]}>,frames:Frame[]):Validation {
  const violations:Violation[]=[];const margins:{contact:string;minimum:number}[]=[];
  const obstacles=obstacleSet(frames);
  for(const contact of scheme.contacts){
    const key=[contact.a,contact.b].sort().join('~');
    const strand=strands.get(key);
    if(!strand){violations.push({contact:contact.id,at:0,reason:'接触丝带缺失',distance:NaN});continue;}
    const samples=samplePolyline(strand.points);
    const ends=[strand.points[0],strand.points[strand.points.length-1]];
    const mouthEnds=ends.map(point=>mouthAt(point,obstacles)!==null||onWire(point,frames));
    const anchorMouths=ends.map(point=>mouthAt(point,obstacles));
    const tip=Math.max(...frames.map(frame=>frame.radius))*TUBE_RATIO*2.6;
    let minimum=Infinity;
    for(const sample of samples){
      if(sample.t<.03||sample.t>1-.03)continue;
      const tipBand=ends.map((point,index)=>mouthEnds[index]?length(sub(sample.point,point)):Infinity);
      const inMouthZone=anchorMouths.some(mouth=>mouth&&length(sub(sample.point,mouth.center))<mouth.radius*1.7);
      const exempt=inMouthZone||Math.min(...tipBand)<tip;
      const reason=sampleBlocked(sample.point,obstacles);
      minimum=Math.min(minimum,wireDistance(sample.point,frames));
      if(reason&&!exempt)violations.push({contact:contact.id,at:sample.t,reason:reason==='wire'?'丝带擦入线框线材':'丝带穿入线框实体',distance:minimum});
    }
    margins.push({contact:contact.id,minimum});
  }
  return {ok:violations.length===0,violations,margins};
}
