import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Car,
  CheckCircle2,
  ChevronRight,
  Circle,
  Compass,
  Flame,
  Gauge,
  Lock,
  Mountain,
  Play,
  ShieldAlert,
  Sliders,
  Sun,
  Swords,
  Trophy,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { ActiveChallenge, describeChallenge } from '../game/challengeLinks';
import { formatCountdownHms, getMsUntilNextDay } from '../game/dailyChallenge';
import { getCarDefinition } from '../game/garageData';
import { getDriverRankInfo } from '../game/progression';
import { formatRaceTime, getBestRaceKey } from '../game/storage';
import { getMinimapPreviewForLayout, getTrackLayoutConfig, TRACK_LAYOUTS } from '../game/trackLayouts';
import {
  BestRecords,
  CAR_LIVERIES,
  DailyChallengeSnapshot,
  Difficulty,
  GameMode,
  GameSettings,
  GameTitle,
  PlayerProfile,
  ScenicBiome,
  ScenicTimeOfDay,
  TrackLayoutId,
} from '../game/types';
import { NexoraLogo } from './NexoraLogo';

interface LandingOverlayProps {
  selectedGame: GameTitle;
  selectedMode: GameMode;
  selectedTrackLayout: TrackLayoutId;
  scenicBiome: ScenicBiome;
  scenicTime: ScenicTimeOfDay;
  activeChallenge: ActiveChallenge | null;
  settings: GameSettings;
  records: BestRecords;
  profile: PlayerProfile;
  dailyChallenge: DailyChallengeSnapshot;
  webglError: string | null;
  fallbackImageSrc: string;
  onClearChallenge: () => void;
  onSelectGame: (game: GameTitle) => void;
  onSelectMode: (mode: GameMode) => void;
  onSelectTrackLayout: (layoutId: TrackLayoutId) => void;
  onSelectScenicBiome: (biome: ScenicBiome) => void;
  onSelectScenicTime: (time: ScenicTimeOfDay) => void;
  onSelectDifficulty: (difficulty: Difficulty) => void;
  onSelectLivery: (liveryId: string) => void;
  onStartRace: () => void;
  onOpenCircuits: () => void;
  onOpenGarage: () => void;
  onOpenHowToPlay: () => void;
  onOpenSettings: () => void;
  onOpenAbout: () => void;
  onOpenPrivacy: () => void;
  onOpenTerms: () => void;
  onOpenContact: () => void;
}

const GAME_CATALOG: Array<{
  id: GameTitle;
  name: string;
  shortDesc: string;
  headline: string;
  tagline: string;
  description: string;
  cta: string;
}> = [
  {
    id: 'street-racer',
    name: 'Street Racer',
    shortDesc: 'Circuits & Daily Tasks',
    headline: 'NEXORA STREET RACER',
    tagline: 'OWN THE ROAD.',
    description:
      'Carve through elevated city overpasses, tight underpasses, and sweeping twilight corners in a responsive 3D arcade street racer.',
    cta: 'START RACE',
  },
  {
    id: 'highway-rush',
    name: 'Highway Rush',
    shortDesc: 'Traffic Near-Miss',
    headline: 'NEXORA HIGHWAY RUSH',
    tagline: 'WEAVE THE TRAFFIC.',
    description:
      'Thread four lanes of dense expressway traffic at 280+ km/h. Chain razor-close overtakes up to 10x multiplier—one wreck ends your run.',
    cta: 'START HIGHWAY RUSH',
  },
  {
    id: 'drift-king',
    name: 'Drift King',
    shortDesc: '90s Touge Score Attack',
    headline: 'NEXORA DRIFT KING',
    tagline: 'HOLD THE SLIDE.',
    description:
      'Throw your GT3 sideways down the hairpin touge on a 90-second clock. Clip glowing apex gates to boost multipliers—stay off the walls.',
    cta: 'START DRIFT KING',
  },
  {
    id: 'scenic-drive',
    name: 'Slow Roads',
    shortDesc: 'Endless Scenic Cruise',
    headline: 'NEXORA SLOW ROADS',
    tagline: 'CRUISE THE HORIZON.',
    description:
      'Unwind along an endless 3D mountain highway lined with realistic pine and oak forests, rocky cut-banks, and steel valley guardrails—switch skies live or go off-road anytime.',
    cta: 'START SCENIC CRUISE',
  },
];

const MODE_OPTIONS: Array<{
  id: GameMode;
  title: string;
  subtitle: string;
}> = [
  {
    id: 'circuit',
    title: 'Circuit Race',
    subtitle: '3 laps vs 3 AI street rivals',
  },
  {
    id: 'time-trial',
    title: 'Time Trial',
    subtitle: '3-lap solo clock attack',
  },
  {
    id: 'daily-challenge',
    title: 'Daily Challenge',
    subtitle: 'Rotating track & time tasks',
  },
  {
    id: 'free-drive',
    title: 'Free Drive',
    subtitle: 'Open practice around the loop',
  },
];

export const LandingOverlay: React.FC<LandingOverlayProps> = ({
  selectedGame,
  selectedMode,
  selectedTrackLayout,
  scenicBiome,
  scenicTime,
  activeChallenge,
  settings,
  records,
  profile,
  dailyChallenge,
  webglError,
  fallbackImageSrc,
  onClearChallenge,
  onSelectGame,
  onSelectMode,
  onSelectTrackLayout,
  onSelectScenicBiome,
  onSelectScenicTime,
  onSelectDifficulty,
  onSelectLivery,
  onStartRace,
  onOpenCircuits,
  onOpenGarage,
  onOpenHowToPlay,
  onOpenSettings,
  onOpenAbout,
  onOpenPrivacy,
  onOpenTerms,
  onOpenContact,
}) => {
  const bestRaceKey = getBestRaceKey(selectedMode, settings.difficulty);
  const bestRaceTime = bestRaceKey ? (records[bestRaceKey] as number | null) : null;
  const activeGameMeta =
    GAME_CATALOG.find((g) => g.id === selectedGame) ?? GAME_CATALOG[0];
  const driverRank = getDriverRankInfo(profile.xp);
  const activeCar = getCarDefinition(profile.selectedCarId);
  const activeTrackConfig = getTrackLayoutConfig(
    selectedMode === 'daily-challenge' ? dailyChallenge.layoutId : selectedTrackLayout,
  );

  const [resetCountdown, setResetCountdown] = useState(() =>
    formatCountdownHms(getMsUntilNextDay()),
  );

  useEffect(() => {
    const timer = window.setInterval(() => {
      setResetCountdown(formatCountdownHms(getMsUntilNextDay()));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const previewLayoutId =
    selectedGame === 'drift-king'
      ? 'drift-touge'
      : selectedMode === 'daily-challenge'
        ? dailyChallenge.layoutId
        : selectedTrackLayout;

  const trackPreviewPathD = useMemo(() => {
    const { points, bounds } = getMinimapPreviewForLayout(previewLayoutId);
    if (points.length === 0) return '';
    const pad = 10;
    const w = Math.max(1, bounds.maxX - bounds.minX);
    const h = Math.max(1, bounds.maxZ - bounds.minZ);
    const scale = Math.min((96 - pad * 2) / w, (68 - pad * 2) / h);
    const offX = (96 - w * scale) * 0.5;
    const offY = (68 - h * scale) * 0.5;
    return (
      points
        .map((p, idx) => {
          const x = offX + (p.x - bounds.minX) * scale;
          const y = offY + (p.z - bounds.minZ) * scale;
          return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
        })
        .join(' ') + ' Z'
    );
  }, [previewLayoutId]);

  const primaryCtaLabel =
    selectedGame === 'street-racer' && selectedMode === 'daily-challenge'
      ? 'START DAILY CHALLENGE'
      : activeGameMeta.cta;

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between overflow-y-auto overflow-x-hidden">
      {/* Fallback Poster Backdrop only if WebGL fails */}
      {webglError && (
        <img
          src={fallbackImageSrc}
          alt="Nexora Games 3D racing"
          width={1376}
          height={768}
          referrerPolicy="no-referrer"
          className="fixed inset-0 w-full h-full object-cover -z-10"
        />
      )}

      {/* Measured Dark Gradient Scrim for 4.5:1+ Legibility over live 3D scene */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-gradient-to-r from-[#090B10]/92 via-[#090B10]/68 to-[#090B10]/35 -z-0"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-gradient-to-t from-[#090B10]/90 via-transparent to-[#090B10]/70 -z-0"
      />

      {/* Top Bar Contract: [Brand wordmark] — [4 concise single-line links] — [1 primary CTA] */}
      <header className="relative z-10 flex items-center justify-between gap-6 px-5 py-4 sm:px-10 sm:py-5 border-b border-white/10 bg-[#090B10]/75">
        <NexoraLogo />

        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300">
          <a
            href="/circuits/"
            onClick={(e) => {
              e.preventDefault();
              onOpenCircuits();
            }}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Circuits
          </a>
          <a
            href="/garage/"
            onClick={(e) => {
              e.preventDefault();
              onOpenGarage();
            }}
            className="hover:text-amber-300 text-amber-400 font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            Garage
          </a>
          <a
            href="/how-to-play/"
            onClick={(e) => {
              e.preventDefault();
              onOpenHowToPlay();
            }}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            How to Play
          </a>
          <button
            type="button"
            onClick={onOpenSettings}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Settings
          </button>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onStartRace}
            disabled={Boolean(webglError)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-orange-600 hover:bg-orange-500 disabled:opacity-50 text-white text-xs sm:text-sm font-bold tracking-wide transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>PLAY NOW</span>
          </button>
        </div>
      </header>

      {/* Main Focal Content + Below-the-Fold SEO Guide */}
      <main className="relative z-10 flex-1">
        <div className="min-h-[calc(100vh-128px)] flex items-center px-5 py-5 sm:px-10">
          <div className="w-full max-w-[1200px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
          {/* Left Hero & Multi-Game Launch Panel */}
          <div className="lg:col-span-7 space-y-5">
            {/* 4-Game Switcher */}
            <div id="game-select" className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-w-2xl">
              {GAME_CATALOG.map((g) => {
                const active = selectedGame === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => onSelectGame(g.id)}
                    className={`text-left px-3 py-2.5 rounded-xl border transition-colors cursor-pointer ${
                      active
                        ? 'bg-orange-600 border-orange-400 text-white'
                        : 'bg-[#11151E]/90 border-white/12 text-slate-300 hover:border-white/30 hover:text-white'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-display font-bold text-xs sm:text-sm whitespace-nowrap">
                      {g.id === 'street-racer' && <Car className="w-3.5 h-3.5 shrink-0" />}
                      {g.id === 'highway-rush' && <Zap className="w-3.5 h-3.5 shrink-0" />}
                      {g.id === 'drift-king' && <Flame className="w-3.5 h-3.5 shrink-0" />}
                      {g.id === 'scenic-drive' && <Compass className="w-3.5 h-3.5 shrink-0" />}
                      <span className="truncate">{g.name}</span>
                    </div>
                    <div
                      className={`text-[11px] mt-0.5 truncate ${
                        active ? 'text-orange-100' : 'text-slate-400'
                      }`}
                    >
                      {g.shortDesc}
                    </div>
                  </button>
                );
              })}
            </div>

            {activeChallenge && (
              <div className="max-w-xl flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-amber-500/15 border border-amber-400/50 text-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Swords className="w-4 h-4 text-amber-300 shrink-0" />
                  <div className="min-w-0">
                    <div className="font-bold text-amber-200 truncate">
                      {activeChallenge.challengerName
                        ? `${activeChallenge.challengerName}'s Challenge (+250 CR Bonus)`
                        : 'Friend Challenge Active (+250 CR Bonus)'}
                    </div>
                    <div className="text-amber-100/90 truncate">
                      {describeChallenge(activeChallenge)}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClearChallenge}
                  aria-label="Clear active challenge"
                  className="w-7 h-7 rounded-lg flex items-center justify-center text-amber-200 hover:bg-white/10 shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            <div className="space-y-2.5">
              <div className="flex items-center gap-2.5 text-xs font-medium text-orange-400 tracking-wide">
                <span>Nexora Games Original</span>
                <span aria-hidden="true">·</span>
                <span>
                  {selectedGame === 'highway-rush'
                    ? '4-Lane Urban Expressway'
                    : selectedGame === 'drift-king'
                      ? 'Nexora Drift Touge'
                      : selectedGame === 'scenic-drive'
                        ? `Endless ${scenicBiome.charAt(0).toUpperCase() + scenicBiome.slice(1)} Highway`
                        : activeTrackConfig.name}
                </span>
              </div>

              <h1
                className="font-display font-bold text-4xl sm:text-5xl lg:text-[3.85rem] text-white tracking-tight leading-[1.02]"
                style={{ textWrap: 'balance' }}
              >
                {activeGameMeta.headline}
              </h1>

              <p className="text-lg sm:text-xl font-semibold text-orange-400 tracking-wide">
                {activeGameMeta.tagline}
              </p>

              <p className="max-w-xl text-sm sm:text-base text-slate-300 leading-relaxed">
                {activeGameMeta.description}
              </p>
            </div>

            {webglError && (
              <div className="flex items-start gap-3 p-4 rounded-xl bg-red-950/85 border border-red-500/50 text-sm text-red-100 max-w-xl">
                <ShieldAlert className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold">3D WebGL Unavailable</div>
                  <div className="text-red-200/90 mt-0.5">
                    {webglError} Enable hardware acceleration or try a modern browser to launch the 3D engine.
                  </div>
                </div>
              </div>
            )}

            {/* Mode Selector (Street Racer) or Quick Briefing (Highway Rush / Drift King) */}
            <div className="space-y-3 max-w-xl">
              {selectedGame === 'street-racer' ? (
                <>
                  <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    Select Race Mode
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {MODE_OPTIONS.map((m) => {
                      const active = selectedMode === m.id;
                      const isDaily = m.id === 'daily-challenge';
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => onSelectMode(m.id)}
                          className={`text-left px-4 py-3 rounded-xl border transition-colors cursor-pointer ${
                            active
                              ? 'bg-orange-600/20 border-orange-500 text-white'
                              : 'bg-[#11151E]/90 border-white/12 text-slate-300 hover:border-white/25 hover:text-white'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display font-bold text-sm sm:text-base whitespace-nowrap">
                              {m.title}
                            </span>
                            {isDaily && (
                              <span className="font-mono-tabular text-[11px] font-semibold text-orange-400">
                                {dailyChallenge.completedCount}/{dailyChallenge.tasks.length}
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-400 mt-0.5">
                            {isDaily
                              ? `${dailyChallenge.layoutName} · ${dailyChallenge.layoutLengthKm}`
                              : m.subtitle}
                          </div>
                        </button>
                      );
                    })}
                    </div>
                  </>
              ) : (
                <div className="grid grid-cols-3 gap-2.5">
                  {selectedGame === 'highway-rush' ? (
                    <>
                      <div className="bg-[#11151E]/90 border border-white/12 rounded-xl p-3">
                        <div className="text-[11px] text-slate-400">Near Misses</div>
                        <div className="font-display font-bold text-sm text-white mt-0.5">
                          +250 × Combo
                        </div>
                      </div>
                      <div className="bg-[#11151E]/90 border border-white/12 rounded-xl p-3">
                        <div className="text-[11px] text-slate-400">Max Multiplier</div>
                        <div className="font-display font-bold text-sm text-orange-400 mt-0.5">
                          Up to 10x
                        </div>
                      </div>
                      <div className="bg-[#11151E]/90 border border-white/12 rounded-xl p-3">
                        <div className="text-[11px] text-slate-400">Rule</div>
                        <div className="font-display font-bold text-sm text-white mt-0.5">
                          1 Crash Ends Run
                        </div>
                      </div>
                    </>
                  ) : selectedGame === 'scenic-drive' ? (
                    <div className="col-span-3 space-y-2.5">
                      <div className="grid grid-cols-3 gap-2">
                        {(
                          [
                            { id: 'alpine', label: 'Alpine Peaks', sub: 'Pine Valleys' },
                            { id: 'canyon', label: 'Red Canyon', sub: 'Desert Mesas' },
                            { id: 'coast', label: 'Pacific Coast', sub: 'Ocean Cliffs' },
                          ] as Array<{ id: ScenicBiome; label: string; sub: string }>
                        ).map((b) => {
                          const active = scenicBiome === b.id;
                          return (
                            <button
                              key={b.id}
                              type="button"
                              onClick={() => onSelectScenicBiome(b.id)}
                              className={`text-left px-3 py-2.5 rounded-xl border transition-colors cursor-pointer ${
                                active
                                  ? 'bg-orange-600/20 border-orange-500 text-white'
                                  : 'bg-[#11151E]/90 border-white/12 text-slate-300 hover:border-white/25 hover:text-white'
                              }`}
                            >
                              <div className="flex items-center gap-1.5 font-display font-bold text-xs">
                                <Mountain className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                                <span className="truncate">{b.label}</span>
                              </div>
                              <div className="text-[11px] text-slate-400 mt-0.5 truncate">{b.sub}</div>
                            </button>
                          );
                        })}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs text-slate-400 font-medium inline-flex items-center gap-1">
                          <Sun className="w-3.5 h-3.5 text-amber-400" />
                          Sky:
                        </span>
                        <div className="inline-flex p-1 rounded-lg bg-[#11151E] border border-white/10">
                          {(
                            [
                              { id: 'day', label: 'Daylight' },
                              { id: 'golden', label: 'Golden Hour' },
                              { id: 'night', label: 'Starry Night' },
                            ] as Array<{ id: ScenicTimeOfDay; label: string }>
                          ).map((t) => (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => onSelectScenicTime(t.id)}
                              className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                                scenicTime === t.id
                                  ? 'bg-orange-600 text-white'
                                  : 'text-slate-400 hover:text-white'
                              }`}
                            >
                              {t.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="bg-[#11151E]/90 border border-white/12 rounded-xl p-3">
                        <div className="text-[11px] text-slate-400">Time Limit</div>
                        <div className="font-display font-bold text-sm text-white mt-0.5">
                          90 Seconds
                        </div>
                      </div>
                      <div className="bg-[#11151E]/90 border border-white/12 rounded-xl p-3">
                        <div className="text-[11px] text-slate-400">Apex Gates</div>
                        <div className="font-display font-bold text-sm text-orange-400 mt-0.5">
                          +450 &amp; +1x
                        </div>
                      </div>
                      <div className="bg-[#11151E]/90 border border-white/12 rounded-xl p-3">
                        <div className="text-[11px] text-slate-400">Risk</div>
                        <div className="font-display font-bold text-sm text-white mt-0.5">
                          Walls Wipe Drift
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* Circuit Selector (All 4 3D Tracks playable anytime in Street Racer) */}
              {selectedGame === 'street-racer' && selectedMode !== 'daily-challenge' && (
                <div className="space-y-1.5 pt-0.5">
                  <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    Select Circuit
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {TRACK_LAYOUTS.map((trk) => {
                      const active = selectedTrackLayout === trk.id;
                      return (
                        <button
                          key={trk.id}
                          type="button"
                          onClick={() => onSelectTrackLayout(trk.id)}
                          className={`text-left px-2.5 py-2 rounded-xl border transition-colors cursor-pointer ${
                            active
                              ? 'bg-orange-600/20 border-orange-500 text-white'
                              : 'bg-[#11151E]/90 border-white/12 text-slate-300 hover:border-white/25 hover:text-white'
                          }`}
                        >
                          <div className="font-display font-bold text-xs truncate">
                            {trk.name.replace(/^Nexora /, '')}
                          </div>
                          <div className="text-[10px] text-slate-400 truncate mt-0.5">
                            {trk.lengthKmLabel} · {trk.featureLabel}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* AI Difficulty (Circuit Race) & Livery Picker (All 3 Games) */}
              <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                {selectedGame === 'street-racer' && selectedMode === 'circuit' && (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-400 font-medium">AI Pace:</span>
                    <div className="inline-flex p-1 rounded-lg bg-[#11151E] border border-white/10">
                      {(['easy', 'normal', 'hard'] as Difficulty[]).map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => onSelectDifficulty(d)}
                          className={`px-3 py-1 rounded-md text-xs font-semibold capitalize transition-colors whitespace-nowrap cursor-pointer ${
                            settings.difficulty === d
                              ? 'bg-orange-600 text-white'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {d}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-2.5">
                  <span className="text-xs text-slate-400 font-medium">Car Paint:</span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {CAR_LIVERIES.map((liv) => {
                      const active = settings.liveryId === liv.id;
                      const unlocked =
                        liv.priceCredits === 0 || profile.unlockedLiveries.includes(liv.id);
                      return (
                        <button
                          key={liv.id}
                          type="button"
                          title={unlocked ? liv.name : `${liv.name} (Unlock in Garage)`}
                          aria-label={`Select ${liv.name} paint`}
                          onClick={() => {
                            if (unlocked) {
                              onSelectLivery(liv.id);
                            } else {
                              onOpenGarage();
                            }
                          }}
                          className={`relative w-7 h-7 rounded-lg border-2 flex items-center justify-center transition-transform cursor-pointer ${
                            active
                              ? 'border-white scale-110'
                              : unlocked
                                ? 'border-white/25 hover:scale-105'
                                : 'border-white/15 opacity-70 hover:opacity-100'
                          }`}
                          style={{ backgroundColor: liv.bodyHex }}
                        >
                          {!unlocked && <Lock className="w-3 h-3 text-white drop-shadow" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Active Driver / Garage Status Strip */}
            <div className="max-w-xl bg-[#11151E]/92 border border-white/12 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="font-display font-bold text-sm text-white truncate">
                  {activeCar.name}
                </span>
                <span className="text-xs text-slate-400 truncate">
                  · {driverRank.name}
                </span>
              </div>
              <div className="flex items-center gap-3 font-mono-tabular text-xs">
                <span className="font-bold text-amber-400">
                  {profile.credits.toLocaleString()} CR
                </span>
                <button
                  type="button"
                  onClick={onOpenGarage}
                  className="inline-flex items-center gap-1 text-orange-400 hover:text-orange-300 font-semibold cursor-pointer"
                >
                  <span>Tune &amp; Unlock</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Primary CTA + Quick Action Links */}
            <div className="flex flex-wrap items-center gap-3 pt-0.5">
              <button
                type="button"
                onClick={onStartRace}
                disabled={Boolean(webglError)}
                className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-xl bg-orange-600 hover:bg-orange-500 disabled:opacity-50 text-white font-display font-bold text-base sm:text-lg tracking-wide transition-colors whitespace-nowrap cursor-pointer"
              >
                <Play className="w-5 h-5 fill-current" />
                <span>{primaryCtaLabel}</span>
                <ChevronRight className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={onOpenGarage}
                className="inline-flex items-center gap-2 px-4 py-3.5 rounded-xl bg-[#11151E]/90 border border-amber-500/40 hover:border-amber-400 text-sm font-semibold text-amber-300 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Wrench className="w-4 h-4" />
                <span>Garage &amp; Upgrades</span>
              </button>

              <button
                type="button"
                onClick={onOpenSettings}
                className="inline-flex items-center gap-2 px-4 py-3.5 rounded-xl bg-[#11151E]/90 border border-white/15 hover:border-white/30 text-sm font-semibold text-slate-200 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Sliders className="w-4 h-4 text-orange-400" />
                <span>Settings</span>
              </button>
            </div>
          </div>

          {/* Right: Game-Specific Records & Overview Card */}
          <div className="lg:col-span-5 lg:justify-self-end w-full max-w-md">
            {selectedGame === 'highway-rush' ? (
              <div className="bg-[#0E121B]/92 border border-orange-500/35 rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-semibold text-orange-400">Endless Arcade</div>
                    <div className="font-display font-bold text-lg text-white">
                      Highway Rush Standings
                    </div>
                  </div>
                  <Gauge className="w-5 h-5 text-orange-400" />
                </div>

                <div className="grid grid-cols-3 gap-3 pt-2 border-t border-white/10">
                  <div>
                    <div className="text-xs text-slate-400">Best Score</div>
                    <div className="font-mono-tabular font-bold text-lg text-orange-400 mt-0.5">
                      {records.highwayBestScore.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-400">Furthest Run</div>
                    <div className="font-mono-tabular font-bold text-lg text-white mt-0.5">
                      {records.highwayBestDistanceKm.toFixed(2)} km
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-400">Runs</div>
                    <div className="font-mono-tabular font-bold text-lg text-white mt-0.5">
                      {records.highwayRuns}
                    </div>
                  </div>
                </div>

                <div className="space-y-2 pt-2 border-t border-white/10 text-xs text-slate-300">
                  <div className="flex items-center justify-between bg-[#090B10]/85 border border-white/10 rounded-xl px-3.5 py-2.5">
                    <span>Swoop close past traffic (&gt;105 km/h)</span>
                    <span className="font-mono-tabular font-semibold text-orange-400">Near Miss</span>
                  </div>
                  <div className="flex items-center justify-between bg-[#090B10]/85 border border-white/10 rounded-xl px-3.5 py-2.5">
                    <span>Chain passes within 4 seconds</span>
                    <span className="font-mono-tabular font-semibold text-amber-400">Up to 10x</span>
                  </div>
                </div>
              </div>
            ) : selectedGame === 'scenic-drive' ? (
              <div className="bg-[#0E121B]/92 border border-orange-500/35 rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-semibold text-orange-400">Slow Roads Endless Cruise</div>
                    <div className="font-display font-bold text-lg text-white">
                      Scenic Road Trip Logbook
                    </div>
                  </div>
                  <Compass className="w-5 h-5 text-orange-400" />
                </div>

                <div className="grid grid-cols-3 gap-3 pt-2 border-t border-white/10">
                  <div>
                    <div className="text-xs text-slate-400">Furthest Cruise</div>
                    <div className="font-mono-tabular font-bold text-lg text-orange-400 mt-0.5">
                      {records.scenicBestRunKm.toFixed(2)} km
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-400">Total Driven</div>
                    <div className="font-mono-tabular font-bold text-lg text-white mt-0.5">
                      {records.scenicTotalKm.toFixed(1)} km
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-400">Trips</div>
                    <div className="font-mono-tabular font-bold text-lg text-white mt-0.5">
                      {records.scenicRuns}
                    </div>
                  </div>
                </div>

                <div className="space-y-2 pt-2 border-t border-white/10 text-xs text-slate-300">
                  <div className="flex items-center justify-between bg-[#090B10]/85 border border-white/10 rounded-xl px-3.5 py-2.5">
                    <span>Press K (Cruise) or T (Sky preset) anytime</span>
                    <span className="font-mono-tabular font-semibold text-orange-400">Live Controls</span>
                  </div>
                  <div className="flex items-center justify-between bg-[#090B10]/85 border border-white/10 rounded-xl px-3.5 py-2.5">
                    <span>Bank Credits anytime via top HUD bar</span>
                    <span className="font-mono-tabular font-semibold text-amber-400">+65 CR / km</span>
                  </div>
                </div>
              </div>
            ) : selectedGame === 'drift-king' ? (
              <div className="bg-[#0E121B]/92 border border-orange-500/35 rounded-2xl p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-orange-400">90s Score Attack</div>
                    <div className="font-display font-bold text-lg text-white mt-0.5">
                      Nexora Drift Touge
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5">
                      Wide Hairpins &amp; Glowing Apex Gates
                    </div>
                  </div>

                  <div className="w-24 h-[68px] rounded-lg bg-[#090B10] border border-white/10 p-1 shrink-0">
                    <svg viewBox="0 0 96 68" className="w-full h-full" aria-label="Drift Touge layout">
                      {trackPreviewPathD && (
                        <>
                          <path
                            d={trackPreviewPathD}
                            fill="none"
                            stroke="#334155"
                            strokeWidth="5"
                            strokeLinejoin="round"
                          />
                          <path
                            d={trackPreviewPathD}
                            fill="none"
                            stroke="#F59E0B"
                            strokeWidth="2"
                            strokeLinejoin="round"
                          />
                        </>
                      )}
                    </svg>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3 pt-2 border-t border-white/10">
                  <div>
                    <div className="text-xs text-slate-400">Best Score</div>
                    <div className="font-mono-tabular font-bold text-lg text-orange-400 mt-0.5">
                      {records.driftBestScore.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-400">Peak Chain</div>
                    <div className="font-mono-tabular font-bold text-lg text-white mt-0.5">
                      {records.driftBestCombo > 0 ? `${records.driftBestCombo}x` : '--'}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-400">Sessions</div>
                    <div className="font-mono-tabular font-bold text-lg text-white mt-0.5">
                      {records.driftRuns}
                    </div>
                  </div>
                </div>

                <div className="space-y-2 pt-2 border-t border-white/10 text-xs text-slate-300">
                  <div className="flex items-center justify-between bg-[#090B10]/85 border border-white/10 rounded-xl px-3.5 py-2.5">
                    <span>Tap Space while steering into corners</span>
                    <span className="font-mono-tabular font-semibold text-amber-400">Initiate Slide</span>
                  </div>
                  <div className="flex items-center justify-between bg-[#090B10]/85 border border-white/10 rounded-xl px-3.5 py-2.5">
                    <span>Slide cleanly past orange overhead gates</span>
                    <span className="font-mono-tabular font-semibold text-orange-400">Apex Bonus</span>
                  </div>
                </div>
              </div>
            ) : selectedMode === 'daily-challenge' ? (
              <div className="bg-[#0E121B]/92 border border-orange-500/35 rounded-2xl p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-semibold text-orange-400">
                      <Calendar className="w-3.5 h-3.5" />
                      <span>Daily Challenge · {dailyChallenge.dateKey}</span>
                    </div>
                    <div className="font-display font-bold text-lg text-white mt-0.5">
                      {dailyChallenge.layoutName}
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5">
                      {dailyChallenge.layoutLengthKm} · {dailyChallenge.layoutFeature}
                    </div>
                  </div>

                  <div className="w-24 h-[68px] rounded-lg bg-[#090B10] border border-white/10 p-1 shrink-0">
                    <svg
                      viewBox="0 0 96 68"
                      className="w-full h-full"
                      aria-label={`${dailyChallenge.layoutName} layout`}
                    >
                      {trackPreviewPathD && (
                        <>
                          <path
                            d={trackPreviewPathD}
                            fill="none"
                            stroke="#334155"
                            strokeWidth="5"
                            strokeLinejoin="round"
                          />
                          <path
                            d={trackPreviewPathD}
                            fill="none"
                            stroke="#F97316"
                            strokeWidth="2"
                            strokeLinejoin="round"
                          />
                        </>
                      )}
                    </svg>
                  </div>
                </div>

                <div className="space-y-2 pt-2 border-t border-white/10">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span className="font-semibold uppercase tracking-wider">Today&apos;s Tasks</span>
                    <span className="font-mono-tabular">Resets in {resetCountdown}</span>
                  </div>

                  <div className="space-y-2">
                    {dailyChallenge.tasks.map((task) => (
                      <div
                        key={task.id}
                        className={`flex items-start justify-between gap-3 rounded-xl px-3 py-2.5 border ${
                          task.completed
                            ? 'bg-emerald-950/35 border-emerald-500/40'
                            : 'bg-[#090B10]/85 border-white/10'
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          {task.completed ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                          ) : (
                            <Circle className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                          )}
                          <div>
                            <div
                              className={`text-xs font-semibold ${
                                task.completed ? 'text-emerald-200' : 'text-white'
                              }`}
                            >
                              {task.title}
                            </div>
                            <div className="text-[11px] text-slate-400 mt-0.5">
                              {task.description}
                            </div>
                          </div>
                        </div>

                        <span
                          className={`font-mono-tabular text-xs font-semibold shrink-0 ${
                            task.completed ? 'text-emerald-400' : 'text-orange-400'
                          }`}
                        >
                          {task.completed ? 'Done' : formatRaceTime(task.targetMs)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3 pt-2 border-t border-white/10 text-xs">
                  <div>
                    <div className="text-slate-400">Today Best Lap</div>
                    <div className="font-mono-tabular font-bold text-sm text-white mt-0.5">
                      {formatRaceTime(dailyChallenge.bestLapMs)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">Best 3-Lap</div>
                    <div className="font-mono-tabular font-bold text-sm text-white mt-0.5">
                      {formatRaceTime(dailyChallenge.bestRunMs)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">Daily Streak</div>
                    <div className="font-mono-tabular font-bold text-sm text-orange-400 mt-0.5 inline-flex items-center gap-1">
                      <Flame className="w-3.5 h-3.5" />
                      <span>
                        {dailyChallenge.streakDays}{' '}
                        {dailyChallenge.streakDays === 1 ? 'day' : 'days'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-[#0E121B]/90 border border-white/12 rounded-2xl p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="font-display font-bold text-base text-white">
                      {activeTrackConfig.name}
                    </span>
                    <div className="text-xs text-slate-400 mt-0.5">
                      {activeTrackConfig.lengthKmLabel} · {activeTrackConfig.featureLabel}
                    </div>
                  </div>
                  <div className="w-24 h-[68px] rounded-lg bg-[#090B10] border border-white/10 p-1 shrink-0">
                    <svg
                      viewBox="0 0 96 68"
                      className="w-full h-full"
                      aria-label={`${activeTrackConfig.name} layout`}
                    >
                      {trackPreviewPathD && (
                        <>
                          <path
                            d={trackPreviewPathD}
                            fill="none"
                            stroke="#334155"
                            strokeWidth="5"
                            strokeLinejoin="round"
                          />
                          <path
                            d={trackPreviewPathD}
                            fill="none"
                            stroke="#F97316"
                            strokeWidth="2"
                            strokeLinejoin="round"
                          />
                        </>
                      )}
                    </svg>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 pt-1 border-t border-white/10">
                  <div>
                    <div className="text-xs text-slate-400">Best Lap</div>
                    <div className="font-mono-tabular font-bold text-lg text-white mt-0.5">
                      {formatRaceTime(records.bestLapMs)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-400">
                      {selectedMode === 'free-drive' ? 'Races Finished' : 'Best 3-Lap Time'}
                    </div>
                    <div className="font-mono-tabular font-bold text-lg text-orange-400 mt-0.5">
                      {selectedMode === 'free-drive'
                        ? records.racesCompleted
                        : formatRaceTime(bestRaceTime)}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs text-slate-400 pt-2 border-t border-white/10">
                  <span>Circuit Length · {activeTrackConfig.lengthKmLabel}</span>
                  <span>6 Checkpoints · {activeTrackConfig.featureLabel}</span>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectMode('daily-challenge')}
                  className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[#161B26] hover:bg-[#1D2433] border border-orange-500/25 text-left transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Calendar className="w-4 h-4 text-orange-400 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate">
                        Daily Challenge · {dailyChallenge.layoutName}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {dailyChallenge.completedCount}/{dailyChallenge.tasks.length} tasks cleared ·
                        Resets in {resetCountdown}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-orange-400 shrink-0" />
                </button>
              </div>
            )}
          </div>
        </div>
        </div>

        {/* Crawlable Editorial Game Guide, Garage Overview & FAQ for Search Indexing */}
        <section
          id="game-guide"
          aria-labelledby="guide-heading"
          className="border-t border-white/10 bg-[#090B10]/92 px-5 py-12 sm:px-10"
        >
          <div className="max-w-[1200px] mx-auto space-y-10">
            <div className="max-w-2xl space-y-2">
              <h2 id="guide-heading" className="font-display font-bold text-2xl sm:text-3xl text-white">
                3D Browser Arcade Racing — Play Instantly With Zero Downloads
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                Nexora Games delivers console-grade WebGL driving straight in your browser. Switch
                between closed-loop city racing, high-speed traffic weaving, mountain touge
                drifting, and endless scenic cruising while earning Credits to unlock hypercars and
                performance parts.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              <article className="bg-[#11151E]/90 border border-white/10 rounded-2xl p-5 space-y-2.5">
                <h3 className="font-display font-bold text-lg text-white">
                  Nexora Street Racer
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  Battle 3 competitive AI street rivals across elevated overpasses and illuminated
                  city underpasses in 3-lap Circuit Races, chase your live Hologram Ghost in Time
                  Trial, or clear rotating Daily Challenge circuits to build your streak.
                </p>
                <a
                  href="/street-racer/"
                  onClick={(e) => {
                    e.preventDefault();
                    onSelectGame('street-racer');
                    document.getElementById('game-select')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="inline-block text-xs font-semibold text-orange-400 hover:text-orange-300"
                >
                  Launch Street Racer →
                </a>
              </article>

              <article className="bg-[#11151E]/90 border border-white/10 rounded-2xl p-5 space-y-2.5">
                <h3 className="font-display font-bold text-lg text-white">
                  Nexora Highway Rush
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  Push past 280 km/h on a rainy 4-lane expressway packed with sedans, SUVs, vans,
                  and heavy box trucks. Thread razor-thin near misses up to a 10x multiplier, or
                  cross into oncoming lanes for double points and rapid Nitrous recharge.
                </p>
                <a
                  href="/highway-rush/"
                  onClick={(e) => {
                    e.preventDefault();
                    onSelectGame('highway-rush');
                    document.getElementById('game-select')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="inline-block text-xs font-semibold text-orange-400 hover:text-orange-300"
                >
                  Launch Highway Rush →
                </a>
              </article>

              <article className="bg-[#11151E]/90 border border-white/10 rounded-2xl p-5 space-y-2.5">
                <h3 className="font-display font-bold text-lg text-white">
                  Nexora Drift King
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  Throw your car sideways down sweeping touge hairpins in a 90-second score attack.
                  Chain smooth slides through glowing orange apex clipping gates to raise your
                  multiplier while keeping clear of the barriers.
                </p>
                <a
                  href="/drift-king/"
                  onClick={(e) => {
                    e.preventDefault();
                    onSelectGame('drift-king');
                    document.getElementById('game-select')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="inline-block text-xs font-semibold text-orange-400 hover:text-orange-300"
                >
                  Launch Drift King →
                </a>
              </article>

              <article className="bg-[#11151E]/90 border border-white/10 rounded-2xl p-5 space-y-2.5">
                <h3 className="font-display font-bold text-lg text-white">
                  Nexora Slow Roads
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  Drive endlessly across olive-meadow Alpine hills, rocky cut-banks, realistic pine
                  and oak forests, Red Canyon mesas, and Pacific Coast cliffs. Swap Daylight, Golden
                  Hour, and Starry Night skies live, toggle Cruise Control, or roam off-road.
                </p>
                <a
                  href="/scenic-drive/"
                  onClick={(e) => {
                    e.preventDefault();
                    onSelectGame('scenic-drive');
                    document.getElementById('game-select')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="inline-block text-xs font-semibold text-orange-400 hover:text-orange-300"
                >
                  Launch Slow Roads →
                </a>
              </article>
            </div>

            <div className="bg-[#11151E]/85 border border-white/10 rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display font-bold text-lg text-white">
                  All 4 Playable 3D Racing Circuits
                </h3>
                <a
                  href="/circuits/"
                  onClick={(e) => {
                    e.preventDefault();
                    onOpenCircuits();
                  }}
                  className="text-xs font-semibold text-orange-400 hover:text-orange-300"
                >
                  Full Track Guide →
                </a>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                {TRACK_LAYOUTS.map((trk) => (
                  <div key={trk.id} className="bg-[#090B10]/85 border border-white/10 rounded-xl p-3 space-y-1">
                    <div className="font-semibold text-white">{trk.name}</div>
                    <div className="text-orange-400 font-mono-tabular">
                      {trk.lengthKmLabel} · {trk.featureLabel}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <article className="bg-[#11151E]/85 border border-white/10 rounded-2xl p-5 space-y-3">
                <h3 className="font-display font-bold text-lg text-white">
                  Garage Fleet, Tuning &amp; Pro Driving Tips
                </h3>
                <ul className="space-y-2 text-xs sm:text-sm text-slate-300 leading-relaxed">
                  <li>
                    <strong className="text-white">4 Distinct 3D Machines:</strong> Start in the
                    agile Nexora GT3-R and unlock the Vortex Drift RS, Spectre V10 Twin-Turbo, and
                    Phantom Apex Prototype with Engine, Tire, Gearbox, and Nitro upgrades in the{' '}
                    <a
                      href="/garage/"
                      onClick={(e) => {
                        e.preventDefault();
                        onOpenGarage();
                      }}
                      className="text-orange-400 underline"
                    >
                      3D Garage
                    </a>
                    .
                  </li>
                  <li>
                    <strong className="text-white">Perfect Countdown Launch:</strong> Hold throttle
                    in the green RPM window before lights out for an immediate launch surge and
                    bonus Credits.
                  </li>
                  <li>
                    <strong className="text-white">5 Camera Perspectives &amp; Replays:</strong>{' '}
                    Press <kbd className="px-1.5 py-0.5 rounded bg-white/10 text-white">C</kbd> on
                    track to swap between Chase, Close, Far, Bonnet, and Bumper cameras, and review
                    your runs in multi-angle Race Replay.
                  </li>
                </ul>
              </article>

              <article id="faq" className="bg-[#11151E]/85 border border-white/10 rounded-2xl p-5 space-y-3">
                <h3 className="font-display font-bold text-lg text-white">
                  Frequently Asked Questions
                </h3>
                <dl className="space-y-2.5 text-xs sm:text-sm">
                  <div>
                    <dt className="font-semibold text-white">
                      Can I play Nexora Rush &amp; Slow Roads on both PC and mobile?
                    </dt>
                    <dd className="text-slate-300 mt-0.5">
                      Yes. Desktop players use WASD/Arrows, Space (drift), Shift/N (Nitrous), plus
                      K (Cruise) and T (Sky) in Slow Roads, while phones and tablets automatically
                      receive responsive touch pedals.
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-white">
                      Is my car progression and lap record data saved?
                    </dt>
                    <dd className="text-slate-300 mt-0.5">
                      All Credits, unlocked vehicles, upgrades, Daily Challenge streaks, and best lap
                      times are saved automatically in your browser.
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-white">
                      How do Challenge a Friend links work?
                    </dt>
                    <dd className="text-slate-300 mt-0.5">
                      Copy your Challenge Link from any finish screen and send it to friends—beating
                      a shared target awards a +250 CR bonus with no account needed.
                    </dd>
                  </div>
                </dl>
              </article>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer with Policy & Navigation Links */}
      <footer className="relative z-10 flex flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-10 border-t border-white/10 bg-[#090B10]/90 text-xs text-slate-400">
        <span>© {new Date().getFullYear()} Nexora Games · Free 3D Browser Racing Arcade</span>
        <div className="flex flex-wrap items-center gap-4 text-slate-300">
          <a
            href="/circuits/"
            onClick={(e) => {
              e.preventDefault();
              onOpenCircuits();
            }}
            className="hover:text-white transition-colors"
          >
            Circuits
          </a>
          <a
            href="/garage/"
            onClick={(e) => {
              e.preventDefault();
              onOpenGarage();
            }}
            className="md:hidden text-amber-400 font-semibold"
          >
            Garage
          </a>
          <a
            href="/how-to-play/"
            onClick={(e) => {
              e.preventDefault();
              onOpenHowToPlay();
            }}
            className="hover:text-white transition-colors"
          >
            Controls
          </a>
          <a
            href="/privacy/"
            onClick={(e) => {
              e.preventDefault();
              onOpenPrivacy();
            }}
            className="hover:text-white transition-colors"
          >
            Privacy Policy
          </a>
          <a
            href="/terms/"
            onClick={(e) => {
              e.preventDefault();
              onOpenTerms();
            }}
            className="hover:text-white transition-colors"
          >
            Terms of Use
          </a>
          <a
            href="/contact/"
            onClick={(e) => {
              e.preventDefault();
              onOpenContact();
            }}
            className="text-orange-400 hover:text-orange-300 font-semibold transition-colors"
          >
            Contact Us
          </a>
          <a
            href="/about/"
            onClick={(e) => {
              e.preventDefault();
              onOpenAbout();
            }}
            className="hover:text-white transition-colors"
          >
            About Nexora Games
          </a>
        </div>
      </footer>
    </div>
  );
};

