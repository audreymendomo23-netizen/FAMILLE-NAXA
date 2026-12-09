// CDC maître §§23.1,23.3,47.3-4; calcul pur, pas une facture ni un droit.
export function schoolLicence(activeStudentIds) {
 if(!Array.isArray(activeStudentIds)||!activeStudentIds.every(x=>typeof x==='string'&&x.trim()===x&&x.length>0))throw Error('INVALID_STUDENTS');
 const n=new Set(activeStudentIds).size;
 const monthly=Math.max(15000,Math.min(n,1000)*30+Math.min(Math.max(n-1000,0),4000)*20+Math.max(n-5000,0)*10);
 return {activeStudents:n,monthly,annual:monthly*12,currency:'XAF'};
}
export function familyPremium(childIds) {
 if(!Array.isArray(childIds)||!childIds.every(x=>typeof x==='string'&&x.trim()===x&&x.length>0))throw Error('INVALID_CHILDREN');
 const n=new Set(childIds).size;
 const monthly=n<=5?[0,600,900,1150,1350,1550][n]:1550+(n-5)*200;
 return {distinctChildren:n,monthly,annual:monthly*7,schoolMonths:9,currency:'XAF'};
}
