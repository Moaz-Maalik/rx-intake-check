"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { use, useEffect, useState } from "react";

const PrescribeEmbed = dynamic(() => import("@/components/PrescribeEmbed"), { ssr: false, loading: () => <p className="text-sm text-slate-500">Loading Photon…</p> });

interface Entry {
  id: string;
  name: string;
}
interface PatientView {
  id: string;
  demographic: { name: { first: string; last: string }; dateOfBirth: string };
  contact: { phone: string | null } | null;
  clinical: {
    allergies: { status: string; entries: Entry[] } | null;
    medications: { status: string | null; entries: Entry[] } | null;
    notes: string | null;
  } | null;
}

export default function PrescribePage({ params }: { params: Promise<{ patientId: string }> }) {
  const { patientId } = use(params);
  const [patient, setPatient] = useState<PatientView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [localNotes, setLocalNotes] = useState<string | null>(null);

  useEffect(() => {
    try {
      setLocalNotes(localStorage.getItem(`rx-intake-notes:${patientId}`));
    } catch {
      setLocalNotes(null);
    }
  }, [patientId]);

  useEffect(() => {
    fetch(`/api/patient?id=${encodeURIComponent(patientId)}`)
      .then((r) => r.json())
      .then((j) => (j.patient ? setPatient(j.patient) : setError(j.error ?? j.message ?? "Patient not found")))
      .catch((e) => setError(String(e)));
  }, [patientId]);

  const allergies = patient?.clinical?.allergies?.entries ?? [];
  const meds = patient?.clinical?.medications?.entries ?? [];

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Rx Intake Check</h1>
          <p className="text-slate-600">Step 3: the prescriber writes the prescription in Photon. Screening uses the coded history saved in step 2.</p>
        </div>
        <Link href="/" className="btn-secondary">Start a new intake</Link>
      </header>

      {error && <pre className="mb-4 whitespace-pre-wrap rounded-lg border border-rose-300 bg-rose-50 p-3 text-sm text-rose-900">{error}</pre>}

      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <aside className="space-y-4 text-sm">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs uppercase tracking-wide text-slate-400">Patient record in Photon</p>
            {patient ? (
              <>
                <p className="font-semibold">
                  {patient.demographic.name.first} {patient.demographic.name.last}
                </p>
                <p className="text-xs text-slate-400">
                  {patient.id} · DOB {patient.demographic.dateOfBirth}
                </p>
                {!patient.contact?.phone && (
                  <p className="mt-2 rounded bg-amber-50 px-2 py-1 text-amber-900">No phone on file: Photon will refuse to send until one is added (it texts the patient).</p>
                )}
                <p className="mt-3 font-medium">Coded allergies (screened)</p>
                <ul className="ml-4 list-disc">{allergies.length ? allergies.map((a) => <li key={a.id}>{a.name}</li>) : <li className="text-slate-500">{patient.clinical?.allergies?.status ?? "none"}</li>}</ul>
                <p className="mt-3 font-medium">Coded medications</p>
                <ul className="ml-4 list-disc">{meds.length ? meds.map((a) => <li key={a.id}>{a.name}</li>) : <li className="text-slate-500">none on file</li>}</ul>
                {(patient.clinical?.notes || localNotes) && (
                  <>
                    <p className="mt-3 font-medium">Not coded, so not screened</p>
                    <p className="whitespace-pre-wrap text-slate-600">{patient.clinical?.notes || localNotes}</p>
                    {!patient.clinical?.notes && (
                      <p className="mt-1 text-xs text-slate-400">Kept by this app: Photon accepted the patient note but didn&apos;t store it (FINDINGS.md #4).</p>
                    )}
                  </>
                )}
              </>
            ) : (
              !error && <p className="text-slate-500">Loading…</p>
            )}
          </div>
          <div className="rounded-xl border border-violet-200 bg-violet-50 p-4 text-violet-900">
            <p className="font-semibold">Try it</p>
            <p>Add a drug the patient is allergic to, e.g. amoxicillin for a penicillin allergy or Bactrim for a sulfa allergy. Photon&apos;s screening alert appears on the prescription card before signing.</p>
            {meds.length > 0 && <p className="mt-2">This patient has medications on file. In our sandbox tests that stopped Photon&apos;s alerts entirely (see FINDINGS.md).</p>}
          </div>
        </aside>

        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="mb-4 text-sm text-slate-600">
            <span className="mr-2 rounded bg-slate-900 px-2 py-0.5 text-xs font-semibold uppercase text-white">Prescriber</span>
            Photon&apos;s own prescribing card. Only a signed-in prescriber can sign and send.
          </p>
          {sent ? <p className="text-emerald-800">Order sent. Photon texts the patient their pharmacy options.</p> : <PrescribeEmbed patientId={patientId} onSent={() => setSent(true)} />}
        </section>
      </div>
    </main>
  );
}
