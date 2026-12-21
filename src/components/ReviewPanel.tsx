"use client";

import type { IntakeResponse, ReviewItem } from "@/lib/types";

export type Mode = "code" | "note" | "skip";
export interface Decision {
  mode: Mode;
  value: string | null; // chosen Photon catalog id when mode = code
  confirmed: boolean;
}

export function initialDecisions(res: IntakeResponse): Record<string, Decision> {
  const out: Record<string, Decision> = {};
  for (const it of res.items) {
    if (it.recommendation) {
      out[it.id] = { mode: "code", value: it.recommendation.value, confirmed: it.recommendation.confidence === "high" && !it.likelyIntolerance };
    } else if (it.candidates.length) {
      out[it.id] = { mode: "code", value: null, confirmed: false };
    } else {
      out[it.id] = { mode: "note", value: null, confirmed: true };
    }
  }
  return out;
}

export function isReady(items: ReviewItem[], decisions: Record<string, Decision>) {
  return items.every((it) => {
    const d = decisions[it.id];
    if (!d) return false;
    if (d.mode === "code") return !!d.value && d.confirmed;
    return true;
  });
}

const CONFIDENCE_STYLE: Record<string, string> = {
  high: "bg-emerald-100 text-emerald-800",
  medium: "bg-amber-100 text-amber-800",
  low: "bg-rose-100 text-rose-800",
};

export default function ReviewPanel({
  result,
  photos,
  decisions,
  onChange,
}: {
  result: IntakeResponse;
  photos: string[];
  decisions: Record<string, Decision>;
  onChange: (id: string, d: Decision) => void;
}) {
  const allergies = result.items.filter((i) => i.kind === "allergy");
  const meds = result.items.filter((i) => i.kind === "medication");
  const coded = result.items.filter((i) => decisions[i.id]?.mode === "code").length;
  const notes = result.items.filter((i) => decisions[i.id]?.mode === "note").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-3 text-sm">
        <Stat tone="emerald" n={coded} label="will be coded, so Photon screens against them" />
        <Stat tone="rose" n={notes} label="saved as notes only: Photon cannot screen these" />
        {result.noKnownDrugAllergies && <Stat tone="slate" n={0} label="Patient states no known drug allergies" />}
      </div>

      <Group title="Allergies" items={allergies} photos={photos} decisions={decisions} onChange={onChange} />
      <Group title="Current medications" items={meds} photos={photos} decisions={decisions} onChange={onChange} />

      {result.unreadable.length > 0 && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm">
          <p className="font-semibold text-amber-900">Couldn&apos;t understand, so ask the patient:</p>
          <ul className="ml-5 list-disc text-amber-900">{result.unreadable.map((u, i) => <li key={i}>{u}</li>)}</ul>
        </div>
      )}
    </div>
  );
}

function Group(props: { title: string; items: ReviewItem[]; photos: string[]; decisions: Record<string, Decision>; onChange: (id: string, d: Decision) => void }) {
  if (!props.items.length) return null;
  return (
    <section>
      <h3 className="mb-2 font-semibold">{props.title}</h3>
      <div className="space-y-3">
        {props.items.map((it) => (
          <ItemCard key={it.id} item={it} photos={props.photos} decision={props.decisions[it.id]} onChange={(d) => props.onChange(it.id, d)} />
        ))}
      </div>
    </section>
  );
}

function ItemCard({ item, photos, decision, onChange }: { item: ReviewItem; photos: string[]; decision: Decision; onChange: (d: Decision) => void }) {
  const photoIndex = /photo\s*(\d+)/i.exec(item.source)?.[1];
  const photo = photoIndex ? photos[Number(photoIndex) - 1] : undefined;
  const chosen = item.candidates.find((c) => c.value === decision.value);
  const topDiffers =
    item.kind === "allergy" && item.photonFirstOption && decision.value && item.photonFirstOption.value !== decision.value;
  const needsTick = decision.mode === "code" && !decision.confirmed;

  return (
    <div className={`rounded-xl border bg-white p-4 shadow-sm ${needsTick ? "border-amber-400" : "border-slate-200"}`}>
      <div className="grid gap-4 md:grid-cols-[1fr_1.3fr]">
        {/* What the patient said */}
        <div className="flex gap-3">
          {photo && (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img src={photo} alt={item.source} className="h-24 w-20 shrink-0 rounded border object-cover" />
          )}
          <div className="text-sm">
            <p className="text-xs uppercase tracking-wide text-slate-400">Patient said ({item.source})</p>
            <p className="italic text-slate-700">&ldquo;{item.patientWords}&rdquo;</p>
            <p className="mt-2 text-xs uppercase tracking-wide text-slate-400">AI read it as</p>
            <p className="font-medium">
              {item.kind === "allergy" ? KIND_LABEL[item.allergyKind ?? "single_drug"] + ": " : ""}
              {item.label}
              {item.reaction ? <span className="font-normal text-slate-500"> · reaction: {item.reaction}</span> : null}
              {item.directions ? <span className="font-normal text-slate-500"> · {item.directions}</span> : null}
            </p>
            {item.likelyIntolerance && (
              <p className="mt-1 rounded bg-amber-50 px-2 py-1 text-amber-900">Sounds like a side effect, not an allergy. Confirm with the patient before coding it.</p>
            )}
          </div>
        </div>

        {/* What gets saved in Photon */}
        <div className="text-sm">
          <p className="text-xs uppercase tracking-wide text-slate-400">Save in Photon as</p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <select
              className="input max-w-full flex-1"
              value={decision.mode === "code" ? decision.value ?? "" : decision.mode}
              onChange={(e) => {
                const v = e.target.value;
                if (v === "note" || v === "skip") onChange({ mode: v, value: null, confirmed: true });
                else onChange({ mode: "code", value: v || null, confirmed: false });
              }}
            >
              {item.candidates.length > 0 && <option value="">Choose a catalog entry…</option>}
              {item.candidates.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.displayName}
                  {item.recommendation?.value === c.value ? "  (AI recommends)" : ""}
                </option>
              ))}
              <option value="note">Don&apos;t code: save as a note (not screened)</option>
              <option value="skip">Leave it out</option>
            </select>
            {item.recommendation && decision.value === item.recommendation.value && (
              <span className={`rounded-full px-2 py-0.5 text-xs ${CONFIDENCE_STYLE[item.recommendation.confidence]}`}>{item.recommendation.confidence} confidence</span>
            )}
          </div>

          {item.recommendation && decision.value === item.recommendation.value && <p className="mt-1 text-slate-600">{item.recommendation.rationale}</p>}
          {topDiffers && (
            <p className="mt-1 text-slate-500">
              Photon&apos;s first match for &ldquo;{item.searchTerms[0]}&rdquo; was <b>{item.photonFirstOption!.displayName}</b>. An integration that takes the top match would save that instead.
            </p>
          )}
          {item.candidates.length === 0 && (
            <p className="mt-1 text-rose-700">No entry in Photon&apos;s catalog. It will be kept as a note, and Photon&apos;s screening will not check it.</p>
          )}
          {item.lookupNotes.length > 0 && item.candidates.length > 0 && !item.recommendation && (
            <p className="mt-1 text-slate-500">{item.lookupNotes.join(" ")}</p>
          )}
          {decision.mode === "code" && decision.value && (
            <label className="mt-2 flex items-center gap-2">
              <input type="checkbox" checked={decision.confirmed} onChange={(e) => onChange({ ...decision, confirmed: e.target.checked })} />
              <span className={decision.confirmed ? "text-slate-600" : "font-medium text-amber-800"}>
                I confirm &ldquo;{chosen?.displayName}&rdquo; is what the patient meant
              </span>
            </label>
          )}
        </div>
      </div>
    </div>
  );
}

const KIND_LABEL = { single_drug: "Drug allergy", drug_class: "Drug class allergy", non_drug: "Non-drug allergy" } as const;

function Stat({ n, label, tone }: { n: number; label: string; tone: "emerald" | "rose" | "slate" }) {
  const styles = { emerald: "bg-emerald-50 text-emerald-900 border-emerald-200", rose: "bg-rose-50 text-rose-900 border-rose-200", slate: "bg-slate-50 text-slate-700 border-slate-200" };
  return (
    <div className={`rounded-lg border px-3 py-2 ${styles[tone]}`}>
      {tone !== "slate" && <span className="mr-1 text-lg font-semibold">{n}</span>}
      {label}
    </div>
  );
}
