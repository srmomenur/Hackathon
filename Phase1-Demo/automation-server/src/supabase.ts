import { createClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required");

// Never expose this service-role client to the browser. Browser requests go
// through server endpoints, while dashboard users use Supabase Auth + RLS.
export const db = createClient(url, key, { auth: { persistSession: false } });
