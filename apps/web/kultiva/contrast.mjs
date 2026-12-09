// Source: packages/design-system/src/contrast.js at c850d202bbf1d963a2c247adcb8a1302ecb26e71
export function relativeLuminance(hex){if(!/^#[0-9a-f]{6}$/i.test(hex))throw new TypeError("invalid_hex_color");const rgb=hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]}
export function contrastRatio(a,b){const x=relativeLuminance(a),y=relativeLuminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)}
