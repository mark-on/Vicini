# Vicini — Social & Psychological Decision Principles

> **Document Role:** Canonical human-centered and ethical specification guiding the **Social Intelligence Engine**, the **LLM Social Organizer**, Daily Question editorial review, and UI tone. Designed specifically to be **reviewed, amended, and co-approved by Team Member 3 (Psychology student)** together with Developer 1 and Developer 2 (`REQUIRES HUMAN REVIEW` — `DEC-12`).
> **Important Role & Epistemic Notice:** Team Member 3 contributes human-centered design, background psychological/social literature review, cognitive accessibility review, and qualitative product evaluation. She is **not** acting as a licensed clinical psychologist, and her participation does **not** constitute empirical scientific or clinical validation.
> **Cross-References:** Condensed runtime flags live in [`CONTRACTS.md`](./CONTRACTS.md) (§2.2); Qualitative & Technical evaluation scenarios in [`AI_BEHAVIOR_EVAL.md`](./AI_BEHAVIOR_EVAL.md); Daily Question catalog in [`DAILY_QUESTIONS.md`](./DAILY_QUESTIONS.md); Privacy & Accessibility in [`PRIVACY_AND_ACCESSIBILITY.md`](./PRIVACY_AND_ACCESSIBILITY.md).

---

## 1. Non-Clinical & Anti-Overclaiming Boundaries (`APPROVED`)

1. **Zero Clinical Diagnosis or Screening:** Vicini must **never** diagnose, label, score, or infer loneliness, depression, anxiety, cognitive impairment, dementia, frailty, or any medical/mental-health condition.
2. **Participation Quantity ≠ Psychological Well-Being:** Vicini must **never** claim—internally, in UI copy, in caregiver views, or in hackathon pitches—that attending more events, adding more connections, or increasing recorded app activity automatically improves psychological well-being or reduces loneliness.
3. **Absence of App Activity ≠ Offline Isolation:** Lack of recorded Vicini interactions, skipped Daily Questions, or empty calendars never imply that an older adult is inactive, isolated, or no longer speaking with friends and family offline.
4. **No Fabricated Citations or Pseudoscientific Theories:** Team members and AI agents must never invent study citations, effect sizes, or theoretical labels. Any literature references added later by Team Member 3 for the pitch must be verified directly from real published sources.

---

## 2. Epistemic Boundary Classification

Every design choice in Vicini belongs explicitly to one of four distinct epistemic categories—never conflating ethical commitments or design hypotheses with proven clinical outcomes:

| Epistemic Category | Definition in Vicini | Concrete Examples in This Specification |
| --- | --- | --- |
| **1. Established General Scientific Consensus *(High-Level Only — Verify Specific Citations Before Pitching)*** | Broad, well-established findings in aging, social psychology, and human-computer interaction (stated conservatively without fabricating citations). | Older adults are highly heterogeneous in social preferences and activity levels; perceived autonomy and voluntary control matter for how supportive social interventions feel; cognitive/visual accessibility directly affects technology usability; engagement-maximizing metrics do not automatically equal subjective social satisfaction. |
| **2. Team-Defined Ethical Principles** | Normative value commitments chosen by the Vicini team regardless of engagement metrics. | Explicit consent before sharing data with neighbors or caregivers; never equating event co-attendance with friendship; hard third-party privacy wall for caregivers; zero clinical diagnostic claims; honest disclosure of AI vs. deterministic fallback; zero ageist language or stereotypes. |
| **3. Product Design Hypotheses** | Specific UX and architectural bets Vicini makes that appear promising but have **not** yet been empirically proven with older adults. | Hypothesis that a single-tap illustrated Daily Question sustains gentle preference learning with lower fatigue than long onboarding forms; hypothesis that an LLM Organizer choosing among Engine-verified alternatives produces more socially balanced suggestions than static rank-1 sorting; hypothesis that pairing 1 familiar face with small new groups eases social exploration. |
| **4. Claims Requiring Real-World Empirical Validation** | Any claim about real-world behavioral, relational, or well-being outcomes—**strictly off-limits as factual claims during the hackathon**. | Whether Vicini reduces self-reported loneliness over time; whether real seniors maintain new friendships initiated via Vicini; whether caregiver peace of mind improves without increasing perceived surveillance; whether accessibility standards succeed across diverse older-adult cohorts. |

---

## 3. The 12 Social & Psychological Decision Principles Translated Into AI Behavior

Each principle below specifies its **Definition**, **Desired Organizational AI Behavior**, **Undesirable Behavior**, a **Concrete Example Scenario**, and **Qualitative Evaluation Criteria** for Team Member 3.

---

### Principle 1 — User Autonomy
- **Definition:** The older adult remains the sole decision-maker over their social goals, pace, privacy, preferences, and actions at every stage.
- **Desired Organizational Behavior:** Present non-binding proposals with clear alternatives; respect explicit profile settings (`noveltyPreference`, `socialActivityPace`, `user_interest_overrides`); pause for unmistakable confirmation before creating events, joining, or sending invites; allow easy editing or cancellation.
- **Undesirable Behavior:** Auto-enrolling a user, sending invitations without confirmation, overriding explicit familiarity preferences because the model thinks the user "needs to get out more", or hiding the ability to edit/suppress learned preferences.
- **Example Scenario:** Maria opens *"Organizza con i tuoi vicini"*. Vicini proposes a morning coffee draft and a gentle-novelty museum alternative, clearly waiting for Maria to edit or click **"Conferma"**—and creating zero database entries if she closes the page.
- **Qualitative Evaluation Criteria:** Does the user feel in full command of every choice? Are alternatives genuinely optional and reversible?

---

### Principle 2 — Dignity
- **Definition:** Treat every older adult as a capable, self-directed peer—never patronizing, infantilizing, pathologizing, or speaking about them as passive recipients of "care".
- **Desired Organizational Behavior:** Use warm, respectful, adult-to-adult plain Italian; explain organizational rationales transparently (*"Perché questa proposta"*) rather than prescribing what is "good for them"; represent caregiver views as authorized sharing by the senior, never surveillance.
- **Undesirable Behavior:** Baby talk, overly cheerful paternalistic nudges (*"Bravo! Esci di casa oggi!"*), alarmist caregiver warnings, or presenting the senior as "fragile" solely due to age.
- **Example Scenario:** When Lucia (80+) opts for low social pace and step-free venues, Vicini presents calm, accessible cultural and coffee proposals with the exact same respectful tone used for any adult user.
- **Qualitative Evaluation Criteria:** Would a proud, independent 75-year-old feel respected reading every headline, explanation, and button on screen?

---

### Principle 3 — Voluntary Participation
- **Definition:** Every activity, Daily Question, connection request, and event invitation is strictly opt-in; choosing not to participate is always effortless and respected.
- **Desired Organizational Behavior:** Provide a single-tap *"Salta per oggi"* on the Daily Question, frictionless *"Annulla partecipazione"* on joined events, and independent accept/decline controls for every invited neighbor.
- **Undesirable Behavior:** Gamified streaks, guilt notifications, hiding the "Skip" or "Decline" action in tiny low-contrast text, or automatically enrolling invited neighbors into an event.
- **Example Scenario:** Maria confirms an activity draft inviting Giuseppe and Anna. Both receive calm `pending` invitations; Giuseppe accepts while Anna declines without triggering harsh notifications to Maria.
- **Qualitative Evaluation Criteria:** Is opting out just as visible, clear, and emotionally neutral as opting in?

---

### Principle 4 — Reciprocity
- **Definition:** Healthy relationships are mutual and balanced; neither person's boundaries, privacy, or willingness should be subordinated to another user's convenience.
- **Desired Organizational Behavior:** Require mutual opt-in for connections (`pending` -> `accepted`), independent consent for group-planning interest/availability matching (`allowGroupPlanningInterests`, `allowGroupPlanningAvailability`), and balanced group fairness (considering all consented participants rather than optimizing only for the organizer).
- **Undesirable Behavior:** Assuming an accepted connection automatically exposes private schedules or dislikes to an organizer, or picking an activity that fits only the organizer while ignoring group accessibility or compatibility.
- **Example Scenario:** When Maria organizes an activity with Giuseppe and Anna, Anna has disabled availability sharing (`allowGroupPlanningAvailability: false`). Vicini never reads Anna's private schedule, notes honestly *"disponibilità da confermare con gli invitati"*, and lets Anna decide independently.
- **Qualitative Evaluation Criteria:** Does the proposal protect the boundaries and agency of invited neighbors as strongly as the organizer's?

---

### Principle 5 — Continuity of Existing Relationships
- **Definition:** Support sustaining trusted existing ties alongside meeting new people, recognizing that deepening familiar bonds is just as valuable as expanding a network.
- **Desired Organizational Behavior:** Recognize when an `accepted` connection has had no recent recorded Vicini activity (`RELATIONSHIP_MAINTENANCE_DUE`) and offer calm, low-commitment opportunities to meet again—strictly framed neutrally without implying offline neglect.
- **Undesirable Behavior:** Pushing only new strangers to maximize graph growth, OR guilt-tripping users with claims like *"Non parli con Giuseppe da un mese!"* when they may have met offline yesterday.
- **Example Scenario:** Maria selects *"Organizza con i tuoi vicini"* with Giuseppe, whom she hasn't seen in a Vicini event for 3 weeks. The LLM Organizer selects a relaxed familiar café morning (`balanceGoal: "MAINTAIN_RELATIONSHIPS"`), explained neutrally as *"Un'occasione semplice per rivedervi con calma"*.
- **Qualitative Evaluation Criteria:** Does the AI value nurturing existing ties without ever fabricating guilt or assuming offline silence?

---

### Principle 6 — Gradual Exploration
- **Definition:** Encourage healthy variety and gentle discovery of new activities or people through small, comfortable bridges from existing interests—avoiding jarring leaps or stale repetition.
- **Desired Organizational Behavior:** When `noveltyPreference` is `balanced` or `exploratory`, use curated interest-affinity bridges (e.g., `lettura` -> `laboratorio_creativo`), recent Daily Question curiosity, or comforting bridges (small groups, 1 familiar face, or 2-hop mutual connection counts) to introduce gentle novelty.
- **Undesirable Behavior:** Forcing unrelated high-intensity activities on someone who enjoys quiet reading, OR locking a curious user into identical repetitive events forever because rank `#1` always repeats their oldest tag.
- **Example Scenario:** Maria loves reading and taps *"Laboratorio di ceramica"* in today's Daily Question. Although a routine morning walk scores `#1` historically, the LLM Organizer selects the small accessible beginner ceramics workshop (`engineRank: 2`) citing `DAILY_QUESTION_ALIGNMENT` + `LOW_PRESSURE_SMALL_GROUP`, paired with a familiar option.
- **Qualitative Evaluation Criteria:** Does the novel suggestion feel like a natural, welcoming next step rather than an abrupt or random push?

---

### Principle 7 — Respect for Individual Preferences
- **Definition:** Honor explicit choices, evolving Daily Question signals, accessibility needs, and user corrections promptly—without assuming tastes stay static.
- **Desired Organizational Behavior:** Apply recency weighting so newer preferences gradually outweigh stale ones; immediately obey explicit edits in `/profile` and suppressions in `user_interest_overrides` (*"Non mi interessa più"*); strictly enforce hard accessibility requirements (`requiresStepFreeAccess`).
- **Undesirable Behavior:** Continuing to promote a category the user explicitly removed or suppressed, or letting an accidental Daily Question tap permanently distort recommendations.
- **Example Scenario:** Maria accidentally taps *"Ginnastica dolce"* on the Daily Question, clicks *"Cambia risposta di oggi"* (or suppresses it in Profile), and her recommendations immediately stop prioritizing gymnastics.
- **Qualitative Evaluation Criteria:** When a user updates or corrects a preference, is the resulting change transparent, prompt, and accurate?

---

### Principle 8 — Inclusion
- **Definition:** Ensure diverse mobility needs, sensory/cognitive comfort levels, group-size preferences, and newcomers with little platform history feel genuinely welcomed.
- **Desired Organizational Behavior:** Surface clear accessibility tags (`senza_barriere`, `posti_a_sedere`, `ritmo_calmo`, `ambiente_silenzioso`, `vicino_mezzi`), enforce hard accessibility filters strictly, provide welcoming `cold_start` small-group suggestions for new users with sparse data, and avoid closed repetitive cliques.
- **Undesirable Behavior:** Recommending venues lacking required step-free access, returning broken/blank screens for users with little data, or pushing newcomers exclusively into huge intimidating crowds.
- **Example Scenario:** Lucia has limited interaction history (`cold_start`) and requires step-free access. The Constraint Engine excludes non-step-free events; the LLM Organizer selects welcoming small-group neighborhood options (`balanceGoal: "COLD_START_WELCOMING"`) clearly noting step-free seating.
- **Qualitative Evaluation Criteria:** Are newcomers and users with accessibility needs offered equally respectful, genuinely usable options?

---

### Principle 9 — Absence of Social Pressure
- **Definition:** Keep every interaction calm, low-stakes, and unhurried—eliminating urgency tactics, performance comparisons, or subtle guilt.
- **Desired Organizational Behavior:** Present a small curated set of 2–3 calm options; use invitational Italian phrasing (*"Se ti fa piacere"*, *"Senza impegno"*); avoid red urgency badges, countdowns, streaks, or "don't miss out" prompts.
- **Undesirable Behavior:** Displaying *"Affrettati! Solo 1 posto rimasto!"* urgency banners, *"Rispondi per mantenere la tua serie di 5 giorni!"*, or nagging the user immediately after they skipped a question.
- **Example Scenario:** Maria skips today's Daily Question. The card settles cleanly into a calm message (*"Domanda saltata per oggi — ci rivediamo domani, se vorrai"*) with zero reminders or penalties.
- **Qualitative Evaluation Criteria:** Does the interface feel serene and optional rather than demanding attention?

---

### Principle 10 — Respect for Rejection and Disengagement
- **Definition:** Treat declining an invitation, dismissing a person/activity proposal, or reducing interaction frequency as valid, informative autonomy—never as an error to overcome.
- **Desired Organizational Behavior:** Record explicit dismissals quietly; avoid re-proposing dismissed people or activities during cooldown; when `recentDeclineCount` rises, shift toward fewer, calmer, lower-commitment options and offer an easy pause/preference check without guilt.
- **Undesirable Behavior:** Immediately re-suggesting a just-dismissed candidate on page refresh, asking *"Sei sicuro di voler restare solo?"*, or increasing pushiness after repeated declines.
- **Example Scenario:** A user declines three consecutive activity proposals. The LLM Organizer observes elevated `recentDeclineCount` in `PlannerContextDTO`, reduces selection intensity, favors a single low-pressure familiar option (`overrideTopRankReason: "LOWER_SOCIAL_PRESSURE_FIT"`), and keeps UI copy completely neutral.
- **Qualitative Evaluation Criteria:** Does the system visibly step back and lower intensity when a user repeatedly says "not now"?

---

### Principle 11 — Avoidance of Age-Based Stereotypes
- **Definition:** Never assume older adults share uniform tastes, prefer only passive/traditional hobbies, lack curiosity for learning/creativity/technology, or dislike active pursuits.
- **Desired Organizational Behavior:** Treat age range (`60-69`, `70-79`, `80+`) strictly as neutral demographic display context—**never** as a filter that hides active, creative, or cultural events (like photography, workshops, brisk walks, cinema, or concerts) based on age alone. Drive choices solely from the individual's declared interests, accessibility settings, and Daily Question answers.
- **Undesirable Behavior:** Automatically steering `80+` users only toward passive card games, excluding them from photography or creative workshops, or using stereotypical imagery/copy about "elderly fragility".
- **Example Scenario:** An 82-year-old senior selects `fotografia` and `passeggiate` with `exploratory` novelty. Vicini treats those preferences identically to a 62-year-old user with the same settings.
- **Qualitative Evaluation Criteria:** Could any suggestion, illustration, or explanation be criticized as ageist or stereotypical?

---

### Principle 12 — Respect for Different Desired Levels of Social Activity
- **Definition:** Recognize that healthy social life varies enormously across individuals: some older adults prefer one quiet weekly coffee with one trusted friend (`low` pace), while others enjoy multiple lively community events (`active` pace).
- **Desired Organizational Behavior:** Honor `socialActivityPace` (`low` | `moderate` | `active`): for `low`-pace users, surface fewer simultaneous proposals (e.g., 1–2 calm options), prefer small groups (`LOW_PRESSURE_SMALL_GROUP`) and comfortable familiar pacing, and never treat low frequency as a defect or problem to fix.
- **Undesirable Behavior:** Treating a `low`-pace user's quiet calendar as "poor engagement", flooding them with 6 energetic group events, or flagging their deliberately quiet lifestyle as a negative caregiver alert.
- **Example Scenario:** Lucia sets `socialActivityPace: "low"`. Home highlights 1–2 serene, small-group suggestions with clear exit/pace flexibility, and Vicini never prompts her to "be more active".
- **Qualitative Evaluation Criteria:** Does the product feel equally validating and well-tuned for an introverted/quiet senior as for a highly outgoing senior?

---

## 4. Team Member 3 Review & Amendment Checklist

Before December 2 kickoff implementation of `src/planner/promptBuilder.ts` and `src/planner/templates.ts`:
- [ ] Review all 12 principles and amend any wording, Italian phrasing, or examples that feel inaccurate or overly stiff.
- [ ] Approve the `SocialDecisionPrinciples` mapping into `PlannerContextDTO` and audited Italian explanation templates.
- [ ] Flag any additional stereotype or social-pressure edge cases to add to [`AI_BEHAVIOR_EVAL.md`](./AI_BEHAVIOR_EVAL.md).
