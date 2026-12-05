import * as THREE from 'three';

export interface ProceduralTextureSet {
  asphalt: THREE.CanvasTexture;
  asphaltRoughness: THREE.CanvasTexture;
  asphaltNormal: THREE.CanvasTexture;
  crosswalk: THREE.CanvasTexture;
  carbonFiber: THREE.CanvasTexture;
  tireTread: THREE.CanvasTexture;
  brakeRotor: THREE.CanvasTexture;
  grilleMesh: THREE.CanvasTexture;
  curb: THREE.CanvasTexture;
  barrier: THREE.CanvasTexture;
  startFinish: THREE.CanvasTexture;
  buildings: THREE.CanvasTexture[];
  buildingEmissives: THREE.CanvasTexture[];
  buildingPodium: THREE.CanvasTexture;
  urbanGround: THREE.CanvasTexture;
  treeBark: THREE.CanvasTexture;
  treeBarkBump: THREE.CanvasTexture;
  treeLeafCluster: THREE.CanvasTexture;
  planterSoil: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  smokePuff: THREE.CanvasTexture;
  headlightBeam: THREE.CanvasTexture;
  glowHalo: THREE.CanvasTexture;
  sky: THREE.CanvasTexture;
  dispose: () => void;
}

function configureColorTexture(
  tex: THREE.CanvasTexture,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
  isLinear = false,
): THREE.CanvasTexture {
  tex.colorSpace = isLinear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const anisotropy = Math.min(8, Math.max(1, maxAnisotropy));

  // 1. Rainy Urban Asphalt (Dark wet tarmac Albedo, Damp-to-Puddle Roughness Map, Tactile Aggregate Normal Map)
  const asphaltCanvas = document.createElement('canvas');
  asphaltCanvas.width = 512;
  asphaltCanvas.height = 512;
  const actx = asphaltCanvas.getContext('2d')!;
  actx.fillStyle = '#121722';
  actx.fillRect(0, 0, 512, 512);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 512;
  roughCanvas.height = 512;
  const rctx = roughCanvas.getContext('2d')!;
  rctx.fillStyle = '#A4A4A4';
  rctx.fillRect(0, 0, 512, 512);

  // Balanced asphalt aggregate heightfield (gives realistic road texture without harsh gravel noise)
  const texSize = 512;
  const heightField = new Float32Array(texSize * texSize);
  let roadSeed = 4242;
  const roadRand = () => {
    roadSeed = (roadSeed * 16807) % 2147483647;
    return (roadSeed - 1) / 2147483646;
  };

  for (let y = 0; y < texSize; y++) {
    for (let x = 0; x < texSize; x++) {
      const nx = (x / texSize) * Math.PI * 2;
      const ny = (y / texSize) * Math.PI * 2;
      const macro =
        Math.sin(nx * 2 + ny) * 0.045 +
        Math.cos(nx * 3 - ny * 2) * 0.035;
      const grain = (roadRand() - 0.5) * 0.36;
      heightField[y * texSize + x] = 0.5 + macro + grain;
    }
  }

  // Fine asphalt pebble aggregate across tarmac & roughness map
  for (let i = 0; i < 15000; i++) {
    const x = Math.floor(roadRand() * 512);
    const y = Math.floor(roadRand() * 512);
    const sz = roadRand() < 0.22 ? 2 : 1;
    const shade = 15 + Math.floor(roadRand() * 19);
    actx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 10})`;
    actx.fillRect(x, y, sz, sz);

    const rShade = 138 + Math.floor(roadRand() * 70);
    rctx.fillStyle = `rgb(${rShade}, ${rShade}, ${rShade})`;
    rctx.fillRect(x, y, sz, sz);
  }

  // Rain-slicked, traffic-worn tire tracks in both lanes
  [146, 366].forEach((cx) => {
    const laneGrad = actx.createLinearGradient(cx - 66, 0, cx + 66, 0);
    laneGrad.addColorStop(0, 'rgba(6, 9, 15, 0)');
    laneGrad.addColorStop(0.5, 'rgba(6, 9, 15, 0.42)');
    laneGrad.addColorStop(1, 'rgba(6, 9, 15, 0)');
    actx.fillStyle = laneGrad;
    actx.fillRect(cx - 66, 0, 132, 512);

    const rLaneGrad = rctx.createLinearGradient(cx - 66, 0, cx + 66, 0);
    rLaneGrad.addColorStop(0, 'rgba(135, 135, 135, 0)');
    rLaneGrad.addColorStop(0.5, 'rgba(95, 95, 95, 0.52)');
    rLaneGrad.addColorStop(1, 'rgba(135, 135, 135, 0)');
    rctx.fillStyle = rLaneGrad;
    rctx.fillRect(cx - 66, 0, 132, 512);
  });

  // Soft shallow rainwater pooling variation in roughness (seam-wrapped)
  [
    [138, 120, 74],
    [372, 270, 82],
    [152, 405, 68],
    [354, 72, 64],
  ].forEach(([px, py, rad]) => {
    [0, -512, 512].forEach((oy) => {
      const pGrad = rctx.createRadialGradient(px, py + oy, 6, px, py + oy, rad);
      pGrad.addColorStop(0, 'rgba(72, 72, 72, 0.58)');
      pGrad.addColorStop(0.65, 'rgba(96, 96, 96, 0.28)');
      pGrad.addColorStop(1, 'rgba(128, 128, 128, 0)');
      rctx.fillStyle = pGrad;
      rctx.beginPath();
      rctx.arc(px, py + oy, rad, 0, Math.PI * 2);
      rctx.fill();
    });
  });

  // Subtle crimson-amber urban center strip wash + double golden-amber median lines
  const medianGrad = actx.createLinearGradient(226, 0, 286, 0);
  medianGrad.addColorStop(0, 'rgba(130, 38, 32, 0)');
  medianGrad.addColorStop(0.5, 'rgba(130, 38, 32, 0.26)');
  medianGrad.addColorStop(1, 'rgba(130, 38, 32, 0)');
  actx.fillStyle = medianGrad;
  actx.fillRect(226, 0, 60, 512);

  // Crisp edge lane lines & double golden center lines
  actx.fillStyle = 'rgba(226, 232, 240, 0.92)';
  actx.fillRect(16, 0, 9, 512);
  actx.fillRect(487, 0, 9, 512);

  actx.fillStyle = '#F59E0B';
  actx.fillRect(247, 0, 5, 512);
  actx.fillRect(260, 0, 5, 512);

  // Subtle forward lane arrows painted in left/right lanes
  actx.fillStyle = 'rgba(226, 232, 240, 0.84)';
  [128, 384].forEach((ax, idx) => {
    const ay = idx === 0 ? 150 : 370;
    actx.beginPath();
    actx.moveTo(ax, ay - 36);
    actx.lineTo(ax - 18, ay - 6);
    actx.lineTo(ax - 7, ay - 6);
    actx.lineTo(ax - 7, ay + 34);
    actx.lineTo(ax + 7, ay + 34);
    actx.lineTo(ax + 7, ay - 6);
    actx.lineTo(ax + 18, ay - 6);
    actx.closePath();
    actx.fill();
  });

  // Convert heightField to balanced tangent-space Normal Map for tactile asphalt grain
  const normalCanvas = document.createElement('canvas');
  normalCanvas.width = texSize;
  normalCanvas.height = texSize;
  const nctx = normalCanvas.getContext('2d')!;
  const normImg = nctx.createImageData(texSize, texSize);
  const strength = 1.38;
  for (let y = 0; y < texSize; y++) {
    const yPrev = (y - 1 + texSize) % texSize;
    const yNext = (y + 1) % texSize;
    for (let x = 0; x < texSize; x++) {
      const xPrev = (x - 1 + texSize) % texSize;
      const xNext = (x + 1) % texSize;
      const dX = (heightField[y * texSize + xNext] - heightField[y * texSize + xPrev]) * strength;
      const dY = (heightField[yNext * texSize + x] - heightField[yPrev * texSize + x]) * strength;
      const invLen = 1 / Math.sqrt(dX * dX + dY * dY + 1);
      const idx = (y * texSize + x) * 4;
      normImg.data[idx] = Math.round((-dX * invLen * 0.5 + 0.5) * 255);
      normImg.data[idx + 1] = Math.round((-dY * invLen * 0.5 + 0.5) * 255);
      normImg.data[idx + 2] = Math.round((invLen * 0.5 + 0.5) * 255);
      normImg.data[idx + 3] = 255;
    }
  }
  nctx.putImageData(normImg, 0, 0);

  const asphalt = configureColorTexture(new THREE.CanvasTexture(asphaltCanvas), anisotropy, 1, 1);
  const asphaltRoughness = configureColorTexture(
    new THREE.CanvasTexture(roughCanvas),
    anisotropy,
    1,
    1,
    true,
  );
  const asphaltNormal = configureColorTexture(
    new THREE.CanvasTexture(normalCanvas),
    anisotropy,
    1,
    1,
    true,
  );

  // 1b. Urban Zebra Crosswalk Decal Strip Texture (for intersections & start zones)
  const cwCanvas = document.createElement('canvas');
  cwCanvas.width = 512;
  cwCanvas.height = 128;
  const cwCtx = cwCanvas.getContext('2d')!;
  cwCtx.clearRect(0, 0, 512, 128);
  const stripeCount = 12;
  const cwPitch = 512 / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    const sx = i * cwPitch + 6;
    const sw = cwPitch - 14;
    const gradCw = cwCtx.createLinearGradient(0, 12, 0, 116);
    gradCw.addColorStop(0, 'rgba(226, 232, 240, 0.88)');
    gradCw.addColorStop(0.5, 'rgba(241, 245, 249, 0.94)');
    gradCw.addColorStop(1, 'rgba(203, 213, 225, 0.86)');
    cwCtx.fillStyle = gradCw;
    cwCtx.fillRect(sx, 12, sw, 104);
  }
  // Subtle tire-wear scuffs across crosswalk bars
  [146, 366].forEach((tx) => {
    const wear = cwCtx.createLinearGradient(tx - 46, 0, tx + 46, 0);
    wear.addColorStop(0, 'rgba(15, 20, 28, 0)');
    wear.addColorStop(0.5, 'rgba(15, 20, 28, 0.42)');
    wear.addColorStop(1, 'rgba(15, 20, 28, 0)');
    cwCtx.fillStyle = wear;
    cwCtx.fillRect(tx - 46, 0, 92, 128);
  });
  const crosswalk = configureColorTexture(new THREE.CanvasTexture(cwCanvas), anisotropy, 1, 1);
  crosswalk.wrapS = THREE.ClampToEdgeWrapping;
  crosswalk.wrapT = THREE.ClampToEdgeWrapping;

  // 2. Woven Carbon Fiber Texture for Aero Splitters, Diffuser & GT Wing
  const cfCanvas = document.createElement('canvas');
  cfCanvas.width = 64;
  cfCanvas.height = 64;
  const cfCtx = cfCanvas.getContext('2d')!;
  cfCtx.fillStyle = '#12151C';
  cfCtx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 8) {
    for (let x = 0; x < 64; x += 8) {
      const diag = ((x + y) / 8) % 2 === 0;
      cfCtx.fillStyle = diag ? '#1F2430' : '#0D1016';
      cfCtx.fillRect(x, y, 4, 8);
      cfCtx.fillStyle = diag ? '#2A3040' : '#161A22';
      cfCtx.fillRect(x + 4, y, 4, 8);
    }
  }
  const carbonFiber = configureColorTexture(new THREE.CanvasTexture(cfCanvas), anisotropy, 6, 6);

  // 3. Red-and-white racing curb texture
  const curbCanvas = document.createElement('canvas');
  curbCanvas.width = 128;
  curbCanvas.height = 256;
  const cctx = curbCanvas.getContext('2d')!;
  cctx.fillStyle = '#DC2626';
  cctx.fillRect(0, 0, 128, 128);
  cctx.fillStyle = '#F1F5F9';
  cctx.fillRect(0, 128, 128, 128);
  cctx.fillStyle = 'rgba(0,0,0,0.22)';
  cctx.fillRect(0, 0, 20, 256);
  const curb = configureColorTexture(new THREE.CanvasTexture(curbCanvas), anisotropy);

  // 4. Concrete barrier texture with hazard band
  const barrierCanvas = document.createElement('canvas');
  barrierCanvas.width = 256;
  barrierCanvas.height = 128;
  const bctx = barrierCanvas.getContext('2d')!;
  bctx.fillStyle = '#334155';
  bctx.fillRect(0, 0, 256, 128);
  bctx.fillStyle = '#1E293B';
  bctx.fillRect(0, 88, 256, 40);
  bctx.fillStyle = '#EA580C';
  bctx.fillRect(0, 14, 128, 16);
  bctx.fillStyle = '#E2E8F0';
  bctx.fillRect(128, 14, 128, 16);
  const barrier = configureColorTexture(new THREE.CanvasTexture(barrierCanvas), anisotropy);

  // 5. Start / Finish Checkered Strip
  const sfCanvas = document.createElement('canvas');
  sfCanvas.width = 512;
  sfCanvas.height = 128;
  const sfctx = sfCanvas.getContext('2d')!;
  const sq = 32;
  for (let y = 0; y < 128; y += sq) {
    for (let x = 0; x < 512; x += sq) {
      const even = ((x / sq) + (y / sq)) % 2 === 0;
      sfctx.fillStyle = even ? '#F8FAFC' : '#0F172A';
      sfctx.fillRect(x, y, sq, sq);
    }
  }
  sfctx.fillStyle = '#F97316';
  sfctx.fillRect(0, 0, 512, 10);
  sfctx.fillRect(0, 118, 512, 10);
  const startFinish = configureColorTexture(new THREE.CanvasTexture(sfCanvas), anisotropy);

  // 6. Four Architectural Skyscraper Facade Styles (Albedo + Crisp Window-Only Emissive Maps)
  const buildings: THREE.CanvasTexture[] = [];
  const buildingEmissives: THREE.CanvasTexture[] = [];

  for (let variant = 0; variant < 4; variant++) {
    const w = 512;
    const h = 1024;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;

    const eCanvas = document.createElement('canvas');
    eCanvas.width = w;
    eCanvas.height = h;
    const eCtx = eCanvas.getContext('2d')!;
    eCtx.fillStyle = '#000000';
    eCtx.fillRect(0, 0, w, h);

    // Base structural cladding / curtain wall tone
    const baseCladding = ['#161F30', '#1C2029', '#131B26', '#211F24'][variant];
    ctx.fillStyle = baseCladding;
    ctx.fillRect(0, 0, w, h);

    // Architectural grid proportions per facade archetype
    const cols = [10, 8, 12, 8][variant];
    const rows = [28, 22, 32, 24][variant];
    const cellW = w / cols;
    const cellH = h / rows;

    // Subtle vertical cladding seam / structural pilaster background
    for (let c = 0; c < cols; c++) {
      const shade = c % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.14)';
      ctx.fillStyle = shade;
      ctx.fillRect(c * cellW, 0, cellW, h);
    }

    for (let r = 0; r < rows; r++) {
      const isMechFloor =
        (variant === 0 && (r === 9 || r === 19)) ||
        (variant === 2 && (r === 10 || r === 21));
      const isSkyLobby = variant === 0 && r === 14;

      if (isMechFloor) {
        // Louvered mechanical equipment floor (dark vents + subtle warning band)
        ctx.fillStyle = '#0B0F17';
        ctx.fillRect(0, r * cellH, w, cellH);
        ctx.fillStyle = '#1E293B';
        for (let lx = 6; lx < w; lx += 14) {
          ctx.fillRect(lx, r * cellH + 5, 7, cellH - 10);
        }
        continue;
      }

      // Horizontal floor spandrel beam & metallic sill highlight
      const spandrelH = variant === 1 ? 12 : 8;
      ctx.fillStyle = variant === 1 ? '#29303D' : '#0E1522';
      ctx.fillRect(0, r * cellH, w, spandrelH);
      ctx.fillStyle = variant === 1 ? 'rgba(226, 200, 150, 0.16)' : 'rgba(148, 163, 184, 0.12)';
      ctx.fillRect(0, r * cellH + spandrelH, w, 2);

      // Coherent floor occupancy (clusters of lit offices / apartments)
      const floorOccupancy = isSkyLobby ? 0.88 : 0.22 + ((r * 37 + variant * 13) % 10) * 0.055;
      const roomRun = 2 + ((r * 7 + variant) % 3);
      let suiteLit = false;
      let suiteWarm = true;
      let suiteAlpha = 0.7;

      for (let c = 0; c < cols; c++) {
        if (c % roomRun === 0) {
          suiteLit = Math.random() < floorOccupancy;
          suiteWarm = variant === 3 ? Math.random() < 0.82 : Math.random() < 0.56;
          suiteAlpha = 0.45 + Math.random() * 0.48;
        }

        const winPadX = variant === 1 ? 7 : 4;
        const winX = c * cellW + winPadX;
        const winY = r * cellH + spandrelH + 3;
        const winW = cellW - winPadX * 2;
        const winH = cellH - spandrelH - 5;

        if (suiteLit) {
          // Warm tungsten office / cool daylight LED / cyan tech glow
          const tint =
            variant === 2 && !suiteWarm
              ? `rgba(103, 232, 249, ${suiteAlpha})`
              : suiteWarm
                ? `rgba(253, 224, 155, ${suiteAlpha})`
                : `rgba(186, 230, 253, ${suiteAlpha})`;
          ctx.fillStyle = tint;
          ctx.fillRect(winX, winY, winW, winH);

          // Subtle interior ceiling fixture bar & blinds shadow at top 25%
          ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
          ctx.fillRect(winX, winY + winH * 0.68, winW, winH * 0.32);

          eCtx.fillStyle = tint;
          eCtx.fillRect(winX, winY, winW, winH * 0.88);
        } else {
          // Dark tinted architectural glass with subtle sky reflection gradient
          const glassGrad = ctx.createLinearGradient(0, winY, 0, winY + winH);
          glassGrad.addColorStop(0, variant === 0 ? '#24354F' : '#1E293B');
          glassGrad.addColorStop(1, '#0D131F');
          ctx.fillStyle = glassGrad;
          ctx.fillRect(winX, winY, winW, winH);
        }

        // Fine inner window mullion divider
        if (variant !== 1 && winW > 22) {
          ctx.fillStyle = 'rgba(12, 16, 24, 0.68)';
          ctx.fillRect(winX + winW * 0.5 - 1, winY, 2, winH);
          eCtx.fillStyle = '#000000';
          eCtx.fillRect(winX + winW * 0.5 - 1, winY, 2, winH);
        }

        // Residential balcony guardrail bar on variant 3
        if (variant === 3 && c % 2 === 1) {
          ctx.fillStyle = '#0B0E14';
          ctx.fillRect(c * cellW + 2, winY + winH - 7, cellW - 4, 4);
          eCtx.fillStyle = '#000000';
          eCtx.fillRect(c * cellW + 2, winY + winH - 7, cellW - 4, 4);
        }
      }

      // Vertical corner mullions / concrete piers
      if (variant === 1 || variant === 2) {
        ctx.fillStyle = variant === 1 ? '#2E3440' : '#0F172A';
        ctx.fillRect(0, r * cellH, 10, cellH);
        ctx.fillRect(w - 10, r * cellH, 10, cellH);
        eCtx.fillStyle = '#000000';
        eCtx.fillRect(0, r * cellH, 10, cellH);
        eCtx.fillRect(w - 10, r * cellH, 10, cellH);
      }
    }

    // Subtle structural accent LED vertical rib on tech tower variant 2
    if (variant === 2) {
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(14, 0, 3, h);
      ctx.fillRect(w - 17, 0, 3, h);
      eCtx.fillStyle = '#38BDF8';
      eCtx.fillRect(14, 0, 3, h);
      eCtx.fillRect(w - 17, 0, 3, h);
    }

    buildings.push(configureColorTexture(new THREE.CanvasTexture(canvas), anisotropy));
    buildingEmissives.push(configureColorTexture(new THREE.CanvasTexture(eCanvas), anisotropy));
  }

  // 6b. Street-Level Retail & Grand Lobby Podium Facade
  const podCanvas = document.createElement('canvas');
  podCanvas.width = 512;
  podCanvas.height = 256;
  const pCtx = podCanvas.getContext('2d')!;
  pCtx.fillStyle = '#141923';
  pCtx.fillRect(0, 0, 512, 256);

  // Granite mezzanine frieze & warm cornice bar
  pCtx.fillStyle = '#262E3D';
  pCtx.fillRect(0, 0, 512, 34);
  pCtx.fillStyle = '#F59E0B';
  pCtx.fillRect(0, 34, 512, 5);

  // Ground-floor double-height glass arcade bays separated by stone columns
  const podCols = 6;
  const podBayW = 512 / podCols;
  for (let i = 0; i < podCols; i++) {
    const bx = i * podBayW;
    // Stone column pier
    pCtx.fillStyle = '#222938';
    pCtx.fillRect(bx, 39, 14, 217);
    // Warm lit storefront / lobby glass
    const storeGrad = pCtx.createLinearGradient(0, 52, 0, 240);
    storeGrad.addColorStop(0, i % 2 === 0 ? 'rgba(253, 224, 155, 0.85)' : 'rgba(186, 230, 253, 0.72)');
    storeGrad.addColorStop(0.55, 'rgba(30, 41, 59, 0.92)');
    storeGrad.addColorStop(1, '#0F172A');
    pCtx.fillStyle = storeGrad;
    pCtx.fillRect(bx + 16, 48, podBayW - 20, 192);
    // Transom mullion
    pCtx.fillStyle = '#0B0F17';
    pCtx.fillRect(bx + 16, 128, podBayW - 20, 6);
  }
  // Granite base plinth
  pCtx.fillStyle = '#0B0E14';
  pCtx.fillRect(0, 236, 512, 20);
  const buildingPodium = configureColorTexture(new THREE.CanvasTexture(podCanvas), anisotropy, 2, 1);

  // 6c. Urban City Block & Plaza Sidewalk Ground Grid
  const ugCanvas = document.createElement('canvas');
  ugCanvas.width = 512;
  ugCanvas.height = 512;
  const uCtx = ugCanvas.getContext('2d')!;
  uCtx.fillStyle = '#0F141D';
  uCtx.fillRect(0, 0, 512, 512);
  // Subtle cross-street dark avenues
  uCtx.fillStyle = '#090C12';
  uCtx.fillRect(0, 0, 512, 36);
  uCtx.fillRect(0, 246, 512, 24);
  uCtx.fillRect(0, 0, 36, 512);
  uCtx.fillRect(246, 0, 24, 512);
  // Concrete sidewalk curbs around city blocks
  uCtx.strokeStyle = '#252E3E';
  uCtx.lineWidth = 4;
  uCtx.strokeRect(40, 40, 202, 202);
  uCtx.strokeRect(274, 40, 234, 202);
  uCtx.strokeRect(40, 274, 202, 234);
  uCtx.strokeRect(274, 274, 234, 234);
  // Faint plaza tile grid
  uCtx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
  uCtx.lineWidth = 1;
  for (let p = 64; p < 512; p += 32) {
    uCtx.beginPath();
    uCtx.moveTo(p, 0);
    uCtx.lineTo(p, 512);
    uCtx.stroke();
    uCtx.beginPath();
    uCtx.moveTo(0, p);
    uCtx.lineTo(512, p);
    uCtx.stroke();
  }
  const urbanGround = configureColorTexture(new THREE.CanvasTexture(ugCanvas), anisotropy, 16, 16);

  // 7. Soft Radial Contact Shadow under cars
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 256;
  shadowCanvas.height = 256;
  const sctx = shadowCanvas.getContext('2d')!;
  const grad = sctx.createRadialGradient(128, 128, 22, 128, 128, 124);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.92)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.48)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 256, 256);
  const contactShadow = new THREE.CanvasTexture(shadowCanvas);
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  contactShadow.needsUpdate = true;

  // 8. Soft Feathered Smoke Puff Sprite Texture
  const smokeCanvas = document.createElement('canvas');
  smokeCanvas.width = 128;
  smokeCanvas.height = 128;
  const smCtx = smokeCanvas.getContext('2d')!;
  const smGrad = smCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
  smGrad.addColorStop(0, 'rgba(226, 232, 240, 0.72)');
  smGrad.addColorStop(0.45, 'rgba(203, 213, 225, 0.34)');
  smGrad.addColorStop(1, 'rgba(203, 213, 225, 0)');
  smCtx.fillStyle = smGrad;
  smCtx.fillRect(0, 0, 128, 128);
  const smokePuff = new THREE.CanvasTexture(smokeCanvas);
  smokePuff.colorSpace = THREE.SRGBColorSpace;
  smokePuff.needsUpdate = true;

  // 9. Headlight Asphalt Projection Cone Texture (crisp xenon core + warm halo rim)
  const beamCanvas = document.createElement('canvas');
  beamCanvas.width = 256;
  beamCanvas.height = 256;
  const bmCtx = beamCanvas.getContext('2d')!;
  bmCtx.clearRect(0, 0, 256, 256);
  const bmGrad = bmCtx.createLinearGradient(0, 256, 0, 0);
  bmGrad.addColorStop(0, 'rgba(240, 249, 255, 0.64)');
  bmGrad.addColorStop(0.45, 'rgba(210, 232, 255, 0.24)');
  bmGrad.addColorStop(1, 'rgba(186, 230, 253, 0)');
  bmCtx.fillStyle = bmGrad;
  bmCtx.beginPath();
  bmCtx.moveTo(92, 256);
  bmCtx.lineTo(164, 256);
  bmCtx.lineTo(250, 0);
  bmCtx.lineTo(6, 0);
  bmCtx.closePath();
  bmCtx.fill();
  const headlightBeam = new THREE.CanvasTexture(beamCanvas);
  headlightBeam.colorSpace = THREE.SRGBColorSpace;
  headlightBeam.needsUpdate = true;

  // 10. Soft Additive Glow Halo (for headlights, tailglow, streetlights)
  const haloCanvas = document.createElement('canvas');
  haloCanvas.width = 128;
  haloCanvas.height = 128;
  const hCtx = haloCanvas.getContext('2d')!;
  const hGrad = hCtx.createRadialGradient(64, 64, 2, 64, 64, 62);
  hGrad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
  hGrad.addColorStop(0.28, 'rgba(255, 235, 200, 0.45)');
  hGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  hCtx.fillStyle = hGrad;
  hCtx.fillRect(0, 0, 128, 128);
  const glowHalo = new THREE.CanvasTexture(haloCanvas);
  glowHalo.colorSpace = THREE.SRGBColorSpace;
  glowHalo.needsUpdate = true;

  // 11. Stormy Metropolitan Night Sky Dome with Moonlit Clouds & Horizon City Glow
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 512;
  skyCanvas.height = 512;
  const skyCtx = skyCanvas.getContext('2d')!;
  const skyGrad = skyCtx.createLinearGradient(0, 0, 0, 512);
  skyGrad.addColorStop(0.0, '#03050B');
  skyGrad.addColorStop(0.32, '#080E1D');
  skyGrad.addColorStop(0.62, '#101B32');
  skyGrad.addColorStop(0.84, '#1B2844');
  skyGrad.addColorStop(0.92, '#2B2B45');
  skyGrad.addColorStop(1.0, '#0A0E17');
  skyCtx.fillStyle = skyGrad;
  skyCtx.fillRect(0, 0, 512, 512);

  let skySeed = 9001;
  const skyRand = () => {
    skySeed = (skySeed * 16807) % 2147483647;
    return (skySeed - 1) / 2147483646;
  };

  // Faint high-altitude stars above cloud deck
  for (let i = 0; i < 140; i++) {
    const sx = skyRand() * 512;
    const sy = skyRand() * 210;
    const alpha = 0.12 + skyRand() * 0.45;
    skyCtx.fillStyle = `rgba(219, 234, 254, ${alpha})`;
    skyCtx.fillRect(sx, sy, skyRand() < 0.2 ? 2 : 1, skyRand() < 0.2 ? 2 : 1);
  }

  // Dramatic stormy moonlit night cloud wisps wrapping seamlessly horizontally
  for (let i = 0; i < 75; i++) {
    const cx = skyRand() * 512;
    const cy = 120 + skyRand() * 290;
    const rx = 40 + skyRand() * 90;
    const ry = 10 + skyRand() * 24;
    const isNearHorizon = cy > 315;
    const alpha = 0.05 + skyRand() * 0.11;
    const cloudCol = isNearHorizon
      ? `rgba(88, 92, 128, ${alpha})`
      : `rgba(38, 56, 94, ${alpha})`;
    [-512, 0, 512].forEach((ox) => {
      const cGrad = skyCtx.createRadialGradient(cx + ox, cy, 4, cx + ox, cy, rx);
      cGrad.addColorStop(0, cloudCol);
      cGrad.addColorStop(1, 'rgba(10, 16, 30, 0)');
      skyCtx.save();
      skyCtx.translate(cx + ox, cy);
      skyCtx.scale(1, ry / rx);
      skyCtx.translate(-(cx + ox), -cy);
      skyCtx.fillStyle = cGrad;
      skyCtx.beginPath();
      skyCtx.arc(cx + ox, cy, rx, 0, Math.PI * 2);
      skyCtx.fill();
      skyCtx.restore();
    });
  }

  const sky = new THREE.CanvasTexture(skyCanvas);
  sky.colorSpace = THREE.SRGBColorSpace;
  sky.wrapS = THREE.RepeatWrapping;
  sky.wrapT = THREE.ClampToEdgeWrapping;
  sky.needsUpdate = true;

  // 12. Semi-Slick Racing Tire Tread + Sidewall Motorsport Stripe
  const tireCanvas = document.createElement('canvas');
  tireCanvas.width = 256;
  tireCanvas.height = 256;
  const tCtx = tireCanvas.getContext('2d')!;
  tCtx.fillStyle = '#15181F';
  tCtx.fillRect(0, 0, 256, 256);
  // Subtle rubber grain
  for (let i = 0; i < 1800; i++) {
    const shade = 18 + Math.floor(Math.random() * 14);
    tCtx.fillStyle = `rgb(${shade}, ${shade + 2}, ${shade + 6})`;
    tCtx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  // Circumferential racing tread grooves (Lathe U wraps around, V runs across profile)
  tCtx.fillStyle = '#0B0D11';
  tCtx.fillRect(0, 88, 256, 7);
  tCtx.fillRect(0, 125, 256, 6);
  tCtx.fillRect(0, 161, 256, 7);
  // Diagonal shoulder sipes for clear rotational feedback
  tCtx.strokeStyle = '#0C0E13';
  tCtx.lineWidth = 4;
  for (let x = 0; x < 256; x += 16) {
    tCtx.beginPath();
    tCtx.moveTo(x, 60);
    tCtx.lineTo(x + 8, 86);
    tCtx.stroke();
    tCtx.beginPath();
    tCtx.moveTo(x + 8, 170);
    tCtx.lineTo(x, 196);
    tCtx.stroke();
  }
  // Motorsport sidewall arc dashes (makes high-speed wheel spin visually legible)
  tCtx.fillStyle = '#F97316';
  for (let x = 12; x < 256; x += 64) {
    tCtx.fillRect(x, 22, 34, 6);
    tCtx.fillRect(x, 228, 34, 6);
  }
  const tireTread = configureColorTexture(new THREE.CanvasTexture(tireCanvas), anisotropy, 1, 1);

  // 13. Cross-Drilled Carbon-Ceramic Brake Rotor
  const rotorCanvas = document.createElement('canvas');
  rotorCanvas.width = 256;
  rotorCanvas.height = 256;
  const roCtx = rotorCanvas.getContext('2d')!;
  roCtx.fillStyle = '#64748B';
  roCtx.fillRect(0, 0, 256, 256);
  for (let r = 40; r < 124; r += 4) {
    roCtx.strokeStyle = r % 8 === 0 ? '#94A3B8' : '#475569';
    roCtx.lineWidth = 1.5;
    roCtx.beginPath();
    roCtx.arc(128, 128, r, 0, Math.PI * 2);
    roCtx.stroke();
  }
  roCtx.fillStyle = '#1E293B';
  for (let a = 0; a < 12; a++) {
    const baseAngle = (a / 12) * Math.PI * 2;
    for (let k = 0; k < 4; k++) {
      const rr = 66 + k * 14;
      const ang = baseAngle + k * 0.08;
      roCtx.beginPath();
      roCtx.arc(128 + Math.cos(ang) * rr, 128 + Math.sin(ang) * rr, 3.2, 0, Math.PI * 2);
      roCtx.fill();
    }
  }
  const brakeRotor = new THREE.CanvasTexture(rotorCanvas);
  brakeRotor.colorSpace = THREE.SRGBColorSpace;
  brakeRotor.needsUpdate = true;

  // 14. Honeycomb Intake Grille Mesh
  const gCanvas = document.createElement('canvas');
  gCanvas.width = 64;
  gCanvas.height = 64;
  const gCtx = gCanvas.getContext('2d')!;
  gCtx.fillStyle = '#06080C';
  gCtx.fillRect(0, 0, 64, 64);
  gCtx.strokeStyle = '#1E2532';
  gCtx.lineWidth = 2;
  for (let y = 0; y < 64; y += 8) {
    for (let x = 0; x < 64; x += 8) {
      gCtx.strokeRect(x + ((y / 8) % 2) * 4, y, 6, 6);
    }
  }
  const grilleMesh = configureColorTexture(new THREE.CanvasTexture(gCanvas), anisotropy, 8, 2);

  // 15. Organic Furrowed Tree Bark (Albedo + Linear Bump Map)
  const barkCanvas = document.createElement('canvas');
  barkCanvas.width = 256;
  barkCanvas.height = 256;
  const bkCtx = barkCanvas.getContext('2d')!;
  bkCtx.fillStyle = '#33261E';
  bkCtx.fillRect(0, 0, 256, 256);

  const barkBumpCanvas = document.createElement('canvas');
  barkBumpCanvas.width = 256;
  barkBumpCanvas.height = 256;
  const bbCtx = barkBumpCanvas.getContext('2d')!;
  bbCtx.fillStyle = '#808080';
  bbCtx.fillRect(0, 0, 256, 256);

  // Deterministic pseudo-random helper for repeatable organic bark grain
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Vertical sinuous bark ridges & deep dark fissures
  for (let i = 0; i < 140; i++) {
    const baseX = rand() * 256;
    const width = 2 + rand() * 6;
    const isCrevice = rand() < 0.45;
    bkCtx.strokeStyle = isCrevice
      ? `rgba(18, 12, 9, ${0.42 + rand() * 0.42})`
      : `rgba(${68 + Math.floor(rand() * 24)}, ${53 + Math.floor(rand() * 18)}, ${42 + Math.floor(rand() * 14)}, ${0.28 + rand() * 0.35})`;
    bbCtx.strokeStyle = isCrevice
      ? `rgba(24, 24, 24, ${0.55 + rand() * 0.35})`
      : `rgba(218, 218, 218, ${0.35 + rand() * 0.4})`;
    bkCtx.lineWidth = width;
    bbCtx.lineWidth = width;

    const drawRidge = (offsetX: number) => {
      bkCtx.beginPath();
      bbCtx.beginPath();
      let cx = baseX + offsetX;
      bkCtx.moveTo(cx, 0);
      bbCtx.moveTo(cx, 0);
      for (let y = 16; y <= 256; y += 16) {
        cx += (rand() - 0.5) * 6;
        bkCtx.lineTo(cx, y);
        bbCtx.lineTo(cx, y);
      }
      bkCtx.stroke();
      bbCtx.stroke();
    };
    drawRidge(0);
    if (baseX < 18) drawRidge(256);
    if (baseX > 238) drawRidge(-256);
  }

  // Subtle weathered bark speckles & faint urban moss/lichen flecks
  for (let i = 0; i < 650; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const w = 1 + rand() * 3;
    const h = 2 + rand() * 8;
    if (rand() < 0.16) {
      bkCtx.fillStyle = `rgba(48, 66, 40, ${0.18 + rand() * 0.22})`;
    } else {
      const v = 25 + Math.floor(rand() * 48);
      bkCtx.fillStyle = `rgba(${v + 16}, ${v + 8}, ${v}, 0.24)`;
    }
    bkCtx.fillRect(x, y, w, h);
    const bv = 55 + Math.floor(rand() * 145);
    bbCtx.fillStyle = `rgba(${bv}, ${bv}, ${bv}, 0.25)`;
    bbCtx.fillRect(x, y, w, h);
  }
  const treeBark = configureColorTexture(new THREE.CanvasTexture(barkCanvas), anisotropy, 2, 3);
  const treeBarkBump = configureColorTexture(
    new THREE.CanvasTexture(barkBumpCanvas),
    anisotropy,
    2,
    3,
    true,
  );

  // 16. Botanical Leaf-Cluster Alpha-Cutout Sprig (512x512 crisp overlapping foliage)
  const leafCanvas = document.createElement('canvas');
  leafCanvas.width = 512;
  leafCanvas.height = 512;
  const lCtx = leafCanvas.getContext('2d')!;
  lCtx.clearRect(0, 0, 512, 512);

  // Fine branching woody twigs radiating from center-base into the cluster
  const twigBranches: Array<[number, number, number, number, number]> = [
    [256, 468, 256, 250, 7],
    [256, 360, 145, 210, 4.5],
    [256, 340, 372, 200, 4.5],
    [256, 270, 185, 118, 3.5],
    [256, 260, 336, 112, 3.5],
    [188, 266, 98, 295, 3],
    [324, 256, 418, 290, 3],
    [256, 215, 256, 86, 3],
  ];
  lCtx.lineCap = 'round';
  twigBranches.forEach(([x0, y0, x1, y1, lw]) => {
    lCtx.strokeStyle = '#36281F';
    lCtx.lineWidth = lw;
    lCtx.beginPath();
    lCtx.moveTo(x0, y0);
    lCtx.quadraticCurveTo((x0 + x1) * 0.5 + (rand() - 0.5) * 28, (y0 + y1) * 0.5, x1, y1);
    lCtx.stroke();
  });

  const drawBotanicalLeaf = (
    cx: number,
    cy: number,
    angle: number,
    length: number,
    width: number,
    baseHex: string,
    tipHex: string,
    veinColor: string,
  ) => {
    lCtx.save();
    lCtx.translate(cx, cy);
    lCtx.rotate(angle);

    const leafGrad = lCtx.createLinearGradient(0, 0, length, 0);
    leafGrad.addColorStop(0, baseHex);
    leafGrad.addColorStop(0.6, tipHex);
    leafGrad.addColorStop(1, tipHex);

    lCtx.fillStyle = leafGrad;
    lCtx.beginPath();
    lCtx.moveTo(0, 0);
    lCtx.bezierCurveTo(length * 0.28, -width * 0.9, length * 0.72, -width * 0.55, length, 0);
    lCtx.bezierCurveTo(length * 0.72, width * 0.55, length * 0.28, width * 0.9, 0, 0);
    lCtx.closePath();
    lCtx.fill();

    // Crisp darker organic leaf rim & central midrib vein
    lCtx.strokeStyle = 'rgba(10, 22, 13, 0.45)';
    lCtx.lineWidth = 1.2;
    lCtx.stroke();

    lCtx.strokeStyle = veinColor;
    lCtx.lineWidth = 1.15;
    lCtx.beginPath();
    lCtx.moveTo(2, 0);
    lCtx.lineTo(length * 0.86, 0);
    lCtx.stroke();

    lCtx.restore();
  };

  // Layer 1 (back / shadowed inner leaves) -> Layer 3 (outer sunlit leaf tips)
  const leafPalettes: Array<[string, string, string]> = [
    ['#15301F', '#20482E', 'rgba(72, 128, 82, 0.42)'],
    ['#1A3D26', '#2C5F3B', 'rgba(92, 148, 96, 0.48)'],
    ['#214A2E', '#366F43', 'rgba(116, 170, 110, 0.52)'],
    ['#295734', '#437D4C', 'rgba(134, 186, 122, 0.56)'],
  ];

  // Generate ~125 natural overlapping leaves clustered along twigs & organic silhouette lobes
  for (let layer = 0; layer < 3; layer++) {
    const count = layer === 0 ? 44 : layer === 1 ? 46 : 36;
    for (let i = 0; i < count; i++) {
      const t = rand();
      const ang = rand() * Math.PI * 2;
      const maxRad = layer === 0 ? 155 : layer === 1 ? 186 : 206;
      const rad = (0.12 + Math.pow(t, 0.72) * 0.88) * maxRad;
      // Slight upward-oval clustering to form natural frond lobes
      const lx = 256 + Math.cos(ang) * rad * 0.98;
      const ly = 256 + Math.sin(ang) * rad * 0.92 - 10;
      const leafAngle = ang + (rand() - 0.5) * 0.95;
      const leafLen = (32 + rand() * 34) * (layer === 2 ? 0.92 : 1.04);
      const leafW = leafLen * (0.34 + rand() * 0.14);
      const palIdx =
        layer === 0 ? Math.floor(rand() * 2) : layer === 1 ? 1 + Math.floor(rand() * 2) : 2 + Math.floor(rand() * 2);
      const [bHex, tHex, vCol] = leafPalettes[palIdx];
      drawBotanicalLeaf(lx, ly, leafAngle, leafLen, leafW, bHex, tHex, vCol);
    }
  }

  const treeLeafCluster = new THREE.CanvasTexture(leafCanvas);
  treeLeafCluster.colorSpace = THREE.SRGBColorSpace;
  treeLeafCluster.anisotropy = anisotropy;
  treeLeafCluster.wrapS = THREE.ClampToEdgeWrapping;
  treeLeafCluster.wrapT = THREE.ClampToEdgeWrapping;
  treeLeafCluster.needsUpdate = true;

  // 17. Urban Planter Dark Mulch Soil + Decorative Cast-Iron Tree Grate
  const soilCanvas = document.createElement('canvas');
  soilCanvas.width = 256;
  soilCanvas.height = 256;
  const slCtx = soilCanvas.getContext('2d')!;
  slCtx.fillStyle = '#1B1410';
  slCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1400; i++) {
    const shade = 20 + Math.floor(rand() * 28);
    slCtx.fillStyle = `rgb(${shade + 12}, ${shade + 5}, ${shade})`;
    slCtx.fillRect(rand() * 256, rand() * 256, 2 + rand() * 4, 2 + rand() * 3);
  }
  // Radial cast-iron architectural tree grate bars & concentric rings
  slCtx.strokeStyle = '#27303F';
  slCtx.lineWidth = 5;
  slCtx.strokeRect(8, 8, 240, 240);
  slCtx.lineWidth = 3;
  [44, 78, 108].forEach((r) => {
    slCtx.beginPath();
    slCtx.arc(128, 128, r, 0, Math.PI * 2);
    slCtx.stroke();
  });
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    slCtx.beginPath();
    slCtx.moveTo(128 + Math.cos(a) * 34, 128 + Math.sin(a) * 34);
    slCtx.lineTo(128 + Math.cos(a) * 116, 128 + Math.sin(a) * 116);
    slCtx.stroke();
  }
  const planterSoil = configureColorTexture(new THREE.CanvasTexture(soilCanvas), anisotropy, 1, 1);

  return {
    asphalt,
    asphaltRoughness,
    asphaltNormal,
    crosswalk,
    carbonFiber,
    tireTread,
    brakeRotor,
    grilleMesh,
    curb,
    barrier,
    startFinish,
    buildings,
    buildingEmissives,
    buildingPodium,
    urbanGround,
    treeBark,
    treeBarkBump,
    treeLeafCluster,
    planterSoil,
    contactShadow,
    smokePuff,
    headlightBeam,
    glowHalo,
    sky,
    dispose: () => {
      asphalt.dispose();
      asphaltRoughness.dispose();
      asphaltNormal.dispose();
      crosswalk.dispose();
      carbonFiber.dispose();
      tireTread.dispose();
      brakeRotor.dispose();
      grilleMesh.dispose();
      curb.dispose();
      barrier.dispose();
      startFinish.dispose();
      buildings.forEach((b) => b.dispose());
      buildingEmissives.forEach((e) => e.dispose());
      buildingPodium.dispose();
      urbanGround.dispose();
      treeBark.dispose();
      treeBarkBump.dispose();
      treeLeafCluster.dispose();
      planterSoil.dispose();
      contactShadow.dispose();
      smokePuff.dispose();
      headlightBeam.dispose();
      glowHalo.dispose();
      sky.dispose();
    },
  };
}
