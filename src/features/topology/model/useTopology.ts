import { useMemo,useState } from 'react';
import type { Frame, Scheme } from '../../../shared/types';
import { network, enumerateSchemes, bestScheme } from '../lib/schemes';
import { buildTurnRecords, classifyTransition } from '../lib/rotation';

const frameSignature=(frames:Frame[])=>frames.map(f=>
  `${f.id}:${f.center.x},${f.center.y},${f.center.z},${f.radius},${f.kind},${f.turn}:${f.holes.map(h=>`${h.id},${h.phase},${h.width},${h.pullA},${h.pullB},${h.sealed}`).join(';')}`
).join('|');

export function useTopology(frames:Frame[]) {
  const key=frameSignature(frames);
  const net=useMemo(()=>network(frames),[key]);
  const schemes=useMemo(()=>enumerateSchemes(frames,net),[key,net]);
  const [selectedSignature,setSelectedSignature]=useState<string|null>(null);
  const [archivedSignature,setArchivedSignature]=useState<string|null>(null);
  const [archivedTurn,setArchivedTurn]=useState(0);
  const [selectedContact,setSelectedContact]=useState<string|null>(null);
  const [focusTurn,setFocusTurn]=useState(0);
  const selected=useMemo<Scheme|null>(()=>{
    if(selectedSignature){
      const found=schemes.find(s=>s.signature===selectedSignature);
      if(found)return found;
    }
    return schemes.length?bestScheme(schemes):null;
  },[schemes,selectedSignature]);
  const turnRecords=useMemo(()=>buildTurnRecords(net.nodes,net.strands,frames,selected),[net,frames,selected]);
  const archived=useMemo(()=>archivedSignature?{signature:archivedSignature}:null,[archivedSignature]);
  const mark=useMemo(()=>classifyTransition(archived,selected,focusTurn,turnRecords[focusTurn]??null),[archived,selected,turnRecords,focusTurn]);
  const archive=()=>{setArchivedSignature(selected?.signature??null);setArchivedTurn(focusTurn);};
  return {net,schemes,selected,selectedSignature,setSelectedSignature,selectedContact,setSelectedContact,
    focusTurn,setFocusTurn,turnRecords,mark,archive,archivedSignature:archivedSignature??null,
    archivedTurn,seam:turnRecords[0]?.seam??false};
}
