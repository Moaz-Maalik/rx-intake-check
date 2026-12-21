import "server-only";
import type { Extraction, MatchRequest, MatchResult } from "./ai";
import { SAMPLES } from "./samples";

// Offline mode: used when OPENAI_API_KEY is missing (or AI_MODE=offline).
// - Extraction: recorded results for the bundled synthetic samples only.
// - Matching: a transparent rule-based scorer. It always returns "medium" confidence at best,
//   so the clinician has to confirm every pick.

export function offlineEnabled() {
  return process.env.AI_MODE === "offline" || !process.env.OPENAI_API_KEY;
}

const RECORDED: Record<string, Extraction> = {
  paige: {
    allergies: [
      { patientWords: "penicillin type antibiotics - broke out in hives as a kid", source: "typed", substance: "Penicillin antibiotics", kind: "drug_class", reaction: "hives", likelyIntolerance: false, searchTerms: ["Penicillins"], rxNormIngredient: null },
      { patientWords: "sulfa drugs give me a rash", source: "typed", substance: "Sulfonamide antibiotics (sulfa)", kind: "drug_class", reaction: "rash", likelyIntolerance: false, searchTerms: ["Sulfamethoxazole", "sulfonamide"], rxNormIngredient: "10180" },
      { patientWords: "codeine makes me throw up", source: "typed", substance: "Codeine", kind: "single_drug", reaction: "vomiting", likelyIntolerance: true, searchTerms: ["Codeine"], rxNormIngredient: "2670" },
      { patientWords: "also peanuts!!", source: "typed", substance: "Peanuts", kind: "non_drug", reaction: null, likelyIntolerance: false, searchTerms: [], rxNormIngredient: null },
    ],
    noKnownDrugAllergies: false,
    medications: [
      { patientWords: "LISINOPRIL 10 MG TABLET - TAKE 1 TABLET BY MOUTH EVERY MORNING", source: "photo 1", genericName: "lisinopril", strength: "10 MG", form: "Oral Tablet", directions: "1 tablet by mouth every morning", searchTerms: ["lisinopril"] },
      { patientWords: "METFORMIN HCL 500 MG TABLET - TAKE 1 TABLET BY MOUTH WITH DINNER", source: "photo 2", genericName: "metformin", strength: "500 MG", form: "Oral Tablet", directions: "1 tablet by mouth with dinner", searchTerms: ["metformin"] },
      { patientWords: "tylenol sometimes for headaches", source: "typed", genericName: "acetaminophen", strength: null, form: null, directions: "as needed for headaches", searchTerms: ["acetaminophen"] },
    ],
    unreadable: [],
  },
  marco: {
    allergies: [
      { patientWords: "Advil and that whole family of pain meds (my throat swelled up once)", source: "typed", substance: "NSAIDs (ibuprofen and related)", kind: "drug_class", reaction: "throat swelling", likelyIntolerance: false, searchTerms: ["NSAIDs", "Ibuprofen"], rxNormIngredient: null },
      { patientWords: "Keflex gave me an upset stomach", source: "typed", substance: "Cephalexin (Keflex)", kind: "single_drug", reaction: "upset stomach", likelyIntolerance: true, searchTerms: ["Cephalexin"], rxNormIngredient: "2231" },
    ],
    noKnownDrugAllergies: false,
    medications: [
      { patientWords: "ATORVASTATIN 20 MG TABLET (GENERIC FOR LIPITOR) - TAKE 1 TABLET BY MOUTH AT BEDTIME", source: "photo 1", genericName: "atorvastatin", strength: "20 MG", form: "Oral Tablet", directions: "1 tablet by mouth at bedtime", searchTerms: ["atorvastatin"] },
    ],
    unreadable: [],
  },
};

export function offlineExtract(allergyText: string, medicationText: string): Extraction {
  const sample = SAMPLES.find((s) => s.allergyText.trim() === allergyText.trim() && s.medicationText.trim() === medicationText.trim());
  if (!sample || !RECORDED[sample.key]) {
    throw new Error("Offline mode only knows the bundled sample patients. Add OPENAI_API_KEY to .env.local to read any intake.");
  }
  return RECORDED[sample.key];
}

export function ruleBasedMatch(requests: MatchRequest[]): MatchResult[] {
  return requests
    .filter((r) => r.candidates.length)
    .map((r) => {
      const scored = r.candidates.map((c) => ({ c, score: score(r, c.displayName, c.value) })).sort((a, b) => b.score - a.score);
      const best = scored[0];
      if (!best || best.score < 20) {
        return { itemId: r.itemId, chosenValue: null, confidence: "low" as const, rationale: "No catalog entry clearly fits; choose manually." };
      }
      return {
        itemId: r.itemId,
        chosenValue: best.c.value,
        confidence: "medium" as const,
        rationale: "Rule-based pick (offline mode): closest plain ingredient or class entry. Please confirm.",
      };
    });
}

function score(r: MatchRequest, name: string, value: string) {
  const n = name.toLowerCase();
  const meant = r.description.toLowerCase();
  let s = 0;
  if (n.includes("/")) s -= 50;
  if (n.includes("**")) s -= 60;
  if (r.kind === "allergy" && r.searchTerms.some((t) => t.toLowerCase() === n)) s += 80;
  if (r.kind === "medication" && !value.startsWith("med_")) s -= 25;
  if (r.kind === "allergy") {
    const isClass = meant.startsWith("drug class");
    if (/\d/.test(n)) s -= 40;
    if (isClass && /s$/.test(n) && meant.includes(n.replace(/s$/, ""))) s += 60;
    if (meant.includes(n)) s += 40;
    if (n.split(" ").length === 1) s += 15;
  } else {
    const strength = /(\d+(\.\d+)?)\s*mg/.exec(meant)?.[1];
    const generic = meant.match(/takes ([a-z]+)/)?.[1];
    if (generic && n.includes(generic)) s += 40;
    if (strength && new RegExp(`\\b${strength}\\s*mg\\b`).test(n)) s += 40;
    if (meant.includes("oral tablet") && n.includes("tablet")) s += 10;
    if (/\ber\b|extended/.test(n) && !/\ber\b|extended/.test(meant)) s -= 20;
    if (value.startsWith("med_")) s += 5;
    if (!strength) s -= 30;
  }
  return s - n.length * 0.1;
}
