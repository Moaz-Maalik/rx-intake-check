"use client";

import { PhotonOrder, PhotonProvider } from "@photonhealth/react";
import "@photonhealth/react/styles.css";

// Photon's own prescribing card. The prescriber signs in with their own Photon account here:
// our backend's machine token can draft and sync, but only a signed-in prescriber can sign and send.
export default function PrescribeEmbed({ patientId, onSent }: { patientId: string; onSent?: () => void }) {
  const clientId = process.env.NEXT_PUBLIC_PHOTON_SPA_CLIENT_ID;
  if (!clientId) return <p className="text-sm text-red-700">NEXT_PUBLIC_PHOTON_SPA_CLIENT_ID is not set.</p>;
  return (
    <PhotonProvider
      clientId={clientId}
      environment="neutron"
      organization={process.env.NEXT_PUBLIC_PHOTON_ORG_ID}
      disableAnalytics
    >
      <PhotonOrder patient={patientId} onSent={() => onSent?.()} />
    </PhotonProvider>
  );
}
