// Research catalogue readiness: count unique identified, reviewed sources, not chunks or links.
 // Review references are declarations, not an independently authenticated scientific admission.
const text=x=>typeof x==='string'&&x.trim().length>0;
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const doi=x=>typeof x==='string'&&/^10\.\d{4,9}\/\S+$/.test(x)?x.toLowerCase():null;
const licenses=new Set(['https://creativecommons.org/licenses/by/2.0/','https://creativecommons.org/licenses/by/3.0/','https://creativecommons.org/licenses/by/4.0/','https://creativecommons.org/publicdomain/zero/1.0/']);
function https(x){try{const u=new URL(x);return u.protocol==='https:'&&!u.username&&!u.password}catch{return false}}
function videoId(x){try{const u=new URL(x);if(u.protocol!=='https:'||u.username||u.password)return null;if(u.hostname==='www.youtube.com'&&u.pathname==='/watch'&&u.searchParams.getAll('v').length===1&&/^[A-Za-z0-9_-]{11}$/.test(u.searchParams.get('v')))return 'youtube:'+u.searchParams.get('v');if(u.hostname==='youtu.be'&&/^\/[A-Za-z0-9_-]{11}$/.test(u.pathname))return 'youtube:'+u.pathname.slice(1);return null}catch{return null}}
export function researchCatalogReadiness({articles=[],videos=[]}={}){
 if(!Array.isArray(articles)||!Array.isArray(videos)||articles.length>10000||videos.length>10000)throw Error('CATALOG_LIMIT');
 const ids=new Set(),pmcs=new Set(),vids=new Set(),rejects=[];
 for(const [i,a] of articles.entries()){const d=doi(a?.doi);if(!d||!/^PMC[0-9]+$/.test(a.pmcid)||!text(a.title)||!Array.isArray(a.authors)||!a.authors.length||!a.authors.every(text)||!licenses.has(a.license)||!hex(a.sourceSha256)||!hex(a.retrievalSha256)||!https(a.retrievalUrl)||!text(a.rightsReviewReference)||ids.has(d)||pmcs.has(a.pmcid)){rejects.push({kind:'article',index:i});continue}ids.add(d);pmcs.add(a.pmcid)}
 for(const [i,v] of videos.entries()){const id=videoId(v?.url);if(!id||vids.has(id)||!text(v.title)||!text(v.publisher)||!text(v.language)||!text(v.subject)||!text(v.rightsReviewReference)||!text(v.relevanceReviewReference)||!hex(v.metadataSha256)||v.availabilityVerified!==true||v.embeddingAuthorized!==true){rejects.push({kind:'video',index:i});continue}vids.add(id)}
 return {articles:ids.size,videos:vids.size,articleTarget:1500,videoTarget:1001,articleMissing:Math.max(0,1500-ids.size),videoMissing:Math.max(0,1001-vids.size),rejects,scientificValidation:false,independentReviewRequired:true,inferenceEnabled:false};
}
