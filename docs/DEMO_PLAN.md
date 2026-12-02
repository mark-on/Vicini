# Vicini — Hackathon Demo, Pitch & Compliance Plan (December 2, 2026)

> **Document Role:** Canonical presentation, live demonstration (covering both **Mode A — Traditional Social Platform & Interactive Event Map** and **Mode B — Daily Question & Bounded LLM Social Organizer**), honest disclosure matrix, fallback playbook, and pre-submission compliance guide for **submission by 16:00 CET today (December 2, 2026)** in official repository **`https://github.com/mark-on/Vicini`**.
> **Origin Notice:** Transferred from pre-event planning documentation into `mark-on/Vicini` and updated with the P0 Interactive Event Map live demo flow and offline tile fallback drill.
> **Cross-References:** Execution timeline & `demo-p0-ready` freeze live in [`DEVELOPMENT_ROADMAP.md`](./DEVELOPMENT_ROADMAP.md); Behavioral evaluation in [`AI_BEHAVIOR_EVAL.md`](./AI_BEHAVIOR_EVAL.md); Epistemic honesty rules in [`SOCIAL_PRINCIPLES.md`](./SOCIAL_PRINCIPLES.md) (§2).

---

## 1. Narrative & Live Demo Walkthrough (Adaptable 3–5 Minute Slot)

> **Timing & Presenter Note:** Confirm official pitch duration and speaker split among the three human team members before rehearsal at 15:15. Timestamps below fit a tight **3-minute (180s)** slot and expand smoothly for 4–5 minutes.

| Time | Demo Segment | Live Action & Talking Points |
| --- | --- | --- |
| **0:00 – 0:25** | **1. Human Problem & Two-Mode Vision** | Older adults do not need addictive feeds or surveillance. **Vicini** supports meaningful, voluntary, low-pressure social relationships in **two independent modes**: (A) a complete, senior-accessible traditional social platform with an **Interactive Event Map** usable 100% without AI, and (B) a **Bounded LLM Social Organizer** grounded in a deterministic Social Intelligence Engine and strict ethical/privacy principles. *(Non-clinical; zero unverified health claims.)* |
| **0:25 – 0:55** | **2. Mode A — Interactive Event Map & Manual Participation** | Open Vicini live as **Maria Rossi (70–79, Porta Venezia — synthetic demo profile)**. Highlight accessibility (`>=18px`, high contrast, `>=48px` targets, plain Italian). Open **Eventi** showing the **Interactive Event Map** (public civic venues only, accessible category icons, OSM attribution, manual neighborhood selector, optional opt-in geolocation). Click a marker -> inspect the **Event Preview Card** (title, date/time, public venue, remaining spots) -> click **Partecipa** -> toggle to **Vista Elenco** showing shared live participation state updated instantly, completely without any LLM. |
| **0:55 – 1:25** | **3. Mode B — Daily Question -> Live LLM Organizational Decision** | Return to **Home** and tap **1 illustrated card** on *"Domanda del giorno"* (*"Laboratorio di ceramica"*). Immediately show *"Proposte per te"* adapt: the **LLM Social Organizer** compares Engine-verified feasible alternatives and selects *"Piccolo laboratorio di ceramica per principianti"* (`engineRank: 2`) over a routine `#1` walk—citing grounded Engine evidence (*"In linea con la tua risposta di oggi + piccolo gruppo accessibile"*) rendered by audited server templates, with transparent provenance (*Organizzatore AI*). |
| **1:25 – 2:05** | **4. Mode B — *"Organizza un'attività per me e i miei vicini"* + Consent** | Open *"Organizza con i tuoi vicini"*, select accepted connections **Giuseppe** and **Anna**. Highlight granular consent (Anna's unconsented availability is honestly shown as *"da confermare"*, never secretly read) and pseudonymized zero-PII LLM context. Review the non-binding Draft Card (0 DB writes) -> click **"Conferma, crea evento e invia inviti"** -> show the new event appear on the **Interactive Event Map** -> switch demo persona to **Giuseppe** to show independent invitation acceptance with transactional capacity enforcement. |
| **2:05 – 2:35** | **5. Social Graph, People Discovery & P1 Highlight (If Frozen)** | Briefly open *"Scopri nuove persone"* highlighting **Carlo** (2-hop bridge + past shared event — strictly separating `co_attendance` from friendship). *Only if P1 Caregiver slice was frozen before 15:15:* show Maria toggling granular caregiver scopes & instant revocation (`403`) + non-clinical `😊 / ❔` indicator with zero third-party PII. *(Otherwise show architecture/roadmap slide cleanly — never fake it.)* |
| **2:35 – 3:00** | **6. Architecture Differentiators & Honest Impact** | Summarize: real Mode A usability without AI, Privacy-by-Construction (zero PII or private addresses ever sent to the LLM or shown on the map), closed-world & rationale-coherence validation, graceful offline fallbacks (both LLM -> deterministic fallback AND map tiles -> Accessible List View), and clear epistemic humility (non-clinical product prototype designed for future participatory co-design). |

---

## 2. Honest Disclosure Matrix (Mandatory Transparency)

| Element | Actual Hackathon Status | How We State It Honestly |
| --- | --- | --- |
| SQLite persistence, transactional capacity, **Interactive Event Map + List fallback**, Daily Question idempotency/recency, 6-module Analytical Engine, Layer 4 Validator/Hydrator & offline fallback | **100% Live & Real** | Running locally on `localhost` against seeded SQLite DB with passing automated Vitest tests. |
| Bounded LLM Social Organizer decision (`decisionSource: "llm_organizer"`) | **Live** *(when approved provider key active)* **OR Transparent Local Fallback** | Provenance badge visible live on screen; never disguise `deterministic_fallback` as live LLM inference. |
| Personas (*Maria*, *Giuseppe*, *Anna*, *Carlo*, *Lucia*, *Elena*), public venues & initial events | **100% Synthetic Seed Data** | Explicitly introduced as *"profili ed eventi dimostrativi sintetici"*; public civic/park locations only. |
| Neighbor independent invitation acceptance | **Simulated via Demo Persona Switcher** | Presenter transparently switches demo persona to demonstrate server-enforced independent consent. |
| Map tiles | **OpenStreetMap-Compatible Public Tiles** | Attribution `© OpenStreetMap contributors` displayed visibly; automatic Accessible List View fallback offline. |
| Precise GPS location (caregiver), wearable step count, voice STT/TTS, iterative Engine querying, Full Tool Calling | **Planned / Future Roadmap (or Unapproved)** | Presented strictly as Horizon B roadmap; **never** mocked as working features. |

---

## 3. Live Demo Failure Fallback Playbook

| Failure Mode | Immediate Recovery (<10 Seconds) | Pre-Demo Preparation |
| --- | --- | --- |
| **1. Venue Wi-Fi Drops / OSM Tiles Fail to Load** | Interactive Event Map's `tileerror` guard displays a calm Italian notice and switches cleanly to **Vista Elenco** (100% identical filters, event cards, and join/leave controls). Presenter highlights accessibility-by-design live! | Test offline / blocked tile URL explicitly during `IC-1`. |
| **2. LLM Provider Rate-Limits, Times Out, or Key Unset** | `POST /api/planner/organize` switches seamlessly to validated **`deterministic_fallback`** (`<150ms`) with honest badge *"Modalità guidata locale"*. | Test `VICINI_LLM_PROVIDER=""` offline mode during `IC-1` and rehearsal. |
| **3. Dirty Database State From Practice Runs** | Run `npm run demo:reset` (`<2s`) and reload browser. | Verified in `T2.3` and executed 10 minutes before presenting. |
| **4. Presenter Laptop / Browser Glitch** | Play the **90-second HD backup screen recording** captured right after `demo-p0-ready` freeze at 14:30. | Save backup recording on two team devices right after `IC-1`. |

---

## 4. Pre-Submission Hackathon Compliance Checklist (Verify by 15:30 CET)

- [ ] **Official Repository Cleanliness:** All final code and docs live cleanly in `https://github.com/mark-on/Vicini` with honest Git commit history (zero fabricated dates or rewritten shared history per [`../AGENTS.md`](../AGENTS.md) §13).
- [ ] **Official Regulations Verified (`DEC-16`):** Confirmed 3-person team eligibility, submission platform artifacts, pitch duration, required open-source license file, and AI coding-tool disclosure.
- [ ] **Zero Committed Secrets:** Verified `.env.local` is gitignored and zero API keys appear anywhere in Git history.
- [ ] **OpenStreetMap Attribution & Map Privacy Verified:** Confirmed visible `© OpenStreetMap contributors` attribution, public venues only, zero private home addresses, zero live user locations, and working Accessible List View fallback.
- [ ] **Repository Portability & Clean Run:** Verified fresh `npm install && npm run db:seed && npm run typecheck && npm run lint && npm test && npm run build && npm run demo:smoke` results truthfully.
- [ ] **Non-Clinical & Epistemic Accuracy:** Confirmed zero clinical/diagnostic claims, zero unverified loneliness-reduction claims, and honest disclosure of synthetic demo data.
