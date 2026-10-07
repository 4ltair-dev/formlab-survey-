import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useGetSurveyByIdQuery, useUpdateSurveyMutation } from "../../store/api";
import type { Option, Question, QuestionType, Survey } from "../../types/survey";

const QUESTION_TYPES: Array<{ value: QuestionType; label: string }> = [
  { value: "short_text", label: "Короткий текст" },
  { value: "long_text", label: "Абзац" },
  { value: "single_choice", label: "Один вариант" },
  { value: "multiple_choice", label: "Несколько вариантов" },
  { value: "dropdown", label: "Выпадающий список" },
  { value: "scale", label: "Шкала" },
  { value: "rating", label: "Рейтинг (1-5)" },
  { value: "date", label: "Дата" }
];

function hasOptions(type: QuestionType): boolean {
  return type === "single_choice" || type === "multiple_choice" || type === "dropdown";
}

function createQuestion(type: QuestionType): Question {
  return {
    id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    type,
    title: "Новый вопрос",
    required: false,
    options: hasOptions(type)
      ? [
          { id: `o_${Date.now()}_1`, label: "Вариант 1" },
          { id: `o_${Date.now()}_2`, label: "Вариант 2" }
        ]
      : undefined,
    scale: type === "scale" ? { min: 1, max: 10, minLabel: "Мин", maxLabel: "Макс" } : undefined
  };
}

interface SortableCardProps {
  q: Question;
  errorMsg?: string;
  onChange: (next: Question) => void;
  onDuplicate: () => void;
  onRemove: () => void;
}

function SortableQuestionCard({ q, errorMsg, onChange, onDuplicate, onRemove }: SortableCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: q.id });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    border: errorMsg ? "2px solid crimson" : "1px solid #ccc",
    borderRadius: 8,
    padding: 12,
    background: "#fff"
  };

  function handleTypeChange(nextType: QuestionType) {
    const keepOptions = hasOptions(nextType)
      ? q.options && q.options.length >= 2
        ? q.options
        : [
            { id: `o_${Date.now()}_1`, label: "Вариант 1" },
            { id: `o_${Date.now()}_2`, label: "Вариант 2" }
          ]
      : undefined;

    onChange({
      ...q,
      type: nextType,
      options: keepOptions,
      scale: nextType === "scale" ? q.scale || { min: 1, max: 10, minLabel: "Мин", maxLabel: "Макс" } : undefined
    });
  }

  function updateOption(optId: string, label: string) {
    const opts = (q.options || []).map((o: Option) => (o.id === optId ? { ...o, label } : o));
    onChange({ ...q, options: opts });
  }

  return (
    <div ref={setNodeRef} style={style}>
      <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 8 }}>
        <button type="button" {...attributes} {...listeners} title="Перетащить">
          ::
        </button>
        <input
          value={q.title}
          placeholder="Текст вопроса"
          onChange={(e) => onChange({ ...q, title: e.target.value })}
          style={{ flex: 1 }}
        />
        <select value={q.type} onChange={(e) => handleTypeChange(e.target.value as QuestionType)}>
          {QUESTION_TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
        <label>
          <input
            type="checkbox"
            checked={q.required}
            onChange={(e) => onChange({ ...q, required: e.target.checked })}
          />
          Обязательный
        </label>
        <button type="button" onClick={onDuplicate}>Копия</button>
        <button type="button" onClick={onRemove}>Удалить</button>
      </div>

      {hasOptions(q.type) && (
        <div style={{ display: "grid", gap: 6, marginLeft: 24 }}>
          {(q.options || []).map((opt) => (
            <div key={opt.id} style={{ display: "flex", gap: 6 }}>
              <input value={opt.label} onChange={(e) => updateOption(opt.id, e.target.value)} />
              {(q.options || []).length > 2 && (
                <button
                  type="button"
                  onClick={() => onChange({ ...q, options: (q.options || []).filter((x) => x.id !== opt.id) })}
                >
                  x
                </button>
              )}
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              onChange({
                ...q,
                options: [...(q.options || []), { id: `o_${Date.now()}`, label: `Вариант ${(q.options || []).length + 1}` }]
              })
            }
          >
            + Вариант
          </button>
        </div>
      )}

      {q.type === "scale" && (
        <div style={{ display: "flex", gap: 8, marginLeft: 24, flexWrap: "wrap" }}>
          <label>
            От{" "}
            <input
              type="number"
              value={q.scale?.min ?? 1}
              onChange={(e) => onChange({ ...q, scale: { ...(q.scale || { min: 1, max: 10 }), min: Number(e.target.value) } })}
              style={{ width: 60 }}
            />
          </label>
          <label>
            До{" "}
            <input
              type="number"
              value={q.scale?.max ?? 10}
              onChange={(e) => onChange({ ...q, scale: { ...(q.scale || { min: 1, max: 10 }), max: Number(e.target.value) } })}
              style={{ width: 60 }}
            />
          </label>
        </div>
      )}

      {errorMsg && <p style={{ color: "crimson", marginTop: 6 }}>{errorMsg}</p>}
    </div>
  );
}

export function EditorPage() {
  const { id } = useParams();
  const surveyId = Number(id);
  const { data, isLoading } = useGetSurveyByIdQuery(surveyId);
  const [updateSurvey] = useUpdateSurveyMutation();

  const [draft, setDraft] = useState<Survey | null>(null);
  const [saveState, setSaveState] = useState<"saved" | "saving" | "error">("saved");
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [publishModalOpen, setPublishModalOpen] = useState(false);
  const initializedRef = useRef(false);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  useEffect(() => {
    if (data && !initializedRef.current) {
      setDraft(structuredClone(data));
      initializedRef.current = true;
    }
  }, [data]);

  useEffect(() => {
    if (!draft || !initializedRef.current) return;
    setSaveState("saving");
    const timer = setTimeout(async () => {
      const res = await updateSurvey(draft);
      setSaveState("error" in res && res.error ? "error" : "saved");
    }, 800);
    return () => clearTimeout(timer);
  }, [draft]);

  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (saveState === "saving") {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [saveState]);

  if (isLoading || !draft) return <p style={{ padding: 20 }}>Загрузка редактора...</p>;

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!draft || !over || active.id === over.id) return;
    const oldIndex = draft.questions.findIndex((q) => q.id === active.id);
    const newIndex = draft.questions.findIndex((q) => q.id === over.id);
    setDraft({ ...draft, questions: arrayMove(draft.questions, oldIndex, newIndex) });
  }

  async function handlePublishToggle() {
    if (!draft) return;
    if (draft.status === "published") {
      const next = { ...draft, status: "closed" as const };
      setDraft(next);
      await updateSurvey(next);
      return;
    }

    const errs: Record<string, string> = {};
    if (!draft.title.trim()) errs._title = "Укажите название опроса";
    if (draft.questions.length === 0) errs._empty = "Добавьте хотя бы один вопрос";
    for (const q of draft.questions) {
      if (!q.title.trim()) errs[q.id] = "Заполните заголовок вопроса";
      if (hasOptions(q.type) && (q.options || []).some((o) => !o.label.trim())) {
        errs[q.id] = "Уберите пустые варианты ответа";
      }
    }
    setValidationErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const next = { ...draft, status: "published" as const };
    setDraft(next);
    await updateSurvey(next);
    setPublishModalOpen(true);
  }

  const publicUrl = `${window.location.origin}/s/${draft.id}`;

  return (
    <div style={{ maxWidth: 860, margin: "0 auto", padding: 20 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
        <Link to="/">Назад к списку</Link>
        <div>
          Статус сохранения:{" "}
          <b>{saveState === "saving" ? "Сохранение..." : saveState === "error" ? "Ошибка сохранения" : "Сохранено"}</b>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <Link to={`/surveys/${draft.id}/preview`}>Превью</Link>
          <button onClick={handlePublishToggle}>
            {draft.status === "published" ? "Закрыть опрос" : "Опубликовать"}
          </button>
        </div>
      </div>

      <div style={{ display: "grid", gap: 8, marginBottom: 16 }}>
        <input
          value={draft.title}
          onChange={(e) => setDraft({ ...draft, title: e.target.value })}
          placeholder="Название опроса"
          style={{ fontSize: 20, padding: 8 }}
        />
        {validationErrors._title && <small style={{ color: "crimson" }}>{validationErrors._title}</small>}
        <textarea
          value={draft.description || ""}
          onChange={(e) => setDraft({ ...draft, description: e.target.value })}
          placeholder="Описание опроса"
          rows={2}
        />
        {validationErrors._empty && <small style={{ color: "crimson" }}>{validationErrors._empty}</small>}
      </div>

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={draft.questions.map((q) => q.id)} strategy={verticalListSortingStrategy}>
          <div style={{ display: "grid", gap: 10, marginBottom: 16 }}>
            {draft.questions.map((q, idx) => (
              <SortableQuestionCard
                key={q.id}
                q={q}
                errorMsg={validationErrors[q.id]}
                onChange={(nextQ) => {
                  const nextList = [...draft.questions];
                  nextList[idx] = nextQ;
                  setDraft({ ...draft, questions: nextList });
                }}
                onDuplicate={() => {
                  const copy = { ...structuredClone(q), id: `q_${Date.now()}` };
                  const nextList = [...draft.questions];
                  nextList.splice(idx + 1, 0, copy);
                  setDraft({ ...draft, questions: nextList });
                }}
                onRemove={() => {
                  setDraft({ ...draft, questions: draft.questions.filter((item) => item.id !== q.id) });
                }}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {QUESTION_TYPES.map((t) => (
          <button
            key={t.value}
            type="button"
            onClick={() => setDraft({ ...draft, questions: [...draft.questions, createQuestion(t.value)] })}
          >
            + {t.label}
          </button>
        ))}
      </div>

      {publishModalOpen && (
        <div style={{ marginTop: 20, padding: 14, border: "2px solid #2b7", borderRadius: 8, background: "#f4fff8" }}>
          <h4>Опрос опубликован!</h4>
          <p>Ссылка для респондентов: <code>{publicUrl}</code></p>
          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={() => navigator.clipboard?.writeText(publicUrl)}>Скопировать</button>
            <button onClick={() => setPublishModalOpen(false)}>Закрыть</button>
          </div>
        </div>
      )}
    </div>
  );
}
