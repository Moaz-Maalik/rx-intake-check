// Dev helper: run a GraphQL operation against the Photon Neutron sandbox with a machine token.
// Usage: node scripts/gql.mjs <file.graphql> '<variables json>'
import { readFileSync } from "node:fs";

function loadEnv() {
  const env = {};
  for (const line of readFileSync(new URL("../.env.local", import.meta.url), "utf8").split("\n")) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) env[m[1]] = m[2];
  }
  return env;
}

export async function token(env = loadEnv()) {
  const res = await fetch("https://auth.neutron.health/oauth/token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: env.PHOTON_CLIENT_ID,
      client_secret: env.PHOTON_CLIENT_SECRET,
      audience: "https://api.neutron.health",
      grant_type: "client_credentials",
    }),
  });
  return (await res.json()).access_token;
}

export async function gql(query, variables) {
  const t = await token();
  const res = await fetch("https://network.neutron.health/graphql", {
    method: "POST",
    headers: { Authorization: `Bearer ${t}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables }),
  });
  return res.json();
}

if (process.argv[2]) {
  const q = readFileSync(process.argv[2], "utf8");
  const v = process.argv[3] ? JSON.parse(process.argv[3]) : {};
  console.log(JSON.stringify(await gql(q, v), null, 2));
}
