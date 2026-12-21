// Dev experiment: which patient records make Photon's screening fire on a drafted prescription?
// Usage: node scripts/screening-experiment.mjs
import { readFileSync } from "node:fs";
import { gql } from "./gql.mjs";

const M = { source: "DIRECT_API", client: "screening-experiment" };
const PATIENT = readFileSync(new URL("./patient.graphql", import.meta.url), "utf8");
const RX = readFileSync(new URL("./prescription.graphql", import.meta.url), "utf8");

const PENICILLINS = "alg_01M6HM75TTQ7S6311KNPVKGH0X";
const SULFAMETHOXAZOLE = "alg_01M52QKT52C8TYM9P1DEE13154";
const LISINOPRIL_10 = "med_01JA6N4QHPAK0V2D20JF4X0MHV";
const AMOXICILLIN_500 = "med_01KAY4KR7NRMWJWPDV7J8Z994G";
const BACTRIM_DS = "med_01KZEYEWDJP7KBGGBV0KE78GBR";

const stamp = Date.now().toString().slice(-5);
const cases = [
  ["OnlyPen", { allergies: { add: [{ id: PENICILLINS }] } }, AMOXICILLIN_500],
  ["PenPlusMed", { allergies: { add: [{ id: PENICILLINS }] }, medications: { add: [{ id: LISINOPRIL_10, status: "ACTIVE" }] } }, AMOXICILLIN_500],
  ["PenPlusSulfa", { allergies: { add: [{ id: PENICILLINS }, { id: SULFAMETHOXAZOLE }] } }, AMOXICILLIN_500],
  ["PenPlusNotes", { allergies: { add: [{ id: PENICILLINS }] }, notes: "peanuts" }, AMOXICILLIN_500],
  ["OnlySulfa", { allergies: { add: [{ id: SULFAMETHOXAZOLE }] } }, BACTRIM_DS],
];

for (const [label, clinical, drug] of cases) {
  const p = await gql(PATIENT, {
    patient: { demographic: { name: { first: "Exp" + stamp, last: label }, dateOfBirth: "1980-01-01", sex: "FEMALE" }, clinical },
    metadata: M,
  });
  const patient = p.data?.patient?.patient;
  if (!patient) {
    console.log(label, "patient failed", JSON.stringify(p).slice(0, 300));
    continue;
  }
  const r = await gql(RX, {
    prescription: {
      patient: { id: patient.id },
      treatment: { id: drug },
      instructions: "test",
      dispense: { quantity: 20, unit: "capsule", daysSupply: 10, refillsAllowed: 0 },
    },
    metadata: M,
  });
  const rx = r.data?.prescription?.prescription;
  console.log(
    label.padEnd(14),
    patient.id,
    "allergies:", patient.clinical.allergies.entries.map((e) => e.name).join(", "),
    "| alerts:", JSON.stringify((rx?.screeningAlerts ?? []).map((a) => `${a.severity} ${a.type}`)),
  );
}
