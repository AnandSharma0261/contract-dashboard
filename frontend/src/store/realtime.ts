"use client";

import { create } from "zustand";
import { io, type Socket } from "socket.io-client";
import type { ContractEvent } from "@/lib/types";

const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || "http://localhost:5000";

interface RealtimeState {
  connected: boolean;
  // bumps on every event so lists know to refetch
  tick: number;
  lastEvent: ContractEvent | null;
  connect: () => void;
  disconnect: () => void;
}

let socket: Socket | null = null;

export const useRealtime = create<RealtimeState>((set) => ({
  connected: false,
  tick: 0,
  lastEvent: null,

  connect: () => {
    if (socket) return;
    socket = io(SOCKET_URL, { withCredentials: true, transports: ["websocket", "polling"] });
    socket.on("connect", () => set({ connected: true }));
    socket.on("disconnect", () => set({ connected: false }));
    socket.on("contract:event", (evt: ContractEvent) => set((s) => ({ lastEvent: evt, tick: s.tick + 1 })));
  },

  disconnect: () => {
    socket?.disconnect();
    socket = null;
    set({ connected: false });
  },
}));
