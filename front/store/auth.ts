"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

interface AuthState {
  token: string | null;
  role: "paciente" | "medico" | "admin" | null;
  nome: string | null;
  id: number | null;
  setAuth: (data: { token: string; role: string; nome: string; id: number }) => void;
  clear: () => void;
}

export const useAuth = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      role: null,
      nome: null,
      id: null,
      setAuth: ({ token, role, nome, id }) =>
        set({ token, role: role as AuthState["role"], nome, id }),
      clear: () => set({ token: null, role: null, nome: null, id: null }),
    }),
    { name: "medagenda-auth" }
  )
);
