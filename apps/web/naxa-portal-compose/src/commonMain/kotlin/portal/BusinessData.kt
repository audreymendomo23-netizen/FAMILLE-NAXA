package portal

// Source: qualified baseline a64f267eb, catalogue.mjs and careers.json.
// Preview roles are not open vacancies. Known web links are not commercial release admissions.
data class CareerRole(val id:String,val department:String,val fr:String,val en:String,val location:String,val contract:String)
val previewRoles=listOf(
    CareerRole("corporate-sales-officer","business","Chargé des ventes entreprises","Corporate Sales Officer","À confirmer",""),
    CareerRole("regional-business-development-manager","business","Responsable régional du développement commercial","Regional Business Development Manager","À confirmer",""),
    CareerRole("chief-finance-officer","finance","Directeur financier","Chief Finance Officer","À confirmer",""),
    CareerRole("customer-support-officer","support","Chargé du support client","Customer Support Officer","À confirmer",""),
    CareerRole("brand-ambassador","marketing","Ambassadeur de marque","Brand Ambassador","À confirmer",""),
    CareerRole("ecosystem-manager-fintech","fintech","Responsable de l’écosystème FinTech","Ecosystem Manager – FinTech","À confirmer",""),
    CareerRole("brand-manager","marketing","Responsable de marque","Brand Manager","À confirmer",""),
    CareerRole("general-manager-law-audit-corporate-affairs","legal","Directeur général – juridique, audit et affaires institutionnelles","General Manager – Law, Audit and Corporate Affairs","À confirmer",""),
    CareerRole("social-media-coordinator","marketing","Coordinateur des réseaux sociaux","Social Media Coordinator","À confirmer",""),
    CareerRole("digital-content-creator-officer","marketing","Chargé de création digitale et de contenus","Digital and Content Creator Officer","À confirmer",""),
    CareerRole("relationship-officer","business","Chargé des relations clients et partenaires","Relationship Officer","À confirmer",""),
    CareerRole("trade-marketing-officer","marketing","Chargé du marketing opérationnel","Trade Marketing Officer","À confirmer",""),
    CareerRole("human-resources-assistant","hr","Assistant ressources humaines","Human Resources Assistant","À confirmer",""),
    CareerRole("developer","engineering","Développeur logiciel","Developer","À confirmer","")
)
data class Tariff(val slug:String,val name:String,val monthly:Int,val annual:Int,val source:String)
val tariffs=listOf(
    Tariff("zipple","ACCESS",5000,50000,"docs/apps/zipple/POLITIQUE_COMMERCIALE_ZIPPLE.json"),
    Tariff("zipple","PREMIUM",18000,180000,"docs/apps/zipple/POLITIQUE_COMMERCIALE_ZIPPLE.json"),
    Tariff("kiosko","ESSENTIEL",2000,20000,"01-kiosko-360.md / FAM-020"),
    Tariff("kiosko","PLUS",2500,25000,"01-kiosko-360.md / FAM-020"),
    Tariff("kiosko","RÉSEAU",5000,50000,"01-kiosko-360.md / FAM-020"),
    Tariff("kiosko","ENTREPRISE",15000,150000,"01-kiosko-360.md / FAM-020"),
    Tariff("grillad","ACCÈS",2000,24000,"GRD-013 / GRD-014 — docs/DECISIONS.md, 21/11/2026"),
    Tariff("grillad","PREMIUM",6000,60000,"GRD-013 / GRD-014 — docs/DECISIONS.md, 21/11/2026"),
    Tariff("naxa-security","Essentiel",5000,60000,"NAXA SECURITY V1.1 — 22/11/2026"),
    Tariff("naxa-security","Business",20000,200000,"NAXA SECURITY V1.1 — 22/11/2026"),
    Tariff("naxa-security","Professional",50000,500000,"NAXA SECURITY V1.1 — 22/11/2026")
)
val knownWebEntries=mapOf("my-naxa" to "https://naxa-control.pages.dev/","loyable" to "https://loyable-r0g.pages.dev/","jobly" to "https://jobly-c0651.vercel.app/","grillad" to "https://grillad.pages.dev/","widemeet" to "https://widemeet.pages.dev/")
data class Estimate(val total:Int?,val missing:Set<String>,val overlap:Boolean)
fun estimate(selected:Set<String>,plans:Map<String,String>,annual:Boolean):Estimate {
    val missing=selected.filter{slug->tariffs.none{it.slug==slug&&it.name==plans[slug]}}.toSet()
    val overlap="naxa-hotel" in selected && "naxa-security" in selected
    val total=if(missing.isNotEmpty()||overlap||selected.isEmpty()) null else selected.sumOf{slug->
        val p=tariffs.first{it.slug==slug&&it.name==plans[slug]};if(annual)p.annual else p.monthly
    }
    return Estimate(total,missing,overlap)
}
