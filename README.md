# FormLab — Конструктор опросов

MVP сервиса для создания опросов, прохождения по публичной ссылке и анализа ответов с графиками и CSV-экспортом.

## Стек
- **Frontend:** Vite + React 19 + TypeScript (strict)
- **Роутинг:** React Router 7
- **Состояние и API:** Redux Toolkit + RTK Query (`fakeBaseQuery` с `localStorage` persistence для автономной работы без отдельного сервера)
- **Формы и валидация:** React Hook Form + Zod (включая динамическую генерацию Zod-схемы по вопросам опроса)
- **Drag-and-drop:** `@dnd-kit/core` + `@dnd-kit/sortable`
- **Графики:** Recharts

## Основные возможности
- Авторизация и защищённые роуты (`/login`, `/register`, редирект обратно после входа).
- Список опросов с поиском (debounce), фильтрацией по статусу, сортировкой и хранением параметров в URL (`?q=&status=&sort=`).
- Визуальный редактор с 8 типами вопросов (`short_text`, `long_text`, `single_choice`, `multiple_choice`, `dropdown`, `scale`, `rating`, `date`), drag-and-drop сортировкой, автосохранением и валидацией перед публикацией.
- Публичное прохождение опроса (`/s/:id`) с сохранением черновика в `localStorage` и защитой от повторной отправки в браузере.
- Страница результатов (`/surveys/:id/results`) с диаграммами Recharts, просмотром отдельных ответов и экспортом в CSV (с UTF-8 BOM для Excel).

## Запуск
```bash
npm install
npm run dev
```

Сборка для проверки типов и продакшн-бандла:
```bash
npm run build
```
