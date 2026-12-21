# 15-minute demo script

Before the call: `npm run dev`, open http://localhost:3000, sign in to Neutron once on any `/prescribe/...` page
so the prescriber session is warm. If a sample patient already exists in the sandbox, change its first name
(e.g. "Paige2") so the order card starts clean.

## 1. The problem (2 min)
"Photon screens every prescription against the patient's coded allergies and medications. But intake is messy:
patients write 'sulfa', 'penicillin type antibiotics', 'Advil and that family', and photograph pill bottles.
Someone has to turn that into the right coded entries, and that's slow and easy to get wrong."

## 2. Patient intake (2 min)
Load **Paige Turner**: free-text allergies ("penicillin type antibiotics… sulfa… codeine makes me throw up…
peanuts") and two pill-bottle photos. Add your own mobile number if you'll send. Submit.

## 3. Clinician review (5 min) — the core
Walk the cards top to bottom:
- **Penicillins** recommended for "penicillin type antibiotics" (the class entry, not one ingredient).
- **Sulfa**: Photon's first match was the Bactrim tablet product; the app recommends the ingredient and says so.
- **Codeine**: flagged "sounds like a side effect, not an allergy" → choose *save as a note*.
- **Peanuts**: no drug entry → kept as a note, clearly labelled *not screened*.
- **Pill bottles**: strength read from the photo and matched to the right drug.
- Show that low-confidence items can't be saved until ticked.

## 4. Prescribe (4 min)
Saved → Photon's own card. Allergies chip shows. Add **amoxicillin 500 mg capsule**: the allergy alert
appears. Optionally sign, and **Send** to show the patient's pharmacy text.

Also try Bactrim (sulfamethoxazole-trimethoprim 800-160 tablet): sulfa alert fires.

## 5. Wrap-up (2 min)
How it's built: Photon supplies every candidate entry, the model only picks from that list (validated in code),
and nothing is saved until the clinician confirms.

## Discussion prompts (from the brief)
- **Problem & decisions:** why coding (not drafting): Photon already has AI drafting via MCP; this feeds it
  better data. Catalog-constrained AI, validated ids, clinician confirmation.
- **AI vs humans:** AI reads messy text and photos, translates patient language into search terms and
  recommends one of Photon's options with a reason. Code makes sure every saved id came from Photon.
  Humans confirm each entry, decide allergy vs intolerance, and the prescriber signs.
- **Next:** a screening self-test after saving, visit-to-visit reconciliation, uncoded items into pharmacy notes.
