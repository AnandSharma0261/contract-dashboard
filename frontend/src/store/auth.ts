"use client";

import { create } from "zustand";
import { api } from "@/lib/api";
import type { User } from "@/lib/types";

type Status = "idle" | "loading" | "authed" | "guest";

interface AuthState {
  user: User | null;
  status: Status;
  loadMe: () => Promise<void>;
  login: (email: string, password: string) => Promise<User>;
  signup: (name: string, email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  clear: () => void;
}

export const useAuth = create<AuthState>((set, get) => ({
  user: null,
  status: "idle",

  loadMe: async () => {
    if (get().status === "loading") return;
    set({ status: "loading" });
    try {
      const { data } = await api.get<{ user: User }>("/auth/me");
      set({ user: data.user, status: "authed" });
    } catch {
      set({ user: null, status: "guest" });
    }
  },

  login: async (email, password) => {
    const { data } = await api.post<{ user: User }>("/auth/login", { email, password }, { skipAuthRedirect: true });
    set({ user: data.user, status: "authed" });
    return data.user;
  },

  signup: async (name, email, password) => {
    const { data } = await api.post<{ user: User }>("/auth/signup", { name, email, password }, { skipAuthRedirect: true });
    set({ user: data.user, status: "authed" });
    return data.user;
  },

  logout: async () => {
    await api.post("/auth/logout").catch(() => {});
    set({ user: null, status: "guest" });
  },

  clear: () => set({ user: null, status: "guest" }),
}));

export const useIsAdmin = () => useAuth((s) => s.user?.role === "admin");
