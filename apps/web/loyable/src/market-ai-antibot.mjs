// Only called by the same-origin server gateway; never expose the secret.
export async function verifyMarketChallenge({secret,token,hostname,fetcher=fetch,now=Date.now()}){
 if(typeof secret!=="string"||!secret||typeof token!=="string"||!token.trim()||token.length>2048||typeof hostname!=="string"||!hostname)return false;
 try{
  const response=await fetcher("https://challenges.cloudflare.com/turnstile/v0/siteverify",{method:"POST",redirect:"error",signal:AbortSignal.timeout(5000),headers:{"Content-Type":"application/json","Cache-Control":"no-store"},body:JSON.stringify({secret,response:token})});
  if(!response.ok)return false;const result=await response.json(),at=Date.parse(result.challenge_ts);
  return result.success===true&&result.hostname===hostname&&result.action==="loyable_market_ai"&&Number.isFinite(at)&&at<=now+10000&&now-at<=300000;
 }catch{return false}
}
