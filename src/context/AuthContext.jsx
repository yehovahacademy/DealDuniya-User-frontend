import { createContext, useCallback, useEffect, useState } from "react";
import { TOKEN_KEY } from "../services/api.js";
import * as authService from "../services/authService.js";
import { supabase } from "../config/supabase.js";

export const AuthContext = createContext(null);

const USER_KEY = "user";
// Set while the browser is away at Google, so the login page knows to finish sign-in on return.
const GOOGLE_PENDING_KEY = "googleLoginFrom";

function loadUser() {
  try {
    return localStorage.getItem(TOKEN_KEY) ? JSON.parse(localStorage.getItem(USER_KEY)) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(loadUser);

  const save = ({ token, user }) => {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    setUser(user);
  };

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setUser(null);
  }, []);

  // Drop a stored session if the token has expired or been rejected.
  useEffect(() => {
    if (!localStorage.getItem(TOKEN_KEY)) return;
    authService.me().catch((err) => {
      if (err?.response?.status === 401) logout();
    });
  }, [logout]);

  const value = {
    user,
    login: async (email, password) => save(await authService.login(email, password)),
    register: async (name, email, password) => save(await authService.register(name, email, password)),

    // Google sign-in via Supabase. Leaves the site; Google sends the browser back to /login.
    googleAvailable: Boolean(supabase),
    startGoogleLogin: async (from) => {
      sessionStorage.setItem(GOOGLE_PENDING_KEY, from);
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${window.location.origin}/login` },
      });
      if (error) {
        sessionStorage.removeItem(GOOGLE_PENDING_KEY);
        throw error;
      }
    },
    // Where to go after an in-progress Google sign-in, or null if there is none.
    pendingGoogleLogin: () => (supabase ? sessionStorage.getItem(GOOGLE_PENDING_KEY) : null),
    // On return from Google: trade the Supabase session for our own token.
    finishGoogleLogin: async () => {
      sessionStorage.removeItem(GOOGLE_PENDING_KEY);
      try {
        const { data, error } = await supabase.auth.getSession(); // waits for the ?code= exchange
        if (error || !data.session) throw error || new Error("Google sign-in was cancelled");
        save(await authService.loginWithSupabase(data.session.access_token));
      } finally {
        // Only our own token is kept; the Supabase session was just a means to get it.
        await supabase.auth.signOut({ scope: "local" });
      }
    },
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
