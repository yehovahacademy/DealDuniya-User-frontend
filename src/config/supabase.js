import { createClient } from "@supabase/supabase-js";

// supabase-js client used only for "Continue with Google". Null when
// VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY are unset or invalid, so the
// Google button is hidden instead of createClient throwing and blanking the app.

// Accepts the full project URL, or just the project ref (e.g. "abcd1234"),
// which is expanded to https://abcd1234.supabase.co.
function normalizeUrl(value) {
  const trimmed = value?.trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z0-9]+$/i.test(trimmed)) return `https://${trimmed}.supabase.co`;
  return `https://${trimmed}`;
}

const url = normalizeUrl(import.meta.env.VITE_SUPABASE_URL);
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

function makeClient() {
  if (!url || !anonKey) return null;
  try {
    // PKCE: Google redirects back with ?code=, which supabase-js exchanges for a session.
    return createClient(url, anonKey, { auth: { flowType: "pkce" } });
  } catch (error) {
    console.error(`Google sign-in disabled: VITE_SUPABASE_URL "${url}" is invalid.`, error);
    return null;
  }
}

export const supabase = makeClient();
