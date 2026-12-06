import type { Contact, Scheme, Vec3 } from '../../../shared/types';
import { project } from '../../observer';
import type { NodeMap } from './schemes';

export type ScreenPoint = { x:number;y:number;z:number };
export type Marker = { key:string; x:number;y:number; contacts:string[]; strands:[string,string]|string[] };
export const MARK_PITCH=.18;

export function projectStrand(points:Vec3[],yaw:number,width=1000,height=650,pitch=MARK_PITCH):ScreenPoint[] {
  const view={yaw,pitch,zoom:1,wire:false};
  return points.map(p=>project(p,view,width,height));
}
function orientation(a:ScreenPoint,b:ScreenPoint,c:ScreenPoint){return (b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);}
function intersection(a:ScreenPoint,b:ScreenPoint,c:ScreenPoint,d:ScreenPoint):{x:number;y:number}|null {
  const d1=orientation(c,d,a),d2=orientation(c,d,b),d3=orientation(a,b,c),d4=orientation(a,b,d);
  if(!(((d1>0)!==(d2>0))&&((d3>0)!==(d4>0)))||d1===d2||d3===d4)return null;
  const t=d3/(d3-d4);
  return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};
}
function hitsBetween(a:ScreenPoint[],b:ScreenPoint[],closed:boolean):{x:number;y:number}[] {
  const hits:{x:number;y:number}[]=[];
  const edges=closed?b.length:b.length-1;
  for(let m=0;m<a.length-1;m++)for(let n=0;n<edges;n++){
    const hit=intersection(a[m],a[m+1],b[n],b[(n+1)%b.length]);
    if(hit)hits.push(hit);
  }
  return hits;
}
function centroid(hits:{x:number;y:number}[]) {
  return {x:hits.reduce((sum,hit)=>sum+hit.x,0)/hits.length,y:hits.reduce((sum,hit)=>sum+hit.y,0)/hits.length};
}

export function crossingMarkers(scheme:Scheme,nodes:NodeMap,strands:Map<string,{points:Vec3[]}>,yaw:number,pitch=MARK_PITCH):Marker[] {

  const visible:{key:string;contact:Contact;points:ScreenPoint[]}[]=[];
  for(const contact of scheme.contacts){
    const key=[contact.a,contact.b].sort().join('~');
    const strand=strands.get(key);
    if(!strand)continue;
    visible.push({key,contact,points:projectStrand(strand.points,yaw,1000,650,pitch)});
  }
  const enriched=visible;
  const markers:Marker[]=[];
  for(let i=0;i<enriched.length;i++)for(let j=i+1;j<enriched.length;j++){
    const a=enriched[i],b=enriched[j];
    if(a.key.split('~').some(key=>b.key.split('~').includes(key)))continue;
    const hits=hitsBetween(a.points,b.points,false);
    if(!hits.length)continue;
    const {x,y}=centroid(hits);
    markers.push({key:`${a.contact.id}×${b.contact.id}`,x,y,contacts:[a.contact.id,b.contact.id],strands:[a.key,b.key]});
  }
  for(const contact of scheme.contacts){
    const key=[contact.a,contact.b].sort().join('~');
    const strand=strands.get(key);if(!strand)continue;
    const points=projectStrand(strand.points,yaw,1000,650,pitch).slice(1,-1);
    for(const node of nodes.values()){
      if(node.key===contact.a||node.key===contact.b)continue;
      const rim=projectStrand(node.rim,yaw,1000,650,pitch);
      const hits=hitsBetween(points,rim,true);
      if(!hits.length)continue;
      const {x,y}=centroid(hits);
      markers.push({key:`${contact.id}×${node.key}`,x,y,contacts:[contact.id],strands:[key,node.key]});
    }
  }
  return markers;
}
