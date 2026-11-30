import React,{useState} from 'react';
type Option={value:string;fr:string;en:string};
type Field={id:string;fr:string;en:string;kind:string;options:Option[]};
type Action={id:string;fr:string;en:string;fields:Field[]};
type Page={id:string;fr:string;en:string;infoFr:string;infoEn:string;actions:Action[]};
type Group={id:string;dossier?:{name?:string}};
type Preview={title:string;fields:{label:string;value:string}[]};
const pages:Page[]=[
  {
    "id": "meetings",
    "fr": "Assemblées et réunions",
    "en": "Assemblies and meetings",
    "infoFr": "Préparer les assemblées générales, réunions ordinaires et extraordinaires, convocations et ordre du jour.",
    "infoEn": "Prepare general assemblies, ordinary and extraordinary meetings, notices and agenda.",
    "actions": [
      {
        "id": "meeting",
        "fr": "Préparer une réunion",
        "en": "Prepare a meeting",
        "fields": [
          {
            "id": "title",
            "fr": "Intitulé",
            "en": "Title",
            "kind": "text",
            "options": []
          },
          {
            "id": "kind",
            "fr": "Type",
            "en": "Type",
            "kind": "select",
            "options": [
              {
                "value": "ordinary",
                "fr": "Ordinaire",
                "en": "Ordinary"
              },
              {
                "value": "extraordinary",
                "fr": "Extraordinaire",
                "en": "Extraordinary"
              },
              {
                "value": "general",
                "fr": "Assemblée générale",
                "en": "General assembly"
              }
            ]
          },
          {
            "id": "starts_at",
            "fr": "Date et heure",
            "en": "Date and time",
            "kind": "datetime-local",
            "options": []
          },
          {
            "id": "location",
            "fr": "Lieu ou lien",
            "en": "Venue or link",
            "kind": "text",
            "options": []
          },
          {
            "id": "agenda",
            "fr": "Ordre du jour",
            "en": "Agenda",
            "kind": "area",
            "options": []
          },
          {
            "id": "recurrence",
            "fr": "Récurrence éventuelle",
            "en": "Optional recurrence",
            "kind": "optional",
            "options": []
          },
          {
            "id": "rule_version",
            "fr": "Version du règlement adopté",
            "en": "Adopted rules version",
            "kind": "text",
            "options": []
          }
        ]
      },
      {
        "id": "notice",
        "fr": "Préparer les convocations",
        "en": "Prepare notices",
        "fields": [
          {
            "id": "event_id",
            "fr": "Événement",
            "en": "Event",
            "kind": "text",
            "options": []
          },
          {
            "id": "recipients",
            "fr": "Destinataires habilités",
            "en": "Eligible recipients",
            "kind": "area",
            "options": []
          },
          {
            "id": "notice",
            "fr": "Convocation",
            "en": "Notice",
            "kind": "area",
            "options": []
          }
        ]
      }
    ]
  },
  {
    "id": "attendance",
    "fr": "Présences et quorum",
    "en": "Attendance and quorum",
    "infoFr": "La présence et la représentation sont appréciées conformément au règlement.",
    "infoEn": "Attendance and representation follow the adopted rules.",
    "actions": [
      {
        "id": "attendance",
        "fr": "Préparer le relevé de présence",
        "en": "Prepare attendance",
        "fields": [
          {
            "id": "event_id",
            "fr": "Événement",
            "en": "Event",
            "kind": "text",
            "options": []
          },
          {
            "id": "member_id",
            "fr": "Membre concerné",
            "en": "Member concerned",
            "kind": "text",
            "options": []
          },
          {
            "id": "state",
            "fr": "Présence",
            "en": "Attendance",
            "kind": "select",
            "options": [
              {
                "value": "present",
                "fr": "Présent",
                "en": "Present"
              },
              {
                "value": "absent",
                "fr": "Absent",
                "en": "Absent"
              },
              {
                "value": "represented",
                "fr": "Représenté",
                "en": "Represented"
              }
            ]
          },
          {
            "id": "proxy",
            "fr": "Mandataire éventuel",
            "en": "Optional proxy",
            "kind": "optional",
            "options": []
          },
          {
            "id": "reason",
            "fr": "Motif",
            "en": "Reason",
            "kind": "area",
            "options": []
          }
        ]
      },
      {
        "id": "quorum",
        "fr": "Préparer le constat du quorum",
        "en": "Prepare quorum record",
        "fields": [
          {
            "id": "event_id",
            "fr": "Événement",
            "en": "Event",
            "kind": "text",
            "options": []
          },
          {
            "id": "rule_version",
            "fr": "Version du règlement adopté",
            "en": "Adopted rules version",
            "kind": "text",
            "options": []
          },
          {
            "id": "basis",
            "fr": "Base du quorum",
            "en": "Quorum basis",
            "kind": "text",
            "options": []
          },
          {
            "id": "evidence",
            "fr": "Références de preuves privées",
            "en": "Private evidence references",
            "kind": "area",
            "options": []
          }
        ]
      }
    ]
  },
  {
    "id": "elections",
    "fr": "Élections et résolutions",
    "en": "Elections and resolutions",
    "infoFr": "Un ou deux tours, scrutin nominatif ou secret, sans règle implicite.",
    "infoEn": "One or two rounds, named or secret ballot, no implicit rules.",
    "actions": [
      {
        "id": "election",
        "fr": "Configurer le scrutin",
        "en": "Configure ballot",
        "fields": [
          {
            "id": "event_id",
            "fr": "Événement",
            "en": "Event",
            "kind": "text",
            "options": []
          },
          {
            "id": "title",
            "fr": "Objet de la décision",
            "en": "Decision subject",
            "kind": "text",
            "options": []
          },
          {
            "id": "post",
            "fr": "Poste ou résolution",
            "en": "Office or resolution",
            "kind": "text",
            "options": []
          },
          {
            "id": "rule_version",
            "fr": "Version du règlement adopté",
            "en": "Adopted rules version",
            "kind": "text",
            "options": []
          },
          {
            "id": "mode",
            "fr": "Mode",
            "en": "Mode",
            "kind": "select",
            "options": [
              {
                "value": "named",
                "fr": "Public / nominatif",
                "en": "Named"
              },
              {
                "value": "secret",
                "fr": "Secret",
                "en": "Secret"
              }
            ]
          },
          {
            "id": "rounds",
            "fr": "Nombre de tours",
            "en": "Rounds",
            "kind": "select",
            "options": [
              {
                "value": "1",
                "fr": "Un tour",
                "en": "One round"
              },
              {
                "value": "2",
                "fr": "Deux tours",
                "en": "Two rounds"
              }
            ]
          },
          {
            "id": "weighting",
            "fr": "Pondération",
            "en": "Weighting",
            "kind": "select",
            "options": [
              {
                "value": "person",
                "fr": "Une personne = une voix",
                "en": "One person = one vote"
              },
              {
                "value": "shares",
                "fr": "Nombre de parts admissibles",
                "en": "Eligible shares"
              }
            ]
          },
          {
            "id": "electorate",
            "fr": "Électorat et représentation",
            "en": "Electorate and representation",
            "kind": "area",
            "options": []
          },
          {
            "id": "quorum",
            "fr": "Quorum et base",
            "en": "Quorum and basis",
            "kind": "text",
            "options": []
          },
          {
            "id": "majority",
            "fr": "Majorité et base",
            "en": "Majority and basis",
            "kind": "text",
            "options": []
          },
          {
            "id": "opens_at",
            "fr": "Ouverture",
            "en": "Opening",
            "kind": "datetime-local",
            "options": []
          },
          {
            "id": "closes_at",
            "fr": "Clôture",
            "en": "Closing",
            "kind": "datetime-local",
            "options": []
          },
          {
            "id": "runoff",
            "fr": "Conditions de second tour et nombre de qualifiés",
            "en": "Runoff and qualifying count",
            "kind": "area",
            "options": []
          },
          {
            "id": "ties",
            "fr": "Égalités, désistements, blancs et abstentions",
            "en": "Ties, withdrawals, blanks and abstentions",
            "kind": "area",
            "options": []
          },
          {
            "id": "conflicts",
            "fr": "Incompatibilités et conflits d'intérêts",
            "en": "Incompatibilities and conflicts",
            "kind": "area",
            "options": []
          },
          {
            "id": "appeal_rules",
            "fr": "Procédure de contestation",
            "en": "Appeal procedure",
            "kind": "area",
            "options": []
          }
        ]
      }
    ]
  },
  {
    "id": "candidates",
    "fr": "Candidatures et électorat",
    "en": "Candidates and electorate",
    "infoFr": "Éligibilité, candidatures, désistements et gel selon le règlement.",
    "infoEn": "Eligibility, candidates, withdrawals and freeze under the rules.",
    "actions": [
      {
        "id": "candidacy",
        "fr": "Préparer une candidature",
        "en": "Prepare candidacy",
        "fields": [
          {
            "id": "event_id",
            "fr": "Événement",
            "en": "Event",
            "kind": "text",
            "options": []
          },
          {
            "id": "post",
            "fr": "Poste ou résolution",
            "en": "Office or resolution",
            "kind": "text",
            "options": []
          },
          {
            "id": "member_id",
            "fr": "Membre concerné",
            "en": "Member concerned",
            "kind": "text",
            "options": []
          },
          {
            "id": "statement",
            "fr": "Observations",
            "en": "Statement",
            "kind": "area",
            "options": []
          }
        ]
      },
      {
        "id": "eligibility",
        "fr": "Préparer une revue d'éligibilité",
        "en": "Prepare eligibility review",
        "fields": [
          {
            "id": "record_id",
            "fr": "Référence du dossier",
            "en": "Record reference",
            "kind": "text",
            "options": []
          },
          {
            "id": "decision",
            "fr": "Décision motivée",
            "en": "Reasoned decision",
            "kind": "area",
            "options": []
          },
          {
            "id": "evidence",
            "fr": "Références de preuves privées",
            "en": "Private evidence references",
            "kind": "area",
            "options": []
          }
        ]
      },
      {
        "id": "withdraw",
        "fr": "Préparer un désistement",
        "en": "Prepare withdrawal",
        "fields": [
          {
            "id": "record_id",
            "fr": "Référence du dossier",
            "en": "Record reference",
            "kind": "text",
            "options": []
          },
          {
            "id": "reason",
            "fr": "Motif",
            "en": "Reason",
            "kind": "area",
            "options": []
          }
        ]
      }
    ]
  },
  {
    "id": "ballot",
    "fr": "Bulletin de vote",
    "en": "Ballot",
    "infoFr": "Un seul bulletin définitif par membre, poste et tour ; aucun vote officiel hors connexion. Aucun choix secret enregistré dans cet aperçu.",
    "infoEn": "One final ballot per member, office and round; no official offline voting. No secret choice stored in this preview.",
    "actions": []
  },
  {
    "id": "results",
    "fr": "Résultats par tour",
    "en": "Round results",
    "infoFr": "Participation, poids exprimé, quorum et majorité ; aucun gagnant proclamé sans conditions remplies.",
    "infoEn": "Participation, expressed weight, quorum and majority; no winner declared without the required conditions.",
    "actions": [
      {
        "id": "result_observation",
        "fr": "Préparer une observation sur le dépouillement",
        "en": "Prepare counting observation",
        "fields": [
          {
            "id": "event_id",
            "fr": "Événement",
            "en": "Event",
            "kind": "text",
            "options": []
          },
          {
            "id": "post",
            "fr": "Poste ou résolution",
            "en": "Office or resolution",
            "kind": "text",
            "options": []
          },
          {
            "id": "round",
            "fr": "Tour",
            "en": "Round",
            "kind": "select",
            "options": [
              {
                "value": "1",
                "fr": "Premier tour",
                "en": "First round"
              },
              {
                "value": "2",
                "fr": "Second tour",
                "en": "Second round"
              }
            ]
          },
          {
            "id": "evidence",
            "fr": "Références de preuves privées",
            "en": "Private evidence references",
            "kind": "area",
            "options": []
          },
          {
            "id": "reason",
            "fr": "Motif",
            "en": "Reason",
            "kind": "area",
            "options": []
          }
        ]
      },
      {
        "id": "runoff_observation",
        "fr": "Préparer le constat du second tour",
        "en": "Prepare runoff record",
        "fields": [
          {
            "id": "event_id",
            "fr": "Événement",
            "en": "Event",
            "kind": "text",
            "options": []
          },
          {
            "id": "post",
            "fr": "Poste ou résolution",
            "en": "Office or resolution",
            "kind": "text",
            "options": []
          },
          {
            "id": "rule_version",
            "fr": "Version du règlement adopté",
            "en": "Adopted rules version",
            "kind": "text",
            "options": []
          },
          {
            "id": "evidence",
            "fr": "Références de preuves privées",
            "en": "Private evidence references",
            "kind": "area",
            "options": []
          }
        ]
      }
    ]
  },
  {
    "id": "appeals",
    "fr": "Recours électoraux",
    "en": "Election appeals",
    "infoFr": "Contestation selon le règlement ; les résultats et preuves restent historisés.",
    "infoEn": "Appeals under the rules; results and evidence remain versioned.",
    "actions": [
      {
        "id": "appeal",
        "fr": "Préparer un recours",
        "en": "Prepare appeal",
        "fields": [
          {
            "id": "event_id",
            "fr": "Événement",
            "en": "Event",
            "kind": "text",
            "options": []
          },
          {
            "id": "post",
            "fr": "Poste ou résolution",
            "en": "Office or resolution",
            "kind": "text",
            "options": []
          },
          {
            "id": "round",
            "fr": "Tour",
            "en": "Round",
            "kind": "select",
            "options": [
              {
                "value": "1",
                "fr": "Premier tour",
                "en": "First round"
              },
              {
                "value": "2",
                "fr": "Second tour",
                "en": "Second round"
              }
            ]
          },
          {
            "id": "statement",
            "fr": "Observations",
            "en": "Statement",
            "kind": "area",
            "options": []
          },
          {
            "id": "evidence",
            "fr": "Références de preuves privées",
            "en": "Private evidence references",
            "kind": "area",
            "options": []
          }
        ]
      },
      {
        "id": "appeal_response",
        "fr": "Préparer une réponse",
        "en": "Prepare response",
        "fields": [
          {
            "id": "record_id",
            "fr": "Référence du dossier",
            "en": "Record reference",
            "kind": "text",
            "options": []
          },
          {
            "id": "statement",
            "fr": "Observations",
            "en": "Statement",
            "kind": "area",
            "options": []
          },
          {
            "id": "evidence",
            "fr": "Références de preuves privées",
            "en": "Private evidence references",
            "kind": "area",
            "options": []
          }
        ]
      },
      {
        "id": "appeal_review",
        "fr": "Préparer une décision de recours",
        "en": "Prepare appeal decision",
        "fields": [
          {
            "id": "record_id",
            "fr": "Référence du dossier",
            "en": "Record reference",
            "kind": "text",
            "options": []
          },
          {
            "id": "decision",
            "fr": "Décision motivée",
            "en": "Reasoned decision",
            "kind": "area",
            "options": []
          }
        ]
      }
    ]
  },
  {
    "id": "mandates",
    "fr": "Mandats et délégations",
    "en": "Mandates and delegation",
    "infoFr": "Renouvellement, révocation, délégation et acceptation explicite des responsabilités.",
    "infoEn": "Renewal, revocation, delegation and explicit acceptance of responsibilities.",
    "actions": [
      {
        "id": "mandate",
        "fr": "Préparer une nomination ou un renouvellement",
        "en": "Prepare appointment or renewal",
        "fields": [
          {
            "id": "event_id",
            "fr": "Événement",
            "en": "Event",
            "kind": "text",
            "options": []
          },
          {
            "id": "post",
            "fr": "Poste ou résolution",
            "en": "Office or resolution",
            "kind": "text",
            "options": []
          },
          {
            "id": "member_id",
            "fr": "Membre concerné",
            "en": "Member concerned",
            "kind": "text",
            "options": []
          },
          {
            "id": "effective_at",
            "fr": "Date d'effet",
            "en": "Effective date",
            "kind": "date",
            "options": []
          },
          {
            "id": "rule_version",
            "fr": "Version du règlement adopté",
            "en": "Adopted rules version",
            "kind": "text",
            "options": []
          }
        ]
      },
      {
        "id": "acceptance",
        "fr": "Préparer la réponse au mandat",
        "en": "Prepare mandate response",
        "fields": [
          {
            "id": "record_id",
            "fr": "Référence du dossier",
            "en": "Record reference",
            "kind": "text",
            "options": []
          },
          {
            "id": "answer",
            "fr": "Réponse",
            "en": "Response",
            "kind": "select",
            "options": [
              {
                "value": "accept",
                "fr": "Accepter",
                "en": "Accept"
              },
              {
                "value": "refuse",
                "fr": "Refuser",
                "en": "Decline"
              }
            ]
          },
          {
            "id": "reason",
            "fr": "Motif",
            "en": "Reason",
            "kind": "area",
            "options": []
          }
        ]
      },
      {
        "id": "delegation",
        "fr": "Préparer une délégation ou révocation",
        "en": "Prepare delegation or revocation",
        "fields": [
          {
            "id": "record_id",
            "fr": "Référence du dossier",
            "en": "Record reference",
            "kind": "text",
            "options": []
          },
          {
            "id": "kind",
            "fr": "Type",
            "en": "Type",
            "kind": "select",
            "options": [
              {
                "value": "delegate",
                "fr": "Délégation",
                "en": "Delegation"
              },
              {
                "value": "revoke",
                "fr": "Révocation",
                "en": "Revocation"
              }
            ]
          },
          {
            "id": "scope",
            "fr": "Droits concernés et durée",
            "en": "Rights and duration",
            "kind": "area",
            "options": []
          },
          {
            "id": "reason",
            "fr": "Motif",
            "en": "Reason",
            "kind": "area",
            "options": []
          }
        ]
      }
    ]
  },
  {
    "id": "handover",
    "fr": "Passation du bureau",
    "en": "Office handover",
    "infoFr": "Comparer les droits avant/après et préparer les bascules simultanées. Aucun transfert réel de fonds.",
    "infoEn": "Compare rights before and after; prepare simultaneous handover. No real fund transfer.",
    "actions": [
      {
        "id": "handover",
        "fr": "Préparer une passation",
        "en": "Prepare handover",
        "fields": [
          {
            "id": "event_id",
            "fr": "Événement",
            "en": "Event",
            "kind": "text",
            "options": []
          },
          {
            "id": "post",
            "fr": "Poste ou résolution",
            "en": "Office or resolution",
            "kind": "text",
            "options": []
          },
          {
            "id": "previous_holder",
            "fr": "Ancien titulaire",
            "en": "Previous holder",
            "kind": "text",
            "options": []
          },
          {
            "id": "next_holder",
            "fr": "Nouveau titulaire",
            "en": "New holder",
            "kind": "text",
            "options": []
          },
          {
            "id": "effective_at",
            "fr": "Date d'effet",
            "en": "Effective date",
            "kind": "date",
            "options": []
          },
          {
            "id": "rights",
            "fr": "Droits avant/après et incompatibilités",
            "en": "Before/after rights and incompatibilities",
            "kind": "area",
            "options": []
          },
          {
            "id": "inventory",
            "fr": "Inventaire, soldes documentaires, anomalies et engagements (si financier)",
            "en": "Inventory, documentary balances, discrepancies and obligations (if financial)",
            "kind": "area",
            "options": []
          },
          {
            "id": "evidence",
            "fr": "Références de preuves privées",
            "en": "Private evidence references",
            "kind": "area",
            "options": []
          }
        ]
      },
      {
        "id": "handover_review",
        "fr": "Préparer la validation contradictoire",
        "en": "Prepare joint review",
        "fields": [
          {
            "id": "record_id",
            "fr": "Référence du dossier",
            "en": "Record reference",
            "kind": "text",
            "options": []
          },
          {
            "id": "decision",
            "fr": "Décision motivée",
            "en": "Reasoned decision",
            "kind": "area",
            "options": []
          },
          {
            "id": "evidence",
            "fr": "Références de preuves privées",
            "en": "Private evidence references",
            "kind": "area",
            "options": []
          }
        ]
      }
    ]
  },
  {
    "id": "minutes",
    "fr": "Procès-verbaux et registre",
    "en": "Minutes and decision register",
    "infoFr": "Résolutions, règlement, décisions, versions et historique ; PDF officiel uniquement après validation.",
    "infoEn": "Resolutions, rules, decisions, versions and history; official PDF only after validation.",
    "actions": [
      {
        "id": "minutes",
        "fr": "Préparer le procès-verbal",
        "en": "Prepare minutes",
        "fields": [
          {
            "id": "event_id",
            "fr": "Événement",
            "en": "Event",
            "kind": "text",
            "options": []
          },
          {
            "id": "rule_version",
            "fr": "Version du règlement adopté",
            "en": "Adopted rules version",
            "kind": "text",
            "options": []
          },
          {
            "id": "attendance",
            "fr": "Présences et quorum",
            "en": "Attendance and quorum",
            "kind": "area",
            "options": []
          },
          {
            "id": "discussion",
            "fr": "Compte rendu",
            "en": "Minutes",
            "kind": "area",
            "options": []
          },
          {
            "id": "resolutions",
            "fr": "Résolutions, votes et résultats",
            "en": "Resolutions, votes and results",
            "kind": "area",
            "options": []
          },
          {
            "id": "evidence",
            "fr": "Références de preuves privées",
            "en": "Private evidence references",
            "kind": "area",
            "options": []
          }
        ]
      },
      {
        "id": "rules",
        "fr": "Préparer une modification du règlement",
        "en": "Prepare a rule amendment",
        "fields": [
          {
            "id": "event_id",
            "fr": "Événement",
            "en": "Event",
            "kind": "text",
            "options": []
          },
          {
            "id": "rule_version",
            "fr": "Version du règlement adopté",
            "en": "Adopted rules version",
            "kind": "text",
            "options": []
          },
          {
            "id": "amendment",
            "fr": "Texte adopté proposé",
            "en": "Proposed adopted text",
            "kind": "area",
            "options": []
          },
          {
            "id": "evidence",
            "fr": "Références de preuves privées",
            "en": "Private evidence references",
            "kind": "area",
            "options": []
          }
        ]
      },
      {
        "id": "review",
        "fr": "Préparer une revue du PV",
        "en": "Prepare minutes review",
        "fields": [
          {
            "id": "record_id",
            "fr": "Référence du dossier",
            "en": "Record reference",
            "kind": "text",
            "options": []
          },
          {
            "id": "decision",
            "fr": "Décision motivée",
            "en": "Reasoned decision",
            "kind": "area",
            "options": []
          }
        ]
      }
    ]
  },
  {
    "id": "discipline",
    "fr": "Discipline et pénalités",
    "en": "Discipline and penalties",
    "infoFr": "Aucune plainte ou accusation pendante n'est une sanction établie.",
    "infoEn": "A pending complaint or allegation is not an established penalty.",
    "actions": [
      {
        "id": "discipline_case",
        "fr": "Préparer un dossier disciplinaire",
        "en": "Prepare disciplinary case",
        "fields": [
          {
            "id": "member_id",
            "fr": "Membre concerné",
            "en": "Member concerned",
            "kind": "text",
            "options": []
          },
          {
            "id": "rule_version",
            "fr": "Version du règlement adopté",
            "en": "Adopted rules version",
            "kind": "text",
            "options": []
          },
          {
            "id": "facts",
            "fr": "Faits documentés",
            "en": "Documented facts",
            "kind": "area",
            "options": []
          },
          {
            "id": "evidence",
            "fr": "Références de preuves privées",
            "en": "Private evidence references",
            "kind": "area",
            "options": []
          }
        ]
      },
      {
        "id": "discipline_response",
        "fr": "Préparer une réponse contradictoire",
        "en": "Prepare party response",
        "fields": [
          {
            "id": "record_id",
            "fr": "Référence du dossier",
            "en": "Record reference",
            "kind": "text",
            "options": []
          },
          {
            "id": "statement",
            "fr": "Observations",
            "en": "Statement",
            "kind": "area",
            "options": []
          },
          {
            "id": "evidence",
            "fr": "Références de preuves privées",
            "en": "Private evidence references",
            "kind": "area",
            "options": []
          }
        ]
      },
      {
        "id": "discipline_decision",
        "fr": "Préparer une décision",
        "en": "Prepare decision",
        "fields": [
          {
            "id": "record_id",
            "fr": "Référence du dossier",
            "en": "Record reference",
            "kind": "text",
            "options": []
          },
          {
            "id": "decision",
            "fr": "Décision motivée",
            "en": "Reasoned decision",
            "kind": "area",
            "options": []
          },
          {
            "id": "evidence",
            "fr": "Références de preuves privées",
            "en": "Private evidence references",
            "kind": "area",
            "options": []
          }
        ]
      },
      {
        "id": "discipline_appeal",
        "fr": "Préparer une contestation",
        "en": "Prepare appeal",
        "fields": [
          {
            "id": "record_id",
            "fr": "Référence du dossier",
            "en": "Record reference",
            "kind": "text",
            "options": []
          },
          {
            "id": "reason",
            "fr": "Motif",
            "en": "Reason",
            "kind": "area",
            "options": []
          }
        ]
      }
    ]
  },
  {
    "id": "trust",
    "fr": "COTIZ Trust",
    "en": "COTIZ Trust",
    "infoFr": "Indice personnel et indice interne séparés. Historique insuffisant si aucun fait admissible ; formule non inventée ; aucune garantie financière.",
    "infoEn": "Separate personal and internal indexes. Insufficient history if no eligible facts; no invented formula; no financial guarantee.",
    "actions": [
      {
        "id": "trust_correction",
        "fr": "Préparer une rectification",
        "en": "Prepare correction",
        "fields": [
          {
            "id": "record_id",
            "fr": "Référence du dossier",
            "en": "Record reference",
            "kind": "text",
            "options": []
          },
          {
            "id": "reason",
            "fr": "Motif",
            "en": "Reason",
            "kind": "area",
            "options": []
          },
          {
            "id": "evidence",
            "fr": "Références de preuves privées",
            "en": "Private evidence references",
            "kind": "area",
            "options": []
          }
        ]
      },
      {
        "id": "trust_appeal",
        "fr": "Préparer un recours",
        "en": "Prepare appeal",
        "fields": [
          {
            "id": "record_id",
            "fr": "Référence du dossier",
            "en": "Record reference",
            "kind": "text",
            "options": []
          },
          {
            "id": "statement",
            "fr": "Observations",
            "en": "Statement",
            "kind": "area",
            "options": []
          },
          {
            "id": "evidence",
            "fr": "Références de preuves privées",
            "en": "Private evidence references",
            "kind": "area",
            "options": []
          }
        ]
      }
    ]
  },
  {
    "id": "trust_share",
    "fr": "Passeport de discipline et partage",
    "en": "Discipline passport and sharing",
    "infoFr": "Consentement explicite, attributs limités, expiration et révocation ; aucun score acheté.",
    "infoEn": "Explicit consent, limited attributes, expiration and revocation; no purchased scores.",
    "actions": [
      {
        "id": "share",
        "fr": "Préparer un partage",
        "en": "Prepare sharing",
        "fields": [
          {
            "id": "attributes",
            "fr": "Attributs expressément consentis",
            "en": "Explicitly consented attributes",
            "kind": "area",
            "options": []
          },
          {
            "id": "recipient",
            "fr": "Destinataire autorisé",
            "en": "Authorized recipient",
            "kind": "text",
            "options": []
          },
          {
            "id": "expires_at",
            "fr": "Expiration",
            "en": "Expiry",
            "kind": "datetime-local",
            "options": []
          }
        ]
      },
      {
        "id": "revoke",
        "fr": "Préparer une révocation",
        "en": "Prepare revocation",
        "fields": [
          {
            "id": "record_id",
            "fr": "Référence du dossier",
            "en": "Record reference",
            "kind": "text",
            "options": []
          },
          {
            "id": "reason",
            "fr": "Motif",
            "en": "Reason",
            "kind": "area",
            "options": []
          }
        ]
      }
    ]
  },
  {
    "id": "certificates",
    "fr": "Certificats de cycle et participation",
    "en": "Cycle and participation certificates",
    "infoFr": "Attester uniquement des faits vérifiés, sans titre financier ni garantie de solvabilité.",
    "infoEn": "Attest verified facts only, no financial instrument or solvency guarantee.",
    "actions": [
      {
        "id": "certificate",
        "fr": "Préparer une demande de certificat",
        "en": "Prepare certificate request",
        "fields": [
          {
            "id": "cycle_id",
            "fr": "Cycle clôturé",
            "en": "Closed cycle",
            "kind": "text",
            "options": []
          },
          {
            "id": "member_id",
            "fr": "Membre concerné",
            "en": "Member concerned",
            "kind": "text",
            "options": []
          },
          {
            "id": "facts",
            "fr": "Faits vérifiés à attester",
            "en": "Verified facts to attest",
            "kind": "area",
            "options": []
          },
          {
            "id": "rule_version",
            "fr": "Version du règlement adopté",
            "en": "Adopted rules version",
            "kind": "text",
            "options": []
          },
          {
            "id": "issuer",
            "fr": "Émetteur habilité",
            "en": "Authorized issuer",
            "kind": "text",
            "options": []
          }
        ]
      },
      {
        "id": "verification",
        "fr": "Préparer une vérification de certificat",
        "en": "Prepare certificate verification",
        "fields": [
          {
            "id": "record_id",
            "fr": "Référence du dossier",
            "en": "Record reference",
            "kind": "text",
            "options": []
          },
          {
            "id": "fingerprint",
            "fr": "Empreinte ou signature",
            "en": "Fingerprint or signature",
            "kind": "text",
            "options": []
          }
        ]
      }
    ]
  },
  {
    "id": "mediation",
    "fr": "Litiges et médiation",
    "en": "Disputes and mediation",
    "infoFr": "Signalement, triage, réponse des parties, médiation, décision, appel et clôture. Preuves privées et conflits d'intérêts déclarés.",
    "infoEn": "Report, triage, parties' responses, mediation, decision, appeal and closure. Private evidence and disclosed conflicts.",
    "actions": [
      {
        "id": "case_report",
        "fr": "Préparer un signalement",
        "en": "Prepare report",
        "fields": [
          {
            "id": "category",
            "fr": "Catégorie",
            "en": "Category",
            "kind": "select",
            "options": [
              {
                "value": "contribution",
                "fr": "Cotisation",
                "en": "Contribution"
              },
              {
                "value": "payment",
                "fr": "Paiement non reconnu",
                "en": "Unrecognized payment"
              },
              {
                "value": "amount",
                "fr": "Montant / part",
                "en": "Amount / share"
              },
              {
                "value": "draw",
                "fr": "Tour / tirage",
                "en": "Turn / draw"
              },
              {
                "value": "penalty",
                "fr": "Pénalité",
                "en": "Penalty"
              },
              {
                "value": "mandate",
                "fr": "Rôle / mandat",
                "en": "Role / mandate"
              },
              {
                "value": "loan",
                "fr": "Prêt / garantie",
                "en": "Loan / guarantee"
              },
              {
                "value": "solidarity",
                "fr": "Solidarité",
                "en": "Solidarity"
              },
              {
                "value": "abuse",
                "fr": "Comportement abusif",
                "en": "Abuse"
              },
              {
                "value": "admission",
                "fr": "Admission / exclusion",
                "en": "Admission / exclusion"
              },
              {
                "value": "fraud",
                "fr": "Fraude présumée",
                "en": "Suspected fraud"
              },
              {
                "value": "moderation",
                "fr": "Modération",
                "en": "Moderation"
              }
            ]
          },
          {
            "id": "statement",
            "fr": "Observations",
            "en": "Statement",
            "kind": "area",
            "options": []
          },
          {
            "id": "evidence",
            "fr": "Références de preuves privées",
            "en": "Private evidence references",
            "kind": "area",
            "options": []
          }
        ]
      },
      {
        "id": "triage",
        "fr": "Préparer un triage",
        "en": "Prepare triage",
        "fields": [
          {
            "id": "record_id",
            "fr": "Référence du dossier",
            "en": "Record reference",
            "kind": "text",
            "options": []
          },
          {
            "id": "parties",
            "fr": "Parties et périmètre",
            "en": "Parties and scope",
            "kind": "area",
            "options": []
          },
          {
            "id": "reason",
            "fr": "Motif",
            "en": "Reason",
            "kind": "area",
            "options": []
          }
        ]
      },
      {
        "id": "case_response",
        "fr": "Préparer une réponse",
        "en": "Prepare response",
        "fields": [
          {
            "id": "record_id",
            "fr": "Référence du dossier",
            "en": "Record reference",
            "kind": "text",
            "options": []
          },
          {
            "id": "statement",
            "fr": "Observations",
            "en": "Statement",
            "kind": "area",
            "options": []
          },
          {
            "id": "evidence",
            "fr": "Références de preuves privées",
            "en": "Private evidence references",
            "kind": "area",
            "options": []
          }
        ]
      },
      {
        "id": "mediator",
        "fr": "Préparer la déclaration du médiateur",
        "en": "Prepare mediator disclosure",
        "fields": [
          {
            "id": "record_id",
            "fr": "Référence du dossier",
            "en": "Record reference",
            "kind": "text",
            "options": []
          },
          {
            "id": "conflicts",
            "fr": "Conflits d'intérêts et indépendance",
            "en": "Conflicts and independence",
            "kind": "area",
            "options": []
          }
        ]
      },
      {
        "id": "mediation_record",
        "fr": "Préparer le compte rendu de médiation",
        "en": "Prepare mediation record",
        "fields": [
          {
            "id": "record_id",
            "fr": "Référence du dossier",
            "en": "Record reference",
            "kind": "text",
            "options": []
          },
          {
            "id": "statement",
            "fr": "Observations",
            "en": "Statement",
            "kind": "area",
            "options": []
          },
          {
            "id": "evidence",
            "fr": "Références de preuves privées",
            "en": "Private evidence references",
            "kind": "area",
            "options": []
          }
        ]
      },
      {
        "id": "case_decision",
        "fr": "Préparer une décision motivée",
        "en": "Prepare reasoned decision",
        "fields": [
          {
            "id": "record_id",
            "fr": "Référence du dossier",
            "en": "Record reference",
            "kind": "text",
            "options": []
          },
          {
            "id": "decision",
            "fr": "Décision motivée",
            "en": "Reasoned decision",
            "kind": "area",
            "options": []
          }
        ]
      },
      {
        "id": "case_appeal",
        "fr": "Préparer un appel",
        "en": "Prepare appeal",
        "fields": [
          {
            "id": "record_id",
            "fr": "Référence du dossier",
            "en": "Record reference",
            "kind": "text",
            "options": []
          },
          {
            "id": "reason",
            "fr": "Motif",
            "en": "Reason",
            "kind": "area",
            "options": []
          },
          {
            "id": "evidence",
            "fr": "Références de preuves privées",
            "en": "Private evidence references",
            "kind": "area",
            "options": []
          }
        ]
      },
      {
        "id": "case_close",
        "fr": "Préparer la clôture",
        "en": "Prepare closure",
        "fields": [
          {
            "id": "record_id",
            "fr": "Référence du dossier",
            "en": "Record reference",
            "kind": "text",
            "options": []
          },
          {
            "id": "reason",
            "fr": "Motif",
            "en": "Reason",
            "kind": "area",
            "options": []
          }
        ]
      }
    ]
  }
];
export function B3Pages({groups,en}:{groups:Group[];en:boolean}){
 const t=(fr:string,eng:string)=>en?eng:fr;
 const [group,setGroup]=useState(''),[page,setPage]=useState(pages[0].id),[preview,setPreview]=useState<Preview|null>(null),[revision,setRevision]=useState(0);
 const selected=pages.find(p=>p.id===page)||pages[0];
 function reset(){setPreview(null);setRevision(n=>n+1)}
 return <section aria-labelledby="b3-title">
 <h2 id="b3-title">{t('Gouvernance COTIZ','COTIZ governance')}</h2>
 <p role="status">{t('Aperçu de construction B3 — aucune décision officielle, aucun envoi ni stockage.','B3 construction preview — no official decision, transmission or storage.')}</p>
 <label>{t('Tontine','Group')}<select value={group} onChange={e=>{setGroup(e.target.value);reset()}}><option value="">{t('Sélectionner une tontine','Select a group')}</option>{groups.map(g=><option key={g.id} value={g.id}>{g.dossier?.name||g.id}</option>)}</select></label>
 <nav aria-label={t('Pages de gouvernance','Governance pages')}>{pages.map(p=><button key={p.id} type="button" aria-current={p.id===page?'page':undefined} onClick={()=>{setPage(p.id);reset()}}>{en?p.en:p.fr}</button>)}</nav>
 <h3>{en?selected.en:selected.fr}</h3><p>{en?selected.infoEn:selected.infoFr}</p>
 {page==='ballot'&&<section><h4>{t('Bulletin officiel','Official ballot')}</h4><p>{t('Électorat, candidatures, pondération et règles seront fournis par le scrutin gelé.','Electorate, candidates, weighting and rules will come from the frozen ballot.')}</p><label>{t('Scrutin / poste / tour','Ballot / office / round')}<select disabled><option>{t('Aucun scrutin ouvert','No open ballot')}</option></select></label><fieldset disabled><legend>{t('Choix du bulletin','Ballot choice')}</legend><label><input type="radio" name="ballot"/>{t('Candidat ou résolution selon scrutin','Candidate or resolution from ballot')}</label><label><input type="radio" name="ballot"/>{t('Blanc si autorisé','Blank if allowed')}</label><label><input type="radio" name="ballot"/>{t('Abstention si autorisée','Abstention if allowed')}</label><label><input type="checkbox"/>{t('Je confirme mon bulletin définitif','I confirm my final ballot')}</label><button>{t('Déposer mon bulletin','Submit ballot')}</button></fieldset></section>}
 {page==='trust'&&<section><h4>{t('Indice personnel','Personal index')}</h4><p>{t('Aucun résultat vérifié chargé','No verified result loaded')}</p><h4>{t('Indice interne de la tontine','Internal group index')}</h4><p>{t('Formule, version et faits vérifiés requis avant publication','Formula, version and verified facts required before publication')}</p></section>}
 {['results','minutes','certificates','mandates','handover','mediation','discipline','trust_share'].includes(page)&&<section><h4>{t('Registre et historique','Register and history')}</h4><p>{t('Aucun enregistrement officiel chargé dans cet aperçu.','No official record loaded in this preview.')}</p>{['minutes','certificates'].includes(page)&&<button disabled>{t('Télécharger le PDF officiel validé','Download approved official PDF')}</button>}</section>}
 <div key={page+'-'+revision}>{selected.actions.map(action=><form key={action.id} onSubmit={e=>{e.preventDefault();if(!group)return;const values=new FormData(e.currentTarget);setPreview({title:en?action.en:action.fr,fields:action.fields.map(f=>{const v=String(values.get(f.id)||'');const o=f.options.find(x=>x.value===v);return {label:en?f.en:f.fr,value:o?(en?o.en:o.fr):v}})})}}>
 <h4>{en?action.en:action.fr}</h4>
 {action.fields.map(field=><label key={field.id}>{en?field.en:field.fr}{field.kind==='select'?<select name={field.id} required defaultValue=""><option value="">{t('Choisir','Choose')}</option>{field.options.map(o=><option key={o.value} value={o.value}>{en?o.en:o.fr}</option>)}</select>:field.kind==='area'?<textarea name={field.id} required maxLength={4000}/>:<input name={field.id} type={field.kind==='date'||field.kind==='datetime-local'?field.kind:'text'} required={field.kind!=='optional'} maxLength={500}/>}</label>)}
 <button type="submit" disabled={!group}>{t('Prévisualiser le brouillon','Preview draft')}</button>
 </form>)}</div>
 {preview&&<section aria-live="polite"><h4>{preview.title} — {t('brouillon non enregistré','unsaved draft')}</h4><dl>{preview.fields.map((f,i)=><React.Fragment key={i}><dt>{f.label}</dt><dd>{f.value||'—'}</dd></React.Fragment>)}</dl><button onClick={reset}>{t('Effacer le brouillon','Clear draft')}</button></section>}
 </section>
}
