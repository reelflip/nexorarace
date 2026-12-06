import React from 'react';
import { MapPin, Play, X } from 'lucide-react';
import { TRACK_LAYOUTS } from '../game/trackLayouts';
import { TrackLayoutId } from '../game/types';
import { NexoraLogo } from './NexoraLogo';

interface ModalProps {
  onClose: () => void;
}

interface CircuitsModalProps {
  onSelectAndPlay: (layoutId: TrackLayoutId) => void;
  onClose: () => void;
}

export const CircuitsModal: React.FC<CircuitsModalProps> = ({ onSelectAndPlay, onClose }) => {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#090B10]/85 overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="circuits-title"
        className="w-full max-w-2xl bg-[#11151E] border border-white/15 rounded-2xl p-6 space-y-5 my-auto"
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
          <div className="flex items-center gap-2.5">
            <MapPin className="w-5 h-5 text-orange-400" />
            <h2 id="circuits-title" className="font-display font-bold text-xl text-white">
              3D Circuits &amp; Track Guide
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Circuits Guide"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
          All four 3D tracks are open to race anytime in <strong className="text-white">Street Racer</strong> (Circuit, Time Trial Ghost Lap, and Free Drive) or featured on rotation in Daily Challenge.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {TRACK_LAYOUTS.map((trk) => (
            <article
              key={trk.id}
              className="bg-[#0B0E14] border border-white/12 rounded-xl p-4 flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display font-bold text-base text-white">{trk.name}</h3>
                  <span className="font-mono-tabular text-[11px] font-semibold text-orange-400">
                    {trk.lengthKmLabel}
                  </span>
                </div>
                <div className="text-xs font-medium text-slate-400">{trk.featureLabel}</div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {trk.id === 'metro-loop'
                    ? 'Elevated overpass bridge, high-speed underpass tunnel, and fast sweeping final sector.'
                    : trk.id === 'harbor-sprint'
                      ? 'Longest straightaways and sweeping waterfront flyovers ideal for Nitrous top-speed builds.'
                      : trk.id === 'apex-switchback'
                        ? 'Technical chicane sequence and tight hairpins rewarding early braking and Tire upgrades.'
                        : 'Extra-wide touge sweepers crafted for long drifts and clean corner exits.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectAndPlay(trk.id)}
                className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-orange-600/20 hover:bg-orange-600 border border-orange-500/40 text-orange-300 hover:text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Select Track</span>
              </button>
            </article>
          ))}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 rounded-xl bg-[#1A202E] hover:bg-[#232B3D] border border-white/15 text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          Close
        </button>
      </div>
    </div>
  );
};

export const HowToPlayModal: React.FC<ModalProps> = ({ onClose }) => {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#090B10]/85 overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="howto-title"
        className="w-full max-w-lg bg-[#11151E] border border-white/15 rounded-2xl p-6 space-y-5 my-auto"
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
          <h2 id="howto-title" className="font-display font-bold text-xl text-white">
            How to Play
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close How to Play"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4 text-sm text-slate-300">
          <div>
            <h3 className="font-semibold text-white mb-2">Desktop Keyboard Controls</h3>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="bg-[#0B0E14] border border-white/10 rounded-lg px-3 py-2 flex justify-between">
                <span className="text-slate-400">Accelerate</span>
                <span className="font-mono-tabular font-semibold text-white">W / Up</span>
              </div>
              <div className="bg-[#0B0E14] border border-white/10 rounded-lg px-3 py-2 flex justify-between">
                <span className="text-slate-400">Brake / Reverse</span>
                <span className="font-mono-tabular font-semibold text-white">S / Down</span>
              </div>
              <div className="bg-[#0B0E14] border border-white/10 rounded-lg px-3 py-2 flex justify-between">
                <span className="text-slate-400">Steer Left / Right</span>
                <span className="font-mono-tabular font-semibold text-white">A D / Arrows</span>
              </div>
              <div className="bg-[#0B0E14] border border-white/10 rounded-lg px-3 py-2 flex justify-between">
                <span className="text-slate-400">Handbrake Drift</span>
                <span className="font-mono-tabular font-semibold text-white">Space</span>
              </div>
              <div className="bg-[#0B0E14] border border-white/10 rounded-lg px-3 py-2 flex justify-between">
                <span className="text-slate-400">Nitrous Boost</span>
                <span className="font-mono-tabular font-semibold text-sky-400">Shift / N</span>
              </div>
              <div className="bg-[#0B0E14] border border-white/10 rounded-lg px-3 py-2 flex justify-between">
                <span className="text-slate-400">Switch Camera</span>
                <span className="font-mono-tabular font-semibold text-white">C</span>
              </div>
              <div className="bg-[#0B0E14] border border-white/10 rounded-lg px-3 py-2 flex justify-between">
                <span className="text-slate-400">Slow Roads Cruise</span>
                <span className="font-mono-tabular font-semibold text-emerald-400">K</span>
              </div>
              <div className="bg-[#0B0E14] border border-white/10 rounded-lg px-3 py-2 flex justify-between">
                <span className="text-slate-400">Slow Roads Sky</span>
                <span className="font-mono-tabular font-semibold text-amber-400">T</span>
              </div>
              <div className="bg-[#0B0E14] border border-white/10 rounded-lg px-3 py-2 flex justify-between">
                <span className="text-slate-400">Pause / Resume</span>
                <span className="font-mono-tabular font-semibold text-white">Esc</span>
              </div>
            </div>
          </div>

          <div>
            <h3 className="font-semibold text-white mb-1.5">Launch, Nitro &amp; Risk Mechanics</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Feather the throttle during the 3-2-1 countdown to hold RPM inside the green launch zone for an instant start burst and +100 CR. Recharge Nitrous by drifting, drafting AI slipstreams, hitting Drift King apex gates, or daring oncoming expressway lanes.
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-white mb-1.5">Arcade Games &amp; Garage Career</h3>
            <div className="space-y-2 text-xs text-slate-400 leading-relaxed">
              <p>
                <strong className="text-slate-200">Street Racer:</strong> Clear all checkpoints across 3 laps against AI rivals, chase your live Hologram Ghost in Time Trial, or beat rotating Daily Challenge tasks.
              </p>
              <p>
                <strong className="text-slate-200">Highway Rush:</strong> Weave through 4 lanes of expressway traffic. Cross the double amber line into oncoming traffic for 2x score rate and rapid Nitrous recharge.
              </p>
              <p>
                <strong className="text-slate-200">Drift King:</strong> Hold sideways slides down the Nexora Drift Touge within 90 seconds and clip glowing orange apex gates to climb multipliers and earn Garage Credits.
              </p>
              <p>
                <strong className="text-slate-200">Slow Roads:</strong> Relax along endless procedural Alpine hills, Red Canyons, and Pacific Coast cliffs with live sky presets (T), Cruise Control (K), off-road exploration, and +65 CR/km distance banking.
              </p>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-3 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          Got It
        </button>
      </div>
    </div>
  );
};

export const AboutModal: React.FC<ModalProps> = ({ onClose }) => {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#090B10]/85 overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="about-title"
        className="w-full max-w-lg bg-[#11151E] border border-white/15 rounded-2xl p-6 space-y-5 my-auto"
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
          <NexoraLogo compact />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close About"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-3 text-sm text-slate-300 leading-relaxed">
          <h2 id="about-title" className="font-display font-bold text-2xl text-white">
            Nexora Games Arcade
          </h2>
          <p>
            <strong>Nexora Games</strong> is an independent, browser-native 3D arcade racing portal built to load instantly with zero downloads. Powered by a shared WebGL engine, PBR GT3 visuals, and procedural audio, it brings four distinct driving experiences to desktop and mobile browsers.
          </p>
          <p className="text-xs text-slate-400">
            Play <strong>Nexora Street Racer</strong> (closed-loop circuits, AI racing, Time Trial, Daily Challenges &amp; Race Replays), <strong>Nexora Highway Rush</strong> (endless 4-lane expressway traffic near-miss scoring), <strong>Nexora Drift King</strong> (90-second touge score attack with glowing apex clipping zones), and <strong>Nexora Slow Roads</strong> (endless procedural Alpine, Canyon, and Coast scenic driving).
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-3 rounded-xl bg-[#1A202E] hover:bg-[#232B3D] border border-white/15 text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          Close
        </button>
      </div>
    </div>
  );
};

export const PrivacyPolicyModal: React.FC<ModalProps> = ({ onClose }) => {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#090B10]/85 overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="privacy-title"
        className="w-full max-w-lg bg-[#11151E] border border-white/15 rounded-2xl p-6 space-y-5 my-auto"
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
          <h2 id="privacy-title" className="font-display font-bold text-xl text-white">
            Privacy Policy
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Privacy Policy"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-3 text-xs sm:text-sm text-slate-300 leading-relaxed">
          <p>
            <strong className="text-white">Local Game Progress &amp; Storage:</strong> Nexora Games
            stores your lap records, Daily Challenge streaks, Garage credits, vehicle upgrades, and
            graphics/audio settings locally in your browser via <code>localStorage</code>. No
            account registration or personal identity submission is required to play.
          </p>
          <p>
            <strong className="text-white">Cookies &amp; Advertising Partners:</strong> When this
            arcade portal displays third-party advertisements (such as Google AdSense or similar ad
            networks), third-party vendors may use cookies or device identifiers to serve and measure
            ads based on prior visits. You may manage cookie preferences or opt out of personalized
            advertising through your browser settings or Google&apos;s Ads Settings.
          </p>
          <p>
            <strong className="text-white">Browser Diagnostics:</strong> Hardware acceleration and
            WebGL capabilities are checked locally on-device purely to select safe frame pacing and
            shadow quality.
          </p>
          <p>
            <strong className="text-white">Contact:</strong> For privacy questions or publisher
            inquiries, please reach out through the Contact Us page in the site footer.
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-3 rounded-xl bg-[#1A202E] hover:bg-[#232B3D] border border-white/15 text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          Close
        </button>
      </div>
    </div>
  );
};

export const TermsModal: React.FC<ModalProps> = ({ onClose }) => {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#090B10]/85 overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="terms-title"
        className="w-full max-w-lg bg-[#11151E] border border-white/15 rounded-2xl p-6 space-y-5 my-auto"
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
          <h2 id="terms-title" className="font-display font-bold text-xl text-white">
            Terms of Use
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Terms of Use"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-3 text-xs sm:text-sm text-slate-300 leading-relaxed">
          <p>
            <strong className="text-white">Arcade Play License:</strong> Nexora Street Racer,
            Highway Rush, Drift King, and Slow Roads are provided free for personal, non-commercial
            browser entertainment. All procedural 3D vehicles, track designs, branding, and UI
            assets are the property of Nexora Games.
          </p>
          <p>
            <strong className="text-white">Fair Play &amp; Availability:</strong> Save data resides
            in your local browser storage and may be cleared if you erase site data. Service is
            provided as-is without warranty of uninterrupted uptime.
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-3 rounded-xl bg-[#1A202E] hover:bg-[#232B3D] border border-white/15 text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          Close
        </button>
      </div>
    </div>
  );
};
