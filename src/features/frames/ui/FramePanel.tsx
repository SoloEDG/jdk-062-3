import type { Frame, Hole } from '../../../shared/types';
export function FramePanel({frames,selected,choose,update,spread,addHole,removeHole,updateHole}:{
  frames:Frame[]; selected:number; choose:(id:number)=>void; update:(patch:Partial<Frame>)=>void; spread:(d:number)=>void;
  addHole:(id:number)=>void; removeHole:(id:number)=>void; updateHole:(id:number,holeId:number,patch:Partial<Hole>)=>void;
}) {
  const f=frames.find(f=>f.id===selected)!;
  const separation=Math.abs(frames[1].center.y-frames[0].center.y);
  const hole=f.holes[f.holes.length-1];
  return <section className="panel"><h2>线框搭建</h2>
    <div className="tabs">{frames.map(f=><button key={f.id} aria-pressed={f.id===selected} onClick={()=>choose(f.id)}>线框 {f.id}</button>)}</div>
    <label>边界形状<select value={f.kind} onChange={e=>update({kind:e.target.value as Frame['kind']})}><option value="circle">圆环</option><option value="square">四边折线框</option><option value="triangle">三角折线框</option></select></label>
    <label>框间距 <output>{separation.toFixed(2)}</output><input aria-label="框间距" type="range" min=".3" max="3" step=".02" value={separation} onChange={e=>spread(+e.target.value)}/></label>
    <label>半径 <output>{f.radius.toFixed(2)}</output><input aria-label="半径" type="range" min=".55" max="1.4" step=".02" value={f.radius} onChange={e=>update({radius:+e.target.value})}/></label>
    <label>横向偏移 <output>{f.center.x.toFixed(2)}</output><input aria-label="横向偏移" type="range" min="-.75" max=".75" step=".03" value={f.center.x} onChange={e=>update({center:{...f.center,x:+e.target.value}})}/></label>
    <label>折线转角 <output>{f.turn}°</output><input aria-label="折线转角" type="range" min="0" max="90" value={f.turn} onChange={e=>update({turn:+e.target.value})}/></label>
    <div className="pair"><button onClick={()=>addHole(f.id)} disabled={f.holes.length>=4}>开孔</button><button onClick={()=>removeHole(f.id)} disabled={!f.holes.length}>移除末孔</button></div>
    {f.radius*.68>separation/2&&f.holes.length>0&&<small>孔半径接近或超过一半框距时，孔边接触容易被框体挡住；草图只保留不穿框的绕行方案。</small>}
    {hole?<div className="hole-editor">
      <small>孔 {hole.id} · {f.holes.length} 个孔</small>
      <label>孔宽 <output>{hole.width.toFixed(2)}</output><input aria-label="孔宽" type="range" min=".03" max=".2" step=".01" value={hole.width} onChange={e=>updateHole(f.id,hole.id,{width:+e.target.value})}/></label>
      <label>孔边拉动 A <output>{hole.pullA.toFixed(2)}</output><input aria-label="孔边拉动 A" type="range" min="0" max=".8" step=".02" value={hole.pullA} onChange={e=>updateHole(f.id,hole.id,{pullA:+e.target.value})}/></label>
      <label>孔边拉动 B <output>{hole.pullB.toFixed(2)}</output><input aria-label="孔边拉动 B" type="range" min="0" max=".8" step=".02" value={hole.pullB} onChange={e=>updateHole(f.id,hole.id,{pullB:+e.target.value})}/></label>
      <label className="check"><input type="checkbox" checked={hole.sealed} onChange={e=>updateHole(f.id,hole.id,{sealed:e.target.checked})}/>独立封边（不参与共享接触）</label>
    </div>:<small>这个线框还没有孔。开孔后可以分别拉动 A / B 两侧孔边。</small>}
    <small>拖动观察区的金色支点可调整线框位置。</small>
  </section>;
}
