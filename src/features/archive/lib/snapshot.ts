import type { Sculpture,Work } from '../../../shared/types';
export function snapshot(s:Sculpture,index:number,topology?:{signature:string;turn:number;crossings:string[];kinds:string[];seam:boolean;archivedSignature:string|null}):Work {
  const work:Work=structuredClone({id:Date.now(),title:'形态 '+index,date:new Date().toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'}),frames:s.frames,surface:s.surface,view:s.view});
  if(topology){
    work.signature=topology.signature;
    work.turn=topology.turn;
    work.crossings=topology.crossings;
    work.kinds=topology.kinds;
    work.seam=topology.seam;
    work.archivedSignature=topology.archivedSignature;
  }
  return work;
}
export function downloadWork(work:Work) {
  const url=URL.createObjectURL(new Blob([JSON.stringify(work,null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='soap-film-'+work.id+'.json';a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
