import "server-only";

// Thin server-side client for Photon's Network GraphQL API (Neutron sandbox by default).
// Uses a machine token: it can sync patients and look things up, but can never sign.

const ENV = process.env.PHOTON_ENV === "photon" ? "photon" : "neutron";
const AUTH_URL = `https://auth.${ENV}.health/oauth/token`;
const GRAPHQL_URL = `https://network.${ENV}.health/graphql`;
const AUDIENCE = `https://api.${ENV}.health`;
const METADATA = { source: "DIRECT_API", client: "rx-intake-check" };

let cached: { token: string; expiresAt: number } | null = null;

async function machineToken(): Promise<string> {
  if (cached && Date.now() < cached.expiresAt - 60_000) return cached.token;
  const res = await fetch(AUTH_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: process.env.PHOTON_CLIENT_ID,
      client_secret: process.env.PHOTON_CLIENT_SECRET,
      audience: AUDIENCE,
      grant_type: "client_credentials",
    }),
  });
  if (!res.ok) throw new Error(`Photon token request failed: ${res.status}`);
  const json = (await res.json()) as { access_token: string; expires_in: number };
  cached = { token: json.access_token, expiresAt: Date.now() + json.expires_in * 1000 };
  return cached.token;
}

export async function gql<T>(query: string, variables: Record<string, unknown>): Promise<T> {
  const res = await fetch(GRAPHQL_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${await machineToken()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables }),
    cache: "no-store",
  });
  const json = (await res.json()) as { data?: T; errors?: { message: string }[] };
  if (json.errors?.length) throw new Error(`Photon GraphQL error: ${json.errors.map((e) => e.message).join("; ")}`);
  return json.data as T;
}

// ---------- Types (only the fields this app reads) ----------

export interface Choice {
  displayName: string;
  value: string;
}
export interface Change {
  key: string;
  status: "APPLIED" | "REJECTED" | "AMBIGUOUS";
  severity: string | null;
  category: string | null;
  reason: string | null;
  options: Choice[] | null;
}
export interface CodedEntry {
  id: string;
  name: string;
  rxNormId: string | null;
}
export interface PhotonPatient {
  id: string;
  demographic: { name: { first: string; last: string }; dateOfBirth: string; sex: string };
  contact: { phone: string | null } | null;
  clinical: {
    allergies: { status: string; entries: CodedEntry[] } | null;
    medications: { status: string | null; entries: (CodedEntry & { status: string })[] } | null;
    notes: string | null;
  } | null;
}
export type PatientResult =
  | { __typename: "PatientPayload"; patient: PhotonPatient | null; changes: Change[] }
  | { __typename: "AmbiguousPatientMatch"; reason: string; candidates: { id: string; firstName: string; lastName: string; dateOfBirth: string }[] }
  | { __typename: "OperationError"; type: string; code: string; message: string };

const PATIENT_MUTATION = /* GraphQL */ `
  mutation Patient($patient: PatientInput!, $metadata: RequestMetadata!) {
    patient(patient: $patient, metadata: $metadata) {
      __typename
      ... on PatientPayload {
        patient {
          ... on Patient {
            id
            demographic { name { first last } dateOfBirth sex }
            contact { phone }
            clinical {
              allergies { status entries { id name rxNormId } }
              medications { status entries { id name rxNormId status } }
              notes
            }
          }
        }
        changes { key status severity category reason options { displayName value } }
      }
      ... on AmbiguousPatientMatch { reason candidates { id firstName lastName dateOfBirth } }
      ... on OperationError { type code message }
    }
  }
`;

export async function patientMutation(patient: Record<string, unknown>): Promise<PatientResult> {
  const data = await gql<{ patient: PatientResult }>(PATIENT_MUTATION, { patient, metadata: METADATA });
  return data.patient;
}

// ---------- Catalog lookup ----------
// Allergy and medication names resolve when written onto a patient, and a patient call is all or
// nothing (one unresolved entry means nothing is saved). We use that: every lookup is sent with a
// sentinel entry that can never match, so nothing is saved, and Photon still reports how the real
// name resolved. Exact matches come back only as "blocked", so their ids are recovered by writing
// the name to a dedicated synthetic lookup patient and removing it again.

const SENTINEL = "zz-rx-intake-check-sentinel";
const LOOKUP_PATIENT = {
  demographic: { name: { first: "Catalog", last: "Lookup" }, dateOfBirth: "1900-01-01", sex: "UNKNOWN" },
};
let lookupPatientId: string | null = null;

async function getLookupPatientId(): Promise<string> {
  if (lookupPatientId) return lookupPatientId;
  const result = await patientMutation(LOOKUP_PATIENT);
  if (result.__typename !== "PatientPayload" || !result.patient) {
    throw new Error(`Could not create the catalog lookup patient: ${JSON.stringify(result).slice(0, 300)}`);
  }
  lookupPatientId = result.patient.id;
  return lookupPatientId;
}

export type CatalogKind = "allergy" | "medication";
export interface LookupResult {
  term: string;
  outcome: "exact" | "options" | "none" | "error";
  candidates: Choice[];
  photonReason: string | null;
}

function listKey(kind: CatalogKind) {
  return kind === "allergy" ? "allergies" : "medications";
}

function entryRef(kind: CatalogKind, ref: { name?: string; id?: string; rxNormId?: string }) {
  return kind === "medication" ? { ...ref, status: "ACTIVE" } : ref;
}

export type CatalogRef = { name: string } | { rxNormId: string };

export async function lookup(kind: CatalogKind, ref: CatalogRef): Promise<LookupResult> {
  const term = "name" in ref ? ref.name : `RxNorm ${ref.rxNormId}`;
  const patientId = await getLookupPatientId();
  const list = listKey(kind);
  const result = await patientMutation({
    id: patientId,
    clinical: { [list]: { add: [entryRef(kind, ref), entryRef(kind, { name: SENTINEL })] } },
  });
  if (result.__typename !== "PatientPayload") {
    return { term, outcome: "error", candidates: [], photonReason: JSON.stringify(result).slice(0, 200) };
  }
  const change = result.changes.find((c) => c.key === `clinical.${list}.add.0`);
  if (!change) return { term, outcome: "error", candidates: [], photonReason: "No change reported" };

  if (change.status === "AMBIGUOUS") {
    return { term, outcome: "options", candidates: change.options ?? [], photonReason: change.reason };
  }
  if (change.status === "REJECTED" && change.reason?.startsWith("blocked")) {
    const exact = await resolveExact(kind, patientId, ref);
    return exact
      ? { term, outcome: "exact", candidates: [exact], photonReason: "Exact catalog match" }
      : { term, outcome: "none", candidates: [], photonReason: "Exact match could not be recovered" };
  }
  return { term, outcome: "none", candidates: [], photonReason: change.reason };
}

async function resolveExact(kind: CatalogKind, patientId: string, ref: CatalogRef): Promise<Choice | null> {
  const list = listKey(kind);
  const before = await patientMutation({ id: patientId });
  const beforeIds = new Set(entriesOf(before, kind).map((e) => e.id));
  const added = await patientMutation({ id: patientId, clinical: { [list]: { add: [entryRef(kind, ref)] } } });
  const fresh = entriesOf(added, kind).find((e) => !beforeIds.has(e.id));
  if (!fresh) {
    // Already on the lookup patient (e.g. left over from an interrupted lookup): find it by name or code.
    const same = entriesOf(added, kind).find((e) =>
      "name" in ref ? e.name.toLowerCase() === ref.name.toLowerCase() : e.rxNormId === ref.rxNormId,
    );
    return same ? { displayName: same.name, value: same.id } : null;
  }
  await patientMutation({ id: patientId, clinical: { [list]: { remove: [{ id: fresh.id }] } } });
  return { displayName: fresh.name, value: fresh.id };
}

function entriesOf(result: PatientResult, kind: CatalogKind): CodedEntry[] {
  if (result.__typename !== "PatientPayload" || !result.patient?.clinical) return [];
  const list = kind === "allergy" ? result.patient.clinical.allergies : result.patient.clinical.medications;
  return list?.entries ?? [];
}
