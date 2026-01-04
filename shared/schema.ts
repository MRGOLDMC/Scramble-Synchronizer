import { pgTable, text, serial, integer, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// We won't strictly use a DB for room state (it's ephemeral), but we define schemas for consistency
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
});

// === APPLICATION TYPES ===

export type RoomStatus = 'waiting' | 'inspection' | 'solving' | 'finished';
export type PlayerStatus = 'idle' | 'ready' | 'solving' | 'finished';

export interface Player {
  id: string; // socket id or uuid
  username: string;
  status: PlayerStatus;
  timeMs: number | null; // null if not finished
}

export interface Room {
  code: string;
  scramble: string;
  status: RoomStatus;
  players: Player[];
  lastActivity: number; // For cleanup
}

// === WEBSOCKET TYPES ===

export const WS_MESSAGES = {
  // Client -> Server
  JOIN: 'JOIN',           // { username, roomCode }
  SET_READY: 'SET_READY', // { isReady: boolean }
  START_SOLVE: 'START_SOLVE', // {} (After inspection)
  FINISH_SOLVE: 'FINISH_SOLVE', // { timeMs }
  
  // Server -> Client
  ROOM_UPDATE: 'ROOM_UPDATE', // { room: Room }
  ERROR: 'ERROR' // { message }
} as const;

export const joinRoomSchema = z.object({
  username: z.string().min(1).max(20),
  roomCode: z.string().min(1),
});

export const setReadySchema = z.object({
  isReady: z.boolean(),
});

export const finishSolveSchema = z.object({
  timeMs: z.number().min(0),
});
