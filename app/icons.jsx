'use client';
import {coreIcons} from '../lib/coreui-icons-data';
import {simpleIcons} from '../lib/simple-icons-data';
import {coreBrands} from '../lib/coreui-brand-data';
import {menuIcons,sourceBrand,deviceIcon} from '../lib/icon-mapping.mjs';
const brandColors={google:'#4285f4',facebook:'#1877f2',instagram:'#c13584',whatsapp:'#16894f',pinterest:'#bd081c',youtube:'#d92323',linkedin:'#0a66c2',tiktok:'#222',x:'#222',reddit:'#f04416',duckduckgo:'#c84c2a',yahoo:'#5f01d1',bing:'#087d85',telegram:'#2589bb',github:'#24292f',threads:'#222'};
function Vector({data,size,color}){return <svg width={size} height={size} viewBox={data.viewBox} fill={color||'currentColor'} aria-hidden="true" focusable="false" style={{flexShrink:0}}>{data.paths.map((p,i)=><path key={i} d={p}/>)}</svg>}
export function BrandIcon({name,size=18,colored=true}){const data=simpleIcons[name]||coreBrands[name];return data?<Vector data={data} size={size} color={colored?brandColors[name]:undefined}/>:<Icon name="globe" size={size}/>}
export function Icon({name,size=20}){if(name==='WhatsApp')return <BrandIcon name="whatsapp" size={size} colored={false}/>;const data=coreIcons[menuIcons[name]]||coreIcons.home;return <Vector data={data} size={size}/>}
export function SourceIcon({value,size=16}){const brand=sourceBrand(value);return brand?<BrandIcon name={brand} size={size}/>:<Icon name={String(value||'').toLowerCase()==='direct'?'link':'globe'} size={size}/>}
export function DeviceIcon({value,size=16}){return <Icon name={deviceIcon(value)} size={size}/>}
