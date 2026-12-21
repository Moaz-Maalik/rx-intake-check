// Dev experiment 3: do drug-drug interaction alerts fire when the patient has medications?
import { readFileSync } from "node:fs";
import { gql } from "./gql.mjs";
const M = { source: "DIRECT_API", client: "screening-experiment" };
const PATIENT = readFileSync(new URL("./patient.graphql", import.meta.url), "utf8");
const RX = readFileSync(new URL("./prescription.graphql", import.meta.url), "utf8");
async function lookupDrug(name) {
  const r = await gql(RX, { prescription: { treatment: { name } }, metadata: M });
  return (r.data.prescription.changes ?? []).flatMap((c) => c.options ?? []).slice(0, 3);
}
const warf = await lookupDrug("warfarin 5 mg");
const bactrim = "med_01KZEYEWDJP7KBGGBV0KE78GBR";
console.log("warfarin options:", warf.map((o) => o.displayName + " " + o.value));
const stamp = Date.now().toString().slice(-5);
const p = (await gql(PATIENT, { patient: { demographic: { name: { first: "Exp" + stamp, last: "Warfarin" }, dateOfBirth: "1960-01-01", sex: "MALE" }, clinical: { allergies: { none: true }, medications: { add: [{ id: warf.find((o) => o.value.startsWith("med_"))?.value ?? warf[0].value, status: "ACTIVE" }] } } }, metadata: M })).data.patient;
console.log("patient:", p.patient?.id, p.patient?.clinical?.medications?.entries?.map((e) => e.name), p.changes?.filter((c) => c.status !== "APPLIED").map((c) => c.reason));
const r = await gql(RX, { prescription: { patient: { id: p.patient.id }, treatment: { id: bactrim }, instructions: "test", dispense: { quantity: 20, unit: "tablet", daysSupply: 10, refillsAllowed: 0 } }, metadata: M });
console.log("Bactrim alerts for warfarin patient:", (r.data.prescription.prescription?.screeningAlerts ?? []).map((a) => `${a.severity} ${a.type}: ${a.description.slice(0, 90)}`));
