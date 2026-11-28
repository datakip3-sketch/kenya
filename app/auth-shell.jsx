'use client';
import {Brand,Icon} from './panel-shell';
const items=[['Traffic sources','Understand what brings visitors to your website.'],['Call clicks','Measure telephone and WhatsApp link activity.'],['Geography','Explore estimated traffic across Kenya and beyond.']];
export default function AuthShell({children}){
 return <main className="dk-auth-shell tw-min-h-screen tw-w-full tw-grid lg:tw-grid-cols-[1.05fr_1fr] tw-font-sans">
  <aside className="dk-auth-story tw-hidden lg:tw-flex tw-flex-col tw-justify-between tw-relative tw-overflow-hidden tw-p-12 xl:tw-p-16">
   <div className="tw-relative tw-z-10"><Brand/><p className="tw-mt-12 tw-mb-3 tw-text-xs tw-font-bold tw-uppercase tw-tracking-[.2em] dk-auth-eyebrow">Made for better decisions</p><h1 className="tw-text-5xl xl:tw-text-6xl tw-font-extrabold tw-leading-[1.08] tw-tracking-tight">Make every<br/>visit count.</h1><p className="dk-auth-description tw-mt-5 tw-max-w-md tw-text-lg">Clear, privacy-conscious analytics for your websites. See what works and understand your audience without unnecessary complexity.</p></div>
   <div className="dk-auth-feature-list tw-relative tw-z-10 tw-grid tw-gap-5 tw-max-w-md">{items.map(([icon,description])=><div key={icon} className="tw-flex tw-items-center tw-gap-3"><span className="dk-auth-feature-icon tw-grid tw-place-items-center tw-h-11 tw-w-11 tw-shrink-0 tw-rounded-xl"><Icon name={icon} size={22}/></span><div><b className="tw-text-sm">{icon}</b><p className="tw-m-0 tw-text-sm">{description}</p></div></div>)}</div>
   <div className="dk-auth-decoration" aria-hidden="true"><svg viewBox="0 0 380 240" fill="none"><path d="M0 195Q40 185 70 150T140 162T210 96T280 106T380 25" stroke="currentColor" strokeWidth="3"/><path d="M0 220Q40 210 70 175T140 187T210 121T280 131T380 50" stroke="currentColor" strokeWidth="1.5" opacity=".5"/>{[0,1,2,3].map(i=><path key={i} d={'M0 '+(60+i*48)+'H380'} stroke="currentColor" strokeOpacity=".18" strokeDasharray="5 7"/>)}</svg></div>
   <small className="tw-relative tw-z-10 tw-text-xs dk-auth-eyebrow">DataKip · Website analytics</small>
  </aside>
  <div className="dk-auth-main tw-flex tw-min-w-0 tw-flex-col tw-justify-center tw-items-center tw-p-5 sm:tw-p-10"><div className="dk-auth-card tw-w-full tw-max-w-[440px]"><Brand/>{children}</div><p className="tw-text-xs tw-mt-8 tw-mb-0 tw-text-brand-muted">Your analytics workspace, built for clarity.</p></div>
 </main>
}
