export interface SeoPageConfig {
  slug: string;
  title: string;
  description: string;
  h1: string;
  intro: string;
  sections: Array<{
    h2: string;
    paragraphs: string[];
    subitems?: Array<{
      h3: string;
      text: string;
      linkHref?: string;
      linkLabel?: string;
    }>;
  }>;
}

export const SEO_SUBPAGES: SeoPageConfig[] = [
  {
    slug: 'street-racer',
    title: 'Nexora Street Racer – 3D City Circuit Racing Game',
    description:
      'Race 3D city circuits, beat AI rivals, chase your Time Trial Ghost Lap, and clear Daily Challenge tracks free in Nexora Street Racer.',
    h1: 'Nexora Street Racer – 3D City Circuit Racing Game',
    intro:
      'Take on competitive 3-lap street races across four elevated metropolitan tracks in Nexora Street Racer. Built directly for desktop and mobile browsers using 3D WebGL physics, every corner rewards clean apex braking, countdown launch control, and well-timed Nitrous bursts.',
    sections: [
      {
        h2: 'Four Street Racing Game Modes on Every Circuit',
        paragraphs: [
          'Whether you want wheel-to-wheel overtakes or pure lap-time hunting, Nexora Street Racer gives you four ways to drive without downloads or accounts.',
        ],
        subitems: [
          {
            h3: 'Circuit Race vs 3 AI Street Rivals',
            text: 'Line up on the four-car grid against Turbo Rival, Apex Ghost, and Night Runner across Easy, Normal, or Hard AI pace. Draft in an opponent slipstream to recharge your Nitrous tank and pass cleanly before the checkered flag.',
            linkHref: '/circuits/',
            linkLabel: 'View All 4 Race Circuits',
          },
          {
            h3: 'Time Trial with Live Ghost Lap',
            text: 'Run three solo flying laps against the clock. Once you set a personal best lap on any track, your translucent blue Ghost Car spawns automatically on future attempts so you can see every tenth gained or lost.',
            linkHref: '/?game=street-racer&mode=time-trial',
            linkLabel: 'Launch Time Trial Mode',
          },
          {
            h3: 'Daily Challenge Rotating Tasks',
            text: 'Every 24 hours a rotating circuit unlocks three timed targets—Hot Lap Qualifier, Apex Pro Pace, and Sector Blitz. Clear all three to build your daily streak and earn bonus Garage Credits.',
            linkHref: '/?game=street-racer&mode=daily-challenge',
            linkLabel: 'View Daily Challenge',
          },
          {
            h3: 'Free Drive Practice Loop',
            text: 'Test new Garage upgrades, dial in your drift entry angle, and learn blind overpass crests at your own pace with zero race pressure.',
            linkHref: '/how-to-play/',
            linkLabel: 'Read Controls & Launch Guide',
          },
        ],
      },
      {
        h2: 'Pro Street Racing Mechanics & Payouts',
        paragraphs: [
          'Hold throttle during the 3-2-1 countdown to hold RPM inside the green launch window for an instant launch surge and a +100 CR bonus. Earn extra Credits for P1–P3 podium finishes, Hard AI multipliers, new track records, and slipstream overtakes, then invest them in faster cars and upgrades in the 3D Garage.',
        ],
      },
    ],
  },
  {
    slug: 'highway-rush',
    title: 'Nexora Highway Rush – 3D Expressway Traffic Game',
    description:
      'Weave four lanes of expressway traffic above 280 km/h, chain 10x near-miss combos, and score 2x oncoming bonuses free in your browser.',
    h1: 'Nexora Highway Rush – 3D Expressway Traffic Game',
    intro:
      'Floor the throttle down an endless rain-slick four-lane expressway in Nexora Highway Rush. Thread tight gaps between sedans, SUVs, delivery vans, and cargo box trucks while pushing past 280 km/h—where one clean pass grows your multiplier and one wreck ends your run.',
    sections: [
      {
        h2: 'How Near-Miss Combos & Multiplier Scoring Work',
        paragraphs: [
          'Highway Rush rewards calculated risk. Passing close to traffic above 105 km/h triggers a Near-Miss award (+250 × Combo) and resets the 4-second chain bar so you can build up to a massive 10x multiplier.',
        ],
        subitems: [
          {
            h3: 'Oncoming Blitz (2x Score & Rapid Nitro)',
            text: 'Cross the center divider into the two oncoming traffic lanes to activate Oncoming Blitz. Every meter driven and every close overtake scores double points and rapidly refills your Nitrous tank.',
            linkHref: '/garage/',
            linkLabel: 'Upgrade Nitro & Top Speed in Garage',
          },
          {
            h3: 'Glowing Expressway Speed Gates',
            text: 'Watch the lanes ahead for orange overhead Speed Gates. Threading a gate under heavy traffic pressure extends your combo streak and grants an instant speed burst.',
          },
          {
            h3: 'One-Wreck Survival Tension',
            text: 'Light guardrail scrapes drop sparks and slow your car, while slamming squarely into expressway traffic ends the run immediately and converts your final score and passes into Garage Credits.',
            linkHref: '/how-to-play/',
            linkLabel: 'See Highway Controls & Camera Angles',
          },
        ],
      },
      {
        h2: 'Best Cars & Cameras for High-Speed Traffic Weaving',
        paragraphs: [
          'Press C on desktop (or tap the camera icon on mobile) to try Bonnet or Bumper cam when weaving narrow gaps at 300+ km/h. Saving Credits to unlock the Spectre V10 Twin-Turbo or Phantom Apex Prototype dramatically boosts expressway top speed and Nitrous output.',
        ],
      },
    ],
  },
  {
    slug: 'drift-king',
    title: 'Nexora Drift King – 3D Touge Drift Racing Game',
    description:
      'Slide GT3 cars through neon mountain hairpins, clip glowing apex gates, and bank huge 90-second drift chains free in Nexora Drift King.',
    h1: 'Nexora Drift King – 3D Touge Drift Racing Game',
    intro:
      'Throw your sports car sideways down sweeping hairpins and S-bends in Nexora Drift King. Every session gives you 90 seconds on the wide Drift Touge course to build huge lateral slip combos, clip glowing orange apex zones, and bank S-rank scores without brushing the outer walls.',
    sections: [
      {
        h2: 'Mastering Touge Drift Chains & Apex Gates',
        paragraphs: [
          'Drift King turns car control into a high-stakes score attack. Maintaining speed and high slip angle keeps your pending drift counter climbing—as long as you straighten cleanly to bank it before touching a barrier.',
        ],
        subitems: [
          {
            h3: 'Initiate Slides with Handbrake & Countersteer',
            text: 'Tap Space (or Drift on mobile touch controls) as you turn into wide sweeping hairpins, then balance throttle and opposite-lock steering to hold long smoking arcs down the straightaway.',
            linkHref: '/how-to-play/',
            linkLabel: 'Full Drift Controls Guide',
          },
          {
            h3: 'Orange Apex Clipping Gates (+450 & +1x)',
            text: 'Swing your rear bumper or nose cleanly through glowing orange overhead clipping zones mid-drift to add instant +450 base points and boost your live multiplier.',
            linkHref: '/circuits/',
            linkLabel: 'Inspect the Drift Touge Track Map',
          },
          {
            h3: 'Bank Before You Hit a Wall',
            text: 'Colliding with outer concrete barriers wipes unbanked pending drift points. Finish each slide cleanly for 1.6 seconds to safely lock your combo into your total score and chase Grade S.',
            linkHref: '/garage/',
            linkLabel: 'Unlock Vortex Drift RS in Garage',
          },
        ],
      },
      {
        h2: 'Best Drift Setup in the 3D Garage',
        paragraphs: [
          'While any machine can slide on the wet tarmac, unlocking the Vortex Drift RS gives you rear-biased drift balance and +35% faster Nitrous refill so you can power out of slow corners with continuous tire smoke.',
        ],
      },
    ],
  },
  {
    slug: 'scenic-drive',
    title: 'Nexora Slow Roads – Endless 3D Scenic Driving Game',
    description:
      'Drive endless 3D mountain hills, pine and oak valleys, Red Canyon mesas, and Pacific Coast cliffs in Nexora Slow Roads with live sky presets and Cruise Control.',
    h1: 'Nexora Slow Roads – Endless 3D Scenic Driving Game',
    intro:
      'Step off the competitive racing grid and unwind behind the wheel in Nexora Slow Roads. Cruise an endless procedurally generated 3D mountain highway featuring realistic forested hills, craggy rocky cut-banks, steel valley guardrails, live sky switching, and off-road exploration right in your browser.',
    sections: [
      {
        h2: 'Three Endless 3D Landscapes & Procedural Terrain',
        paragraphs: [
          'Every kilometer generates organically ahead of your headlights and sweeps smoothly over winding crests, valley drop-offs, and mountain bends. Swap biomes live from the top HUD bar without interrupting your trip.',
        ],
        subitems: [
          {
            h3: 'Alpine Peaks & Evergreen Valleys',
            text: 'Carve sweeping mountain tarmac bordered by steep rocky cut-banks on the inside slope, steel W-beam guardrails along deep valley drop-offs, and dense multi-layered spruce pines, leafy oak trees, wildflower bushes, and tall verge grass.',
          },
          {
            h3: 'Red Canyon Desert Mesas',
            text: 'Follow wide rust-colored canyon bends framed by stepped sandstone bluffs, weathered fieldstones, warm terracotta hills, and desert saguaro cacti stretching toward distant ridges.',
          },
          {
            h3: 'Pacific Coast Ocean Cliffs',
            text: 'Cruise undulating coastal bluffs with animated ocean water glistening alongside the right cliffside guardrail and coastal evergreens climbing the grassy slopes on the left.',
            linkHref: '/garage/',
            linkLabel: 'Drive Any Customized Car from the 3D Garage',
          },
        ],
      },
      {
        h2: 'Daylight, Golden Hour, Starry Night & Cruise Control',
        paragraphs: [
          'Launch into crisp Daylight mountain visibility by default, or press T (or click Day, Golden, or Night in the top HUD bar) to shift into warm Golden Hour sunset haze or Starry Night driving illuminated by dual car headlights.',
          'Tap K (or click Cruise in the top HUD bar) to toggle Cruise Control at a relaxed highway speed so you can focus purely on smooth steering around bends. Need extra pace uphill or on straightaways? Hold Shift or N for Nitrous boost.',
        ],
      },
      {
        h2: 'Off-Road Physics, Guardrails & Banking Garage Credits',
        paragraphs: [
          'Where guardrails open onto gentle slopes, steer off the asphalt anytime to climb grassy hills or explore valleys with responsive off-road suspension heave, tire dust, and solid collision physics around steel guardrails, boulders, and tree trunks.',
          'Whenever you are ready to wrap up a drive, click Finish & Bank in the top HUD bar to earn +65 CR per kilometer cruised, log your furthest distance in the Scenic Logbook, and generate a Slow Roads Challenge Link (+250 CR bonus) for friends.',
        ],
        subitems: [
          {
            h3: 'Desktop & Mobile Slow Roads Controls',
            text: 'Drive with WASD or Arrow keys, tap K for Cruise Control, press T to cycle sky presets, tap C to switch between 5 cameras (Chase, Close, Far, Bonnet, and Bumper), or use automatic multi-touch pedals on phones and tablets.',
            linkHref: '/how-to-play/',
            linkLabel: 'View Full Controls & Camera Guide',
          },
        ],
      },
    ],
  },
  {
    slug: 'circuits',
    title: '3D Race Circuits & Track Guide – Nexora Rush',
    description:
      'Explore all 4 Nexora Rush 3D tracks—Metro Loop, Harbor Skyline GP, Apex Switchback, and Drift Touge—with corner guides and lap tips.',
    h1: '3D Race Circuits & Track Guide – Nexora Rush',
    intro:
      'Nexora Rush features four distinct closed-loop 3D racing circuits built with rain-slick asphalt reflections, elevation changes, lighting gantries, and checkpoint sectors. Play any track immediately in Street Racer or master them in Daily Challenge.',
    sections: [
      {
        h2: 'All 4 Playable 3D Street Circuits',
        paragraphs: [
          'Each circuit tests a different balance of top-end speed, late braking, and cornering grip across six timed checkpoints.',
        ],
        subitems: [
          {
            h3: '1. Nexora Metro Loop (1.30 km · Overpass & Tunnel)',
            text: 'The signature downtown street circuit combines a fast front straight, an illuminated concrete underpass tunnel, and a sweeping elevated overpass bridge crossing high above the lower lanes.',
            linkHref: '/?game=street-racer&track=metro-loop',
            linkLabel: 'Race Metro Loop',
          },
          {
            h3: '2. Harbor Skyline GP (1.42 km · High-Speed Flyover)',
            text: 'Built for flat-out Nitrous runs and high top-speed setups like the Spectre V10. Long flowing straights feed into fast sweeping arcs along a glowing waterfront skyline.',
            linkHref: '/?game=street-racer&track=harbor-sprint',
            linkLabel: 'Race Harbor Skyline GP',
          },
          {
            h3: '3. Apex Switchback (1.28 km · Technical S-Bends)',
            text: 'A tight, rhythmic street course packed with back-to-back chicanes and braking zones where Tire and Gearbox upgrades shine.',
            linkHref: '/?game=street-racer&track=apex-switchback',
            linkLabel: 'Race Apex Switchback',
          },
          {
            h3: '4. Nexora Drift Touge (1.36 km · Wide Hairpins)',
            text: 'Extra-wide canyon hairpins and flowing S-sweeps built for smooth throttle slides—playable both in 90-second Drift King score attacks and full 3-lap Street Races.',
            linkHref: '/drift-king/',
            linkLabel: 'Play Drift King on Touge',
          },
        ],
      },
      {
        h2: 'How Track Records, Sectors & Ghost Laps Work',
        paragraphs: [
          'Every track layout saves your personal best Ghost Car independently, letting you refine braking points sector by sector in Time Trial and Daily Challenge. Watch the mini-map markers and six sequential sector gates to spot where late braking or early throttle exits gain tenths.',
          'Want to compare laps with friends without creating an account? Finish any 3-lap run on Metro Loop, Harbor Skyline GP, Apex Switchback, or Drift Touge and click Share Challenge Link to send your exact track and target time. Any player who beats your time earns a +250 CR Challenge Victory bonus.',
        ],
      },
    ],
  },
  {
    slug: 'garage',
    title: '3D Garage, Supercars & Tuning – Nexora Rush',
    description:
      'Compare Nexora GT3-R, Vortex Drift RS, Spectre V10, and Phantom Apex Prototype cars plus Stage 1–3 Engine, Tire, Gearbox, and Nitro upgrades.',
    h1: '3D Garage, Supercars & Tuning – Nexora Rush',
    intro:
      'Every race, near miss, and drift session earns Credits and Driver XP you can spend in the interactive 3D Garage. Spin the live turntable camera around your car, unlock four distinct machines, install Stage 1–3 performance parts, and customize paint liveries, neon underglow, and rear wings.',
    sections: [
      {
        h2: 'Unlockable 3D Racing Fleet',
        paragraphs: [
          'Choose a chassis tuned for your favorite game mode—from nimble touge drift control to 300+ km/h highway straight-line pull.',
        ],
        subitems: [
          {
            h3: 'Nexora GT3-R (Starter · Street GT3)',
            text: 'Included free from your first race. Balanced aerodynamics and predictable mid-corner grip make it ideal for learning all four circuits.',
          },
          {
            h3: 'Vortex Drift RS (1,200 CR · Touge Spec)',
            text: 'Snappy steering response, rear-biased slide balance, and +35% faster Nitrous regeneration tailored for Drift King chains and Apex Switchback.',
          },
          {
            h3: 'Spectre V10 Twin-Turbo (2,600 CR · Highway Hyper)',
            text: 'Brutal top-end pull and high-boost Nitrous power engineered to dominate Highway Rush traffic gaps and Harbor Skyline GP straights.',
          },
          {
            h3: 'Phantom Apex Prototype (4,800 CR · Endurance LMP)',
            text: 'Full-carbon prototype racer boasting maximum acceleration, highest downforce corner grip, and an extended 135-capacity Nitrous tank.',
          },
        ],
      },
      {
        h2: 'Stage 1–3 Performance Upgrades & Visual Customization',
        paragraphs: [
          'Upgrade Engine (top speed), Tires (corner grip and launch traction), Gearbox (acceleration punch), and Nitro (capacity, thrust, and recharge speed) up to Stage 3. Every upgrade immediately raises your live acceleration, top speed, handling, and Nitrous telemetry bars.',
          'Pair your mechanical build with eight metallic paint liveries, four neon underglow lighting colors, and selectable GT3, Drag, or Twin-Track carbon rear wings. Your customized car carries directly into Street Racer, Highway Rush, Drift King, Slow Roads, and multi-angle Race Replays.',
        ],
      },
    ],
  },
  {
    slug: 'how-to-play',
    title: 'Controls & Pro Driving Tips – Nexora Rush',
    description:
      'Master desktop WASD and mobile touch driving controls, countdown perfect launches, slipstream drafting, and 5 camera views in Nexora Rush.',
    h1: 'Controls & Pro Driving Tips – Nexora Rush',
    intro:
      'Pick up Nexora Rush in seconds on any laptop, desktop, tablet, or smartphone. Learn the full keyboard and touch controls plus advanced racing techniques to shave seconds off your lap times and multiply your Credit payouts.',
    sections: [
      {
        h2: 'Desktop Keyboard & Mobile Touch Controls',
        paragraphs: [
          'Desktop players drive with keyboard keys while touchscreen players automatically receive low-latency multi-touch steering and pedal controls.',
        ],
        subitems: [
          {
            h3: 'Desktop Keyboard Bindings',
            text: 'Steer and drive with W/A/S/D or Arrow keys. Tap Space to engage the handbrake for drifts, hold Shift or N for Nitrous boost, press C to cycle 5 camera angles, press K in Slow Roads to toggle Cruise Control, press T to switch sky presets, and press Esc to pause.',
          },
          {
            h3: 'Mobile & Tablet Multi-Touch Pedals',
            text: 'Left and Right steering pads sit on the bottom left while Gas, Brake/Reverse, Handbrake Drift, and Nitro sit on the bottom right with full multi-touch support so you can steer and throttle simultaneously.',
          },
          {
            h3: '5 Dynamic Camera Perspectives',
            text: 'Cycle between Chase, Close, Far, Bonnet (hood view), and Bumper cam at any time mid-race, or open Race Replay after finishing to scrub timelines in Broadcast and Orbit camera modes.',
          },
        ],
      },
      {
        h2: 'Four Techniques to Earn Credits & Win Races Faster',
        paragraphs: [
          'First, hold gas during the 3-2-1 countdown to keep revs inside the green zone for a Perfect Launch (+100 CR) and an instant jump ahead of the AI pack. Second, tuck closely behind AI rivals on long straights to trigger Slipstream Drafting and recharge Nitrous for free.',
          'Third, clear the three rotating Daily Challenge objectives each day for stacked Credit payouts. Fourth, share a Challenge Link from any finish screen or beat a friend challenge to collect an extra +250 CR victory bonus.',
        ],
      },
    ],
  },
  {
    slug: 'about',
    title: 'About Nexora Games – 3D Browser Racing Studio',
    description:
      'Learn about Nexora Games, building instant-load 3D WebGL street racing experiences for desktop, tablet, and mobile browsers.',
    h1: 'About Nexora Games – 3D Browser Racing Studio',
    intro:
      'Nexora Games is an independent web arcade project focused on bringing fast, responsive 3D street racing straight to your browser with zero downloads, zero launchers, and zero paywalls.',
    sections: [
      {
        h2: 'Built for Instant Play on Every Screen',
        paragraphs: [
          'Powered by Three.js and WebGL2, Nexora Rush adapts automatically across phones, tablets, laptops, and widescreen monitors with procedural engine and turbo audio synthesis, dynamic rain reflections, selectable quality presets (Low, Medium, High), and persistent Garage progression saved locally in your browser.',
          'Our design philosophy puts driving feel first: crisp countdown launches, readable corner apex lines, responsive countersteering physics, and zero waiting screens between runs. Whether you have ninety seconds for a Drift King run on your phone or twenty minutes for Hard AI circuit racing on desktop, the track loads instantly.',
        ],
        subitems: [
          {
            h3: 'Four Driving Experiences in One Portal',
            text: 'Switch seamlessly between closed-circuit 3D racing in Street Racer across four unique circuits, high-speed traffic survival in Highway Rush, 90-second touge score chaining in Drift King, and endless scenic driving in Nexora Slow Roads.',
            linkHref: '/scenic-drive/',
            linkLabel: 'Explore Nexora Slow Roads',
          },
          {
            h3: 'Browser-First Progression & Friend Challenges',
            text: 'Unlock four cars and Stage 3 tuning upgrades with Credits earned across every mode, chase your own Time Trial Hologram Ghost, and share stateless Challenge Links with friends so anyone can duel your record in one click.',
            linkHref: '/garage/',
            linkLabel: 'Open 3D Garage Guide',
          },
          {
            h3: 'Feedback & Community Support',
            text: 'Have track suggestions, performance notes, bug reports, or advertising and partnership inquiries? Reach out directly via our Contact Us page and help shape future circuits.',
            linkHref: '/contact/',
            linkLabel: 'Contact Nexora Games',
          },
        ],
      },
    ],
  },
  {
    slug: 'contact',
    title: 'Contact Nexora Games – Feedback & Advertising',
    description:
      'Reach the Nexora Rush team for gameplay feedback, bug reports, sponsorship inquiries, or browser game advertising opportunities.',
    h1: 'Contact Nexora Games – Feedback & Advertising',
    intro:
      'Have gameplay feedback, want to report a browser rendering bug, or interested in sponsoring Nexora Rush? Use our direct Contact Us form inside the app and our team will review your message and reply shortly.',
    sections: [
      {
        h2: 'How to Reach the Nexora Rush Team',
        paragraphs: [
          'Open the interactive Contact Us form on this page to send your name, reply email, topic (General Feedback, Bug Report, Advertising & Sponsorship, or Business Inquiry), and message directly to the Nexora Games team.',
          'When reporting a technical or rendering bug, please mention your device type (phone, tablet, or laptop), browser name and version, and which game mode—Street Racer, Highway Rush, Drift King, or Slow Roads—you were playing so we can reproduce and resolve issues quickly.',
          'For web portal distribution, brand sponsorships, or advertising inquiries around Nexora Rush, select Advertising & Sponsorship in the topic dropdown and include your website or campaign timeline. Our team typically reviews and responds to direct messages within one to two business days.',
        ],
        subitems: [
          {
            h3: 'Explore Games, Tracks & Help Guides',
            text: 'Looking for keyboard bindings, mobile pedal tips, car unlock costs, or circuit sector breakdowns before reaching out? Browse our interactive guides.',
            linkHref: '/how-to-play/',
            linkLabel: 'Controls & How to Play',
          },
          {
            h3: 'Learn More About Nexora Games',
            text: 'Read how Nexora Rush delivers zero-download WebGL2 arcade racing across desktop and mobile browsers.',
            linkHref: '/about/',
            linkLabel: 'About Nexora Games',
          },
          {
            h3: 'Privacy & Terms Information',
            text: 'Review how local browser save data, analytics, and free gameplay terms operate on Nexora Rush.',
            linkHref: '/privacy/',
            linkLabel: 'Read Privacy Policy',
          },
        ],
      },
    ],
  },
  {
    slug: 'privacy',
    title: 'Privacy Policy – Nexora Rush & Nexora Games',
    description:
      'Read how Nexora Rush handles local browser storage for your cars, credits, and lap records, plus analytics and ad disclosures.',
    h1: 'Privacy Policy – Nexora Rush & Nexora Games',
    intro:
      'Nexora Rush respects your privacy and is designed to run directly in your web browser without requiring user accounts, passwords, or personal registration.',
    sections: [
      {
        h2: 'Local Browser Storage, Save Data & Challenge Links',
        paragraphs: [
          'Your race progress—including Credits, Driver XP, unlocked Garage cars, Stage 1–3 performance upgrades, paint liveries, underglow colors, Daily Challenge streaks, Ghost Lap telemetry, and audio or graphics preferences—is stored locally on your own device via standard browser localStorage. Clearing site data in your browser settings resets those local saves.',
          'When you generate or open a Challenge a Friend link, the challenge parameters (mode, circuit, target time or score, and optional nickname) are encoded directly in the URL query string without storing personal profiles in an external account database.',
        ],
      },
      {
        h2: 'Analytics, Advertising & Contact Form Data',
        paragraphs: [
          'Aggregated traffic analytics may measure page visits, screen sizes, and race starts to improve frame rate stability and usability across mobile, tablet, and desktop devices. Third-party advertising partners, when enabled, may use standard browser cookies or storage to display relevant ads in accordance with applicable privacy regulations.',
          'If you voluntarily submit a message through our Contact Us form, the name, email address, topic, and message you enter are used strictly to read and respond to your support or business inquiry and are never sold to third parties. For privacy questions or policy updates, reach out anytime via our Contact Us page.',
        ],
      },
    ],
  },
  {
    slug: 'terms',
    title: 'Terms of Use – Nexora Rush Browser Racing',
    description:
      'Review the terms of use, intellectual property rules, local save disclaimers, and free browser access guidelines for Nexora Rush.',
    h1: 'Terms of Use – Nexora Rush Browser Racing',
    intro:
      'Nexora Rush, Nexora Street Racer, Nexora Highway Rush, Nexora Drift King, and Nexora Slow Roads are provided free of charge for personal entertainment in compatible desktop, tablet, and mobile web browsers.',
    sections: [
      {
        h2: 'Acceptable Use, Fair Play & Intellectual Property',
        paragraphs: [
          'By loading and playing Nexora Rush in your browser, you agree to use the racing portal strictly for lawful personal entertainment. All gameplay software, 3D models, physics code, procedural audio, UI assets, circuit designs, and branding remain the intellectual property of Nexora Games.',
          'You agree not to scrape, mirror, reverse-engineer, redistribute without permission, inject automated bots, or interfere with site availability, advertising tags, or analytics scripts. Challenge Links may be shared freely with friends for competitive lap and score runs across all game modes.',
        ],
      },
      {
        h2: 'Service Availability, Browser Storage & Updates',
        paragraphs: [
          'Nexora Rush is provided on an "as-is" and "as-available" basis without warranties regarding uninterrupted browser availability, device compatibility, or permanent preservation of local browser cache data. Because Garage progress and lap records live in local browser storage, clearing browser cookies or site storage may erase saved cars and Credits.',
          'Nexora Games reserves the right to tune car stats, update circuits, adjust Credit rewards, or modify these Terms of Use at any time to keep the browser racing experience balanced, safe, and reliable for every visitor. Questions regarding these terms may be submitted anytime through our Contact Us page.',
        ],
      },
    ],
  },
];

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

export function renderSeoPageShellHtml(page: SeoPageConfig): string {
  const sectionsHtml = page.sections
    .map((sec) => {
      const paras = sec.paragraphs
        .map((p) => `<p class="text-sm text-slate-300 leading-relaxed">${escapeHtml(p)}</p>`)
        .join('\n');
      const items = (sec.subitems ?? [])
        .map(
          (item) => `
          <article class="space-y-1.5">
            <h3 class="text-xl font-semibold text-white">${escapeHtml(item.h3)}</h3>
            <p class="text-sm text-slate-300 leading-relaxed">${escapeHtml(item.text)}</p>
            ${
              item.linkHref && item.linkLabel
                ? `<p class="text-sm"><a href="${escapeHtml(item.linkHref)}" class="text-orange-400 underline">${escapeHtml(item.linkLabel)}</a></p>`
                : ''
            }
          </article>`,
        )
        .join('\n');
      return `
        <section class="space-y-5">
          <h2 class="text-2xl font-bold text-white">${escapeHtml(sec.h2)}</h2>
          ${paras}
          ${items}
        </section>`;
    })
    .join('\n');

  return `<!-- SEO-PAGE-ROOT-START -->
      <div class="min-h-screen bg-[#090B10] text-slate-100 flex flex-col">
        <header class="px-6 py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-4">
          <a href="/" class="font-bold text-lg tracking-wider text-white uppercase">Nexora Rush</a>
          <nav aria-label="Primary navigation" class="flex flex-wrap items-center gap-5 text-sm text-slate-300">
            <a href="/street-racer/">Street Racer</a>
            <a href="/highway-rush/">Highway Rush</a>
            <a href="/drift-king/">Drift King</a>
            <a href="/scenic-drive/">Slow Roads</a>
            <a href="/circuits/">Circuits</a>
            <a href="/garage/">3D Garage</a>
            <a href="/how-to-play/">Controls</a>
            <a href="/contact/">Contact Us</a>
          </nav>
        </header>

        <main class="max-w-5xl mx-auto px-6 py-10 space-y-10 flex-1">
          <section class="space-y-4">
            <h1 class="text-4xl font-bold text-white">${escapeHtml(page.h1)}</h1>
            <p class="text-base text-slate-300 leading-relaxed">${escapeHtml(page.intro)}</p>
            <p class="text-sm"><a href="/?game=${escapeHtml(
              page.slug === 'highway-rush' ||
              page.slug === 'drift-king' ||
              page.slug === 'scenic-drive'
                ? page.slug
                : 'street-racer',
            )}" class="inline-block px-4 py-2 rounded-lg bg-orange-600 text-white font-semibold">Play Now in Browser</a></p>
            <img
              src="/og-cover.jpg"
              alt="${escapeHtml(page.h1)} preview on Nexora Rush"
              width="1376"
              height="768"
              class="w-full max-w-2xl rounded-xl border border-white/10"
            />
          </section>
          ${sectionsHtml}
        </main>

        <footer class="px-6 py-4 border-t border-white/10 text-xs text-slate-400 flex flex-wrap items-center justify-between gap-4">
          <span>Nexora Games — Free 3D Browser Street Racing Game</span>
          <nav aria-label="Footer navigation" class="flex flex-wrap items-center gap-4">
            <a href="/">Home</a>
            <a href="/circuits/">Circuits</a>
            <a href="/garage/">3D Garage</a>
            <a href="/how-to-play/">Controls</a>
            <a href="/about/">About</a>
            <a href="/contact/">Contact Us</a>
            <a href="/privacy/">Privacy Policy</a>
            <a href="/terms/">Terms of Use</a>
          </nav>
        </footer>
      </div>
      <!-- SEO-PAGE-ROOT-END -->`;
}

export function applySeoSubpageToHtml(
  baseHtml: string,
  page: SeoPageConfig,
  origin: string,
): string {
  const pageUrl = `${origin}/${page.slug}/`;
  const escapedTitle = escapeHtml(page.title);
  const escapedDesc = escapeHtml(page.description);

  let out = baseHtml
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapedTitle}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[\s\S]*?"\s*\/>/i,
      `<meta name="description" content="${escapedDesc}" />`,
    )
    .replace(
      /<link\s+rel="canonical"\s+href="[^"]*"\s*\/>/i,
      `<link rel="canonical" href="${pageUrl}" />`,
    )
    .replace(
      /<meta\s+property="og:url"\s+content="[^"]*"\s*\/>/i,
      `<meta property="og:url" content="${pageUrl}" />`,
    )
    .replace(
      /<meta\s+property="og:title"\s+content="[^"]*"\s*\/>/i,
      `<meta property="og:title" content="${escapedTitle}" />`,
    )
    .replace(
      /<meta\s+property="og:description"\s+content="[\s\S]*?"\s*\/>/i,
      `<meta property="og:description" content="${escapedDesc}" />`,
    )
    .replace(
      /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/>/i,
      `<meta name="twitter:title" content="${escapedTitle}" />`,
    )
    .replace(
      /<meta\s+name="twitter:description"\s+content="[\s\S]*?"\s*\/>/i,
      `<meta name="twitter:description" content="${escapedDesc}" />`,
    );

  out = out.replace(
    /<!-- SEO-PAGE-ROOT-START -->[\s\S]*?<!-- SEO-PAGE-ROOT-END -->/,
    renderSeoPageShellHtml(page),
  );

  return out;
}

export function findSeoPageByPath(pathname: string): SeoPageConfig | null {
  const cleaned = pathname.replace(/^\/+|\/+$/g, '').toLowerCase();
  if (!cleaned) return null;
  return SEO_SUBPAGES.find((p) => p.slug === cleaned) ?? null;
}
