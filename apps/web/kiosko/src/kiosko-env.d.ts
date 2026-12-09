interface ImportMetaEnv {
 readonly VITE_KIOSKO_MODE?:string;
 readonly VITE_KIOSKO_SESSION_PATH?:string;
 readonly VITE_KIOSKO_RPC_ORIGIN?:string;
 readonly VITE_KIOSKO_PUBLISHABLE_KEY?:string;
 readonly VITE_KIOSKO_IDENTITY_ENDPOINT?:string;
}
interface ImportMeta {readonly env:ImportMetaEnv}
