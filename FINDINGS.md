# What I learned about Photon (Neutron sandbox, Dec 20 2026)

All of these were observed against `network.neutron.health/graphql` with a machine token, and the screening
results were confirmed in the embedded Prescribe card (`@photonhealth/react@2.0.0-rc.4`). Scripts that reproduce
them are in `scripts/`.

## 1. Screening went silent once a patient had any medication on file (most important)

| Patient record | Drafted | Alerts |
|---|---|---|
| Allergy: Penicillins | Amoxicillin 500 mg capsule | `MODERATE ALLERGEN` ✅ |
| Allergy: Penicillins + **active lisinopril** | Amoxicillin 500 mg capsule | none ❌ |
| Allergy: Penicillins + **active metformin** | Amoxicillin 500 mg capsule | none ❌ |
| Allergy: Penicillins + **historical lisinopril** | Amoxicillin 500 mg capsule | none ❌ |
| Allergy: Penicillins, then lisinopril added later | Amoxicillin (redrafted) | alert before, none after ❌ |
| No drug allergies + **active warfarin** | Bactrim DS | none ❌ (major, well-known interaction) |

Reproduce: `node scripts/screening-experiment.mjs` and `node scripts/screening-experiment-2.mjs`, `-3.mjs`.

Most real patients take something, so if this also happens in production it would silently remove the safety net
Photon advertises. It may be a sandbox data gap; it should be checked with the Photon team before drawing
conclusions. Either way, an empty `screeningAlerts` array is indistinguishable from "screened and safe". A
`screening: { status: COMPLETE | PARTIAL | UNAVAILABLE }` field would let integrators tell the difference.

## 2. Picking the "obvious" allergen silently disables the warning

Searching allergies for `penicillin` returns 35 matches. The first is **Penicillin**. Coding a penicillin-class
allergy as that entry produced **no alert** for amoxicillin. Coding it as **Penicillins** (the class entry) did.
An integration that takes the top match (or a busy clinician picking the first plausible row) loses the warning
with no error. This is the core problem the app addresses: the AI recommends the class entry for class
allergies and explains why, and a clinician confirms.

## 3. Catalog search is hard to use for allergies

- `sulfa` matches 754 allergens and the first 20 are things like zinc sulfate; `sulfa drugs`, `sulfonamides`,
  `opioids` match nothing. Patients say "sulfa".
- Results are capped at 20 in an unstable order: `codeine` (142 matches) sometimes did not include the plain
  **Codeine** entry at all. RxNorm codes resolve exactly, so the app also asks the model for an RxNorm ingredient
  code and lets Photon resolve it (the clinician still sees and confirms the resolved name).
- Foods (`peanuts`) have no catalog entry, so they can only live in free-text notes, unscreened.
- Medication names must match catalog style: `lisinopril 10mg` → no match, `lisinopril` → 10 options.

## 4. Patient notes were accepted but not stored

`patient(clinical: { notes })` returns the note in the mutation response with no change error, but every later
`get` of that patient returns `notes: null` (checked on 4 patients, created and updated). Anything that can't be
coded (foods, latex, "side effect, not allergy") therefore has nowhere durable to live in Photon. The app keeps
those items itself and labels them on the prescribe page; a persisted note, or a `nonDrugAllergies` list, would
fix it.

## 5. API shape notes

- There is no read-only catalog search. Resolution happens only when writing to a patient, and one unresolved
  entry blocks the **entire** patient write (name, DOB, everything). The app works around this by sending each
  lookup with a sentinel entry that can never match, so nothing is saved; exact matches come back only as
  "blocked", so their ids are recovered by writing to a synthetic "Catalog Lookup" patient and removing them.
  A `catalog(search:, kind:)` query would remove all of that.
- Re-adding an allergy that's already on file returns a `REJECTED` change ("already on file") but still saves the
  rest, which is the right behavior.
- Auth0 always redirects to the site origin after prescriber sign-in, and the client restores the path with
  `history.replaceState`. In a Next.js app that leaves you on the wrong page until a reload; documenting a
  `redirectUri`/`returnTo` option would help.
- Screening alerts are advisory: the prescription could be signed with the moderate allergy alert showing.
  The docs say explicit acknowledgement is planned.

## Where AI helps, and where humans stay in control

- **AI:** reading messy text and pill-bottle photos; translating patient language ("sulfa", "Advil and that
  family") into catalog search terms; recommending one of *Photon's* candidates with a reason; flagging
  "sounds like a side effect, not an allergy".
- **Code, not AI:** every saved id must be one Photon returned for that item (model output is validated);
  nothing is written without clinician confirmation; low-confidence picks require an explicit tick.
- **Humans:** confirm each coded entry, decide allergy vs intolerance, and the prescriber signs in Photon.
  Photon's own rule (machine tokens can never sign) is kept.

## What I'd build next

1. A screening self-test after saving: draft a representative drug for each coded allergy on a scratch patient
   and show "Penicillins → amoxicillin: alert fires ✓", so coverage is verified, not assumed.
2. Re-run intake reconciliation at each visit (diff against what's on file, ask only about changes).
3. Push not-coded items (foods, latex) to the order notes so the pharmacist sees them.
