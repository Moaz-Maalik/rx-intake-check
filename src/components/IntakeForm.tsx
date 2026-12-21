"use client";

import { useRef } from "react";
import { SAMPLES, type Sample } from "@/lib/samples";
import type { Demographics } from "@/lib/types";

export interface IntakeState {
  demographics: Demographics;
  allergyText: string;
  medicationText: string;
  photos: string[]; // data URLs
}

export const EMPTY_INTAKE: IntakeState = {
  demographics: { firstName: "", lastName: "", dateOfBirth: "", sex: "FEMALE", phone: "" },
  allergyText: "",
  medicationText: "",
  photos: [],
};

async function urlToDataUrl(url: string): Promise<string> {
  const blob = await (await fetch(url)).blob();
  return fileToDataUrl(blob);
}

function fileToDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function IntakeForm({
  value,
  onChange,
  onSubmit,
  busy,
}: {
  value: IntakeState;
  onChange: (v: IntakeState) => void;
  onSubmit: () => void;
  busy: boolean;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const d = value.demographics;
  const setD = (patch: Partial<Demographics>) => onChange({ ...value, demographics: { ...d, ...patch } });

  async function loadSample(s: Sample) {
    const photos = await Promise.all(s.photos.map(urlToDataUrl));
    onChange({ demographics: { ...s.demographics, phone: d.phone }, allergyText: s.allergyText, medicationText: s.medicationText, photos });
  }

  async function addFiles(files: FileList | null) {
    if (!files) return;
    const urls = await Promise.all(Array.from(files).slice(0, 4).map(fileToDataUrl));
    onChange({ ...value, photos: [...value.photos, ...urls].slice(0, 4) });
  }

  const ready = d.firstName && d.lastName && d.dateOfBirth && (value.allergyText || value.medicationText || value.photos.length);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-slate-500">Load a synthetic patient:</span>
        {SAMPLES.map((s) => (
          <button key={s.key} type="button" onClick={() => loadSample(s)} className="rounded-full border border-slate-300 bg-white px-3 py-1 hover:bg-slate-100" title={s.blurb}>
            {s.title}
          </button>
        ))}
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="mb-3 font-semibold">About you</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="First name"><input className="input" value={d.firstName} onChange={(e) => setD({ firstName: e.target.value })} /></Field>
          <Field label="Last name"><input className="input" value={d.lastName} onChange={(e) => setD({ lastName: e.target.value })} /></Field>
          <Field label="Date of birth"><input type="date" className="input" value={d.dateOfBirth} onChange={(e) => setD({ dateOfBirth: e.target.value })} /></Field>
          <Field label="Sex">
            <select className="input" value={d.sex} onChange={(e) => setD({ sex: e.target.value as Demographics["sex"] })}>
              <option value="FEMALE">Female</option>
              <option value="MALE">Male</option>
              <option value="UNKNOWN">Prefer not to say</option>
            </select>
          </Field>
          <Field label="Mobile phone (Photon texts pharmacy options here)">
            <input className="input" placeholder="Use a number you control" value={d.phone} onChange={(e) => setD({ phone: e.target.value })} />
          </Field>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="mb-1 font-semibold">Any allergies?</h3>
        <p className="mb-2 text-sm text-slate-500">Medicines, foods, anything. Write it however you like, and say what happened.</p>
        <textarea className="input h-24" value={value.allergyText} onChange={(e) => onChange({ ...value, allergyText: e.target.value })} />
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="mb-1 font-semibold">What medicines do you take?</h3>
        <p className="mb-2 text-sm text-slate-500">Type them, or just snap photos of the pill bottles.</p>
        <textarea className="input h-20" value={value.medicationText} onChange={(e) => onChange({ ...value, medicationText: e.target.value })} />
        <div className="mt-3 flex flex-wrap items-end gap-3">
          {value.photos.map((p, i) => (
            <div key={i} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p} alt={`Pill bottle photo ${i + 1}`} className="h-28 w-24 rounded-lg border object-cover" />
              <span className="absolute left-1 top-1 rounded bg-black/60 px-1 text-xs text-white">photo {i + 1}</span>
              <button type="button" onClick={() => onChange({ ...value, photos: value.photos.filter((_, j) => j !== i) })} className="absolute right-1 top-1 rounded bg-white/90 px-1 text-xs">
                ✕
              </button>
            </div>
          ))}
          {value.photos.length < 4 && (
            <button type="button" onClick={() => fileInput.current?.click()} className="flex h-28 w-24 items-center justify-center rounded-lg border-2 border-dashed border-slate-300 text-sm text-slate-500 hover:bg-slate-50">
              + Photo
            </button>
          )}
          <input ref={fileInput} type="file" accept="image/*" multiple hidden onChange={(e) => addFiles(e.target.files)} />
        </div>
      </section>

      <button type="button" disabled={!ready || busy} onClick={onSubmit} className="btn-primary">
        {busy ? "Reading answers and checking Photon's catalog…" : "Submit intake"}
      </button>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-slate-600">{label}</span>
      {children}
    </label>
  );
}
