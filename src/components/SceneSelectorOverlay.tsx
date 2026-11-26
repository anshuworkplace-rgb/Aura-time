import React from 'react';
import { FocusSceneId, OrbDesignId } from '../types/aura';
import { FOCUS_SCENES } from '../utils/focusEngine';
import { X, Check } from 'lucide-react';

interface SceneSelectorOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  activeSceneId: FocusSceneId;
  onSelectScene: (sceneId: FocusSceneId) => void;
  orbDesign?: OrbDesignId;
  onChangeOrbDesign?: (design: OrbDesignId) => void;
  backgroundMix?: number;
  onChangeBackgroundMix?: (mix: number) => void;
}

export const SceneSelectorOverlay: React.FC<SceneSelectorOverlayProps> = ({
  isOpen,
  onClose,
  activeSceneId,
  onSelectScene,
}) => {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Atmosphere Themes"
      className="fixed inset-0 z-50 bg-[#070812]/90 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-3xl aura-glass-elevated p-5 flex flex-col gap-4 my-auto border border-white/10"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base sm:text-lg font-semibold text-[#F5F6FF]">
              Atmosphere Theme
            </h2>
            <p className="text-xs text-[#A3A1BA]">
              Choose a colour palette for your sanctuary.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Atmosphere Themes"
            className="p-2 rounded-full bg-white/6 hover:bg-white/14 text-[#A3A1BA] hover:text-[#F5F6FF] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
          {(Object.keys(FOCUS_SCENES) as FocusSceneId[]).map((id) => {
            const sc = FOCUS_SCENES[id];
            const isSelected = activeSceneId === id;

            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  onSelectScene(id);
                  onClose();
                }}
                className={`group rounded-2xl p-3 text-left flex flex-col justify-between gap-3 transition-all duration-200 border cursor-pointer ${
                  isSelected
                    ? 'bg-white/12 border-[#2FE8FF]/60 shadow-lg'
                    : 'bg-white/[0.03] border-white/8 hover:bg-white/[0.07] hover:border-white/20'
                }`}
              >
                <div className="flex items-center justify-between w-full">
                  <div
                    className="w-8 h-8 rounded-full border border-white/25 transition-transform duration-300 group-hover:scale-105"
                    style={{
                      background: `radial-gradient(circle at 30% 30%, ${sc.colors.iridescent}, ${sc.colors.primary} 48%, ${sc.colors.secondary} 82%, ${sc.colors.baseBg})`,
                    }}
                  />
                  {isSelected && (
                    <span className="p-1 rounded-full bg-[#2FE8FF]/20 text-[#2FE8FF]">
                      <Check className="w-3.5 h-3.5" />
                    </span>
                  )}
                </div>

                <div>
                  <h3 className="font-display text-xs font-semibold text-[#F5F6FF]">
                    {sc.name}
                  </h3>
                  <p className="text-[10px] text-[#A3A1BA] mt-0.5 truncate">
                    {sc.tagline}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

