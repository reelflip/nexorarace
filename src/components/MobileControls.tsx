import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ChevronDown, ChevronUp, Flame, OctagonX } from 'lucide-react';
import { InputState } from '../game/types';

interface MobileControlsProps {
  nitroRatio?: number;
  nitroActive?: boolean;
  speedKmh?: number;
  gear?: string;
  canReverse?: boolean;
  onInputChange: (next: Partial<InputState>) => void;
}

interface TouchPadProps {
  label: string;
  active: boolean;
  onActiveChange: (active: boolean) => void;
  className: string;
  children: React.ReactNode;
}

const TouchPad: React.FC<TouchPadProps> = ({
  label,
  active,
  onActiveChange,
  className,
  children,
}) => {
  const activePtrRef = useRef<number | null>(null);
  const onChangeRef = useRef(onActiveChange);
  onChangeRef.current = onActiveChange;

  useEffect(() => {
    return () => {
      if (activePtrRef.current !== null) {
        activePtrRef.current = null;
        onChangeRef.current(false);
      }
    };
  }, []);

  const handleDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    activePtrRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors on synthetic events
    }
    onActiveChange(true);
  };

  const releasePointer = (pointerId?: number) => {
    if (
      pointerId !== undefined &&
      activePtrRef.current !== null &&
      activePtrRef.current !== pointerId
    ) {
      return;
    }
    if (activePtrRef.current !== null) {
      activePtrRef.current = null;
      onActiveChange(false);
    }
  };

  const handleUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    releasePointer(e.pointerId);
  };

  return (
    <button
      type="button"
      aria-label={label}
      onPointerDown={handleDown}
      onPointerUp={handleUp}
      onPointerCancel={handleUp}
      onLostPointerCapture={(e) => releasePointer(e.pointerId)}
      onContextMenu={(e) => e.preventDefault()}
      className={`touch-control-zone select-none flex flex-col items-center justify-center rounded-xl border transition-transform duration-75 ${
        active ? 'scale-95' : 'scale-100'
      } ${className}`}
    >
      {children}
    </button>
  );
};

export const MobileControls: React.FC<MobileControlsProps> = ({
  nitroRatio = 1,
  nitroActive = false,
  speedKmh = 0,
  gear = 'N',
  canReverse = true,
  onInputChange,
}) => {
  const [left, setLeft] = useState(false);
  const [right, setRight] = useState(false);
  const [gas, setGas] = useState(false);
  const [brake, setBrake] = useState(false);
  const [handbrake, setHandbrake] = useState(false);
  const [nitro, setNitro] = useState(false);

  const showReversePrimary = canReverse && (gear === 'R' || speedKmh <= 4);

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between px-2.5 pb-2.5 min-[420px]:px-3.5 sm:px-5 sm:pb-4 touch-control-zone"
      style={{ paddingBottom: 'max(0.625rem, env(safe-area-inset-bottom))' }}
    >
      {/* Left Cluster: Steering */}
      <div className="pointer-events-auto flex items-center gap-1.5 min-[420px]:gap-2.5">
        <TouchPad
          label="Steer Left"
          active={left}
          onActiveChange={(v) => {
            setLeft(v);
            onInputChange({ steerLeft: v });
          }}
          className={`w-[56px] h-[52px] min-[420px]:w-[64px] min-[420px]:h-[56px] sm:w-[74px] sm:h-[64px] ${
            left
              ? 'bg-orange-500/85 border-orange-300 text-white'
              : 'bg-[#0B0E14]/78 border-white/20 text-slate-100'
          }`}
        >
          <ArrowLeft className="w-5 h-5 sm:w-6 sm:h-6" />
          <span className="text-[9px] sm:text-[10px] font-semibold tracking-wide mt-0.5 leading-none">
            LEFT
          </span>
        </TouchPad>

        <TouchPad
          label="Steer Right"
          active={right}
          onActiveChange={(v) => {
            setRight(v);
            onInputChange({ steerRight: v });
          }}
          className={`w-[56px] h-[52px] min-[420px]:w-[64px] min-[420px]:h-[56px] sm:w-[74px] sm:h-[64px] ${
            right
              ? 'bg-orange-500/85 border-orange-300 text-white'
              : 'bg-[#0B0E14]/78 border-white/20 text-slate-100'
          }`}
        >
          <ArrowRight className="w-5 h-5 sm:w-6 sm:h-6" />
          <span className="text-[9px] sm:text-[10px] font-semibold tracking-wide mt-0.5 leading-none">
            RIGHT
          </span>
        </TouchPad>
      </div>

      {/* Right Cluster: Compact 2x2 Thumb Layout (Drift/Nitro above Brake-Reverse/Gas) */}
      <div className="pointer-events-auto flex flex-col items-end gap-1.5">
        <div className="flex items-center gap-1.5 min-[420px]:gap-2">
          <TouchPad
            label="Handbrake Drift"
            active={handbrake}
            onActiveChange={(v) => {
              setHandbrake(v);
              onInputChange({ handbrake: v });
            }}
            className={`w-[54px] h-[32px] min-[420px]:w-[60px] min-[420px]:h-[34px] sm:w-[68px] sm:h-[38px] rounded-lg ${
              handbrake
                ? 'bg-amber-500/90 border-amber-300 text-slate-950'
                : 'bg-[#0B0E14]/78 border-white/20 text-slate-200'
            }`}
          >
            <span className="text-[10px] sm:text-[11px] font-bold tracking-wide leading-none">
              DRIFT
            </span>
          </TouchPad>

          <TouchPad
            label="Nitrous Boost"
            active={nitro || nitroActive}
            onActiveChange={(v) => {
              setNitro(v);
              onInputChange({ nitro: v });
            }}
            className={`w-[60px] h-[32px] min-[420px]:w-[68px] min-[420px]:h-[34px] sm:w-[76px] sm:h-[38px] rounded-lg ${
              nitro || nitroActive
                ? 'bg-sky-500 border-sky-200 text-slate-950'
                : nitroRatio > 0.08
                  ? 'bg-[#0B0E14]/82 border-sky-400/50 text-sky-300'
                  : 'bg-[#0B0E14]/68 border-white/10 text-slate-500'
            }`}
          >
            <span className="inline-flex items-center gap-1 leading-none">
              <Flame className="w-3.5 h-3.5" />
              <span className="text-[10px] sm:text-[11px] font-bold tracking-wide">NITRO</span>
            </span>
          </TouchPad>
        </div>

        <div className="flex items-end gap-1.5 min-[420px]:gap-2">
          <TouchPad
            label={canReverse ? 'Brake or Reverse' : 'Brake'}
            active={brake}
            onActiveChange={(v) => {
              setBrake(v);
              onInputChange({ brake: v });
            }}
            className={`w-[54px] h-[52px] min-[420px]:w-[60px] min-[420px]:h-[56px] sm:w-[68px] sm:h-[64px] ${
              brake
                ? 'bg-red-600/90 border-red-300 text-white'
                : 'bg-[#0B0E14]/80 border-red-500/45 text-red-200'
            }`}
          >
            {showReversePrimary ? (
              <>
                <ChevronDown className="w-5 h-5 sm:w-6 sm:h-6" />
                <span className="text-[10px] sm:text-[11px] font-bold tracking-wide leading-none">
                  REV
                </span>
                <span className="text-[8px] font-medium text-red-200/75 leading-none mt-0.5">
                  BRAKE
                </span>
              </>
            ) : (
              <>
                <OctagonX className="w-4 h-4 sm:w-5 sm:h-5" />
                <span className="text-[10px] sm:text-[11px] font-bold tracking-wide leading-none mt-0.5">
                  BRAKE
                </span>
                {canReverse && (
                  <span className="text-[8px] font-medium text-red-200/75 leading-none mt-0.5">
                    / REV
                  </span>
                )}
              </>
            )}
          </TouchPad>

          <TouchPad
            label="Accelerate"
            active={gas}
            onActiveChange={(v) => {
              setGas(v);
              onInputChange({ accelerate: v });
            }}
            className={`w-[60px] h-[52px] min-[420px]:w-[68px] min-[420px]:h-[56px] sm:w-[76px] sm:h-[64px] ${
              gas
                ? 'bg-orange-500 border-orange-200 text-white'
                : 'bg-orange-600/85 border-orange-400/60 text-white'
            }`}
          >
            <ChevronUp className="w-6 h-6 sm:w-7 sm:h-7" />
            <span className="text-[10px] sm:text-[11px] font-bold tracking-wider leading-none">
              GAS
            </span>
          </TouchPad>
        </div>
      </div>
    </div>
  );
};
