import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { User } from "../types/survey";

interface AuthState {
  user: User | null;
  token: string | null;
}

const TOKEN_KEY = "formlab_token";
const USER_KEY = "formlab_user";

function loadInitialAuth(): AuthState {
  try {
    const token = localStorage.getItem(TOKEN_KEY);
    const rawUser = localStorage.getItem(USER_KEY);
    return {
      token,
      user: rawUser ? (JSON.parse(rawUser) as User) : null
    };
  } catch {
    return { token: null, user: null };
  }
}

const authSlice = createSlice({
  name: "auth",
  initialState: loadInitialAuth(),
  reducers: {
    setCredentials(state, action: PayloadAction<{ user: User; token: string }>) {
      state.user = action.payload.user;
      state.token = action.payload.token;
      localStorage.setItem(TOKEN_KEY, action.payload.token);
      localStorage.setItem(USER_KEY, JSON.stringify(action.payload.user));
    },
    logout(state) {
      state.user = null;
      state.token = null;
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    }
  }
});

export const { setCredentials, logout } = authSlice.actions;
export default authSlice.reducer;
