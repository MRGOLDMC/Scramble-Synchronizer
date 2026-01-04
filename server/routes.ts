import type { Express } from "express";
import { createServer, type Server } from "http";
import { WebSocket, WebSocketServer } from "ws";
import { storage } from "./storage";
import { 
  WS_MESSAGES, 
  joinRoomSchema, 
  setReadySchema, 
  finishSolveSchema,
  type Room,
  type Player
} from "@shared/schema";
import { z } from "zod";

// --- Scramble Generator ---
function generateScramble(): string {
  const faces = ['U', 'D', 'L', 'R', 'F', 'B'];
  const modifiers = ['', "'", '2'];
  const length = 20;
  let scramble: string[] = [];
  let lastFace = -1;

  for (let i = 0; i < length; i++) {
    let faceIdx;
    do {
      faceIdx = Math.floor(Math.random() * faces.length);
    } while (faceIdx === lastFace); // Simple avoidance of same face twice

    lastFace = faceIdx;
    const modifier = modifiers[Math.floor(Math.random() * modifiers.length)];
    scramble.push(faces[faceIdx] + modifier);
  }
  return scramble.join(' ');
}

// --- Room State Management ---
const rooms = new Map<string, Room>();

function createRoom(): Room {
  const code = Math.random().toString(36).substring(2, 8).toUpperCase();
  const room: Room = {
    code,
    scramble: generateScramble(),
    status: 'waiting',
    players: [],
    lastActivity: Date.now()
  };
  rooms.set(code, room);
  return room;
}

function getRoom(code: string): Room | undefined {
  return rooms.get(code);
}

function broadcastRoom(room: Room, wss: WebSocketServer) {
  const message = JSON.stringify({
    type: WS_MESSAGES.ROOM_UPDATE,
    room
  });
  
  room.players.forEach(player => {
    // We need to find the socket associated with this player.
    // In a real app we might map playerId -> socket.
    // Here we'll iterate clients and match via attached data.
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN && (client as any).playerId === player.id) {
        client.send(message);
      }
    }
  });
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  // API to create room (optional, can also be done via WS but API is nice for landing)
  app.post('/api/rooms', (req, res) => {
    const room = createRoom();
    res.json({ code: room.code });
  });

  // Setup WebSocket
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', (ws) => {
    const clientId = Math.random().toString(36).substring(7);
    (ws as any).playerId = clientId;
    let currentRoomCode: string | null = null;

    ws.on('message', (data) => {
      try {
        const message = JSON.parse(data.toString());
        
        // Handle JOIN
        if (message.type === WS_MESSAGES.JOIN) {
          const { username, roomCode } = joinRoomSchema.parse(message.payload);
          let room = getRoom(roomCode);
          
          if (!room) {
             // For simplicity, if room doesn't exist, we can error or create if it looks like a create request? 
             // The UI says "Join" or "Create". 
             // If user entered a code, they expect it to exist.
             ws.send(JSON.stringify({ type: WS_MESSAGES.ERROR, message: "Room not found" }));
             return;
          }

          currentRoomCode = roomCode;
          
          // Add player
          const player: Player = {
            id: clientId,
            username,
            status: 'idle',
            timeMs: null
          };
          
          // Remove existing if reconnecting? For now just push.
          room.players = room.players.filter(p => p.id !== clientId);
          room.players.push(player);
          room.lastActivity = Date.now();
          
          broadcastRoom(room, wss);
        }

        // Handle READY
        if (message.type === WS_MESSAGES.SET_READY) {
          if (!currentRoomCode) return;
          const { isReady } = setReadySchema.parse(message.payload);
          const room = rooms.get(currentRoomCode);
          if (!room) return;

          const player = room.players.find(p => p.id === clientId);
          if (player) {
            player.status = isReady ? 'ready' : 'idle';
            room.lastActivity = Date.now();
            
            // Check if ALL are ready
            const allReady = room.players.length > 0 && room.players.every(p => p.status === 'ready');
            if (allReady) {
              room.status = 'inspection';
              // We'll reset all players to ready to allow them to start solving
              room.players.forEach(p => p.status = 'idle');
            }
            broadcastRoom(room, wss);
          }
        }

        // Handle START_SOLVE
        if (message.type === WS_MESSAGES.START_SOLVE) {
          if (!currentRoomCode) return;
          const room = rooms.get(currentRoomCode);
          if (room) {
            const player = room.players.find(p => p.id === clientId);
            if (player) {
              player.status = 'solving';
              
              // If ANY player is solving, room is solving? 
              // Usually room status reflects the phase. 
              if (room.status !== 'solving') {
                room.status = 'solving';
              }
              broadcastRoom(room, wss);
            }
          }
        }

        // Handle FINISH_SOLVE
        if (message.type === WS_MESSAGES.FINISH_SOLVE) {
          if (!currentRoomCode) return;
          const { timeMs } = finishSolveSchema.parse(message.payload);
          const room = rooms.get(currentRoomCode);
          if (room) {
            const player = room.players.find(p => p.id === clientId);
            if (player) {
              player.status = 'finished';
              player.timeMs = timeMs;
              
              // Check if ALL finished
              const allFinished = room.players.every(p => p.status === 'finished');
              if (allFinished) {
                // Generate NEW SCRAMBLE and RESET
                room.scramble = generateScramble();
                room.status = 'waiting';
                room.players.forEach(p => {
                  p.status = 'idle';
                  p.timeMs = null;
                });
              }
              
              broadcastRoom(room, wss);
            }
          }
        }

      } catch (e) {
        console.error("WS Error", e);
      }
    });

    ws.on('close', () => {
      if (currentRoomCode) {
        const room = rooms.get(currentRoomCode);
        if (room) {
          room.players = room.players.filter(p => p.id !== clientId);
          if (room.players.length === 0) {
            rooms.delete(currentRoomCode);
          } else {
            broadcastRoom(room, wss);
          }
        }
      }
    });
  });

  return httpServer;
}
