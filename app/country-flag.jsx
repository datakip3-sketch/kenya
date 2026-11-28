'use client';
import {useState} from 'react';
import {Icon} from './icons';
import {countryFlagPath} from '../lib/country-flags.mjs';
export function CountryFlag({code,size=15}){const src=countryFlagPath(code),[failed,F]=useState('');return src&&failed!==src?<img className="dk-country-flag" src={src} alt="" width={Math.round(size*1.5)} height={size} loading="lazy" decoding="async" onError={()=>F(src)}/>:<span className="dk-county-placeholder"><Icon name="globe" size={size}/></span>;}
