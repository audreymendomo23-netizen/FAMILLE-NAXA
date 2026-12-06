import React from "react";
import {createRoot} from "react-dom/client";
import {SecuritySnapshotBridge} from "../src/erp/central-bridge";
createRoot(document.getElementById("root")!).render(<SecuritySnapshotBridge
 orgId="20000000-0000-4000-8000-000000000001" siteId="30000000-0000-4000-8000-000000000001"
 locale="fr" authEndpoint="https://naxa-services-e2e.invalid/functions/v1/naxa-services-auth"
 anonKey="fixture-public-anon-not-secret" getToken={async()=>"fixture-only-jwt-never-production"}/>);
