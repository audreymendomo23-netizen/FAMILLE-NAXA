// Extracted unchanged prefix/name formatter from My NAXA 3632bdbafc7279c5248c7ca1c999ac96030fbc64
// Candidate common identity policy. No production adapter is wired to this module yet.
// Allocation and uniqueness must be enforced atomically by the identity registry, not this formatter.
export const prefixes=Object.freeze({
 'naxa-services':'NS',naxa:'NX','naxa-security':'NSEC','naxa-hotel':'NH',
 grillad:'GR',loyable:'LY',bootik:'BK',zipple:'ZP',cotiz:'CT',kiosko:'KS',
 widemeet:'WM',jobly:'JB',campus237:'CP'
});
export function loginBase(app,verifiedFamilyName){
 if(!Object.hasOwn(prefixes,app)||typeof verifiedFamilyName!=='string')throw Error('IDENTITY_INPUT');
 const clean=verifiedFamilyName.trim().normalize('NFKD').replace(/\p{M}/gu,'').toUpperCase();
 // Non-Latin names need a verified transliteration, not an empty/truncated identity.
 if(!/^[A-Z][A-Z '\u2019-]*$/.test(clean))throw Error('VERIFIED_LATIN_NAME_REQUIRED');
 const name=clean.replace(/[^A-Z]+/g,'-').replace(/-$/,'');
 if(name.length<2||name.length>40)throw Error('NAME_LENGTH');
 return prefixes[app]+'-'+name;
}
