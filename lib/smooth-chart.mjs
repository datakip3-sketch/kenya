// Shape-preserving cubic interpolation for equally spaced chart observations.
export function chartSegments(points,smooth=true){
 if(!points.length)return [];
 const out=[{type:'M',x:points[0][0],y:points[0][1]}];
 if(points.length===1)return out;
 const slopes=points.slice(1).map(([x,y],i)=>(y-points[i][1])/(x-points[i][0]));
 const tangent=points.map((_,i)=>{
  if(i===0)return slopes[0];
  if(i===points.length-1)return slopes[i-1];
  const a=slopes[i-1],b=slopes[i];
  return a*b>0?2*a*b/(a+b):0;
 });
 for(let i=0;i<points.length-1;i++){
  const [x0,y0]=points[i],[x1,y1]=points[i+1],dx=x1-x0;
  if(!smooth||dx<=0||!Number.isFinite(slopes[i])){out.push({type:'L',x:x1,y:y1});continue;}
  const low=Math.min(y0,y1),high=Math.max(y0,y1),clamp=y=>Math.max(low,Math.min(high,y));
  // Ordered, bounded Bezier control heights prevent overshoot between observed points.
  let c1=clamp(y0+tangent[i]*dx/3),c2=clamp(y1-tangent[i+1]*dx/3);
  if((y1-y0)*(c2-c1)<0)c1=c2=(c1+c2)/2;
  out.push({type:'C',x1:x0+dx/3,y1:c1,x2:x1-dx/3,y2:c2,x:x1,y:y1});
 }
 return out;
}
export function chartPath(points,smooth=true){
 return chartSegments(points,smooth).map(s=>s.type==='C'?'C'+[s.x1,s.y1,s.x2,s.y2,s.x,s.y].join(' '):s.type+s.x+' '+s.y).join(' ');
}
