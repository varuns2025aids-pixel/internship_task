import { useState } from "react";

export default function AuthForm({ onAuthenticate }) {
  const [mode, setMode] = useState("login");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);
    const formData = new FormData(event.currentTarget);
    const credentials = Object.fromEntries(formData.entries());

    try {
      await onAuthenticate(mode, credentials);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const registerMode = mode === "register";

  return (
    <main className="auth-page">
      <form className="auth-form" onSubmit={submit}>
        <p className="eyebrow">PULSEWORKS WORKSPACE</p>
        <h2>{registerMode ? "Create your account" : "Welcome back"}</h2>
        <p className="page-subtitle">
          {registerMode ? "Register to manage your tasks." : "Sign in to continue to your tasks."}
        </p>

        {registerMode && (
          <label className="field">
            <span>Name</span>
            <input name="name" autoComplete="name" required minLength={2} maxLength={80} />
          </label>
        )}
        <label className="field">
          <span>Email</span>
          <input name="email" type="email" autoComplete="email" required maxLength={254} />
        </label>
        <label className="field">
          <span>Password</span>
          <input
            name="password"
            type="password"
            autoComplete={registerMode ? "new-password" : "current-password"}
            required
            minLength={registerMode ? 12 : 1}
            maxLength={72}
          />
          {registerMode && <small className="field__hint">Use at least 12 characters.</small>}
        </label>
        {error && <p className="field__error" role="alert">{error}</p>}
        <button className="btn" type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Please wait…" : registerMode ? "Create account" : "Sign in"}
        </button>
        <p className="auth-form__switch">
          {registerMode ? "Already registered?" : "New to PulseWorks?"}{" "}
          <button
            className="text-button"
            type="button"
            onClick={() => {
              setMode(registerMode ? "login" : "register");
              setError("");
            }}
          >
            {registerMode ? "Sign in" : "Create account"}
          </button>
        </p>
      </form>
    </main>
  );
}
