# 15-minute demo script

Before the call: `npm run dev`, open http://localhost:3000, sign in to Neutron once on any `/prescribe/...` page
so the prescriber session is warm. If a sample patient already exists in the sandbox, change its first name
(e.g. "Paige2") so the order card starts clean.

## 1. The problem (2 min)
"Photon screens every prescription against the patient's coded allergies and meds. But intake is messy, and
the obvious catalog choice can be wrong: coding a penicillin allergy as 'Penicillin' instead of 'Penicillins'
gave no amoxicillin warning in my tests. The safety check is only as good as the data going in."

## 2. Patient intake (2 min)
Load **Paige Turner**: free-text allergies ("penicillin type antibiotics… sulfa… codeine makes me throw up…
peanuts") and two pill-bottle photos. Add your own mobile number if you'll send. Submit.

## 3. Clinician review (5 min) — the core
Walk the cards top to bottom:
- **Penicillins** recommended for "penicillin type antibiotics" (class entry, not the ingredient).
- **Sulfa**: Photon's first match was the Bactrim tablet product; the app recommends the ingredient and says so.
- **Codeine**: flagged "sounds like a side effect, not an allergy" → choose *save as a note*.
- **Peanuts**: no catalog entry → kept as a note, clearly labelled *not screened*.
- **Pill bottles**: strength read from the photo and matched to the right catalog product.
- Show that low-confidence items can't be saved until ticked. Untick "save medications" (explain finding #1).

## 4. Prescribe (3 min)
Saved → Photon's own card. Allergies chip shows. Add **amoxicillin 500 mg capsule**: the moderate allergen alert
appears. Optionally sign, and **Send** to show the patient's pharmacy text.

Also try Bactrim (sulfamethoxazole-trimethoprim 800-160 tablet): sulfa alert fires.

## 5. The findings (2 min)
Re-run with "save medications" on (or point at FINDINGS.md table): same patient + lisinopril → no alert at all;
warfarin + Bactrim → no alert. "An empty alert list looks exactly like 'safe'. I'd want a screening status field."

## Discussion prompts (from the brief)
- **Problem & decisions:** why coding (not drafting) — Photon already has AI drafting via MCP; this feeds it
  better data. Catalog-constrained AI, validated ids, clinician confirmation.
- **AI vs humans:** see FINDINGS.md "Where AI helps".
- **What I learned / how Photon could improve:** FINDINGS.md 1–5.
- **Next:** screening self-test, visit-to-visit reconciliation, not-coded items into pharmacy notes.
