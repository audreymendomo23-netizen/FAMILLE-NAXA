import {Resvg} from '@resvg/resvg-js';
export function renderPwaIcons(svg){
 if(typeof svg!=='string'||!svg.includes('viewBox="0 0 512 512"')||!svg.includes('My NAXA'))throw Error('INVALID_ICON_SOURCE');
 return [180,192,512].map(size=>{
  const rendered=new Resvg(svg,{fitTo:{mode:'width',value:size},font:{loadSystemFonts:true,defaultFontFamily:'DejaVu Sans',sansSerifFamily:'DejaVu Sans'}}).render();
  const bytes=rendered.asPng();
  if(bytes.readUInt32BE(16)!==size||bytes.readUInt32BE(20)!==size)throw Error('INVALID_ICON_DIMENSIONS');
  return {name:size===180?'apple-touch-icon.png':`icon-${size}.png`,bytes};
 });
}
