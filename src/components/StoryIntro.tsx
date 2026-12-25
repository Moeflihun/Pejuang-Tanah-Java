import { ArrowLeft, Play, Skull } from 'lucide-react';
import { BIOMES } from '../data/characters';
import type { CharacterDefinition, MissionDefinition } from '../types/game';
import { MissionPathGlyph, MissionPathIcon } from './CharacterMissionMap';
import { ElementCrest } from './Icons';

interface StoryIntroProps {
  character: CharacterDefinition;
  mission: MissionDefinition;
  onStart: () => void;
  onBack: () => void;
}

export function StoryIntro({ character, mission, onStart, onBack }: StoryIntroProps) {
  const biome = BIOMES[mission.biome];

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0F0D0C]">
      <img
        src={biome.image}
        alt={biome.name}
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover animate-ken-burns"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#0F0D0C] via-[#0F0D0C]/62 to-[#0F0D0C]/42" />

      <button
        onClick={onBack}
        className="absolute top-3 left-3 sm:top-4 sm:left-4 z-20 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm text-[#F5EFE2] bg-[#0F0D0C]/75 hover:bg-[#1E1815] rounded-lg border border-white/15 safe-pad-top safe-pad-x"
      >
        <ArrowLeft className="w-4 h-4 shrink-0" />
        <span>Kembali</span>
      </button>

      <div className="relative z-10 flex flex-col justify-end h-full px-5 sm:px-10 lg:px-12 pb-5 sm:pb-10 landscape:pb-4 lg:landscape:pb-10 max-w-3xl safe-pad-x safe-pad-bottom">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-[11px] sm:text-sm text-[#F0C96F] font-medium mb-1.5">
          <ElementCrest element={character.element} color={character.accentHex} size={18} />
          <span>{character.name}</span>
          <span aria-hidden="true">·</span>
          <span>Misi {mission.stage}/5</span>
          <span aria-hidden="true">·</span>
          <span>{biome.name}</span>
        </div>

        {/* Mission route archetype strip */}
        <div className="flex items-center gap-3 mb-2.5 px-3 py-2 rounded-xl bg-[#0F0D0C]/75 border border-white/15 max-w-xl">
          <MissionPathGlyph
            pathId={mission.pathId}
            color={mission.pathAccentHex}
            className="w-12 h-8 shrink-0"
          />
          <div className="min-w-0">
            <div
              className="flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold truncate"
              style={{ color: mission.pathAccentHex }}
            >
              <MissionPathIcon id={mission.pathId} className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{mission.pathName}</span>
            </div>
            <div className="text-[10px] sm:text-[11px] text-[#C9BFA9] truncate">
              {mission.directionLabel} · {mission.routeStyleLabel}
            </div>
          </div>
        </div>

        <h1 className="font-display text-2xl sm:text-4xl lg:text-5xl landscape:text-2xl lg:landscape:text-5xl font-bold text-[#F5EFE2] leading-tight mb-2">
          {mission.title}
        </h1>

        <p className="text-xs sm:text-sm lg:text-base text-[#E2D7C0] leading-relaxed max-w-2xl mb-3 sm:mb-4 landscape:line-clamp-2 lg:landscape:line-clamp-none">
          {mission.storyText}
        </p>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-[11px] sm:text-sm text-[#D6CBB3] mb-4 sm:mb-5 landscape:mb-3 lg:landscape:mb-5">
          <span>{mission.scrollName}</span>
          <span aria-hidden="true">·</span>
          <span>10 Pos</span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1 text-[#FF8A80] font-semibold">
            <Skull className="w-3.5 h-3.5 shrink-0" />
            {character.boss.name}
          </span>
        </div>

        <div>
          <button
            onClick={onStart}
            className="inline-flex items-center gap-2 px-6 py-2.5 sm:px-8 sm:py-3.5 landscape:px-5 landscape:py-2 lg:landscape:px-8 lg:landscape:py-3.5 bg-gradient-to-b from-[#9E222D] to-[#6B121B] hover:from-[#B52A36] hover:to-[#7D1721] text-[#F5EFE2] text-sm sm:text-base font-semibold rounded-lg border border-[#F0C96F]/80 shadow-[0_8px_28px_rgba(0,0,0,0.65)] transition-transform active:scale-[0.98]"
          >
            <Play className="w-4 h-4 fill-current shrink-0" />
            <span>Mulai Misi {mission.stage}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
