// Shapes shared by the API routes and the UI.

export interface Candidate {
  displayName: string;
  value: string;
}

export interface ReviewItem {
  id: string;
  kind: "allergy" | "medication";
  patientWords: string;
  source: string;
  label: string; // what the patient meant, in clinical terms
  allergyKind?: "single_drug" | "drug_class" | "non_drug";
  reaction?: string | null;
  likelyIntolerance?: boolean;
  directions?: string | null;
  searchTerms: string[];
  candidates: Candidate[];
  photonFirstOption: Candidate | null; // what a "just take the top match" integration would save
  recommendation: { value: string; displayName: string; confidence: "high" | "medium" | "low"; rationale: string } | null;
  lookupNotes: string[];
}

export interface IntakeResponse {
  aiMode: "openai" | "offline";
  items: ReviewItem[];
  noKnownDrugAllergies: boolean;
  unreadable: string[];
}

export interface Demographics {
  firstName: string;
  lastName: string;
  dateOfBirth: string; // YYYY-MM-DD
  sex: "MALE" | "FEMALE" | "UNKNOWN";
  phone: string;
}

export interface SaveRequest {
  patientId?: string;
  demographics: Demographics;
  allergyIds: string[];
  medicationIds: string[];
  noKnownDrugAllergies: boolean;
  notes: string;
}
