const picker = new URL(process.env.ACTIONS_ID_TOKEN_REQUEST_URL);
const requestToken = process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN;
if (picker.protocol !== "https:" || !requestToken) throw Error("GitHub OIDC unavailable");
picker.searchParams.set("audience", "zipple-hosted-android");
const signed = await fetch(picker, {redirect:"error",headers:{Authorization:"Bearer "+requestToken}});
if (!signed.ok) throw Error("GitHub OIDC status " + signed.status);
const {value} = await signed.json();
const acquired = await fetch("https://idupfjbkwjcavyisxteo.supabase.co/functions/v1/zipple-android-qualification",
    {method:"POST",redirect:"error",headers:{Authorization:"Bearer "+value}});
if (!acquired.ok) throw Error("ZIPPLE fixture admission status " + acquired.status);
const {refresh_token: token} = await acquired.json();
if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) throw Error("Invalid synthetic credential");
process.stdout.write(token);
