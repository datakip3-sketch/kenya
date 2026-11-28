'use client';
import {Icon} from './icons';
export function MetricCard({label,value,note,icon='Reports',tone='teal',selected,onClick,change}){
 const body=<><div className="dk-metric-top"><span className={'dk-metric-icon '+tone}><Icon name={icon} size={20}/></span>{onClick&&<span className="dk-metric-arrow"><Icon name="right" size={16}/></span>}</div><span className="dk-metric-label">{label}</span><strong className="dk-metric-value">{value??'—'}</strong><div className="dk-metric-footer">{change!==null&&change!==undefined&&<span className={'ml-change '+(change>=0?'up':'down')}>{change>=0?'↑':'↓'} {Math.abs(change).toFixed(1)}%</span>}{note&&<span>{note}</span>}</div></>;
 const cls='card dk-metric-card'+(selected?' selected':'');
 return onClick?<button type="button" className={cls} aria-pressed={!!selected} onClick={onClick}>{body}</button>:<div className={cls}>{body}</div>;
}
export function MetricGrid({items}){return <div className="dk-metric-grid">{items.map(item=><MetricCard key={item.label} {...item}/>)}</div>}
