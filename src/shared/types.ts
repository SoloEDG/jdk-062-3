export type Vec3 = { x:number; y:number; z:number };
export type Hole = { id:number; phase:number; width:number; pullA:number; pullB:number; sealed:boolean };
export type Frame = { id:number; kind:'circle'|'square'|'triangle'; center:Vec3; radius:number; turn:number; holes:Hole[] };
export type Surface = { vertices:Vec3[]; triangles:[number,number,number][]; neck:number; area:number; state:'joined'|'separate'; tick:number };
export type View = { yaw:number; pitch:number; zoom:number; wire:boolean };
export type Sculpture = { frames:Frame[]; surface:Surface; view:View; tension:number; amplitude:number; notice:string };
export type Contact = { id:string; a:string; b:string; length:number; facets:[string,string]; holes:number[]; sealed:boolean };
export type Scheme = {
  signature:string; edges:[string,string][]; area:number; minArea:number; maxArea:number;
  facets:number; groups:number; contacts:Contact[]; invalid:boolean; reason:string; sample:number; display?:string;
};
export type RotationMark = { turn:number; kind:'topology'|'projection'|'none'; detail:string };
export type Work = {
  id:number; date:string; title:string; frames:Frame[]; surface:Surface; view:View;
  signature?:string; turn?:number; crossings?:string[]; kinds?:string[]; seam?:boolean; archivedSignature?:string|null;
};
