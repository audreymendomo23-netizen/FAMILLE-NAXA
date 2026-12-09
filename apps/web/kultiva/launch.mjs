// Initial structured, local-only business dossiers. No fake publication, payment, qualification or remote access.
export const launchDomains=[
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
  }
];
const id=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(x);
const label=x=>typeof x==='string'&&x.trim().length>0&&x.trim().length<=500;
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const canon=x=>Array.isArray(x)?x.map(canon):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canon(x[k])])):x;
const reject=reason=>({ok:false,reason});
export const dossiers=s=>s.launchDossiers??[];
export function candidates(s,farmId,type){
 const key={plot:'plots',cycle:'cycles',herd:'herds',group:'groups',order:'orders',harvest:'events'}[type];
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
export function applyLaunch(s,c){
 if(!s||s.schema!==1||!c||!['id','farmId','entityId'].every(k=>id(c[k]))||!Number.isSafeInteger(c.expectedVersion)||c.expectedVersion<0)return reject('INVALID_COMMAND');
 const old=s.outbox.find(e=>e.id===c.id);if(old)return JSON.stringify(canon(old.command))===JSON.stringify(canon(c))?{ok:true,state:s,duplicate:true}:reject('EVENT_ID_COLLISION');
 const p=c.payload??{},rows=dossiers(s),d=launchDomains.find(x=>x.key===p.domain);
 if(!d||!(d.key==='profile'?c.farmId==='personal':s.farms.some(x=>x.id===c.farmId)))return reject('INVALID_SCOPE');
 let next;
 if(c.kind==='launch.create'){
  if(c.expectedVersion!==0||rows.some(x=>x.id===c.entityId)||!p.fields||Object.keys(p.fields).length!==d.fields.length||!d.fields.every(f=>validateField(s,c.farmId,f,p.fields[f.key])))return reject('INVALID_FIELDS');
  const v=p.fields;
  if(d.key==='animalProduct'&&(v.f1==='eggs'?v.f3!=='piece':v.f3!=='ml'))return reject('UNIT_MISMATCH');
  if(d.key==='soil'&&v.f3>1400||d.key==='remote'&&(v.f3>100||Math.abs(v.f5)>1000)||d.key==='vote'&&v.f3>v.f2||d.key==='forecast'&&(v.f1==='yield'&&v.f5!=='g'||v.f1==='price'&&v.f5!=='XAF_per_kg'||v.f1==='demand'&&v.f5!=='g_demand'||v.f2>v.f3||v.f3>v.f4)||d.key==='sensor'&&(v.f2==='temperature'&&v.f4!=='deciC'||v.f2==='moisture'&&(v.f4!=='percent'||v.f3<0||v.f3>100)||v.f2==='water'&&(v.f4!=='ml'||v.f3<0)))return reject('INVALID_RANGE');
  if(d.key==='quote'){const demand=candidates(s,c.farmId,'demand').find(x=>x.id===v.f0);if(v.f1>demand.fields.f1||BigInt(v.f1)*BigInt(v.f2)%1000n!==0n||BigInt(v.f1)*BigInt(v.f2)/1000n>BigInt(Number.MAX_SAFE_INTEGER))return reject('INVALID_QUOTE')}
  if(d.key==='payment'||d.key==='transport'){const order=candidates(s,c.farmId,'order').find(x=>x.id===v.f0);if(order.state==='cancelled'||d.key==='payment'&&v.f1!==order.totalXaf||d.key==='transport'&&v.f3<order.quantityG)return reject('ORDER_MISMATCH')}
  if(d.key==='warehouse'){const lot=candidates(s,c.farmId,'harvest').find(x=>x.id===v.f0);if(v.f3>lot.quantity)return reject('QUANTITY_EXCEEDS_LOT')}
  if(d.key==='journal'||d.key==='payment'){const ref=d.key==='journal'?v.f3:v.f2;if(rows.some(x=>x.farmId===c.farmId&&x.domain===d.key&&x.fields[d.key==='journal'?'f3':'f2']===ref&&x.status!=='cancelled'))return reject('DUPLICATE_REFERENCE')}
  next=[...rows,{id:c.entityId,farmId:c.farmId,domain:d.key,fields:Object.fromEntries(d.fields.map(f=>[f.key,typeof v[f.key]==='string'?v[f.key].trim():v[f.key]])),status:'draft_local',version:1,verified:false,externalEffect:false}];
 }else if(c.kind==='launch.transition'){
  const x=rows.find(x=>x.id===c.entityId&&x.farmId===c.farmId&&x.domain===d.key);
  if(!x||x.version!==c.expectedVersion||!label(p.reference)||!['reviewed_local','cancelled'].includes(p.to)||x.status!=='draft_local')return reject('INVALID_TRANSITION');
  next=rows.map(y=>y.id===x.id?{...y,status:p.to,reference:p.reference.trim(),version:y.version+1}:y);
 }else return reject('UNKNOWN_KIND');
 return {ok:true,state:{...s,launchDossiers:next,outbox:[...s.outbox,{id:c.id,command:JSON.parse(JSON.stringify(c)),state:'local_only'}]}};
}
export function financialDraftSummary(s,farmId){
 const amounts={expense:0n,income:0n,receivable:0n,payable:0n,budget:0n};
 for(const x of dossiers(s).filter(x=>x.farmId===farmId&&x.domain==='journal'&&x.status!=='cancelled'))amounts[x.fields.f1]+=BigInt(x.fields.f2);
 return {declared:Object.fromEntries(Object.entries(amounts).map(([k,v])=>[k,v.toString()])),verified:false,posted:false};
}
