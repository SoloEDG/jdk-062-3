import { useMemo,useState } from 'react';
import type { Frame } from '../../../shared/types';
import { frameHoles } from '../../frames';
import { network, schemeFromEdges } from '../lib/schemes';
import { validateScheme } from '../lib/validate';

export function HoleCompare({frames,selectedContact,chooseContact}:{frames:Frame[];selectedContact:string|null;chooseContact:(id:string|null)=>void}) {
  const holes:number[]=[];
  for(const frame of frames)for(const hole of frameHoles(frame))holes.push(hole.id);
  const unique=[...new Set(holes)];
  const [chosen,setChosen]=useState<number[]>(unique);
  const result=useMemo(()=>{
    const net=network(frames);
    const nodes=[...net.nodes.values()].filter(node=>node.kind==='hole'&&chosen.includes(node.holeId??-1));
    const edges:string[]=[];
    for(let i=0;i<nodes.length;i++)for(let j=i+1;j<nodes.length;j++){
      if(nodes[i].frameId===nodes[j].frameId)continue;
      const key=[nodes[i].key,nodes[j].key].sort().join('~');
      if(!net.strands.has(key))continue;
      edges.push(key);
    }
    const usable=edges.filter(key=>{
      const single=schemeFromEdges(frames,net,[key]);
      return validateScheme(single,net.strands,frames).ok;
    });
    const scheme=usable.length?schemeFromEdges(frames,net,usable.slice(0,4)):null;
    return {edges:usable,scheme,net};
  },[frames,chosen]);
  const isolated=frames.map(frame=>({id:frame.id,groups:[...new Set(frameHoles(frame).filter(hole=>chosen.includes(hole.id)).map(hole=>hole.id))]}));
  return <div className="hole-compare">
    <small>拉动不同孔边时，哪些孔-孔接触能成立：</small>
    <div className="pair">{unique.map(id=><button key={id} aria-pressed={chosen.includes(id)} onClick={()=>setChosen(chosen.includes(id)?chosen.filter(x=>x!==id):[...chosen,id])}>孔 {id}</button>)}</div>
    {result.edges.length?<ul className="contacts">{result.edges.map(key=>{
      const strand=result.net.strands.get(key)!;
      const nodes=key.split('~');
      return <li key={key}><button aria-pressed={!!selectedContact&&nodes.every(node=>selectedContact.includes(node))} onClick={()=>chooseContact(null)}>
        <strong>{nodes[0]} ↔ {nodes[1]}</strong></button><small>仅孔边接触 · 丝带长 {strand.length.toFixed(3)} · 共享泡面</small></li>;
    })}</ul>:<p className="hint">所选孔之间没有不穿框的直接接触。</p>}
    {result.scheme&&<p className="readout">只保留孔-孔接触时 <strong>{result.scheme.groups} 组</strong> · 面积 {result.scheme.minArea.toFixed(3)}–{result.scheme.maxArea.toFixed(3)}</p>}
    <small>{isolated.map(frame=>`框 ${frame.id}：孔 ${frame.groups.length?frame.groups.join(', '):'未选'}`).join(' · ')}</small>
  </div>;
}
