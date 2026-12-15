package cm.naxa.grillad

internal const val GRILLAD_LOCALE_PREFERENCES = "grillad-locale-v1"
internal const val GRILLAD_LOCALE_KEY = "locale"

internal fun grilladInboxNotification(locale: String): String = when (locale) {
 "en" -> "A new notification is available. Open GrillaD."
 "ff-CM" -> grilladLabel("Notifications", locale) + " · " + grilladLabel("Ouvrir", locale) + " GrillaD"
 else -> "Une nouvelle information est disponible. Ouvrez l’application."
}

// Shared presentation keys; candidate ff-CM translations require native linguistic review.
internal fun grilladLabel(key:String,locale:String):String=if(locale!="en"&&locale!="ff-CM")key else when(key){
 "Brouillons hors ligne" -> if(locale=="en")"Offline drafts" else key
 "Aucun encaissement confirmé." -> if(locale=="en")"No confirmed payment." else key
 "Synchronisation en attente" -> if(locale=="en")"Synchronization pending" else key
 "Confirmation incertaine" -> if(locale=="en")"Confirmation uncertain" else key
 "Actualisation des données" -> if(locale=="en")"Refreshing data" else key
 "Actualisez lorsque la connexion est disponible." -> if(locale=="en")"Refresh when connected." else key
 "Écart indicatif avant clôture" -> if(locale=="en")"Indicative difference before closing" else key
 "Comptage concordant" -> if(locale=="en")"Cash count matches" else key
 "Écart à justifier" -> if(locale=="en")"Difference to explain" else key
 "Confirmer la clôture ?" -> if(locale=="en")"Confirm closing?" else key
 "Confirmer la clôture" -> if(locale=="en")"Confirm closing" else key
 "Aucune clôture confirmée." -> if(locale=="en")"No confirmed closures." else key
 "Aucune dépense enregistrée." -> if(locale=="en")"No recorded expenses." else key
 "Aucun collaborateur disponible." -> if(locale=="en")"No team members available." else key
 "Point actif" -> if(locale=="en")"Active location" else key
 "Suspendu" -> if(locale=="en")"Suspended" else key
 "Opération en cours" -> if(locale=="en")"Operation in progress" else key
 "Commande reçue" -> if(locale=="en")"Order received" else key
 "Acceptée" -> if(locale=="en")"Accepted" else key
 "En préparation" -> if(locale=="en")"Preparing" else key
 "Prête" -> if(locale=="en")"Ready" else key
 "Remise confirmée" -> if(locale=="en")"Handover confirmed" else key
 "Refusée" -> if(locale=="en")"Declined" else key
 "Statut indisponible" -> if(locale=="en")"Status unavailable" else key
 "Étape actuelle" -> if(locale=="en")"Current step" else key
 "Quantités" -> if(locale=="en")"Quantities" else key
 "Nom d’utilisateur" -> if(locale=="en")"Username" else "Innde kuutoro"
 "Identifiant ou téléphone" -> if(locale=="en")"Username or phone" else "Innde kuutoro walla telefoŋ"
 "Identifiant ou téléphone de récupération" -> if(locale=="en")"Recovery username or phone" else "Innde kuutoro walla telefoŋ"
 "Saisissez votre identifiant ou téléphone. Votre demande sera examinée par l’administrateur." -> if(locale=="en")"Enter your username or phone. Your request will be reviewed by the administrator." else "Naatnu innde kuutoro walla telefoŋ. Hooreejo ƴeewto ɗaɓɓitaare maa."
 "Vérifiez votre identifiant, vos informations et votre mot de passe, puis réessayez." -> if(locale=="en")"Check your username, details and password, then try again." else "Ƴeewto innde kuutoro e finnde maa, kadi eta."
 "Créer mon compte" -> if(locale=="en")"Create my account" else "Sos konte am"
 "Vérifier mon adresse e-mail" -> if(locale=="en")"Verify my email" else "Ƴeewto iimeel am"
 "Créer un nouveau mot de passe" -> if(locale=="en")"Create a new password" else "Sos finnde hesere"
 "Nom et prénom" -> if(locale=="en")"Full name" else "Innde e yettoode"
 "Adresse e-mail" -> if(locale=="en")"Email address" else "Iimeel"
 "Nom de l’entreprise" -> if(locale=="en")"Business name" else "Innde liggeere"
 "Premier point de vente" -> if(locale=="en")"First outlet" else "Nokku jaaygol aranol"
 "Code ou lien de vérification" -> if(locale=="en")"Verification code or link" else "Kod walla jokkol ƴeewtagol"
 "Continuer" -> if(locale=="en")"Continue" else "Jokku"
 "Démarrer mon essai gratuit" -> if(locale=="en")"Start my free trial" else "Fuɗɗo ƴeewtagol meere"
 "Enregistrer le nouveau mot de passe" -> if(locale=="en")"Save new password" else "Danndu finnde hesere"
 "Connexion par e-mail ou téléphone" -> if(locale=="en")"Sign in with email or phone" else "Naatnu iimeel walla telefoŋ"
 "Récupérer par e-mail" -> if(locale=="en")"Recover by email" else "Heɓtu e iimeel"
 "72 heures gratuites, sans paiement." -> if(locale=="en")"72 free hours, no payment." else "Waktu 72 meere, alaa yoɓugol."
 "Conditions d’utilisation et confidentialité" -> if(locale=="en")"Terms and privacy" else "Sarɗiiji e suturo"
 "J’accepte les conditions d’utilisation et la politique de confidentialité" -> if(locale=="en")"I accept the terms and privacy policy" else "Mi jaɓii sarɗiiji e suturo"
 "Copiez le code ou le lien de vérification reçu par e-mail, sans ouvrir le lien." -> if(locale=="en")"Copy the code or verification link from your email without opening the link." else "Natto kod walla jokkol iimeel."
 "Accueil" -> if(locale=="en")"Home" else "Jaɓɓorgo"
 "Vente" -> if(locale=="en")"Sale" else "Jaaygol"
 "Ventes" -> if(locale=="en")"Sales" else "Jaaygol"
 "Préparations" -> if(locale=="en")"Preparations" else "Heblugol"
 "Catalogue" -> if(locale=="en")"Catalogue" else "Doggol"
 "Activité" -> if(locale=="en")"Activity" else "Golle"
 "Caisse" -> if(locale=="en")"Cash register" else "Ceede"
 "Dépenses" -> if(locale=="en")"Expenses" else "Njoɓdi"
 "Achats" -> if(locale=="en")"Purchases" else "Soottugol"
 "Rapports" -> if(locale=="en")"Reports" else "Jaŋte"
 "Prévisions" -> if(locale=="en")"Forecasts" else "Ƴeewtagol yeeso"
 "Point journalier" -> if(locale=="en")"Daily summary" else "Jaŋtol hannde"
 "Plus" -> if(locale=="en")"More" else "Goɗɗe"
 "Équipe" -> if(locale=="en")"Team" else "Golluɓe"
 "Notifications" -> if(locale=="en")"Notifications" else "Tintine"
 "Vidéosurveillance" -> if(locale=="en")"Video security" else "Kisal video"
 "ZIPPLE Connect" -> if(locale=="en")"ZIPPLE Connect" else "ZIPPLE Connect"
 "Abonnement" -> if(locale=="en")"Subscription" else "Abonman"
 "Profil" -> if(locale=="en")"Profile" else "Humpito"
 "Assistance" -> if(locale=="en")"Support" else "Ballal"
 "Déconnexion" -> if(locale=="en")"Sign out" else "Yaltu"
 "Actualiser" -> if(locale=="en")"Refresh" else "Hesɗitin"
 "Langue" -> if(locale=="en")"Language" else "Ɗemngal"
 "Système" -> if(locale=="en")"System default" else "Teelte"
 "Clair" -> if(locale=="en")"Light" else "Jayngol"
 "Sombre" -> if(locale=="en")"Dark" else "Niɓɓere"
 "Point de vente" -> if(locale=="en")"Location" else "Nokkuure jaaygol"
 "Enregistrer" -> if(locale=="en")"Save" else "Danndu"
 "Annuler" -> if(locale=="en")"Cancel" else "Haaytu"
 "Quantité" -> if(locale=="en")"Quantity" else "Keewal"
 "Prix" -> if(locale=="en")"Price" else "Prix"
 "Mot de passe" -> if(locale=="en")"Password" else "Finnde"
 "Se connecter" -> if(locale=="en")"Sign in" else "Naatu"
 "Aide" -> if(locale=="en")"Help" else "Ballal"
 "Mode nuit" -> if(locale=="en")"Night mode" else "Jemma"
 "Mode clair" -> if(locale=="en")"Light mode" else "Jayngol"
 "Mode sombre" -> if(locale=="en")"Dark mode" else "Niɓɓere"
 "Ouvrir" -> if(locale=="en")"Open" else "Uddit"
 "Indisponible" -> if(locale=="en")"Unavailable" else "Alaa jooni"
 "Créer un ticket" -> if(locale=="en")"Create ticket" else "Sos kayit"
 "Envoyer la demande" -> if(locale=="en")"Submit request" else "Neldu ɗaɓɓitannde"
 "Retour" -> if(locale=="en")"Back" else "Retour"
 "Nouvelle vente" -> if(locale=="en")"New sale" else "Jaaygol kesol"
 "Points de vente" -> if(locale=="en")"Locations" else "Nokkuuji jaaygol"
 "Sécurité" -> if(locale=="en")"Security" else "Kisal"
 "Ouvrir la caisse" -> if(locale=="en")"Open register" else "Uddit keesu"
 "Espèces" -> if(locale=="en")"Cash" else "Ceede e juuɗe"
 "Choisir un article" -> if(locale=="en")"Choose item" else "Suɓo jawdi"
 "Motif" -> if(locale=="en")"Reason" else "Daliilu"
 "Actif" -> if(locale=="en")"Active" else "Nana golla"
 "Créer le point de vente" -> if(locale=="en")"Create location" else "Sos nokkuure"
 "Mot de passe oublié" -> if(locale=="en")"Forgot password?" else "A yejjitii finnde maa?"
 "Téléphone (+237…)" -> if(locale=="en")"Phone (+237…)" else "Telefon (+237…)"
 "Téléphone de récupération" -> if(locale=="en")"Recovery phone" else "Telefon"
 "Ajouter l’article" -> if(locale=="en")"Add item" else "Ɓeydu jawdi"
 "Fermer la session locale" -> if(locale=="en")"Sign out" else "Yaltu"
 "Connexion" -> if(locale=="en")"Sign in" else "Naatugol e kisal"
 "Connexion professionnelle" -> if(locale=="en")"Professional sign in" else "Naatugol e kisal"
 "Article" -> if(locale=="en")"Item" else "Jawdi"
 "Période" -> if(locale=="en")"Period" else "Sahaa"
 "Catégorie de dépense" -> if(locale=="en")"Expense category" else "Fannu njoɓdi"
 "Grillade sur braises" -> if(locale=="en")"Food grilled over embers" else "Teewu dafaaɗum e yiite"
 "Accès professionnel GRILLAD" -> if(locale=="en")"GRILLAD professional access" else "Naatugol e nokkuure golle GRILLAD"
 "Première connexion avec invitation" -> if(locale=="en")"First sign-in with invitation" else "Naatugol aranol e noddaandu"
 "Référence invitation" -> if(locale=="en")"Invitation reference" else "Innol noddaandu"
 "Code invitation" -> if(locale=="en")"Invitation code" else "Kod noddaandu"
 "Rester connecté sur cet appareil" -> if(locale=="en")"Stay signed in on this device" else "Heddo e naatugol e kaɓirgol ngol"
 "Réinitialiser mon code local après connexion vérifiée" -> if(locale=="en")"Reset my local code after verified sign-in" else "Waylu kod kisal am caggal naatugol tabbitinaangol"
 "Renouvellement uniquement" -> if(locale=="en")"Renewal only" else "Hesɗitugol abonman tan"
 "CA net" -> if(locale=="en")"Net revenue" else "Ceede jaaygol caggal ittugol"
 "Objectif du jour" -> if(locale=="en")"Today's target" else "Faandaare hannde"
 "Objectif CA FCFA" -> if(locale=="en")"Revenue target (XAF)" else "Faandaare ceede jaaygol (FCFA)"
 "Enregistrer l’objectif" -> if(locale=="en")"Save target" else "Danndu faandaare"
 "Exporter le point journalier PDF" -> if(locale=="en")"Export daily summary PDF" else "Neltu jaŋtol hannde (PDF)"
 "Pas de données confirmées." -> if(locale=="en")"No confirmed data." else "Alaa humpito tabbitinaango."
 "Nom de l’article" -> if(locale=="en")"Item name" else "Innde jawdi"
 "Coût facultatif" -> if(locale=="en")"Optional cost" else "Njoɓdi (so a yiɗi)"
 "Modifier le prix" -> if(locale=="en")"Change price" else "Waylu njoɓdi"
 "Modifier le prix sélectionné" -> if(locale=="en")"Change selected price" else "Waylu njoɓdi cuɓaaɗi"
 "Actualiser le coût" -> if(locale=="en")"Update cost" else "Hesɗitin njoɓdi"
 "Désactiver" -> if(locale=="en")"Disable" else "Dartu"
 "Désactiver l’article" -> if(locale=="en")"Disable item" else "Dartu jaaygol jawdi ndii"
 "Réactiver" -> if(locale=="en")"Reactivate" else "Hurmitin"
 "Corriger les quantités" -> if(locale=="en")"Adjust quantities" else "Feewnu keewal"
 "Corriger la quantité" -> if(locale=="en")"Adjust quantity" else "Feewnu keewal"
 "Enregistrer la correction" -> if(locale=="en")"Save adjustment" else "Danndu feewnugol"
 "Télécharger le reçu PDF" -> if(locale=="en")"Download receipt PDF" else "Heɓ kayit njoɓdi (PDF)"
 "Annuler cette vente" -> if(locale=="en")"Cancel sale" else "Haaytu jaaygol ngol"
 "Attendu" -> if(locale=="en")"Expected" else "Ceede padeteeɗe"
 "Clôturer" -> if(locale=="en")"Close" else "Uddu"
 "Rapprochement des règlements mobiles" -> if(locale=="en")"Mobile payment reconciliation" else "Ƴeewtagol e nanndingol njoɓdi Mobile Money"
 "Rapprocher le règlement" -> if(locale=="en")"Reconcile payment" else "Nanndin njoɓdi e ceede keɓaaɗe"
 "Clôtures confirmées" -> if(locale=="en")"Confirmed closings" else "Uddude keesu tabbitinaaɗe"
 "Catégorie" -> if(locale=="en")"Category" else "Fannu"
 "Intrants" -> if(locale=="en")"Inputs" else "Jawdi golle"
 "Combustible" -> if(locale=="en")"Fuel" else "Ko huutortee ngam yiite"
 "Emballages" -> if(locale=="en")"Packaging" else "Comci suuduɗi jawdi"
 "Entretien" -> if(locale=="en")"Maintenance" else "Feewnugol e reenugol"
 "Personnel" -> if(locale=="en")"Staff" else "Golluɓe"
 "Autres" -> if(locale=="en")"Other" else "Goɗɗe"
 "Annuler la dépense" -> if(locale=="en")"Cancel expense" else "Haaytu njoɓdi"
 "Service en cours" -> if(locale=="en")"Current service" else "Golle ɗe ngoni jooni"
 "CA estimé au prochain service" -> if(locale=="en")"Estimated revenue for next service" else "Ceede jaaygol tanƴaaɗe e golle garooje"
 "Marquer comme lu" -> if(locale=="en")"Mark as read" else "Maanto ko janngaama"
 "Préférences" -> if(locale=="en")"Preferences" else "Cuɓe"
 "Inscrire cet appareil" -> if(locale=="en")"Register device" else "Danndu kaɓirgol ngol"
 "Désactiver les notifications distantes" -> if(locale=="en")"Disable remote notifications" else "Dartu tintine iwɗe woɗɗi"
 "Équipe du point" -> if(locale=="en")"Location team" else "Golluɓe nokkuure"
 "Affectations au point actif" -> if(locale=="en")"Assignments at active location" else "Suɓugol golluɓe nokkuure gollotoonde"
 "Non affecté" -> if(locale=="en")"Unassigned" else "Suɓaaka"
 "Vendeur" -> if(locale=="en")"Seller" else "Jaaytooɗo"
 "Responsable" -> if(locale=="en")"Manager" else "Hooreejo"
 "Confirmer l’affectation" -> if(locale=="en")"Confirm assignment" else "Tabbitin suɓugol nokkuure golle"
 "Confirmer le statut" -> if(locale=="en")"Confirm status" else "Tabbitin ngonka"
 "Apparence" -> if(locale=="en")"Appearance" else "Mbayka hollirgal"
 "Animation nocturne" -> if(locale=="en")"Night animation" else "Dillere hollirgal jemma"
 "Mode de gestion" -> if(locale=="en")"Management mode" else "Mbayka ɗowtugol"
 "Indépendant" -> if(locale=="en")"Independent" else "Keeriiɗol"
 "Centralisé" -> if(locale=="en")"Centralized" else "Ɗowtugol e nokkuure wooto"
 "Confirmer le mode" -> if(locale=="en")"Confirm mode" else "Tabbitin mbayka ɗowtugol"
 "Configurer le service" -> if(locale=="en")"Configure service" else "Teeltu golle"
 "Horaires futurs" -> if(locale=="en")"Future hours" else "Sahaaaji garooji"
 "Programmer l’horaire futur" -> if(locale=="en")"Schedule future hours" else "Teeltu sahaa garoojo"
 "Sujet assistance" -> if(locale=="en")"Support subject" else "Innde ɗaɓɓitannde ballal"
 "Description assistance" -> if(locale=="en")"Support description" else "Ɓatakuru ɗaɓɓitannde ballal"
 "Réessayer la même demande" -> if(locale=="en")"Retry same request" else "Eto ɗaɓɓitannde ndee kadi"
 "Mes dossiers / Actualiser" -> if(locale=="en")"My tickets / Refresh" else "Kayite am / Hesɗitin"
 "Conversation" -> if(locale=="en")"Conversation" else "Yeewtere"
 "Conversation assistance" -> if(locale=="en")"Support conversation" else "Yeewtere ballal"
 "Actualiser la conversation" -> if(locale=="en")"Refresh conversation" else "Hesɗitin yeewtere"
 "Message assistance" -> if(locale=="en")"Support message" else "Ɓatakuru ballal"
 "Réessayer" -> if(locale=="en")"Retry" else "Eto kadi"
 "Envoyer le message" -> if(locale=="en")"Send message" else "Neldu ɓatakuru"
 "Vous" -> if(locale=="en")"You" else "Aan"
 "Assistant de pilotage" -> if(locale=="en")"Management assistant" else "Ballal ɗowtugol golle"
 "Libellé" -> if(locale=="en")"Label" else "Innde"
 "Montant" -> if(locale=="en")"Amount" else "Ceede"
 "Motif de correction" -> if(locale=="en")"Correction reason" else "Daliilu feewnugol"
 "Motif d’annulation" -> if(locale=="en")"Cancellation reason" else "Daliilu haaytugol"
 "Motif de réactivation" -> if(locale=="en")"Reactivation reason" else "Daliilu hurmitingol"
 "Motif de création" -> if(locale=="en")"Creation reason" else "Daliilu sosugol"
 "Nom du nouveau point" -> if(locale=="en")"New location name" else "Innde nokkuure hesere"
 "Verrouiller" -> if(locale=="en")"Lock" else "Uddu e kisal"
 "Reconnexion et vérification" -> if(locale=="en")"Reconnect and verify" else "Naatu kadi e ƴeewtagol"
 "Comment enregistrer un règlement ?" -> if(locale=="en")"How do I record a payment?" else "Hol no mi danndata njoɓdi?"
 "Déclarez le montant réellement reçu en espèces, MTN MoMo ou Orange Money. GRILLAD ne prélève pas les fonds du client." -> if(locale=="en")"Record only the amount actually received in cash, MTN MoMo or Orange Money. GRILLAD does not debit customer funds." else "Danndu ceede keɓaaɗe goonga e juuɗe, MTN MoMo walla Orange Money tan. GRILLAD ittataa ceede e konte soottotooɗo."
 "Que faire sans Internet ?" -> if(locale=="en")"What if I lose internet access?" else "Hol ko mi waɗata so Internet alaa?"
 "Conservez le lot chiffré. Réessayez la même demande après reconnexion, sans doubler les ventes." -> if(locale=="en")"Keep the encrypted batch. Retry the same request after reconnecting, without duplicating sales." else "Danndu golle mooftaaɗe e kisal. Eto ɗaɓɓitannde ndee kadi so Internet ruttinii. Hoto danndu jaaygol ngol laabi ɗiɗi."
 "Comment renouveler ?" -> if(locale=="en")"How do I renew?" else "Hol no mi hesɗitinta abonman?"
 "Le promoteur ouvre Abonnement et suit les instructions de paiement externe. Attendez la validation centrale." -> if(locale=="en")"The owner opens Subscription and follows the external payment instructions. Wait for central confirmation." else "Jom golle uddita Abonman, rewina yamirooje njoɓdi boowal GRILLAD. Fad tabbitinol hooreeɓe Famille NAXA."
 "Comment protéger mon compte ?" -> if(locale=="en")"How do I protect my account?" else "Hol no mi reenata konte am?"
 "Ne transmettez jamais votre code PIN, OTP ou mot de passe à un agent." -> if(locale=="en")"Never share your PIN, OTP or password with an agent." else "Hoto hokku hay gooto kod PIN maa, OTP maa walla finnde maa."
 "Assistance indisponible." -> if(locale=="en")"Support unavailable." else "Ballal alaa jooni."
 "Confirmation non obtenue. Réessayez la même demande." -> if(locale=="en")"Confirmation not received. Retry the same request." else "Tabbitinol heɓaaka. Eto ɗaɓɓitannde ndee kadi."
 "Dossier enregistré" -> if(locale=="en")"Ticket saved" else "Kayit danndaama"
 "Vérifier / réessayer la même demande" -> if(locale=="en")"Verify / retry the same request" else "Ƴeewto / eto ɗaɓɓitannde ndee kadi"
 "Vérifier / réessayer la même requête" -> if(locale=="en")"Verify / retry the same request" else "Ƴeewto / eto ɗaɓɓitannde ndee kadi"
 "Vérifier la même requête" -> if(locale=="en")"Verify the same request" else "Ƴeewto ɗaɓɓitannde ndee"
 "Vérifier puis annuler le lot" -> if(locale=="en")"Verify then cancel batch" else "Ƴeewto, caggal ɗum haaytu golle ɗee"
 "Vérifier et annuler" -> if(locale=="en")"Verify and cancel" else "Ƴeewto e haaytu"
 "Aucune synthèse disponible." -> if(locale=="en")"No summary available." else "Alaa jaŋtol jooni."
 "Aucune synthèse de service disponible." -> if(locale=="en")"No service summary available." else "Alaa jaŋtol golle jooni."
 "Déclarer le règlement reçu hors application. Aucun débit ni paiement en ligne." -> if(locale=="en")"Record payment received outside the app. No debit or online payment." else "Danndu ceede keɓaaɗe boowal GRILLAD. Alaa ittugol ceede walla yoɓugol e Internet."
 "Déclarer le règlement reçu hors application." -> if(locale=="en")"Record payment received outside the app." else "Danndu ceede keɓaaɗe boowal GRILLAD."
 "Transport" -> if(locale=="en")"Transport" else "Ƴettugol jawdi"
 "Aucune notification disponible." -> if(locale=="en")"No notifications available." else "Alaa tintine jooni."
 "ACCÈS : un seul point de vente." -> if(locale=="en")"ACCESS: one location only." else "ACCÈS: nokkuure jaaygol wooto tan."
 "Heure de début du service" -> if(locale=="en")"Service start time" else "Sahaa fuɗɗugol golle"
 "Service momentanément indisponible." -> if(locale=="en")"Service temporarily unavailable." else "Carwe woodaani jooni."
 "Catalogue expiré. Reconnectez-vous." -> if(locale=="en")"Catalogue expired. Sign in again." else "Sahaa doggol timmii. Naatu kadi."
 "Confirmation de renouvellement incertaine." -> if(locale=="en")"Renewal confirmation uncertain." else "Tabbitinol hesɗitugol abonman heɓaaka."
 "Annuler le lot non enregistré ?" -> if(locale=="en")"Cancel the unconfirmed batch?" else "Haaytu golle ɗe tabbitinaaka?"
 "Services clôturés" -> if(locale=="en")"Closed services" else "Golleeji udditaaɗi"
 "Motif de changement du prix" -> if(locale=="en")"Reason for price change" else "Daliilu waylugol njoɓdi"
 "Nouveau coût unitaire (vide = inconnu)" -> if(locale=="en")"New unit cost (empty = unknown)" else "Njoɓdi hesɗi gootal (meho = anndaaka)"
 "Montant net déclaré (FCFA)" -> if(locale=="en")"Declared net amount (XAF)" else "Ceede kollitaaɗe caggal ittugol (FCFA)"
 "Annulée" -> if(locale=="en")"Cancelled" else "Haaytaama"
 "Justification si écart" -> if(locale=="en")"Reason if there is a discrepancy" else "Daliilu so seertugol woodi"
 "Montant crédit vérifié" -> if(locale=="en")"Verified credited amount" else "Ceede keɓaaɗe ƴeewtaaɗe"
 "Référence de transaction vérifiée" -> if(locale=="en")"Verified transaction reference" else "Innol dirtugol ceede ƴeewtaaɗol"
 "Référence du justificatif" -> if(locale=="en")"Evidence reference" else "Innol seedamfaagu"
 "Motif d’annulation de dépense" -> if(locale=="en")"Expense cancellation reason" else "Daliilu haaytugol njoɓdi"
 "Estimation sur services clôturés, non garantie." -> if(locale=="en")"Estimate based on completed services, not guaranteed." else "Tanƴitagol tugnaangol e golle timmuɗe, wonaa alkawal."
 "Collaborateurs GRILLAD déjà activés." -> if(locale=="en")"Existing activated GRILLAD team members." else "Golluɓe GRILLAD yamiraaɓe kisa."
 "Motif d’affectation" -> if(locale=="en")"Assignment reason" else "Daliilu suɓugol nokkuure golle"
 "Commandes et règlements GRILLAD séparés." -> if(locale=="en")"Separate GRILLAD orders and payments." else "Ɗaɓɓitanɗe e njoɓdi GRILLAD seertii."
 "Montant net déclaré Connect" -> if(locale=="en")"Declared net Connect amount" else "Ceede Connect kollitaaɗe caggal ittugol"
 "Motif si refus/annulation" -> if(locale=="en")"Reason for rejection/cancellation" else "Daliilu salaagol / haaytugol"
 "Motif de changement de site" -> if(locale=="en")"Reason for location change" else "Daliilu waylugol nokkuure"
 "Motif du changement" -> if(locale=="en")"Reason for change" else "Daliilu waylugol"
 "Modification historique protégée." -> if(locale=="en")"Historical changes are protected." else "Waylugol jaŋtol ena reenete."
 "Heure de début (HH:mm)" -> if(locale=="en")"Start time (HH:mm)" else "Sahaa fuɗɗugol (HH:mm)"
 "Date d’effet AAAA-MM-JJ" -> if(locale=="en")"Effective date YYYY-MM-DD" else "Ñalngu fuɗɗugol AAAA-MM-JJ"
 "Historique incomplet : aucun conseil chiffré sans données suffisantes." -> if(locale=="en")"Incomplete history: no numerical advice without sufficient data." else "Jaŋtol timmaani: alaa wasiya limooje so humpito heƴaani."
 "Ruptures possibles : vérifier le stock et les coûts." -> if(locale=="en")"Possible shortages: check stock and costs." else "Jawdi ena waawi gasde: ƴeewto jawdi heddiiɗi e njoɓdi."
 "Aucun besoin supplémentaire confirmé parmi les prévisions disponibles." -> if(locale=="en")"No additional need confirmed by available forecasts." else "Alaa ɓeydital tabbitinaangal e ƴeewtagol yeeso."
 "Conseils indicatifs pour votre activité. Vous gardez la décision." -> if(locale=="en")"Indicative business advice. You remain in control." else "Waajuuji golle maa. Aan suɓata."
 "Centre de surveillance" -> if(locale=="en")"Security center" else "Nokkuure kisal"
 "Sauvegarde et restauration" -> if(locale=="en")"Backup and recovery" else "Danndugol e heɓtugol humpito"
 "Conversation indisponible." -> if(locale=="en")"Conversation unavailable." else "Yeewtere alaa jooni."
 "Envoi non confirmé : réessayez le même message." -> if(locale=="en")"Delivery not confirmed: retry the same message." else "Neldugol tabbitinaaka: eto ɓatakuru nduu kadi."
 "Confirmation non obtenue. Réessayez la même demande. Aucun agent ou envoi distant confirmé." -> if(locale=="en")"Confirmation not received. Retry the same request. No agent or remote delivery confirmed." else "Tabbitinol heɓaaka. Eto ɗaɓɓitannde ndee kadi. Alaa gollotooɗo walla neldugol tabbitinaangol."
 "Votre demande d’assistance est enregistrée" -> if(locale=="en")"Your support request is recorded" else "Ɗaɓɓitannde wallitorde maa danndaama"
 "Contactez notre assistance. La disponibilité des appels et du partage d’écran dépend de la connexion et du conseiller." -> if(locale=="en")"Contact support. Calls and screen sharing depend on connectivity and agent availability." else "Jokkondir e wallitorde amen. Noddaango e lollingol jaytino fawii e seŋagol e woodde wallitoowo."
 "Discutez avec notre assistance. Les appels dépendent de la connexion et de la disponibilité d’un conseiller." -> if(locale=="en")"Chat with support. Calls depend on connectivity and agent availability." else "Haaldu e wallitorde. Noddaango fawii e seŋagol e woodde wallitoowo."
 "Abonnement expiré : les opérations métier restent bloquées. Actualisez après confirmation centrale du paiement." -> if(locale=="en")"Subscription expired: business operations remain blocked. Refresh after central payment confirmation." else "Sahaa abonman timmii: golle dartinaama. Hesɗitin caggal tabbitinol njoɓdi e Famille NAXA."
 "Une opération antérieure reste conservée et devra être vérifiée après réactivation." -> if(locale=="en")"An earlier operation remains saved and must be verified after reactivation." else "Golle adannde ena danndaa; ƴeewto nde caggal hurmitingol."
 "Confirmation incertaine : ne créez pas de nouvelle opération." -> if(locale=="en")"Confirmation uncertain: do not create a new operation." else "Tabbitinol heɓaaka: hoto sos golle kesere."
 "Si ce numéro est éligible, la demande sera examinée. Aucun envoi confirmé." -> if(locale=="en")"If this number is eligible, the request will be reviewed. No delivery confirmed." else "So limgal ngal jaɓaama, ɗaɓɓitannde ndee maa ƴeewtee. Neldugol tabbitinaaka."
 "Historique des services clôturés." -> if(locale=="en")"Closed service history." else "Aslol golleeji udditaaɗi."
 "Notifications à activer sur cet appareil." -> if(locale=="en")"Enable notifications on this device." else "Hurmin tintine e kaɓirgol ngol."
 "Collaborateurs GRILLAD déjà activés dans cette organisation. Aucun nouveau compte créé ici." -> if(locale=="en")"Existing activated GRILLAD team members in this organization. No new account is created here." else "Golluɓe GRILLAD yamiraaɓe e fedde ndee. Alaa konte kese sosaaɗe ɗoo."
 "Abonnement expiré : opérations métier bloquées. Actualisez après confirmation centrale." -> if(locale=="en")"Subscription expired: business operations blocked. Refresh after central confirmation." else "Sahaa abonman timmii: golle dartinaama. Hesɗitin caggal tabbitinol Famille NAXA."
 "Une opération antérieure reste conservée." -> if(locale=="en")"An earlier operation remains saved." else "Golle adannde ena danndaa."
 "Nous vérifions si vos opérations sont déjà enregistrées. Conservez vos justificatifs de ventes." -> if(locale=="en")"We check whether your operations are already recorded. Keep your sales receipts." else "Min ƴeewtoto so golleeji maa danndaama. Danndu seedeeji jeeygol."
 "Quantité signée : négative pour une perte, positive pour une entrée." -> if(locale=="en")"Signed quantity: negative for a loss, positive for incoming stock." else "Keewal e maande: les sero ngam bonannde, dow sero ngam jawdi naatndi."
 "ACCÈS : 2 000 F/mois ou 24 000 F/an. PREMIUM : 6 000 F/mois ou 60 000 F/an." -> if(locale=="en")"ACCESS: XAF 2,000/month or 24,000/year. PREMIUM: XAF 6,000/month or 60,000/year." else "ACCÈS: 2 000 F/lewru walla 24 000 F/duumri. PREMIUM: 6 000 F/lewru walla 60 000 F/duumri."
 "Organisation à renouveler" -> if(locale=="en")"Organization to renew" else "Fedde nde abonman mum hesɗitinee"
 "Date d’effet" -> if(locale=="en")"Effective date" else "Ñalngu fuɗɗugol"
 "Motif de configuration" -> if(locale=="en")"Configuration reason" else "Daliilu teelte"
 "Nouvel horaire de service" -> if(locale=="en")"New service time" else "Sahaa golle keso"
 "Date du nouvel horaire" -> if(locale=="en")"New schedule date" else "Ñalngu sahaa keso"
 "Motif du nouvel horaire" -> if(locale=="en")"New schedule reason" else "Daliilu sahaa keso"
 "Navigation" -> if(locale=="en")"Navigation" else "Doggol"
 "Première connexion" -> if(locale=="en")"First sign-in" else "Naatugol aranol"
 "Activer mon compte" -> if(locale=="en")"Activate my account" else "Hurmin konte am"
 "Retour à la connexion" -> if(locale=="en")"Back to sign in" else "Rutto to naatugol"
 "Confirmer le mot de passe" -> if(locale=="en")"Confirm password" else "Tabbitin finnde"
 "Les mots de passe ne correspondent pas." -> if(locale=="en")"Passwords do not match." else "Finndeeji nanndaani."
 "Afficher le mot de passe" -> if(locale=="en")"Show password" else "Hollu finnde"
 "Masquer le mot de passe" -> if(locale=="en")"Hide password" else "Suuɗu finnde"
 "Accédez à votre espace de gestion." -> if(locale=="en")"Access your business workspace." else "Naatu e nokkuure golle maa."
 "Activez votre compte avec les informations reçues de votre administrateur." -> if(locale=="en")"Activate your account using the information from your administrator." else "Hurmin konte maa huutoraade humpito iwɗo e jiiloowo maa."
 "Saisissez votre numéro de téléphone. Votre demande sera examinée par l’administrateur." -> if(locale=="en")"Enter your phone number. Your request will be reviewed by the administrator." else "Naatnu limoore telefon maa. Jiiloowo ƴeewtoto ɗaɓɓitannde maa."
 "Créer votre code local" -> if(locale=="en")"Create your local PIN" else "Sos kod maa nokkuure"
 "Déverrouiller GRILLAD" -> if(locale=="en")"Unlock GRILLAD" else "Uddit GRILLAD"
 "Code personnel à quatre chiffres. Une connexion à votre compte reste nécessaire." -> if(locale=="en")"Personal four-digit PIN. Signing in to your account is still required." else "Kod keeriiɗo limoore nay. Naatugol e konte maa ena foti."
 "Code local" -> if(locale=="en")"Local PIN" else "Kod nokkuure"
 "Confirmer le code" -> if(locale=="en")"Confirm PIN" else "Tabbitin kod"
 "Enregistrer et ouvrir" -> if(locale=="en")"Save and open" else "Danndu tee uddit"
 "Déverrouiller" -> if(locale=="en")"Unlock" else "Uddit"
 "Déverrouiller par biométrie" -> if(locale=="en")"Unlock with biometrics" else "Uddit huutoraade biometrie"
 "Se déconnecter" -> if(locale=="en")"Sign out" else "Yaltu"
 "Abonnement expiré" -> if(locale=="en")"Subscription expired" else "Abonman timmii"
 "Options de sécurité" -> if(locale=="en")"Security options" else "Cuɓe kisal"
 "Opération confirmée" -> if(locale=="en")"Operation confirmed" else "Gollal tabbitinaama"
 "Évolution du chiffre d’affaires" -> if(locale=="en")"Revenue trend" else "Ƴeewtagol ceede jaaygol"
 "Encaissements espèces" -> if(locale=="en")"Cash receipts" else "Ceede jaɓaaɗe"
 "Résultat indicatif" -> if(locale=="en")"Estimated result" else "Njaltudi timmunde"
 "Non calculable" -> if(locale=="en")"Cannot be calculated" else "Waawaa limteede"
 "Non défini" -> if(locale=="en")"Not set" else "Sigaaka"
 "Actualisé" -> if(locale=="en")"Updated" else "Hesɗitinaama"
 "Progression objectif" -> if(locale=="en")"Target progress" else "Ƴeewtagol faandaare"
 "Chiffre d’affaires" -> if(locale=="en")"Revenue" else "Ceede jaaygol"
 "Objectif" -> if(locale=="en")"Target" else "Faandaare"
 "Objectif non défini" -> if(locale=="en")"Target not set" else "Faandaare sigaaka"
 "Lu" -> if(locale=="en")"Read" else "Janngaama"
 "Non lu" -> if(locale=="en")"Unread" else "Janngaaka"
 "Stocks" -> if(locale=="en")"Stock" else "Maral"
 "Pointage" -> if(locale=="en")"Attendance" else "Winnditagol gollal"
 "Connect" -> if(locale=="en")"Connect" else "Connect"
 "Objectifs" -> if(locale=="en")"Targets" else "Paandaare"
 "Vente confirmée" -> if(locale=="en")"Sale confirmed" else "Jaaygol tabbitinaama"
 "Préparation enregistrée" -> if(locale=="en")"Preparation recorded" else "Heblugol danndaama"
 "Ajustement de stock enregistré" -> if(locale=="en")"Stock adjustment recorded" else "Feewnugol maral danndaama"
 "Dépense annulée" -> if(locale=="en")"Expense cancelled" else "Njoɓdi haaytinaama"
 "Demande de recomptage enregistrée" -> if(locale=="en")"Cash recount requested" else "Ɗaɓɓitannde limtagol ceede danndaama"
 "Décision de recomptage enregistrée" -> if(locale=="en")"Cash recount decision recorded" else "Kuugal limtagol ceede danndaama"
 "Clôture de caisse enregistrée" -> if(locale=="en")"Cash register closed" else "Ceede udditaama"
 "Dépense enregistrée" -> if(locale=="en")"Expense recorded" else "Njoɓdi danndaama"
 "Article sans quantité disponible" -> if(locale=="en")"Item out of stock" else "Hay huunde alaa e maral"
 "Écart de caisse à examiner" -> if(locale=="en")"Cash discrepancy to review" else "Seertugol ceede ƴeewte"
 "Objectif de chiffre d’affaires atteint" -> if(locale=="en")"Revenue target achieved" else "Faandaare ceede jaaygol heɓaama"
 "Abonnement proche de son échéance" -> if(locale=="en")"Subscription expires soon" else "Abonman ɓadii timmude"
 "Point journalier disponible" -> if(locale=="en")"Daily summary available" else "Jaŋtol hannde woodi"
 "Pointage confirmé" -> if(locale=="en")"Attendance confirmed" else "Winnditagol gollal tabbitinaama"
 "Régularisation de pointage demandée" -> if(locale=="en")"Attendance correction requested" else "Feewnugol winnditagol gollal ɗaɓɓitaama"
 "Régularisation approuvée" -> if(locale=="en")"Correction approved" else "Feewnugol jaɓaama"
 "Régularisation refusée" -> if(locale=="en")"Correction declined" else "Feewnugol salaama"
 "Arrivée manquante déclarée" -> if(locale=="en")"Missing arrival reported" else "Garol ŋakkungol kolliraama"
 "Décision arrivée manquante" -> if(locale=="en")"Missing arrival decision" else "Kuugal garol ŋakkungol"
 "Départ manquant déclaré" -> if(locale=="en")"Missing departure reported" else "Yaltugol ŋakkungol kolliraama"
 "Départ manuel approuvé" -> if(locale=="en")"Manual departure approved" else "Yaltugol jaɓaama"
 "Départ manuel refusé" -> if(locale=="en")"Manual departure declined" else "Yaltugol salaama"
 "Commande GRILLAD Connect reçue" -> if(locale=="en")"GRILLAD Connect order received" else "Ɗaɓɓitannde GRILLAD Connect heɓaama"
 "Statut GRILLAD Connect actualisé" -> if(locale=="en")"GRILLAD Connect status updated" else "Ngonka GRILLAD Connect hesɗitinaama"
 "Incident de sécurité signalé" -> if(locale=="en")"Security incident reported" else "Caɗeele kisal kolliraama"
 "Notifications activées sur cet appareil." -> if(locale=="en")"Notifications enabled on this device." else "Tintine hurminaama e kaɓirgal ngal."
 "Inscription refusée" -> if(locale=="en")"Registration declined" else "Winnditagol salaama"
 "Permission de notification refusée" -> if(locale=="en")"Notification permission declined" else "Jamuya tintine salaama"
 "Notifications distantes désactivées" -> if(locale=="en")"Remote notifications disabled" else "Tintine ñoƴƴinaama"
 "Connexion indisponible — vérifiez avant de réessayer." -> if(locale=="en")"Connection unavailable — check before retrying." else "Jokkondiral alaa — ƴeewto hade a eta kadi."
 "Connexion refusée ou session expirée. Reconnectez-vous." -> if(locale=="en")"Sign-in denied or session expired. Sign in again." else "Jokkondiral salaama walla timmii. Seŋo kadi."
 "Vous n’avez pas accès à cette opération." -> if(locale=="en")"You do not have access to this operation." else "A alaa jamiroore e gollal ngal."
 "Vérifiez les informations saisies." -> if(locale=="en")"Check the information you entered." else "Ƴeewto humpito naatnuɗo."
 "Opération à vérifier avant de réessayer." -> if(locale=="en")"Check the operation before retrying." else "Ƴeewto gollal ngal hade a eta kadi."
 "Opération non confirmée. Vérifiez avant de réessayer." -> if(locale=="en")"Operation not confirmed. Check before retrying." else "Gollal tabbitinaaka. Ƴeewto hade a eta kadi."
 // New authentication strings use explicit French fallback pending Fulfulde linguistic review.
 "Personnalisez le mot de passe provisoire transmis par My NAXA." -> if(locale=="en")"Change the temporary password provided by My NAXA." else "Personnalisez le mot de passe provisoire transmis par My NAXA."
 "1. Identifiants reçus" -> if(locale=="en")"1. Credentials received" else "1. Identifiants reçus"
 "2. Nouveau mot de passe" -> if(locale=="en")"2. New password" else "2. Nouveau mot de passe"
 "3. Connexion" -> if(locale=="en")"3. Sign in" else "3. Connexion"
 "Identifiant My NAXA" -> if(locale=="en")"My NAXA username" else "Identifiant My NAXA"
 "Mot de passe provisoire" -> if(locale=="en")"Temporary password" else "Mot de passe provisoire"
 "Nouveau mot de passe" -> if(locale=="en")"New password" else "Nouveau mot de passe"
 "Confirmer le nouveau mot de passe" -> if(locale=="en")"Confirm new password" else "Confirmer le nouveau mot de passe"
 "8 caractères minimum : une majuscule, une minuscule et un chiffre." -> if(locale=="en")"At least 8 characters: one uppercase letter, one lowercase letter and one digit." else "8 caractères minimum : une majuscule, une minuscule et un chiffre."
 "Première connexion — compte My NAXA" -> if(locale=="en")"First sign-in — My NAXA account" else "Première connexion — compte My NAXA"
 "Traitement en cours…" -> if(locale=="en")"Processing…" else "Traitement en cours…"
 "Vérifiez votre identifiant My NAXA." -> if(locale=="en")"Check your My NAXA username." else "Vérifiez votre identifiant My NAXA."
 "Vérifiez le mot de passe provisoire reçu." -> if(locale=="en")"Check your temporary password." else "Vérifiez le mot de passe provisoire reçu."
 "Le nouveau mot de passe doit contenir 8 à 64 caractères, dont une majuscule, une minuscule et un chiffre." -> if(locale=="en")"The new password must contain 8 to 64 characters, including an uppercase letter, a lowercase letter and a digit." else "Le nouveau mot de passe doit contenir 8 à 64 caractères, dont une majuscule, une minuscule et un chiffre."
 "Le nouveau mot de passe doit être différent du mot de passe provisoire." -> if(locale=="en")"The new password must differ from the temporary password." else "Le nouveau mot de passe doit être différent du mot de passe provisoire."
 "Mot de passe personnalisé. Connectez-vous avec votre nouveau mot de passe." -> if(locale=="en")"Password changed. Sign in with your new password." else "Mot de passe personnalisé. Connectez-vous avec votre nouveau mot de passe."
 "Identifiant ou mot de passe provisoire incorrect." -> if(locale=="en")"Incorrect username or temporary password." else "Identifiant ou mot de passe provisoire incorrect."
 "Identifiant ou mot de passe incorrect." -> if(locale=="en")"Incorrect username or password." else "Identifiant ou mot de passe incorrect."
 "Première connexion requise. Personnalisez votre mot de passe." -> if(locale=="en")"First sign-in required. Change your password." else "Première connexion requise. Personnalisez votre mot de passe."
 "Trop de tentatives. Réessayez plus tard." -> if(locale=="en")"Too many attempts. Try again later." else "Trop de tentatives. Réessayez plus tard."
 "Changement non confirmé. Vérifiez votre accès auprès de My NAXA avant de réessayer." -> if(locale=="en")"Change not confirmed. Check your access with My NAXA before retrying." else "Changement non confirmé. Vérifiez votre accès auprès de My NAXA avant de réessayer."
 "Service de connexion indisponible. Réessayez ultérieurement." -> if(locale=="en")"Sign-in service unavailable. Try again later." else "Service de connexion indisponible. Réessayez ultérieurement."
 "Accès à votre établissement non autorisé. Contactez votre administrateur." -> if(locale=="en")"Access to your establishment is not authorized. Contact your administrator." else "Accès à votre établissement non autorisé. Contactez votre administrateur."
 "Invitation non valide ou expirée." -> if(locale=="en")"Invalid or expired invitation." else "Invitation non valide ou expirée."
 "Actions de la page" -> if(locale=="en")"Page actions" else key
 "Paramètres" -> if(locale=="en")"Settings" else key
 "Sauvegarde" -> if(locale=="en")"Backup" else key
 "Parrainage" -> if(locale=="en")"Referral" else key
 "Politique de présence" -> if(locale=="en")"Attendance policy" else key
 "Horaires de service" -> if(locale=="en")"Service hours" else key
 "Aujourd’hui" -> if(locale=="en")"Today" else key
 "Cette semaine" -> if(locale=="en")"This week" else key
 "Ce mois" -> if(locale=="en")"This month" else key
 "Cette année" -> if(locale=="en")"This year" else key
 "Couleurs" -> if(locale=="en")"Colors" else key
 "Couleurs du téléphone" -> if(locale=="en")"Phone colors" else key
 "Couleurs GRILLAD" -> if(locale=="en")"GRILLAD colors" else key
 "Fermer la photo" -> if(locale=="en")"Close photo" else key
 "Agrandir la photo" -> if(locale=="en")"Enlarge photo" else key
 "Votre activité, en un coup d’œil" -> if(locale=="en")"Your business at a glance" else key
 "Vendez, préparez et suivez votre service." -> if(locale=="en")"Sell, prepare and track your service." else key
 "Accès rapides" -> if(locale=="en")"Quick actions" else key
 "Votre service" -> if(locale=="en")"Your service" else key
 "Objectifs du service" -> if(locale=="en")"Service targets" else key
 "Rechercher un article" -> if(locale=="en")"Search items" else key
 "Effacer" -> if(locale=="en")"Clear" else key
 "Tous" -> if(locale=="en")"All" else key
 "Article sélectionné" -> if(locale=="en")"Selected item" else key
 "Aucun article disponible." -> if(locale=="en")"No items available." else key
 "Aucun résultat." -> if(locale=="en")"No results." else key
 "disponibles" -> if(locale=="en")"available" else key
 "Articles actifs" -> if(locale=="en")"Active items" else key
 "Articles inactifs" -> if(locale=="en")"Inactive items" else key
 "Ajouter un article" -> if(locale=="en")"Add an item" else key
 "Modifier l’article sélectionné" -> if(locale=="en")"Edit selected item" else key
 "Caisse non ouverte" -> if(locale=="en")"Cash register not open" else key
 "Détails de la vente" -> if(locale=="en")"Sale details" else key
 "Détails de la préparation" -> if(locale=="en")"Preparation details" else key
 "Total indicatif" -> if(locale=="en")"Indicative total" else key
 "Opérations par lot" -> if(locale=="en")"Batch operations" else key
 "Corrections de stock" -> if(locale=="en")"Stock adjustments" else key
 "Panier" -> if(locale=="en")"Basket" else key
 "Historique des ventes" -> if(locale=="en")"Sales history" else key
 "Enregistrer la vente" -> if(locale=="en")"Record sale" else key
 "Enregistrer la préparation" -> if(locale=="en")"Record preparation" else key
 "Moyen de règlement déclaré" -> if(locale=="en")"Declared payment method" else key
 "Porc" -> if(locale=="en")"Pork" else key
 "Poulet" -> if(locale=="en")"Chicken" else key
 "Poisson" -> if(locale=="en")"Fish" else key
 "Brochettes" -> if(locale=="en")"Skewers" else key
 "Omelettes" -> if(locale=="en")"Omelettes" else key
 "Nouveau prix (FCFA)" -> if(locale=="en")"New price (FCFA)" else key
 "Quantité de correction (+/−)" -> if(locale=="en")"Adjustment quantity (+/−)" else key
 "Messages reçus" -> if(locale=="en")"Received messages" else key
 "Cet appareil" -> if(locale=="en")"This device" else key
 "Vendeurs" -> if(locale=="en")"Sellers" else key
 "Sécurité du point de vente" -> if(locale=="en")"Site security" else key
 "Accès aux caméras autorisées du point actif." -> if(locale=="en")"Access authorized cameras for the active site." else key
 "Partenaires actifs" -> if(locale=="en")"Active partners" else key
 "Commandes reçues" -> if(locale=="en")"Received orders" else key
 "Commandes partenaires" -> if(locale=="en")"Partner orders" else key
 "Aucune commande reçue." -> if(locale=="en")"No orders received." else key
 "Accepter" -> if(locale=="en")"Accept" else key
 "Refuser" -> if(locale=="en")"Decline" else key
 "Préparer" -> if(locale=="en")"Prepare" else key
 "Marquer prête" -> if(locale=="en")"Mark ready" else key
 "Confirmer la remise" -> if(locale=="en")"Confirm handover" else key
 "Formules" -> if(locale=="en")"Plans" else key
 "Assistance GRILLAD" -> if(locale=="en")"GRILLAD support" else key
 "Consultez vos demandes et contactez le support." -> if(locale=="en")"View requests and contact support." else key
 "Informations personnelles" -> if(locale=="en")"Personal details" else key
 "Sécurité de l’accès" -> if(locale=="en")"Access security" else key
 "Gestion du point de vente" -> if(locale=="en")"Site management" else key
 "Sauvegarde des données" -> if(locale=="en")"Data backup" else key
 "Votre réseau de parrainage" -> if(locale=="en")"Referral network" else key
 "Règles de présence" -> if(locale=="en")"Attendance rules" else key
 "Configuration du service" -> if(locale=="en")"Service configuration" else key
 "Photo indisponible" -> if(locale=="en")"Photo unavailable" else key
 "Photo illustrative" -> if(locale=="en")"Illustrative photo" else key
 "Référence illustrative" -> if(locale=="en")"Illustrative reference" else key
 "Appareil personnel uniquement. Protection Android pour la réouverture hors ligne." -> if(locale=="en")"Personal device only. Android security protects offline reopening." else key
 "Configurez le verrouillage Android pour mémoriser cette session." -> if(locale=="en")"Set up Android screen lock to remember this session." else key
 "Protection de l’appareil Android active. Aucun PIN GrillaD." -> if(locale=="en")"Android device security is active. No GrillaD PIN." else key
 "Configurez un verrouillage Android pour déverrouiller les sessions locales." -> if(locale=="en")"Set up Android screen lock to unlock local sessions." else key
 "Montant compté" -> if(locale=="en")"Counted amount" else key
 "Fonds initial" -> if(locale=="en")"Opening float" else key
 "À vérifier" -> if(locale=="en")"To verify" else key
 "Rapproché" -> if(locale=="en")"Reconciled" else key
 "MTN déclaré" -> if(locale=="en")"Declared MTN" else key
 "Orange déclaré" -> if(locale=="en")"Declared Orange" else key
 "Aucune vente enregistrée." -> if(locale=="en")"No recorded sales." else key
 "Aucun ajustement enregistré." -> if(locale=="en")"No recorded adjustments." else key
 "Inactif" -> if(locale=="en")"Inactive" else key
 "Ajustement" -> if(locale=="en")"Adjustment" else key
 "Total" -> if(locale=="en")"Total" else key
 "Écart de caisse" -> if(locale=="en")"Cash difference" else key
 "Fonds" -> if(locale=="en")"Opening float" else key
 "Valider le panier" -> if(locale=="en")"Confirm basket" else key
 "CA réalisé" -> if(locale=="en")"Actual revenue" else key
 "Projection indicative" -> if(locale=="en")"Indicative projection" else key
 "Données insuffisantes" -> if(locale=="en")"Insufficient data" else key
 "Historique insuffisant" -> if(locale=="en")"Insufficient history" else key
 "Services observés" -> if(locale=="en")"Observed services" else key
 "Ruptures possibles" -> if(locale=="en")"Possible stockouts" else key
 "Quantité estimée" -> if(locale=="en")"Estimated quantity" else key
 "Préparation supplémentaire indicative" -> if(locale=="en")"Indicative additional preparation" else key
 "Restant" -> if(locale=="en")"Remaining" else key
 "Propriétaire" -> if(locale=="en")"Owner" else key
 "Aucune notification non lue." -> if(locale=="en")"No unread notifications." else key
 "Version" -> if(locale=="en")"Version" else key
 "Provisoire — caisse ou pointage non clôturé" -> if(locale=="en")"Provisional — cash register or attendance not closed" else key
 "Service clôturé — données confirmées uniquement" -> if(locale=="en")"Closed service — confirmed data only" else key
 "Marge indicative" -> if(locale=="en")"Indicative margin" else key
 "Préparé" -> if(locale=="en")"Prepared" else key
 "Vendu" -> if(locale=="en")"Sold" else key
 "Ajustements" -> if(locale=="en")"Adjustments" else key
 "Caisses ouvertes" -> if(locale=="en")"Open cash registers" else key
 "Arrivées sans départ" -> if(locale=="en")"Check-ins without checkout" else key
 "Direct" -> if(locale=="en")"Direct" else key
 "CA" -> if(locale=="en")"Revenue" else key
 "Réf." -> if(locale=="en")"Ref." else key
 "Préparations suggérées" -> if(locale=="en")"Suggested preparations" else key
 "Payée en espèces" -> if(locale=="en")"Paid in cash" else key
 "Justificatif" -> if(locale=="en")"Supporting document" else key
 "Suspendre le point" -> if(locale=="en")"Suspend location" else key
 "Réactiver le point" -> if(locale=="en")"Reactivate location" else key
 "Passer au mode indépendant" -> if(locale=="en")"Switch to independent mode" else key
 "Passer au mode centralisé" -> if(locale=="en")"Switch to centralized mode" else key
 "Dès" -> if(locale=="en")"From" else key
 "Historique des modifications" -> if(locale=="en")"Change history" else key
 "Aucune modification planifiée." -> if(locale=="en")"No scheduled changes." else key
 "En attente" -> if(locale=="en")"Pending" else key
 "Remise" -> if(locale=="en")"Handed over" else key
 "Diminuer la quantité" -> if(locale=="en")"Decrease quantity" else key
 "Augmenter la quantité" -> if(locale=="en")"Increase quantity" else key
 "Réduire la photo" -> if(locale=="en")"Reduce photo" else key
 "Photo agrandie" -> if(locale=="en")"Expanded photo" else key
 "Photo réduite" -> if(locale=="en")"Reduced photo" else key
 "Achats et intrants reçus" -> if(locale=="en")"Purchases and supplies received" else key
 "Registre documentaire : aucun mouvement de caisse ni coût de vente automatique." -> if(locale=="en")"Record only: no automatic cash movement or cost of sales." else key
 "Nouvelle réception" -> if(locale=="en")"New delivery received" else key
 "Fournisseur" -> if(locale=="en")"Supplier" else key
 "Intrant reçu" -> if(locale=="en")"Supply received" else key
 "Unité d’achat" -> if(locale=="en")"Purchase unit" else key
 "Quantité reçue" -> if(locale=="en")"Quantity received" else key
 "Montant achat FCFA" -> if(locale=="en")"Purchase amount (FCFA)" else key
 "Référence achat" -> if(locale=="en")"Purchase reference" else key
 "Enregistrer la réception" -> if(locale=="en")"Record receipt" else key
 "Historique des achats" -> if(locale=="en")"Purchase history" else key
 "Aucun achat enregistré." -> if(locale=="en")"No recorded purchases." else key
 "Coût indicatif" -> if(locale=="en")"Indicative cost" else key
 "Annulé" -> if(locale=="en")"Cancelled" else key
 "Motif d’annulation achat" -> if(locale=="en")"Purchase cancellation reason" else key
 "Annuler l’achat" -> if(locale=="en")"Cancel purchase" else key
 "Aucun dossier disponible." -> if(locale=="en")"No tickets available." else key
 "Référence de paiement" -> if(locale=="en")"Payment reference" else key
 "Abonnement uniquement : règlement externe, preuve de débit et vérification indépendante du crédit. Aucun débit automatique." -> if(locale=="en")"Subscription only: external payment, debit evidence and independent credit verification. No automatic debit." else key
 "Aucun débit effectué" -> if(locale=="en")"No debit made" else key
 "Canal enregistré" -> if(locale=="en")"Recorded payment channel" else key
 "Référence" -> if(locale=="en")"Reference" else key
 "Bénéficiaire" -> if(locale=="en")"Beneficiary" else key
 "Créer la référence de paiement" -> if(locale=="en")"Create payment reference" else key
 "Pilotage entrepreneurial" -> if(locale=="en")"Business performance" else key
 "Mes objectifs mensuels" -> if(locale=="en")"My monthly targets" else key
 "Objectifs mensuels et performance" -> if(locale=="en")"Monthly targets and performance" else key
 "Politique financière" -> if(locale=="en")"Financial policy" else key
 "Rémunérations et commissions" -> if(locale=="en")"Compensation and commissions" else key
 "Mes conditions de rémunération" -> if(locale=="en")"My compensation terms" else key
 "Mes performances" -> if(locale=="en")"My performance" else key
 "Pilotage non disponible ou accès refusé." -> if(locale=="en")"Performance management unavailable or access denied." else key
 "Objectif mensuel" -> if(locale=="en")"Monthly target" else key
 "Réalisé du mois" -> if(locale=="en")"Month-to-date actual" else key
 "Reste du mois" -> if(locale=="en")"Monthly remaining target" else key
 "Cible indicative du jour" -> if(locale=="en")"Indicative daily target" else key
 "Cible figée du jour" -> if(locale=="en")"Frozen daily target" else key
 "Jour non travaillé : aucune cible." -> if(locale=="en")"Non-working day: no target." else key
 "Cible d’ouverture non confirmée." -> if(locale=="en")"Opening target not confirmed." else key
 "Réalisé du jour" -> if(locale=="en")"Today's actual" else key
 "Reste du jour" -> if(locale=="en")"Today's remaining target" else key
 "Prochaine cible indicative" -> if(locale=="en")"Next indicative target" else key
 "Jours de travail restants" -> if(locale=="en")"Remaining working days" else key
 "Données provisoires : services non clôturés ou incomplets." -> if(locale=="en")"Provisional data: open or incomplete services." else key
 "Projection uniquement : les objectifs historiques ne sont pas réécrits." -> if(locale=="en")"Projection only: historical targets are not rewritten." else key
 "Évolution quotidienne" -> if(locale=="en")"Daily performance" else key
 "Service clôturé" -> if(locale=="en")"Closed service" else key
 "Provisoire" -> if(locale=="en")"Provisional" else key
 "Meilleur jour observé" -> if(locale=="en")"Best observed day" else key
 "Comparaison des deux dernières semaines" -> if(locale=="en")"Comparison of the last two weeks" else key
 "Comparaison mensuelle" -> if(locale=="en")"Monthly comparison" else key
 "Configurer l’objectif et les jours travaillés" -> if(locale=="en")"Configure target and working days" else key
 "Objectif mensuel FCFA" -> if(locale=="en")"Monthly target (FCFA)" else key
 "Sélectionnez les jours réellement travaillés." -> if(locale=="en")"Select actual working days." else key
 "Jours travaillés" -> if(locale=="en")"Working days" else key
 "Enregistrer l’objectif mensuel" -> if(locale=="en")"Save monthly target" else key
 "Modification non confirmée. Actualisez avant de réessayer." -> if(locale=="en")"Change not confirmed. Refresh before retrying." else key
 "Revenu du promoteur (%)" -> if(locale=="en")"Owner income (%)" else key
 "Réinvestissement (%)" -> if(locale=="en")"Reinvestment (%)" else key
 "Réserve de sécurité (%)" -> if(locale=="en")"Safety reserve (%)" else key
 "Provision fiscale (%)" -> if(locale=="en")"Tax provision (%)" else key
 "Capital d’exploitation minimal (FCFA)" -> if(locale=="en")"Minimum working capital (FCFA)" else key
 "Réserve pour factures (FCFA)" -> if(locale=="en")"Bill reserve (FCFA)" else key
 "Répartition virtuelle du résultat disponible. Aucun prélèvement ni transfert automatique." -> if(locale=="en")"Virtual allocation of available result. No automatic withdrawal or transfer." else key
 "Conditions configurées uniquement. Les gains acquis et les versements nécessitent un journal qualifié." -> if(locale=="en")"Configured terms only. Earned and paid compensation require a qualified ledger." else key
 "Fixe (FCFA)" -> if(locale=="en")"Fixed compensation (FCFA)" else key
 "Commission (%)" -> if(locale=="en")"Commission (%)" else key
 "Commission par unité (FCFA)" -> if(locale=="en")"Commission per unit (FCFA)" else key
 "Prime d’objectif (FCFA)" -> if(locale=="en")"Target bonus (FCFA)" else key
 "Jour" -> if(locale=="en")"Day" else key
 "Semaine" -> if(locale=="en")"Week" else key
 "Mois" -> if(locale=="en")"Month" else key
 "CA confirmé" -> if(locale=="en")"Confirmed revenue" else key
 "Marge connue" -> if(locale=="en")"Known margin" else key
 "Par unité vendue" -> if(locale=="en")"Per unit sold" else key
 "Aucune règle enregistrée." -> if(locale=="en")"No saved rule." else key
 "Configuration synchronisée." -> if(locale=="en")"Configuration synchronized." else key
 "Total des pourcentages" -> if(locale=="en")"Total percentages" else key
 "Enregistrer la configuration" -> if(locale=="en")"Save configuration" else key
 "Compatibilités des garnitures" -> if(locale=="en")"Side dish compatibility" else key
 "Configuration uniquement : les règles ne sont pas encore imposées à la vente." -> if(locale=="en")"Configuration only: rules are not yet enforced at checkout." else key
 "Configuration indisponible. Actualisez avant de modifier." -> if(locale=="en")"Configuration unavailable. Refresh before editing." else key
 "Aucun accompagnement actif." -> if(locale=="en")"No active side dish." else key
 "Quantité minimale" -> if(locale=="en")"Minimum quantity" else key
 "Quantité maximale" -> if(locale=="en")"Maximum quantity" else key
 "Garniture inactive ou indisponible dans le catalogue." -> if(locale=="en")"Inactive side dish or unavailable in the catalogue." else key
 "Retirer cette règle" -> if(locale=="en")"Remove this rule" else key
 "Garnitures configurées" -> if(locale=="en")"Configured side dishes" else key
 "Aucune règle de garniture configurée." -> if(locale=="en")"No side dish rule configured." else key
 "Consulter les garnitures configurées" -> if(locale=="en")"View configured side dishes" else key
 "Les quantités sont indicatives : le panier actuel reste indépendant." -> if(locale=="en")"Quantities are indicative: the current basket remains independent." else key
 "Composition client" -> if(locale=="en")"Customer composition" else key
 "Grillade principale" -> if(locale=="en")"Main grill item" else key
 "Garnitures associées" -> if(locale=="en")"Associated side dishes" else key
 "Version de composition" -> if(locale=="en")"Composition version" else key
 "Association indisponible : vérifier les lignes de commande." -> if(locale=="en")"Association unavailable: check the order lines." else key
 "Indicateurs partenaires indisponibles." -> if(locale=="en")"Partner metrics unavailable." else key
 "Pilotage ZIPPLE Connect" -> if(locale=="en")"ZIPPLE Connect dashboard" else key
 "Commandes partenaires à traiter" -> if(locale=="en")"Partner orders awaiting action" else key
 "Montant des commandes ouvertes" -> if(locale=="en")"Open order value" else key
 "Encaissements Connect du jour" -> if(locale=="en")"Today's Connect receipts" else key
 "Les commandes ouvertes ne sont pas du chiffre d’affaires confirmé." -> if(locale=="en")"Open orders are not confirmed revenue." else key
 "Commandes ouvertes" -> if(locale=="en")"Open orders" else key
 "Encaissements du jour" -> if(locale=="en")"Today's receipts" else key
 "Ouvrir les commandes partenaires" -> if(locale=="en")"Open partner orders" else key
 "Tous les partenaires" -> if(locale=="en")"All partners" else key
 "Partenaire" -> if(locale=="en")"Partner" else key
 "Commande Connect acceptée" -> if(locale=="en")"Connect order accepted" else key
 "Commande Connect en préparation" -> if(locale=="en")"Connect order in preparation" else key
 "Commande Connect prête" -> if(locale=="en")"Connect order ready" else key
 "Commande Connect remise" -> if(locale=="en")"Connect order handed over" else key
 "Commande Connect refusée" -> if(locale=="en")"Connect order refused" else key
 "Commande Connect annulée" -> if(locale=="en")"Connect order cancelled" else key
 "Table" -> if(locale=="en")"Table" else key
 "Table QR vérifiée — libellé indisponible" -> if(locale=="en")"Verified QR table — label unavailable" else key
 "Table non identifiée" -> if(locale=="en")"Table not identified" else key
 "Temps depuis réception" -> if(locale=="en")"Time since receipt" else key
 "Temps dans le statut actuel" -> if(locale=="en")"Time in current status" else key
 "Toutes les commandes" -> if(locale=="en")"All orders" else key
 "Délais de préparation Connect" -> if(locale=="en")"Connect preparation deadlines" else key
 "Objectif entre réception et commande prête. Les modifications concernent les nouvelles commandes." -> if(locale=="en")"Target from receipt to ready. Changes apply to new orders." else key
 "Activer les alertes de retard" -> if(locale=="en")"Enable overdue alerts" else key
 "Délai cible (minutes)" -> if(locale=="en")"Target time (minutes)" else key
 "Commande Connect en retard" -> if(locale=="en")"Overdue Connect order" else key
 "Commandes Connect en retard" -> if(locale=="en")"Overdue Connect orders" else key
 "En retard" -> if(locale=="en")"Overdue" else key
 "Précédent" -> if(locale=="en")"Previous" else key
 "Suivant" -> if(locale=="en")"Next" else key
 "Responsable préparation" -> if(locale=="en")"Preparation lead" else key
 "Moi" -> if(locale=="en")"Me" else key
 "Responsable non autorisé actuellement" -> if(locale=="en")"Preparation lead no longer authorized" else key
 "Affecter la préparation" -> if(locale=="en")"Assign preparation" else key
 "Retirer l’affectation" -> if(locale=="en")"Remove assignment" else key
 "Commande Connect attribuée" -> if(locale=="en")"Connect order assigned" else key
 "Stock ou prix à vérifier pour la commande Connect" -> if(locale=="en")"Check stock or price for Connect order" else key
 else -> key
}
