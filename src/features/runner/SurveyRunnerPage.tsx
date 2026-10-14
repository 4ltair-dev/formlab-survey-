import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z, type ZodTypeAny } from "zod";
import { useGetSurveyByIdQuery, useSubmitResponseMutation } from "../../store/api";
import type { AnswerValue, Question } from "../../types/survey";

function buildDynamicSchema(questions: Question[]) {
  const shape: Record<string, ZodTypeAny> = {};
  for (const q of questions) {
    if (q.type === "multiple_choice") {
      shape[q.id] = q.required
        ? z.array(z.string()).min(1, "Выберите хотя бы один вариант")
        : z.array(z.string()).optional();
    } else if (q.type === "scale" || q.type === "rating") {
      shape[q.id] = q.required
        ? z.coerce.number({ invalid_type_error: "Выберите значение" }).min(1, "Обязательное поле")
        : z.coerce.number().optional();
    } else {
      shape[q.id] = q.required
        ? z.string().min(1, "Обязательное поле")
        : z.string().optional();
    }
  }
  return z.object(shape);
}

export function SurveyRunnerPage({ previewMode = false }: { previewMode?: boolean }) {
  const { id } = useParams();
  const surveyId = Number(id);
  const navigate = useNavigate();
  const { data: survey, isLoading, isError } = useGetSurveyByIdQuery(surveyId);
  const [submitResponse, { isLoading: isSubmitting }] = useSubmitResponseMutation();

  const draftKey = `formlab_draft_${surveyId}`;
  const doneKey = `formlab_done_${surveyId}`;
  const [alreadyDone] = useState(() => Boolean(localStorage.getItem(doneKey)));

  const schema = useMemo(() => buildDynamicSchema(survey?.questions || []), [survey]);

  const savedDraft = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem(draftKey) || "{}") as Record<string, AnswerValue>;
    } catch {
      return {};
    }
  }, [draftKey]);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors }
  } = useForm<Record<string, unknown>>({
    resolver: zodResolver(schema),
    defaultValues: savedDraft
  });

  const watched = watch();
  useEffect(() => {
    if (!previewMode) {
      localStorage.setItem(draftKey, JSON.stringify(watched));
    }
  }, [watched, draftKey, previewMode]);

  if (isLoading) return <p style={{ padding: 20 }}>Загрузка опроса...</p>;
  if (isError || !survey) return <p style={{ padding: 20 }}>Опрос не найден.</p>;

  if (!previewMode && survey.status !== "published") {
    return (
      <div style={{ maxWidth: 540, margin: "60px auto", padding: 20 }}>
        <h2>Опрос недоступен</h2>
        <p>Автор ещё не опубликовал или уже закрыл этот опрос.</p>
      </div>
    );
  }

  if (!previewMode && alreadyDone) {
    return (
      <div style={{ maxWidth: 540, margin: "60px auto", padding: 20 }}>
        <h2>Вы уже проходили этот опрос</h2>
        <p>Повторная отправка с этого браузера ограничена.</p>
      </div>
    );
  }

  async function onSubmit(values: Record<string, unknown>) {
    if (previewMode) {
      alert("Режим превью: ответы не сохраняются");
      return;
    }
    const answers: Record<string, AnswerValue> = {};
    for (const q of survey?.questions || []) {
      const raw = values[q.id];
      answers[q.id] = (raw === undefined ? null : raw) as AnswerValue;
    }
    const res = await submitResponse({ surveyId, answers });
    if ("data" in res) {
      localStorage.removeItem(draftKey);
      localStorage.setItem(doneKey, "1");
      navigate(`/s/${surveyId}/done`);
    }
  }

  return (
    <div style={{ maxWidth: 640, margin: "0 auto", padding: 20 }}>
      {previewMode && (
        <div style={{ padding: 8, background: "#eef", marginBottom: 12 }}>
          Режим превью | <Link to={`/surveys/${survey.id}/edit`}>Вернуться в редактор</Link>
        </div>
      )}
      <h1>{survey.title}</h1>
      {survey.description && <p>{survey.description}</p>}

      <form onSubmit={handleSubmit(onSubmit)} style={{ display: "grid", gap: 16 }}>
        {survey.questions.map((q) => (
          <div key={q.id} style={{ border: "1px solid #ddd", borderRadius: 8, padding: 12 }}>
            <label style={{ display: "block", fontWeight: 600, marginBottom: 6 }}>
              {q.title} {q.required && <span style={{ color: "crimson" }}>*</span>}
            </label>

            {q.type === "short_text" && <input {...register(q.id)} style={{ width: "100%" }} />}
            {q.type === "long_text" && <textarea {...register(q.id)} rows={3} style={{ width: "100%" }} />}
            {q.type === "date" && <input type="date" {...register(q.id)} />}

            {q.type === "dropdown" && (
              <select {...register(q.id)} defaultValue="">
                <option value="">Выберите...</option>
                {(q.options || []).map((o) => (
                  <option key={o.id} value={o.id}>{o.label}</option>
                ))}
              </select>
            )}

            {q.type === "single_choice" &&
              (q.options || []).map((o) => (
                <label key={o.id} style={{ display: "block" }}>
                  <input type="radio" value={o.id} {...register(q.id)} /> {o.label}
                </label>
              ))}

            {q.type === "multiple_choice" &&
              (q.options || []).map((o) => (
                <label key={o.id} style={{ display: "block" }}>
                  <input type="checkbox" value={o.id} {...register(q.id)} /> {o.label}
                </label>
              ))}

            {q.type === "scale" && (
              <input type="range" min={q.scale?.min ?? 1} max={q.scale?.max ?? 10} {...register(q.id)} />
            )}

            {q.type === "rating" && (
              <select {...register(q.id)} defaultValue="">
                <option value="">Оценка...</option>
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>{n} ★</option>
                ))}
              </select>
            )}

            {errors[q.id] && (
              <small style={{ color: "crimson", display: "block", marginTop: 4 }}>
                {String(errors[q.id]?.message || "Проверьте поле")}
              </small>
            )}
          </div>
        ))}

        <button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Отправка..." : "Отправить ответы"}
        </button>
      </form>
    </div>
  );
}

export function SurveyDonePage() {
  return (
    <div style={{ maxWidth: 520, margin: "60px auto", padding: 20 }}>
      <h2>Спасибо, ответ записан!</h2>
      <p>Ваши ответы успешно сохранены.</p>
    </div>
  );
}
