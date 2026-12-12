package portal

data class Product(val slug: String, val name: String, val sector: String, val ecosystem: String, val description: String)

// Baseline a64f267eb: original catalogue fields retained; AGRICOLTE added by founder mandate.
val products = listOf(
    Product("naxa", "NAXA+", "sante", "Business", "Gérez votre pharmacie ou recherchez et réservez vos médicaments auprès des pharmacies participantes."),
    Product("naxa-security", "NAXA SECURITY", "entreprise", "Business", "Sécurité, surveillance et pointage."),
    Product("naxa-hotel", "NAXA HOTEL", "restauration", "Business", "Gestion des établissements hôteliers."),
    Product("naxa-services", "NAXA SERVICES", "services", "Business", "Gestion des pressings, salons et parfumeries."),
    Product("zipple", "ZIPPLE", "restauration", "ERP", "Gestion des restaurants, bars et snacks."),
    Product("grillad", "GRILLAD", "restauration", "Business", "Gestion des activités de grillades."),
    Product("bootik", "BOOTIK", "commerce", "ERP", "Caisse, stocks et pilotage du commerce."),
    Product("loyable", "LOYABLE", "services", "ERP", "Gestion locative et immobilier."),
    Product("kiosko", "KIOSKO", "finance", "Fintech", "Gestion des activités de callbox."),
    Product("cotiz", "COTIZ", "finance", "Fintech", "Gestion des cotisations."),
    Product("campus237", "CAMPUS237", "education", "EdTech", "Services numériques pour les établissements scolaires et les parents."),
    Product("jobly", "JOBLY", "education", "EdTech", "Agrégation des opportunités d’emploi en Afrique, accompagnement des talents et recrutement intelligent."),
    Product("my-naxa", "My NAXA", "entreprise", "Business", "My NAXA vous permet de rejoindre l’écosystème NAXA, de collaborer avec ses équipes et de développer des opportunités de partenariat."),
    Product("naxa360", "NAXA 360", "entreprise", "Business", "Pilotage commercial, relation client et suivi des performances de vos équipes."),
    Product("widemeet", "WideMeet", "entreprise", "Business", "Communication et réunions professionnelles."),
    Product("agricolte", "AGRICOLTE", "agriculture", "AgriTech", "Accompagnement numérique des activités agricoles, diagnostic, connaissances scientifiques et mise en relation avec des experts.")
)
val ecosystems = listOf("Fintech", "ERP", "Business", "EdTech", "AgriTech")
fun catalogue(query: String = "", ecosystem: String? = null): List<Product> =
    products.filter { (ecosystem == null || it.ecosystem == ecosystem) &&
        (query.isBlank() || listOf(it.name,it.slug,it.description,it.sector,it.ecosystem).any { value -> value.contains(query.trim(), ignoreCase = true) }) }
