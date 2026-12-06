import { useEffect,useRef,useState } from 'react';
import type { Frame, Scheme, Vec3 } from '../../../shared/types';
import type { NodeMap } from '../lib/schemes';
import { renderMesh,type ContactHit } from './render';
import { pickContact } from '../lib/picking';

export function SegmentationView({scheme,nodes,strands,frames,selectedContact,chooseContact,selectedScheme,chooseScheme,mode,onMode}:{
  scheme:Scheme|null; nodes:NodeMap; strands:Map<string,{points:Vec3[]}>; frames:Frame[];
  selectedContact:string|null; chooseContact:(id:string|null)=>void;
  selectedScheme:string|null; chooseScheme:(signature:string)=>void; mode:'mesh'|'sketch'; onMode:(mode:'mesh'|'sketch')=>void;
}) {
  const ref=useRef<HTMLCanvasElement>(null);
  const hits=useRef<ContactHit[]>([]);
  const [yaw,setYaw]=useState(.6);
  const [pitch,setPitch]=useState(.28);
  const drag=useRef<{x:number;y:number}|null>(null);
  useEffect(()=>{
    const ctx=ref.current?.getContext('2d');
    if(!ctx)return;
    hits.current=renderMesh(ctx,{scheme,nodes,strands,frames,yaw,pitch,zoom:1,width:1000,height:620,
      selectedContact,selectedScheme,meshActive:mode==='mesh'});
  },[scheme,nodes,strands,frames,yaw,pitch,selectedContact,selectedScheme,mode]);
  return <div className="seg-view">
    <canvas ref={ref} width="1000" height="620" aria-label="分泡接触拓扑草图"
      onPointerDown={e=>drag.current={x:e.clientX,y:e.clientY}}
      onPointerMove={e=>{
        const old=drag.current;if(!old)return;
        const dx=e.clientX-old.x,dy=e.clientY-old.y;
        setYaw(yaw+dx*.008);setPitch(Math.max(-1.1,Math.min(1.1,pitch+dy*.008)));
        drag.current={x:e.clientX,y:e.clientY};
      }}
      onPointerUp={e=>{
        const old=drag.current;
        drag.current=null;
        if(!old||Math.hypot(e.clientX-old.x,e.clientY-old.y)>4)return;
        const rect=e.currentTarget.getBoundingClientRect();
        const px=(e.clientX-rect.left)*1000/rect.width,py=(e.clientY-rect.top)*620/rect.height;
        const hit=pickContact(px,py,hits.current);
        if(hit){
          chooseContact(hit.contact);
          chooseScheme(hit.scheme);
        }
      }}
    />
    <p className="seg-legend"><span className="swatch strand"/> 接触丝带 <span className="swatch plate"/> 泡面薄片 <span className="swatch cross"/> 投影交叉</p>
    <div className="pair mode-switch"><button aria-pressed={mode==='mesh'} onClick={()=>onMode('mesh')}>曲面示意</button><button aria-pressed={mode==='sketch'} onClick={()=>onMode('sketch')}>拓扑草图</button></div>
  </div>;
}
