# Rx Intake Check

A small clinic-side tool built on [Photon](https://rx.dev/docs/introduction): patients describe allergies and
medications in their own words (and photograph pill bottles), AI turns that into **coded** entries from Photon's
catalog, a clinician confirms them, and they're saved on the Photon patient, so Photon's safety screening has
something real to check when the prescriber writes a prescription.

![Photon's screening alert firing on the coded penicillin allergy](docs/screening-alert.jpg)

## Why

Photon screens every prescription against the patient's allergies, medications and conditions, but only
against **coded** entries (see `FINDINGS.md`). Real intake is messy ("sulfa drugs give me a rash"), and the
obvious catalog choice can be the wrong one: coding a penicillin-class allergy as **Penicillin** instead of
**Penicillins** produced no warning for amoxicillin in testing.

## The flow

1. **Patient intake** (the clinic's own form; the patient never signs up for Photon): free-text allergies and
   medications, up to 4 pill-bottle photos.
2. **AI + Photon**: the model extracts items with the patient's exact words, then Photon's catalog supplies
   candidates and the model recommends one per item. The model can only pick from Photon's list.
3. **Clinician review**: each item shows what the patient said, how it was read, and what will be saved.
   Low-confidence picks need an explicit tick; anything uncodable is kept as a note and labelled "not screened".
4. **Save** to the Photon patient by catalog id (`patient` upsert, machine token).
5. **Prescribe** in Photon's embedded `PhotonOrder` card: the prescriber signs in, adds a drug, sees screening
   alerts, signs and sends.

## Run it

Requirements: Node 20+ (tested on Node 25), a free Photon **Neutron** sandbox account.

```bash
npm install
cp .env.example .env.local   # then fill it in (see below)
npm run dev                  # http://localhost:3000
```

`.env.local`:

| Variable | Where |
|---|---|
| `PHOTON_CLIENT_ID`, `PHOTON_CLIENT_SECRET` | Neutron dashboard → Settings → Developers → Machine to Machine |
| `NEXT_PUBLIC_PHOTON_SPA_CLIENT_ID` | Same page → Single Page Application (add `http://localhost:3000` to its whitelisted URLs) |
| `NEXT_PUBLIC_PHOTON_ORG_ID` | Your organization id (`org_…`) |
| `OPENAI_API_KEY` | Optional. Without it the app runs in **offline mode** (below) |
| `OPENAI_MODEL` | Optional, defaults to `gpt-6.2-sol` |

**Offline mode:** with no OpenAI key, the two bundled sample patients use a recorded extraction and a rule-based
matcher. Photon lookups, saving and prescribing are all live. Any other intake needs the key.

Use synthetic patients only. To send an order, the patient needs a mobile number: Photon texts it even in the
sandbox, so use a number you control. Nothing reaches a pharmacy in Neutron.

## Code map

- `src/lib/photon.ts`: GraphQL client, machine-token cache, catalog lookup (see "API shape notes" in FINDINGS.md)
- `src/lib/ai.ts`: extraction (text + images, structured output) and candidate matching, with validation
- `src/lib/offline.ts`: recorded extractions + rule-based matcher
- `src/app/api/intake`, `src/app/api/patient`: the two server routes
- `src/components/ReviewPanel.tsx`: the clinician review screen
- `src/app/prescribe/[patientId]`: Photon's embedded prescribing card
- `scripts/`: GraphQL helpers and the screening experiments behind FINDINGS.md

See `DEMO.md` for the 15-minute walkthrough.
