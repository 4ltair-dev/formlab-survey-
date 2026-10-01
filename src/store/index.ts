import { configureStore } from "@reduxjs/toolkit";
import { surveyApi } from "./api";
import authReducer from "./authSlice";

export const store = configureStore({
  reducer: {
    auth: authReducer,
    [surveyApi.reducerPath]: surveyApi.reducer
  },
  middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(surveyApi.middleware)
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
