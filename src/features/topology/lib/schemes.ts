import type { Contact, Frame, Scheme, Vec3 } from '../../../shared/types';
import { add, length, mul, sub } from '../../../shared/vector';
import { type FaceNode, faceNodes } from './geometry';
import { contactVariants, type Strand } from './contacts';
import { TUBE_RATIO } from './obstacles';
import { validateScheme } from './validate';

export type NodeMap = Map<string, FaceNode>;
export function nodeIndex(frames:Frame[]):NodeMap {
  return new Map(faceNodes(frames).map(node=>[node.key,node]));
}
export type Network = {
  nodes:NodeMap;
  strands:Map<string,Strand>;
  minLength:Map<string,number>;
  maxLength:Map<string,number>;
  blocked:number; candidates:number;
};
export const MAX_CONTACTS=6;
export function network(frames:Frame[]):Network {
  const nodes=nodeIndex(frames);
  const list=[...nodes.values()];
  const strands=new Map<string,Strand>();
  const minLength=new Map<string,number>();
  const maxLength=new Map<string,number>();
  let blocked=0,candidates=0;
  for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){
    const a=list[i],b=list[j];
    if(a.sealed||b.sealed)continue;
    if(a.frameId===b.frameId)continue;
    const gap=length(sub(a.center,b.center));
    const scale=Math.max(frames[a.frame].radius,frames[b.frame].radius);
    if(gap>2.8*scale)continue;
    candidates++;
    const variants=contactVariants(a,b,frames);
    if(!variants.length){blocked++;continue;}
    const key=[a.key,b.key].join('~');
    const shortest=variants[0];
    const longest=variants.filter(v=>v.length<=shortest.length*2.4+.4).sort((l,r)=>r.length-l.length)[0]??shortest;
    strands.set(key,shortest);
    minLength.set(key,shortest.length);
    maxLength.set(key,longest.length);
  }
  return {nodes,strands,minLength,maxLength,blocked,candidates};
}
export function strandWidth(a:FaceNode,b:FaceNode,frames:Frame[]):number {
  const frameA=frames[a.frame],frameB=frames[b.frame];
  const holeA=a.hole>=0?frameA.holes[a.hole]:null;
  const holeB=b.hole>=0?frameB.holes[b.hole]:null;
  const widthA=holeA?holeA.width*frameA.radius*2:Math.min(a.radius,b.radius)*.5;
  const widthB=holeB?holeB.width*frameB.radius*2:Math.min(a.radius,b.radius)*.5;
  return Math.max(.018,(widthA+widthB)/2);
}
export function strandArea(a:FaceNode,b:FaceNode,frames:Frame[],len:number):number {
  return len*strandWidth(a,b,frames);
}
function holeKey(frameId:number,holeId:number){return `F${frameId}H${holeId}`;}
export function schemeFromEdges(frames:Frame[],net:Network,edges:string[]):Scheme {
  const nodes=net.nodes;
  if(edges.some(edge=>edge.split('~').some(key=>nodes.get(key)?.sealed)))
    return {signature:edges.slice().sort().join('|')||'isolated',edges:edges.map(e=>e.split('~') as [string,string]),area:0,minArea:0,maxArea:0,facets:0,groups:0,contacts:[],invalid:true,reason:'sealed hole cannot host a contact',sample:edges.length};
  const usedNodes=new Set<string>();
  for(const edge of edges){const [x,y]=edge.split('~');usedNodes.add(x);usedNodes.add(y);}
  const usedHoleIds=new Set<number>();
  for(const key of usedNodes){
    const node=nodes.get(key);
    if(node&&node.kind==='hole'&&node.holeId!==null)usedHoleIds.add(node.holeId);
  }
  let baseArea=0;
  for(const node of nodes.values()){
    if(node.kind==='hole'){
      if(node.sealed&&!usedNodes.has(node.key))baseArea+=node.plateArea;
      continue;
    }
    const frame=frames[node.frame];
    let plate=node.plateArea;
    for(const hole of frame.holes){
      if(!hole.sealed&&!usedHoleIds.has(hole.id))
        plate-=holePlateArea(frame,hole,node.radius);
    }
    baseArea+=Math.max(plate,0);
  }
  const contacts:Contact[]=[];
  let minArea=baseArea,maxArea=baseArea,invalid=false,reason='';
  edges.forEach((edge,index)=>{
    const [akey,bkey]=edge.split('~');
    const a=nodes.get(akey),b=nodes.get(bkey);
    if(!a||!b){invalid=true;return;}
    const strand=net.strands.get(edge);
    if(!strand){invalid=true;reason='missing feasible strand';return;}
    const minL=net.minLength.get(edge)??strand.length;
    const maxL=net.maxLength.get(edge)??strand.length;
    const aMin=strandArea(a,b,frames,minL),aMax=strandArea(a,b,frames,maxL);
    minArea+=aMin;maxArea+=aMax;
    contacts.push({
      id:`C${index+1}`,a:akey,b:bkey,length:strand.length,facets:[akey,bkey],
      holes:[a.holeId,b.holeId].filter((x):x is number=>x!==null),
      sealed:(a.kind==='hole'&&!usedNodes.has(akey))||(b.kind==='hole'&&!usedNodes.has(bkey)),
    });
  });
  const signature=edges.slice().sort().join('|')||'isolated';
  return {signature,edges:edges.map(e=>e.split('~') as [string,string]),area:minArea,minArea,maxArea,
    facets:edges.length,groups:groupCount(nodes,edges),contacts,invalid,reason,sample:edges.length};
}
function holePlateArea(frame:Frame,hole:Frame['holes'][number],ringRadius:number):number {
  const w=hole.width*frame.radius;
  const pull=.5*(hole.pullA+hole.pullB);
  const stretch=1+Math.min(pull,1.2)*.45;
  const r=Math.min(ringRadius*.98,Math.max(w*1.15*stretch,w*1.15));
  return Math.PI*r*r;
}
export function groupCount(nodes:NodeMap,edges:string[]):number {
  const relevant=new Set<string>();
  for(const key of nodes.keys()){
    const node=nodes.get(key);
    if(node&&node.kind==='ring')relevant.add(key);
  }
  for(const edge of edges)for(const key of edge.split('~'))relevant.add(key);
  const parent=new Map<string,string>();
  const find=(x:string):string=>{const p=parent.get(x);return p===undefined||p===x?x:find(p);};
  for(const key of relevant)parent.set(key,key);
  for(const edge of edges){
    const [a,b]=edge.split('~');
    if(!parent.has(a)||!parent.has(b))continue;
    const ra=find(a),rb=find(b);if(ra!==rb)parent.set(ra,rb);
  }
  const roots=new Set<string>();
  for(const key of relevant)roots.add(find(key));
  return roots.size;
}
export function components(nodes:NodeMap,edges:string[]):{groups:string[][];count:number} {
  const parent=new Map<string,string>();
  const find=(x:string):string=>{const p=parent.get(x);return p===undefined||p===x?x:find(p);};
  for(const key of nodes.keys())parent.set(key,key);
  for(const edge of edges){
    const [a,b]=edge.split('~');
    if(!parent.has(a)||!parent.has(b))continue;
    const ra=find(a),rb=find(b);if(ra!==rb)parent.set(ra,rb);
  }
  const groups=new Map<string,string[]>();
  for(const key of nodes.keys()){
    const root=find(key);
    groups.set(root,[...(groups.get(root)??[]),key]);
  }
  return {groups:[...groups.values()],count:groups.size};
}
export function acyclic(edges:string[]):boolean {
  const parent=new Map<string,string>();
  const find=(x:string):string=>{const p=parent.get(x);return p===undefined||p===x?x:find(p);};
  for(const edge of edges){
    const [a,b]=edge.split('~');
    if(a===b)return false;
    const ra=find(a),rb=find(b);
    if(ra===rb)return false;
    parent.set(ra,rb);
  }
  return true;
}
export function strandIntersects(edge:string,edges:string[],net:Network):boolean {
  const strand=net.strands.get(edge);
  if(!strand)return false;
  const involved=new Set(edge.split('~'));
  for(const other of edges){
    if(other===edge)continue;
    const [c,d]=other.split('~');
    if(involved.has(c)||involved.has(d))continue;
    const os=net.strands.get(other);if(!os)continue;
    for(let i=0;i<strand.points.length-1;i++)for(let j=0;j<os.points.length-1;j++){
      if(segmentGap(strand.points[i],strand.points[i+1],os.points[j],os.points[j+1])<TUBE_RATIO*2.2)return true;
    }
  }
  return false;
}
function segmentGap(a:Vec3,b:Vec3,c:Vec3,d:Vec3):number {
  let best=Infinity;
  for(const t of [0,.25,.5,.75,1])best=Math.min(best,pointSegment(add(a,mul(sub(b,a),t)),c,d));
  for(const t of [0,.25,.5,.75,1])best=Math.min(best,pointSegment(add(c,mul(sub(d,c),t)),a,b));
  return best;
}
function pointSegment(p:Vec3,a:Vec3,b:Vec3):number {
  const ab=sub(b,a),t=Math.max(0,Math.min(1,dotProduct(sub(p,a),ab)/(dotProduct(ab,ab)||1)));
  return length(sub(p,add(a,mul(ab,t))));
}
function dotProduct(a:Vec3,b:Vec3){return a.x*b.x+a.y*b.y+a.z*b.z;}
export function enumerateSchemes(frames:Frame[],net:Network,cap=600):Scheme[] {
  const keys=[...net.strands.keys()];
  if(keys.length>18)keys.splice(18);
  const schemes:Scheme[]=[];
  const best=new Map<string,Scheme>();
  const consider=(edges:string[])=>{
    if(!acyclic(edges))return;
    if(edges.some(edge=>strandIntersects(edge,edges,net)))return;
    const signature=edges.slice().sort().join('|')||'isolated';
    const current=best.get(signature);
    if(current)return;
    const scheme=schemeFromEdges(frames,net,edges);
    if(scheme.invalid)return;
    const check=validateScheme(scheme,net.strands,frames);
    if(!check.ok)return;
    best.set(signature,scheme);
  };
  consider([]);
  for(let size=1;size<=MAX_CONTACTS;size++){
    const pick=(start:number,edges:string[])=>{
      if(edges.length===size){consider(edges);return;}
      for(let i=start;i<keys.length;i++)pick(i+1,[...edges,keys[i]]);
    };
    pick(0,[]);
    if(best.size>=cap)break;
  }
  const result=[...best.values()].sort((a,b)=>a.groups-b.groups||a.minArea-b.minArea);
  return result.slice(0,cap);
}
export function bestScheme(schemes:Scheme[]):Scheme {
  return [...schemes].sort((a,b)=>a.groups-b.groups||a.minArea-b.minArea)[0];
}
export function reachability(schemes:Scheme[],node:string):string[] {
  return schemes.filter(s=>s.contacts.some(c=>c.a===node||c.b===node)).map(s=>s.signature);
}
