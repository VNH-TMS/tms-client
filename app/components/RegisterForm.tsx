"use client";

import { FormEvent, useState } from "react";
import styles from "../page.module.css";

interface RegisterFormProps {
  onSuccess?: () => void;
  onError?: (message: string) => void;
  onSwitchToLogin?: () => void;
}

export default function RegisterForm({ onSuccess, onError, onSwitchToLogin }: RegisterFormProps) {
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          fullName,
          username,
          email,
          password,
          passwordConfirm,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        const errorMessage = data.message || "Registration failed";
        setError(errorMessage);
        if (onError) onError(errorMessage);
        return;
      }

      // Success
      if (data.autoLogin) {
        // User was auto-logged in, redirect to dashboard
        if (onSuccess) onSuccess();
        window.location.href = "/?success=Registration%20successful";
      } else {
        // User needs to log in manually
        if (onSwitchToLogin) onSwitchToLogin();
        if (onError) onError("Registration successful! Please log in with your credentials.");
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Network error";
      setError(errorMessage);
      if (onError) onError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className={styles.registerForm}>
      <h2 className={styles.formTitle}>Create Account</h2>

      {error && <div className={styles.formError}>{error}</div>}

      <div className={styles.formGroup}>
        <label htmlFor="fullName" className={styles.formLabel}>
          Full Name
        </label>
        <input
          id="fullName"
          type="text"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="John Doe"
          className={styles.formInput}
          required
          disabled={loading}
        />
      </div>

      <div className={styles.formGroup}>
        <label htmlFor="username" className={styles.formLabel}>
          Username
        </label>
        <input
          id="username"
          type="text"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="johndoe"
          className={styles.formInput}
          required
          disabled={loading}
        />
      </div>

      <div className={styles.formGroup}>
        <label htmlFor="email" className={styles.formLabel}>
          Email
        </label>
        <input
          id="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="john@example.com"
          className={styles.formInput}
          required
          disabled={loading}
        />
      </div>

      <div className={styles.formGroup}>
        <label htmlFor="password" className={styles.formLabel}>
          Password
        </label>
        <input
          id="password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Min 8 characters"
          className={styles.formInput}
          required
          disabled={loading}
          minLength={8}
        />
      </div>

      <div className={styles.formGroup}>
        <label htmlFor="passwordConfirm" className={styles.formLabel}>
          Confirm Password
        </label>
        <input
          id="passwordConfirm"
          type="password"
          value={passwordConfirm}
          onChange={(e) => setPasswordConfirm(e.target.value)}
          placeholder="Re-enter password"
          className={styles.formInput}
          required
          disabled={loading}
          minLength={8}
        />
      </div>

      <button
        type="submit"
        className={styles.primaryButton}
        disabled={loading}
      >
        {loading ? "Creating account..." : "Create Account"}
      </button>

      <button
        type="button"
        className={styles.secondaryButton}
        onClick={onSwitchToLogin}
        disabled={loading}
        style={{ marginTop: "0.5rem" }}
      >
        Already have an account? Sign in
      </button>
    </form>
  );
}
