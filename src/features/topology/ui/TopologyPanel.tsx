import { useState } from 'react';
import type { Frame, Scheme, Vec3 } from '../../../shared/types';
import type { NodeMap } from '../lib/schemes';

import { SegmentationView } from './SegmentationView';
import { HoleCompare } from './HoleCompare';

type Net={nodes:NodeMap;strands:Map<string,{points:Vec3[]}>;blocked:number;candidates:number};
type Turn={turn:number;crossings:number;overWire:number;markerKeys:string[]};

function nodeWidth(net:Net,key:string):number {
  const node=net.nodes.get(key);
  return node?node.radius*.5:0;
}
function groups(scheme:Scheme,net:Net):string[] {
  const out:string[]=[];
  for(const key of net.nodes.keys()){
    const node=net.nodes.get(key)!;
    if(node.kind!=='ring'&&!(scheme.contacts.some(c=>c.a===key||c.b===key)))continue;
    const group=scheme.contacts.filter(c=>c.a===key||c.b===key).map(c=>c.a===key?c.b:c.a);
    out.push(`${key} ↔ ${group.join(', ')||'无接触'}`);
  }
  return out;
}
export function TopologyPanel({schemes,selected,selectedSignature,setSelectedSignature,selectedContact,setSelectedContact,net,frames,turnRecords,focusTurn,setFocusTurn}:{
  schemes:Scheme[]; selected:Scheme|null; selectedSignature:string|null;
  setSelectedSignature:(s:string|null)=>void; selectedContact:string|null; setSelectedContact:(s:string|null)=>void;
  net:Net; frames:Frame[]; turnRecords:Turn[]; focusTurn:number; setFocusTurn:(t:number)=>void;
}) {
  const [showAll,setShowAll]=useState(false);
  const [mode,setMode]=useState<'mesh'|'sketch'>('mesh');
  const contacts=selected?.contacts??[];
  const selectable=showAll?schemes:schemes.slice(0,8);
  return <section className="panel topology">
    <header><h2>分泡拓扑草图</h2><span className="badge">{schemes.length} 个不穿框方案</span></header>
    <SegmentationView scheme={selected} nodes={net.nodes} strands={net.strands} frames={frames}
      selectedContact={selectedContact} chooseContact={setSelectedContact}
      selectedScheme={selectedSignature} chooseScheme={setSelectedSignature}
      mode={mode} onMode={setMode}/>
    <p className="hint">点选交线或接触点，右侧“接触段”会定位；拖动草图旋转，投影交叉与接触图分开记录。</p>
    <div className="scheme-strip">
      {selectable.map(scheme=><button key={scheme.signature} aria-pressed={scheme.signature===selected?.signature}
        className={scheme.signature===selected?.signature?'scheme-chip active':'scheme-chip'}
        onClick={()=>{setSelectedSignature(scheme.signature);setSelectedContact(null);}}>
        <b>{scheme.groups===1?'连通':`${scheme.groups} 组`}</b>
        <small>{scheme.minArea.toFixed(2)}–{scheme.maxArea.toFixed(2)}</small>
      </button>)}
      {!showAll&&schemes.length>8&&<button className="scheme-chip more" onClick={()=>setShowAll(true)}>全部 {schemes.length} 个 →</button>}
      {showAll&&schemes.length>8&&<button className="scheme-chip more" onClick={()=>setShowAll(false)}>收起</button>}
    </div>
    <p className="readout">当前方案：<strong>{selected?.signature??'—'}</strong></p>
    <p className="readout">可行面积范围 <strong>{selected?selected.minArea.toFixed(3):'—'} – {selected?selected.maxArea.toFixed(3):'—'}</strong> · 分 {selected?.groups??0} 组 · 不穿框 {net.blocked===0?'全部可连':'部分接触被挡'}</p>
    <ul className="contacts">{contacts.map(contact=><li key={contact.id}>
      <button aria-pressed={contact.id===selectedContact} onClick={()=>setSelectedContact(contact.id)}>
        <strong>{contact.id}</strong> {contact.a} ↔ {contact.b}
      </button>
      <small>丝带长 {contact.length.toFixed(3)} · {contact.sealed?'独立封边':'共享泡面'} · 估算面积 {(contact.length*Math.max(.018,(nodeWidth(net,contact.a)+nodeWidth(net,contact.b))/2)).toFixed(3)}</small>
    </li>)}</ul>
    <ul className="groups">{selected&&groups(selected,net).slice(0,8).map(line=><li key={line}>{line}</li>)}</ul>
    <HoleCompare frames={frames} selectedContact={selectedContact} chooseContact={setSelectedContact}/>
  </section>;
}
