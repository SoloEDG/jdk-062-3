import type { Frame, Scheme, Vec3 } from '../../../shared/types';
import { project } from '../../observer';
import { boundaries } from '../../frames';
import { schemeMesh } from '../lib/mesh';
import { crossingMarkers } from '../lib/markers';
import { strandWidth } from '../lib/schemes';
import type { NodeMap } from '../lib/schemes';

export type RenderInput = {
  scheme:Scheme|null; nodes:NodeMap; strands:Map<string,{points:Vec3[]}>; frames:Frame[];
  yaw:number; pitch:number; zoom:number; width:number; height:number;
  selectedContact:string|null; selectedScheme:string|null;
  meshActive?:boolean;
};
export type ContactHit = {x:number;y:number;contact:string;scheme:string;marker:string;contacts:string[]};

export function renderMesh(ctx:CanvasRenderingContext2D,input:RenderInput):ContactHit[] {
  const {width:w,height:h}=input;
  const view={yaw:input.yaw,pitch:input.pitch,zoom:input.zoom,wire:false};
  ctx.clearRect(0,0,w,h);ctx.fillStyle='#111d34';ctx.fillRect(0,0,w,h);
  ctx.strokeStyle='#526e8c20';ctx.lineWidth=1;
  for(let x=0;x<w;x+=40){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke();}
  for(let y=0;y<h;y+=40){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}
  const hits:ContactHit[]=[];
  if(!input.scheme)return hits;
  const nodes=input.nodes;
  const networkLike={nodes,strands:input.strands};
  const mesh=schemeMesh(nodes,networkLike,input.scheme,(a,b)=>strandWidth(a,b,input.frames));
  const points=mesh.vertices.map(p=>project(p,view,w,h));
  if(input.meshActive??true){
    const tris=mesh.triangles.map((ids,i)=>({ids,i,tag:mesh.tags[i],z:ids.reduce((sum,id)=>sum+points[id].z,0)/3})).sort((a,b)=>a.z-b.z);
    for(const {ids,tag} of tris){
      const a=points[ids[0]],b=points[ids[1]],c=points[ids[2]];
      const emphasized=tag.kind==='strand'&&tag.contact===input.selectedContact;
      let fill='hsla(190,55%,64%,.34)';
      if(tag.kind==='strand')fill=emphasized?'hsla(42,95%,66%,.92)':'hsla(258,68%,74%,.62)';
      ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.lineTo(c.x,c.y);ctx.closePath();
      ctx.fillStyle=fill;ctx.fill();
      ctx.strokeStyle=tag.kind==='strand'?'#d8c8ff30':'#bfe9ff20';ctx.lineWidth=.5;ctx.stroke();
    }
  }
  for(const point of mesh.contactPoint){
    const screen=project(point.point,view,w,h);
    const active=point.contact===input.selectedContact;
    ctx.beginPath();ctx.arc(screen.x,screen.y,active?6:4,0,Math.PI*2);
    ctx.fillStyle=active?'#ffd166':'#c9b6ff';ctx.globalAlpha=active?1:.8;ctx.fill();ctx.globalAlpha=1;
    ctx.strokeStyle='#111d34';ctx.lineWidth=1.2;ctx.stroke();
    hits.push({x:screen.x,y:screen.y,contact:point.contact,marker:point.contact,contacts:[point.contact],scheme:input.scheme.signature});
  }
  const markers=crossingMarkers(input.scheme,nodes,input.strands,input.yaw);
  for(const marker of markers){
    const selected=marker.contacts.some(contact=>contact===input.selectedContact);
    ctx.beginPath();ctx.arc(marker.x,marker.y,selected?7:5,0,Math.PI*2);
    ctx.fillStyle=selected?'#ffd166':'#ff7d9c';ctx.fill();
    ctx.strokeStyle='#111d34';ctx.lineWidth=1.5;ctx.stroke();
    for(const contact of marker.contacts)hits.push({x:marker.x,y:marker.y,contact,marker:marker.key,contacts:marker.contacts,scheme:input.scheme.signature});
  }
  boundaries(input.frames).forEach((loop,index)=>{
    ctx.beginPath();loop.forEach((p,i)=>{const q=project(p,view,w,h);if(i)ctx.lineTo(q.x,q.y);else ctx.moveTo(q.x,q.y);});ctx.closePath();
    ctx.strokeStyle=input.frames[index].id===1?'#ffd3a0':'#83a8c2';ctx.lineWidth=2;ctx.stroke();
  });
  ctx.fillStyle='#9bb0c8';ctx.font='12px monospace';
  const label=input.scheme.signature.length>46?`${input.scheme.signature.slice(0,45)}…`:input.scheme.signature;
  ctx.fillText(label,w-24-ctx.measureText(label).width,h-17);
  return hits;
}
