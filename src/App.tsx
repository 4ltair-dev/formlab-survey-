import { BrowserRouter, Route, Routes } from "react-router-dom";
import { LoginPage, ProtectedRoute, RegisterPage } from "./features/auth/AuthPages";
import { SurveysPage } from "./features/surveys/SurveysPage";
import { EditorPage } from "./features/editor/EditorPage";
import { SurveyDonePage, SurveyRunnerPage } from "./features/runner/SurveyRunnerPage";
import { ResultsPage } from "./features/results/ResultsPage";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <SurveysPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/surveys/:id/edit"
          element={
            <ProtectedRoute>
              <EditorPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/surveys/:id/preview"
          element={
            <ProtectedRoute>
              <SurveyRunnerPage previewMode />
            </ProtectedRoute>
          }
        />
        <Route
          path="/surveys/:id/results"
          element={
            <ProtectedRoute>
              <ResultsPage />
            </ProtectedRoute>
          }
        />
        <Route path="/s/:id" element={<SurveyRunnerPage />} />
        <Route path="/s/:id/done" element={<SurveyDonePage />} />
        <Route path="*" element={<div style={{ padding: 40 }}>404 — Страница не найдена</div>} />
      </Routes>
    </BrowserRouter>
  );
}
