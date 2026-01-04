import { useEffect, useState, useRef, useCallback } from "react";
import { cn } from "@/lib/utils";

interface StopwatchProps {
  status: 'idle' | 'inspection' | 'solving' | 'finished';
  onStart: () => void;
  onFinish: (timeMs: number) => void;
  className?: string;
  disabled?: boolean;
}

export function Stopwatch({ status, onStart, onFinish, className, disabled }: StopwatchProps) {
  const [time, setTime] = useState(0);
  const [inspectionTime, setInspectionTime] = useState(15);
  const requestRef = useRef<number>();
  const startTimeRef = useRef<number>(0);
  const spacePressedRef = useRef(false);

  // Format time helper (mm:ss.ms)
  const formatTime = (ms: number) => {
    const minutes = Math.floor(ms / 60000);
    const seconds = Math.floor((ms % 60000) / 1000);
    const milliseconds = Math.floor((ms % 1000) / 10); // Show 2 digits
    
    if (minutes > 0) {
      return `${minutes}:${seconds.toString().padStart(2, '0')}.${milliseconds.toString().padStart(2, '0')}`;
    }
    return `${seconds}.${milliseconds.toString().padStart(2, '0')}`;
  };

  // Solving timer loop
  const animate = useCallback((time: number) => {
    if (startTimeRef.current !== undefined) {
      setTime(time - startTimeRef.current);
      requestRef.current = requestAnimationFrame(animate);
    }
  }, []);

  // Inspection countdown effect
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (status === 'inspection') {
      setInspectionTime(15);
      interval = setInterval(() => {
        setInspectionTime(prev => {
          if (prev <= 0) return 0;
          return prev - 1;
        });
      }, 1000);
    } else {
      setInspectionTime(15);
    }
    return () => clearInterval(interval);
  }, [status]);

  // Solving state effect
  useEffect(() => {
    if (status === 'solving') {
      startTimeRef.current = performance.now();
      requestRef.current = requestAnimationFrame(animate);
    } else if (status === 'finished') {
      if (requestRef.current) {
        cancelAnimationFrame(requestRef.current);
      }
    } else if (status === 'idle' || status === 'inspection') {
      setTime(0);
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    }

    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [status, animate]);

  // Keyboard controls
  useEffect(() => {
    if (disabled) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat) {
        spacePressedRef.current = true;
        
        // Prevent scrolling
        e.preventDefault();

        // If inspecting, holding space primes the start (maybe add color change here later)
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        spacePressedRef.current = false;
        
        if (status === 'inspection') {
          onStart();
        } else if (status === 'solving') {
          const finalTime = performance.now() - startTimeRef.current;
          setTime(finalTime); // Ensure final frame is exact
          onFinish(finalTime);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [status, onStart, onFinish, disabled]);

  // Visuals
  const isDanger = status === 'inspection' && inspectionTime <= 3;
  const isSuccess = status === 'solving';
  const isFinished = status === 'finished';

  return (
    <div className={cn(
      "font-mono font-bold tabular-nums transition-colors duration-200 select-none",
      "flex flex-col items-center justify-center",
      isDanger ? "text-destructive animate-pulse" : 
      isSuccess ? "text-accent" :
      isFinished ? "text-primary" :
      "text-foreground",
      className
    )}>
      {status === 'inspection' ? (
        <span className="text-[120px] leading-none">{inspectionTime}</span>
      ) : (
        <span className="text-[120px] leading-none tracking-tighter">
          {formatTime(time)}
        </span>
      )}
      
      <div className="text-sm font-sans font-medium text-muted-foreground mt-4 uppercase tracking-widest opacity-50">
        {status === 'idle' && "Press Space to Start"}
        {status === 'inspection' && "Releasing Space Starts Timer"}
        {status === 'solving' && "Solving..."}
        {status === 'finished' && "Solved!"}
      </div>
    </div>
  );
}
