import React from 'react';
import {
  FocusImmersionMode,
  FocusSceneId,
  OrbDesignId,
} from '../types/aura';
import { FOCUS_SCENES } from '../utils/focusEngine';

interface FocusControlPanelProps {
  immersionMode: FocusImmersionMode;
  onChangeImmersionMode: (mode: FocusImmersionMode) => void;
  orbDesign: OrbDesignId;
  onChangeOrbDesign: (design: OrbDesignId) => void;
  activeSceneId: FocusSceneId;
  onSelectScene: (sceneId: FocusSceneId) => void;
  backgroundMix: number;
  onChangeBackgroundMix: (mix: number) => void;
  onOpenScenesGallery: () => void;
  reducedMotion?: boolean;
}

export const FocusControlPanel: React.FC<FocusControlPanelProps> = ({
  activeSceneId,
  onSelectScene,
}) => {
  const activeScene =
    FOCUS_SCENES[activeSceneId] || FOCUS_SCENES['electric-quiet'];

  return (
    <div
      role="dialog"
      aria-label="Atmosphere Theme Selector"
      data-testid="focus-control-panel"
      className="w-[calc(100vw-2rem)] sm:w-64 rounded-2xl aura-glass-elevated p-3 flex flex-col gap-2 text-xs text-[#F5F6FF] shadow-2xl border border-white/10"
    >
      <div className="flex items-center justify-between gap-2 px-1 pb-1.5 border-b border-white/8">
        <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#A3A1BA]">
          Atmosphere
        </span>
        <span
          className="text-[11px] font-medium"
          style={{ color: activeScene.colors.primary }}
        >
          {activeScene.name}
        </span>
      </div>

      <div
        role="radiogroup"
        aria-label="Select Colour Theme"
        className="flex flex-col gap-1"
      >
        {Object.values(FOCUS_SCENES).map((sc) => {
          const id = sc.id;
          const isSelected = id === activeSceneId;
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              data-testid={`quick-scene-${id}`}
              onClick={() => onSelectScene(id)}
              className={`px-3 py-2 rounded-xl flex items-center justify-between gap-3 transition-all cursor-pointer ${
                isSelected
                  ? 'bg-white/[0.12] text-[#F5F6FF] font-semibold'
                  : 'hover:bg-white/[0.06] text-[#A3A1BA] hover:text-[#F5F6FF]'
              }`}
              style={
                isSelected
                  ? {
                      boxShadow: `inset 0 0 0 1px ${sc.colors.primary}77`,
                    }
                  : undefined
              }
            >
              <span className="text-xs tracking-tight truncate">{sc.name}</span>
              <span
                className="w-3.5 h-3.5 rounded-full shrink-0"
                style={{
                  background: `linear-gradient(135deg, ${sc.colors.primary}, ${sc.colors.secondary})`,
                  boxShadow: isSelected
                    ? `0 0 10px ${sc.colors.primary}CC`
                    : 'none',
                }}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
};

