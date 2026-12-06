import type { Frame, RotationMark, Scheme, Vec3 } from '../../../shared/types';
import { project } from '../../observer';
import { crossingMarkers } from './markers';
import { obstacleSet } from './obstacles';
import type { NodeMap } from './schemes';

export const TURN_STEPS=16;
export type TurnRecord = { turn:number; yaw:number; signature:string; crossings:number; overWire:number; markerKeys:string[]; seam:boolean };
export type TurnAudit = { records:TurnRecord[]; marks:RotationMark[] };
function orientation(a:{x:number;y:number},b:{x:number;y:number},c:{x:number;y:number}){return (b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);}
function segmentCross(a:{x:number;y:number},b:{x:number;y:number},c:{x:number;y:number},d:{x:number;y:number}) {
  const d1=orientation(c,d,a),d2=orientation(c,d,b),d3=orientation(a,b,c),d4=orientation(a,b,d);
  return ((d1>0)!==(d2>0))&&((d3>0)!==(d4>0));
}
function countWireOverlap(scheme:Scheme,strands:Map<string,{points:Vec3[]}>,frames:Frame[],yaw:number) {
  const view={yaw,pitch:.32,zoom:1,wire:false};
  let count=0;
  for(const contact of scheme.contacts){
    const key=[contact.a,contact.b].sort().join('~');
    const strand=strands.get(key);if(!strand)continue;
    const points=strand.points.map(p=>project(p,view,1000,650));
    for(const wire of obstacleSet(frames)){
      const loop=wire.points.map((p:Vec3)=>project(p,view,1000,650));
      for(let m=0;m<points.length-1;m++)for(let n=0;n<loop.length;n++){
        if(segmentCross(points[m],points[m+1],loop[n],loop[(n+1)%loop.length]))count++;
      }
    }
  }
  return count;
}
export function buildTurnRecords(nodes:NodeMap,strands:Map<string,{points:Vec3[]}>,frames:Frame[],scheme:Scheme|null):TurnRecord[] {
  const records:TurnRecord[]=[];
  for(let step=0;step<TURN_STEPS;step++){
    const yaw=step/TURN_STEPS*Math.PI*2;
    if(!scheme){
      records.push({turn:step,yaw,signature:'none',crossings:0,overWire:0,markerKeys:[],seam:false});
      continue;
    }
    const markers=crossingMarkers(scheme,nodes,strands,yaw);
    records.push({turn:step,yaw,signature:scheme.signature,crossings:markers.length,
      overWire:countWireOverlap(scheme,strands,frames,yaw),
      markerKeys:markers.map(m=>m.key),seam:false});
  }
  if(records.length){
    const first=new Set(records[0].markerKeys);
    const last=new Set(records[records.length-1].markerKeys);
    const same=first.size===last.size&&[...first].every(key=>last.has(key));
    records[0].seam=same;
    records[records.length-1].seam=same;
  }
  return records;
}
export function classifyTransition(previous:{signature:string}|null,next:Scheme|null,turn:number,record:TurnRecord|null):RotationMark {
  if(previous&&next&&previous.signature!==next.signature)
    return {turn,kind:'topology',detail:`拓扑转换：${previous.signature} → ${next.signature}`};
  if(previous&&next&&record&&(record.crossings>0||record.overWire>0))
    return {turn,kind:'projection',detail:`接触图仍是 ${next.signature}；${record.crossings} 处丝带投影交叉 / ${record.overWire} 处与线框投影重叠`};
  if(previous&&next)
    return {turn,kind:'none',detail:`接触图仍是 ${next.signature}；此转角无投影交叉`};
  return {turn,kind:'projection',detail:'缺少对照方案，仅标记投影交叉'};
}
