import type { RotationMark, Scheme, Vec3 } from '../../../shared/types';
import type { TurnRecord } from '../lib/rotation';
import type { NodeMap } from '../lib/schemes';

export function RotationPanel({turnRecords,mark,focusTurn,setFocusTurn,nodes,strands,schemes,archive,archivedSignature,archivedTurn,seam}:{
  turnRecords:TurnRecord[]; mark:RotationMark; focusTurn:number; setFocusTurn:(t:number)=>void;
  nodes:NodeMap; strands:Map<string,{points:Vec3[]}>; schemes:Scheme[];
  archive:()=>void; archivedSignature:string|null; archivedTurn:number; seam:boolean;
}) {
  const current=turnRecords[focusTurn];
  return <section className="panel rotation">
    <header><h2>旋转记录</h2><span className="badge">{turnRecords.length} 步</span></header>
    <input aria-label="旋转步进" type="range" min="0" max={Math.max(turnRecords.length-1,0)} step="1"
      value={focusTurn} onChange={e=>setFocusTurn(+e.target.value)}/>
    <p className="readout">步 {focusTurn}/{Math.max(turnRecords.length-1,0)} · 角 {(current?.yaw??0)/Math.PI*2*360|0}°</p>
    <div className="rotation-gauge">
      {turnRecords.map(record=><button key={record.turn} aria-label={'旋转步 '+record.turn}
        className={`tick ${record.crossings||record.overWire?'proj':''} ${record.turn===focusTurn?'focus':''}`}
        onClick={()=>setFocusTurn(record.turn)}/>)}
    </div>
    <p className="readout">接触图 <strong>{current?.crossings?`${current.crossings} 处投影交叉`:'无投影交叉'}</strong> · 与线框重叠 {current?.overWire??0} 处</p>
    <p className="readout">首尾对齐：<strong>{seam?'已对齐（同签名同交叉）':'未对齐'}</strong> · 存档步 {archivedTurn} 的接触图为 {archivedSignature??'—'}</p>
    <div className="pair"><button onClick={archive} disabled={!schemes.length}>存档当前转角</button><span className="readout">已存 {archivedSignature??'—'} · 步 {archivedTurn}</span></div>
    <p className={mark.kind==='topology'?'mark topology':'mark'}>{(archivedSignature?'与存档相比 · ':'仅有当前方案 · ')+kindLabel(mark.kind)}：{mark.detail}</p>
    <p className="hint">投影交叉只写入转角记录，不改写接触图签名；转回一圈时用“存档当前转角”对照即可区分真实拓扑转换与仅屏幕交叉。</p>
  </section>;
}
function kindLabel(kind:RotationMark['kind']) {
  return kind==='topology'?'真实拓扑转换':kind==='projection'?'仅投影交叉':'无变化';
}
