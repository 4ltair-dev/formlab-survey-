import { createApi, fakeBaseQuery } from "@reduxjs/toolkit/query/react";
import type { AnswerValue, Survey, SurveyResponse, User } from "../types/survey";

const STORAGE_KEY = "formlab_db_v1";

interface DbSchema {
  users: Array<User & { password: string }>;
  surveys: Survey[];
  responses: SurveyResponse[];
}

function getSeedDb(): DbSchema {
  const now = new Date().toISOString();
  return {
    users: [{ id: 1, email: "demo@formlab.local", password: "password123", name: "Альтаир" }],
    surveys: [
      {
        id: 1,
        userId: 1,
        title: "Обратная связь по курсу React",
        description: "Короткий опрос по итогам модуля",
        status: "published",
        createdAt: now,
        updatedAt: now,
        questions: [
          {
            id: "q1",
            type: "single_choice",
            title: "Какая тема понравилась больше всего?",
            required: true,
            options: [
              { id: "o1", label: "Redux Toolkit и RTK Query" },
              { id: "o2", label: "React Hook Form + Zod" },
              { id: "o3", label: "Drag-and-drop (dnd-kit)" }
            ]
          },
          {
            id: "q2",
            type: "rating",
            title: "Оцените сложность проекта",
            required: true
          },
          {
            id: "q3",
            type: "long_text",
            title: "Что можно улучшить?",
            required: false
          }
        ]
      }
    ],
    responses: [
      {
        id: 1,
        surveyId: 1,
        answers: { q1: "o1", q2: 4, q3: "Больше практики с тестами" },
        submittedAt: now
      },
      {
        id: 2,
        surveyId: 1,
        answers: { q1: "o2", q2: 5, q3: "Все понятно" },
        submittedAt: now
      }
    ]
  };
}

function readDb(): DbSchema {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = getSeedDb();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    return JSON.parse(raw) as DbSchema;
  } catch {
    return getSeedDb();
  }
}

function writeDb(db: DbSchema): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

export const surveyApi = createApi({
  reducerPath: "surveyApi",
  baseQuery: fakeBaseQuery<{ message: string }>(),
  tagTypes: ["Surveys", "Survey", "Responses"],
  endpoints: (builder) => ({
    loginUser: builder.mutation<{ user: User; token: string }, { email: string; password: string }>({
      queryFn: async ({ email, password }) => {
        const db = readDb();
        const found = db.users.find((u) => u.email.toLowerCase() === email.toLowerCase() && u.password === password);
        if (!found) return { error: { message: "Неверный email или пароль" } };
        return { data: { user: { id: found.id, email: found.email, name: found.name }, token: `tok_${found.id}` } };
      }
    }),
    registerUser: builder.mutation<{ user: User; token: string }, { email: string; password: string; name: string }>({
      queryFn: async ({ email, password, name }) => {
        const db = readDb();
        if (db.users.some((u) => u.email.toLowerCase() === email.toLowerCase())) {
          return { error: { message: "Такой email уже зарегистрирован" } };
        }
        const newUser = { id: Date.now(), email, password, name };
        db.users.push(newUser);
        writeDb(db);
        return { data: { user: { id: newUser.id, email, name }, token: `tok_${newUser.id}` } };
      }
    }),
    getSurveys: builder.query<Array<Survey & { responseCount: number }>, number>({
      queryFn: async (userId) => {
        const db = readDb();
        const items = db.surveys
          .filter((s) => s.userId === userId)
          .map((s) => ({
            ...s,
            responseCount: db.responses.filter((r) => r.surveyId === s.id).length
          }));
        return { data: items };
      },
      providesTags: ["Surveys"]
    }),
    getSurveyById: builder.query<Survey, number>({
      queryFn: async (id) => {
        const db = readDb();
        const found = db.surveys.find((s) => s.id === id);
        if (!found) return { error: { message: "Опрос не найден" } };
        return { data: found };
      },
      providesTags: (_res, _err, id) => [{ type: "Survey", id }]
    }),
    createSurvey: builder.mutation<Survey, { userId: number; title?: string }>({
      queryFn: async ({ userId, title }) => {
        const db = readDb();
        const now = new Date().toISOString();
        const created: Survey = {
          id: Date.now(),
          userId,
          title: title || "Новый опрос",
          description: "",
          status: "draft",
          questions: [],
          createdAt: now,
          updatedAt: now
        };
        db.surveys.unshift(created);
        writeDb(db);
        return { data: created };
      },
      invalidatesTags: ["Surveys"]
    }),
    updateSurvey: builder.mutation<Survey, Survey>({
      queryFn: async (updated) => {
        const db = readDb();
        const idx = db.surveys.findIndex((s) => s.id === updated.id);
        if (idx === -1) return { error: { message: "Опрос не найден" } };
        const saved = { ...updated, updatedAt: new Date().toISOString() };
        db.surveys[idx] = saved;
        writeDb(db);
        return { data: saved };
      },
      invalidatesTags: (_res, _err, arg) => ["Surveys", { type: "Survey", id: arg.id }]
    }),
    duplicateSurvey: builder.mutation<Survey, number>({
      queryFn: async (id) => {
        const db = readDb();
        const src = db.surveys.find((s) => s.id === id);
        if (!src) return { error: { message: "Опрос не найден" } };
        const now = new Date().toISOString();
        const copy: Survey = {
          ...structuredClone(src),
          id: Date.now(),
          title: `${src.title} (копия)`,
          status: "draft",
          createdAt: now,
          updatedAt: now
        };
        db.surveys.unshift(copy);
        writeDb(db);
        return { data: copy };
      },
      invalidatesTags: ["Surveys"]
    }),
    deleteSurvey: builder.mutation<number, number>({
      queryFn: async (id) => {
        const db = readDb();
        db.surveys = db.surveys.filter((s) => s.id !== id);
        db.responses = db.responses.filter((r) => r.surveyId !== id);
        writeDb(db);
        return { data: id };
      },
      invalidatesTags: ["Surveys"]
    }),
    getResponses: builder.query<SurveyResponse[], number>({
      queryFn: async (surveyId) => {
        const db = readDb();
        return { data: db.responses.filter((r) => r.surveyId === surveyId) };
      },
      providesTags: (_res, _err, id) => [{ type: "Responses", id }]
    }),
    submitResponse: builder.mutation<SurveyResponse, { surveyId: number; answers: Record<string, AnswerValue> }>({
      queryFn: async ({ surveyId, answers }) => {
        const db = readDb();
        const survey = db.surveys.find((s) => s.id === surveyId);
        if (!survey || survey.status !== "published") {
          return { error: { message: "Опрос недоступен для прохождения" } };
        }
        const entry: SurveyResponse = {
          id: Date.now(),
          surveyId,
          answers,
          submittedAt: new Date().toISOString()
        };
        db.responses.push(entry);
        writeDb(db);
        return { data: entry };
      },
      invalidatesTags: (_res, _err, arg) => ["Surveys", { type: "Responses", id: arg.surveyId }]
    })
  })
});

export const {
  useLoginUserMutation,
  useRegisterUserMutation,
  useGetSurveysQuery,
  useGetSurveyByIdQuery,
  useCreateSurveyMutation,
  useUpdateSurveyMutation,
  useDuplicateSurveyMutation,
  useDeleteSurveyMutation,
  useGetResponsesQuery,
  useSubmitResponseMutation
} = surveyApi;
