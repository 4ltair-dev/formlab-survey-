import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useDispatch } from "react-redux";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import type { RootState } from "../../store";
import { setCredentials } from "../../store/authSlice";
import { useLoginUserMutation, useRegisterUserMutation } from "../../store/api";

const loginSchema = z.object({
  email: z.string().email("Введите корректный email"),
  password: z.string().min(6, "Минимум 6 символов")
});

const registerSchema = loginSchema
  .extend({
    name: z.string().min(2, "Укажите имя"),
    confirmPassword: z.string()
  })
  .refine((v) => v.password === v.confirmPassword, {
    path: ["confirmPassword"],
    message: "Пароли не совпадают"
  });

type LoginForm = z.infer<typeof loginSchema>;
type RegisterForm = z.infer<typeof registerSchema>;

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const token = useSelector((s: RootState) => s.auth.token);
  const location = useLocation();
  if (!token) {
    return <Navigate to="/login" state={{ from: location.pathname + location.search }} replace />;
  }
  return <>{children}</>;
}

export function LoginPage() {
  const [serverError, setServerError] = useState("");
  const [loginUser, { isLoading }] = useLoginUserMutation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from || "/";

  const { register, handleSubmit, formState: { errors } } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "demo@formlab.local", password: "password123" }
  });

  async function onSubmit(values: LoginForm) {
    setServerError("");
    const res = await loginUser(values);
    if ("error" in res && res.error) {
      setServerError((res.error as { message?: string }).message || "Ошибка входа");
      return;
    }
    if ("data" in res && res.data) {
      dispatch(setCredentials(res.data));
      navigate(from, { replace: true });
    }
  }

  return (
    <div style={{ maxWidth: 400, margin: "60px auto", padding: 20 }}>
      <h2>Вход в FormLab</h2>
      <form onSubmit={handleSubmit(onSubmit)} style={{ display: "grid", gap: 12 }}>
        <label>
          Email
          <input type="email" {...register("email")} style={{ width: "100%" }} />
          {errors.email && <small style={{ color: "crimson" }}>{errors.email.message}</small>}
        </label>
        <label>
          Пароль
          <input type="password" {...register("password")} style={{ width: "100%" }} />
          {errors.password && <small style={{ color: "crimson" }}>{errors.password.message}</small>}
        </label>
        {serverError && <div style={{ color: "crimson" }}>{serverError}</div>}
        <button type="submit" disabled={isLoading}>Войти</button>
      </form>
      <p>Нет аккаунта? <Link to="/register">Регистрация</Link></p>
    </div>
  );
}

export function RegisterPage() {
  const [serverError, setServerError] = useState("");
  const [registerUser, { isLoading }] = useRegisterUserMutation();
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const { register, handleSubmit, formState: { errors } } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema)
  });

  async function onSubmit(values: RegisterForm) {
    setServerError("");
    const res = await registerUser({ email: values.email, password: values.password, name: values.name });
    if ("error" in res && res.error) {
      setServerError((res.error as { message?: string }).message || "Ошибка регистрации");
      return;
    }
    if ("data" in res && res.data) {
      dispatch(setCredentials(res.data));
      navigate("/", { replace: true });
    }
  }

  return (
    <div style={{ maxWidth: 400, margin: "60px auto", padding: 20 }}>
      <h2>Регистрация в FormLab</h2>
      <form onSubmit={handleSubmit(onSubmit)} style={{ display: "grid", gap: 12 }}>
        <label>
          Имя
          <input type="text" {...register("name")} style={{ width: "100%" }} />
          {errors.name && <small style={{ color: "crimson" }}>{errors.name.message}</small>}
        </label>
        <label>
          Email
          <input type="email" {...register("email")} style={{ width: "100%" }} />
          {errors.email && <small style={{ color: "crimson" }}>{errors.email.message}</small>}
        </label>
        <label>
          Пароль
          <input type="password" {...register("password")} style={{ width: "100%" }} />
          {errors.password && <small style={{ color: "crimson" }}>{errors.password.message}</small>}
        </label>
        <label>
          Подтвердите пароль
          <input type="password" {...register("confirmPassword")} style={{ width: "100%" }} />
          {errors.confirmPassword && <small style={{ color: "crimson" }}>{errors.confirmPassword.message}</small>}
        </label>
        {serverError && <div style={{ color: "crimson" }}>{serverError}</div>}
        <button type="submit" disabled={isLoading}>Создать аккаунт</button>
      </form>
      <p>Уже есть аккаунт? <Link to="/login">Войти</Link></p>
    </div>
  );
}
