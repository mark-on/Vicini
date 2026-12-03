# Vicini

> **Progetto realizzato per l'hackathon organizzato da Codemotion.**  
> Piattaforma sociale **Italian-first** progettata per aiutare le persone anziane a costruire e mantenere relazioni significative nella vita quotidiana, nel rispetto di autonomia, accessibilità e privacy.

## Perché Vicini

La solitudine e l'isolamento sociale sono tra le sfide più diffuse nella terza età. **Vicini** nasce con l'obiettivo di offrire uno strumento semplice, sicuro e accessibile in italiano per scoprire attività locali, restare in contatto con le persone del proprio quartiere e organizzare incontri reali — mantenendo sempre l'utente senior al centro delle decisioni.

## Funzionalità principali

- **Modalità tradizionale (100% utilizzabile senza AI)**:
  - **Mappa ed elenco eventi** (`/eventi`) con partecipazione e creazione manuale.
  - **Domanda del giorno** (`/home`) per raccogliere preferenze e disponibilità in modo semplice.
  - **Scopri** (`/scopri`) per connessioni e inviti.
  - **Profilo** (`/profilo`) per interessi, quartiere e accessibilità.
- **Vic — Assistente organizzativo opzionale** (`/vic`): propone attività e incontri partendo da preferenze e connessioni autorizzate, con validazione deterministica lato server e conferma esplicita dell'utente.
- **Vista Caregiver** (`/caregiver`): accesso granulare, non clinico e revocabile dall'utente senior.

## Screenshot dell'applicazione

| Domanda del giorno (`/home`) | Eventi (`/eventi`) |
| :---: | :---: |
| ![Domanda del giorno](docs/screenshots/home.png) | ![Eventi](docs/screenshots/eventi.png) |

| Assistente Vic (`/vic`) | Vista Caregiver (`/caregiver`) |
| :---: | :---: |
| ![Assistente Vic](docs/screenshots/vic.png) | ![Vista Caregiver](docs/screenshots/caregiver.png) |

## Stack tecnologico

- **Frontend / Full-stack**: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS
- **Database**: SQLite (`better-sqlite3`) + Drizzle ORM
- **Mappe**: Leaflet / React Leaflet + OpenStreetMap
- **Validazione**: Zod
- **AI**: Google Gemini API (`gemini-3.5-flash-lite`) con `deterministic_fallback` automatico se `GEMINI_API_KEY` non è impostata
- **Test**: Vitest

## Avvio rapido in locale

### Prerequisiti

- Node.js 20+ e `npm`
- *(Opzionale)* Una chiave `GEMINI_API_KEY` per la Generative Language API. Senza chiave l'applicazione funziona comunque in modalità `deterministic_fallback`.

### Passaggi

1. Installa le dipendenze:
   ```bash
   npm install
   ```

2. Crea `.env.local` a partire da `.env.example` (non committare `.env.local`) e imposta, se disponibile, `GEMINI_API_KEY`:
   ```bash
   cp .env.example .env.local
   ```

3. Inizializza e popola il database SQLite locale con i dati demo:
   ```bash
   npm run demo:reset
   ```

4. Avvia l'applicazione:
   - **Sviluppo**:
     ```bash
     npm run dev
     ```
   - **Produzione locale**:
     ```bash
     npx next build --webpack
     npm run start
     ```

5. Apri [http://localhost:3000](http://localhost:3000) e seleziona una persona demo (ad esempio **Maria Rossi** per l'esperienza senior e **Vic**, oppure **Luca Rossi** per la vista caregiver).

## Comandi utili

```bash
npm run typecheck   # Controllo tipi TypeScript
npm run lint        # Verifica ESLint
npm test            # Esecuzione test Vitest
npm run demo:reset  # Ripristino del database demo SQLite
```

## Struttura del repository

- `src/app/` — Pagine App Router (`/home`, `/eventi`, `/vic`, `/scopri`, `/profilo`, `/caregiver`) e API route (`src/app/api/`)
- `src/components/` — Componenti UI accessibili (mappa eventi in `src/components/map/`)
- `src/contracts/` — Contratti condivisi e schemi Zod
- `src/db/` — Schema Drizzle, client SQLite e seed demo
- `src/domain/` & `src/services/` — Regole di dominio e servizi applicativi
- `src/engine/` & `src/planner/` — Motore sociale deterministico, planner LLM, validatore e fallback
- `tests/` — Test automatici Vitest
- `docs/` — Specifiche di prodotto, architettura, contratti e decisioni (`DECISIONS.md`)
- `AGENTS.md` — Protocollo di collaborazione multi-agente
