import { type Player } from "@shared/schema";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardContent } from "@/components/ui/card";
import { Check, Loader2, Trophy, Clock } from "lucide-react";
import { cn } from "@/lib/utils";

interface PlayerListProps {
  players: Player[];
  currentPlayerUsername: string;
}

export function PlayerList({ players, currentPlayerUsername }: PlayerListProps) {
  const sortedPlayers = [...players].sort((a, b) => {
    // Sort by: Finished (with time) -> Solving -> Ready -> Idle
    if (a.status === 'finished' && b.status === 'finished') {
      return (a.timeMs || 0) - (b.timeMs || 0);
    }
    if (a.status === 'finished') return -1;
    if (b.status === 'finished') return 1;
    return 0;
  });

  const formatTime = (ms: number | null) => {
    if (!ms) return "--";
    const seconds = Math.floor(ms / 1000);
    const milliseconds = Math.floor((ms % 1000) / 10);
    return `${seconds}.${milliseconds.toString().padStart(2, '0')}`;
  };

  return (
    <Card className="h-full border-l border-white/10 bg-black/20 backdrop-blur-md">
      <CardHeader className="pb-3 border-b border-white/5">
        <h3 className="font-bold text-sm uppercase tracking-wider text-muted-foreground">
          Players ({players.length})
        </h3>
      </CardHeader>
      <CardContent className="p-0">
        <div className="divide-y divide-white/5">
          {sortedPlayers.map((player) => {
            const isMe = player.username === currentPlayerUsername;
            const isFinished = player.status === 'finished';
            const isSolving = player.status === 'solving';
            const isReady = player.status === 'ready';

            return (
              <div 
                key={player.id}
                className={cn(
                  "p-4 flex items-center gap-3 transition-colors",
                  isMe ? "bg-white/5" : "hover:bg-white/5"
                )}
              >
                <Avatar className="h-8 w-8 border border-white/10">
                  <AvatarFallback className="bg-primary/20 text-primary text-xs font-bold">
                    {player.username.substring(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={cn("font-medium truncate", isMe && "text-primary")}>
                      {player.username}
                    </span>
                    {isMe && <Badge variant="outline" className="text-[10px] h-4 px-1">ME</Badge>}
                  </div>
                  <div className="text-xs text-muted-foreground capitalize">
                    {player.status}
                  </div>
                </div>

                <div className="text-right">
                  {isFinished ? (
                    <div className="font-mono font-bold text-lg text-primary">
                      {formatTime(player.timeMs)}
                    </div>
                  ) : isSolving ? (
                    <Badge variant="secondary" className="bg-accent/20 text-accent animate-pulse">
                      Solving
                    </Badge>
                  ) : isReady ? (
                    <Badge variant="outline" className="border-primary/50 text-primary">
                      Ready
                    </Badge>
                  ) : (
                    <span className="text-muted-foreground text-sm">-</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
