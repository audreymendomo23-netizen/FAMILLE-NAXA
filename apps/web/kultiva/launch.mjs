import {deliveredQuantity,lotHeld,lotAvailability} from './market.mjs';
// Initial structured, local-only business dossiers. No fake publication, payment, qualification or remote access.
export const launchDomains=[
  {"key":"staff","title":"Collaborateurs — registre local","tab":"farm","ids":[],"fields":[{"key":"f0","label":"Alias du collaborateur","type":"text"},{"key":"f1","label":"Fonction locale","type":"choice","values":["supervisor","field_worker","stock","finance","logistics","technician"]},{"key":"f2","label":"Date d’entrée","type":"date"},{"key":"f3","label":"Consentement","type":"yes"}]},
  {"key":"staffWork","title":"Affectations des collaborateurs","tab":"farm","ids":[],"fields":[{"key":"f0","label":"Collaborateur","type":"staff"},{"key":"f1","label":"Activité","type":"text"},{"key":"f2","label":"Date d’affectation","type":"date"},{"key":"f3","label":"Durée prévue (minutes)","type":"positive"},{"key":"f4","label":"Référence","type":"text"}]},
  {
    "key": "land",
    "title": "Foncier et sites",
    "tab": "farm",
    "ids": [
      "FARM-01",
      "COACH-03"
    ],
    "fields": [
      {
        "key": "f0",
        "label": "Parcelle",
        "type": "plot"
      },
      {
        "key": "f1",
        "label": "Statut",
        "type": "choice",
        "values": [
          "owned",
          "rent",
          "partner",
          "search"
        ]
      },
      {
        "key": "f2",
        "label": "Référence documentaire",
        "type": "text"
      },
      {
        "key": "f3",
        "label": "Date",
        "type": "date"
      }
    ]
  },
  {
    "key": "variety",
    "title": "Variétés et semences",
    "tab": "farm",
    "ids": [
      "FARM-02",
      "FARM-03",
      "FARM-05"
    ],
    "fields": [
      {
        "key": "f0",
        "label": "Culture",
        "type": "text"
      },
      {
        "key": "f1",
        "label": "Variété",
        "type": "text"
      },
      {
        "key": "f2",
        "label": "Fournisseur",
        "type": "text"
      },
      {
        "key": "f3",
        "label": "Lot",
        "type": "text"
      },
      {
        "key": "f4",
        "label": "Échéance",
        "type": "date"
      }
    ]
  },
  {
    "key": "rotation",
    "title": "Rotation et agroforesterie",
    "tab": "farm",
    "ids": [
      "FARM-08",
      "FARM-10"
    ],
    "fields": [
      {
        "key": "f0",
        "label": "Parcelle",
        "type": "plot"
      },
      {
        "key": "f1",
        "label": "Culture suivante",
        "type": "text"
      },
      {
        "key": "f2",
        "label": "Action",
        "type": "choice",
        "values": [
          "rotation",
          "compost",
          "agroforestry",
          "erosion"
        ]
      },
      {
        "key": "f3",
        "label": "Date",
        "type": "date"
      }
    ]
  },
  {
    "key": "animal",
    "title": "Individus et reproduction",
    "tab": "farm",
    "ids": [
      "ANI-01",
      "ANI-02"
    ],
    "fields": [
      {
        "key": "f0",
        "label": "Cheptel",
        "type": "herd"
      },
      {
        "key": "f1",
        "label": "Sujet",
        "type": "text"
      },
      {
        "key": "f2",
        "label": "Action",
        "type": "choice",
        "values": [
          "birth",
          "identification",
          "reproduction",
          "quarantine",
          "vaccination"
        ]
      },
      {
        "key": "f3",
        "label": "Date",
        "type": "date"
      },
      {
        "key": "f4",
        "label": "Référence",
        "type": "text"
      }
    ]
  },
  {
    "key": "animalProduct",
    "title": "Ponte et lait",
    "tab": "farm",
    "ids": [
      "ANI-03",
      "ANI-04"
    ],
    "fields": [
      {
        "key": "f0",
        "label": "Cheptel",
        "type": "herd"
      },
      {
        "key": "f1",
        "label": "Produit",
        "type": "choice",
        "values": [
          "eggs",
          "milk"
        ]
      },
      {
        "key": "f2",
        "label": "Quantité",
        "type": "positive"
      },
      {
        "key": "f3",
        "label": "Unité",
        "type": "choice",
        "values": [
          "piece",
          "ml"
        ]
      },
      {
        "key": "f4",
        "label": "Date",
        "type": "date"
      }
    ]
  },
  {
    "key": "fishing",
    "title": "Pêche et captures",
    "tab": "farm",
    "ids": [
      "AQUA-02"
    ],
    "fields": [
      {
        "key": "f0",
        "label": "Zone",
        "type": "text"
      },
      {
        "key": "f1",
        "label": "Espèce",
        "type": "text"
      },
      {
        "key": "f2",
        "label": "Capture (g)",
        "type": "positive"
      },
      {
        "key": "f3",
        "label": "Glace (g)",
        "type": "nonnegative"
      },
      {
        "key": "f4",
        "label": "Date",
        "type": "date"
      },
      {
        "key": "f5",
        "label": "Référence",
        "type": "text"
      }
    ]
  },
  {
    "key": "weather",
    "title": "Météo et observations",
    "tab": "farm",
    "ids": [
      "GEO-04",
      "GEO-06"
    ],
    "fields": [
      {
        "key": "f0",
        "label": "Date",
        "type": "date"
      },
      {
        "key": "f1",
        "label": "Source",
        "type": "choice",
        "values": [
          "manual",
          "nasa-power",
          "other"
        ]
      },
      {
        "key": "f2",
        "label": "Nature",
        "type": "choice",
        "values": [
          "observed",
          "historical",
          "forecast"
        ]
      },
      {
        "key": "f3",
        "label": "Pluie (mm)",
        "type": "nonnegative"
      },
      {
        "key": "f4",
        "label": "Température (dixièmes °C)",
        "type": "integer"
      },
      {
        "key": "f5",
        "label": "Référence",
        "type": "text"
      }
    ]
  },
  {
    "key": "soil",
    "title": "Sol et fertilité",
    "tab": "farm",
    "ids": [
      "GEO-05",
      "FARM-07"
    ],
    "fields": [
      {
        "key": "f0",
        "label": "Parcelle",
        "type": "plot"
      },
      {
        "key": "f1",
        "label": "Date",
        "type": "date"
      },
      {
        "key": "f2",
        "label": "Source",
        "type": "choice",
        "values": [
          "sample",
          "soilgrids",
          "manual"
        ]
      },
      {
        "key": "f3",
        "label": "pH (centièmes)",
        "type": "nonnegative"
      },
      {
        "key": "f4",
        "label": "Résolution (m)",
        "type": "positive"
      },
      {
        "key": "f5",
        "label": "Référence",
        "type": "text"
      }
    ]
  },
  {
    "key": "remote",
    "title": "Satellite et télédétection",
    "tab": "farm",
    "ids": [
      "GEO-02",
      "GEO-03",
      "BIO-04"
    ],
    "fields": [
      {
        "key": "f0",
        "label": "Parcelle",
        "type": "plot"
      },
      {
        "key": "f1",
        "label": "Date",
        "type": "date"
      },
      {
        "key": "f2",
        "label": "Source",
        "type": "choice",
        "values": [
          "sentinel-1",
          "sentinel-2",
          "manual"
        ]
      },
      {
        "key": "f3",
        "label": "Nuages (%)",
        "type": "nonnegative"
      },
      {
        "key": "f4",
        "label": "Indice",
        "type": "choice",
        "values": [
          "NDVI",
          "EVI",
          "NDWI"
        ]
      },
      {
        "key": "f5",
        "label": "Valeur (millièmes)",
        "type": "integer"
      },
      {
        "key": "f6",
        "label": "Référence",
        "type": "text"
      }
    ]
  },
  {
    "key": "sensor",
    "title": "Capteurs et télémétrie",
    "tab": "farm",
    "ids": [
      "GEO-08"
    ],
    "fields": [
      {
        "key": "f0",
        "label": "Parcelle",
        "type": "plot"
      },
      {
        "key": "f1",
        "label": "Capteur",
        "type": "text"
      },
      {
        "key": "f2",
        "label": "Mesure",
        "type": "choice",
        "values": [
          "temperature",
          "moisture",
          "water"
        ]
      },
      {
        "key": "f3",
        "label": "Valeur",
        "type": "integer"
      },
      {
        "key": "f4",
        "label": "Unité",
        "type": "choice",
        "values": [
          "deciC",
          "percent",
          "ml"
        ]
      },
      {
        "key": "f5",
        "label": "Date",
        "type": "date"
      },
      {
        "key": "f6",
        "label": "Référence calibration",
        "type": "text"
      }
    ]
  },
  {
    "key": "forecast",
    "title": "Prévisions et incertitude",
    "tab": "assistant",
    "ids": [
      "GEO-07",
      "MKT-10",
      "AI-05",
      "AI-06"
    ],
    "fields": [
      {
        "key": "f0",
        "label": "Cycle",
        "type": "cycle"
      },
      {
        "key": "f1",
        "label": "Objet",
        "type": "choice",
        "values": [
          "yield",
          "price",
          "demand"
        ]
      },
      {
        "key": "f2",
        "label": "Borne basse",
        "type": "nonnegative"
      },
      {
        "key": "f3",
        "label": "Hypothèse centrale",
        "type": "nonnegative"
      },
      {
        "key": "f4",
        "label": "Borne haute",
        "type": "nonnegative"
      },
      {
        "key": "f5",
        "label": "Unité",
        "type": "choice",
        "values": [
          "g",
          "XAF_per_kg",
          "g_demand"
        ]
      },
      {
        "key": "f6",
        "label": "Date",
        "type": "date"
      },
      {
        "key": "f7",
        "label": "Source et méthode",
        "type": "text"
      }
    ]
  },
  {
    "key": "demand",
    "title": "Besoins et appels d’offres",
    "tab": "market",
    "ids": [
      "MKT-01",
      "MKT-02",
      "MKT-08"
    ],
    "fields": [
      {
        "key": "f0",
        "label": "Produit",
        "type": "text"
      },
      {
        "key": "f1",
        "label": "Quantité (g)",
        "type": "positive"
      },
      {
        "key": "f2",
        "label": "Date souhaitée",
        "type": "date"
      },
      {
        "key": "f3",
        "label": "Lieu approximatif",
        "type": "text"
      },
      {
        "key": "f4",
        "label": "Acheteur (alias)",
        "type": "text"
      }
    ]
  },
  {
    "key": "quote",
    "title": "Devis et contre-offres",
    "tab": "market",
    "ids": [
      "MKT-03",
      "MKT-05"
    ],
    "fields": [
      {
        "key": "f0",
        "label": "Besoin",
        "type": "demand"
      },
      {
        "key": "f1",
        "label": "Quantité (g)",
        "type": "positive"
      },
      {
        "key": "f2",
        "label": "Prix FCFA/kg",
        "type": "positive"
      },
      {
        "key": "f3",
        "label": "Validité",
        "type": "date"
      },
      {
        "key": "f4",
        "label": "Référence",
        "type": "text"
      }
    ]
  },
  {
    "key": "prices",
    "title": "Observatoire des prix",
    "tab": "market",
    "ids": [
      "MKT-06"
    ],
    "fields": [
      {
        "key": "f0",
        "label": "Produit",
        "type": "text"
      },
      {
        "key": "f1",
        "label": "Prix FCFA/kg",
        "type": "positive"
      },
      {
        "key": "f2",
        "label": "Marché",
        "type": "text"
      },
      {
        "key": "f3",
        "label": "Date",
        "type": "date"
      },
      {
        "key": "f4",
        "label": "Source",
        "type": "text"
      }
    ]
  },
  {
    "key": "dispute",
    "title": "Litiges et médiation",
    "tab": "market",
    "ids": [
      "MKT-07",
      "EQP-02"
    ],
    "fields": [
      {
        "key": "f0",
        "label": "Commande",
        "type": "order"
      },
      {
        "key": "f1",
        "label": "Motif",
        "type": "text"
      },
      {
        "key": "f2",
        "label": "Date",
        "type": "date"
      },
      {
        "key": "f3",
        "label": "Référence",
        "type": "text"
      }
    ]
  },
  {
    "key": "export",
    "title": "Export et conformité",
    "tab": "market",
    "ids": [
      "MKT-09",
      "TRACE-04"
    ],
    "fields": [
      {
        "key": "f0",
        "label": "Lot",
        "type": "harvest"
      },
      {
        "key": "f1",
        "label": "Destination",
        "type": "text"
      },
      {
        "key": "f2",
        "label": "Incoterm",
        "type": "choice",
        "values": [
          "EXW",
          "FCA",
          "FOB",
          "CIF",
          "DAP",
          "DDP"
        ]
      },
      {
        "key": "f3",
        "label": "Devise",
        "type": "choice",
        "values": [
          "XAF",
          "EUR",
          "USD"
        ]
      },
      {
        "key": "f4",
        "label": "Référence documentaire",
        "type": "text"
      }
    ]
  },
  {
    "key": "transport",
    "title": "Collecte et transport",
    "tab": "market",
    "ids": [
      "LOG-01",
      "LOG-02"
    ],
    "fields": [
      {
        "key": "f0",
        "label": "Commande",
        "type": "order"
      },
      {
        "key": "f1",
        "label": "Transporteur (alias)",
        "type": "text"
      },
      {
        "key": "f2",
        "label": "Créneau",
        "type": "date"
      },
      {
        "key": "f3",
        "label": "Capacité (g)",
        "type": "positive"
      },
      {
        "key": "f4",
        "label": "Référence",
        "type": "text"
      }
    ]
  },
  {
    "key": "warehouse",
    "title": "Entrepôts et conservation",
    "tab": "farm",
    "ids": [
      "LOG-03"
    ],
    "fields": [
      {
        "key": "f0",
        "label": "Lot",
        "type": "harvest"
      },
      {
        "key": "f1",
        "label": "Entrepôt",
        "type": "text"
      },
      {
        "key": "f2",
        "label": "Date",
        "type": "date"
      },
      {
        "key": "f3",
        "label": "Quantité contrôlée (g)",
        "type": "positive"
      },
      {
        "key": "f4",
        "label": "Température (dixièmes °C)",
        "type": "integer"
      },
      {
        "key": "f5",
        "label": "Référence",
        "type": "text"
      }
    ]
  },
  {
    "key": "recall",
    "title": "Rappel et traçabilité",
    "tab": "market",
    "ids": [
      "TRACE-01",
      "TRACE-02",
      "TRACE-03"
    ],
    "fields": [
      {
        "key": "f0",
        "label": "Lot",
        "type": "harvest"
      },
      {
        "key": "f1",
        "label": "Motif",
        "type": "text"
      },
      {
        "key": "f2",
        "label": "Date",
        "type": "date"
      },
      {
        "key": "f3",
        "label": "Référence",
        "type": "text"
      }
    ]
  },
  {
    "key": "environment",
    "title": "Impact environnemental",
    "tab": "farm",
    "ids": [
      "ENV-01"
    ],
    "fields": [
      {
        "key": "f0",
        "label": "Date",
        "type": "date"
      },
      {
        "key": "f1",
        "label": "Indicateur",
        "type": "choice",
        "values": [
          "water_ml",
          "energy_wh",
          "waste_g"
        ]
      },
      {
        "key": "f2",
        "label": "Quantité",
        "type": "nonnegative"
      },
      {
        "key": "f3",
        "label": "Source",
        "type": "text"
      }
    ]
  },
  {
    "key": "journal",
    "title": "Finance et budget",
    "tab": "market",
    "ids": [
      "FIN-01",
      "FIN-02"
    ],
    "fields": [
      {
        "key": "f0",
        "label": "Date",
        "type": "date"
      },
      {
        "key": "f1",
        "label": "Nature",
        "type": "choice",
        "values": [
          "expense",
          "income",
          "receivable",
          "payable",
          "budget"
        ]
      },
      {
        "key": "f2",
        "label": "Montant FCFA",
        "type": "positive"
      },
      {
        "key": "f3",
        "label": "Référence",
        "type": "text"
      }
    ]
  },
  {
    "key": "payment",
    "title": "Intention de paiement",
    "tab": "market",
    "ids": [
      "FIN-03"
    ],
    "fields": [
      {
        "key": "f0",
        "label": "Commande",
        "type": "order"
      },
      {
        "key": "f1",
        "label": "Montant FCFA",
        "type": "positive"
      },
      {
        "key": "f2",
        "label": "Référence",
        "type": "text"
      },
      {
        "key": "f3",
        "label": "Date",
        "type": "date"
      }
    ]
  },
  {
    "key": "subscription",
    "title": "Abonnement et droits",
    "tab": "assistant",
    "ids": [
      "FIN-04"
    ],
    "fields": [
      {
        "key": "f0",
        "label": "Formule",
        "type": "choice",
        "values": [
          "access",
          "premium"
        ]
      },
      {
        "key": "f1",
        "label": "Durée",
        "type": "choice",
        "values": [
          "monthly",
          "annual"
        ]
      },
      {
        "key": "f2",
        "label": "Référence",
        "type": "text"
      },
      {
        "key": "f3",
        "label": "Date",
        "type": "date"
      }
    ]
  },
  {
    "key": "vote",
    "title": "Gouvernance coopérative",
    "tab": "farm",
    "ids": [
      "FIN-05",
      "FIN-06"
    ],
    "fields": [
      {
        "key": "f0",
        "label": "Coopérative",
        "type": "group"
      },
      {
        "key": "f1",
        "label": "Objet",
        "type": "text"
      },
      {
        "key": "f2",
        "label": "Membres éligibles",
        "type": "positive"
      },
      {
        "key": "f3",
        "label": "Quorum",
        "type": "positive"
      },
      {
        "key": "f4",
        "label": "Date",
        "type": "date"
      }
    ]
  },
  {
    "key": "purchase",
    "title": "Achats mutualisés",
    "tab": "farm",
    "ids": [
      "FIN-07"
    ],
    "fields": [
      {
        "key": "f0",
        "label": "Coopérative",
        "type": "group"
      },
      {
        "key": "f1",
        "label": "Produit",
        "type": "text"
      },
      {
        "key": "f2",
        "label": "Quantité (g)",
        "type": "positive"
      },
      {
        "key": "f3",
        "label": "Budget FCFA",
        "type": "positive"
      },
      {
        "key": "f4",
        "label": "Date",
        "type": "date"
      }
    ]
  },
  {
    "key": "funding",
    "title": "Financement et assurance",
    "tab": "market",
    "ids": [
      "FIN-08",
      "FIN-09"
    ],
    "fields": [
      {
        "key": "f0",
        "label": "Type",
        "type": "choice",
        "values": [
          "insurance",
          "credit"
        ]
      },
      {
        "key": "f1",
        "label": "Objet",
        "type": "text"
      },
      {
        "key": "f2",
        "label": "Montant FCFA",
        "type": "positive"
      },
      {
        "key": "f3",
        "label": "Organisme (alias)",
        "type": "text"
      },
      {
        "key": "f4",
        "label": "Date",
        "type": "date"
      }
    ]
  },
  {
    "key": "team",
    "title": "Équipes et sécurité du travail",
    "tab": "farm",
    "ids": [
      "JOB-02",
      "JOB-03"
    ],
    "fields": [
      {
        "key": "f0",
        "label": "Activité",
        "type": "text"
      },
      {
        "key": "f1",
        "label": "Membre (alias)",
        "type": "text"
      },
      {
        "key": "f2",
        "label": "Date",
        "type": "date"
      },
      {
        "key": "f3",
        "label": "Durée (minutes)",
        "type": "positive"
      },
      {
        "key": "f4",
        "label": "Consentement",
        "type": "yes"
      }
    ]
  },
  {
    "key": "service",
    "title": "Services et interventions",
    "tab": "assistant",
    "ids": [
      "SRV-01",
      "SRV-02",
      "EXP-04"
    ],
    "fields": [
      {
        "key": "f0",
        "label": "Spécialité",
        "type": "choice",
        "values": [
          "agronomy",
          "vet",
          "soil",
          "lab",
          "mechanics",
          "aqua"
        ]
      },
      {
        "key": "f1",
        "label": "Objet",
        "type": "text"
      },
      {
        "key": "f2",
        "label": "Date souhaitée",
        "type": "date"
      },
      {
        "key": "f3",
        "label": "Mode",
        "type": "choice",
        "values": [
          "onsite",
          "video",
          "phone"
        ]
      },
      {
        "key": "f4",
        "label": "Consentement",
        "type": "yes"
      }
    ]
  },
  {
    "key": "community",
    "title": "Communauté et modération",
    "tab": "assistant",
    "ids": [
      "COM-01"
    ],
    "fields": [
      {
        "key": "f0",
        "label": "Thème",
        "type": "text"
      },
      {
        "key": "f1",
        "label": "Publication fictive",
        "type": "text"
      },
      {
        "key": "f2",
        "label": "Date",
        "type": "date"
      }
    ]
  },
  {
    "key": "report",
    "title": "Signalement et recours",
    "tab": "assistant",
    "ids": [
      "COM-01"
    ],
    "fields": [
      {
        "key": "f0",
        "label": "Publication",
        "type": "community"
      },
      {
        "key": "f1",
        "label": "Motif",
        "type": "text"
      },
      {
        "key": "f2",
        "label": "Date",
        "type": "date"
      }
    ]
  },
  {
    "key": "model",
    "title": "Registre IA et corpus",
    "tab": "assistant",
    "ids": [
      "AI-01",
      "AI-02",
      "AI-08",
      "AI-09",
      "BIO-10"
    ],
    "fields": [
      {
        "key": "f0",
        "label": "Modèle ou corpus",
        "type": "text"
      },
      {
        "key": "f1",
        "label": "Version",
        "type": "text"
      },
      {
        "key": "f2",
        "label": "Source",
        "type": "text"
      },
      {
        "key": "f3",
        "label": "Licence",
        "type": "text"
      },
      {
        "key": "f4",
        "label": "Référence évaluation",
        "type": "text"
      }
    ]
  },
  {
    "key": "voice",
    "title": "Assistant vocal et Digital Human",
    "tab": "assistant",
    "ids": [
      "AI-03",
      "AI-07",
      "UX-04",
      "UX-07"
    ],
    "fields": [
      {
        "key": "f0",
        "label": "Intention",
        "type": "choice",
        "values": [
          "observation",
          "training",
          "task",
          "expert"
        ]
      },
      {
        "key": "f1",
        "label": "Transcription fictive",
        "type": "text"
      },
      {
        "key": "f2",
        "label": "Date",
        "type": "date"
      },
      {
        "key": "f3",
        "label": "Confirmation",
        "type": "yes"
      }
    ]
  },
  {
    "key": "profile",
    "title": "Profil et préférences",
    "tab": "assistant",
    "ids": [
      "UX-01",
      "UX-02",
      "UX-05",
      "SEC-02",
      "SEC-05"
    ],
    "fields": [
      {
        "key": "f0",
        "label": "Alias fictif",
        "type": "text"
      },
      {
        "key": "f1",
        "label": "Langue",
        "type": "choice",
        "values": [
          "fr",
          "en"
        ]
      },
      {
        "key": "f2",
        "label": "Structure",
        "type": "choice",
        "values": [
          "individual",
          "family",
          "employer",
          "multisite",
          "cooperative",
          "industry",
          "institution"
        ]
      },
      {
        "key": "f3",
        "label": "Consentement",
        "type": "yes"
      }
    ]
  },
  {
    "key": "landSearch",
    "title": "Recherche de terrain sans exploitation",
    "tab": "assistant",
    "ids": [
      "COACH-03",
      "COACH-04",
      "FARM-01"
    ],
    "fields": [
      {
        "key": "f0",
        "label": "Région",
        "type": "text"
      },
      {
        "key": "f1",
        "label": "Surface recherchée (m²)",
        "type": "positive"
      },
      {
        "key": "f2",
        "label": "Mode",
        "type": "choice",
        "values": [
          "rent",
          "buy",
          "partner"
        ]
      },
      {
        "key": "f3",
        "label": "Budget FCFA",
        "type": "nonnegative"
      },
      {
        "key": "f4",
        "label": "Référence de visite",
        "type": "text"
      }
    ]
  },
  {
    "key": "supplier",
    "title": "Fournisseurs et approvisionnement",
    "tab": "farm",
    "ids": [
      "FARM-05"
    ],
    "fields": [
      {
        "key": "f0",
        "label": "Fournisseur (alias)",
        "type": "text"
      },
      {
        "key": "f1",
        "label": "Produit",
        "type": "text"
      },
      {
        "key": "f2",
        "label": "Lot",
        "type": "text"
      },
      {
        "key": "f3",
        "label": "Date",
        "type": "date"
      },
      {
        "key": "f4",
        "label": "Référence",
        "type": "text"
      }
    ]
  },
  {
    "key": "harvestGrade",
    "title": "Qualité et pertes de récolte",
    "tab": "farm",
    "ids": [
      "FARM-06",
      "FACT-02"
    ],
    "fields": [
      {
        "key": "f0",
        "label": "Lot",
        "type": "harvest"
      },
      {
        "key": "f1",
        "label": "Grade",
        "type": "choice",
        "values": [
          "A",
          "B",
          "C",
          "rejected"
        ]
      },
      {
        "key": "f2",
        "label": "Quantité contrôlée (g)",
        "type": "positive"
      },
      {
        "key": "f3",
        "label": "Pertes (g)",
        "type": "nonnegative"
      },
      {
        "key": "f4",
        "label": "Référence",
        "type": "text"
      }
    ]
  },
  {
    "key": "assetCost",
    "title": "Carburant et amortissement",
    "tab": "farm",
    "ids": [
      "FARM-09",
      "EQP-01"
    ],
    "fields": [
      {
        "key": "f0",
        "label": "Équipement",
        "type": "equipment"
      },
      {
        "key": "f1",
        "label": "Date",
        "type": "date"
      },
      {
        "key": "f2",
        "label": "Carburant (ml)",
        "type": "nonnegative"
      },
      {
        "key": "f3",
        "label": "Coût FCFA",
        "type": "nonnegative"
      },
      {
        "key": "f4",
        "label": "Amortissement FCFA",
        "type": "nonnegative"
      },
      {
        "key": "f5",
        "label": "Référence",
        "type": "text"
      }
    ]
  },
  {
    "key": "animalCare",
    "title": "Traitement animal et délai d’attente déclaré",
    "tab": "farm",
    "ids": [
      "ANI-01",
      "ANI-02"
    ],
    "fields": [
      {
        "key": "f0",
        "label": "Cheptel",
        "type": "herd"
      },
      {
        "key": "f1",
        "label": "Sujet",
        "type": "text"
      },
      {
        "key": "f2",
        "label": "Référence vétérinaire",
        "type": "text"
      },
      {
        "key": "f3",
        "label": "Date",
        "type": "date"
      },
      {
        "key": "f4",
        "label": "Fin du délai déclaré",
        "type": "date"
      }
    ]
  },
  {
    "key": "pondWater",
    "title": "Mesures de qualité d’eau",
    "tab": "farm",
    "ids": [
      "AQUA-01"
    ],
    "fields": [
      {
        "key": "f0",
        "label": "Cycle piscicole",
        "type": "fishCycle"
      },
      {
        "key": "f1",
        "label": "Date",
        "type": "date"
      },
      {
        "key": "f2",
        "label": "pH (centièmes)",
        "type": "nonnegative"
      },
      {
        "key": "f3",
        "label": "Température (dixièmes °C)",
        "type": "integer"
      },
      {
        "key": "f4",
        "label": "Oxygène (mg/L millièmes)",
        "type": "nonnegative"
      },
      {
        "key": "f5",
        "label": "Référence",
        "type": "text"
      }
    ]
  },
  {
    "key": "focus",
    "title": "Foyers sanitaires et prévention",
    "tab": "farm",
    "ids": [
      "BIO-03",
      "BIO-09",
      "BIO-15"
    ],
    "fields": [
      {
        "key": "f0",
        "label": "Dossier sanitaire",
        "type": "case"
      },
      {
        "key": "f1",
        "label": "Date",
        "type": "date"
      },
      {
        "key": "f2",
        "label": "Zone approximative",
        "type": "text"
      },
      {
        "key": "f3",
        "label": "Nombre de sujets",
        "type": "positive"
      },
      {
        "key": "f4",
        "label": "Consentement",
        "type": "yes"
      }
    ]
  },
  {
    "key": "traceLabel",
    "title": "Étiquette et identifiant de lot",
    "tab": "market",
    "ids": [
      "TRACE-01",
      "TRACE-02"
    ],
    "fields": [
      {
        "key": "f0",
        "label": "Lot",
        "type": "harvest"
      },
      {
        "key": "f1",
        "label": "Référence étiquette",
        "type": "text"
      },
      {
        "key": "f2",
        "label": "Date",
        "type": "date"
      }
    ]
  },
  {
    "key": "partialDelivery",
    "title": "Livraison partielle et substitution",
    "tab": "market",
    "ids": [
      "MKT-05",
      "LOG-01"
    ],
    "fields": [
      {
        "key": "f0",
        "label": "Commande",
        "type": "order"
      },
      {
        "key": "f1",
        "label": "Quantité déclarée (g)",
        "type": "positive"
      },
      {
        "key": "f2",
        "label": "Type",
        "type": "choice",
        "values": [
          "partial",
          "substitution"
        ]
      },
      {
        "key": "f3",
        "label": "Référence",
        "type": "text"
      },
      {
        "key": "f4",
        "label": "Date",
        "type": "date"
      }
    ]
  },
  {
    "key": "ballot",
    "title": "Bulletin coopératif local",
    "tab": "farm",
    "ids": [
      "FIN-05"
    ],
    "fields": [
      {
        "key": "f0",
        "label": "Scrutin",
        "type": "vote"
      },
      {
        "key": "f1",
        "label": "Membre",
        "type": "member"
      },
      {
        "key": "f2",
        "label": "Choix",
        "type": "choice",
        "values": [
          "yes",
          "no",
          "abstain"
        ]
      },
      {
        "key": "f3",
        "label": "Date",
        "type": "date"
      }
    ]
  },
  {
    "key": "assessment",
    "title": "Évaluation et mentorat",
    "tab": "assistant",
    "ids": [
      "ACA-02",
      "ACA-03",
      "ACA-12"
    ],
    "fields": [
      {
        "key": "f0",
        "label": "Module",
        "type": "text"
      },
      {
        "key": "f1",
        "label": "Score (%)",
        "type": "nonnegative"
      },
      {
        "key": "f2",
        "label": "Mentor (alias)",
        "type": "text"
      },
      {
        "key": "f3",
        "label": "Référence",
        "type": "text"
      },
      {
        "key": "f4",
        "label": "Date",
        "type": "date"
      }
    ]
  },
  {
    "key": "matching",
    "title": "Préférences de mise en relation",
    "tab": "assistant",
    "ids": [
      "JOB-03",
      "EXP-01",
      "EXP-03"
    ],
    "fields": [
      {
        "key": "f0",
        "label": "Compétence",
        "type": "text"
      },
      {
        "key": "f1",
        "label": "Localité",
        "type": "text"
      },
      {
        "key": "f2",
        "label": "Disponibilité",
        "type": "date"
      },
      {
        "key": "f3",
        "label": "Consentement",
        "type": "yes"
      }
    ]
  },
  {
    "key": "intervention",
    "title": "Compte rendu d’intervention",
    "tab": "assistant",
    "ids": [
      "SRV-01",
      "EXP-05",
      "EXP-07",
      "EXP-10",
      "EXP-11"
    ],
    "fields": [
      {
        "key": "f0",
        "label": "Demande",
        "type": "service"
      },
      {
        "key": "f1",
        "label": "Date",
        "type": "date"
      },
      {
        "key": "f2",
        "label": "Compte rendu",
        "type": "text"
      },
      {
        "key": "f3",
        "label": "Référence",
        "type": "text"
      }
    ]
  },
  {
    "key": "notification",
    "title": "Préférences d’alerte et contact",
    "tab": "assistant",
    "ids": [
      "UX-07",
      "EXP-08"
    ],
    "fields": [
      {
        "key": "f0",
        "label": "Canal",
        "type": "choice",
        "values": [
          "in_app",
          "email",
          "push"
        ]
      },
      {
        "key": "f1",
        "label": "Objet",
        "type": "choice",
        "values": [
          "care",
          "task",
          "expert",
          "weather"
        ]
      },
      {
        "key": "f2",
        "label": "Consentement",
        "type": "yes"
      },
      {
        "key": "f3",
        "label": "Date",
        "type": "date"
      }
    ]
  },
  {
    "key": "privacy",
    "title": "Export et effacement — demande locale",
    "tab": "assistant",
    "ids": [
      "SEC-03",
      "SEC-05",
      "EXP-09"
    ],
    "fields": [
      {
        "key": "f0",
        "label": "Action",
        "type": "choice",
        "values": [
          "export",
          "erase",
          "restrict"
        ]
      },
      {
        "key": "f1",
        "label": "Motif",
        "type": "text"
      },
      {
        "key": "f2",
        "label": "Confirmation",
        "type": "yes"
      },
      {
        "key": "f3",
        "label": "Date",
        "type": "date"
      }
    ]
  }
];
const id=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(x);
const label=x=>typeof x==='string'&&x.trim().length>0&&x.trim().length<=500;
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const canon=x=>Array.isArray(x)?x.map(canon):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canon(x[k])])):x;
const reject=reason=>({ok:false,reason});
export const dossiers=s=>s.launchDossiers??[];
export function candidates(s,farmId,type){
 const key={plot:'plots',cycle:'cycles',herd:'herds',group:'groups',order:'orders',harvest:'events',equipment:'equipment',fishCycle:'fishCycles',case:'cases',member:'members'}[type];
 if(key)return (s[key]??[]).filter(x=>x.farmId===farmId&&(type!=='harvest'||x.type==='harvest'));
 return dossiers(s).filter(x=>x.farmId===farmId&&x.domain===type&&x.status!=='cancelled');
}
function validateField(s,farmId,f,v){
 switch(f.type){
 case 'text':return label(v);
 case 'date':return day(v);
 case 'choice':return f.values.includes(v);
 case 'yes':return v===true;
 case 'positive':return Number.isSafeInteger(v)&&v>0;
 case 'nonnegative':return Number.isSafeInteger(v)&&v>=0;
 case 'integer':return Number.isSafeInteger(v);
 default:return id(v)&&candidates(s,farmId,f.type).some(x=>x.id===v);
 }
}
// A route is local scheduling only. Coordinates are private declarations, not verified GPS.
const routePos=n=>Number.isSafeInteger(n)&&n>0;
const routeLabel=x=>label(x)&&x.trim().length<=120;
const routeActive=r=>['planned','started'].includes(r.status);
const routeSourceReady=(s,stop)=>(lotAvailability(s,stop.sourceFarmId,stop.lotId)?.availableG??0)>=stop.quantityG;
export function routePlannedG(r){return r.stops.reduce((n,x)=>n+BigInt(x.quantityG),0n)}
// Deterministic nearest neighbour in coordinate space, not a road itinerary.
export function suggestedStopOrder(stops){
 if(stops.length<2)return stops.slice();
 const pending=stops.slice(1),out=[stops[0]];
 const score=(a,b)=>{const dy=BigInt(a.latitudeE6-b.latitudeE6),raw=Math.abs(a.longitudeE6-b.longitudeE6),dx=BigInt(Math.min(raw,360000000-raw));return dx*dx+dy*dy};
 while(pending.length){let best=0;for(let i=1;i<pending.length;i++)if(score(out.at(-1),pending[i])<score(out.at(-1),pending[best]))best=i;out.push(pending.splice(best,1)[0]);}return out;
}
export function routeReceiptRemaining(r,stop){return (r.history.find(x=>x.type==='handover'&&x.stopId===stop.id)?.quantityG??0)-r.history.filter(x=>x.type==='receipt'&&x.stopId===stop.id).reduce((n,x)=>n+x.quantityG,0)}
function applyCollectionRoute(s,c,p){
 const rows=s.collectionRoutes??[],r=rows.find(x=>x.farmId===c.farmId&&x.id===c.entityId);
 if(!s.farms.some(x=>x.id===c.farmId)||!day(p.date)||!routeLabel(p.reference)||p.confirm!==true)return reject('INVALID_ROUTE');
 let next,storage=s.foodStorage;
 if(c.kind==='launch.routeCreate'){
  if(c.expectedVersion!==0||rows.some(x=>x.id===c.entityId)||!routeLabel(p.carrier)||!day(p.plannedDate)||p.plannedDate<p.date||!routePos(p.capacityG))return reject('INVALID_ROUTE');
  next=[...rows,{id:c.entityId,farmId:c.farmId,carrier:p.carrier.trim(),capacityG:p.capacityG,plannedDate:p.plannedDate,date:p.date,lastDate:p.date,reference:p.reference.trim(),status:'planned',version:1,stops:[],history:[]}];
 }else{
  if(!r||r.version!==c.expectedVersion||!Number.isSafeInteger(r.version+1)||p.date<r.lastDate||r.reference.toUpperCase()===p.reference.trim().toUpperCase()||r.history.some(x=>x.reference.toUpperCase()===p.reference.trim().toUpperCase()))return reject('ROUTE_VERSION_OR_DATE');
  let stops=r.stops,status=r.status,entry;
  if(c.kind==='launch.routeAddStop'){
   if(status!=='planned'||stops.length>=50||!id(p.sourceFarmId)||!id(p.lotId)||!s.farms.some(x=>x.id===p.sourceFarmId)||!routePos(p.quantityG)||!routeLabel(p.consentReference)||p.consent!==true||!['manual','gps_declared','device_position'].includes(p.source)||p.source==='device_position'&&(!routePos(p.accuracyM)||p.accuracyM>100000)||!Number.isSafeInteger(p.latitudeE6)||Math.abs(p.latitudeE6)>90000000||!Number.isSafeInteger(p.longitudeE6)||Math.abs(p.longitudeE6)>180000000||routePlannedG(r)+BigInt(p.quantityG)>BigInt(r.capacityG))return reject('INVALID_STOP');
   const stop={id:c.id,sourceFarmId:p.sourceFarmId,lotId:p.lotId,quantityG:p.quantityG,latitudeE6:p.latitudeE6,longitudeE6:p.longitudeE6,source:p.source,consentReference:p.consentReference.trim(),status:'planned',...(p.source==='device_position'?{accuracyM:p.accuracyM}:{})};
   const harvest=s.events.find(x=>x.id===stop.lotId&&x.farmId===stop.sourceFarmId&&x.type==='harvest'&&x.unit==='g');
   if(!harvest||harvest.date>r.plannedDate||!routeSourceReady(s,stop)||rows.some(t=>routeActive(t)&&t.stops.some(x=>x.sourceFarmId===stop.sourceFarmId&&x.lotId===stop.lotId)))return reject('STOP_SOURCE_UNAVAILABLE');
   stops=[...stops,stop];entry={type:'add_stop',stopId:stop.id};
  }else if(c.kind==='launch.routeOptimize'){
   if(status!=='planned'||stops.length<3)return reject('INVALID_ROUTE_OPTIMIZE');
   const ordered=suggestedStopOrder(stops);if(ordered.every((x,i)=>x.id===stops[i].id))return reject('UNCHANGED_ORDER');
   stops=ordered;entry={type:'reorder',stopIds:ordered.map(x=>x.id),method:'coordinate_nearest_neighbour'};
  }else if(c.kind==='launch.routePickup'){
   const stop=stops.find(x=>x.id===p.stopId);
   if(status!=='started'||!stop||stop.status!=='visited'||stop.collectedG!==undefined||!routePos(p.quantityG)||p.quantityG>stop.quantityG||!routeLabel(p.handoverBy)||!routeLabel(p.custodian)||(lotAvailability(s,stop.sourceFarmId,stop.lotId)?.availableG??0)<p.quantityG)return reject('INVALID_PICKUP');
   stops=stops.map(x=>x.id===stop.id?{...x,collectedG:p.quantityG,custody:'in_transit'}:x);
   entry={type:'pickup',stopId:stop.id,quantityG:p.quantityG,handoverBy:p.handoverBy.trim(),custodian:p.custodian.trim()};
  }else if(c.kind==='launch.routeQuarantine'){
   const stop=stops.find(x=>x.id===p.stopId);
   if(status!=='started'||!stop||stop.custody!=='in_transit'||!routeLabel(p.reason))return reject('INVALID_TRANSIT_HOLD');
   stops=stops.map(x=>x.id===stop.id?{...x,custody:'quarantined_transit'}:x);
   entry={type:'quarantine',stopId:stop.id,reason:p.reason.trim()};
  }else if(['launch.routeReturn','launch.routeReceive'].includes(c.kind)){
   const stop=stops.find(x=>x.id===p.stopId),returning=c.kind==='launch.routeReturn';
   if(!stop||!routePos(stop.collectedG)||!routePos(p.quantityG)||!routeLabel(p.recipient)||!routeLabel(p.reason))return reject('INVALID_CUSTODY_RECEIPT');
   const hand=r.history.find(x=>x.type==='handover'&&x.stopId===stop.id);
   const remaining=returning?stop.collectedG-(stop.returnedG??0):routeReceiptRemaining(r,stop),q=p.quantityG;
   if(q>remaining)return reject('CUSTODY_QUANTITY');
   const targetFarm=returning?stop.sourceFarmId:p.destinationFarmId;
   if(!returning&&r.history.some(x=>x.type==='receipt'&&x.stopId===stop.id&&x.destinationFarmId!==targetFarm))return reject('RECEIPT_DESTINATION_CHANGED');
   if(returning?status!=='started'||!['in_transit','quarantined_transit'].includes(stop.custody):!['started','closed'].includes(status)||stop.custody!=='handed_over_declared'||!hand||hand.recipient!==p.recipient.trim())return reject('INVALID_CUSTODY_STATE');
   const w=(s.foodWarehouses??[]).find(x=>x.farmId===targetFarm&&x.id===p.warehouseId);
   const existing=s.foodStorage??[];
   if(!w||!s.farms.some(x=>x.id===targetFarm)||p.date<w.date||existing.some(x=>x.id===c.id||x.farmId===targetFarm&&(x.lastDate>p.date||x.reference.toUpperCase()===p.reference.trim().toUpperCase()||x.history.some(h=>h.reference.toUpperCase()===p.reference.trim().toUpperCase()))))return reject('INVALID_RECEIVING_WAREHOUSE');
   const occupied=existing.filter(x=>x.farmId===targetFarm&&x.location.trim().toUpperCase()===w.name.trim().toUpperCase()).reduce((n,x)=>n+BigInt(x.remainingG),0n);
   if(occupied+BigInt(q)>BigInt(w.capacityG))return reject('RECEIVING_CAPACITY');
   const quarantine=(!returning||stop.custody==='quarantined_transit'||lotHeld(s,stop.sourceFarmId,stop.lotId));
   storage=[...existing,{id:c.id,farmId:targetFarm,sourceKind:returning?'harvest':'collection',sourceId:returning?stop.lotId:stop.id,location:w.name,initialG:q,remainingG:q,date:p.date,lastDate:p.date,reference:p.reference.trim(),version:1,history:[],originFarmId:stop.sourceFarmId,originLotId:stop.lotId,collectionRouteId:r.id,collectionStopId:stop.id,quarantine}];
   stops=stops.map(x=>x.id===stop.id?{...x,custody:q===remaining?(returning?'returned_declared':'received_declared'):stop.custody,...(returning?{returnedG:(stop.returnedG??0)+q}:{}),receiptStorageId:c.id}:x);
   entry={type:returning?'return':'receipt',stopId:stop.id,quantityG:q,recipient:p.recipient.trim(),reason:p.reason.trim(),destinationFarmId:targetFarm,warehouseId:w.id,storageId:c.id};
  }else if(c.kind==='launch.routeHandover'){
   const stop=stops.find(x=>x.id===p.stopId);
   if(status!=='started'||!stop||stop.custody!=='in_transit'||!routeLabel(p.recipient)||p.quantityG!==stop.collectedG-(stop.returnedG??0)||!routePos(p.quantityG)||lotHeld(s,stop.sourceFarmId,stop.lotId))return reject('INVALID_HANDOVER');
   stops=stops.map(x=>x.id===stop.id?{...x,custody:'handed_over_declared'}:x);entry={type:'handover',stopId:stop.id,quantityG:p.quantityG,recipient:p.recipient.trim()};
  }else if(c.kind==='launch.routeStep'){
   if(p.to==='started'&&status==='planned'&&stops.length>0&&p.date>=r.plannedDate&&stops.every(x=>routeSourceReady(s,x)))status='started';
   else if(p.to==='cancelled'&&status==='planned')status='cancelled';
   else if(p.to==='closed'&&status==='started'&&stops.every(x=>x.status!=='planned'&&!['in_transit','quarantined_transit'].includes(x.custody)))status='closed';
   else return reject('INVALID_ROUTE_TRANSITION');
   entry={type:'route_step',status};
  }else if(c.kind==='launch.routeVisit'){
   const stop=stops.find(x=>x.status==='planned');
   if(status!=='started'||!stop||stop.id!==p.stopId||!['visited','skipped'].includes(p.to)||p.to==='visited'&&!routeSourceReady(s,stop)||p.to==='skipped'&&!routeLabel(p.reason))return reject('INVALID_STOP_VISIT');
   stops=stops.map(x=>x.id===stop.id?{...x,status:p.to}:x);entry={type:'stop_step',stopId:stop.id,status:p.to,...(p.to==='skipped'?{reason:p.reason.trim()}:{})};
  }else return reject('UNKNOWN_ROUTE_KIND');
  next=rows.map(x=>x.id===r.id?{...x,status,stops,lastDate:p.date,version:x.version+1,history:[...r.history,{...entry,date:p.date,reference:p.reference.trim()}]}:x);
 }
 return {ok:true,state:{...s,collectionRoutes:next,...(storage!==s.foodStorage?{foodStorage:storage}:{}),outbox:[...s.outbox,{id:c.id,command:JSON.parse(JSON.stringify(c)),state:'local_only'}]}};
}
export function applyLaunch(s,c){
 if(!s||s.schema!==1||!c||!['id','farmId','entityId'].every(k=>id(c[k]))||!Number.isSafeInteger(c.expectedVersion)||c.expectedVersion<0)return reject('INVALID_COMMAND');
 const old=s.outbox.find(e=>e.id===c.id);if(old)return JSON.stringify(canon(old.command))===JSON.stringify(canon(c))?{ok:true,state:s,duplicate:true}:reject('EVENT_ID_COLLISION');
 const p=c.payload??{};if(['launch.routeCreate','launch.routeAddStop','launch.routeStep','launch.routeVisit','launch.routeOptimize','launch.routePickup','launch.routeHandover','launch.routeQuarantine','launch.routeReturn','launch.routeReceive'].includes(c.kind))return applyCollectionRoute(s,c,p);
 const rows=dossiers(s),d=launchDomains.find(x=>x.key===p.domain);
 if(!d||!(['profile','landSearch','notification','privacy'].includes(d.key)?c.farmId==='personal':s.farms.some(x=>x.id===c.farmId)))return reject('INVALID_SCOPE');
 let next;
 if(c.kind==='launch.create'){
  if(c.expectedVersion!==0||rows.some(x=>x.id===c.entityId)||!p.fields||Object.keys(p.fields).length!==d.fields.length||!d.fields.every(f=>validateField(s,c.farmId,f,p.fields[f.key])))return reject('INVALID_FIELDS');
  const v=p.fields;
  if(d.key==='staff'&&rows.some(x=>x.farmId===c.farmId&&x.domain==='staff'&&x.status!=='cancelled'&&x.fields.f0.toLowerCase()===v.f0.trim().toLowerCase()))return reject('DUPLICATE_STAFF');
  if(d.key==='staffWork'){if((s.workAssignments??[]).some(x=>x.farmId===c.farmId&&x.staffId===v.f0&&x.date===v.f2&&x.status!=='cancelled'))return reject('STRUCTURED_ASSIGNMENT_EXISTS');const m=candidates(s,c.farmId,'staff').find(x=>x.id===v.f0);if(!m||m.status!=='reviewed_local'||m.staffStatus==='suspended'||v.f2<m.fields.f2||m.staffStatusDate&&v.f2<m.staffStatusDate||v.f3>1440||rows.some(x=>x.farmId===c.farmId&&x.domain==='staffWork'&&x.status!=='cancelled'&&x.fields.f4.toLowerCase()===v.f4.trim().toLowerCase()))return reject('INVALID_STAFF_ASSIGNMENT');}
  if(d.key==='animalProduct'&&(v.f1==='eggs'?v.f3!=='piece':v.f3!=='ml'))return reject('UNIT_MISMATCH');
  if(d.key==='soil'&&v.f3>1400||d.key==='remote'&&(v.f3>100||Math.abs(v.f5)>1000)||d.key==='vote'&&v.f3>v.f2||d.key==='forecast'&&(v.f1==='yield'&&v.f5!=='g'||v.f1==='price'&&v.f5!=='XAF_per_kg'||v.f1==='demand'&&v.f5!=='g_demand'||v.f2>v.f3||v.f3>v.f4)||d.key==='sensor'&&(v.f2==='temperature'&&v.f4!=='deciC'||v.f2==='moisture'&&(v.f4!=='percent'||v.f3<0||v.f3>100)||v.f2==='water'&&(v.f4!=='ml'||v.f3<0)))return reject('INVALID_RANGE');
  if(d.key==='quote'){const demand=candidates(s,c.farmId,'demand').find(x=>x.id===v.f0);if(v.f1>demand.fields.f1||BigInt(v.f1)*BigInt(v.f2)%1000n!==0n||BigInt(v.f1)*BigInt(v.f2)/1000n>BigInt(Number.MAX_SAFE_INTEGER))return reject('INVALID_QUOTE')}
  if(d.key==='payment'||d.key==='transport'){const order=candidates(s,c.farmId,'order').find(x=>x.id===v.f0);if(order.state==='cancelled'||d.key==='payment'&&v.f1!==order.totalXaf||d.key==='transport'&&(v.f3<order.quantityG-deliveredQuantity(order)||lotHeld(s,c.farmId,order.lotId)))return reject('ORDER_MISMATCH')}
  if(d.key==='warehouse'){const lot=candidates(s,c.farmId,'harvest').find(x=>x.id===v.f0);if(v.f3>lot.quantity||lotHeld(s,c.farmId,lot.id))return reject('QUANTITY_EXCEEDS_LOT_OR_HELD')}
  if(d.key==='journal'||d.key==='payment'){const ref=(d.key==='journal'?v.f3:v.f2).trim().toLowerCase();if(rows.some(x=>x.farmId===c.farmId&&x.domain===d.key&&x.fields[d.key==='journal'?'f3':'f2'].trim().toLowerCase()===ref&&x.status!=='cancelled'))return reject('DUPLICATE_REFERENCE')}
  if(d.key==='harvestGrade'){const lot=candidates(s,c.farmId,'harvest').find(x=>x.id===v.f0);if(v.f2>lot.quantity||v.f3>v.f2)return reject('INVALID_GRADE')}
  if(d.key==='animalCare'&&v.f4<v.f3||d.key==='pondWater'&&v.f2>1400||d.key==='assessment'&&v.f1>100)return reject('INVALID_RANGE');
  if(d.key==='partialDelivery'){const order=candidates(s,c.farmId,'order').find(x=>x.id===v.f0);if(order.state==='cancelled'||v.f1>order.quantityG)return reject('ORDER_MISMATCH')}
  if(d.key==='ballot'){const vote=candidates(s,c.farmId,'vote').find(x=>x.id===v.f0),member=candidates(s,c.farmId,'member').find(x=>x.id===v.f1);if(vote.closedLocal===true||rows.filter(x=>x.domain==='ballot'&&x.farmId===c.farmId&&x.fields.f0===v.f0&&x.status!=='cancelled').length>=vote.fields.f2||v.f3<vote.fields.f4||member.groupId!==vote.fields.f0||member.status!=='active'||rows.some(x=>x.domain==='ballot'&&x.farmId===c.farmId&&x.fields.f0===v.f0&&x.fields.f1===v.f1&&x.status!=='cancelled'))return reject('INVALID_BALLOT')}
  if(d.key==='traceLabel'&&rows.some(x=>x.domain==='traceLabel'&&x.farmId===c.farmId&&x.fields.f1===v.f1&&x.status!=='cancelled'))return reject('DUPLICATE_LABEL');
  next=[...rows,{id:c.entityId,farmId:c.farmId,domain:d.key,fields:Object.fromEntries(d.fields.map(f=>[f.key,typeof v[f.key]==='string'?v[f.key].trim():v[f.key]])),status:'draft_local',version:1,verified:false,externalEffect:false}];
 }else if(c.kind==='launch.transition'){
  const x=rows.find(x=>x.id===c.entityId&&x.farmId===c.farmId&&x.domain===d.key);
  if(x?.domain==='vote'&&x.closedLocal)return reject('VOTE_CLOSED');
  if(x?.domain==='ballot'&&rows.some(v=>v.domain==='vote'&&v.id===x.fields.f0&&v.farmId===c.farmId&&v.closedLocal))return reject('VOTE_CLOSED');
  if(!x||x.version!==c.expectedVersion||!label(p.reference)||!['reviewed_local','cancelled'].includes(p.to)||x.status!=='draft_local')return reject('INVALID_TRANSITION');
  if(d.key==='warehouse'&&p.to==='reviewed_local'&&lotHeld(s,c.farmId,x.fields.f0))return reject('WAREHOUSE_LOT_HELD');
  next=rows.map(y=>y.id===x.id?{...y,status:p.to,reference:p.reference.trim(),version:y.version+1}:y);
 }else if(c.kind==='launch.decide'){
  const x=rows.find(x=>x.id===c.entityId&&x.farmId===c.farmId&&x.domain===d.key);
  if(!x||x.version!==c.expectedVersion||x.status!=='reviewed_local'||x.decision||!label(p.reference)||!day(p.date)||p.confirm!==true)return reject('INVALID_DECISION');
  const v=x.fields,scoped=(k)=>rows.filter(y=>y.domain===k&&y.farmId===c.farmId&&y.status!=='cancelled');
  let decision,details={};
  if(d.key==='quote'&&p.action==='accept_quote'){
   const demand=scoped('demand').find(y=>y.id===v.f0),used=scoped('quote').filter(y=>y.fields.f0===v.f0&&y.decision==='accepted_local').reduce((a,y)=>a+BigInt(y.fields.f1),0n);
   if(!demand||demand.status!=='reviewed_local'||p.date>v.f3||p.date>demand.fields.f2||used+BigInt(v.f1)>BigInt(demand.fields.f1))return reject('DEMAND_OR_VALIDITY');
   decision='accepted_local';details={totalXaf:(BigInt(v.f1)*BigInt(v.f2)/1000n).toString(),contractCreated:false};
  }else if(d.key==='purchase'&&p.action==='approve_purchase'){
   if(!candidates(s,c.farmId,'group').some(g=>g.id===v.f0)||p.date<v.f4)return reject('INVALID_PURCHASE');
   decision='approved_local';details={stockReceived:false,paid:false};
  }else if(d.key==='community'&&p.action==='hide_publication'){
   if(!scoped('report').some(r=>r.fields.f0===x.id&&r.status==='reviewed_local'&&r.fields.f2<=p.date))return reject('REPORT_REVIEW_REQUIRED');
   decision='hidden_local';details={publishedExternally:false};
  }else if(d.key==='service'&&p.action==='complete_service'){
   if(!scoped('intervention').some(r=>r.fields.f0===x.id&&r.status==='reviewed_local'&&r.fields.f1<=p.date))return reject('INTERVENTION_REVIEW_REQUIRED');
   decision='completed_local';details={paid:false,remoteConfirmed:false};
  }else if(d.key==='landSearch'&&p.action==='shortlist_land'){
   decision='shortlisted_local';details={titleVerified:false,acquired:false};
  }else if(d.key==='staffWork'&&p.action==='complete_staff_work'){
   const member=scoped('staff').find(y=>y.id===v.f0);if(!member||member.status!=='reviewed_local'||member.staffStatus==='suspended'||p.date<v.f2)return reject('INVALID_STAFF_COMPLETION');
   decision='completed_local';details={payrollPosted:false,remoteConfirmed:false};
  }else if(d.key==='journal'&&p.action==='lock_journal'){
   if(p.date<v.f0)return reject('INVALID_DATE');
   decision='locked_declaration';details={posted:false,verified:false};
  }else return reject('UNSUPPORTED_DECISION');
  next=rows.map(y=>y.id===x.id?{...y,decision,decisionDetails:details,decisionDate:p.date,decisionReference:p.reference.trim(),version:y.version+1}:y);
 }else if(c.kind==='launch.staffStatus'){
  const x=rows.find(y=>y.id===c.entityId&&y.farmId===c.farmId&&y.domain==='staff');
  if(d.key!=='staff'||!x||x.version!==c.expectedVersion||x.status!=='reviewed_local'||!['active','suspended'].includes(p.to)||(x.staffStatus??'active')===p.to||!day(p.date)||p.date<x.fields.f2||x.staffStatusDate&&p.date<x.staffStatusDate||!label(p.reference)||p.confirm!==true)return reject('INVALID_STAFF_STATUS');
  if((s.attendance??[]).some(y=>y.farmId===c.farmId&&y.staffId===x.id&&y.date>p.date))return reject('ATTENDANCE_AFTER_STATUS_DATE');
  if(p.to==='suspended'&&(s.workAssignments??[]).some(y=>y.farmId===c.farmId&&y.staffId===x.id&&y.status==='planned'))return reject('ACTIVE_ASSIGNMENT');
  if(p.to==='suspended'&&rows.some(y=>y.farmId===c.farmId&&y.domain==='staffWork'&&y.fields.f0===x.id&&y.status!=='cancelled'&&!y.decision&&y.fields.f2>=p.date))return reject('ACTIVE_ASSIGNMENT');
  next=rows.map(y=>y.id===x.id?{...y,staffStatus:p.to,staffStatusDate:p.date,staffStatusReference:p.reference.trim(),version:y.version+1}:y);
 }else if(c.kind==='launch.transportReassign'){
  const x=rows.find(y=>y.id===c.entityId&&y.farmId===c.farmId&&y.domain==='transport');
  const o=x&&candidates(s,c.farmId,'order').find(y=>y.id===x.fields.f0);
  if(d.key!=='transport'||!x||!o||x.status!=='reviewed_local'||(x.transportStatus??'planned')!=='planned'||x.version!==c.expectedVersion||!Number.isSafeInteger(x.version+1)||!['reserved','partial'].includes(o.state)||lotHeld(s,c.farmId,o.lotId)||!day(p.date)||!day(p.plannedDate)||p.plannedDate<p.date||!label(p.carrier)||!label(p.reference)||p.confirm!==true||!Number.isSafeInteger(p.capacityG)||p.capacityG<=0||p.capacityG<o.quantityG-deliveredQuantity(o)||(x.reassignments??[]).some(y=>y.date>p.date||y.reference.toLowerCase()===p.reference.trim().toLowerCase())||rows.some(y=>y.id!==x.id&&y.farmId===c.farmId&&y.domain==='transport'&&y.fields.f0===o.id&&y.transportStatus==='dispatched'))return reject('INVALID_TRANSPORT_REASSIGNMENT');
  const previous={carrier:x.fields.f1,plannedDate:x.fields.f2,capacityG:x.fields.f3};
  const replacement={carrier:p.carrier.trim(),plannedDate:p.plannedDate,capacityG:p.capacityG};
  if(JSON.stringify(previous)===JSON.stringify(replacement))return reject('UNCHANGED_TRANSPORT');
  next=rows.map(y=>y.id===x.id?{...y,fields:{...y.fields,f1:replacement.carrier,f2:replacement.plannedDate,f3:replacement.capacityG},reassignments:[...(x.reassignments??[]),{previous,replacement,date:p.date,reference:p.reference.trim()}],version:y.version+1}:y);
 }else if(c.kind==='launch.transportStep'){
  const x=rows.find(y=>y.id===c.entityId&&y.farmId===c.farmId&&y.domain==='transport');
  if(d.key!=='transport'||!x||x.version!==c.expectedVersion||x.status!=='reviewed_local'||!day(p.date)||p.date<x.fields.f2||!label(p.reference)||p.confirm!==true)return reject('INVALID_TRANSPORT_STEP');
  const previous=x.transportStatus??'planned',allowed={planned:['dispatched','cancelled'],dispatched:['received','returned']};
  if(!allowed[previous]?.includes(p.to)||(x.transportHistory??[]).some(y=>y.date>p.date)||(x.reassignments??[]).some(y=>y.date>p.date))return reject('INVALID_TRANSPORT_TRANSITION');
  const order=candidates(s,c.farmId,'order').find(y=>y.id===x.fields.f0);
  const held=order&&rows.some(y=>y.farmId===c.farmId&&y.domain==='recall'&&y.status==='reviewed_local'&&y.fields.f0===order.lotId);
  if(!order||p.to==='dispatched'&&(!['reserved','partial'].includes(order.state)||held||!Number.isSafeInteger(x.fields.f3)||x.fields.f3<order.quantityG-deliveredQuantity(order)||rows.some(y=>y.id!==x.id&&y.farmId===c.farmId&&y.domain==='transport'&&y.fields.f0===order.id&&y.transportStatus==='dispatched'))||p.to==='received'&&(order.state!=='delivered'||held))return reject('TRANSPORT_ORDER_NOT_READY');
  next=rows.map(y=>y.id===x.id?{...y,transportStatus:p.to,transportHistory:[...(x.transportHistory??[]),{date:p.date,status:p.to,reference:p.reference.trim()}],version:y.version+1}:y);
 }else if(c.kind==='launch.closeVote'){
  const x=rows.find(x=>x.id===c.entityId&&x.farmId===c.farmId&&x.domain==='vote');
  if(!x||d.key!=='vote'||x.version!==c.expectedVersion||x.status!=='reviewed_local'||x.closedLocal||!day(p.date)||p.date<x.fields.f4||!label(p.reference))return reject('INVALID_VOTE_CLOSE');
  const result=localBallotSummary(s,c.farmId,x.id);if(!result?.quorumReached||result.total>x.fields.f2)return reject('QUORUM_OR_CAPACITY');
  if(rows.some(b=>b.domain==='ballot'&&b.farmId===c.farmId&&b.fields.f0===x.id&&b.status!=='cancelled'&&b.fields.f3>p.date))return reject('FUTURE_BALLOT');
  next=rows.map(y=>y.id===x.id?{...y,closedLocal:true,closedDate:p.date,closeReference:p.reference.trim(),result:{...result,official:false},version:y.version+1}:y);
 }else return reject('UNKNOWN_KIND');
 return {ok:true,state:{...s,launchDossiers:next,outbox:[...s.outbox,{id:c.id,command:JSON.parse(JSON.stringify(c)),state:'local_only'}]}};
}
export function financialDraftSummary(s,farmId){
 const amounts={expense:0n,income:0n,receivable:0n,payable:0n,budget:0n};
 for(const x of dossiers(s).filter(x=>x.farmId===farmId&&x.domain==='journal'&&x.status!=='cancelled'))amounts[x.fields.f1]+=BigInt(x.fields.f2);
 return {declared:Object.fromEntries(Object.entries(amounts).map(([k,v])=>[k,v.toString()])),verified:false,posted:false};
}

export function localBallotSummary(s,farmId,voteId){const v=dossiers(s).find(x=>x.farmId===farmId&&x.domain==='vote'&&x.id===voteId&&x.status!=='cancelled');if(!v)return null;const counts={yes:0,no:0,abstain:0};for(const b of dossiers(s).filter(x=>x.farmId===farmId&&x.domain==='ballot'&&x.fields.f0===voteId&&x.status!=='cancelled'))counts[b.fields.f2]++;const total=counts.yes+counts.no+counts.abstain;return {counts,total,quorumReached:total>=v.fields.f3,official:false};}

export function financePeriod(s,farmId,start,end){
 if(!day(start)||!day(end)||start>end||!s.farms.some(x=>x.id===farmId))return null;
 const keys=['income','expense','receivable','payable','budget'],declared=Object.fromEntries(keys.map(k=>[k,0n])),locked=Object.fromEntries(keys.map(k=>[k,0n]));
 const rows=dossiers(s).filter(x=>x.farmId===farmId&&x.domain==='journal'&&x.status!=='cancelled'&&x.fields.f0>=start&&x.fields.f0<=end);
 for(const x of rows){declared[x.fields.f1]+=BigInt(x.fields.f2);if(x.decision==='locked_declaration')locked[x.fields.f1]+=BigInt(x.fields.f2)}
 const convert=x=>Object.fromEntries(keys.map(k=>[k,x[k].toString()]));
 return {start,end,declared:convert(declared),locked:convert(locked),balanceDeclared:(declared.income-declared.expense).toString(),budgetRemaining:(declared.budget-declared.expense).toString(),entries:rows.length,lockedEntries:rows.filter(x=>x.decision==='locked_declaration').length,verified:false,posted:false};
}

export function commercialReconciliation(s,farmId){
 if(!s.farms.some(x=>x.id===farmId))return null;
 const orders=(s.orders??[]).filter(x=>x.farmId===farmId);
 const journal=dossiers(s).filter(x=>x.farmId===farmId&&x.domain==='payment'&&x.status!=='cancelled');
 return {orders:orders.map(o=>{const delivered=o.deliveredXaf??(o.state==='delivered'?o.totalXaf:0);const intents=journal.filter(x=>x.fields.f0===o.id);return {orderId:o.id,deliveredXaf:String(delivered),intentionCount:intents.length,duplicateIntent:intents.length>1,declaredPaymentXaf:intents.reduce((n,x)=>n+BigInt(x.fields.f1),0n).toString(),verifiedPayment:false};}),verified:false,posted:false};
}
