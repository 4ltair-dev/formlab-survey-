import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useGetResponsesQuery, useGetSurveyByIdQuery } from "../../store/api";
import type { AnswerValue, Question, Survey, SurveyResponse } from "../../types/survey";

function exportCsv(survey: Survey, responses: SurveyResponse[]) {
  const headers = ["response_id", "submitted_at", ...survey.questions.map((q) => q.title)];
  const escape = (val: unknown) => `"${String(val ?? "").replace(/"/g, '""')}"`;

  const lines = responses.map((r) => {
    const cells = survey.questions.map((q) => {
      const raw = r.answers[q.id];
      if (Array.isArray(raw)) {
        return raw.map((id) => q.options?.find((o) => o.id === id)?.label || id).join("; ");
      }
      if (typeof raw === "string" && q.options) {
        return q.options.find((o) => o.id === raw)?.label || raw;
      }
      return raw ?? "";
    });
    return [r.id, r.submittedAt, ...cells].map(escape).join(",");
  });

  const csv = "\uFEFF" + [headers.map(escape).join(","), ...lines].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `survey_${survey.id}_results.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function QuestionSummary({ q, responses }: { q: Question; responses: SurveyResponse[] }) {
  const values: AnswerValue[] = responses.map((r) => r.answers[q.id] ?? null);

  if (q.type === "single_choice" || q.type === "dropdown" || q.type === "multiple_choice") {
    const chartData = (q.options || []).map((opt) => {
      const count = values.filter((v) => (Array.isArray(v) ? v.includes(opt.id) : v === opt.id)).length;
      return { name: opt.label, count };
    });

    return (
      <div>
        {q.type === "multiple_choice" && <small>Сумма по вариантам может превышать 100%.</small>}
        <div style={{ width: "100%", height: 220 }}>
          <ResponsiveContainer>
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="count" fill="#2563eb" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    );
  }

  if (q.type === "scale" || q.type === "rating") {
    const nums = values.map((v) => Number(v)).filter((n) => Number.isFinite(n) && n > 0);
    const avg = nums.length ? (nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(2) : "—";
    return <p>Среднее значение: <b>{avg}</b> (ответов: {nums.length})</p>;
  }

  const textItems = values.filter((v) => typeof v === "string" && v.trim() !== "") as string[];
  return (
    <ul>
      {textItems.slice(0, 15).map((txt, idx) => (
        <li key={idx}>{txt}</li>
      ))}
    </ul>
  );
}

export function ResultsPage() {
  const { id } = useParams();
  const surveyId = Number(id);
  const { data: survey, isLoading } = useGetSurveyByIdQuery(surveyId);
  const { data: responses = [] } = useGetResponsesQuery(surveyId);
  const [tab, setTab] = useState<"summary" | "individual">("summary");
  const [selectedIdx, setSelectedIdx] = useState(0);

  if (isLoading || !survey) return <p style={{ padding: 20 }}>Загрузка результатов...</p>;

  const lastDate = responses.length
    ? new Date(responses[responses.length - 1].submittedAt).toLocaleString()
    : "нет ответов";

  return (
    <div style={{ maxWidth: 880, margin: "0 auto", padding: 20 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
        <Link to="/">Назад к опросам</Link>
        <button onClick={() => exportCsv(survey, responses)}>Экспорт в CSV</button>
      </div>

      <h2>Результаты: {survey.title}</h2>
      <p>Всего ответов: <b>{responses.length}</b> | Последний ответ: {lastDate}</p>

      <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
        <button onClick={() => setTab("summary")}>Сводка</button>
        <button onClick={() => setTab("individual")}>Отдельные ответы</button>
      </div>

      {tab === "summary" ? (
        <div style={{ display: "grid", gap: 16 }}>
          {survey.questions.map((q) => (
            <div key={q.id} style={{ border: "1px solid #ddd", borderRadius: 8, padding: 14 }}>
              <h4>{q.title}</h4>
              <QuestionSummary q={q} responses={responses} />
            </div>
          ))}
        </div>
      ) : responses.length === 0 ? (
        <p>Ответов пока нет.</p>
      ) : (
        <div>
          <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
            <button disabled={selectedIdx <= 0} onClick={() => setSelectedIdx((i) => i - 1)}>Пред.</button>
            <span>Ответ {selectedIdx + 1} из {responses.length}</span>
            <button disabled={selectedIdx >= responses.length - 1} onClick={() => setSelectedIdx((i) => i + 1)}>След.</button>
          </div>
          <div style={{ border: "1px solid #ddd", borderRadius: 8, padding: 14 }}>
            {survey.questions.map((q) => (
              <div key={q.id} style={{ marginBottom: 10 }}>
                <b>{q.title}:</b> {JSON.stringify(responses[selectedIdx].answers[q.id] ?? "—")}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
