import { useEffect, useRef, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import useAuth from "../hooks/useAuth.js";
import { useStore } from "../context/CartContext.jsx";
import { errorMessage } from "../services/api.js";

export default function Login() {
  const { user, login, register, googleAvailable, startGoogleLogin, pendingGoogleLogin, finishGoogleLogin } = useAuth();
  const { toast } = useStore();
  const navigate = useNavigate();
  const location = useLocation();
  // Read once: set before leaving for Google, so it survives the round trip.
  const [googleFrom] = useState(pendingGoogleLogin);
  const from = location.state?.from || googleFrom || "/home"; // e.g. back to /checkout
  const [mode, setMode] = useState("login"); // login | register
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(Boolean(googleFrom));
  const finishing = useRef(false);

  // Back from Google: swap the Supabase session for our own token.
  useEffect(() => {
    if (!googleFrom || finishing.current) return;
    finishing.current = true;
    finishGoogleLogin()
      .then(() => toast("Welcome"))
      .catch((err) => {
        setError(errorMessage(err, err?.message || "Google sign-in failed"));
        setGoogleBusy(false);
        navigate("/login", { replace: true }); // drop ?code= / ?error= from the URL
      });
  }, [googleFrom, finishGoogleLogin, toast, navigate]);

  if (user) return <Navigate to={from} replace />;

  const google = async () => {
    setError("");
    setGoogleBusy(true);
    try {
      await startGoogleLogin(from); // navigates away to Google on success
    } catch (err) {
      setError(err?.message || "Couldn't start Google sign-in");
      setGoogleBusy(false);
    }
  };

  if (googleBusy && googleFrom) {
    return (
      <section className="auth">
        <div className="auth-card"><p className="empty">Signing you in with Google…</p></div>
      </section>
    );
  }

  const isRegister = mode === "register";
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (isRegister) await register(form.name.trim(), form.email.trim().toLowerCase(), form.password);
      else await login(form.email.trim(), form.password);
      toast(isRegister ? "Account created" : "Welcome back");
      navigate(from, { replace: true });
    } catch (err) {
      setError(errorMessage(err, isRegister ? "Registration failed" : "Login failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="auth">
      <form className="auth-card" onSubmit={submit}>
        <h2>{isRegister ? "Create your account" : "Log in"}</h2>
        <p className="empty">{isRegister ? "Sign up to save your bag and check out faster." : "Log in to add items to your bag."}</p>

        {googleAvailable && (
          <>
            <button type="button" className="auth-google" onClick={google} disabled={googleBusy || busy}>
              <svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true">
                <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
                <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
                <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
                <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
              </svg>
              {googleBusy ? "Redirecting…" : "Continue with Google"}
            </button>
            <div className="auth-or"><span>or</span></div>
          </>
        )}

        {isRegister && (
          <label>Name<input value={form.name} onChange={set("name")} required autoComplete="name" /></label>
        )}
        <label>Email<input type="email" value={form.email} onChange={set("email")} required autoComplete="email" /></label>
        <label>
          Password
          <input
            type="password"
            value={form.password}
            onChange={set("password")}
            required
            minLength={isRegister ? 8 : undefined}
            autoComplete={isRegister ? "new-password" : "current-password"}
          />
        </label>

        {error && <p className="auth-err">{error}</p>}

        <button className="btn" disabled={busy}>{busy ? "Please wait…" : isRegister ? "Create account" : "Log in"}</button>
        <button type="button" className="auth-sw" onClick={() => { setMode(isRegister ? "login" : "register"); setError(""); }}>
          {isRegister ? "Already have an account? Log in" : "New here? Create an account"}
        </button>
      </form>
    </section>
  );
}
