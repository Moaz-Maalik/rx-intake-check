import type { Demographics } from "./types";

// Synthetic patients only. Bottle photos are generated label images in /public/samples.
export interface Sample {
  key: string;
  title: string;
  blurb: string;
  demographics: Demographics;
  allergyText: string;
  medicationText: string;
  photos: string[];
}

export const SAMPLES: Sample[] = [
  {
    key: "paige",
    title: "Paige Turner",
    blurb: "Messy allergy wording + two pill bottle photos",
    demographics: { firstName: "Paige", lastName: "Turner", dateOfBirth: "1990-01-01", sex: "FEMALE", phone: "" },
    allergyText:
      "penicillin type antibiotics - broke out in hives as a kid. sulfa drugs give me a rash. codeine makes me throw up. also peanuts!!",
    medicationText: "a blood pressure pill every morning and the diabetes one with dinner (see photos). tylenol sometimes for headaches",
    photos: ["/samples/bottle-lisinopril.png", "/samples/bottle-metformin.png"],
  },
  {
    key: "marco",
    title: "Marco Diaz",
    blurb: "Brand names, an NSAID class allergy and a side effect",
    demographics: { firstName: "Marco", lastName: "Diaz", dateOfBirth: "1978-06-22", sex: "MALE", phone: "" },
    allergyText: "Advil and that whole family of pain meds (my throat swelled up once). Keflex gave me an upset stomach.",
    medicationText: "Lipitor 20 mg at night",
    photos: ["/samples/bottle-atorvastatin.png"],
  },
];
