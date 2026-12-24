import { ArrowLeft, Play, Skull } from 'lucide-react';
import { BIOMES } from '../data/characters';
import type { CharacterDefinition, MissionDefinition } from '../types/game';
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
      <div className="absolute inset-0 bg-gradient-to-t from-[#0F0D0C] via-[#0F0D0C]/58 to-[#0F0D0C]/42" />

      <button
        onClick={onBack}
        className="absolute top-4 left-4 z-20 inline-flex items-center gap-1.5 px-3 py-2 text-sm text-[#F5EFE2] bg-[#0F0D0C]/75 hover:bg-[#1E1815] rounded-lg border border-white/15"
      >
        <ArrowLeft className="w-4 h-4 shrink-0" />
        <span>Kembali</span>
      </button>

      <div className="relative z-10 flex flex-col justify-end h-full px-6 sm:px-12 pb-8 sm:pb-12 max-w-3xl">
        <div className="flex items-center gap-2 text-xs sm:text-sm text-[#F0C96F] font-medium mb-2">
          <ElementCrest element={character.element} color={character.accentHex} size={20} />
          <span>{character.name}</span>
          <span aria-hidden="true">·</span>
          <span>Misi {mission.stage} dari 5</span>
          <span aria-hidden="true">·</span>
          <span>{biome.name}</span>
        </div>

        <h1 className="font-display text-3xl sm:text-5xl font-bold text-[#F5EFE2] leading-tight mb-3">
          {mission.title}
        </h1>

        <p className="text-sm sm:text-base text-[#E2D7C0] leading-relaxed max-w-2xl mb-5">
          {mission.storyText}
        </p>

        <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm text-[#D6CBB3] mb-6">
          <span>Target: {mission.scrollName}</span>
          <span aria-hidden="true">·</span>
          <span>10 Pos Penjagaan Berurutan</span>
          <span aria-hidden="true">·</span>
          <span>Kesulitan: {mission.difficultyLabel}</span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1.5 text-[#FF8A80] font-semibold">
            <Skull className="w-4 h-4 shrink-0" />
            Bos Pos 10: {character.boss.name}
          </span>
        </div>

        <div>
          <button
            onClick={onStart}
            className="inline-flex items-center gap-2.5 px-8 py-3.5 bg-gradient-to-b from-[#9E222D] to-[#6B121B] hover:from-[#B52A36] hover:to-[#7D1721] text-[#F5EFE2] font-semibold rounded-lg border border-[#F0C96F]/80 shadow-[0_8px_28px_rgba(0,0,0,0.65)] transition-transform active:scale-[0.98]"
          >
            <Play className="w-4 h-4 fill-current shrink-0" />
            <span>Mulai Pertarungan</span>
          </button>
        </div>
      </div>
    </div>
  );
}
