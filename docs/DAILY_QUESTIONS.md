# Vicini — Daily Question (*Domanda del giorno*) Specification

> **Document Role:** Canonical specification of the **Daily Question** primary product feature (`APPROVED` — P0), its complete end-to-end conceptual lifecycle, resolution of all 7 state/recency/correction rules, and the initial non-executable Editorial Question Catalog for review by Team Member 3 (Psychology student).
> **Cross-References:** Persistence tables live in [`DATA_MODEL.md`](./DATA_MODEL.md); HTTP API contract in [`CONTRACTS.md`](./CONTRACTS.md); Interest weight computation in [`SOCIAL_INTELLIGENCE_ENGINE.md`](./SOCIAL_INTELLIGENCE_ENGINE.md); Accessibility standards in [`PRIVACY_AND_ACCESSIBILITY.md`](./PRIVACY_AND_ACCESSIBILITY.md); Ethical & non-clinical boundaries in [`SOCIAL_PRINCIPLES.md`](./SOCIAL_PRINCIPLES.md).

---

## 1. Confirmed Feature Invariants (`APPROVED` — P0)

The **Daily Question** (*Domanda del giorno*) is a primary product feature placed prominently on the senior Home screen to learn evolving preferences gently and organically without lengthy questionnaires.

1. **One question per local calendar day** (no endless quizzes or gamified streaks).
2. **Single-tap answers** (one large accessible tap records the choice immediately).
3. **Mixed presentation formats:** Illustrated visual choice cards (local SVG assets with clear Italian captions and `alt` text) AND large high-contrast text-option questions.
4. **Always skippable:** A calm, clearly visible *"Salta per oggi"* button with zero guilt, zero penalty, and zero weight mutation.
5. **User-controlled preference correction:** Users can revise today's accidental tap AND can review/suppress or promote inferred preferences in their Profile at any time.
6. **Structured interest learning:** Each option maps deterministically to controlled interest taxonomy tags and bounded weight deltas—never unstructured opaque profiles.
7. **Visible recommendation & LLM planning adaptation:** Answering immediately updates effective interest weights read by the Social Intelligence Engine and surfaces grounded `DAILY_QUESTION_ALIGNMENT` evidence to the LLM Social Organizer.
8. **Zero mandatory LLM generation:** Questions come from a human-authored, reviewed, non-sensitive editorial catalog.

---

## 2. Complete Conceptual Lifecycle

```mermaid
flowchart LR
    A["1. Daily Selection\n(Europe/Rome date + cooldown + least-covered category)"] --> B["2. Accessible Home Card\n(1-tap image/text cards + Skip)"]
    B -->|"Tap option or Skip"| C["3. Server Validation & Storage\n(daily_question_answers UNIQUE user+date)"]
    C -->|"Optional same-day undo/change"| C
    C --> D["4. Dynamic Effective Weights\n(Explicit + Recency-Decayed Answers - User Suppressions)"]
    D --> E["5. Engine Context & Evidence\n(DAILY_QUESTION_ALIGNMENT + boostedByDailyQuestion)"]
    E --> F["6. LLM Social Organizer\n(Evaluates familiar vs fresh interest tradeoff)"]
    D --> G["7. Profile Transparency & Correction\n(User promotes or suppresses any learned tag)"]
    G --> D
```

### Step-by-Step Walkthrough
1. **Question Selection (`GET /api/daily-question/today`):**
   - Server determines `scheduledDate` (`YYYY-MM-DD`) in the user's configured timezone (default `Europe/Rome`; in explicit Demo Mode, an optional validated `dateOverride` allows previewing next-day progression).
   - If a record already exists in `daily_question_answers` for `(userId, scheduledDate)`: return `status: "answered"` or `"skipped"` along with the question and `selectedOptionId`, allowing the Home card to show calm completion feedback plus a same-day *"Cambia risposta di oggi"* option.
   - Otherwise, select one active question deterministically:
     1. Exclude questions answered within the last **30 calendar days**.
     2. Exclude questions skipped within the last **14 calendar days**.
     3. Prefer categories where the user currently has the **fewest** combined explicit + recent Daily Question signals (coverage balancing).
     4. Break ties deterministically using a stable hash of `(userId, scheduledDate, questionId)` so page reloads within the same day always show the **exact same** question until answered or skipped.
     5. If every active question is currently in cooldown, return `status: "exhausted"` with a gentle *"Per ora hai esplorato tutte le domande disponibili — torna presto!"* state (zero error).
2. **Presentation (Home Dashboard):**
   - Rendered near the top of Home in a calm, high-contrast card (`>= 20px` prompt, `2x2` grid of `>= 72px` tall buttons with `>= 12px` spacing, clear visible captions under every illustration, full keyboard navigation).
3. **Submission (`POST /api/daily-question/answer`):**
   - Single tap sends `{ questionId, scheduledDate, status, selectedOptionId?, allowRevision? }`.
   - Server validates active question, valid `optionId` (when `answered`), null `selectedOptionId` (when `skipped`), and current-day date alignment.
4. **Effective Preference Computation (Read-Time, Pure Function):**
   - Never mutates `user_interests` directly. Instead, `computeEffectiveInterestWeights(userId, asOfDate)` dynamically combines explicit interests, exponentially recency-decayed `daily_question_answers`, and user-controlled `user_interest_overrides` (suppressions).
5. **Engine & LLM Organization Influence:**
   - Immediately after submitting an answer, Home refreshes `POST /api/planner/organize` (`discover_activities`).
   - Tags boosted by an answer within the last **7 days** carry `boostedByDailyQuestion: true` in `PlannerContextDTO` and attach typed `DAILY_QUESTION_ALIGNMENT` evidence (`{ interestTag, daysAgo }`) to matching feasible options.
   - The LLM Social Organizer may elevate a matching gentle-stretch activity (e.g., beginner ceramics workshop) using `overrideTopRankReason: "DAILY_QUESTION_PRIORITY"`, validated deterministically against the cited evidence.
6. **User Review & Preference Correction (`/profile`):**
   - The Profile screen displays two clearly separated sections: *"I tuoi interessi scelti"* (explicit) and *"Suggeriti dalle tue risposte giornaliere"* (inferred).
   - For any inferred interest, the senior has two one-tap buttons: **"Aggiungi ai miei interessi"** (promotes to explicit `user_interests`) or **"Non mi interessa più"** (persists suppression in `user_interest_overrides`, immediately stopping past answers from boosting that tag).

---

## 3. Resolution of All 7 Previously Ambiguous / Contradictory Design Rules (`PROPOSED` -> Ready for Approval)

| # | Area | Previous Contradiction / Ambiguity | Authoritative Resolution |
| --- | --- | --- | --- |
| **1** | **Same-Day Answer Revision** | Master Plan mentioned a 5-second undo/change (`allowRevision: true`) while Concise Execution Plan removed `allowRevision` and deferred revision to P1. | **Supported cleanly in P0 via explicit `allowRevision` boolean (default `false`).** Only **today's** `scheduledDate` answer (or skip) for the **same** `questionId` may be revised when `allowRevision: true`. Server updates `status`, `selectedOptionId`, records `revisedAt` and `previousOptionId`, and returns `revisionApplied: true`. Past dates remain immutable. |
| **2** | **Idempotency** | Risk of double-taps returning errors or double-counting interest weight increments. | **Strict replay idempotency via `UNIQUE(userId, scheduledDate)`.** Submitting an identical `(questionId, scheduledDate, status, selectedOptionId)` always returns `200 OK` with `idempotentReplay: true` (regardless of `allowRevision`). Submitting a *conflicting* payload with `allowRevision: false` returns `409 ALREADY_ANSWERED_TODAY`. Because weights are computed from the single row per date, double-taps can **never** inflate weights. |
| **3** | **Skipped Questions** | Unclear whether skipping alters weights, repeats tomorrow, or can be undone same day. | Stored in `daily_question_answers` with `status = "skipped"` and `selectedOptionId = null`. Contributes **zero** weight delta to every tag, satisfies today's daily slot (zero nagging), places the question on a **14-day skip cooldown** (shorter than 30-day answered cooldown), and can be changed to an answer on the same day via `allowRevision: true`. |
| **4** | **Timezone & Date Handling** | Risk of midnight drift or client-clock mismatch corrupting `(userId, scheduledDate)` uniqueness. | Server is the sole authority for local calendar dates using `user.timezone` (default `"Europe/Rome"`). Timestamps (`answeredAt`, `revisedAt`) are stored in ISO-8601 UTC; `scheduledDate` is formatted `YYYY-MM-DD` in `Europe/Rome`. Client `scheduledDate` is validated against today's server local date unless `DEMO_MODE=true` explicitly allows a validated `dateOverride` for multi-day demonstration. |
| **5** | **Preference History** | Master Plan stored derived Daily Question weights inside `user_interests` (`UNIQUE(userId, tag, source)`), which collides whenever two different Daily Questions map to the same tag. | **`user_interests` stores explicit user-selected interests ONLY (`UNIQUE(userId, tag)`).** `daily_question_answers` is the canonical chronological history of Daily Question responses. Derived weights are **never** written into `user_interests`, permanently eliminating collisions and preserving full auditability. |
| **6** | **Recency Weighting** | Needed predictable preference evolution without abruptly forgetting genuine recent interests. | Effective Daily Question contribution for tag $t$ at date $D$ uses smooth exponential decay with a 60-day time constant (half-life $\approx 41.6$ days): $w_u^{\text{dq}}(t) = \sum_{a \in \text{eligible}(u, t)} \Delta(a, t) \cdot \exp(-\text{ageDays}(a, D) / 60)$. Combined with explicit base weight ($0.70$ if tag is explicitly chosen), clamped to $[0, 1]$. Newer answers naturally outrank older ones as tastes evolve. |
| **7** | **User Correction of Inferred Preferences** | Earlier draft lacked a concrete mechanism for a senior to cancel an inferred interest caused by past Daily Question taps. | Dedicated `user_interest_overrides` table (`UNIQUE(userId, tag)`) stores explicit user suppressions (`suppressedAt`). When computing $w_u^{\text{dq}}(t)$, any `daily_question_answers` row with `answeredAt <= suppressedAt` is ignored for tag $t$ without deleting historical records. Users can also promote an inferred tag into explicit `user_interests` or clear a suppression later. |

---

## 4. Non-Executable Editorial Question Catalog (`REQUIRES HUMAN REVIEW` by Team Member 3)

> **Editorial Guidelines:** Every question below is strictly **non-clinical**, **non-intrusive**, written in warm plain Italian (*Linguaggio Chiaro*), avoids stereotypes, and collects zero sensitive personal data (no health diagnoses, medications, finances, politics, religion, home-alone hours, or mood/loneliness screening). **Team Member 3 (Psychology student)** must review, edit, approve, or replace items before they are seeded in `T1.2`.

### Category 1: `cibo_convivialita` (Food & Conviviality)

| ID | Presentation | Prompt (Italian) | Options (Label -> Controlled Interest Mappings) | Review Status |
| --- | --- | --- | --- | --- |
| `dq_01` | `image_cards` | *Quale momento conviviale ti piace di più?* | 1. **Caffè del mattino** (`caffe_chiacchiere` +0.35)<br>2. **Pranzo in compagnia** (`cucina_conviviale` +0.35)<br>3. **Merenda all'aperto** (`caffe_chiacchiere` +0.25, `passeggiate` +0.15)<br>4. **Cucinare insieme** (`cucina_conviviale` +0.40) | `REQUIRES HUMAN REVIEW` |
| `dq_02` | `text_options` | *Se organizzassi un piccolo incontro a tavola, cosa preferiresti?* | 1. **Dolci fatti in casa e tè** (`cucina_conviviale` +0.30, `caffe_chiacchiere` +0.20)<br>2. **Ricette della tradizione** (`cucina_conviviale` +0.40)<br>3. **Un aperitivo leggero** (`caffe_chiacchiere` +0.35)<br>4. **Scambiare ricette tra amici** (`cucina_conviviale` +0.30, `lettura` +0.10) | `REQUIRES HUMAN REVIEW` |
| `dq_03` | `image_cards` | *Quale profumo di cucina ti mette subito di buon umore?* | 1. **Pane e focaccia appena sfornati** (`cucina_conviviale` +0.35)<br>2. **Caffè della moka** (`caffe_chiacchiere` +0.35)<br>3. **Erbe aromatiche fresche** (`giardinaggio` +0.25, `cucina_conviviale` +0.20)<br>4. **Torta fatta in casa** (`cucina_conviviale` +0.30) | `REQUIRES HUMAN REVIEW` |

### Category 2: `movimento_leggero` (Light Movement & Outdoors)

| ID | Presentation | Prompt (Italian) | Options (Label -> Controlled Interest Mappings) | Review Status |
| --- | --- | --- | --- | --- |
| `dq_04` | `image_cards` | *Quale attività all'aria aperta ti piace di più?* | 1. **Passeggiata nel parco** (`passeggiate` +0.40)<br>2. **Ginnastica dolce** (`ginnastica_dolce` +0.40)<br>3. **Cura delle piante** (`giardinaggio` +0.40)<br>4. **Foto di quartiere** (`fotografia` +0.30, `passeggiate` +0.15) | `REQUIRES HUMAN REVIEW` |
| `dq_05` | `text_options` | *In una bella giornata di sole, cosa ti attira di più?* | 1. **Camminare senza fretta** (`passeggiate` +0.40)<br>2. **Sedersi su una panchina a chiacchierare** (`caffe_chiacchiere` +0.35)<br>3. **Visitare un mercato o un orto** (`giardinaggio` +0.25, `cucina_conviviale` +0.20)<br>4. **Un po' di movimento in gruppo** (`ginnastica_dolce` +0.35) | `REQUIRES HUMAN REVIEW` |
| `dq_06` | `text_options` | *Quale ritmo preferisci quando ti muovi in compagnia?* | 1. **Ritmo calmo con soste** (`passeggiate` +0.30, `caffe_chiacchiere` +0.15)<br>2. **Camminata vivace** (`passeggiate` +0.40)<br>3. **Esercizi dolci e rilassanti** (`ginnastica_dolce` +0.40)<br>4. **Attività tranquilla da seduti** (`giochi_carte` +0.20, `lettura` +0.20) | `REQUIRES HUMAN REVIEW` |

### Category 3: `cultura_intrattenimento` (Culture, Reading & Entertainment)

| ID | Presentation | Prompt (Italian) | Options (Label -> Controlled Interest Mappings) | Review Status |
| --- | --- | --- | --- | --- |
| `dq_07` | `text_options` | *Quale genere di film o spettacolo preferisci?* | 1. **Commedie brillanti** (`cinema_teatro` +0.40)<br>2. **Storia e biografie** (`cultura_musei` +0.25, `cinema_teatro` +0.20)<br>3. **Documentari su natura e viaggi** (`cultura_musei` +0.30)<br>4. **Musica e concerti dal vivo** (`musica` +0.40) | `REQUIRES HUMAN REVIEW` |
| `dq_08` | `image_cards` | *Come ti piace trascorrere un pomeriggio culturale?* | 1. **Leggere e parlarne insieme** (`lettura` +0.40)<br>2. **Visitare una mostra o un museo** (`cultura_musei` +0.40)<br>3. **Andare al cinema o a teatro** (`cinema_teatro` +0.40)<br>4. **Ascoltare musica dal vivo** (`musica` +0.40) | `REQUIRES HUMAN REVIEW` |
| `dq_09` | `text_options` | *Che tipo di musica ascolti più volentieri?* | 1. **Canzone italiana d'autore** (`musica` +0.40)<br>2. **Musica classica o lirica** (`musica` +0.35, `cultura_musei` +0.15)<br>3. **Jazz o musica acustica** (`musica` +0.35, `caffe_chiacchiere` +0.10)<br>4. **Preferisco il silenzio o leggere** (`lettura` +0.35) | `REQUIRES HUMAN REVIEW` |

### Category 4: `creativita_scoperta` (Creativity & Gentle Exploration)

| ID | Presentation | Prompt (Italian) | Options (Label -> Controlled Interest Mappings) | Review Status |
| --- | --- | --- | --- | --- |
| `dq_10` | `image_cards` | *Quale nuova attività ti incuriosirebbe provare questa settimana?* | 1. **Laboratorio di ceramica** (`laboratorio_creativo` +0.40)<br>2. **Cucina in compagnia** (`cucina_conviviale` +0.40)<br>3. **Passeggiata fotografica** (`fotografia` +0.35, `passeggiate` +0.15)<br>4. **Gruppo di lettura** (`lettura` +0.40) | `REQUIRES HUMAN REVIEW` *(Primary Demo Question)* |
| `dq_11` | `text_options` | *Tra queste attività manuali o creative, quale ti attira di più?* | 1. **Disegno o acquerello per principianti** (`laboratorio_creativo` +0.40)<br>2. **Rinvasare e curare piante** (`giardinaggio` +0.40)<br>3. **Scattare foto curiose in città** (`fotografia` +0.40)<br>4. **Nessuna di queste, preferisco altro** *(neutral exploration signal, +0.00)* | `REQUIRES HUMAN REVIEW` |
| `dq_12` | `text_options` | *Ti piacerebbe scoprire qualcosa di nuovo nel quartiere?* | 1. **Un piccolo laboratorio pratico** (`laboratorio_creativo` +0.35)<br>2. **Una visita guidata storica** (`cultura_musei` +0.35)<br>3. **Un pomeriggio di giochi da tavolo o carte** (`giochi_carte` +0.35)<br>4. **Preferisco le mie attività abituali** *(advisory familiarity cue, +0.00)* | `REQUIRES HUMAN REVIEW` |

### Category 5: `stile_sociale` (Social Rhythm & Games — Non-Sensitive)

| ID | Presentation | Prompt (Italian) | Options (Label -> Controlled Interest Mappings) | Review Status |
| --- | --- | --- | --- | --- |
| `dq_13` | `text_options` | *In quale tipo di compagnia ti senti più a tuo agio?* | 1. **Chiacchiere tranquille in 2 o 3** (`caffe_chiacchiere` +0.30)<br>2. **Piccolo gruppo intorno a un tavolo** (`giochi_carte` +0.25, `lettura` +0.15)<br>3. **Passeggiata con qualche vicino** (`passeggiate` +0.30)<br>4. **Dipende dal momento** *(neutral, +0.00)* | `REQUIRES HUMAN REVIEW` |
| `dq_14` | `image_cards` | *Quale passatempo rilassante sceglieresti in un pomeriggio di pioggia?* | 1. **Partita a carte o burraco** (`giochi_carte` +0.40)<br>2. **Un buon libro e un tè** (`lettura` +0.35, `caffe_chiacchiere` +0.10)<br>3. **Un bel film in sala** (`cinema_teatro` +0.40)<br>4. **Un lavoretto creativo** (`laboratorio_creativo` +0.35) | `REQUIRES HUMAN REVIEW` |
| `dq_15` | `text_options` | *Come ti piace iniziare una nuova conoscenza?* | 1. **Facendo un'attività pratica insieme** (`laboratorio_creativo` +0.20, `cucina_conviviale` +0.20)<br>2. **Parlando di libri, film o mostre** (`lettura` +0.20, `cultura_musei` +0.20)<br>3. **Camminando all'aperto** (`passeggiate` +0.30)<br>4. **Davanti a un semplice caffè** (`caffe_chiacchiere` +0.35) | `REQUIRES HUMAN REVIEW` |
| `dq_16` | `text_options` | *Quale piccolo piacere rende speciale il fine settimana?* | 1. **Un concerto o spettacolo pomeridiano** (`musica` +0.25, `cinema_teatro` +0.20)<br>2. **Una passeggiata in un parco verde** (`passeggiate` +0.35)<br>3. **Un pranzo o caffè con persone care** (`cucina_conviviale` +0.25, `caffe_chiacchiere` +0.20)<br>4. **Tempo calmo per un hobby** (`giardinaggio` +0.20, `fotografia` +0.20) | `REQUIRES HUMAN REVIEW` |

### Prohibited Question Topics (Hard Editorial Ban)
- Medical diagnoses, mobility disabilities framed clinically, medications, or cognitive testing.
- Psychological mood/loneliness screening (*"Quanto ti senti solo oggi?"* is strictly prohibited!).
- Financial status, pension income, housing ownership, political opinions, or religious beliefs.
- Specific real-time home-alone schedules or street-level location questions.
