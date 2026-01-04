import { useMemo } from "react";
import { getCubeStateFromScramble, type CubeState, type Face } from "@/lib/cube-solver";
import { cn } from "@/lib/utils";

interface CubePreviewProps {
  scramble: string;
  className?: string;
}

export function CubePreview({ scramble, className }: CubePreviewProps) {
  const state = useMemo(() => getCubeStateFromScramble(scramble), [scramble]);

  return (
    <div className={cn("flex items-center justify-center p-4", className)}>
      <div className="grid grid-cols-4 gap-1 transform scale-75 sm:scale-100">
        {/* Layout for the 2D Net:
            . U . .
            L F R B
            . D . .
        */}
        <div className="col-start-2">
          <FaceGrid face={state.U} />
        </div>
        
        <div className="col-span-4 grid grid-cols-4 gap-1">
          <FaceGrid face={state.L} />
          <FaceGrid face={state.F} />
          <FaceGrid face={state.R} />
          <FaceGrid face={state.B} />
        </div>
        
        <div className="col-start-2">
          <FaceGrid face={state.D} />
        </div>
      </div>
    </div>
  );
}

function FaceGrid({ face }: { face: Face }) {
  const colors: Record<string, string> = {
    white: "bg-white",
    yellow: "bg-[#FFD500]", // Standard cube yellow
    green: "bg-[#009E60]",  // Standard cube green
    blue: "bg-[#0051BA]",   // Standard cube blue
    red: "bg-[#C41E3A]",    // Standard cube red
    orange: "bg-[#FF5800]", // Standard cube orange
  };

  return (
    <div className="grid grid-cols-3 gap-[1px] bg-black p-[1px] rounded-sm w-[48px] h-[48px]">
      {face.map((color, i) => (
        <div 
          key={i} 
          className={cn("cube-sticker", colors[color])}
        />
      ))}
    </div>
  );
}
