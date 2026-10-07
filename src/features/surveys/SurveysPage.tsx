import { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import type { RootState } from "../../store";
import { logout } from "../../store/authSlice";
import {
  surveyApi,
  useCreateSurveyMutation,
  useDeleteSurveyMutation,
  useDuplicateSurveyMutation,
  useGetSurveysQuery
} from "../../store/api";
import type { SurveyStatus } from "../../types/survey";

export function SurveysPage() {
  const user = useSelector((s: RootState) => s.auth.user);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialQ = searchParams.get("q") || "";
  const statusFilter = (searchParams.get("status") || "all") as SurveyStatus | "all";
  const sortOrder = (searchParams.get("sort") || "newest") as "newest" | "oldest" | "title";

  const [queryInput, setQueryInput] = useState(initialQ);
  const { data: surveys = [], isLoading, isError, refetch } = useGetSurveysQuery(user?.id || 0, { skip: !user });
  const [createSurvey] = useCreateSurveyMutation();
  const [duplicateSurvey] = useDuplicateSurveyMutation();
  const [deleteSurvey] = useDeleteSurveyMutation();

  useEffect(() => {
    const timer = setTimeout(() => {
      const next = new URLSearchParams(searchParams);
      if (queryInput) next.set("q", queryInput);
      else next.delete("q");
      setSearchParams(next, { replace: true });
    }, 300);
    return () => clearTimeout(timer);
  }, [queryInput]);

  const filtered = useMemo(() => {
    const q = (searchParams.get("q") || "").toLowerCase();
    return [...surveys]
      .filter((s) => (!q || s.title.toLowerCase().includes(q)) && (statusFilter === "all" || s.status === statusFilter))
      .sort((a, b) => {
        if (sortOrder === "title") return a.title.localeCompare(b.title);
        if (sortOrder === "oldest") return a.updatedAt.localeCompare(b.updatedAt);
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [surveys, searchParams, statusFilter, sortOrder]);

  async function handleCreate() {
    if (!user) return;
    const res = await createSurvey({ userId: user.id });
    if ("data" in res && res.data) {
      navigate(`/surveys/${res.data.id}/edit`);
    }
  }

  function handleLogout() {
    dispatch(logout());
    dispatch(surveyApi.util.resetApiState());
    navigate("/login");
  }

  return (
    <div style={{ maxWidth: 960, margin: "0 auto", padding: 20 }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <h1>FormLab — Мои опросы</h1>
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <span>{user?.name}</span>
          <button onClick={handleCreate}>Создать опрос</button>
          <button onClick={handleLogout}>Выйти</button>
        </div>
      </header>

      <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
        <input
          placeholder="Поиск по названию..."
          value={queryInput}
          onChange={(e) => setQueryInput(e.target.value)}
        />
        <select
          value={statusFilter}
          onChange={(e) => {
            const next = new URLSearchParams(searchParams);
            if (e.target.value === "all") next.delete("status");
            else next.set("status", e.target.value);
            setSearchParams(next);
          }}
        >
          <option value="all">Все статусы</option>
          <option value="draft">Черновики</option>
          <option value="published">Опубликованные</option>
          <option value="closed">Закрытые</option>
        </select>
        <select
          value={sortOrder}
          onChange={(e) => {
            const next = new URLSearchParams(searchParams);
            next.set("sort", e.target.value);
            setSearchParams(next);
          }}
        >
          <option value="newest">Сначала новые</option>
          <option value="oldest">Сначала старые</option>
          <option value="title">По названию</option>
        </select>
      </div>

      {isLoading && <p>Загрузка опросов...</p>}
      {isError && (
        <div>
          <p>Не удалось загрузить опросы.</p>
          <button onClick={() => refetch()}>Повторить</button>
        </div>
      )}
      {!isLoading && filtered.length === 0 && <p>Опросов пока нет.</p>}

      <div style={{ display: "grid", gap: 12 }}>
        {filtered.map((s) => (
          <div key={s.id} style={{ border: "1px solid #ddd", borderRadius: 8, padding: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3>{s.title}</h3>
              <span>{s.status}</span>
            </div>
            <p>Вопросов: {s.questions.length} | Ответов: {s.responseCount} | Обновлен: {new Date(s.updatedAt).toLocaleDateString()}</p>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <Link to={`/surveys/${s.id}/edit`}>Редактор</Link>
              <Link to={`/surveys/${s.id}/preview`}>Превью</Link>
              <Link to={`/surveys/${s.id}/results`}>Результаты</Link>
              <button onClick={() => duplicateSurvey(s.id)}>Дублировать</button>
              <button onClick={() => navigator.clipboard?.writeText(`${window.location.origin}/s/${s.id}`)}>
                Скопировать ссылку
              </button>
              <button
                onClick={() => {
                  if (window.confirm(`Удалить опрос "${s.title}"?`)) deleteSurvey(s.id);
                }}
              >
                Удалить
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
