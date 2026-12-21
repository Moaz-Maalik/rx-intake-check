// Dev experiment 2: does having ANY active medication suppress allergy screening?
import { readFileSync } from "node:fs";
import { gql } from "./gql.mjs";
const M = { source: "DIRECT_API", client: "screening-experiment" };
const PATIENT = readFileSync(new URL("./patient.graphql", import.meta.url), "utf8");
const RX = readFileSync(new URL("./prescription.graphql", import.meta.url), "utf8");
const PEN = "alg_01M6HM75TTQ7S6311KNPVKGH0X", AMOX = "med_01KAY4KR7NRMWJWPDV7J8Z994G";
const METFORMIN = "med_01KZEDFX0YSH7TRJY77K2W4M0Y", LISINOPRIL = "med_01JA6N4QHPAK0V2D20JF4X0MHV";
const stamp = Date.now().toString().slice(-5);
async function patient(label, clinical) {
  const p = await gql(PATIENT, { patient: { demographic: { name: { first: "Exp" + stamp, last: label }, dateOfBirth: "1980-01-01", sex: "FEMALE" }, clinical }, metadata: M });
  return p.data.patient.patient;
}
async function update(id, clinical) {
  return (await gql(PATIENT, { patient: { id, clinical }, metadata: M })).data.patient;
}
async function draft(id, drug) {
  const r = await gql(RX, { prescription: { patient: { id }, treatment: { id: drug }, instructions: "test", dispense: { quantity: 20, unit: "capsule", daysSupply: 10, refillsAllowed: 0 } }, metadata: M });
  return (r.data.prescription.prescription?.screeningAlerts ?? []).map((a) => `${a.severity} ${a.type}`);
}
const a = await patient("PenMetformin", { allergies: { add: [{ id: PEN }] }, medications: { add: [{ id: METFORMIN, status: "ACTIVE" }] } });
console.log("Pen + metformin (same call):", await draft(a.id, AMOX));
const b = await patient("PenThenMed", { allergies: { add: [{ id: PEN }] } });
console.log("Pen only, before adding med:", await draft(b.id, AMOX));
await update(b.id, { medications: { add: [{ id: LISINOPRIL, status: "ACTIVE" }] } });
console.log("same patient after adding lisinopril (redraft):", await draft(b.id, AMOX));
const c = await patient("PenHistoricalMed", { allergies: { add: [{ id: PEN }] }, medications: { add: [{ id: LISINOPRIL, status: "HISTORICAL" }] } });
console.log("Pen + HISTORICAL lisinopril:", await draft(c.id, AMOX));
