// Shared browser driver for the actual role-based shell. Hidden destinations still count for permission checks.
import assert from "node:assert/strict";
export const businessNav=page=>page.getByRole("navigation",{name:"Navigation métier",exact:true});
export function navButton(nav,name){
 const escaped=name.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
 return nav.locator("button").filter({hasText:new RegExp("^"+escaped+"$")});
}
export async function revealNav(nav,name){
 const target=navButton(nav,name);
 await target.waitFor({state:"attached"});assert.equal(await target.count(),1,"unique authorized destination "+name);
 const details=target.locator("xpath=ancestor::details[1]");
 if(await details.count() && await details.getAttribute("open")===null)await details.locator(":scope > summary").click();
 await nav.getByRole("button",{name,exact:true}).waitFor({state:"visible"});
 return nav.getByRole("button",{name,exact:true});
}
export async function openBusiness(page,name){
 if(name==="Profil"){await page.getByRole("button",{name:"Mon profil",exact:true}).click();return}
 await (await revealNav(businessNav(page),name)).click();
}
