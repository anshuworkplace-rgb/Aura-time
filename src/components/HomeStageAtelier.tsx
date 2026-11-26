import React from 'react';
import {
  ChamberConfig,
  ChamberId,
  FocusSceneConfig,
  FocusSceneId,
  OrbDesignId,
  TimerStatus,
} from '../types/aura';
import { FOCUS_SCENES } from '../utils/focusEngine';
import { ORB_DESIGNS } from '../utils/organicOrbEngine';

export type HomeStageLayout = 'atelier' | 'horizon' | 'sculpture';

export interface HomeStageLayoutMeta {
  id: HomeStageLayout;
  label: string;
  shortTag: string;
  description: string;
}

export const HOME_STAGE_LAYOUTS: HomeStageLayoutMeta[] = [
  {
    id: 'atelier',
    label: 'Atelier',
    shortTag: 'Minimal Stage',
    description:
      'Refined organism selector with unobstructed centerpiece and right-side theme spectrum',
  },
  {
    id: 'horizon',
    label: 'Horizon',
    shortTag: 'Chrono Scale',
    description: 'Editorial telemetry & interactive chronograph horizon scale',
  },
  {
    id: 'sculpture',
    label: 'Sculpture',
    shortTag: 'Pure ORB',
    description: 'Museum-grade living organism with minimal peripheral chrome',
  },
];

const SCENE_LIST: FocusSceneConfig[] = Object.values(FOCUS_SCENES);

const ORGANISM_DISPLAY_LABELS: Record<OrbDesignId, string> = {
  original: 'Liquid Lens',
  'celestial-jelly': 'Celestial Jelly',
  'living-bloom': 'Living Bloom',
};

/**
 * Bespoke miniature vector glyph for each of the 3 living ORB organisms
 */
const OrganismMiniGlyph: React.FC<{
  designId: OrbDesignId;
  active: boolean;
  primaryColor: string;
  secondaryColor: string;
}> = ({ designId, active, primaryColor, secondaryColor }) => {
  const strokeColor = active ? secondaryColor : 'rgba(245, 246, 255, 0.55)';
  const accentColor = active ? primaryColor : 'rgba(163, 161, 186, 0.45)';

  if (designId === 'celestial-jelly') {
    return (
      <svg
        viewBox="0 0 24 24"
        className="w-3.5 h-3.5 shrink-0"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M5 11.5C5 7.2 8.1 4 12 4C15.9 4 19 7.2 19 11.5C16.8 12.6 14.5 11.8 12 12.4C9.5 11.8 7.2 12.6 5 11.5Z"
          stroke={strokeColor}
          strokeWidth="1.5"
        />
        <path
          d="M8.5 12.5C8 15.2 7.2 17.6 8.2 20M12 12.6C12 15.6 11.4 18.2 12.3 20.5M15.5 12.5C16 15.2 16.8 17.6 15.8 20"
          stroke={accentColor}
          strokeWidth="1.3"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (designId === 'living-bloom') {
    return (
      <svg
        viewBox="0 0 24 24"
        className="w-3.5 h-3.5 shrink-0"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M12 3.5C14.2 6.8 14.2 9.8 12 12C9.8 9.8 9.8 6.8 12 3.5Z"
          stroke={strokeColor}
          strokeWidth="1.4"
        />
        <path
          d="M12 20.5C14.2 17.2 14.2 14.2 12 12C9.8 14.2 9.8 17.2 12 20.5Z"
          stroke={strokeColor}
          strokeWidth="1.4"
        />
        <path
          d="M3.5 12C6.8 9.8 9.8 9.8 12 12C9.8 14.2 6.8 14.2 3.5 12Z"
          stroke={accentColor}
          strokeWidth="1.4"
        />
        <path
          d="M20.5 12C17.2 9.8 14.2 9.8 12 12C14.2 14.2 17.2 14.2 20.5 12Z"
          stroke={accentColor}
          strokeWidth="1.4"
        />
        <circle cx="12" cy="12" r="2" fill={strokeColor} />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 24 24"
      className="w-3.5 h-3.5 shrink-0"
      fill="none"
      aria-hidden="true"
    >
      <circle
        cx="12"
        cy="12"
        r="7.5"
        stroke={strokeColor}
        strokeWidth="1.5"
      />
      <ellipse
        cx="12"
        cy="12"
        rx="4.2"
        ry="7.2"
        transform="rotate(-28 12 12)"
        stroke={accentColor}
        strokeWidth="1.2"
      />
    </svg>
  );
};

export interface SanctuaryOrganismSelectorProps {
  orbDesign: OrbDesignId;
  activeScene: FocusSceneConfig;
  isAuraConsoleOpen?: boolean;
  onSelectOrbDesign: (id: OrbDesignId) => void;
}

/**
 * Single Unified Sanctuary Experience Selector:
 * 1. Liquid Lens (original — restorative experience)
 * 2. Celestial Jelly (celestial-jelly — focus experience)
 * 3. Living Bloom (living-bloom — focus experience)
 */
export const SanctuaryOrganismSelector: React.FC<
  SanctuaryOrganismSelectorProps
> = ({
  orbDesign,
  activeScene,
  isAuraConsoleOpen = false,
  onSelectOrbDesign,
}) => {
  return (
    <nav
      data-testid="home-orbital-organism-rail"
      role="radiogroup"
      aria-label="Organism Selector"
      className="flex items-center gap-0.5 sm:gap-1 p-1 rounded-full aura-glass shadow-2xl max-w-[calc(100vw-1rem)]"
    >
      {ORB_DESIGNS.map((design) => {
        const isSelected = !isAuraConsoleOpen && orbDesign === design.id;
        const displayLabel =
          ORGANISM_DISPLAY_LABELS[design.id] || design.name;
        const roleTag = design.id === 'original' ? 'Restore' : 'Focus';
        return (
          <button
            key={design.id}
            type="button"
            role="radio"
            aria-checked={isSelected}
            data-testid={`home-orb-node-${design.id}`}
            onClick={() => onSelectOrbDesign(design.id)}
            title={`${displayLabel} (${roleTag}) — ${design.description}`}
            className={`group flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-full text-[11px] sm:text-xs font-medium transition-all duration-200 cursor-pointer whitespace-nowrap shrink-0 ${
              isSelected
                ? 'text-[#F5F6FF] font-semibold'
                : 'text-[#A3A1BA] hover:text-[#F5F6FF] hover:bg-white/[0.04]'
            }`}
            style={
              isSelected
                ? {
                    background: `linear-gradient(135deg, ${activeScene.colors.primary}2E, ${activeScene.colors.secondary}22)`,
                    boxShadow: `inset 0 0 0 1px ${activeScene.colors.secondary}55`,
                  }
                : undefined
            }
          >
            <OrganismMiniGlyph
              designId={design.id}
              active={isSelected}
              primaryColor={activeScene.colors.primary}
              secondaryColor={activeScene.colors.secondary}
            />
            <span className="tracking-wide">{displayLabel}</span>
          </button>
        );
      })}
    </nav>
  );
};

interface HomeStageOrbitalRailsProps {
  stageLayout?: HomeStageLayout;
  orbDesign: OrbDesignId;
  onSelectOrbDesign: (id: OrbDesignId) => void;
  activeSceneId: FocusSceneId;
  activeScene: FocusSceneConfig;
  onSelectScene: (id: FocusSceneId) => void;
  activeChamber: ChamberConfig;
  onSelectChamber?: (id: ChamberId) => void;
  isSoundPlaying?: boolean;
  onToggleSound?: () => void;
  onCycleChamber: () => void;
  durationMinutes: number;
  onChangeDuration: (minutes: number) => void;
  status: TimerStatus;
  railVisible: boolean;
}

/**
 * Renders the Right-Side Theme Spectrum Selector (`ATMOSPHERE •` with the 5 colour themes)
 */
export const HomeStageOrbitalFrame: React.FC<HomeStageOrbitalRailsProps> = ({
  activeSceneId,
  onSelectScene,
  status,
  railVisible,
}) => {
  const isRunningOrPaused = status === 'running' || status === 'paused';
  const hiddenDuringSession = isRunningOrPaused && !railVisible;

  return (
    <>
      {/* Simplified Right-Side Colour Theme Selector (Compact 5-Orb Vertical Pill) */}
      <aside
        data-testid="home-orbital-spectrum-rail"
        aria-label="Colour Theme Spectrum Selector"
        className={`hidden md:flex flex-col items-end gap-2 fixed right-3 sm:right-5 lg:right-7 top-1/2 -translate-y-1/2 z-30 transition-all duration-700 ${
          hiddenDuringSession
            ? 'opacity-0 translate-x-4 pointer-events-none'
            : 'opacity-100 translate-x-0'
        }`}
      >
        <div
          role="radiogroup"
          aria-label="Atmosphere Themes"
          className="flex flex-col items-center gap-2 p-1.5 rounded-full aura-glass shadow-2xl border border-white/10"
        >
          {SCENE_LIST.map((scene) => {
            const isSelected = activeSceneId === scene.id;
            return (
              <button
                key={scene.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                data-testid={`home-theme-node-${scene.id}`}
                onClick={() => onSelectScene(scene.id)}
                aria-label={`${scene.name} theme`}
                title={scene.name}
                className={`group relative flex items-center justify-center w-7 h-7 rounded-full transition-all duration-300 cursor-pointer ${
                  isSelected
                    ? 'bg-white/[0.14] scale-105'
                    : 'hover:bg-white/[0.08]'
                }`}
                style={
                  isSelected
                    ? {
                        boxShadow: `inset 0 0 0 1.5px ${scene.colors.primary}`,
                      }
                    : undefined
                }
              >
                <span
                  className={`w-4 h-4 rounded-full shrink-0 transition-transform duration-300 ${
                    isSelected ? 'scale-105' : 'group-hover:scale-110'
                  }`}
                  style={{
                    background: `linear-gradient(135deg, ${scene.colors.primary}, ${scene.colors.secondary})`,
                    boxShadow: isSelected
                      ? `0 0 10px ${scene.colors.primary}CC`
                      : 'none',
                  }}
                />

                {/* Clean Floating Tooltip Label on Hover */}
                <span className="pointer-events-none absolute right-full mr-2.5 px-2.5 py-1 rounded-full aura-glass text-[11px] font-medium text-[#F5F6FF] whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity duration-200 shadow-lg">
                  {scene.name}
                </span>
              </button>
            );
          })}
        </div>
      </aside>
    </>
  );
};
