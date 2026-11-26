import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import {
  LiquidLensBreatheProps,
  LiquidLensExperienceProps,
  RestoreEnvironmentId,
} from '../types/aura';
import {
  calculateBreathingPhaseAtTime,
  formatRemainingTime,
} from '../utils/focusEngine';
import {
  breathingModes,
  computeClockElapsed,
  dampValue,
  DiscreteBreathingUiState,
  getLiquidLensPhaseInstruction,
  hasDiscreteBreathingStateChanged,
  LIQUID_LENS_MODES,
  LiquidLensModeConfig,
  LiquidLensModeId,
  toBreathingPatternConfig,
} from '../utils/breathingEngine';
import { rgbaString } from '../utils/organicOrbEngine';
import { soundEngine } from '../utils/soundSynthesizer';

interface LiquidOrbParticle {
  angle: number;
  radialFraction: number;
  size: number;
  speed: number;
  alpha: number;
  colorIndex: number;
}

function mapModeToEnvironmentId(modeId: LiquidLensModeId): RestoreEnvironmentId {
  if (modeId === 'release') return 'rain-garden';
  if (modeId === 'focus') return 'celestial-night';
  return 'ocean-drift';
}

/**
 * Miniature Luminous Orb Visual rendered inside each of the three Entry Screen mode cards.
 */
const ModeCardLuminousOrb: React.FC<{
  mode: LiquidLensModeConfig;
  selected: boolean;
  reducedMotion?: boolean;
}> = ({ mode, selected, reducedMotion = false }) => {
  const { primaryHex, secondaryHex, highlightHex } = mode.palette;

  return (
    <div
      aria-hidden="true"
      className="relative w-14 h-14 sm:w-16 sm:h-16 flex items-center justify-center shrink-0"
    >
      {/* Ambient Halo */}
      <div
        className={`absolute inset-0 rounded-full blur-xl transition-opacity duration-300 ${
          selected ? 'opacity-90 scale-110' : 'opacity-45 group-hover:opacity-70'
        }`}
        style={{
          background: `radial-gradient(circle, ${primaryHex}66 0%, ${secondaryHex}22 65%, transparent 100%)`,
        }}
      />

      {/* Outer Translucent Ring (Distinctive orbital ring for Focus, fluid ring for Calm/Release) */}
      <div
        className={`absolute inset-1 rounded-full transition-transform duration-500 ${
          selected && !reducedMotion ? 'scale-105' : 'scale-100'
        }`}
        style={{
          border:
            mode.id === 'focus'
              ? `1px solid ${highlightHex}55`
              : `1px solid ${primaryHex}38`,
          boxShadow: selected ? `0 0 18px ${primaryHex}33` : 'none',
        }}
      />

      {/* Core Translucent Liquid Sphere */}
      <div
        className={`relative w-10 h-10 sm:w-11 sm:h-11 rounded-full overflow-hidden transition-transform duration-300 ${
          selected ? 'scale-105' : 'group-hover:scale-[1.03]'
        }`}
        style={{
          background: `radial-gradient(circle at 34% 28%, ${highlightHex}E6 0%, ${primaryHex}B3 42%, ${secondaryHex}59 74%, rgba(8, 14, 32, 0.92) 100%)`,
          boxShadow: `inset 0 1px 2px rgba(244, 245, 255, 0.45), 0 0 20px ${primaryHex}40`,
        }}
      >
        {/* Internal Specular Highlight */}
        <div
          className="absolute top-1 left-1.5 w-4 h-2.5 rounded-full opacity-60 blur-[1px] -rotate-12"
          style={{
            background:
              'linear-gradient(180deg, rgba(244, 245, 255, 0.85), rgba(244, 245, 255, 0))',
          }}
        />
      </div>
    </div>
  );
};

/**
 * Retained named export for backward-compatible type imports if referenced externally.
 */
export const Breathe: React.FC<LiquidLensBreatheProps> = () => null;

/**
 * ============================================================================
 * AURA TIME — LIQUID LENS: LUMINOUS LIQUID MINIMALISM SANCTUARY
 * Journey: ENTER LIQUID LENS -> CHOOSE ONE OF THREE MODES -> BEGIN BREATHING -> COMPLETE SESSION
 * ============================================================================
 */
export const LiquidLensExperience: React.FC<LiquidLensExperienceProps> = ({
  interaction,
  restoreCompatibility,
}) => {
  const { settings, onUpdateSettings, onCompleteRestoreSession } =
    restoreCompatibility;

  // Selection state: initially null so no mode is pre-selected automatically
  const [selectedModeId, setSelectedModeId] =
    useState<LiquidLensModeId | null>(null);

  // Session lifecycle state
  const [sessionState, setSessionState] = useState<
    'selection' | 'running' | 'paused' | 'completed'
  >('selection');

  // End-session confirmation modal state
  const [isEndConfirmOpen, setIsEndConfirmOpen] = useState<boolean>(false);

  const activeMode: LiquidLensModeConfig = useMemo(
    () => (selectedModeId ? breathingModes[selectedModeId] : breathingModes.calm),
    [selectedModeId]
  );

  const activePatternConfig = useMemo(
    () => toBreathingPatternConfig(activeMode),
    [activeMode]
  );

  const [discreteUi, setDiscreteUi] = useState<DiscreteBreathingUiState>({
    elapsedSeconds: 0,
    phase: 'inhale',
    phaseRemainingSeconds: activeMode.inhale,
    completedCycles: 0,
  });

  // Monotonic wall-clock and animation refs
  const orbCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const accumulatedSecondsRef = useRef<number>(0);
  const segmentStartPerfMsRef = useRef<number | null>(null);
  const smoothedExpansionRef = useRef<number>(0.25);
  const ambientTimeRef = useRef<number>(0);
  const lastDiscreteUiRef = useRef<DiscreteBreathingUiState>(discreteUi);

  // Live refs read inside the single requestAnimationFrame loop
  const sessionStateRef = useRef(sessionState);
  sessionStateRef.current = sessionState;
  const activeModeRef = useRef(activeMode);
  activeModeRef.current = activeMode;
  const activePatternRef = useRef(activePatternConfig);
  activePatternRef.current = activePatternConfig;
  const reducedMotionRef = useRef(interaction.reducedMotion);
  reducedMotionRef.current = interaction.reducedMotion;
  const audioRef = useRef(interaction.audio);
  audioRef.current = interaction.audio;
  const onCompleteRestoreRef = useRef(onCompleteRestoreSession);
  onCompleteRestoreRef.current = onCompleteRestoreSession;

  // Cleanly stop audio if component unmounts during an active session
  useEffect(() => {
    return () => {
      if (sessionStateRef.current === 'running') {
        audioRef.current.onTogglePlay(false);
      }
    };
  }, []);

  // Freeze monotonic clock and pause session
  const pauseActiveSession = useCallback(() => {
    if (sessionStateRef.current !== 'running') return;
    const mode = activeModeRef.current;
    const clock = computeClockElapsed({
      accumulatedSeconds: accumulatedSecondsRef.current,
      segmentStartPerfMs: segmentStartPerfMsRef.current,
      nowPerfMs: performance.now(),
      targetDurationSeconds: mode.duration,
    });
    accumulatedSecondsRef.current = clock.elapsedFloatSeconds;
    segmentStartPerfMsRef.current = null;
    sessionStateRef.current = 'paused';
    setSessionState('paused');
    audioRef.current.onTogglePlay(false);
  }, []);

  // Automatically pause when the browser tab becomes hidden so the session never advances out of view
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (
        document.visibilityState === 'hidden' &&
        sessionStateRef.current === 'running'
      ) {
        pauseActiveSession();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [pauseActiveSession]);

  // Single 60fps Canvas & Monotonic Clock Loop for Active & Completed Orb
  useEffect(() => {
    if (sessionState === 'selection') return;

    const canvas = orbCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = 560;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Restrained ambient internal particles (18 delicate motes)
    const particles: LiquidOrbParticle[] = Array.from(
      { length: 18 },
      (_, idx) => ({
        angle: (idx / 18) * Math.PI * 2 + (idx % 3) * 0.35,
        radialFraction: 0.18 + ((idx * 19) % 68) / 100,
        size: 1.5 + (idx % 3) * 0.9,
        speed: (idx % 2 === 0 ? 1 : -1) * (0.06 + (idx % 3) * 0.03),
        alpha: 0.22 + (idx % 3) * 0.12,
        colorIndex: idx % 3,
      })
    );

    let animId = 0;
    let prevFrameMs = performance.now();
    let completionDispatched = false;

    const drawFrame = (nowMs: number) => {
      const dt = Math.min(0.2, Math.max(0, (nowMs - prevFrameMs) / 1000));
      prevFrameMs = nowMs;

      const currentState = sessionStateRef.current;
      const mode = activeModeRef.current;
      const pattern = activePatternRef.current;
      const isReduced = reducedMotionRef.current;

      if (currentState !== 'running') {
        completionDispatched = false;
      }

      const clock = computeClockElapsed({
        accumulatedSeconds: accumulatedSecondsRef.current,
        segmentStartPerfMs:
          currentState === 'running' ? segmentStartPerfMsRef.current : null,
        nowPerfMs: nowMs,
        targetDurationSeconds: mode.duration,
      });

      const cycleLen = Math.max(
        1,
        mode.inhale + mode.hold + mode.exhale + mode.rest
      );
      const phaseState = calculateBreathingPhaseAtTime(
        pattern,
        clock.elapsedFloatSeconds
      );

      if (currentState === 'running') {
        const nextDiscrete: DiscreteBreathingUiState = {
          elapsedSeconds: clock.elapsedWholeSeconds,
          phase: phaseState.phase,
          phaseRemainingSeconds: phaseState.phaseRemainingSeconds,
          completedCycles: Math.floor(clock.elapsedWholeSeconds / cycleLen),
        };

        if (
          hasDiscreteBreathingStateChanged(
            lastDiscreteUiRef.current,
            nextDiscrete
          )
        ) {
          lastDiscreteUiRef.current = nextDiscrete;
          setDiscreteUi(nextDiscrete);
        }

        if (clock.isComplete && !completionDispatched) {
          completionDispatched = true;
          accumulatedSecondsRef.current = mode.duration;
          segmentStartPerfMsRef.current = null;
          sessionStateRef.current = 'completed';
          setSessionState('completed');
          setIsEndConfirmOpen(false);
          if (!audioRef.current.muted) {
            audioRef.current.onPlayGentleBell();
          }
          audioRef.current.onTogglePlay(false);
          onCompleteRestoreRef.current({
            mode: 'breathing',
            presetName: `${mode.name} — ${mode.headline}`,
            environmentId: mapModeToEnvironmentId(mode.id),
            durationSeconds: mode.duration,
            elapsedSeconds: mode.duration,
          });
        }
      }

      // Compute target orb expansion (0..1)
      let targetExpansion = phaseState.expansion;
      if (currentState === 'completed') {
        targetExpansion = 0.28;
      } else if (isReduced) {
        targetExpansion = 0.45;
      }

      // When paused, freeze orb expansion and ambient time immediately
      if (currentState === 'running') {
        const isHoldOrRest =
          phaseState.phase === 'hold-in' || phaseState.phase === 'hold-out';
        const flowRate = isReduced
          ? 0
          : mode.id === 'focus'
          ? isHoldOrRest
            ? 0.16
            : 0.65
          : mode.id === 'release'
          ? 0.58
          : 0.72;
        ambientTimeRef.current += dt * flowRate;
        smoothedExpansionRef.current = isReduced
          ? targetExpansion
          : dampValue(smoothedExpansionRef.current, targetExpansion, 8.5, dt);
      } else if (currentState === 'completed') {
        ambientTimeRef.current += dt * (isReduced ? 0 : 0.25);
        smoothedExpansionRef.current = dampValue(
          smoothedExpansionRef.current,
          0.28,
          4.0,
          dt
        );
      }

      const exp = smoothedExpansionRef.current;
      const t = ambientTimeRef.current;
      const { primaryRgb, secondaryRgb, highlightRgb } = mode.palette;

      ctx.clearRect(0, 0, size, size);
      const cx = size / 2;
      const cy = size / 2;

      // Base radius scales smoothly with breathing phase (132px contracted -> 188px expanded)
      const baseRadius = 132 + exp * 56;
      const isSteadyPhase =
        phaseState.phase === 'hold-in' || phaseState.phase === 'hold-out';
      const waveAmp =
        isReduced || currentState === 'paused'
          ? 0
          : mode.id === 'focus'
          ? isSteadyPhase
            ? 1.2
            : 3.6
          : mode.id === 'release'
          ? 6.2
          : 4.8;

      const traceLiquidOrbPath = (radiusOffset = 0, phaseOffset = 0) => {
        ctx.beginPath();
        const steps = 96;
        for (let i = 0; i <= steps; i++) {
          const theta = (i / steps) * Math.PI * 2;
          const w1 =
            Math.sin(theta * 3 + t * 1.4 + phaseOffset) * waveAmp;
          const w2 =
            Math.cos(theta * 4 - t * 1.05 - phaseOffset) * (waveAmp * 0.62);
          const r = baseRadius + radiusOffset + w1 + w2;
          const x = cx + Math.cos(theta) * r;
          const y = cy + Math.sin(theta) * r;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
      };

      // 1. Volumetric Outer Atmosphere Halo
      const outerHaloR = baseRadius * (1.42 + exp * 0.16);
      const outerGlow = ctx.createRadialGradient(
        cx,
        cy,
        baseRadius * 0.18,
        cx,
        cy,
        outerHaloR
      );
      const glowAlpha = 0.22 + exp * 0.2;
      outerGlow.addColorStop(0, rgbaString(primaryRgb, glowAlpha));
      outerGlow.addColorStop(0.5, rgbaString(secondaryRgb, glowAlpha * 0.55));
      outerGlow.addColorStop(1, 'rgba(8, 14, 32, 0)');
      ctx.fillStyle = outerGlow;
      ctx.beginPath();
      ctx.arc(cx, cy, outerHaloR, 0, Math.PI * 2);
      ctx.fill();

      // 2. Delicate Translucent Outer Rings
      ctx.save();
      traceLiquidOrbPath(14, 0.7);
      ctx.strokeStyle = rgbaString(
        highlightRgb,
        0.12 + exp * 0.1
      );
      ctx.lineWidth = 1.1;
      ctx.stroke();

      if (mode.id === 'focus') {
        // Precision orbital ring for Focus mode
        ctx.beginPath();
        ctx.arc(cx, cy, baseRadius + 24, 0, Math.PI * 2);
        ctx.strokeStyle = rgbaString(primaryRgb, 0.16 + exp * 0.08);
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.restore();

      // 3. Clip to the Organic Liquid Sphere
      ctx.save();
      traceLiquidOrbPath(0, 0);
      ctx.clip();

      // Deep Midnight Navy & Translucent Sphere Core
      const sphereBase = ctx.createRadialGradient(
        cx - baseRadius * 0.24,
        cy - baseRadius * 0.28,
        12,
        cx,
        cy,
        baseRadius * 1.06
      );
      sphereBase.addColorStop(0, rgbaString(secondaryRgb, 0.34 + exp * 0.14));
      sphereBase.addColorStop(0.55, rgbaString(primaryRgb, 0.22 + exp * 0.1));
      sphereBase.addColorStop(1, 'rgba(8, 14, 32, 0.72)');
      ctx.fillStyle = sphereBase;
      ctx.fillRect(0, 0, size, size);

      // 4. Layered Internal Light Diffusion
      ctx.globalCompositeOperation = 'screen';
      const drawLightLayer = (
        ox: number,
        oy: number,
        r: number,
        rgb: [number, number, number],
        alpha: number
      ) => {
        const g = ctx.createRadialGradient(
          cx + ox,
          cy + oy,
          6,
          cx + ox,
          cy + oy,
          r
        );
        const lum = alpha * (0.68 + exp * 0.32);
        g.addColorStop(0, rgbaString(rgb, lum));
        g.addColorStop(0.55, rgbaString(rgb, lum * 0.42));
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx + ox, cy + oy, r, 0, Math.PI * 2);
        ctx.fill();
      };

      const drift = t * 0.65;
      drawLightLayer(
        Math.cos(drift) * 34,
        Math.sin(drift * 0.85) * 30,
        baseRadius * 0.88,
        primaryRgb,
        0.78
      );
      drawLightLayer(
        Math.sin(-drift * 0.7) * 38,
        Math.cos(drift * 0.9) * 32,
        baseRadius * 0.82,
        secondaryRgb,
        0.72
      );
      drawLightLayer(
        Math.cos(drift * 0.5 + 1.8) * 26,
        Math.sin(drift * 1.1 + 1.1) * 34,
        baseRadius * 0.7,
        highlightRgb,
        0.58
      );

      // 5. Restrained Ambient Particles Synchronized with Phase
      const radialDir =
        phaseState.phase === 'inhale'
          ? 0.12
          : phaseState.phase === 'exhale'
          ? -0.11
          : 0;

      particles.forEach((p) => {
        if (!isReduced && currentState === 'running') {
          p.angle += p.speed * dt * (isSteadyPhase ? 0.25 : 0.85);
          p.radialFraction = Math.max(
            0.14,
            Math.min(0.84, p.radialFraction + radialDir * dt)
          );
        }
        const dist = p.radialFraction * baseRadius * 0.82;
        const px = cx + Math.cos(p.angle) * dist;
        const py = cy + Math.sin(p.angle) * dist;
        const rgb =
          p.colorIndex === 0
            ? highlightRgb
            : p.colorIndex === 1
            ? primaryRgb
            : secondaryRgb;

        ctx.fillStyle = rgbaString(rgb, p.alpha * (0.65 + exp * 0.35));
        ctx.beginPath();
        ctx.arc(px, py, p.size * (0.88 + exp * 0.2), 0, Math.PI * 2);
        ctx.fill();
      });

      // 6. Specular Top-Left Fresnel Highlight & Bottom Counter-Refraction
      ctx.globalCompositeOperation = 'source-over';
      const topHighlight = ctx.createLinearGradient(
        cx - baseRadius,
        cy - baseRadius,
        cx + baseRadius * 0.4,
        cy + baseRadius * 0.4
      );
      topHighlight.addColorStop(0, 'rgba(244, 245, 255, 0.28)');
      topHighlight.addColorStop(0.35, rgbaString(highlightRgb, 0.08));
      topHighlight.addColorStop(1, 'rgba(244, 245, 255, 0)');
      ctx.fillStyle = topHighlight;
      ctx.fillRect(0, 0, size, size);

      ctx.restore(); // End Sphere Clip

      // 7. Delicate Luminous Rim Contour
      traceLiquidOrbPath(0, 0);
      const rimGrad = ctx.createLinearGradient(
        cx - baseRadius,
        cy - baseRadius,
        cx + baseRadius,
        cy + baseRadius
      );
      rimGrad.addColorStop(0, 'rgba(244, 245, 255, 0.55)');
      rimGrad.addColorStop(0.5, rgbaString(primaryRgb, 0.72));
      rimGrad.addColorStop(1, rgbaString(secondaryRgb, 0.65));
      ctx.strokeStyle = rimGrad;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      animId = requestAnimationFrame(drawFrame);
    };

    animId = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(animId);
  }, [sessionState]);

  const handleSelectModeCard = useCallback(
    (modeId: LiquidLensModeId) => {
      const chosen = breathingModes[modeId];
      setSelectedModeId(modeId);
      onUpdateSettings({ defaultBreathingPresetId: chosen.presetId });
    },
    [onUpdateSettings]
  );

  const handleBeginSession = useCallback(() => {
    if (!selectedModeId) return;
    const chosen = breathingModes[selectedModeId];
    accumulatedSecondsRef.current = 0;
    segmentStartPerfMsRef.current = performance.now();
    smoothedExpansionRef.current = 0.2;
    const initialDiscrete: DiscreteBreathingUiState = {
      elapsedSeconds: 0,
      phase: 'inhale',
      phaseRemainingSeconds: chosen.inhale,
      completedCycles: 0,
    };
    lastDiscreteUiRef.current = initialDiscrete;
    setDiscreteUi(initialDiscrete);
    setIsEndConfirmOpen(false);
    sessionStateRef.current = 'running';
    setSessionState('running');

    // Sync optional ambient sound chamber cleanly without forcing audio
    interaction.audio.onSelectChamber(chosen.chamberId);
    if (!interaction.audio.muted) {
      interaction.audio.onTogglePlay(true);
    }
  }, [interaction.audio, selectedModeId]);

  const handleResumeSession = useCallback(() => {
    if (sessionStateRef.current !== 'paused') return;
    segmentStartPerfMsRef.current = performance.now();
    sessionStateRef.current = 'running';
    setSessionState('running');
    if (!interaction.audio.muted) {
      interaction.audio.onTogglePlay(true);
    }
  }, [interaction.audio]);

  const handleConfirmEndSession = useCallback(() => {
    accumulatedSecondsRef.current = 0;
    segmentStartPerfMsRef.current = null;
    setIsEndConfirmOpen(false);
    sessionStateRef.current = 'selection';
    setSessionState('selection');
    interaction.audio.onTogglePlay(false);
  }, [interaction.audio]);

  const handleBackToLiquidLens = useCallback(() => {
    accumulatedSecondsRef.current = 0;
    segmentStartPerfMsRef.current = null;
    setIsEndConfirmOpen(false);
    sessionStateRef.current = 'selection';
    setSessionState('selection');
    interaction.audio.onTogglePlay(false);
  }, [interaction.audio]);

  const handleToggleOptionalSound = useCallback(() => {
    if (interaction.audio.muted || !interaction.audio.isPlaying) {
      if (interaction.audio.muted) {
        interaction.audio.onToggleMute();
      }
      interaction.audio.onTogglePlay(true);
    } else {
      interaction.audio.onTogglePlay(false);
    }
  }, [interaction.audio]);

  const remainingTotalSeconds = Math.max(
    0,
    activeMode.duration - discreteUi.elapsedSeconds
  );
  const progressPercent = Math.min(
    100,
    Math.round(
      (discreteUi.elapsedSeconds / Math.max(1, activeMode.duration)) * 100
    )
  );
  const phaseInstruction =
    sessionState === 'paused'
      ? 'Paused'
      : getLiquidLensPhaseInstruction(discreteUi.phase);

  const isSoundActive =
    interaction.audio.isPlaying && !interaction.audio.muted;

  return (
    <section
      data-testid="liquid-lens-experience"
      aria-label="Liquid Lens Breathing Sanctuary"
      className="relative z-20 w-full max-w-5xl mx-auto px-4 sm:px-8 py-4 sm:py-6 flex flex-col items-center justify-center flex-1 my-auto text-[#F4F5FF]"
    >
      {/* Luminous Liquid Minimalism Atmospheric Background Layer (#080E20 foundation) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 transition-all duration-1000"
        style={{
          backgroundColor: '#080E20',
          backgroundImage: selectedModeId
            ? activeMode.palette.ambientGlowCss
            : 'radial-gradient(circle at 50% 38%, rgba(167, 139, 250, 0.12) 0%, rgba(81, 216, 232, 0.08) 42%, rgba(8, 14, 32, 0) 74%)',
        }}
      />

      {/* ================================================================== */}
      {/* SCREEN 1: ENTRY & THREE-MODE SELECTION SCREEN                      */}
      {/* ================================================================== */}
      {sessionState === 'selection' && (
        <div
          data-testid="liquid-lens-entry-screen"
          className="relative z-10 w-full max-w-4xl flex flex-col items-center text-center"
        >
          {/* Discreet Top Area Identity */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/[0.04] border border-white/[0.08] text-xs text-[#94A3B8] mb-4 sm:mb-5">
            <span
              className="w-1.5 h-1.5 rounded-full"
              style={{
                backgroundColor: selectedModeId
                  ? activeMode.palette.primaryHex
                  : '#51D8E8',
              }}
            />
            <span className="font-medium tracking-wide text-[#E2E8F0]">
              Aura Time · Liquid Lens
            </span>
          </div>

          {/* Main Heading & Supporting Text */}
          <h1
            data-testid="liquid-lens-main-heading"
            className="font-display text-3xl sm:text-5xl font-light tracking-[-0.03em] text-[#F4F5FF]"
          >
            Find your rhythm.
          </h1>
          <p className="mt-2 sm:mt-2.5 text-sm sm:text-base text-[#94A3B8] max-w-md">
            Choose what you need right now.
          </p>

          {/* Three Experience Cards (Horizontal on Desktop, Stacked on Mobile) */}
          <div
            role="radiogroup"
            aria-label="Breathing Modes"
            data-testid="breathing-purpose-cards"
            className="mt-7 sm:mt-9 w-full grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5"
          >
            {LIQUID_LENS_MODES.map((mode) => {
              const isSelected = selectedModeId === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  data-testid={`liquid-lens-mode-${mode.id}`}
                  onClick={() => handleSelectModeCard(mode.id)}
                  className={`group relative text-left rounded-[22px] p-5 sm:p-6 transition-all duration-200 cursor-pointer flex flex-col justify-between gap-5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#51D8E8] ${
                    isSelected
                      ? 'bg-[#0F172E]/90 -translate-y-0.5'
                      : 'bg-[#0B1226]/70 hover:bg-[#0E162D]/85 hover:-translate-y-0.5'
                  }`}
                  style={{
                    border: isSelected
                      ? `1px solid ${mode.palette.primaryHex}`
                      : '1px solid rgba(244, 245, 255, 0.09)',
                    boxShadow: isSelected
                      ? `0 20px 44px -16px rgba(4, 7, 18, 0.85), 0 0 28px ${mode.palette.primaryHex}24, inset 0 1px 0 ${mode.palette.highlightHex}33`
                      : '0 14px 32px -18px rgba(4, 7, 18, 0.7)',
                  }}
                >
                  {/* Top Row: Luminous Orb Visual + 5 MIN Duration Badge */}
                  <div className="flex items-start justify-between gap-3 w-full">
                    <ModeCardLuminousOrb
                      mode={mode}
                      selected={isSelected}
                      reducedMotion={interaction.reducedMotion}
                    />
                    <span
                      className="font-mono text-[11px] font-medium px-2.5 py-1 rounded-full border"
                      style={{
                        color: isSelected
                          ? mode.palette.highlightHex
                          : '#94A3B8',
                        borderColor: isSelected
                          ? `${mode.palette.primaryHex}55`
                          : 'rgba(244, 245, 255, 0.08)',
                        backgroundColor: isSelected
                          ? `${mode.palette.primaryHex}18`
                          : 'rgba(244, 245, 255, 0.03)',
                      }}
                    >
                      {mode.durationLabel}
                    </span>
                  </div>

                  {/* Mode Name, Supporting Headline & Description */}
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-display text-xl sm:text-2xl font-medium tracking-tight text-[#F4F5FF]">
                        {mode.name}
                      </span>
                      <span
                        className="font-mono text-[11px] tabular-nums"
                        style={{
                          color: isSelected
                            ? mode.palette.primaryHex
                            : '#64748B',
                        }}
                      >
                        {mode.rhythmBadge}
                      </span>
                    </div>

                    <span
                      className="text-xs sm:text-sm font-medium"
                      style={{
                        color: isSelected
                          ? mode.palette.highlightHex
                          : '#CBD5E1',
                      }}
                    >
                      {mode.headline}
                    </span>

                    <p className="text-xs sm:text-[13px] text-[#94A3B8] leading-relaxed mt-0.5 min-h-[2.6rem]">
                      {isSelected ? mode.description : mode.cardDescription}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Single Contextual Primary Action Button */}
          <div className="mt-7 sm:mt-9 flex flex-col items-center gap-2">
            <button
              type="button"
              data-testid="restore-start-btn"
              disabled={!selectedModeId}
              onClick={handleBeginSession}
              className={`min-w-[220px] sm:min-w-[240px] px-8 py-3.5 rounded-full font-display text-sm sm:text-base font-medium tracking-wide transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#51D8E8] ${
                selectedModeId
                  ? 'text-[#080E20] shadow-xl hover:scale-[1.02] active:scale-[0.99] cursor-pointer'
                  : 'bg-white/[0.06] text-[#64748B] border border-white/[0.08] cursor-not-allowed'
              }`}
              style={
                selectedModeId
                  ? {
                      background: `linear-gradient(135deg, ${activeMode.palette.highlightHex} 0%, ${activeMode.palette.primaryHex} 55%, ${activeMode.palette.secondaryHex} 100%)`,
                      boxShadow: `0 12px 32px -8px ${activeMode.palette.primaryHex}66`,
                    }
                  : undefined
              }
            >
              {selectedModeId
                ? activeMode.beginButtonLabel
                : 'Select a mode to begin'}
            </button>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* SCREEN 2: ACTIVE & PAUSED IMMERSIVE BREATHING ENVIRONMENT          */}
      {/* ================================================================== */}
      {(sessionState === 'running' || sessionState === 'paused') && (
        <div
          data-testid="liquid-lens-active-session"
          className="relative z-10 w-full max-w-xl flex flex-col items-center justify-center text-center"
        >
          {/* Mode Identity & Discreet Optional Audio Toggle */}
          <div className="flex items-center justify-center gap-3 mb-2">
            <span className="text-xs sm:text-sm font-medium text-[#94A3B8]">
              {activeMode.name} · {activeMode.headline}
            </span>
            <button
              type="button"
              data-testid="liquid-lens-audio-toggle"
              onClick={handleToggleOptionalSound}
              aria-label={
                isSoundActive ? 'Mute ambient sound' : 'Enable ambient sound'
              }
              aria-pressed={isSoundActive}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs text-[#94A3B8] hover:text-[#F4F5FF] bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#51D8E8]"
            >
              {isSoundActive ? (
                <>
                  <Volume2
                    className="w-3.5 h-3.5"
                    style={{ color: activeMode.palette.primaryHex }}
                  />
                  <span>Sound on</span>
                </>
              ) : (
                <>
                  <VolumeX className="w-3.5 h-3.5" />
                  <span>Sound off</span>
                </>
              )}
            </button>
          </div>

          {/* 1. Dominant Luminous Liquid Orb */}
          <div className="relative w-[260px] h-[260px] sm:w-[340px] sm:h-[340px] flex items-center justify-center my-1">
            <canvas
              ref={orbCanvasRef}
              data-testid="liquid-lens-breathing-canvas"
              className="w-full h-full pointer-events-none"
              aria-hidden="true"
            />
          </div>

          {/* 2. Prominent Synchronized Breathing Instruction & Phase Countdown */}
          <div
            aria-live="polite"
            className="mt-1 flex flex-col items-center gap-1.5"
          >
            <div
              data-testid="breathing-phase-label"
              className="font-display text-3xl sm:text-5xl font-light tracking-[-0.02em] text-[#F4F5FF]"
            >
              {phaseInstruction}
            </div>

            <div className="flex items-center justify-center gap-2 text-sm text-[#94A3B8]">
              <span
                data-testid="breathing-phase-countdown"
                className="font-mono text-base sm:text-lg tabular-nums font-medium"
                style={{ color: activeMode.palette.primaryHex }}
              >
                {discreteUi.phaseRemainingSeconds}s
              </span>
              <span aria-hidden="true" className="opacity-40">
                ·
              </span>
              <span
                data-testid="restore-timer-readout"
                className="font-mono text-sm sm:text-base tabular-nums text-[#CBD5E1]"
              >
                {formatRemainingTime(remainingTotalSeconds)} remaining
              </span>
            </div>
          </div>

          {/* 3. Subtle Session Progress Indicator */}
          <div
            role="progressbar"
            aria-label="Breathing session progress"
            aria-valuenow={progressPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            data-testid="breathing-session-progress"
            className="mt-5 w-56 sm:w-64 h-[3px] rounded-full bg-white/[0.08] overflow-hidden"
          >
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${Math.max(2, progressPercent)}%`,
                background: `linear-gradient(90deg, ${activeMode.palette.secondaryHex}, ${activeMode.palette.primaryHex})`,
              }}
            />
          </div>

          {/* 4. Two Primary Session Controls: Pause / Resume and End */}
          <div className="mt-7 flex items-center justify-center gap-3.5">
            <button
              type="button"
              data-testid="restore-pause-resume-btn"
              onClick={
                sessionState === 'running'
                  ? pauseActiveSession
                  : handleResumeSession
              }
              className="min-w-[132px] px-6 py-3 rounded-full font-display text-sm sm:text-base font-medium text-[#080E20] transition-all duration-200 hover:scale-[1.02] active:scale-[0.99] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#51D8E8]"
              style={{
                background: `linear-gradient(135deg, ${activeMode.palette.highlightHex} 0%, ${activeMode.palette.primaryHex} 100%)`,
                boxShadow: `0 10px 28px -8px ${activeMode.palette.primaryHex}66`,
              }}
            >
              {sessionState === 'running' ? 'Pause' : 'Resume'}
            </button>

            <button
              type="button"
              data-testid="restore-stop-btn"
              onClick={() => {
                if (sessionState === 'running') {
                  pauseActiveSession();
                }
                setIsEndConfirmOpen(true);
              }}
              className="min-w-[116px] px-6 py-3 rounded-full font-display text-sm sm:text-base font-medium text-[#E2E8F0] bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] transition-all duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#51D8E8]"
            >
              End
            </button>
          </div>

          {/* Simple End-Session Confirmation Dialog */}
          {isEndConfirmOpen && (
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="liquid-lens-end-dialog-title"
              data-testid="liquid-lens-end-confirm-dialog"
              className="fixed inset-0 z-50 flex items-center justify-center px-4 bg-[#050814]/75 backdrop-blur-md"
            >
              <div className="w-full max-w-sm rounded-[22px] bg-[#0D152C] border border-white/[0.12] p-6 text-center shadow-2xl">
                <h2
                  id="liquid-lens-end-dialog-title"
                  className="font-display text-xl font-medium text-[#F4F5FF]"
                >
                  End your session?
                </h2>
                <p className="mt-2 text-xs sm:text-sm text-[#94A3B8]">
                  You can continue from where you paused or return to Liquid
                  Lens.
                </p>
                <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
                  <button
                    type="button"
                    data-testid="liquid-lens-continue-breathing-btn"
                    onClick={() => {
                      setIsEndConfirmOpen(false);
                      handleResumeSession();
                    }}
                    className="w-full sm:w-auto px-5 py-2.5 rounded-full text-xs sm:text-sm font-medium text-[#080E20] cursor-pointer transition-transform hover:scale-[1.02]"
                    style={{
                      background: `linear-gradient(135deg, ${activeMode.palette.highlightHex}, ${activeMode.palette.primaryHex})`,
                    }}
                  >
                    Continue breathing
                  </button>
                  <button
                    type="button"
                    data-testid="liquid-lens-confirm-end-btn"
                    onClick={handleConfirmEndSession}
                    className="w-full sm:w-auto px-5 py-2.5 rounded-full text-xs sm:text-sm font-medium text-[#E2E8F0] bg-white/[0.07] hover:bg-white/[0.14] border border-white/[0.12] cursor-pointer transition-colors"
                  >
                    End session
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================================================================== */}
      {/* SCREEN 3: PEACEFUL SESSION COMPLETION EXPERIENCE                   */}
      {/* ================================================================== */}
      {sessionState === 'completed' && (
        <div
          data-testid="restore-completion-card"
          className="relative z-10 w-full max-w-md rounded-[24px] bg-[#0C142B]/85 border border-white/[0.11] p-7 sm:p-9 flex flex-col items-center text-center shadow-2xl"
        >
          {/* Settled Luminous Orb Emblem */}
          <div className="mb-4">
            <ModeCardLuminousOrb
              mode={activeMode}
              selected
              reducedMotion={interaction.reducedMotion}
            />
          </div>

          <h2 className="font-display text-2xl sm:text-3xl font-light tracking-tight text-[#F4F5FF]">
            Beautifully done.
          </h2>
          <p className="mt-2 text-sm text-[#94A3B8]">
            You completed your breathing session.
          </p>

          <div className="mt-6 w-full rounded-2xl bg-white/[0.03] border border-white/[0.07] px-4 py-3.5 flex items-center justify-between text-xs sm:text-sm">
            <div className="text-left">
              <span className="text-[#94A3B8] block text-[11px]">
                Mode completed
              </span>
              <span className="font-medium text-[#F4F5FF]">
                {activeMode.name} — {activeMode.headline}
              </span>
            </div>
            <div className="text-right">
              <span className="text-[#94A3B8] block text-[11px]">
                Total time
              </span>
              <span
                className="font-mono font-medium tabular-nums"
                style={{ color: activeMode.palette.primaryHex }}
              >
                5 minutes
              </span>
            </div>
          </div>

          <button
            type="button"
            data-testid="restore-again-btn"
            onClick={handleBackToLiquidLens}
            className="mt-7 w-full sm:w-auto min-w-[210px] px-7 py-3 rounded-full font-display text-sm sm:text-base font-medium text-[#080E20] transition-all duration-200 hover:scale-[1.02] active:scale-[0.99] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#51D8E8]"
            style={{
              background: `linear-gradient(135deg, ${activeMode.palette.highlightHex} 0%, ${activeMode.palette.primaryHex} 100%)`,
              boxShadow: `0 12px 30px -8px ${activeMode.palette.primaryHex}55`,
            }}
          >
            Back to Liquid Lens
          </button>
        </div>
      )}
    </section>
  );
};
