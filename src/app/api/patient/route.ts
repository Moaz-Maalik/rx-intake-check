import { NextResponse } from "next/server";
import { patientMutation } from "@/lib/photon";
import type { SaveRequest } from "@/lib/types";

export const runtime = "nodejs";

// Reads a patient back from Photon (get = id only, nothing changes).
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("id");
  if (!id || !/^pat_[A-Za-z0-9]+$/.test(id)) return NextResponse.json({ error: "Missing or invalid patient id" }, { status: 400 });
  try {
    return NextResponse.json(await patientMutation({ id }));
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}

// Saves the clinician-confirmed history on the Photon patient, by catalog id only.
export async function POST(req: Request) {
  try {
    const body = (await req.json()) as SaveRequest;
    const d = body.demographics;
    const clinical: Record<string, unknown> = {};
    if (body.allergyIds.length) clinical.allergies = { add: body.allergyIds.map((id) => ({ id })) };
    else if (body.noKnownDrugAllergies) clinical.allergies = { none: true };
    if (body.medicationIds.length) clinical.medications = { add: body.medicationIds.map((id) => ({ id, status: "ACTIVE" })) };
    if (body.notes.trim()) clinical.notes = body.notes.trim();

    const patient: Record<string, unknown> = {
      ...(body.patientId ? { id: body.patientId } : {}),
      demographic: {
        name: { first: d.firstName.trim(), last: d.lastName.trim() },
        dateOfBirth: d.dateOfBirth,
        sex: d.sex,
      },
      ...(d.phone.trim() ? { contact: { phone: normalizePhone(d.phone) } } : {}),
      ...(Object.keys(clinical).length ? { clinical } : {}),
    };

    const result = await patientMutation(patient);
    return NextResponse.json(result);
  } catch (err) {
    console.error("[patient]", err);
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}

function normalizePhone(raw: string) {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith("1")) return `+${digits}`;
  return raw.startsWith("+") ? raw : `+${digits}`;
}
