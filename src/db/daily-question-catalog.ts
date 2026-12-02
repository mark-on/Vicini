import { DailyQuestionDTOSchema } from "../contracts/daily-question";

// Editorial source: docs/DAILY_QUESTIONS.md, section 4.
export const additionalDailyQuestions = [
  {
    "id": "dq_01",
    "category": "cibo_convivialita",
    "promptIt": "Quale momento conviviale ti piace di più?",
    "presentationType": "text_options",
    "options": [
      {
        "optionId": "dq_01_1",
        "labelIt": "Caffè del mattino",
        "altTextIt": "Caffè del mattino",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "caffe_chiacchiere",
            "delta": 0.35
          }
        ]
      },
      {
        "optionId": "dq_01_2",
        "labelIt": "Pranzo in compagnia",
        "altTextIt": "Pranzo in compagnia",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "cucina_conviviale",
            "delta": 0.35
          }
        ]
      },
      {
        "optionId": "dq_01_3",
        "labelIt": "Merenda all'aperto",
        "altTextIt": "Merenda all'aperto",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "caffe_chiacchiere",
            "delta": 0.25
          },
          {
            "tag": "passeggiate",
            "delta": 0.15
          }
        ]
      },
      {
        "optionId": "dq_01_4",
        "labelIt": "Cucinare insieme",
        "altTextIt": "Cucinare insieme",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "cucina_conviviale",
            "delta": 0.4
          }
        ]
      }
    ]
  },
  {
    "id": "dq_02",
    "category": "cibo_convivialita",
    "promptIt": "Se organizzassi un piccolo incontro a tavola, cosa preferiresti?",
    "presentationType": "text_options",
    "options": [
      {
        "optionId": "dq_02_1",
        "labelIt": "Dolci fatti in casa e tè",
        "altTextIt": "Dolci fatti in casa e tè",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "cucina_conviviale",
            "delta": 0.3
          },
          {
            "tag": "caffe_chiacchiere",
            "delta": 0.2
          }
        ]
      },
      {
        "optionId": "dq_02_2",
        "labelIt": "Ricette della tradizione",
        "altTextIt": "Ricette della tradizione",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "cucina_conviviale",
            "delta": 0.4
          }
        ]
      },
      {
        "optionId": "dq_02_3",
        "labelIt": "Un aperitivo leggero",
        "altTextIt": "Un aperitivo leggero",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "caffe_chiacchiere",
            "delta": 0.35
          }
        ]
      },
      {
        "optionId": "dq_02_4",
        "labelIt": "Scambiare ricette tra amici",
        "altTextIt": "Scambiare ricette tra amici",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "cucina_conviviale",
            "delta": 0.3
          },
          {
            "tag": "lettura",
            "delta": 0.1
          }
        ]
      }
    ]
  },
  {
    "id": "dq_03",
    "category": "cibo_convivialita",
    "promptIt": "Quale profumo di cucina ti mette subito di buon umore?",
    "presentationType": "text_options",
    "options": [
      {
        "optionId": "dq_03_1",
        "labelIt": "Pane e focaccia appena sfornati",
        "altTextIt": "Pane e focaccia appena sfornati",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "cucina_conviviale",
            "delta": 0.35
          }
        ]
      },
      {
        "optionId": "dq_03_2",
        "labelIt": "Caffè della moka",
        "altTextIt": "Caffè della moka",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "caffe_chiacchiere",
            "delta": 0.35
          }
        ]
      },
      {
        "optionId": "dq_03_3",
        "labelIt": "Erbe aromatiche fresche",
        "altTextIt": "Erbe aromatiche fresche",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "giardinaggio",
            "delta": 0.25
          },
          {
            "tag": "cucina_conviviale",
            "delta": 0.2
          }
        ]
      },
      {
        "optionId": "dq_03_4",
        "labelIt": "Torta fatta in casa",
        "altTextIt": "Torta fatta in casa",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "cucina_conviviale",
            "delta": 0.3
          }
        ]
      }
    ]
  },
  {
    "id": "dq_04",
    "category": "movimento_leggero",
    "promptIt": "Quale attività all'aria aperta ti piace di più?",
    "presentationType": "text_options",
    "options": [
      {
        "optionId": "dq_04_1",
        "labelIt": "Passeggiata nel parco",
        "altTextIt": "Passeggiata nel parco",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "passeggiate",
            "delta": 0.4
          }
        ]
      },
      {
        "optionId": "dq_04_2",
        "labelIt": "Ginnastica dolce",
        "altTextIt": "Ginnastica dolce",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "ginnastica_dolce",
            "delta": 0.4
          }
        ]
      },
      {
        "optionId": "dq_04_3",
        "labelIt": "Cura delle piante",
        "altTextIt": "Cura delle piante",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "giardinaggio",
            "delta": 0.4
          }
        ]
      },
      {
        "optionId": "dq_04_4",
        "labelIt": "Foto di quartiere",
        "altTextIt": "Foto di quartiere",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "fotografia",
            "delta": 0.3
          },
          {
            "tag": "passeggiate",
            "delta": 0.15
          }
        ]
      }
    ]
  },
  {
    "id": "dq_05",
    "category": "movimento_leggero",
    "promptIt": "In una bella giornata di sole, cosa ti attira di più?",
    "presentationType": "text_options",
    "options": [
      {
        "optionId": "dq_05_1",
        "labelIt": "Camminare senza fretta",
        "altTextIt": "Camminare senza fretta",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "passeggiate",
            "delta": 0.4
          }
        ]
      },
      {
        "optionId": "dq_05_2",
        "labelIt": "Sedersi su una panchina a chiacchierare",
        "altTextIt": "Sedersi su una panchina a chiacchierare",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "caffe_chiacchiere",
            "delta": 0.35
          }
        ]
      },
      {
        "optionId": "dq_05_3",
        "labelIt": "Visitare un mercato o un orto",
        "altTextIt": "Visitare un mercato o un orto",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "giardinaggio",
            "delta": 0.25
          },
          {
            "tag": "cucina_conviviale",
            "delta": 0.2
          }
        ]
      },
      {
        "optionId": "dq_05_4",
        "labelIt": "Un po' di movimento in gruppo",
        "altTextIt": "Un po' di movimento in gruppo",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "ginnastica_dolce",
            "delta": 0.35
          }
        ]
      }
    ]
  },
  {
    "id": "dq_06",
    "category": "movimento_leggero",
    "promptIt": "Quale ritmo preferisci quando ti muovi in compagnia?",
    "presentationType": "text_options",
    "options": [
      {
        "optionId": "dq_06_1",
        "labelIt": "Ritmo calmo con soste",
        "altTextIt": "Ritmo calmo con soste",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "passeggiate",
            "delta": 0.3
          },
          {
            "tag": "caffe_chiacchiere",
            "delta": 0.15
          }
        ]
      },
      {
        "optionId": "dq_06_2",
        "labelIt": "Camminata vivace",
        "altTextIt": "Camminata vivace",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "passeggiate",
            "delta": 0.4
          }
        ]
      },
      {
        "optionId": "dq_06_3",
        "labelIt": "Esercizi dolci e rilassanti",
        "altTextIt": "Esercizi dolci e rilassanti",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "ginnastica_dolce",
            "delta": 0.4
          }
        ]
      },
      {
        "optionId": "dq_06_4",
        "labelIt": "Attività tranquilla da seduti",
        "altTextIt": "Attività tranquilla da seduti",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "giochi_carte",
            "delta": 0.2
          },
          {
            "tag": "lettura",
            "delta": 0.2
          }
        ]
      }
    ]
  },
  {
    "id": "dq_07",
    "category": "cultura_intrattenimento",
    "promptIt": "Quale genere di film o spettacolo preferisci?",
    "presentationType": "text_options",
    "options": [
      {
        "optionId": "dq_07_1",
        "labelIt": "Commedie brillanti",
        "altTextIt": "Commedie brillanti",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "cinema_teatro",
            "delta": 0.4
          }
        ]
      },
      {
        "optionId": "dq_07_2",
        "labelIt": "Storia e biografie",
        "altTextIt": "Storia e biografie",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "cultura_musei",
            "delta": 0.25
          },
          {
            "tag": "cinema_teatro",
            "delta": 0.2
          }
        ]
      },
      {
        "optionId": "dq_07_3",
        "labelIt": "Documentari su natura e viaggi",
        "altTextIt": "Documentari su natura e viaggi",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "cultura_musei",
            "delta": 0.3
          }
        ]
      },
      {
        "optionId": "dq_07_4",
        "labelIt": "Musica e concerti dal vivo",
        "altTextIt": "Musica e concerti dal vivo",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "musica",
            "delta": 0.4
          }
        ]
      }
    ]
  },
  {
    "id": "dq_08",
    "category": "cultura_intrattenimento",
    "promptIt": "Come ti piace trascorrere un pomeriggio culturale?",
    "presentationType": "text_options",
    "options": [
      {
        "optionId": "dq_08_1",
        "labelIt": "Leggere e parlarne insieme",
        "altTextIt": "Leggere e parlarne insieme",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "lettura",
            "delta": 0.4
          }
        ]
      },
      {
        "optionId": "dq_08_2",
        "labelIt": "Visitare una mostra o un museo",
        "altTextIt": "Visitare una mostra o un museo",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "cultura_musei",
            "delta": 0.4
          }
        ]
      },
      {
        "optionId": "dq_08_3",
        "labelIt": "Andare al cinema o a teatro",
        "altTextIt": "Andare al cinema o a teatro",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "cinema_teatro",
            "delta": 0.4
          }
        ]
      },
      {
        "optionId": "dq_08_4",
        "labelIt": "Ascoltare musica dal vivo",
        "altTextIt": "Ascoltare musica dal vivo",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "musica",
            "delta": 0.4
          }
        ]
      }
    ]
  },
  {
    "id": "dq_09",
    "category": "cultura_intrattenimento",
    "promptIt": "Che tipo di musica ascolti più volentieri?",
    "presentationType": "text_options",
    "options": [
      {
        "optionId": "dq_09_1",
        "labelIt": "Canzone italiana d'autore",
        "altTextIt": "Canzone italiana d'autore",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "musica",
            "delta": 0.4
          }
        ]
      },
      {
        "optionId": "dq_09_2",
        "labelIt": "Musica classica o lirica",
        "altTextIt": "Musica classica o lirica",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "musica",
            "delta": 0.35
          },
          {
            "tag": "cultura_musei",
            "delta": 0.15
          }
        ]
      },
      {
        "optionId": "dq_09_3",
        "labelIt": "Jazz o musica acustica",
        "altTextIt": "Jazz o musica acustica",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "musica",
            "delta": 0.35
          },
          {
            "tag": "caffe_chiacchiere",
            "delta": 0.1
          }
        ]
      },
      {
        "optionId": "dq_09_4",
        "labelIt": "Preferisco il silenzio o leggere",
        "altTextIt": "Preferisco il silenzio o leggere",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "lettura",
            "delta": 0.35
          }
        ]
      }
    ]
  },
  {
    "id": "dq_11",
    "category": "creativita_scoperta",
    "promptIt": "Tra queste attività manuali o creative, quale ti attira di più?",
    "presentationType": "text_options",
    "options": [
      {
        "optionId": "dq_11_1",
        "labelIt": "Disegno o acquerello per principianti",
        "altTextIt": "Disegno o acquerello per principianti",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "laboratorio_creativo",
            "delta": 0.4
          }
        ]
      },
      {
        "optionId": "dq_11_2",
        "labelIt": "Rinvasare e curare piante",
        "altTextIt": "Rinvasare e curare piante",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "giardinaggio",
            "delta": 0.4
          }
        ]
      },
      {
        "optionId": "dq_11_3",
        "labelIt": "Scattare foto curiose in città",
        "altTextIt": "Scattare foto curiose in città",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "fotografia",
            "delta": 0.4
          }
        ]
      },
      {
        "optionId": "dq_11_4",
        "labelIt": "Nessuna di queste, preferisco altro",
        "altTextIt": "Nessuna di queste, preferisco altro",
        "imageAssetPath": null,
        "interestMappings": []
      }
    ]
  },
  {
    "id": "dq_12",
    "category": "creativita_scoperta",
    "promptIt": "Ti piacerebbe scoprire qualcosa di nuovo nel quartiere?",
    "presentationType": "text_options",
    "options": [
      {
        "optionId": "dq_12_1",
        "labelIt": "Un piccolo laboratorio pratico",
        "altTextIt": "Un piccolo laboratorio pratico",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "laboratorio_creativo",
            "delta": 0.35
          }
        ]
      },
      {
        "optionId": "dq_12_2",
        "labelIt": "Una visita guidata storica",
        "altTextIt": "Una visita guidata storica",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "cultura_musei",
            "delta": 0.35
          }
        ]
      },
      {
        "optionId": "dq_12_3",
        "labelIt": "Un pomeriggio di giochi da tavolo o carte",
        "altTextIt": "Un pomeriggio di giochi da tavolo o carte",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "giochi_carte",
            "delta": 0.35
          }
        ]
      },
      {
        "optionId": "dq_12_4",
        "labelIt": "Preferisco le mie attività abituali",
        "altTextIt": "Preferisco le mie attività abituali",
        "imageAssetPath": null,
        "interestMappings": []
      }
    ]
  },
  {
    "id": "dq_13",
    "category": "stile_sociale",
    "promptIt": "In quale tipo di compagnia ti senti più a tuo agio?",
    "presentationType": "text_options",
    "options": [
      {
        "optionId": "dq_13_1",
        "labelIt": "Chiacchiere tranquille in 2 o 3",
        "altTextIt": "Chiacchiere tranquille in 2 o 3",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "caffe_chiacchiere",
            "delta": 0.3
          }
        ]
      },
      {
        "optionId": "dq_13_2",
        "labelIt": "Piccolo gruppo intorno a un tavolo",
        "altTextIt": "Piccolo gruppo intorno a un tavolo",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "giochi_carte",
            "delta": 0.25
          },
          {
            "tag": "lettura",
            "delta": 0.15
          }
        ]
      },
      {
        "optionId": "dq_13_3",
        "labelIt": "Passeggiata con qualche vicino",
        "altTextIt": "Passeggiata con qualche vicino",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "passeggiate",
            "delta": 0.3
          }
        ]
      },
      {
        "optionId": "dq_13_4",
        "labelIt": "Dipende dal momento",
        "altTextIt": "Dipende dal momento",
        "imageAssetPath": null,
        "interestMappings": []
      }
    ]
  },
  {
    "id": "dq_14",
    "category": "stile_sociale",
    "promptIt": "Quale passatempo rilassante sceglieresti in un pomeriggio di pioggia?",
    "presentationType": "text_options",
    "options": [
      {
        "optionId": "dq_14_1",
        "labelIt": "Partita a carte o burraco",
        "altTextIt": "Partita a carte o burraco",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "giochi_carte",
            "delta": 0.4
          }
        ]
      },
      {
        "optionId": "dq_14_2",
        "labelIt": "Un buon libro e un tè",
        "altTextIt": "Un buon libro e un tè",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "lettura",
            "delta": 0.35
          },
          {
            "tag": "caffe_chiacchiere",
            "delta": 0.1
          }
        ]
      },
      {
        "optionId": "dq_14_3",
        "labelIt": "Un bel film in sala",
        "altTextIt": "Un bel film in sala",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "cinema_teatro",
            "delta": 0.4
          }
        ]
      },
      {
        "optionId": "dq_14_4",
        "labelIt": "Un lavoretto creativo",
        "altTextIt": "Un lavoretto creativo",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "laboratorio_creativo",
            "delta": 0.35
          }
        ]
      }
    ]
  },
  {
    "id": "dq_15",
    "category": "stile_sociale",
    "promptIt": "Come ti piace iniziare una nuova conoscenza?",
    "presentationType": "text_options",
    "options": [
      {
        "optionId": "dq_15_1",
        "labelIt": "Facendo un'attività pratica insieme",
        "altTextIt": "Facendo un'attività pratica insieme",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "laboratorio_creativo",
            "delta": 0.2
          },
          {
            "tag": "cucina_conviviale",
            "delta": 0.2
          }
        ]
      },
      {
        "optionId": "dq_15_2",
        "labelIt": "Parlando di libri, film o mostre",
        "altTextIt": "Parlando di libri, film o mostre",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "lettura",
            "delta": 0.2
          },
          {
            "tag": "cultura_musei",
            "delta": 0.2
          }
        ]
      },
      {
        "optionId": "dq_15_3",
        "labelIt": "Camminando all'aperto",
        "altTextIt": "Camminando all'aperto",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "passeggiate",
            "delta": 0.3
          }
        ]
      },
      {
        "optionId": "dq_15_4",
        "labelIt": "Davanti a un semplice caffè",
        "altTextIt": "Davanti a un semplice caffè",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "caffe_chiacchiere",
            "delta": 0.35
          }
        ]
      }
    ]
  },
  {
    "id": "dq_16",
    "category": "stile_sociale",
    "promptIt": "Quale piccolo piacere rende speciale il fine settimana?",
    "presentationType": "text_options",
    "options": [
      {
        "optionId": "dq_16_1",
        "labelIt": "Un concerto o spettacolo pomeridiano",
        "altTextIt": "Un concerto o spettacolo pomeridiano",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "musica",
            "delta": 0.25
          },
          {
            "tag": "cinema_teatro",
            "delta": 0.2
          }
        ]
      },
      {
        "optionId": "dq_16_2",
        "labelIt": "Una passeggiata in un parco verde",
        "altTextIt": "Una passeggiata in un parco verde",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "passeggiate",
            "delta": 0.35
          }
        ]
      },
      {
        "optionId": "dq_16_3",
        "labelIt": "Un pranzo o caffè con persone care",
        "altTextIt": "Un pranzo o caffè con persone care",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "cucina_conviviale",
            "delta": 0.25
          },
          {
            "tag": "caffe_chiacchiere",
            "delta": 0.2
          }
        ]
      },
      {
        "optionId": "dq_16_4",
        "labelIt": "Tempo calmo per un hobby",
        "altTextIt": "Tempo calmo per un hobby",
        "imageAssetPath": null,
        "interestMappings": [
          {
            "tag": "giardinaggio",
            "delta": 0.2
          },
          {
            "tag": "fotografia",
            "delta": 0.2
          }
        ]
      }
    ]
  }
].map((question) => DailyQuestionDTOSchema.parse(question));
