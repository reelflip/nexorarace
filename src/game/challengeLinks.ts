import { formatRaceTime } from './storage';
import { getTrackLayoutConfig } from './trackLayouts';
import { GameMode, GameTitle, RaceResult, TrackLayoutId } from './types';

export interface ActiveChallenge {
  gameTitle: GameTitle;
  trackLayout: TrackLayoutId;
  mode: GameMode;
  targetValue: number; // ms for street-racer, score for highway-rush / drift-king
  challengerName: string | null;
}

const VALID_GAMES = new Set<GameTitle>([
  'street-racer',
  'highway-rush',
  'drift-king',
  'scenic-drive',
]);
const VALID_TRACKS = new Set<TrackLayoutId>([
  'metro-loop',
  'harbor-sprint',
  'apex-switchback',
  'drift-touge',
]);
const VALID_MODES = new Set<GameMode>(['circuit', 'time-trial', 'daily-challenge', 'free-drive']);

function sanitizeChallengerName(raw: string | null): string | null {
  if (!raw) return null;
  const cleaned = raw.replace(/[^a-zA-Z0-9 _-]/g, '').trim().slice(0, 16);
  return cleaned.length > 0 ? cleaned : null;
}

export function parseChallengeFromSearch(search: string): ActiveChallenge | null {
  try {
    const params = new URLSearchParams(search);
    const ch = params.get('ch');
    if (!ch) return null;

    const parts = ch.split(':');
    const game = parts[0] as GameTitle;
    if (!VALID_GAMES.has(game)) return null;

    const challengerName = sanitizeChallengerName(params.get('by'));

    if (game === 'scenic-drive') {
      const targetMeters = Number(parts[1]);
      if (!Number.isFinite(targetMeters) || targetMeters < 100 || targetMeters > 1_000_000) {
        return null;
      }
      return {
        gameTitle: 'scenic-drive',
        trackLayout: 'metro-loop',
        mode: 'free-drive',
        targetValue: Math.round(targetMeters),
        challengerName,
      };
    }

    if (game === 'highway-rush') {
      const targetScore = Number(parts[1]);
      if (!Number.isFinite(targetScore) || targetScore <= 0 || targetScore > 10_000_000) return null;
      return {
        gameTitle: 'highway-rush',
        trackLayout: 'metro-loop',
        mode: 'circuit',
        targetValue: Math.round(targetScore),
        challengerName,
      };
    }

    if (game === 'drift-king') {
      const targetScore = Number(parts[1]);
      if (!Number.isFinite(targetScore) || targetScore <= 0 || targetScore > 10_000_000) return null;
      return {
        gameTitle: 'drift-king',
        trackLayout: 'drift-touge',
        mode: 'time-trial',
        targetValue: Math.round(targetScore),
        challengerName,
      };
    }

    // street-racer:<track>:<mode>:<timeMs>
    const track = parts[1] as TrackLayoutId;
    const mode = parts[2] as GameMode;
    const targetMs = Number(parts[3]);
    if (
      !VALID_TRACKS.has(track) ||
      !VALID_MODES.has(mode) ||
      mode === 'free-drive' ||
      !Number.isFinite(targetMs) ||
      targetMs < 10_000 ||
      targetMs > 3_600_000
    ) {
      return null;
    }

    return {
      gameTitle: 'street-racer',
      trackLayout: track,
      mode,
      targetValue: Math.round(targetMs),
      challengerName,
    };
  } catch {
    return null;
  }
}

export function buildChallengeUrl(result: RaceResult, origin: string): string | null {
  if (result.gameTitle === 'scenic-drive') {
    const meters = Math.round((result.distanceKm ?? 0) * 1000);
    if (meters < 100) return null;
    return `${origin}/?ch=scenic-drive:${meters}`;
  }
  if (result.gameTitle === 'highway-rush') {
    const score = Math.round(result.score ?? 0);
    if (score <= 0) return null;
    return `${origin}/?ch=highway-rush:${score}`;
  }
  if (result.gameTitle === 'drift-king') {
    const score = Math.round(result.score ?? 0);
    if (score <= 0) return null;
    return `${origin}/?ch=drift-king:${score}`;
  }
  if (result.mode === 'free-drive' || result.totalTimeMs <= 0) return null;
  const track = result.trackLayout ?? 'metro-loop';
  return `${origin}/?ch=street-racer:${track}:${result.mode}:${Math.round(result.totalTimeMs)}`;
}

export function formatChallengeTarget(challenge: ActiveChallenge): string {
  if (challenge.gameTitle === 'scenic-drive') {
    return `${(challenge.targetValue / 1000).toFixed(2)} km`;
  }
  if (challenge.gameTitle === 'street-racer') {
    return formatRaceTime(challenge.targetValue);
  }
  return `${challenge.targetValue.toLocaleString()} pts`;
}

export function describeChallenge(challenge: ActiveChallenge): string {
  if (challenge.gameTitle === 'scenic-drive') {
    return `Slow Roads · Cruise past ${(challenge.targetValue / 1000).toFixed(2)} km`;
  }
  if (challenge.gameTitle === 'highway-rush') {
    return `Highway Rush · Beat ${challenge.targetValue.toLocaleString()} pts`;
  }
  if (challenge.gameTitle === 'drift-king') {
    return `Drift King · Beat ${challenge.targetValue.toLocaleString()} pts`;
  }
  const trackName = getTrackLayoutConfig(challenge.trackLayout).name;
  return `${trackName} · Beat ${formatRaceTime(challenge.targetValue)}`;
}

export function evaluateChallengeOutcome(
  challenge: ActiveChallenge | null,
  result: RaceResult,
): { matched: boolean; won: boolean; deltaText: string } | null {
  if (!challenge || challenge.gameTitle !== result.gameTitle) return null;

  if (challenge.gameTitle === 'scenic-drive') {
    const drivenMeters = Math.round((result.distanceKm ?? 0) * 1000);
    const diffMeters = drivenMeters - challenge.targetValue;
    const won = diffMeters >= 0;
    const diffKm = (Math.abs(diffMeters) / 1000).toFixed(2);
    return {
      matched: true,
      won,
      deltaText: won ? `+${diffKm} km further than target` : `${diffKm} km short of target`,
    };
  }

  if (challenge.gameTitle === 'street-racer') {
    const resultTrack = result.trackLayout ?? 'metro-loop';
    if (resultTrack !== challenge.trackLayout || result.mode === 'free-drive') return null;
    const diffMs = result.totalTimeMs - challenge.targetValue;
    const won = diffMs <= 0;
    const absSec = (Math.abs(diffMs) / 1000).toFixed(2);
    return {
      matched: true,
      won,
      deltaText: won ? `${absSec}s faster than target` : `${absSec}s behind target`,
    };
  }

  const score = Math.round(result.score ?? 0);
  const diff = score - challenge.targetValue;
  const won = diff >= 0;
  return {
    matched: true,
    won,
    deltaText: won
      ? `+${diff.toLocaleString()} pts above target`
      : `${Math.abs(diff).toLocaleString()} pts short of target`,
  };
}
