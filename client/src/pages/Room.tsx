import { useEffect, useState } from "react";
import { useRoute, useLocation } from "wouter";
import confetti from "canvas-confetti";
import { useGameWebSocket } from "@/hooks/use-websocket";
import { CubePreview } from "@/components/CubePreview";
import { ScrambleDisplay } from "@/components/ScrambleDisplay";
import { Stopwatch } from "@/components/Stopwatch";
import { PlayerList } from "@/components/PlayerList";
import { Button } from "@/components/ui/button";
import { Loader2, Share2, LogOut } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

export default function Room() {
  const [, params] = useRoute("/room/:code");
  const [location, setLocation] = useLocation();
  const { toast } = useToast();
  
  // Extract username from query params
  const searchParams = new URLSearchParams(window.location.search);
  const username = searchParams.get("username") || "";
  const roomCode = params?.code || "";

  // WebSocket Hook
  const { isConnected, room, error, actions } = useGameWebSocket(username, roomCode);
  
  // Local state for UI feedback
  const [showConfetti, setShowConfetti] = useState(false);

  // Redirect if missing params
  useEffect(() => {
    if (!username || !roomCode) {
      setLocation("/");
    }
  }, [username, roomCode, setLocation]);

  // Find my player object
  const me = room?.players.find(p => p.username === username);
  const myStatus = me?.status || 'idle';

  // Handle Confetti on finish
  useEffect(() => {
    if (myStatus === 'finished' && !showConfetti) {
      setShowConfetti(true);
      const duration = 3000;
      const end = Date.now() + duration;

      const frame = () => {
        confetti({
          particleCount: 2,
          angle: 60,
          spread: 55,
          origin: { x: 0 },
          colors: ['#22c55e', '#eab308', '#3b82f6'] // Green, Yellow, Blue
        });
        confetti({
          particleCount: 2,
          angle: 120,
          spread: 55,
          origin: { x: 1 },
          colors: ['#22c55e', '#eab308', '#3b82f6']
        });

        if (Date.now() < end) {
          requestAnimationFrame(frame);
        }
      };
      frame();
    } else if (myStatus !== 'finished') {
      setShowConfetti(false);
    }
  }, [myStatus, showConfetti]);

  const handleShare = () => {
    navigator.clipboard.writeText(roomCode);
    toast({
      title: "Room Code Copied!",
      description: "Share this code with your friends to join.",
    });
  };

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center flex-col gap-4">
        <h2 className="text-xl text-destructive font-bold">Connection Error</h2>
        <p className="text-muted-foreground">{error}</p>
        <Button onClick={() => setLocation("/")}>Go Home</Button>
      </div>
    );
  }

  if (!isConnected || !room) {
    return (
      <div className="min-h-screen flex items-center justify-center flex-col gap-4">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
        <p className="text-muted-foreground font-mono animate-pulse">Connecting to server...</p>
      </div>
    );
  }

  const isRoomFinished = room.status === 'finished';

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-background overflow-hidden">
      {/* Main Game Area */}
      <main className="flex-1 flex flex-col relative">
        {/* Header */}
        <header className="p-4 flex justify-between items-center border-b border-white/5 bg-black/20">
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-bold tracking-tight">Room: <span className="font-mono text-primary">{roomCode}</span></h1>
            <Button variant="ghost" size="icon" onClick={handleShare} className="h-8 w-8">
              <Share2 className="w-4 h-4" />
            </Button>
          </div>
          <Button variant="ghost" size="sm" onClick={() => setLocation("/")} className="text-muted-foreground hover:text-destructive">
            <LogOut className="w-4 h-4 mr-2" /> Leave
          </Button>
        </header>

        {/* Content */}
        <div className="flex-1 flex flex-col items-center justify-center p-6 gap-8 overflow-y-auto">
          
          {/* Top Section: Scramble & Preview */}
          <div className="w-full max-w-4xl flex flex-col items-center gap-6">
            <ScrambleDisplay scramble={room.scramble} />
            <CubePreview scramble={room.scramble} className="opacity-80 hover:opacity-100 transition-opacity" />
          </div>

          {/* Center: Timer */}
          <div className="flex-1 flex items-center justify-center w-full">
            <Stopwatch 
              status={room.status === 'inspection' ? 'inspection' : myStatus === 'solving' ? 'solving' : myStatus === 'finished' ? 'finished' : 'idle'}
              onStart={actions.startSolve}
              onFinish={actions.finishSolve}
              disabled={myStatus === 'ready' && room.status === 'waiting'} // Disabled while waiting for others
            />
          </div>

          {/* Bottom: Controls */}
          <div className="w-full max-w-md pb-12">
            {myStatus === 'finished' ? (
              <div className="text-center animate-in fade-in slide-in-from-bottom-4 duration-500">
                <p className="text-muted-foreground mb-4">Waiting for next round...</p>
              </div>
            ) : (
              <Button
                size="lg"
                className={cn(
                  "w-full h-16 text-xl font-bold tracking-widest shadow-xl transition-all duration-300",
                  myStatus === 'ready' 
                    ? "bg-red-500/20 hover:bg-red-500/30 text-red-500 border border-red-500/50" 
                    : "bg-primary hover:bg-primary/90 text-primary-foreground hover:scale-[1.02] hover:shadow-primary/25"
                )}
                onClick={() => actions.setReady(myStatus !== 'ready')}
                disabled={myStatus === 'solving' || room.status === 'inspection'}
              >
                {myStatus === 'ready' ? "CANCEL READY" : "I'M READY"}
              </Button>
            )}
            
            <p className="text-center text-xs text-muted-foreground mt-4 opacity-50">
              Status: {myStatus.toUpperCase()} • Room: {room.status.toUpperCase()}
            </p>
          </div>
        </div>
      </main>

      {/* Sidebar - Player List */}
      <aside className="w-full md:w-80 border-t md:border-t-0 border-l border-border bg-card/30 h-[30vh] md:h-screen">
        <PlayerList players={room.players} currentPlayerUsername={username} />
      </aside>
    </div>
  );
}
