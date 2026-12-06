import type { Frame, Hole } from '../../../shared/types';
import { NEUTRAL_HOLE } from '../lib/boundary';
export function initialFrames():Frame[] {
  const holes:Frame['holes']= [
    {id:1,phase:.24,width:.09,pullA:.28,pullB:.16,sealed:false},
    {id:2,phase:.68,width:.08,pullA:.14,pullB:.3,sealed:false},
  ];
  return [
    {id:1,kind:'circle',center:{x:0,y:-.65,z:0},radius:1,turn:0,holes:structuredClone(holes)},
    {id:2,kind:'circle',center:{x:0,y:.65,z:0},radius:1,turn:0,holes:structuredClone(holes)},
  ];
}
export function updateFrame(frames:Frame[],id:number,change:Partial<Frame>) {
  return frames.map(frame=>frame.id===id?{...frame,...change}:frame);
}
export function spreadFrames(frames:Frame[],distance:number) {
  return frames.map((f,i)=>({...f,center:{...f.center,y:(i===0?-1:1)*distance/2}}));
}
export function addHole(frames:Frame[],id:number):Frame[] {
  return frames.map(frame=>{
    if(frame.id!==id) return frame;
    const holes=frame.holes??[];
    if(holes.length>=4) return frame;
    const used=new Set(holes.map(h=>h.phase));
    let phase:number|null=null;
    for(let k=0;k<24;k++){
      const candidate=((k*.17+frame.id*.31)%1);
      if(![...used].some(p=>Math.min(Math.abs(p-candidate),1-Math.abs(p-candidate))<.14)) {phase=candidate;break;}
    }
    if(phase===null) return frame;
    const hole:Hole={id:Math.max(0,...holes.map(h=>h.id),...frames.flatMap(f=>f.holes.map(h=>h.id)))+1,phase,width:.08,pullA:.18,pullB:.18,sealed:false};
    return {...frame,holes:[...holes,hole]};
  });
}
export function removeHole(frames:Frame[],id:number):Frame[] {
  return frames.map(frame=>frame.id!==id?frame:{...frame,holes:frame.holes.slice(0,-1)});
}
export function updateHole(frames:Frame[],id:number,holeId:number,patch:Partial<Hole>):Frame[] {
  return frames.map(frame=>frame.id!==id?frame:{...frame,holes:frame.holes.map(h=>h.id===holeId?{...h,...patch}:h)});
}
export function neutralHole(id:number,frameIndex:number):Hole {
  return {id,...NEUTRAL_HOLE,phase:NEUTRAL_HOLE.phase+.18*frameIndex};
}
