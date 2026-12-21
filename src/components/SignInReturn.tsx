"use client";

import { PhotonProvider, useSession } from "@photonhealth/react";
import { useEffect } from "react";

// Auth0 always sends the prescriber back to this site's origin. Photon's client finishes the sign-in there and
// rewrites the URL to the page that started it (e.g. /prescribe/pat_…), but Next.js doesn't re-route on that.
// So this finishes the sign-in, then loads the restored URL; the refresh token Photon stored signs it back in.
function Finish() {
  const session = useSession();
  useEffect(() => {
    if (!session || session.status === "starting" || session.status === "signing-in") return;
    window.location.replace(window.location.pathname + window.location.search);
  }, [session]);
  return <p className="p-8 text-sm text-slate-600">Finishing Photon sign-in…</p>;
}

export default function SignInReturn() {
  return (
    <PhotonProvider
      clientId={process.env.NEXT_PUBLIC_PHOTON_SPA_CLIENT_ID!}
      environment="neutron"
      organization={process.env.NEXT_PUBLIC_PHOTON_ORG_ID}
      disableAnalytics
    >
      <Finish />
    </PhotonProvider>
  );
}
