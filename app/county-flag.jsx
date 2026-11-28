'use client';
import {useState} from 'react';
import {Icon} from './icons';
import manifest from '../public/county-flags/manifest.json';
import {countyAsset,countySprite,kenyaCounty} from '../lib/county-flags.mjs';
export function CountyFlag({name,size=18}){
 const county=kenyaCounty(name),sprite=countySprite(manifest,name),asset=countyAsset(manifest,name),[failed,F]=useState('');
 if(sprite)return <span className="dk-county-sprite" aria-hidden="true" title={county+' county flag'} style={{width:Math.round(size*1.5),height:size,backgroundPosition:(sprite.column*25)+'% '+(sprite.row*12.5)+'%'}}/>;
 return asset&&failed!==asset.path?<img className="dk-county-flag" src={asset.path} alt="" title={county+' county flag'} width={Math.round(size*1.5)} height={size} loading="lazy" decoding="async" onError={()=>F(asset.path)}/>:<span className="dk-county-placeholder" title={county?'County flag not available':'Location'}><Icon name="Geography" size={size}/></span>;
}
