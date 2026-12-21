import { NextResponse } from "next/server";
import { aiMode, extractIntake, matchCandidates, type MatchRequest } from "@/lib/ai";
import { lookup, type CatalogKind } from "@/lib/photon";
import type { Candidate, IntakeResponse, ReviewItem } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 120;

const MAX_IMAGES = 4;

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { allergyText?: string; medicationText?: string; images?: string[] };
    const images = (body.images ?? []).filter((u) => u.startsWith("data:image/")).slice(0, MAX_IMAGES);

    // 1. AI reads the patient's words and photos.
    const extraction = await extractIntake({
      allergyText: body.allergyText?.trim() ?? "",
      medicationText: body.medicationText?.trim() ?? "",
      images,
    });

    // 2. Photon resolves each search term against its own catalog. Sequential on purpose:
    //    exact-match lookups briefly write to a shared synthetic lookup patient.
    const items: ReviewItem[] = [];
    for (const [i, a] of extraction.allergies.entries()) {
      const resolved = a.kind === "non_drug" ? emptyResolution() : await resolve("allergy", a.searchTerms, a.rxNormIngredient);
      items.push({
        id: `allergy-${i}`,
        kind: "allergy",
        patientWords: a.patientWords,
        source: a.source,
        label: a.substance,
        allergyKind: a.kind,
        reaction: a.reaction,
        likelyIntolerance: a.likelyIntolerance,
        searchTerms: a.searchTerms,
        ...resolved,
        recommendation: null,
      });
    }
    for (const [i, m] of extraction.medications.entries()) {
      const resolved = await resolve("medication", m.searchTerms.length ? m.searchTerms : [m.genericName]);
      items.push({
        id: `medication-${i}`,
        kind: "medication",
        patientWords: m.patientWords,
        source: m.source,
        label: [m.genericName, m.strength, m.form].filter(Boolean).join(" "),
        directions: m.directions,
        searchTerms: m.searchTerms,
        ...resolved,
        recommendation: null,
      });
    }

    // 3. AI recommends one of Photon's candidates per item (validated against Photon's list).
    const requests: MatchRequest[] = items.map((it) => ({
      itemId: it.id,
      kind: it.kind,
      description:
        it.kind === "allergy"
          ? `${it.allergyKind === "drug_class" ? "Drug class allergy" : "Single drug allergy"}: ${it.label}. Patient wrote: "${it.patientWords}"`
          : `Takes ${it.label}. Patient wrote: "${it.patientWords}"`,
      searchTerms: it.searchTerms,
      candidates: it.candidates,
    }));
    const matches = await matchCandidates(requests);
    for (const m of matches) {
      const item = items.find((it) => it.id === m.itemId);
      const chosen = item?.candidates.find((c) => c.value === m.chosenValue);
      if (item && chosen) {
        item.recommendation = { value: chosen.value, displayName: chosen.displayName, confidence: m.confidence, rationale: m.rationale };
      } else if (item) {
        item.lookupNotes.push(m.rationale);
      }
    }

    const response: IntakeResponse = {
      aiMode: aiMode(),
      items,
      noKnownDrugAllergies: extraction.noKnownDrugAllergies,
      unreadable: extraction.unreadable,
    };
    return NextResponse.json(response);
  } catch (err) {
    console.error("[intake]", err);
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}

function emptyResolution() {
  return { candidates: [] as Candidate[], photonFirstOption: null, lookupNotes: ["Not a drug: Photon's catalog has no entry for it, so it can't be screened."] };
}

async function resolve(kind: CatalogKind, terms: string[], rxNormId?: string | null) {
  const candidates: Candidate[] = [];
  const lookupNotes: string[] = [];
  let photonFirstOption: Candidate | null = null;
  const wanted = terms.slice(0, 3);
  for (const term of wanted) {
    const result = await lookup(kind, { name: term });
    if (!photonFirstOption && result.candidates[0]) photonFirstOption = result.candidates[0];
    if (result.outcome === "none" || result.outcome === "error") lookupNotes.push(`"${term}": ${result.photonReason ?? "no match"}`);
    for (const c of result.candidates) if (!candidates.some((x) => x.value === c.value)) candidates.push(c);
  }
  // Photon caps name searches at 20 results in an unstable order, so the plain ingredient can be
  // missing (e.g. "codeine" has 142 matches). An RxNorm code resolves exactly.
  if (rxNormId && /^\d+$/.test(rxNormId)) {
    const result = await lookup(kind, { rxNormId });
    for (const c of result.candidates) if (!candidates.some((x) => x.value === c.value)) candidates.unshift(c);
  }
  // Entries whose name is exactly a search term go first.
  const exact = (c: Candidate) => wanted.some((t) => t.toLowerCase() === c.displayName.toLowerCase());
  candidates.sort((a, b) => Number(exact(b)) - Number(exact(a)));
  return { candidates, photonFirstOption, lookupNotes };
}
