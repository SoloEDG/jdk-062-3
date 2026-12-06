export type PickCandidate = { x:number;y:number;contact:string;scheme:string;marker:string;contacts:string[] };
export type Pick = { contact:string;scheme:string;marker:string;contacts:string[] };
export function pickContact(px:number,py:number,items:PickCandidate[],tolerance=10):Pick|null {
  let best:PickCandidate|null=null,bestD=tolerance;
  for(const item of items){
    const d=Math.hypot(item.x-px,item.y-py);
    if(d<bestD){bestD=d;best=item;}
  }
  return best?{contact:best.contact,scheme:best.scheme,marker:best.marker,contacts:best.contacts}:null;
}
