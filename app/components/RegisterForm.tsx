"use client";

import { FormEvent, useState } from "react";
import { useThemeLocale } from "./ThemeLocaleContext";
import styles from "../page.module.css";

interface RegisterFormProps {
  onSuccess?: () => void;
  onError?: (message: string) => void;
  onRegisteredNotice?: (message: string) => void;
  onSwitchToLogin?: () => void;
}

export default function RegisterForm({
  onSuccess,
  onRegisteredNotice,
  onSwitchToLogin,
}: RegisterFormProps) {
  const { t } = useThemeLocale();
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
        const errorMessage =
          data.message || t("Đăng ký không thành công", "Registration failed");
        setError(errorMessage);
        return;
      }

      if (data.autoLogin) {
        if (onSuccess) onSuccess();
        window.location.href = typeof data.redirectTo === "string" && data.redirectTo.startsWith("/")
          ? data.redirectTo
          : "/dashboard";
      } else {
        if (onSwitchToLogin) onSwitchToLogin();
        if (onRegisteredNotice) {
          onRegisteredNotice(
            t(
              "Đăng ký thành công! Vui lòng bấm Đăng nhập qua SSO bằng tài khoản vừa tạo.",
              "Registration successful! Please click Sign in with SSO using your new account.",
            ),
          );
        }
      }
    } catch (err) {
      const errorMessage =
        err instanceof Error
          ? err.message
          : t("Lỗi kết nối mạng", "Network connection error");
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className={styles.registerForm}>
      <h2 className={styles.formTitle}>
        {t("Tạo tài khoản mới", "Create a new account")}
      </h2>

      {error && <div className={styles.formError}>{error}</div>}

      <div className={styles.formGroup}>
        <label htmlFor="fullName" className={styles.formLabel}>
          {t("Họ và tên", "Full Name")}
        </label>
        <input
          id="fullName"
          type="text"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder={t("Nguyễn Văn An", "John Doe")}
          className={styles.formInput}
          required
          disabled={loading}
        />
      </div>

      <div className={styles.formGroup}>
        <label htmlFor="username" className={styles.formLabel}>
          {t("Tên đăng nhập", "Username")}
        </label>
        <input
          id="username"
          type="text"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder={t("nguyenvanan", "johndoe")}
          className={styles.formInput}
          required
          disabled={loading}
        />
      </div>

      <div className={styles.formGroup}>
        <label htmlFor="email" className={styles.formLabel}>
          {t("Email công việc", "Work Email")}
        </label>
        <input
          id="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={t("ten@congty.vn", "name@company.com")}
          className={styles.formInput}
          required
          disabled={loading}
        />
      </div>

      <div className={styles.formGroup}>
        <label htmlFor="password" className={styles.formLabel}>
          {t("Mật khẩu (tối thiểu 8 ký tự)", "Password (min 8 characters)")}
        </label>
        <input
          id="password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder={t("Tối thiểu 8 ký tự", "Minimum 8 characters")}
          className={styles.formInput}
          required
          disabled={loading}
          minLength={8}
        />
      </div>

      <div className={styles.formGroup}>
        <label htmlFor="passwordConfirm" className={styles.formLabel}>
          {t("Xác nhận mật khẩu", "Confirm Password")}
        </label>
        <input
          id="passwordConfirm"
          type="password"
          value={passwordConfirm}
          onChange={(e) => setPasswordConfirm(e.target.value)}
          placeholder={t("Nhập lại mật khẩu", "Re-enter password")}
          className={styles.formInput}
          required
          disabled={loading}
          minLength={8}
        />
      </div>

      <button type="submit" className={styles.primaryButton} disabled={loading}>
        {loading
          ? t("Đang xử lý...", "Processing...")
          : t("Tạo tài khoản", "Create Account")}
      </button>

      <button
        type="button"
        className={styles.secondaryButton}
        onClick={onSwitchToLogin}
        disabled={loading}
        style={{ marginTop: "0.5rem" }}
      >
        {t("Đã có tài khoản? Quay lại đăng nhập", "Already have an account? Back to sign in")}
      </button>
    </form>
  );
}
