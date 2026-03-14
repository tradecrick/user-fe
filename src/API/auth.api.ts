// API/authSlice.ts
import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import api from "./axiosInstance";

// Initial State
interface AuthState {
  user: any;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isError: boolean;
  error: string | null;
}

// Helper to check if token is expired
const isTokenExpired = (token: string): boolean => {
  try {
    const tokenParts = token.split('.');
    if (tokenParts.length !== 3) return true;
    
    const payload = JSON.parse(atob(tokenParts[1]));
    return payload.exp * 1000 < Date.now();
  } catch {
    return true;
  }
};

const loadInitialState = (): AuthState => {
  try {
    const token = localStorage.getItem("token");
    const userStr = localStorage.getItem("user");
    
    if (token && userStr) {
      if (isTokenExpired(token)) {
        // Clear expired token
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        return getDefaultState();
      }
      
      const user = JSON.parse(userStr);
      return {
        user,
        token,
        isAuthenticated: true,
        isLoading: false,
        isError: false,
        error: null,
      };
    }
  } catch {
    localStorage.clear();
  }

  return getDefaultState();
};

const getDefaultState = (): AuthState => ({
  user: null,
  token: null,
  isAuthenticated: false,
  isLoading: false,
  isError: false,
  error: null,
});

// Login
export const login = createAsyncThunk(
  "auth/login",
  async (payload: { email: string; password: string }, { rejectWithValue }) => {
    try {
      const response = await api.post("/users/auth/login", payload);
      const { user, tokens } = response.data;

      if (!user || !tokens?.access?.token) {
        throw new Error("Invalid response from server");
      }

      // Save to localStorage
      localStorage.setItem("token", tokens.access.token);
      localStorage.setItem("user", JSON.stringify(user));

      return { user, token: tokens.access.token };
    } catch (err: any) {
      return rejectWithValue(err?.response?.data?.message || "Login failed");
    }
  }
);

// Slice
const authSlice = createSlice({
  name: "auth",
  initialState: loadInitialState(),
  reducers: {
    logout: (state) => {
      Object.assign(state, getDefaultState());
      localStorage.clear();
    },
    clearError: (state) => {
      state.isError = false;
      state.error = null;
    },
    validateToken: (state) => {
      const token = localStorage.getItem("token");
      if (!token || isTokenExpired(token)) {
        Object.assign(state, getDefaultState());
        localStorage.clear();
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(login.pending, (state) => {
        state.isLoading = true;
        state.isError = false;
        state.error = null;
      })
      .addCase(login.fulfilled, (state, action) => {
        state.isLoading = false;
        state.isAuthenticated = true;
        state.user = action.payload.user;
        state.token = action.payload.token;
      })
      .addCase(login.rejected, (state, action) => {
        state.isLoading = false;
        state.isError = true;
        state.error = action.payload as string;
        state.isAuthenticated = false;
      });
  },
});

export const { logout, clearError, validateToken } = authSlice.actions;
export default authSlice.reducer;