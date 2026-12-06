import type { Frame, Scheme, Vec3 } from '../../../shared/types';
import { add, length, mul, sub } from '../../../shared/vector';
import { type FaceNode } from './geometry';
export type MeshNetwork = { nodes:Map<string,FaceNode>; strands:Map<string,{points:Vec3[]}> };

export type MeshTag = { kind:'plate'|'strand'|'cap'; node?:string; contact?:string; scheme?:string };
export type SchemeMesh = { vertices:Vec3[]; triangles:[number,number,number][]; tags:MeshTag[]; contactPoint:{contact:string;point:Vec3}[] };
const SEG=12;
function ringAt(center:Vec3,nx:Vec3,ny:Vec3,radius:number,segments=SEG):Vec3[] {
  return Array.from({length:segments},(_,i)=>add(center,add(mul(nx,Math.cos(i/segments*Math.PI*2)*radius),mul(ny,Math.sin(i/segments*Math.PI*2)*radius))));
}
function tangentBasis(strand:Vec3[]):{nx:Vec3;ny:Vec3} {
  const dir=sub(strand[strand.length-1],strand[0]);
  const n=length(dir)||1;
  const unit=mul(dir,1/n);
  let ref={x:0,y:1,z:0};
  if(Math.abs(unit.y)>.9)ref={x:1,y:0,z:0};
  const nxRaw={x:unit.y*ref.z-unit.z*ref.y,y:unit.z*ref.x-unit.x*ref.z,z:unit.x*ref.y-unit.y*ref.x};
  const nx=mul(nxRaw,1/(length(nxRaw)||1));
  const nyRaw={x:unit.y*nx.z-unit.z*nx.y,y:unit.z*nx.x-unit.x*nx.z,z:unit.x*nx.y-unit.y*nx.x};
  return {nx,ny:mul(nyRaw,1/(length(nyRaw)||1))};
}
export function plateMesh(node:FaceNode,center:Vec3):{vertices:Vec3[];triangles:[number,number,number][]} {
  const vertices:Vec3[]=[center,...node.rim];
  const triangles:[number,number,number][]=[];
  for(let i=0;i<node.rim.length;i++)triangles.push([0,i+1,(i+1)%node.rim.length+1]);
  return {vertices,triangles};
}
export function strandMesh(points:Vec3[],radius:number,contact:string):{vertices:Vec3[];triangles:[number,number,number][];contactPoint:Vec3} {
  const {nx,ny}=tangentBasis(points);
  const vertices:Vec3[]=[];
  for(const point of points)vertices.push(...ringAt(point,nx,ny,radius));
  const triangles:[number,number,number][]=[];
  for(let i=0;i<points.length-1;i++)for(let s=0;s<SEG;s++){
    const a=i*SEG+s,b=i*SEG+(s+1)%SEG,c=(i+1)*SEG+s,d=(i+1)*SEG+(s+1)%SEG;
    triangles.push([a,c,b],[b,c,d]);
  }
  const mid=points[Math.floor(points.length/2)];
  return {vertices,triangles,contactPoint:mid};
}
export function schemeMesh(nodes:Map<string,FaceNode>,net:MeshNetwork,scheme:Scheme,width:(a:FaceNode,b:FaceNode)=>number):SchemeMesh {
  const vertices:Vec3[]=[];const triangles:[number,number,number][]=[];const tags:MeshTag[]=[];const contactPoint:SchemeMesh['contactPoint']=[];
  const used=new Set<string>();
  for(const contact of scheme.contacts){used.add(contact.a);used.add(contact.b);}
  for(const node of nodes.values()){
    if(node.kind==='hole'&&used.has(node.key))continue;
    if(node.kind==='hole'&&!node.sealed)continue;
    const mesh=plateMesh(node,node.center);
    const offset=vertices.length;
    vertices.push(...mesh.vertices);
    for(const tri of mesh.triangles){
      triangles.push([tri[0]+offset,tri[1]+offset,tri[2]+offset]);
      tags.push({kind:'plate',node:node.key});
    }
  }
  for(const contact of scheme.contacts){
    const a=nodes.get(contact.a),b=nodes.get(contact.b);
    if(!a||!b)continue;
    const strand=net.strands.get(`${contact.a}~${contact.b}`)??net.strands.get(`${contact.b}~${contact.a}`);
    if(!strand)continue;
    const mesh=strandMesh(strand.points,Math.max(width(a,b)*.55,.012),contact.id);
    const offset=vertices.length;
    vertices.push(...mesh.vertices);
    for(const tri of mesh.triangles){
      triangles.push([tri[0]+offset,tri[1]+offset,tri[2]+offset]);
      tags.push({kind:'strand',contact:contact.id});
    }
    contactPoint.push({contact:contact.id,point:mesh.contactPoint});
  }
  return {vertices,triangles,tags,contactPoint};
}
function pointOnRim(rim:Vec3[],t:number):Vec3 {
  const n=rim.length;
  const scaled=((t%1)+1)%1*n;
  const index=Math.floor(scaled),frac=scaled-index;
  return add(mul(rim[index%n],1-frac),mul(rim[(index+1)%n],frac));
}
export function schemeCenter(nodes:Map<string,FaceNode>):Vec3|null {
  const rings=[...nodes.values()].filter(n=>n.kind==='ring');
  if(!rings.length)return null;
  const c=rings.reduce((s,n)=>add(s,n.center),{x:0,y:0,z:0});
  return mul(c,1/rings.length);
}
export function schemeBounds(vertices:Vec3[]):{min:Vec3;max:Vec3} {
  if(!vertices.length)return {min:{x:0,y:0,z:0},max:{x:0,y:0,z:0}};
  const min={x:Infinity,y:Infinity,z:Infinity},max={x:-Infinity,y:-Infinity,z:-Infinity};
  for(const p of vertices){
    min.x=Math.min(min.x,p.x);min.y=Math.min(min.y,p.y);min.z=Math.min(min.z,p.z);
    max.x=Math.max(max.x,p.x);max.y=Math.max(max.y,p.y);max.z=Math.max(max.z,p.z);
  }
  return {min,max};
}
