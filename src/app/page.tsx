"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import IntakeForm, { EMPTY_INTAKE, type IntakeState } from "@/components/IntakeForm";
import ReviewPanel, { initialDecisions, isReady, type Decision } from "@/components/ReviewPanel";
import type { IntakeResponse, ReviewItem, SaveRequest } from "@/lib/types";

const SignInReturn = dynamic(() => import("@/components/SignInReturn"), { ssr: false });

type Step = "intake" | "review";
type Candidate = { id: string; firstName: string; lastName: string; dateOfBirth: string };

export default function Home() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("intake");
  const [intake, setIntake] = useState<IntakeState>(EMPTY_INTAKE);
  const [result, setResult] = useState<IntakeResponse | null>(null);
  const [decisions, setDecisions] = useState<Record<string, Decision>>({});
  const [matchCandidates, setMatchCandidates] = useState<Candidate[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveMeds, setSaveMeds] = useState(true);
  const [returningFromSignIn, setReturningFromSignIn] = useState(false);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.has("state") && (q.has("code") || q.has("error"))) setReturningFromSignIn(true);
  }, []);

  async function submitIntake() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ allergyText: intake.allergyText, medicationText: intake.medicationText, images: intake.photos }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Intake failed");
      setResult(json);
      setDecisions(initialDecisions(json));
      setStep("review");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function save(patientId?: string) {
    if (!result) return;
    setBusy(true);
    setError(null);
    try {
      const body: SaveRequest = {
        patientId,
        demographics: intake.demographics,
        allergyIds: pick(result.items, decisions, "allergy"),
        medicationIds: saveMeds ? pick(result.items, decisions, "medication") : [],
        noKnownDrugAllergies: result.noKnownDrugAllergies,
        notes: buildNotes(result.items, decisions),
      };
      const res = await fetch("/api/patient", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Save failed");
      if (json.__typename === "AmbiguousPatientMatch") {
        setMatchCandidates(json.candidates);
        return;
      }
      if (json.__typename !== "PatientPayload" || !json.patient) {
        const reasons = (json.changes ?? [])
          .filter((c: { status: string }) => c.status !== "APPLIED")
          .map((c: { key: string; reason: string }) => `${c.key}: ${c.reason}`);
        throw new Error(reasons.join("\n") || json.message || "Photon did not save the patient");
      }
      // Photon echoes clinical.notes on save but didn't persist them in our tests (FINDINGS.md #4),
      // so this app keeps the uncoded items itself, in this browser, keyed by patient.
      try {
        if (body.notes) localStorage.setItem(`rx-intake-notes:${json.patient.id}`, body.notes);
      } catch {
        /* storage unavailable: the prescribe page just won't show them */
      }
      router.push(`/prescribe/${json.patient.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  if (returningFromSignIn) return <SignInReturn />;

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Rx Intake Check</h1>
          <p className="text-slate-600">Messy patient answers in, coded allergies and medications out, so Photon&apos;s safety screening has something to check.</p>
        </div>
        <span className="rounded-full bg-violet-100 px-3 py-1 text-xs font-medium text-violet-800">Neutron sandbox · synthetic patients only</span>
      </header>

      <Stepper step={step} />

      {error && <pre className="mb-4 whitespace-pre-wrap rounded-lg border border-rose-300 bg-rose-50 p-3 text-sm text-rose-900">{error}</pre>}

      {step === "intake" && (
        <>
          <Lead who="Patient" text="This is the clinic's own intake form. The patient never signs up for Photon." />
          <IntakeForm value={intake} onChange={setIntake} onSubmit={submitIntake} busy={busy} />
        </>
      )}

      {step === "review" && result && (
        <>
          <Lead who="Clinician" text="AI drafted these from the patient's words and photos, and Photon supplied every catalog entry. Nothing is saved until you confirm." />
          {result.aiMode === "offline" && (
            <p className="mb-4 rounded-lg border border-slate-300 bg-slate-100 px-3 py-2 text-sm text-slate-700">
              Offline mode: no OPENAI_API_KEY, so this uses a recorded extraction for the sample patient and a rule-based matcher. Photon lookups are live.
            </p>
          )}
          <ReviewPanel result={result} photos={intake.photos} decisions={decisions} onChange={(id, d) => setDecisions((all) => ({ ...all, [id]: d }))} />

          {result.items.some((i) => i.kind === "medication") && (
            <label className="mt-6 flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm">
              <input type="checkbox" className="mt-1" checked={saveMeds} onChange={(e) => setSaveMeds(e.target.checked)} />
              <span>
                <b>Also save current medications to Photon.</b> Sandbox finding: in our tests, once a patient had any medication on file, Photon returned no allergy or
                drug-interaction alerts at all (e.g. penicillin allergy + amoxicillin, warfarin + Bactrim). Untick to see allergy screening work; see FINDINGS.md.
              </span>
            </label>
          )}

          {matchCandidates && (
            <div className="mt-6 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm">
              <p className="mb-2 font-semibold">Photon found possible existing records for this patient. Which one is it?</p>
              <div className="flex flex-wrap gap-2">
                {matchCandidates.map((c) => (
                  <button key={c.id} className="rounded border bg-white px-3 py-1" onClick={() => save(c.id)}>
                    {c.firstName} {c.lastName} · {c.dateOfBirth}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mt-6 flex items-center gap-3">
            <button className="btn-secondary" onClick={() => setStep("intake")}>Back</button>
            <button className="btn-primary" disabled={busy || !isReady(result.items, decisions)} onClick={() => save()}>
              {busy ? "Saving to Photon…" : "Save to patient record in Photon"}
            </button>
            {!isReady(result.items, decisions) && <span className="text-sm text-amber-800">Confirm or change each highlighted item first.</span>}
          </div>
        </>
      )}
    </main>
  );
}

function pick(items: ReviewItem[], decisions: Record<string, Decision>, kind: ReviewItem["kind"]) {
  return Array.from(
    new Set(items.filter((i) => i.kind === kind && decisions[i.id]?.mode === "code" && decisions[i.id]?.value).map((i) => decisions[i.id].value!)),
  );
}

function buildNotes(items: ReviewItem[], decisions: Record<string, Decision>) {
  const notCoded = items.filter((i) => decisions[i.id]?.mode === "note");
  const intolerances = items.filter((i) => i.likelyIntolerance && decisions[i.id]?.mode !== "skip");
  const lines: string[] = [];
  if (notCoded.length) {
    lines.push("Patient-reported, not coded (NOT screened by Photon):");
    for (const i of notCoded)
      lines.push(`- ${i.kind === "allergy" ? "Allergy" : "Medication"}: ${i.label}${i.reaction ? ` (${i.reaction})` : ""}. Patient wrote: "${i.patientWords}"`);
  }
  if (intolerances.length) {
    lines.push("Possible intolerance rather than allergy (confirm with patient):");
    for (const i of intolerances) lines.push(`- ${i.label}${i.reaction ? `: ${i.reaction}` : ""}`);
  }
  return lines.join("\n");
}

function Stepper({ step }: { step: Step | "prescribe" }) {
  const steps: [Step | "prescribe", string][] = [
    ["intake", "1. Patient intake"],
    ["review", "2. Clinician review"],
    ["prescribe", "3. Prescribe"],
  ];
  return (
    <ol className="mb-6 flex gap-2 text-sm">
      {steps.map(([s, label]) => (
        <li key={s} className={`rounded-full px-3 py-1 ${s === step ? "bg-slate-900 text-white" : "bg-slate-200 text-slate-600"}`}>
          {label}
        </li>
      ))}
    </ol>
  );
}

function Lead({ who, text }: { who: string; text: string }) {
  return (
    <p className="mb-4 text-sm text-slate-600">
      <span className="mr-2 rounded bg-slate-900 px-2 py-0.5 text-xs font-semibold uppercase text-white">{who}</span>
      {text}
    </p>
  );
}
