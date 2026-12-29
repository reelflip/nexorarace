import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LandingOverlay } from './components/LandingOverlay';
import type { RaceAudioEngine } from './game/audio';
import {
  ActiveChallenge,
  evaluateChallengeOutcome,
  formatChallengeTarget,
  parseChallengeFromSearch,
} from './game/challengeLinks';
import { getDailyChallengeSnapshot, getTodayDateKey } from './game/dailyChallenge';
import type { NexoraRaceEngine } from './game/engine';
import { awardChallengeVictoryBonus, loadPlayerProfile } from './game/progression';
import { loadRecords, loadSettings, saveSettings } from './game/storage';

const GarageModal = lazy(() =>
  import('./components/GarageModal').then((m) => ({ default: m.GarageModal })),
);
const ContactModal = lazy(() =>
  import('./components/ContactModal').then((m) => ({ default: m.ContactModal })),
);
const PauseModal = lazy(() =>
  import('./components/PauseModal').then((m) => ({ default: m.PauseModal })),
);
const RaceHud = lazy(() =>
  import('./components/RaceHud').then((m) => ({ default: m.RaceHud })),
);
const ReplayOverlay = lazy(() =>
  import('./components/ReplayOverlay').then((m) => ({ default: m.ReplayOverlay })),
);
const ResultsModal = lazy(() =>
  import('./components/ResultsModal').then((m) => ({ default: m.ResultsModal })),
);
const SettingsModal = lazy(() =>
  import('./components/SettingsModal').then((m) => ({ default: m.SettingsModal })),
);
const CircuitsModal = lazy(() =>
  import('./components/InfoModals').then((m) => ({ default: m.CircuitsModal })),
);
const HowToPlayModal = lazy(() =>
  import('./components/InfoModals').then((m) => ({ default: m.HowToPlayModal })),
);
const AboutModal = lazy(() =>
  import('./components/InfoModals').then((m) => ({ default: m.AboutModal })),
);
const PrivacyPolicyModal = lazy(() =>
  import('./components/InfoModals').then((m) => ({ default: m.PrivacyPolicyModal })),
);
const TermsModal = lazy(() =>
  import('./components/InfoModals').then((m) => ({ default: m.TermsModal })),
);
import {
  BestRecords,
  CameraPreset,
  DailyChallengeSnapshot,
  Difficulty,
  GameMode,
  GamePhase,
  GameSettings,
  GameTitle,
  HudTelemetry,
  InputState,
  PlayerProfile,
  RaceResult,
  ReplayCameraMode,
  ReplayStatus,
  ScenicBiome,
  ScenicTimeOfDay,
  TrackLayoutId,
} from './game/types';

const INITIAL_TELEMETRY: HudTelemetry = {
  gameTitle: 'street-racer',
  speedKmh: 0,
  rpmRatio: 0.14,
  gear: 'N',
  lap: 1,
  totalLaps: 3,
  checkpointIndex: 1,
  totalCheckpoints: 6,
  raceTimeMs: 0,
  currentLapTimeMs: 0,
  bestLapTimeMs: null,
  position: 1,
  totalRacers: 4,
  countdownValue: 3,
  wrongWay: false,
  drifting: false,
  bannerText: null,
  markers: [],
  nitroRatio: 1,
  nitroActive: false,
  slipstreamActive: false,
};

const SEO_BY_GAME: Record<GameTitle, { title: string; description: string }> = {
  'street-racer': {
    title: 'Nexora Rush – Free 3D Browser Street Racing Game',
    description:
      'Play Nexora Rush free in your browser. Race 3D city circuits, weave traffic in Highway Rush, slide Drift King touge hairpins, and cruise endless 3D Slow Roads.',
  },
  'highway-rush': {
    title: 'Nexora Highway Rush – Free 3D Traffic Weaving Game',
    description:
      'Weave four lanes of expressway traffic at 280+ km/h in Nexora Highway Rush. Chain near-miss combos up to 10x free in your browser with no downloads.',
  },
  'drift-king': {
    title: 'Nexora Drift King – Free 3D Touge Drift Game',
    description:
      'Slide a 3D GT3 machine down neon mountain hairpins in Nexora Drift King. Clip glowing apex gates in a 90-second drift attack free in your browser.',
  },
  'scenic-drive': {
    title: 'Nexora Slow Roads – Endless 3D Scenic Driving Game',
    description:
      'Drive endless 3D mountain hills, pine and oak valleys, Red Canyon mesas, and Pacific Coast cliffs in Nexora Slow Roads with live sky presets and Cruise Control.',
  },
};

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

function trackAnalyticsEvent(eventName: string, params: Record<string, string>) {
  if (typeof window !== 'undefined' && typeof window.gtag === 'function') {
    window.gtag('event', eventName, params);
  }
}

function getInitialChallengeFromUrl(): ActiveChallenge | null {
  if (typeof window === 'undefined') return null;
  return parseChallengeFromSearch(window.location.search);
}

function getNormalizedPathSlug(): string {
  if (typeof window === 'undefined') return '';
  return window.location.pathname.replace(/^\/+|\/+$/g, '').toLowerCase();
}

function getInitialGameFromUrl(): GameTitle {
  if (typeof window === 'undefined') return 'street-racer';
  const ch = getInitialChallengeFromUrl();
  if (ch) return ch.gameTitle;
  const slug = getNormalizedPathSlug();
  if (
    slug === 'highway-rush' ||
    slug === 'drift-king' ||
    slug === 'street-racer' ||
    slug === 'scenic-drive'
  ) {
    return slug;
  }
  const param = new URLSearchParams(window.location.search).get('game');
  if (
    param === 'highway-rush' ||
    param === 'drift-king' ||
    param === 'street-racer' ||
    param === 'scenic-drive'
  ) {
    return param;
  }
  return 'street-racer';
}

function getInitialModeFromUrl(): GameMode {
  if (typeof window === 'undefined') return 'circuit';
  const ch = getInitialChallengeFromUrl();
  if (ch) return ch.mode;
  const mode = new URLSearchParams(window.location.search).get('mode');
  if (
    mode === 'circuit' ||
    mode === 'time-trial' ||
    mode === 'daily-challenge' ||
    mode === 'free-drive'
  ) {
    return mode;
  }
  return 'circuit';
}

function getInitialTrackFromUrl(): TrackLayoutId {
  if (typeof window === 'undefined') return 'metro-loop';
  const ch = getInitialChallengeFromUrl();
  if (ch) return ch.trackLayout;
  const track = new URLSearchParams(window.location.search).get('track');
  if (
    track === 'metro-loop' ||
    track === 'harbor-sprint' ||
    track === 'apex-switchback' ||
    track === 'drift-touge'
  ) {
    return track;
  }
  return 'metro-loop';
}

function getInitialModalFromUrl():
  | 'none'
  | 'circuits'
  | 'garage'
  | 'settings'
  | 'howto'
  | 'about'
  | 'privacy'
  | 'terms'
  | 'contact' {
  if (typeof window === 'undefined') return 'none';
  const slug = getNormalizedPathSlug();
  if (slug === 'circuits') return 'circuits';
  if (slug === 'contact') return 'contact';
  if (slug === 'privacy') return 'privacy';
  if (slug === 'terms') return 'terms';
  if (slug === 'about') return 'about';
  if (slug === 'how-to-play') return 'howto';
  if (slug === 'garage') return 'garage';
  const page = new URLSearchParams(window.location.search).get('page');
  if (page === 'circuits') return 'circuits';
  if (page === 'contact') return 'contact';
  if (page === 'privacy') return 'privacy';
  if (page === 'terms') return 'terms';
  if (page === 'about') return 'about';
  if (page === 'how-to-play') return 'howto';
  if (page === 'garage') return 'garage';
  return 'none';
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<NexoraRaceEngine | null>(null);
  const audioRef = useRef<RaceAudioEngine | null>(null);

  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [records, setRecords] = useState<BestRecords>(() => loadRecords());
  const [profile, setProfile] = useState<PlayerProfile>(() => loadPlayerProfile());
  const [dailyChallenge, setDailyChallenge] = useState<DailyChallengeSnapshot>(() =>
    getDailyChallengeSnapshot(),
  );
  const [activeChallenge, setActiveChallenge] = useState<ActiveChallenge | null>(() =>
    getInitialChallengeFromUrl(),
  );
  const [challengeOutcome, setChallengeOutcome] = useState<{
    won: boolean;
    deltaText: string;
    bonusCredits: number;
  } | null>(null);
  const [selectedGame, setSelectedGame] = useState<GameTitle>(() => getInitialGameFromUrl());
  const [selectedMode, setSelectedMode] = useState<GameMode>(() => getInitialModeFromUrl());
  const [selectedTrackLayout, setSelectedTrackLayout] = useState<TrackLayoutId>(() =>
    getInitialTrackFromUrl(),
  );
  const [scenicBiome, setScenicBiome] = useState<ScenicBiome>('alpine');
  const [scenicTime, setScenicTime] = useState<ScenicTimeOfDay>('day');
  const [phase, setPhase] = useState<GamePhase>('menu');
  const [telemetry, setTelemetry] = useState<HudTelemetry>(INITIAL_TELEMETRY);
  const [raceResult, setRaceResult] = useState<RaceResult | null>(null);
  const [replayStatus, setReplayStatus] = useState<ReplayStatus | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [minimapPath, setMinimapPath] = useState<{
    points: Array<{ x: number; z: number }>;
    bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  }>({ points: [], bounds: { minX: -150, maxX: 170, minZ: -140, maxZ: 155 } });

  const [activeModal, setActiveModal] = useState<
    'none' | 'circuits' | 'garage' | 'settings' | 'howto' | 'about' | 'privacy' | 'terms' | 'contact'
  >(() => getInitialModalFromUrl());
  const [isTouchDevice, setIsTouchDevice] = useState(false);

  const activeChallengeRef = useRef<ActiveChallenge | null>(activeChallenge);
  useEffect(() => {
    activeChallengeRef.current = activeChallenge;
  }, [activeChallenge]);

  // Track touch capability for Auto touch controls
  useEffect(() => {
    const checkTouch = () => {
      const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
      const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
      setIsTouchDevice(coarse || hasTouch);
    };
    checkTouch();
    window.addEventListener('resize', checkTouch);
    return () => window.removeEventListener('resize', checkTouch);
  }, []);

  const showTouchControls = useMemo(() => {
    if (settings.touchControls === 'on') return true;
    if (settings.touchControls === 'off') return false;
    return isTouchDevice;
  }, [settings.touchControls, isTouchDevice]);

  // Dynamically import & initialize Three.js Race Engine after initial paint so LCP/TTI stay fast
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let cancelled = false;

    const bootEngine = async () => {
      try {
        const [{ NexoraRaceEngine: EngineCtor }, { RaceAudioEngine: AudioCtor }] = await Promise.all([
          import('./game/engine'),
          import('./game/audio'),
        ]);
        if (cancelled) return;

        const audio = new AudioCtor();
        audio.setSettings(settings.soundEnabled, settings.volume);
        audioRef.current = audio;

        const engine = new EngineCtor(container, settings, audio, {
          onPhaseChange: (nextPhase) => {
            setPhase(nextPhase);
          },
          onTelemetry: (nextTelemetry) => {
            setTelemetry(nextTelemetry);
          },
          onRaceFinished: (result) => {
            const outcome = evaluateChallengeOutcome(activeChallengeRef.current, result);
            if (outcome) {
              if (outcome.won) {
                const awarded = awardChallengeVictoryBonus();
                setProfile(awarded.profile);
                setChallengeOutcome({
                  won: true,
                  deltaText: outcome.deltaText,
                  bonusCredits: awarded.bonusCredits,
                });
              } else {
                setChallengeOutcome({
                  won: false,
                  deltaText: outcome.deltaText,
                  bonusCredits: 0,
                });
                setProfile(loadPlayerProfile());
              }
            } else {
              setChallengeOutcome(null);
              setProfile(loadPlayerProfile());
            }
            setRaceResult(result);
            setRecords(loadRecords());
            setDailyChallenge(getDailyChallengeSnapshot());
          },
          onReplayStatus: (status) => {
            setReplayStatus(status);
          },
          onWebglError: (msg) => {
            setWebglError(msg);
          },
        });

        engineRef.current = engine;
        if (selectedGame !== 'street-racer') {
          const initialLayout = selectedGame === 'drift-king' ? 'drift-touge' : selectedTrackLayout;
          engine.setGameTitle(selectedGame, initialLayout);
        } else if (selectedTrackLayout !== 'metro-loop') {
          engine.setTrackLayout(selectedTrackLayout);
        }
        setMinimapPath(engine.getMinimapInfo());
      } catch {
        if (!cancelled) {
          setWebglError('Failed to load the 3D engine.');
        }
      }
    };

    void bootEngine();

    return () => {
      cancelled = true;
      engineRef.current?.dispose();
      audioRef.current?.dispose();
      engineRef.current = null;
      audioRef.current = null;
    };
    // Mount WebGL canvas strictly once; settings updates flow via updateSettings()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Push settings & profile updates cleanly to engine & persistence
  const handleUpdateSettings = useCallback((next: GameSettings) => {
    setSettings(next);
    saveSettings(next);
    engineRef.current?.updateSettings(next);
  }, []);

  const handleUpdateProfile = useCallback((next: PlayerProfile) => {
    setProfile(next);
    engineRef.current?.syncProfile(next);
  }, []);

  useEffect(() => {
    engineRef.current?.setGaragePreview(activeModal === 'garage');
  }, [activeModal]);

  // Keep SEO title, meta description, canonical, and OpenGraph tags synced dynamically
  useEffect(() => {
    const pageMap: Partial<
      Record<typeof activeModal, { slug: string; title: string; description: string }>
    > = {
      circuits: {
        slug: 'circuits',
        title: '3D Race Circuits & Track Guide – Nexora Rush',
        description:
          'Explore all 4 Nexora Rush 3D tracks—Metro Loop, Harbor Skyline GP, Apex Switchback, and Drift Touge—with corner guides and lap tips.',
      },
      contact: {
        slug: 'contact',
        title: 'Contact Nexora Games – Feedback & Advertising',
        description:
          'Reach the Nexora Rush team for gameplay feedback, bug reports, sponsorship inquiries, or browser game advertising opportunities.',
      },
      privacy: {
        slug: 'privacy',
        title: 'Privacy Policy – Nexora Rush & Nexora Games',
        description:
          'Read how Nexora Rush handles local browser storage for your cars, credits, and lap records, plus analytics and ad disclosures.',
      },
      terms: {
        slug: 'terms',
        title: 'Terms of Use – Nexora Rush Browser Racing',
        description:
          'Review the terms of use, fair play rules, and free browser arcade access guidelines for Nexora Rush and Nexora Games.',
      },
      about: {
        slug: 'about',
        title: 'About Nexora Games – 3D Browser Racing Studio',
        description:
          'Learn about Nexora Games, building instant-load 3D WebGL street racing experiences for desktop, tablet, and mobile browsers.',
      },
      howto: {
        slug: 'how-to-play',
        title: 'Controls & Pro Driving Tips – Nexora Rush',
        description:
          'Master desktop WASD and mobile touch driving controls, countdown perfect launches, slipstream drafting, and 5 camera views in Nexora Rush.',
      },
      garage: {
        slug: 'garage',
        title: '3D Garage, Supercars & Tuning – Nexora Rush',
        description:
          'Compare Nexora GT3-R, Vortex Drift RS, Spectre V10, and Phantom Apex Prototype cars plus Stage 1–3 Engine, Tire, Gearbox, and Nitro upgrades.',
      },
    };

    const activePageSeo = pageMap[activeModal];
    const seo = activePageSeo ?? SEO_BY_GAME[selectedGame];
    document.title = seo.title;

    const origin = window.location.origin;
    const currentSlug = getNormalizedPathSlug();
    const canonicalUrl = activePageSeo
      ? `${origin}/${activePageSeo.slug}/`
      : selectedGame === 'street-racer'
        ? selectedMode === 'circuit'
          ? currentSlug === 'street-racer'
            ? `${origin}/street-racer/`
            : `${origin}/`
          : `${origin}/?game=street-racer&mode=${selectedMode}`
        : `${origin}/${selectedGame}/`;
    const coverUrl = `${origin}/og-cover.jpg`;

    if (!activeChallenge && window.location.href !== canonicalUrl) {
      window.history.replaceState(null, '', canonicalUrl);
    }

    const setMeta = (attr: 'name' | 'property', key: string, value: string) => {
      const el = document.querySelector(`meta[${attr}="${key}"]`);
      if (el) el.setAttribute('content', value);
    };

    let canonicalLink = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonicalLink) {
      canonicalLink = document.createElement('link');
      canonicalLink.setAttribute('rel', 'canonical');
      document.head.appendChild(canonicalLink);
    }
    canonicalLink.setAttribute('href', canonicalUrl);

    setMeta('name', 'description', seo.description);
    setMeta('property', 'og:title', seo.title);
    setMeta('property', 'og:description', seo.description);
    setMeta('property', 'og:url', canonicalUrl);
    setMeta('property', 'og:image', coverUrl);
    setMeta('name', 'twitter:title', seo.title);
    setMeta('name', 'twitter:description', seo.description);
    setMeta('name', 'twitter:image', coverUrl);

    trackAnalyticsEvent('page_view', {
      page_title: seo.title,
      page_location: canonicalUrl,
      game_title: activePageSeo ? activePageSeo.slug : selectedGame,
    });
  }, [selectedGame, selectedMode, activeModal, activeChallenge]);

  // Refresh Daily Challenge automatically across local midnight while on menu
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (phase !== 'menu') return;
      const currentKey = getTodayDateKey();
      if (currentKey !== dailyChallenge.dateKey) {
        const refreshed = getDailyChallengeSnapshot();
        setDailyChallenge(refreshed);
        if (selectedMode === 'daily-challenge' && engineRef.current) {
          engineRef.current.setTrackLayout(refreshed.layoutId);
          setMinimapPath(engineRef.current.getMinimapInfo());
        }
      }
    }, 15000);
    return () => window.clearInterval(timer);
  }, [phase, dailyChallenge.dateKey, selectedMode]);

  // Start / Restart / Pause / Resume handlers
  const handleStartRace = useCallback(() => {
    (document.activeElement as HTMLElement | null)?.blur?.();
    window.focus();
    audioRef.current?.playUiClick();
    setRaceResult(null);
    setChallengeOutcome(null);
    setActiveModal('none');
    const latestDaily = getDailyChallengeSnapshot();
    setDailyChallenge(latestDaily);
    const targetLayout =
      selectedGame === 'drift-king'
        ? 'drift-touge'
        : selectedMode === 'daily-challenge'
          ? latestDaily.layoutId
          : selectedTrackLayout;
    engineRef.current?.startRace(selectedMode, settings.difficulty, targetLayout, selectedGame);
    trackAnalyticsEvent('race_start', {
      game_title: selectedGame,
      game_mode: selectedMode,
      track_layout: targetLayout,
    });
    if (engineRef.current) {
      setMinimapPath(engineRef.current.getMinimapInfo());
    }
  }, [selectedGame, selectedMode, selectedTrackLayout, settings.difficulty]);

  const handlePause = useCallback(() => {
    (document.activeElement as HTMLElement | null)?.blur?.();
    audioRef.current?.playUiClick();
    engineRef.current?.pauseRace();
  }, []);

  const handleResume = useCallback(() => {
    (document.activeElement as HTMLElement | null)?.blur?.();
    window.focus();
    audioRef.current?.playUiClick();
    setActiveModal('none');
    engineRef.current?.resumeRace();
  }, []);

  const handleReturnToMenu = useCallback(() => {
    audioRef.current?.playUiClick();
    setRaceResult(null);
    setChallengeOutcome(null);
    setActiveModal('none');
    setRecords(loadRecords());
    const latestDaily = getDailyChallengeSnapshot();
    setDailyChallenge(latestDaily);
    const previewLayout =
      selectedGame === 'drift-king'
        ? 'drift-touge'
        : selectedMode === 'daily-challenge'
          ? latestDaily.layoutId
          : selectedTrackLayout;
    engineRef.current?.returnToMenu(previewLayout, selectedGame);
    if (engineRef.current) {
      setMinimapPath(engineRef.current.getMinimapInfo());
    }
  }, [selectedGame, selectedMode, selectedTrackLayout]);

  const handleToggleSound = useCallback(() => {
    (document.activeElement as HTMLElement | null)?.blur?.();
    const next = { ...settings, soundEnabled: !settings.soundEnabled };
    handleUpdateSettings(next);
  }, [settings, handleUpdateSettings]);

  const handleCycleCamera = useCallback(() => {
    (document.activeElement as HTMLElement | null)?.blur?.();
    audioRef.current?.playUiClick();
    const order: CameraPreset[] = ['chase', 'close', 'far', 'bonnet', 'bumper'];
    const idx = order.indexOf(settings.cameraPreset);
    const nextCam = order[(idx >= 0 ? idx + 1 : 1) % order.length];
    handleUpdateSettings({ ...settings, cameraPreset: nextCam });
  }, [settings, handleUpdateSettings]);

  const handleWatchReplay = useCallback((returnPhase: 'finished' | 'paused') => {
    (document.activeElement as HTMLElement | null)?.blur?.();
    audioRef.current?.playUiClick();
    audioRef.current?.unlock();
    engineRef.current?.startReplay(returnPhase);
  }, []);

  const handleToggleReplayPlay = useCallback(() => {
    if (!replayStatus) return;
    audioRef.current?.playUiClick();
    engineRef.current?.setReplayPlaying(!replayStatus.playing);
  }, [replayStatus]);

  const handleSeekReplay = useCallback((timeMs: number) => {
    engineRef.current?.seekReplay(timeMs);
  }, []);

  const handleSetReplaySpeed = useCallback((speed: number) => {
    audioRef.current?.playUiClick();
    engineRef.current?.setReplaySpeed(speed);
  }, []);

  const handleSetReplayCamera = useCallback((cam: ReplayCameraMode) => {
    audioRef.current?.playUiClick();
    engineRef.current?.setReplayCameraMode(cam);
  }, []);

  const handleExitReplay = useCallback(() => {
    audioRef.current?.playUiClick();
    engineRef.current?.exitReplay();
  }, []);

  const handleTouchInput = useCallback((patch: Partial<InputState>) => {
    audioRef.current?.unlock();
    engineRef.current?.setInput(patch);
  }, []);

  const pressedKeysRef = useRef<Set<string>>(new Set());
  const keyboardContextRef = useRef({
    phase,
    activeModal,
    replayStatus,
    handleCycleCamera,
    selectedGame,
    scenicBiome,
    scenicTime,
  });
  keyboardContextRef.current = {
    phase,
    activeModal,
    replayStatus,
    handleCycleCamera,
    selectedGame,
    scenicBiome,
    scenicTime,
  };

  useEffect(() => {
    if (phase === 'menu' || phase === 'paused' || phase === 'finished') {
      pressedKeysRef.current.clear();
    }
  }, [phase]);

  // Keyboard Controls (WASD / Arrows / Space / Escape) — mounted once so held keys survive countdown -> racing
  useEffect(() => {
    const resolveControlToken = (e: KeyboardEvent): string | null => {
      const code = e.code;
      const key = e.key;
      if (code === 'ArrowUp' || key === 'ArrowUp' || key === 'Up') return 'ArrowUp';
      if (code === 'ArrowDown' || key === 'ArrowDown' || key === 'Down') return 'ArrowDown';
      if (code === 'ArrowLeft' || key === 'ArrowLeft' || key === 'Left') return 'ArrowLeft';
      if (code === 'ArrowRight' || key === 'ArrowRight' || key === 'Right') return 'ArrowRight';
      if (code === 'KeyW' || key === 'w' || key === 'W') return 'KeyW';
      if (code === 'KeyS' || key === 's' || key === 'S') return 'KeyS';
      if (code === 'KeyA' || key === 'a' || key === 'A') return 'KeyA';
      if (code === 'KeyD' || key === 'd' || key === 'D') return 'KeyD';
      if (code === 'Space' || key === ' ' || key === 'Spacebar') return 'Space';
      if (code === 'ShiftLeft' || code === 'ShiftRight' || key === 'Shift') return 'Shift';
      if (code === 'KeyN' || key === 'n' || key === 'N') return 'KeyN';
      return null;
    };

    const syncKeys = () => {
      if (!engineRef.current) return;
      const keys = pressedKeysRef.current;
      engineRef.current.setInput({
        accelerate: keys.has('KeyW') || keys.has('ArrowUp'),
        brake: keys.has('KeyS') || keys.has('ArrowDown'),
        steerLeft: keys.has('KeyA') || keys.has('ArrowLeft'),
        steerRight: keys.has('KeyD') || keys.has('ArrowRight'),
        handbrake: keys.has('Space'),
        nitro: keys.has('Shift') || keys.has('KeyN'),
      });
    };

    const isEditableTarget = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isEditableTarget(e.target)) return;
      const ctx = keyboardContextRef.current;

      if (e.code === 'Escape' || e.key === 'Escape') {
        if (ctx.activeModal !== 'none') {
          setActiveModal('none');
          return;
        }
        if (ctx.phase === 'racing' || ctx.phase === 'countdown') {
          engineRef.current?.pauseRace();
        } else if (ctx.phase === 'paused') {
          engineRef.current?.resumeRace();
        } else if (ctx.phase === 'replay') {
          engineRef.current?.exitReplay();
        }
        return;
      }

      if (ctx.phase === 'replay' && (e.code === 'Space' || e.key === ' ')) {
        e.preventDefault();
        if (ctx.replayStatus) {
          engineRef.current?.setReplayPlaying(!ctx.replayStatus.playing);
        }
        return;
      }

      if ((ctx.phase === 'racing' || ctx.phase === 'countdown') && ctx.activeModal === 'none') {
        if ((e.code === 'KeyC' || e.key === 'c' || e.key === 'C') && !e.repeat) {
          ctx.handleCycleCamera();
          return;
        }
        if (ctx.selectedGame === 'scenic-drive' && !e.repeat) {
          if (e.code === 'KeyK' || e.key === 'k' || e.key === 'K') {
            audioRef.current?.playUiClick();
            engineRef.current?.toggleScenicCruise();
            return;
          }
          if (e.code === 'KeyB' || e.key === 'b' || e.key === 'B') {
            audioRef.current?.playUiClick();
            const order: ScenicBiome[] = ['alpine', 'canyon', 'coast'];
            const nextB = order[(order.indexOf(ctx.scenicBiome) + 1) % order.length];
            setScenicBiome(nextB);
            engineRef.current?.setScenicEnvironment(nextB, ctx.scenicTime);
            return;
          }
          if (e.code === 'KeyT' || e.key === 't' || e.key === 'T') {
            audioRef.current?.playUiClick();
            const order: ScenicTimeOfDay[] = ['golden', 'day', 'night'];
            const nextT = order[(order.indexOf(ctx.scenicTime) + 1) % order.length];
            setScenicTime(nextT);
            engineRef.current?.setScenicEnvironment(ctx.scenicBiome, nextT);
            return;
          }
        }

        const token = resolveControlToken(e);
        if (!token) return;

        if (
          token === 'ArrowUp' ||
          token === 'ArrowDown' ||
          token === 'ArrowLeft' ||
          token === 'ArrowRight' ||
          token === 'Space'
        ) {
          e.preventDefault();
          // Ensure a focused HUD button never steals Space/Arrow keystrokes
          const activeEl = document.activeElement;
          if (activeEl instanceof HTMLElement && (activeEl.tagName === 'BUTTON' || activeEl.tagName === 'A')) {
            activeEl.blur();
          }
        }

        audioRef.current?.unlock();
        pressedKeysRef.current.add(token);
        syncKeys();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const token = resolveControlToken(e);
      if (!token) return;
      if (pressedKeysRef.current.delete(token)) {
        syncKeys();
      }
    };

    const onBlur = () => {
      pressedKeysRef.current.clear();
      engineRef.current?.clearInputs();
    };

    const onVisibility = () => {
      const ctx = keyboardContextRef.current;
      if (document.hidden && (ctx.phase === 'racing' || ctx.phase === 'countdown')) {
        pressedKeysRef.current.clear();
        engineRef.current?.pauseRace();
      }
    };

    window.addEventListener('keydown', onKeyDown, { capture: true });
    window.addEventListener('keyup', onKeyUp, { capture: true });
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.removeEventListener('keydown', onKeyDown, { capture: true });
      window.removeEventListener('keyup', onKeyUp, { capture: true });
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#090B10]">
      {/* Dedicated WebGL 3D Canvas Container */}
      <div ref={mountRef} className="fixed inset-0 w-full h-full overflow-hidden" />

      {/* Main Landing Screen */}
      {phase === 'menu' && (
        <LandingOverlay
          selectedGame={selectedGame}
          selectedMode={selectedMode}
          selectedTrackLayout={selectedTrackLayout}
          scenicBiome={scenicBiome}
          scenicTime={scenicTime}
          activeChallenge={activeChallenge}
          settings={settings}
          records={records}
          profile={profile}
          dailyChallenge={dailyChallenge}
          webglError={webglError}
          fallbackImageSrc="/og-cover.jpg"
          onClearChallenge={() => {
            audioRef.current?.playUiClick();
            setActiveChallenge(null);
            setChallengeOutcome(null);
          }}
          onSelectGame={(game: GameTitle) => {
            audioRef.current?.playUiClick();
            setSelectedGame(game);
            const targetLayout =
              game === 'drift-king'
                ? 'drift-touge'
                : selectedMode === 'daily-challenge'
                  ? dailyChallenge.layoutId
                  : selectedTrackLayout;
            if (engineRef.current) {
              engineRef.current.setGameTitle(game, targetLayout);
              setMinimapPath(engineRef.current.getMinimapInfo());
            }
          }}
          onSelectMode={(mode) => {
            audioRef.current?.playUiClick();
            setSelectedMode(mode);
            const targetLayout =
              mode === 'daily-challenge' ? dailyChallenge.layoutId : selectedTrackLayout;
            if (engineRef.current) {
              engineRef.current.setTrackLayout(targetLayout);
              setMinimapPath(engineRef.current.getMinimapInfo());
            }
          }}
          onSelectTrackLayout={(layoutId: TrackLayoutId) => {
            audioRef.current?.playUiClick();
            setSelectedTrackLayout(layoutId);
            if (selectedMode !== 'daily-challenge' && engineRef.current) {
              engineRef.current.setTrackLayout(layoutId);
              setMinimapPath(engineRef.current.getMinimapInfo());
            }
          }}
          onSelectScenicBiome={(biome: ScenicBiome) => {
            audioRef.current?.playUiClick();
            setScenicBiome(biome);
            engineRef.current?.setScenicEnvironment(biome, scenicTime);
          }}
          onSelectScenicTime={(time: ScenicTimeOfDay) => {
            audioRef.current?.playUiClick();
            setScenicTime(time);
            engineRef.current?.setScenicEnvironment(scenicBiome, time);
          }}
          onSelectDifficulty={(diff: Difficulty) => {
            audioRef.current?.playUiClick();
            handleUpdateSettings({ ...settings, difficulty: diff });
          }}
          onSelectLivery={(liveryId: string) => {
            audioRef.current?.playUiClick();
            handleUpdateSettings({ ...settings, liveryId });
          }}
          onStartRace={handleStartRace}
          onOpenCircuits={() => {
            audioRef.current?.playUiClick();
            setActiveModal('circuits');
          }}
          onOpenGarage={() => {
            audioRef.current?.playUiClick();
            setActiveModal('garage');
          }}
          onOpenHowToPlay={() => {
            audioRef.current?.playUiClick();
            setActiveModal('howto');
          }}
          onOpenSettings={() => {
            audioRef.current?.playUiClick();
            setActiveModal('settings');
          }}
          onOpenAbout={() => {
            audioRef.current?.playUiClick();
            setActiveModal('about');
          }}
          onOpenPrivacy={() => {
            audioRef.current?.playUiClick();
            setActiveModal('privacy');
          }}
          onOpenTerms={() => {
            audioRef.current?.playUiClick();
            setActiveModal('terms');
          }}
          onOpenContact={() => {
            audioRef.current?.playUiClick();
            setActiveModal('contact');
          }}
        />
      )}

      {/* Active Gameplay HUD & Lazy Modals */}
      <Suspense fallback={null}>
        {phase !== 'menu' && phase !== 'replay' && (
        <RaceHud
          phase={phase}
          mode={selectedMode}
          telemetry={{
            ...telemetry,
            challengeTargetText:
              activeChallenge &&
              activeChallenge.gameTitle === telemetry.gameTitle &&
              (telemetry.gameTitle !== 'street-racer' ||
                (selectedTrackLayout === activeChallenge.trackLayout && selectedMode !== 'free-drive'))
                ? formatChallengeTarget(activeChallenge)
                : null,
          }}
          minimapPath={minimapPath}
          showTouchControls={showTouchControls}
          soundEnabled={settings.soundEnabled}
          cameraPreset={settings.cameraPreset}
          onPause={handlePause}
          onToggleSound={handleToggleSound}
          onCycleCamera={handleCycleCamera}
          onTouchInput={handleTouchInput}
          onSelectScenicBiome={(b) => {
            (document.activeElement as HTMLElement | null)?.blur?.();
            window.focus();
            audioRef.current?.playUiClick();
            setScenicBiome(b);
            engineRef.current?.setScenicEnvironment(b, scenicTime);
          }}
          onSelectScenicTime={(t) => {
            (document.activeElement as HTMLElement | null)?.blur?.();
            window.focus();
            audioRef.current?.playUiClick();
            setScenicTime(t);
            engineRef.current?.setScenicEnvironment(scenicBiome, t);
          }}
          onToggleScenicCruise={() => {
            (document.activeElement as HTMLElement | null)?.blur?.();
            window.focus();
            audioRef.current?.playUiClick();
            engineRef.current?.toggleScenicCruise();
          }}
          onFinishScenicDrive={() => {
            (document.activeElement as HTMLElement | null)?.blur?.();
            audioRef.current?.playUiClick();
            engineRef.current?.finishScenicDrive();
          }}
        />
      )}

      {/* Replay Playback Overlay */}
      {phase === 'replay' && replayStatus && (
        <ReplayOverlay
          mode={selectedMode}
          status={replayStatus}
          soundEnabled={settings.soundEnabled}
          onTogglePlay={handleToggleReplayPlay}
          onSeek={handleSeekReplay}
          onSetSpeed={handleSetReplaySpeed}
          onSetCameraMode={handleSetReplayCamera}
          onToggleSound={handleToggleSound}
          onExitReplay={handleExitReplay}
        />
      )}

      {/* Pause Modal */}
      {phase === 'paused' && activeModal === 'none' && (
        <PauseModal
          canWatchReplay={engineRef.current?.canWatchReplay() ?? false}
          showFinishRun={selectedGame === 'scenic-drive'}
          onFinishRun={() => {
            audioRef.current?.playUiClick();
            engineRef.current?.finishScenicDrive();
          }}
          onResume={handleResume}
          onWatchReplay={() => handleWatchReplay('paused')}
          onRestart={handleStartRace}
          onOpenSettings={() => {
            audioRef.current?.playUiClick();
            setActiveModal('settings');
          }}
          onMainMenu={handleReturnToMenu}
        />
      )}

      {/* Post-Race Results Modal */}
      {phase === 'finished' && raceResult && activeModal === 'none' && (
        <ResultsModal
          result={raceResult}
          profile={profile}
          challengeOutcome={challengeOutcome}
          onWatchReplay={() => handleWatchReplay('finished')}
          onOpenGarage={() => {
            audioRef.current?.playUiClick();
            setActiveModal('garage');
          }}
          onRestart={handleStartRace}
          onMainMenu={handleReturnToMenu}
        />
      )}

      {/* Garage & Tuning Modal */}
      {activeModal === 'garage' && (
        <GarageModal
          profile={profile}
          liveryId={settings.liveryId}
          onUpdateProfile={handleUpdateProfile}
          onSelectLivery={(liveryId) => handleUpdateSettings({ ...settings, liveryId })}
          onOrbitGarage={(dx, dy) => engineRef.current?.orbitGarageCamera(dx, dy)}
          onPlayClickSound={() => audioRef.current?.playUiClick()}
          onClose={() => {
            audioRef.current?.playUiClick();
            setActiveModal('none');
          }}
        />
      )}

      {/* Settings / Info Modals */}
      {activeModal === 'settings' && (
        <SettingsModal
          settings={settings}
          unlockedLiveries={profile.unlockedLiveries}
          onUpdate={handleUpdateSettings}
          onClose={() => {
            audioRef.current?.playUiClick();
            setActiveModal('none');
          }}
        />
      )}

      {activeModal === 'circuits' && (
        <CircuitsModal
          onSelectAndPlay={(layoutId) => {
            audioRef.current?.playUiClick();
            setSelectedGame('street-racer');
            setSelectedTrackLayout(layoutId);
            if (engineRef.current && selectedMode !== 'daily-challenge') {
              engineRef.current.setGameTitle('street-racer', layoutId);
              setMinimapPath(engineRef.current.getMinimapInfo());
            }
            setActiveModal('none');
          }}
          onClose={() => {
            audioRef.current?.playUiClick();
            setActiveModal('none');
          }}
        />
      )}

      {activeModal === 'howto' && (
        <HowToPlayModal
          onClose={() => {
            audioRef.current?.playUiClick();
            setActiveModal('none');
          }}
        />
      )}

      {activeModal === 'about' && (
        <AboutModal
          onClose={() => {
            audioRef.current?.playUiClick();
            setActiveModal('none');
          }}
        />
      )}

      {activeModal === 'privacy' && (
        <PrivacyPolicyModal
          onClose={() => {
            audioRef.current?.playUiClick();
            setActiveModal('none');
          }}
        />
      )}

      {activeModal === 'terms' && (
        <TermsModal
          onClose={() => {
            audioRef.current?.playUiClick();
            setActiveModal('none');
          }}
        />
      )}

      {activeModal === 'contact' && (
        <ContactModal
          onClose={() => {
            audioRef.current?.playUiClick();
            setActiveModal('none');
          }}
        />
      )}
      </Suspense>
    </div>
  );
}
