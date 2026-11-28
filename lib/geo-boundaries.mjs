// Small dependency-free polygon index for the shipped, simplified county boundaries.
// Coordinates are only provider estimate centres; they never leave the server.
const rad=Math.PI/180;
const valid=(x,y)=>Number.isFinite(x)&&Number.isFinite(y)&&x>=-180&&x<=180&&y>=-90&&y<=90;
function insideRing(x,y,ring){
 let inside=false;
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const [ax,ay]=ring[j],[bx,by]=ring[i];
  if((ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)inside=!inside;
 }
 return inside;
}
function insidePolygon(x,y,rings){
 return rings.length>0&&insideRing(x,y,rings[0])&&!rings.slice(1).some(r=>insideRing(x,y,r));
}
function boundaryKm(x,y,rings){
 // Local equirectangular approximation near Kenya, with safety margin at use.
 const sx=111.195*Math.cos(y*rad),sy=111.195;let best=Infinity;
 for(const ring of rings)for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const ax=(ring[j][0]-x)*sx,ay=(ring[j][1]-y)*sy,bx=(ring[i][0]-x)*sx,by=(ring[i][1]-y)*sy;
  const dx=bx-ax,dy=by-ay,d2=dx*dx+dy*dy;
  const t=d2?Math.max(0,Math.min(1,-(ax*dx+ay*dy)/d2)):0;
  best=Math.min(best,Math.hypot(ax+t*dx,ay+t*dy));
 }
 return best;
}
function bounds(rings){
 let west=Infinity,east=-Infinity,south=Infinity,north=-Infinity;
 for(const ring of rings)for(const p of ring){
  if(!Array.isArray(p)||!valid(p[0],p[1]))throw Error('Invalid county geometry');
  west=Math.min(west,p[0]);east=Math.max(east,p[0]);south=Math.min(south,p[1]);north=Math.max(north,p[1]);
 }
 return [west,south,east,north];
}
export function createCountyIndex(geojson){
 const polygons=[];
 for(const f of geojson?.features||[]){
  const name=f.properties?.COUNTIES,geometry=f.geometry;
  if(typeof name!=='string'||!geometry||!['Polygon','MultiPolygon'].includes(geometry.type))continue;
  for(const rings of geometry.type==='Polygon'?[geometry.coordinates]:geometry.coordinates){
   if(!rings.length||rings.some(r=>!Array.isArray(r)||r.length<4))continue;
   polygons.push({name,rings,box:bounds(rings)});
  }
 }
 const count=new Set(polygons.map(p=>p.name)).size;
 return {count,lookup(lon,lat,radiusKm=null){
  if(!valid(lon,lat))return null;
  const hits=polygons.filter(p=>lon>=p.box[0]&&lon<=p.box[2]&&lat>=p.box[1]&&lat<=p.box[3]&&insidePolygon(lon,lat,p.rings));
  if(hits.length!==1)return null;
  const p=hits[0],distance=boundaryKm(lon,lat,p.rings);
  const hasRadius=typeof radiusKm==='number'&&Number.isFinite(radiusKm)&&radiusKm>0;
  return {county:p.name,areaContained:hasRadius&&radiusKm+2<distance,nearBoundary:distance<2};
 }};
}
