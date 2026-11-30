import React,{useState,useEffect,useRef} from 'react';
type Option={value:string;fr:string;en:string};
type Field={id:string;fr:string;en:string;kind:string;options:Option[]};
type Action={id:string;fr:string;en:string;fields:Field[]};
type Page={id:string;fr:string;en:string;infoFr:string;infoEn:string;actions:Action[]};
type Group={id:string;dossier?:{name?:string}};
type Preview={title:string;fields:{label:string;value:string}[]};
import {downloadPdf} from './pdf-export.mjs';
type Call=(a:string,b:Record<string,unknown>,requestId?:string)=>Promise<any>;
type Row={id:string;label:string;state?:string;round?:number;version?:number;mode?:string;election_id?:string;kind?:string;allow_blank?:boolean;allow_abstain?:boolean};
type Snapshot=Record<string,Row[]>;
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
          },
          {
            "id": "cycle_id",
            "fr": "Cycle associé (facultatif)",
            "en": "Linked cycle (optional)",
            "kind": "cycle_optional",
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
            "fr": "Identifiants des destinataires séparés par virgules",
            "en": "Recipient IDs separated by commas",
            "kind": "ids",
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
            "fr": "Réunion",
            "en": "Meeting",
            "kind": "meeting",
            "options": []
          },
          {
            "id": "member_id",
            "fr": "Membre",
            "en": "Member",
            "kind": "member",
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
      },
      {
        "id": "attendance_facts",
        "fr": "Attester la présence après publication du PV",
        "en": "Attest attendance after published minutes",
        "fields": [
          {
            "id": "meeting_id",
            "fr": "Réunion",
            "en": "Meeting",
            "kind": "meeting",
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
        "fr": "Enregistrer les règles du scrutin",
        "en": "Save election rules",
        "fields": [
          {
            "id": "event_id",
            "fr": "Réunion",
            "en": "Meeting",
            "kind": "meeting",
            "options": []
          },
          {
            "id": "title",
            "fr": "Objet",
            "en": "Subject",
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
            "fr": "Version du règlement",
            "en": "Rules version",
            "kind": "integer",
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
                "fr": "Nominatif",
                "en": "Named"
              },
              {
                "value": "secret",
                "fr": "Secret (non activable)",
                "en": "Secret (not enabled)"
              }
            ]
          },
          {
            "id": "rounds",
            "fr": "Tours",
            "en": "Rounds",
            "kind": "integer",
            "options": []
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
                "fr": "Parts admissibles",
                "en": "Eligible shares"
              }
            ]
          },
          {
            "id": "cycle_id",
            "fr": "Cycle si pondération par parts",
            "en": "Cycle if share-weighted",
            "kind": "cycle_optional",
            "options": []
          },
          {
            "id": "electorate",
            "fr": "Identifiants des électeurs habilités",
            "en": "Eligible voter IDs",
            "kind": "ids",
            "options": []
          },
          {
            "id": "quorum_basis",
            "fr": "Base du quorum",
            "en": "Quorum basis",
            "kind": "select",
            "options": [
              {
                "value": "persons",
                "fr": "Personnes",
                "en": "Persons"
              },
              {
                "value": "weight",
                "fr": "Poids",
                "en": "Weight"
              }
            ]
          },
          {
            "id": "quorum_percent",
            "fr": "Quorum (%)",
            "en": "Quorum (%)",
            "kind": "number",
            "options": []
          },
          {
            "id": "majority_basis",
            "fr": "Base de majorité",
            "en": "Majority basis",
            "kind": "select",
            "options": [
              {
                "value": "persons",
                "fr": "Personnes",
                "en": "Persons"
              },
              {
                "value": "weight",
                "fr": "Poids",
                "en": "Weight"
              }
            ]
          },
          {
            "id": "majority_percent",
            "fr": "Majorité (%)",
            "en": "Majority (%)",
            "kind": "number",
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
            "id": "qualifies",
            "fr": "Nombre qualifiés au second tour (si applicable)",
            "en": "Runoff qualifiers if applicable",
            "kind": "integer_optional",
            "options": []
          },
          {
            "id": "allow_blank",
            "fr": "Vote blanc autorisé",
            "en": "Allow blank",
            "kind": "boolean",
            "options": [
              {
                "value": "true",
                "fr": "Oui",
                "en": "Yes"
              },
              {
                "value": "false",
                "fr": "Non",
                "en": "No"
              }
            ]
          },
          {
            "id": "allow_abstain",
            "fr": "Abstention autorisée",
            "en": "Allow abstention",
            "kind": "boolean",
            "options": [
              {
                "value": "true",
                "fr": "Oui",
                "en": "Yes"
              },
              {
                "value": "false",
                "fr": "Non",
                "en": "No"
              }
            ]
          },
          {
            "id": "count_blank",
            "fr": "Blanc compté dans la majorité",
            "en": "Count blank in majority",
            "kind": "boolean",
            "options": [
              {
                "value": "true",
                "fr": "Oui",
                "en": "Yes"
              },
              {
                "value": "false",
                "fr": "Non",
                "en": "No"
              }
            ]
          },
          {
            "id": "count_abstain",
            "fr": "Abstention comptée dans la majorité",
            "en": "Count abstention in majority",
            "kind": "boolean",
            "options": [
              {
                "value": "true",
                "fr": "Oui",
                "en": "Yes"
              },
              {
                "value": "false",
                "fr": "Non",
                "en": "No"
              }
            ]
          },
          {
            "id": "first_round_conclusive",
            "fr": "Premier tour peut conclure",
            "en": "First round may conclude",
            "kind": "boolean",
            "options": [
              {
                "value": "true",
                "fr": "Oui",
                "en": "Yes"
              },
              {
                "value": "false",
                "fr": "Non",
                "en": "No"
              }
            ]
          },
          {
            "id": "runoff",
            "fr": "Règle du second tour",
            "en": "Runoff rules",
            "kind": "area",
            "options": []
          },
          {
            "id": "ties",
            "fr": "Égalités et désistements",
            "en": "Ties and withdrawals",
            "kind": "area",
            "options": []
          },
          {
            "id": "conflicts",
            "fr": "Incompatibilités",
            "en": "Conflicts",
            "kind": "area",
            "options": []
          },
          {
            "id": "appeal_rules",
            "fr": "Recours",
            "en": "Appeal rules",
            "kind": "area",
            "options": []
          }
        ]
      },
      {
        "id": "election_open",
        "fr": "Ouvrir le scrutin gelé",
        "en": "Open frozen ballot",
        "fields": [
          {
            "id": "election_id",
            "fr": "Scrutin",
            "en": "Election",
            "kind": "election",
            "options": []
          }
        ]
      },
      {
        "id": "election_close",
        "fr": "Clôturer et dépouiller",
        "en": "Close and count",
        "fields": [
          {
            "id": "election_id",
            "fr": "Scrutin",
            "en": "Election",
            "kind": "election",
            "options": []
          }
        ]
      },
      {
        "id": "election_round2",
        "fr": "Ouvrir le second tour",
        "en": "Open runoff",
        "fields": [
          {
            "id": "election_id",
            "fr": "Scrutin",
            "en": "Election",
            "kind": "election",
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
        "id": "candidate_add",
        "fr": "Inscrire une candidature au scrutin",
        "en": "Add candidate to ballot",
        "fields": [
          {
            "id": "election_id",
            "fr": "Scrutin",
            "en": "Election",
            "kind": "election",
            "options": []
          },
          {
            "id": "member_id",
            "fr": "Membre candidat (vide pour résolution)",
            "en": "Candidate (blank for resolution)",
            "kind": "member_optional",
            "options": []
          },
          {
            "id": "label",
            "fr": "Nom ou option de résolution",
            "en": "Name or resolution choice",
            "kind": "text",
            "options": []
          }
        ]
      },
      {
        "id": "candidate_qualify",
        "fr": "Valider une candidature",
        "en": "Qualify candidate",
        "fields": [
          {
            "id": "election_id",
            "fr": "Scrutin",
            "en": "Election",
            "kind": "election",
            "options": []
          },
          {
            "id": "candidate_id",
            "fr": "Candidature",
            "en": "Candidate",
            "kind": "candidate",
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
    "actions": [
      {
        "id": "ballot",
        "fr": "Déposer un bulletin nominatif définitif",
        "en": "Cast final named ballot",
        "fields": [
          {
            "id": "election_id",
            "fr": "Scrutin",
            "en": "Election",
            "kind": "election",
            "options": []
          },
          {
            "id": "round",
            "fr": "Tour",
            "en": "Round",
            "kind": "integer",
            "options": []
          },
          {
            "id": "choice",
            "fr": "Choix autorisé",
            "en": "Allowed choice",
            "kind": "choice",
            "options": []
          },
          {
            "id": "confirmed",
            "fr": "Je confirme mon bulletin définitif",
            "en": "I confirm my final ballot",
            "kind": "boolean",
            "options": [
              {
                "value": "true",
                "fr": "Oui",
                "en": "Yes"
              },
              {
                "value": "false",
                "fr": "Non",
                "en": "No"
              }
            ]
          }
        ]
      }
    ]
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
        "fr": "Consigner une observation",
        "en": "Record observation",
        "fields": [
          {
            "id": "election_id",
            "fr": "Scrutin",
            "en": "Election",
            "kind": "election",
            "options": []
          },
          {
            "id": "round",
            "fr": "Tour",
            "en": "Round",
            "kind": "integer",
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
        "fr": "Consigner une observation de second tour",
        "en": "Record runoff observation",
        "fields": [
          {
            "id": "election_id",
            "fr": "Scrutin",
            "en": "Election",
            "kind": "election",
            "options": []
          },
          {
            "id": "round",
            "fr": "Tour",
            "en": "Round",
            "kind": "integer",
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
    "id": "appeals",
    "fr": "Recours électoraux",
    "en": "Election appeals",
    "infoFr": "Contestation selon le règlement ; les résultats et preuves restent historisés.",
    "infoEn": "Appeals under the rules; results and evidence remain versioned.",
    "actions": [
      {
        "id": "election_appeal",
        "fr": "Former un recours électoral",
        "en": "Lodge election appeal",
        "fields": [
          {
            "id": "election_id",
            "fr": "Scrutin",
            "en": "Election",
            "kind": "election",
            "options": []
          },
          {
            "id": "round",
            "fr": "Tour",
            "en": "Round",
            "kind": "integer",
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
            "fr": "Identifiants de preuves (séparés par virgules)",
            "en": "Evidence IDs (comma separated)",
            "kind": "ids_optional",
            "options": []
          }
        ]
      },
      {
        "id": "case_read",
        "fr": "Consulter les réponses et décisions",
        "en": "Read responses and decisions",
        "fields": [
          {
            "id": "record_id",
            "fr": "Dossier",
            "en": "Record",
            "kind": "record",
            "options": []
          }
        ]
      },
      {
        "id": "case_assign",
        "fr": "Affecter le dossier et notifier les parties",
        "en": "Assign case and notify parties",
        "fields": [
          {
            "id": "record_id",
            "fr": "Dossier",
            "en": "Record",
            "kind": "record",
            "options": []
          },
          {
            "id": "version",
            "fr": "Version du dossier",
            "en": "Record version",
            "kind": "integer",
            "options": []
          },
          {
            "id": "respondents",
            "fr": "Identifiants des autres parties",
            "en": "Other party IDs",
            "kind": "ids_optional",
            "options": []
          },
          {
            "id": "no_conflict",
            "fr": "Absence de conflit",
            "en": "No conflict",
            "kind": "boolean",
            "options": [
              {
                "value": "true",
                "fr": "Oui",
                "en": "Yes"
              },
              {
                "value": "false",
                "fr": "Non",
                "en": "No"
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
        "id": "case_response",
        "fr": "Déposer ma réponse contradictoire",
        "en": "Submit my response",
        "fields": [
          {
            "id": "record_id",
            "fr": "Dossier",
            "en": "Record",
            "kind": "record",
            "options": []
          },
          {
            "id": "version",
            "fr": "Version du dossier",
            "en": "Record version",
            "kind": "integer",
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
            "fr": "Identifiants de preuves (séparés par virgules)",
            "en": "Evidence IDs (comma separated)",
            "kind": "ids_optional",
            "options": []
          }
        ]
      },
      {
        "id": "case_mediation",
        "fr": "Consigner la médiation",
        "en": "Record mediation",
        "fields": [
          {
            "id": "record_id",
            "fr": "Dossier",
            "en": "Record",
            "kind": "record",
            "options": []
          },
          {
            "id": "version",
            "fr": "Version du dossier",
            "en": "Record version",
            "kind": "integer",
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
        "id": "case_decision",
        "fr": "Décider du recours",
        "en": "Decide appeal",
        "fields": [
          {
            "id": "record_id",
            "fr": "Dossier",
            "en": "Record",
            "kind": "record",
            "options": []
          },
          {
            "id": "version",
            "fr": "Version du dossier",
            "en": "Record version",
            "kind": "integer",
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
            "id": "outcome",
            "fr": "Issue",
            "en": "Outcome",
            "kind": "select",
            "options": [
              {
                "value": "upheld",
                "fr": "Retenu",
                "en": "Upheld"
              },
              {
                "value": "dismissed",
                "fr": "Rejeté",
                "en": "Dismissed"
              },
              {
                "value": "amended",
                "fr": "Modifié",
                "en": "Amended"
              }
            ]
          },
          {
            "id": "rule_version",
            "fr": "Version du règlement",
            "en": "Rules version",
            "kind": "integer",
            "options": []
          },
          {
            "id": "appeal_until",
            "fr": "Date limite de recours",
            "en": "Appeal deadline",
            "kind": "datetime-local",
            "options": []
          },
          {
            "id": "no_conflict",
            "fr": "Absence de conflit d'intérêts",
            "en": "No conflict of interest",
            "kind": "boolean",
            "options": [
              {
                "value": "true",
                "fr": "Oui",
                "en": "Yes"
              },
              {
                "value": "false",
                "fr": "Non",
                "en": "No"
              }
            ]
          }
        ]
      },
      {
        "id": "case_appeal",
        "fr": "Former un recours",
        "en": "Lodge appeal",
        "fields": [
          {
            "id": "record_id",
            "fr": "Dossier",
            "en": "Record",
            "kind": "record",
            "options": []
          },
          {
            "id": "version",
            "fr": "Version du dossier",
            "en": "Record version",
            "kind": "integer",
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
            "fr": "Identifiants de preuves (séparés par virgules)",
            "en": "Evidence IDs (comma separated)",
            "kind": "ids_optional",
            "options": []
          }
        ]
      },
      {
        "id": "case_appeal_decision",
        "fr": "Statuer en appel",
        "en": "Decide appeal review",
        "fields": [
          {
            "id": "record_id",
            "fr": "Dossier",
            "en": "Record",
            "kind": "record",
            "options": []
          },
          {
            "id": "version",
            "fr": "Version du dossier",
            "en": "Record version",
            "kind": "integer",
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
            "id": "outcome",
            "fr": "Issue",
            "en": "Outcome",
            "kind": "select",
            "options": [
              {
                "value": "upheld",
                "fr": "Retenu",
                "en": "Upheld"
              },
              {
                "value": "dismissed",
                "fr": "Rejeté",
                "en": "Dismissed"
              },
              {
                "value": "amended",
                "fr": "Modifié",
                "en": "Amended"
              }
            ]
          },
          {
            "id": "rule_version",
            "fr": "Version du règlement",
            "en": "Rules version",
            "kind": "integer",
            "options": []
          },
          {
            "id": "appeal_until",
            "fr": "Date limite de recours",
            "en": "Appeal deadline",
            "kind": "datetime-local",
            "options": []
          },
          {
            "id": "no_conflict",
            "fr": "Absence de conflit d'intérêts",
            "en": "No conflict of interest",
            "kind": "boolean",
            "options": [
              {
                "value": "true",
                "fr": "Oui",
                "en": "Yes"
              },
              {
                "value": "false",
                "fr": "Non",
                "en": "No"
              }
            ]
          }
        ]
      },
      {
        "id": "case_finalize",
        "fr": "Clôturer après délai de recours",
        "en": "Finalize after appeal deadline",
        "fields": [
          {
            "id": "record_id",
            "fr": "Dossier",
            "en": "Record",
            "kind": "record",
            "options": []
          },
          {
            "id": "version",
            "fr": "Version du dossier",
            "en": "Record version",
            "kind": "integer",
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
        "id": "mandate_propose",
        "fr": "Proposer un changement de mandat",
        "en": "Propose mandate change",
        "fields": [
          {
            "id": "election_id",
            "fr": "Scrutin",
            "en": "Election",
            "kind": "election",
            "options": []
          },
          {
            "id": "target_member",
            "fr": "Titulaire concerné",
            "en": "Member concerned",
            "kind": "member",
            "options": []
          },
          {
            "id": "old_mandate",
            "fr": "Ancien mandat si nécessaire",
            "en": "Old mandate if applicable",
            "kind": "mandate_optional",
            "options": []
          },
          {
            "id": "role",
            "fr": "Poste (code du règlement)",
            "en": "Office (rules code)",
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
                "value": "appoint",
                "fr": "Nomination",
                "en": "Appointment"
              },
              {
                "value": "renew",
                "fr": "Renouvellement",
                "en": "Renewal"
              },
              {
                "value": "revoke",
                "fr": "Révocation",
                "en": "Revocation"
              },
              {
                "value": "delegate",
                "fr": "Délégation",
                "en": "Delegation"
              }
            ]
          },
          {
            "id": "effective_at",
            "fr": "Date d'effet",
            "en": "Effective date",
            "kind": "datetime-local",
            "options": []
          },
          {
            "id": "expires_at",
            "fr": "Expiration facultative",
            "en": "Optional expiration",
            "kind": "datetime_optional",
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
        "id": "mandate_acceptance",
        "fr": "Répondre au mandat",
        "en": "Respond to mandate",
        "fields": [
          {
            "id": "id",
            "fr": "Proposition",
            "en": "Proposal",
            "kind": "mandate_change",
            "options": []
          },
          {
            "id": "answer",
            "fr": "Réponse",
            "en": "Answer",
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
          }
        ]
      },
      {
        "id": "mandate_approve",
        "fr": "Valider le mandat",
        "en": "Approve mandate",
        "fields": [
          {
            "id": "id",
            "fr": "Proposition",
            "en": "Proposal",
            "kind": "mandate_change",
            "options": []
          },
          {
            "id": "conflicts_checked",
            "fr": "Incompatibilités contrôlées",
            "en": "Conflicts checked",
            "kind": "boolean",
            "options": [
              {
                "value": "true",
                "fr": "Oui",
                "en": "Yes"
              },
              {
                "value": "false",
                "fr": "Non",
                "en": "No"
              }
            ]
          }
        ]
      },
      {
        "id": "mandate_apply",
        "fr": "Appliquer à date d'effet",
        "en": "Apply on effective date",
        "fields": [
          {
            "id": "id",
            "fr": "Proposition",
            "en": "Proposal",
            "kind": "mandate_change",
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
        "id": "handover_propose",
        "fr": "Préparer la bascule des postes",
        "en": "Prepare office transfers",
        "fields": [
          {
            "id": "record_id",
            "fr": "Dossier",
            "en": "Record",
            "kind": "record",
            "options": []
          },
          {
            "id": "effective_at",
            "fr": "Date d'effet",
            "en": "Effective date",
            "kind": "datetime-local",
            "options": []
          },
          {
            "id": "rule_version",
            "fr": "Version du règlement",
            "en": "Rules version",
            "kind": "integer",
            "options": []
          },
          {
            "id": "items",
            "fr": "Postes à basculer : ancien mandat, nouveau membre, scrutin (une ligne par poste)",
            "en": "Transfers: old mandate, new member, election (one line per office)",
            "kind": "handover_items",
            "options": []
          }
        ]
      },
      {
        "id": "handover_consent",
        "fr": "Accepter la passation",
        "en": "Accept handover",
        "fields": [
          {
            "id": "plan_id",
            "fr": "Plan de passation",
            "en": "Handover plan",
            "kind": "plan",
            "options": []
          },
          {
            "id": "old_mandate",
            "fr": "Mandat concerné",
            "en": "Mandate",
            "kind": "mandate",
            "options": []
          },
          {
            "id": "accept",
            "fr": "J'accepte",
            "en": "I accept",
            "kind": "boolean",
            "options": [
              {
                "value": "true",
                "fr": "Oui",
                "en": "Yes"
              },
              {
                "value": "false",
                "fr": "Non",
                "en": "No"
              }
            ]
          }
        ]
      },
      {
        "id": "handover_approve",
        "fr": "Valider inventaire et passation",
        "en": "Approve inventory and handover",
        "fields": [
          {
            "id": "plan_id",
            "fr": "Plan de passation",
            "en": "Handover plan",
            "kind": "plan",
            "options": []
          },
          {
            "id": "conflicts_checked",
            "fr": "Incompatibilités contrôlées",
            "en": "Conflicts checked",
            "kind": "boolean",
            "options": [
              {
                "value": "true",
                "fr": "Oui",
                "en": "Yes"
              },
              {
                "value": "false",
                "fr": "Non",
                "en": "No"
              }
            ]
          },
          {
            "id": "cash_inventory",
            "fr": "Inventaire : caisse, montant constaté, observation (une ligne par caisse)",
            "en": "Inventory: cashbox, observed amount, note (one line per cashbox)",
            "kind": "cash_items",
            "options": []
          }
        ]
      },
      {
        "id": "handover_apply",
        "fr": "Exécuter la bascule validée",
        "en": "Apply approved handover",
        "fields": [
          {
            "id": "plan_id",
            "fr": "Plan de passation",
            "en": "Handover plan",
            "kind": "plan",
            "options": []
          }
        ]
      },
      {
        "id": "handover_minutes",
        "fr": "Publier le PV de passation",
        "en": "Publish handover minutes",
        "fields": [
          {
            "id": "record_id",
            "fr": "Dossier",
            "en": "Record",
            "kind": "record",
            "options": []
          },
          {
            "id": "version",
            "fr": "Version du dossier",
            "en": "Record version",
            "kind": "integer",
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
        "id": "minutes_publish",
        "fr": "Valider et publier le PV",
        "en": "Approve and publish minutes",
        "fields": [
          {
            "id": "record_id",
            "fr": "Dossier",
            "en": "Record",
            "kind": "record",
            "options": []
          },
          {
            "id": "version",
            "fr": "Version du dossier",
            "en": "Record version",
            "kind": "integer",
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
        "id": "document_read",
        "fr": "Consulter et télécharger le PV",
        "en": "Read and download minutes",
        "fields": [
          {
            "id": "id",
            "fr": "Document",
            "en": "Document",
            "kind": "document",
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
        "id": "case_read",
        "fr": "Consulter les réponses et décisions",
        "en": "Read responses and decisions",
        "fields": [
          {
            "id": "record_id",
            "fr": "Dossier",
            "en": "Record",
            "kind": "record",
            "options": []
          }
        ]
      },
      {
        "id": "case_assign",
        "fr": "Affecter le dossier et notifier les parties",
        "en": "Assign case and notify parties",
        "fields": [
          {
            "id": "record_id",
            "fr": "Dossier",
            "en": "Record",
            "kind": "record",
            "options": []
          },
          {
            "id": "version",
            "fr": "Version du dossier",
            "en": "Record version",
            "kind": "integer",
            "options": []
          },
          {
            "id": "respondents",
            "fr": "Identifiants des autres parties",
            "en": "Other party IDs",
            "kind": "ids_optional",
            "options": []
          },
          {
            "id": "no_conflict",
            "fr": "Absence de conflit",
            "en": "No conflict",
            "kind": "boolean",
            "options": [
              {
                "value": "true",
                "fr": "Oui",
                "en": "Yes"
              },
              {
                "value": "false",
                "fr": "Non",
                "en": "No"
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
        "id": "case_response",
        "fr": "Déposer ma réponse contradictoire",
        "en": "Submit my response",
        "fields": [
          {
            "id": "record_id",
            "fr": "Dossier",
            "en": "Record",
            "kind": "record",
            "options": []
          },
          {
            "id": "version",
            "fr": "Version du dossier",
            "en": "Record version",
            "kind": "integer",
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
            "fr": "Identifiants de preuves (séparés par virgules)",
            "en": "Evidence IDs (comma separated)",
            "kind": "ids_optional",
            "options": []
          }
        ]
      },
      {
        "id": "case_mediation",
        "fr": "Consigner la médiation",
        "en": "Record mediation",
        "fields": [
          {
            "id": "record_id",
            "fr": "Dossier",
            "en": "Record",
            "kind": "record",
            "options": []
          },
          {
            "id": "version",
            "fr": "Version du dossier",
            "en": "Record version",
            "kind": "integer",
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
        "id": "case_decision",
        "fr": "Statuer sur le dossier disciplinaire",
        "en": "Decide disciplinary case",
        "fields": [
          {
            "id": "record_id",
            "fr": "Dossier",
            "en": "Record",
            "kind": "record",
            "options": []
          },
          {
            "id": "version",
            "fr": "Version du dossier",
            "en": "Record version",
            "kind": "integer",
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
            "id": "outcome",
            "fr": "Issue",
            "en": "Outcome",
            "kind": "select",
            "options": [
              {
                "value": "upheld",
                "fr": "Retenu",
                "en": "Upheld"
              },
              {
                "value": "dismissed",
                "fr": "Rejeté",
                "en": "Dismissed"
              },
              {
                "value": "amended",
                "fr": "Modifié",
                "en": "Amended"
              }
            ]
          },
          {
            "id": "rule_version",
            "fr": "Version du règlement",
            "en": "Rules version",
            "kind": "integer",
            "options": []
          },
          {
            "id": "appeal_until",
            "fr": "Date limite de recours",
            "en": "Appeal deadline",
            "kind": "datetime-local",
            "options": []
          },
          {
            "id": "no_conflict",
            "fr": "Absence de conflit d'intérêts",
            "en": "No conflict of interest",
            "kind": "boolean",
            "options": [
              {
                "value": "true",
                "fr": "Oui",
                "en": "Yes"
              },
              {
                "value": "false",
                "fr": "Non",
                "en": "No"
              }
            ]
          }
        ]
      },
      {
        "id": "case_appeal",
        "fr": "Former un recours",
        "en": "Lodge appeal",
        "fields": [
          {
            "id": "record_id",
            "fr": "Dossier",
            "en": "Record",
            "kind": "record",
            "options": []
          },
          {
            "id": "version",
            "fr": "Version du dossier",
            "en": "Record version",
            "kind": "integer",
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
            "fr": "Identifiants de preuves (séparés par virgules)",
            "en": "Evidence IDs (comma separated)",
            "kind": "ids_optional",
            "options": []
          }
        ]
      },
      {
        "id": "case_appeal_decision",
        "fr": "Statuer en appel",
        "en": "Decide appeal",
        "fields": [
          {
            "id": "record_id",
            "fr": "Dossier",
            "en": "Record",
            "kind": "record",
            "options": []
          },
          {
            "id": "version",
            "fr": "Version du dossier",
            "en": "Record version",
            "kind": "integer",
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
            "id": "outcome",
            "fr": "Issue",
            "en": "Outcome",
            "kind": "select",
            "options": [
              {
                "value": "upheld",
                "fr": "Retenu",
                "en": "Upheld"
              },
              {
                "value": "dismissed",
                "fr": "Rejeté",
                "en": "Dismissed"
              },
              {
                "value": "amended",
                "fr": "Modifié",
                "en": "Amended"
              }
            ]
          },
          {
            "id": "rule_version",
            "fr": "Version du règlement",
            "en": "Rules version",
            "kind": "integer",
            "options": []
          },
          {
            "id": "appeal_until",
            "fr": "Date limite de recours",
            "en": "Appeal deadline",
            "kind": "datetime-local",
            "options": []
          },
          {
            "id": "no_conflict",
            "fr": "Absence de conflit d'intérêts",
            "en": "No conflict of interest",
            "kind": "boolean",
            "options": [
              {
                "value": "true",
                "fr": "Oui",
                "en": "Yes"
              },
              {
                "value": "false",
                "fr": "Non",
                "en": "No"
              }
            ]
          }
        ]
      },
      {
        "id": "case_finalize",
        "fr": "Clôturer après délai de recours",
        "en": "Finalize after appeal deadline",
        "fields": [
          {
            "id": "record_id",
            "fr": "Dossier",
            "en": "Record",
            "kind": "record",
            "options": []
          },
          {
            "id": "version",
            "fr": "Version du dossier",
            "en": "Record version",
            "kind": "integer",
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
        "id": "trust_read",
        "fr": "Consulter mes deux indices",
        "en": "View my two indexes",
        "fields": []
      },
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
      },
      {
        "id": "case_read",
        "fr": "Consulter les réponses et décisions",
        "en": "Read responses and decisions",
        "fields": [
          {
            "id": "record_id",
            "fr": "Dossier",
            "en": "Record",
            "kind": "record",
            "options": []
          }
        ]
      },
      {
        "id": "case_assign",
        "fr": "Affecter le dossier et notifier les parties",
        "en": "Assign case and notify parties",
        "fields": [
          {
            "id": "record_id",
            "fr": "Dossier",
            "en": "Record",
            "kind": "record",
            "options": []
          },
          {
            "id": "version",
            "fr": "Version du dossier",
            "en": "Record version",
            "kind": "integer",
            "options": []
          },
          {
            "id": "respondents",
            "fr": "Identifiants des autres parties",
            "en": "Other party IDs",
            "kind": "ids_optional",
            "options": []
          },
          {
            "id": "no_conflict",
            "fr": "Absence de conflit",
            "en": "No conflict",
            "kind": "boolean",
            "options": [
              {
                "value": "true",
                "fr": "Oui",
                "en": "Yes"
              },
              {
                "value": "false",
                "fr": "Non",
                "en": "No"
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
        "id": "case_response",
        "fr": "Déposer ma réponse contradictoire",
        "en": "Submit my response",
        "fields": [
          {
            "id": "record_id",
            "fr": "Dossier",
            "en": "Record",
            "kind": "record",
            "options": []
          },
          {
            "id": "version",
            "fr": "Version du dossier",
            "en": "Record version",
            "kind": "integer",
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
            "fr": "Identifiants de preuves (séparés par virgules)",
            "en": "Evidence IDs (comma separated)",
            "kind": "ids_optional",
            "options": []
          }
        ]
      },
      {
        "id": "case_mediation",
        "fr": "Consigner la médiation",
        "en": "Record mediation",
        "fields": [
          {
            "id": "record_id",
            "fr": "Dossier",
            "en": "Record",
            "kind": "record",
            "options": []
          },
          {
            "id": "version",
            "fr": "Version du dossier",
            "en": "Record version",
            "kind": "integer",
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
        "id": "case_decision",
        "fr": "Statuer sur la rectification",
        "en": "Decide correction",
        "fields": [
          {
            "id": "record_id",
            "fr": "Dossier",
            "en": "Record",
            "kind": "record",
            "options": []
          },
          {
            "id": "version",
            "fr": "Version du dossier",
            "en": "Record version",
            "kind": "integer",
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
            "id": "outcome",
            "fr": "Issue",
            "en": "Outcome",
            "kind": "select",
            "options": [
              {
                "value": "upheld",
                "fr": "Retenu",
                "en": "Upheld"
              },
              {
                "value": "dismissed",
                "fr": "Rejeté",
                "en": "Dismissed"
              },
              {
                "value": "amended",
                "fr": "Modifié",
                "en": "Amended"
              }
            ]
          },
          {
            "id": "rule_version",
            "fr": "Version du règlement",
            "en": "Rules version",
            "kind": "integer",
            "options": []
          },
          {
            "id": "appeal_until",
            "fr": "Date limite de recours",
            "en": "Appeal deadline",
            "kind": "datetime-local",
            "options": []
          },
          {
            "id": "no_conflict",
            "fr": "Absence de conflit d'intérêts",
            "en": "No conflict of interest",
            "kind": "boolean",
            "options": [
              {
                "value": "true",
                "fr": "Oui",
                "en": "Yes"
              },
              {
                "value": "false",
                "fr": "Non",
                "en": "No"
              }
            ]
          }
        ]
      },
      {
        "id": "case_finalize",
        "fr": "Clôturer après délai de recours",
        "en": "Finalize after appeal deadline",
        "fields": [
          {
            "id": "record_id",
            "fr": "Dossier",
            "en": "Record",
            "kind": "record",
            "options": []
          },
          {
            "id": "version",
            "fr": "Version du dossier",
            "en": "Record version",
            "kind": "integer",
            "options": []
          }
        ]
      },
      {
        "id": "trust_correct",
        "fr": "Appliquer la rectification approuvée",
        "en": "Apply approved correction",
        "fields": [
          {
            "id": "record_id",
            "fr": "Dossier",
            "en": "Record",
            "kind": "record",
            "options": []
          },
          {
            "id": "version",
            "fr": "Version du dossier",
            "en": "Record version",
            "kind": "integer",
            "options": []
          },
          {
            "id": "fact_id",
            "fr": "Fait à rectifier",
            "en": "Fact ID",
            "kind": "text",
            "options": []
          }
        ]
      },
      {
        "id": "commitment_facts",
        "fr": "Attester les engagements confirmés",
        "en": "Attest verified commitments",
        "fields": [
          {
            "id": "cycle_id",
            "fr": "Cycle clôturé",
            "en": "Closed cycle",
            "kind": "cycle",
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
        "fr": "Autoriser le partage",
        "en": "Authorize sharing",
        "fields": [
          {
            "id": "attributes",
            "fr": "Attributs : history, cycles, turns, score, formula_version, components",
            "en": "Attributes: history, cycles, turns, score, formula_version, components",
            "kind": "csv",
            "options": []
          },
          {
            "id": "recipient",
            "fr": "Destinataire habilité",
            "en": "Authorized recipient",
            "kind": "member",
            "options": []
          },
          {
            "id": "expires_at",
            "fr": "Expiration",
            "en": "Expiry",
            "kind": "datetime-local",
            "options": []
          },
          {
            "id": "consent",
            "fr": "Je consens explicitement",
            "en": "I explicitly consent",
            "kind": "boolean",
            "options": [
              {
                "value": "true",
                "fr": "Oui",
                "en": "Yes"
              },
              {
                "value": "false",
                "fr": "Non",
                "en": "No"
              }
            ]
          }
        ]
      },
      {
        "id": "revoke",
        "fr": "Révoquer le partage",
        "en": "Revoke share",
        "fields": [
          {
            "id": "record_id",
            "fr": "Partage émis",
            "en": "Issued share",
            "kind": "share",
            "options": []
          }
        ]
      },
      {
        "id": "trust_resolve",
        "fr": "Consulter un partage reçu",
        "en": "View received share",
        "fields": [
          {
            "id": "id",
            "fr": "Partage reçu",
            "en": "Received share",
            "kind": "share_received",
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
        "fr": "Générer un certificat de faits vérifiés",
        "en": "Generate verified certificate",
        "fields": [
          {
            "id": "cycle_id",
            "fr": "Cycle clôturé",
            "en": "Closed cycle",
            "kind": "cycle",
            "options": []
          },
          {
            "id": "member_id",
            "fr": "Membre",
            "en": "Member",
            "kind": "member",
            "options": []
          }
        ]
      },
      {
        "id": "certificate_read",
        "fr": "Consulter et télécharger",
        "en": "Read and download",
        "fields": [
          {
            "id": "id",
            "fr": "Certificat",
            "en": "Certificate",
            "kind": "certificate",
            "options": []
          }
        ]
      },
      {
        "id": "verification",
        "fr": "Vérifier une empreinte",
        "en": "Verify fingerprint",
        "fields": [
          {
            "id": "record_id",
            "fr": "Certificat",
            "en": "Certificate",
            "kind": "certificate",
            "options": []
          },
          {
            "id": "fingerprint",
            "fr": "Empreinte",
            "en": "Fingerprint",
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
        "id": "case_read",
        "fr": "Consulter les réponses et décisions",
        "en": "Read responses and decisions",
        "fields": [
          {
            "id": "record_id",
            "fr": "Dossier",
            "en": "Record",
            "kind": "record",
            "options": []
          }
        ]
      },
      {
        "id": "case_assign",
        "fr": "Affecter le dossier et notifier les parties",
        "en": "Assign case and notify parties",
        "fields": [
          {
            "id": "record_id",
            "fr": "Dossier",
            "en": "Record",
            "kind": "record",
            "options": []
          },
          {
            "id": "version",
            "fr": "Version du dossier",
            "en": "Record version",
            "kind": "integer",
            "options": []
          },
          {
            "id": "respondents",
            "fr": "Identifiants des autres parties",
            "en": "Other party IDs",
            "kind": "ids_optional",
            "options": []
          },
          {
            "id": "no_conflict",
            "fr": "Absence de conflit",
            "en": "No conflict",
            "kind": "boolean",
            "options": [
              {
                "value": "true",
                "fr": "Oui",
                "en": "Yes"
              },
              {
                "value": "false",
                "fr": "Non",
                "en": "No"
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
        "id": "case_response",
        "fr": "Déposer ma réponse contradictoire",
        "en": "Submit my response",
        "fields": [
          {
            "id": "record_id",
            "fr": "Dossier",
            "en": "Record",
            "kind": "record",
            "options": []
          },
          {
            "id": "version",
            "fr": "Version du dossier",
            "en": "Record version",
            "kind": "integer",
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
            "fr": "Identifiants de preuves (séparés par virgules)",
            "en": "Evidence IDs (comma separated)",
            "kind": "ids_optional",
            "options": []
          }
        ]
      },
      {
        "id": "case_mediation",
        "fr": "Consigner la médiation",
        "en": "Record mediation",
        "fields": [
          {
            "id": "record_id",
            "fr": "Dossier",
            "en": "Record",
            "kind": "record",
            "options": []
          },
          {
            "id": "version",
            "fr": "Version du dossier",
            "en": "Record version",
            "kind": "integer",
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
        "id": "case_decision",
        "fr": "Rendre une décision motivée",
        "en": "Make reasoned decision",
        "fields": [
          {
            "id": "record_id",
            "fr": "Dossier",
            "en": "Record",
            "kind": "record",
            "options": []
          },
          {
            "id": "version",
            "fr": "Version du dossier",
            "en": "Record version",
            "kind": "integer",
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
            "id": "outcome",
            "fr": "Issue",
            "en": "Outcome",
            "kind": "select",
            "options": [
              {
                "value": "upheld",
                "fr": "Retenu",
                "en": "Upheld"
              },
              {
                "value": "dismissed",
                "fr": "Rejeté",
                "en": "Dismissed"
              },
              {
                "value": "amended",
                "fr": "Modifié",
                "en": "Amended"
              }
            ]
          },
          {
            "id": "rule_version",
            "fr": "Version du règlement",
            "en": "Rules version",
            "kind": "integer",
            "options": []
          },
          {
            "id": "appeal_until",
            "fr": "Date limite de recours",
            "en": "Appeal deadline",
            "kind": "datetime-local",
            "options": []
          },
          {
            "id": "no_conflict",
            "fr": "Absence de conflit d'intérêts",
            "en": "No conflict of interest",
            "kind": "boolean",
            "options": [
              {
                "value": "true",
                "fr": "Oui",
                "en": "Yes"
              },
              {
                "value": "false",
                "fr": "Non",
                "en": "No"
              }
            ]
          }
        ]
      },
      {
        "id": "case_appeal",
        "fr": "Former un recours",
        "en": "Lodge appeal",
        "fields": [
          {
            "id": "record_id",
            "fr": "Dossier",
            "en": "Record",
            "kind": "record",
            "options": []
          },
          {
            "id": "version",
            "fr": "Version du dossier",
            "en": "Record version",
            "kind": "integer",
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
            "fr": "Identifiants de preuves (séparés par virgules)",
            "en": "Evidence IDs (comma separated)",
            "kind": "ids_optional",
            "options": []
          }
        ]
      },
      {
        "id": "case_appeal_decision",
        "fr": "Statuer en appel",
        "en": "Decide appeal",
        "fields": [
          {
            "id": "record_id",
            "fr": "Dossier",
            "en": "Record",
            "kind": "record",
            "options": []
          },
          {
            "id": "version",
            "fr": "Version du dossier",
            "en": "Record version",
            "kind": "integer",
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
            "id": "outcome",
            "fr": "Issue",
            "en": "Outcome",
            "kind": "select",
            "options": [
              {
                "value": "upheld",
                "fr": "Retenu",
                "en": "Upheld"
              },
              {
                "value": "dismissed",
                "fr": "Rejeté",
                "en": "Dismissed"
              },
              {
                "value": "amended",
                "fr": "Modifié",
                "en": "Amended"
              }
            ]
          },
          {
            "id": "rule_version",
            "fr": "Version du règlement",
            "en": "Rules version",
            "kind": "integer",
            "options": []
          },
          {
            "id": "appeal_until",
            "fr": "Date limite de recours",
            "en": "Appeal deadline",
            "kind": "datetime-local",
            "options": []
          },
          {
            "id": "no_conflict",
            "fr": "Absence de conflit d'intérêts",
            "en": "No conflict of interest",
            "kind": "boolean",
            "options": [
              {
                "value": "true",
                "fr": "Oui",
                "en": "Yes"
              },
              {
                "value": "false",
                "fr": "Non",
                "en": "No"
              }
            ]
          }
        ]
      },
      {
        "id": "case_finalize",
        "fr": "Clôturer après délai de recours",
        "en": "Finalize after appeal deadline",
        "fields": [
          {
            "id": "record_id",
            "fr": "Dossier",
            "en": "Record",
            "kind": "record",
            "options": []
          },
          {
            "id": "version",
            "fr": "Version du dossier",
            "en": "Record version",
            "kind": "integer",
            "options": []
          }
        ]
      },
      {
        "id": "evidence_withdraw",
        "fr": "Retirer une preuve avec motif",
        "en": "Withdraw evidence with reason",
        "fields": [
          {
            "id": "id",
            "fr": "Preuve privée",
            "en": "Private evidence",
            "kind": "evidence",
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
const lookupKinds=["member","meeting","record","election","candidate","choice","cycle","mandate","mandate_change","plan","document","share","share_received","certificate","evidence"];
const routes:Record<string,string>={appeal:"election_appeal"};
function convert(field:Field,raw:string):unknown{
 const kind=field.kind.replace(/_optional$/,'');
 if(!raw.trim()&&field.kind.endsWith('_optional'))return kind==='ids'?[]:undefined;
 if(!raw.trim()&&kind==='cash_items')return [];
 if(kind==='boolean')return raw==='true';
 if(kind==='integer'||kind==='number'){const n=Number(raw);if(!raw.trim()||!Number.isFinite(n)||(kind==='integer'&&!Number.isInteger(n)))throw Error(field.fr);return n}
 if(kind==='datetime-local'||kind==='datetime')return new Date(raw).toISOString();
 if(kind==='csv'||kind==='ids')return raw.split(',').map(x=>x.trim()).filter(Boolean);
 if(kind==='handover_items')return raw.split('\n').filter(x=>x.trim()).map(line=>{const [old_mandate,new_member,election_id,...rest]=line.split(',').map(x=>x.trim());if(!old_mandate||!new_member||!election_id||rest.length)throw Error(field.fr);return {old_mandate,new_member,election_id}});
 if(kind==='cash_items')return raw.split('\n').filter(x=>x.trim()).map(line=>{const [cashbox_id,amount,...note]=line.split(',').map(x=>x.trim());if(!cashbox_id||!amount||!Number.isSafeInteger(Number(amount))||Number(amount)<0||!note.join(',').trim())throw Error(field.fr);return {cashbox_id,observed_xaf:Number(amount),note:note.join(',')}});
 return raw.trim();
}
const label=(k:string)=>k.replace(/_/g,' ');
function Data({value}:{value:any}){if(value===null||value===undefined)return <span>—</span>;if(Array.isArray(value))return <ul>{value.map((x,i)=><li key={i}><Data value={x}/></li>)}</ul>;if(typeof value==='object')return <dl>{Object.entries(value).map(([k,v])=><React.Fragment key={k}><dt>{label(k)}</dt><dd><Data value={v}/></dd></React.Fragment>)}</dl>;return <span>{String(value)}</span>}
export function B3Pages({groups,en,call}:{groups:Group[];en:boolean;call:Call}){
 const t=(fr:string,eng:string)=>en?eng:fr;
 const [group,setGroup]=useState(''),[page,setPage]=useState(pages[0].id),[snapshot,setSnapshot]=useState<Snapshot>({}),[actionId,setActionId]=useState(''),[values,setValues]=useState<Record<string,string>>({}),[result,setResult]=useState<any>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[pending,setPending]=useState(false);
 const lock=useRef(false),epoch=useRef(0),request=useRef<{key:string;id:string}|null>(null);
 const selected=pages.find(p=>p.id===page)||pages[0];const action=selected.actions.find(a=>a.id===actionId)||selected.actions[0];
 async function refresh(g:string,e:number){const data=await call('b3_page_read',{group_id:g});if(epoch.current===e)setSnapshot(data)}
 function reset(){epoch.current++;setValues({});setResult(null);setError('');setPending(false);request.current=null}
 useEffect(()=>{if(!group)return;const e=epoch.current;refresh(group,e).catch(()=>{if(epoch.current===e)setError(t('Données indisponibles : moteur B3 non activé ou accès refusé.','Data unavailable: B3 not enabled or access denied.'))});return()=>{epoch.current++}},[group]);
 const setField=(f:Field,value:string)=>{setValues(v=>{const n={...v,[f.id]:value};if(f.id==='election_id'){delete n.choice;delete n.candidate_id;const e=snapshot.election?.find(x=>x.id===value);if(e?.round)n.round=String(e.round)}if(f.id==='record_id'){const r=snapshot.record?.find(x=>x.id===value);if(r?.version)n.version=String(r.version)}return n});setPending(false);request.current=null};
 function options(f:Field):Row[]{const k=f.kind.replace(/_optional$/,'');if(k==='choice'){const el=snapshot.election?.find(x=>x.id===values.election_id);if(!el||el.mode!=='named'||el.state!=='open')return [];return [...(snapshot.candidate||[]).filter(c=>c.election_id===el.id&&c.state==='eligible'),...(el.allow_blank?[{id:'blank',label:t('Blanc','Blank')}]:[]),...(el.allow_abstain?[{id:'abstain',label:t('Abstention','Abstain')}]:[])]}if(k==='candidate')return (snapshot.candidate||[]).filter(x=>x.election_id===values.election_id);if(k==='record'&&page==='handover')return (snapshot.record||[]).filter(x=>x.kind==='handover');if(k==='record'&&page==='minutes')return (snapshot.record||[]).filter(x=>x.kind==='minutes');return snapshot[k]||[]}
 async function submit(){if(!action||!group||lock.current)return;lock.current=true;setBusy(true);setError('');const e=epoch.current;
 try{if(action.id==='ballot'&&(!navigator.onLine||values.confirmed!=='true'))throw Error(t('Connexion et confirmation obligatoires','Connection and confirmation required'));
 const body:Record<string,unknown>={group_id:group};for(const f of action.fields){const v=convert(f,values[f.id]||'');if(v!==undefined)body[f.id]=v}
 const name='b3_'+(routes[action.id]||action.id);const key=JSON.stringify([name,body]);if(request.current?.key!==key)request.current={key,id:crypto.randomUUID()};
 const data=await call(name,body,request.current.id);if(epoch.current===e){setResult(data);setPending(false);setValues({});request.current=null;try{await refresh(group,e)}catch{setError(t('Action enregistrée ; actualisation indisponible.','Action recorded; refresh unavailable.'))}}}
 catch(err){if(epoch.current===e)setError(err instanceof Error?err.message:t('Action refusée','Action refused'))}finally{lock.current=false;setBusy(false)}
 }
 const registerKeys:Record<string,string[]>={meetings:['meeting'],attendance:['meeting'],elections:['election'],candidates:['candidate'],ballot:['election'],results:['results'],appeals:['appeal'],mandates:['mandate','mandate_change'],handover:['plan'],minutes:['document'],discipline:['discipline_case'],trust:['trust'],trust_share:['share','share_received'],certificates:['certificate'],mediation:['case_report','evidence']};
 const lists=registerKeys[page]||[];
 return <section aria-labelledby="b3-title"><h2 id="b3-title">{t('Gouvernance COTIZ','COTIZ governance')}</h2><p role="status">{t('Parcours B3 conditionnés à la disponibilité du service autorisé. Aucun résultat simulé.','B3 workflows require the authorized service. No simulated results.')}</p>
 <label>{t('Tontine','Group')}<select aria-label={t('Tontine','Group')} data-testid="b3-group" disabled={busy} value={group} onChange={e=>{reset();setSnapshot({});setGroup(e.target.value)}}><option value="">{t('Sélectionner une tontine','Select group')}</option>{groups.map(g=><option key={g.id} value={g.id}>{g.dossier?.name||g.id}</option>)}</select></label>
 <nav aria-label={t('Pages de gouvernance','Governance pages')}>{pages.map(p=><button disabled={busy} key={p.id} type="button" aria-current={p.id===page?'page':undefined} onClick={()=>{reset();setPage(p.id);setActionId('')}}>{en?p.en:p.fr}</button>)}</nav>
 <h3>{en?selected.en:selected.fr}</h3><p>{en?selected.infoEn:selected.infoFr}</p>
 {error&&<p role="alert">{error}</p>}<button disabled={!group||busy} onClick={()=>refresh(group,epoch.current).catch(()=>setError(t('Actualisation refusée','Refresh refused')))}>{t('Actualiser','Refresh')}</button>
 {group&&lists.map(k=><section key={k}><h4>{label(k)}</h4>{(snapshot[k]||[]).length===0?<p>{t('Aucun élément accessible','No accessible record')}</p>:(snapshot[k]||[]).map(r=><article key={r.id}><strong>{r.label}</strong> — {r.state||'—'}<Data value={r}/></article>)}</section>)}
 {page==='ballot'&&<p>{t('Scrutin secret indisponible tant que le protocole n’est pas autorisé. Aucun vote hors connexion.','Secret voting unavailable until authorized. No offline voting.')}</p>}
 {action&&<><label>{t('Action métier','Business action')}<select aria-label={t('Action métier','Business action')} data-testid="b3-action" disabled={busy} value={action.id} onChange={e=>{reset();setActionId(e.target.value)}}>{selected.actions.map(a=><option key={a.id} value={a.id}>{en?a.en:a.fr}</option>)}</select></label>
 <form onSubmit={e=>{e.preventDefault();if(group&&!busy)setPending(true)}}>{action.fields.map(f=>{const k=f.kind.replace(/_optional$/,'');const opts=lookupKinds.includes(k)?options(f).map(x=>({value:x.id,fr:x.label,en:x.label})):f.options;const isSelect=lookupKinds.includes(k)||f.kind==='select'||f.kind==='boolean';const optional=f.kind.endsWith('_optional')||f.kind==='cash_items'||f.kind==='optional';return <label key={f.id}>{en?f.en:f.fr}{isSelect?<select aria-label={en?f.en:f.fr} data-testid={'b3-field-'+f.id} disabled={busy} required={!optional} value={values[f.id]||''} onChange={e=>setField(f,e.target.value)}><option value="">{t('Choisir','Choose')}</option>{opts.map(o=><option key={o.value} value={o.value}>{en?o.en:o.fr}</option>)}</select>:['area','ids','ids_optional','csv','handover_items','cash_items'].includes(f.kind)?<textarea aria-label={en?f.en:f.fr} data-testid={'b3-field-'+f.id} disabled={busy} required={!optional} value={values[f.id]||''} onChange={e=>setField(f,e.target.value)} maxLength={4000}/>:<input aria-label={en?f.en:f.fr} data-testid={'b3-field-'+f.id} disabled={busy} required={!optional} type={k==='datetime'||k==='datetime-local'?'datetime-local':k==='date'?'date':k==='number'||k==='integer'?'number':'text'} step={k==='number'?'any':undefined} value={values[f.id]||''} onChange={e=>setField(f,e.target.value)}/>}</label>})}
 <button disabled={!group||busy||pending}>{t('Vérifier et confirmer','Review and confirm')}</button></form>
 {pending&&<section><h4>{t('Confirmer cette action','Confirm this action')}</h4><Data value={values}/><button disabled={busy} onClick={submit}>{t('Confirmer','Confirm')}</button><button disabled={busy} onClick={()=>setPending(false)}>{t('Annuler','Cancel')}</button></section>}</>}
 {result!==null&&<section aria-live="polite"><h4>{t('Réponse du service','Service response')}</h4><Data value={result}/>{(action?.id==='document_read'||action?.id==='certificate_read')&&result?.fingerprint&&result?.facts&&<button onClick={()=>downloadPdf('cotiz-'+result.id+'.pdf','COTIZ — '+(action.id==='document_read'?'PV':'Certificat'),[JSON.stringify(result.facts),String(result.fingerprint)])}>{t('Télécharger le PDF documentaire','Download documentary PDF')}</button>}</section>}
 </section>
}
