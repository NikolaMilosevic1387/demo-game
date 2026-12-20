import * as THREE from 'three';
import {
  mergeColoredGeometries,
  makeBoxPart,
  makeCylinderPart,
  makeConePart,
  makeSpherePart,
} from '../utils/geo.js';

/**
 * Builds all iconic, unmistakable Belgrade landmarks along the 3.3km circuit,
 * merged cleanly into minimal draw calls with crisp flat-shaded silhouettes
 * that look incredible through our TSL ink-outline pipeline!
 */
export function buildBelgradeLandmarks(track) {
  const group = new THREE.Group();
  const lm = track.landmarks;
  const staticParts = [];
  const glowParts = []; // Windows / glowing fountain / landmarks at dusk

  const pushLocal = (targetArr, localParts, wx, wy, wz, rotY = 0) => {
    const m = new THREE.Matrix4()
      .makeTranslation(wx, wy, wz)
      .multiply(new THREE.Matrix4().makeRotationY(rotY));
    for (const g of localParts) {
      g.applyMatrix4(m);
      targetArr.push(g);
    }
  };

  // ========================================================================
  // 1. TRG REPUBLIKE: Prince Mihailo Monument & National Theatre
  // ========================================================================
  {
    const p = lm.princeMihailoPos;
    const parts = [
      // Stepped stone plaza plinth
      makeBoxPart(9.5, 0.8, 9.5, 0, 0.4, 0, '#cfc7ba'),
      makeBoxPart(6.5, 1.0, 6.5, 0, 1.3, 0, '#d8d1c5'),
      makeBoxPart(3.8, 4.6, 5.2, 0, 4.1, 0, '#bfb5a4'),
      // Stylized equestrian bronze horse + Prince Mihailo pointing south!
      makeBoxPart(1.3, 1.6, 3.6, 0, 7.6, 0, '#364d47'),
      makeBoxPart(0.9, 1.4, 0.9, 0, 8.8, 1.4, '#364d47', 0.35),
      makeBoxPart(0.32, 1.6, 0.32, -0.45, 6.8, -1.1, '#2b3d38'),
      makeBoxPart(0.32, 1.6, 0.32, 0.45, 6.8, -1.1, '#2b3d38'),
      makeBoxPart(0.32, 1.6, 0.32, -0.45, 6.9, 1.1, '#2b3d38', -0.25),
      makeBoxPart(0.32, 1.6, 0.32, 0.45, 6.8, 1.1, '#2b3d38'),
      // Rider torso + outstretched arm
      makeBoxPart(0.85, 1.7, 0.85, 0, 9.2, -0.1, '#364d47'),
      makeSpherePart(0.38, 7, 6, 0, 10.35, -0.1, '#364d47'),
      makeBoxPart(0.28, 0.28, 1.35, 0.35, 9.6, 0.65, '#364d47', -0.2),
    ];
    pushLocal(staticParts, parts, p.x, p.y - 0.2, p.z, 0.25);
  }

  // National Theatre (Narodno Pozoriste)
  {
    const p = lm.nationalTheatrePos;
    const parts = [
      makeBoxPart(28, 14, 22, 0, 7, 0, '#e0c496'),
      makeBoxPart(30, 1.5, 24, 0, 14.5, 0, '#cbb083'),
      // Pitched terracotta roof
      makeConePart(17.5, 6.5, 4, 0, 18.2, 0, '#a84f3c', 0, Math.PI / 4, 0),
      // Portico entrance columns facing east toward Trg Republike
      makeBoxPart(4.5, 10.5, 15, 15.2, 5.25, 0, '#e8cfa6'),
      makeBoxPart(5.2, 1.4, 16.5, 15.2, 10.9, 0, '#d1b588'),
    ];
    for (let k = -2; k <= 2; k++) {
      parts.push(makeCylinderPart(0.45, 0.5, 9.5, 8, 17.0, 4.8, k * 3.1, '#f0e6d2'));
    }
    pushLocal(staticParts, parts, p.x - 10, p.y - 0.5, p.z, 0.1);
  }

  // ========================================================================
  // 2. TERAZIJE: Palata Albanija & Iconic Hotel Moskva (Art Nouveau Dome!)
  // ========================================================================
  {
    const p = lm.palataAlbanijaPos;
    const parts = [
      // 1940 stepped Art Deco limestone skyscraper
      makeBoxPart(20, 24, 18, 0, 12, 0, '#dfd6c4'),
      makeBoxPart(16, 18, 14, 0, 33, 0, '#e7dfd0'),
      makeBoxPart(11, 8, 10, 0, 46, 0, '#efe8da'),
      makeCylinderPart(0.25, 0.45, 10, 6, 0, 55, 0, '#5a5f64'),
    ];
    // Horizontal Art Deco dark window ribbons
    for (let fl = 0; fl < 9; fl++) {
      const w = fl < 5 ? 20.4 : 16.4;
      const d = fl < 5 ? 18.4 : 14.4;
      parts.push(makeBoxPart(w, 1.6, d, 0, 4.5 + fl * 4.1, 0, '#2c3c4a'));
    }
    pushLocal(staticParts, parts, p.x - 12, p.y - 0.6, p.z, 0.25);
  }

  // Hotel Moskva (Olive-cream ceramic tile facade + green copper domes + golden spire!)
  {
    const p = lm.hotelMoskvaPos;
    const parts = [
      // Grand curved/chamfered corner palace base
      makeBoxPart(26, 16, 20, 0, 8, 0, '#d8d0a6'),
      // Ground floor warm dark arches / rusticated stone
      makeBoxPart(26.6, 4.2, 20.6, 0, 2.1, 0, '#9e9278'),
      // Ornamental green-gold cornice band
      makeBoxPart(27.2, 1.4, 21.2, 0, 16.2, 0, '#5b8a72'),
      // Mansard dark green roof
      makeBoxPart(24.5, 4.5, 18.5, 0, 19.0, 0, '#446e5b'),
      // Iconic Corner Drum & Scalloped Art Nouveau Dome!
      makeCylinderPart(4.8, 5.2, 5.5, 10, -11.5, 19.5, -8.5, '#e8dfb4'),
      makeSpherePart(4.9, 10, 8, -11.5, 22.8, -8.5, '#3b7d65', 1, 1.25, 1),
      makeConePart(1.1, 4.8, 8, -11.5, 30.2, -8.5, '#e8b931'),
      // Secondary side cupola
      makeSpherePart(3.1, 8, 6, 11.0, 22.0, -8.5, '#3b7d65', 1, 1.15, 1),
      makeConePart(0.7, 3.0, 6, 11.0, 26.8, -8.5, '#e8b931'),
      // Warm hotel terrace awning facing Terazije
      makeBoxPart(22, 0.4, 5.5, -1, 4.0, -12.0, '#b5342a', 0.14),
    ];
    // Warm lit hotel windows
    for (let fl = 0; fl < 3; fl++) {
      for (let col = -3; col <= 3; col++) {
        glowParts.push(
          makeBoxPart(1.7, 2.2, 0.35, col * 3.2, 6.5 + fl * 3.4, -10.15, '#ffe39c', 0, 0, 0, 0)
        );
      }
    }
    pushLocal(staticParts, parts, p.x + 10, p.y - 0.6, p.z, -0.35);
    pushLocal(glowParts, [], 0, 0, 0);
    // Transform glow parts placed above
    const m = new THREE.Matrix4()
      .makeTranslation(p.x + 10, p.y - 0.6, p.z)
      .multiply(new THREE.Matrix4().makeRotationY(-0.35));
    for (const g of glowParts) g.applyMatrix4(m);
  }

  // ========================================================================
  // 3. KRALJA MILANA: Beogradjanka (Palace of Belgrade — Dark Modernist Tower)
  // ========================================================================
  {
    const p = lm.beogradjankaPos;
    const parts = [
      // Wide lower podium
      makeBoxPart(30, 14, 24, 0, 7, 0, '#444240'),
      // Tall iconic dark anodized steel/glass skyscraper (101m stylized to 68m hero scale!)
      makeBoxPart(17, 56, 15, 0, 42, 0, '#242528'),
      // Vertical steel mullion fins + white top observation crown
      makeBoxPart(17.8, 3.5, 15.8, 0, 68.5, 0, '#d8d4ca'),
      // Rooftop Studio B iconic spire mast!
      makeCylinderPart(0.22, 0.65, 18, 6, 0, 79, 0, '#c8ccd0'),
    ];
    for (let fl = 0; fl < 12; fl++) {
      parts.push(makeBoxPart(17.4, 0.75, 15.4, 0, 17 + fl * 4.2, 0, '#5a616b'));
    }
    pushLocal(staticParts, parts, p.x - 14, p.y - 0.8, p.z, 0.35);
  }

  // ========================================================================
  // 4. SLAVIJA ROUNDABOUT: Musical Illuminated Fountain + Hram Svetog Save!
  // ========================================================================
  const slavijaJets = [];
  {
    const p = lm.slavijaCenter;
    const fParts = [
      // Grand circular granite plaza ring filling the heart of Slavija Roundabout!
      makeCylinderPart(30, 31.5, 1.1, 24, 0, 0.55, 0, '#dcd5c7'),
      makeCylinderPart(24.5, 25.5, 1.5, 24, 0, 1.25, 0, '#c6beb0'),
      // Glowing cyan-turquoise musical fountain pool
      makeCylinderPart(23.5, 23.5, 0.5, 24, 0, 1.85, 0, '#38bdf8', 0, 0, 0, 0),
      // Tiered central architectural ring
      makeCylinderPart(8.5, 9.2, 1.2, 16, 0, 2.3, 0, '#ece7dc'),
      makeCylinderPart(2.8, 3.4, 2.4, 10, 0, 3.1, 0, '#f5f0e6'),
    ];
    pushLocal(staticParts, fParts, p.x, p.y - 0.1, p.z, 0);

    // Animated water jet columns inside Slavija fountain!
    const jetMat = new THREE.MeshStandardMaterial({
      color: '#bae6fd',
      emissive: '#38bdf8',
      emissiveIntensity: 0.95,
      flatShading: true,
      transparent: true,
      opacity: 0.88,
    });
    const centerJet = new THREE.Mesh(new THREE.ConeGeometry(2.0, 22, 8), jetMat);
    centerJet.position.set(p.x, p.y + 12.5, p.z);
    group.add(centerJet);
    slavijaJets.push({ mesh: centerJet, baseY: p.y + 3.4, maxH: 21.0, phase: 0, isCenter: true });

    for (let k = 0; k < 12; k++) {
      const ang = (k / 12) * Math.PI * 2;
      const r = 14.5;
      const jMesh = new THREE.Mesh(new THREE.ConeGeometry(0.9, 11.5, 6), jetMat);
      jMesh.position.set(p.x + Math.cos(ang) * r, p.y + 6.5, p.z + Math.sin(ang) * r);
      group.add(jMesh);
      slavijaJets.push({ mesh: jMesh, baseY: p.y + 2.2, maxH: 11.5, phase: k * 0.52, isCenter: false });
    }
  }

  // Hram Svetog Save (Temple of Saint Sava — monumental Vracar skyline icon!)
  {
    const p = lm.stSavaPos;
    const parts = [
      // White marble stepped plateau & cruciform nave
      makeBoxPart(64, 4, 64, 0, 2, 0, '#ddd7cb'),
      makeBoxPart(52, 26, 32, 0, 17, 0, '#f4f0e6'),
      makeBoxPart(32, 26, 52, 0, 17, 0, '#f4f0e6'),
      // Four corner bell-tower drums + turquoise copper domes!
      ...[-1, 1].flatMap((sx) =>
        [-1, 1].flatMap((sz) => [
          makeBoxPart(11, 32, 11, sx * 19, 20, sz * 19, '#ede7da'),
          makeSpherePart(5.4, 10, 8, sx * 19, 37.5, sz * 19, '#499e84', 1, 1.05, 1),
          makeBoxPart(0.6, 4.5, 0.6, sx * 19, 44.5, sz * 19, '#f5c518'),
        ])
      ),
      // Massive central drum + iconic huge turquoise copper dome + golden cross!
      makeCylinderPart(17.5, 18.2, 12, 16, 0, 36, 0, '#f2ede1'),
      makeSpherePart(17.6, 16, 10, 0, 44.5, 0, '#449e82', 1, 0.88, 1),
      makeCylinderPart(2.2, 3.0, 4.5, 8, 0, 60.5, 0, '#f5c518'),
      makeBoxPart(1.1, 11.5, 1.1, 0, 68.5, 0, '#facc15'),
      makeBoxPart(6.5, 1.1, 1.1, 0, 70.5, 0, '#facc15'),
    ];
    pushLocal(staticParts, parts, p.x, p.y - 3, p.z, -0.55);
  }

  // ========================================================================
  // 5. NEW BELGRADE SKYLINE: Genex Tower (Western City Gate) & Ada Bridge!
  // ========================================================================
  {
    const p = lm.genexPos;
    const parts = [
      // Left residential brutalist tower (35 stories stylized!)
      makeBoxPart(18, 106, 22, 0, 53, -18, '#b5b1a8'),
      // Right commercial brutalist tower
      makeBoxPart(18, 92, 18, 0, 46, 16, '#a9a59c'),
      // Raw concrete cylindrical stair cores on outer flanks
      makeCylinderPart(5.2, 5.2, 108, 10, 0, 54, -30, '#9c988f'),
      makeCylinderPart(4.8, 4.8, 94, 10, 0, 47, 26, '#9c988f'),
      // Iconic 2-story Brutalist skybridge joining the twin towers!
      makeBoxPart(16, 11, 24, 0, 86, -1, '#c4c0b6'),
      // Signature top cylindrical rotating-restaurant saucer!
      makeCylinderPart(12.5, 10.5, 9, 14, 0, 100, -1, '#c8c3b8'),
      makeCylinderPart(13.2, 13.2, 2.2, 14, 0, 100, -1, '#2f3d4a'),
      // Concrete rib bands
      makeBoxPart(19, 2.5, 23, 0, 30, -18, '#7a7770'),
      makeBoxPart(19, 2.5, 23, 0, 60, -18, '#7a7770'),
      makeBoxPart(19, 2.5, 19, 0, 30, 16, '#7a7770'),
      makeBoxPart(19, 2.5, 19, 0, 60, 16, '#7a7770'),
    ];
    pushLocal(staticParts, parts, p.x, p.y - 2, p.z, 0.15);
  }

  // Ada Bridge (Most na Adi — iconic single-pylon cable-stayed harp over Sava!)
  {
    const p = lm.adaBridgePos;
    const parts = [
      // Bridge deck spanning east-west across the southern Sava (strictly clear of Košutnjak!)
      makeBoxPart(310, 3.2, 18, 0, 18, 0, '#d8d5ce'),
      // Iconic 200m sleek conical white pylon!
      makeConePart(7.5, 145, 8, -28, 72.5, 0, '#f2efe8'),
      makeCylinderPart(0.8, 1.4, 24, 6, -28, 152, 0, '#d8dde2'),
    ];
    // Stay cables fanned from pylon top to bridge deck
    for (let k = 1; k <= 8; k++) {
      const dx = k * 21;
      const len = Math.hypot(dx, 102);
      const ang = Math.atan2(dx, 102);
      parts.push(
        makeBoxPart(0.65, len, 0.65, -28 + dx * 0.5, 70, 0, '#e2e6ea', 0, 0, ang),
        makeBoxPart(0.65, len * 0.85, 0.65, -28 - dx * 0.42, 70, 0, '#e2e6ea', 0, 0, -ang * 0.85)
      );
    }
    pushLocal(staticParts, parts, p.x, p.y, p.z, 0.18);
  }

  // ========================================================================
  // 6. KALEMEGDAN FORTRESS RAMPARTS & POBEDNIK (THE VICTOR) MONUMENT
  // ========================================================================
  {
    const p = lm.pobednikPos;
    const parts = [
      // Stepped limestone bastion terrace overlooking the confluence
      makeBoxPart(22, 6, 22, 0, 0, 0, '#c8bca6'),
      makeBoxPart(12, 3, 12, 0, 4.5, 0, '#d9ceba'),
      // Tall white Doric Victory Column
      makeCylinderPart(1.15, 1.55, 17.5, 10, 0, 14.5, 0, '#efe9dc'),
      makeBoxPart(3.4, 1.1, 3.4, 0, 23.6, 0, '#e5ddce'),
      // Bronze Pobednik statue silhouette holding sword & falcon
      makeBoxPart(1.1, 3.8, 0.9, 0, 26.2, 0, '#364d47'),
      makeSpherePart(0.48, 8, 6, 0, 28.6, 0, '#364d47'),
      makeBoxPart(0.32, 0.32, 1.8, 0.7, 27.3, 0.6, '#364d47'), // falcon arm
      makeBoxPart(0.24, 2.4, 0.24, -0.8, 25.6, 0.2, '#364d47'), // sword
    ];
    pushLocal(staticParts, parts, p.x, p.y - 3, p.z, -2.35);
  }

  // Kalemegdan Fortress Crenellated Ramparts & Medieval Watchtower along north-west ridge
  {
    const wallPts = [
      [-185, 25.0, -395, 0.28, 44],
      [-132, 26.5, -408, 0.08, 48],
      [-72,  27.2, -396, -0.18, 48],
      [-15,  26.8, -372, -0.45, 48],
      [38,   26.5, -342, -0.78, 46],
    ];
    for (const [wx, wy, wz, rot, len] of wallPts) {
      const seg = [
        makeBoxPart(len, 9.5, 4.2, 0, 2.2, 0, '#cbbba0', 0, 0, 0, 0.025),
        makeBoxPart(len + 0.5, 1.2, 4.8, 0, 7.2, 0, '#b5a387'),
      ];
      // Battlement merlons
      const count = Math.floor(len / 4.2);
      for (let m = 0; m < count; m++) {
        seg.push(makeBoxPart(2.2, 1.5, 1.2, -len * 0.5 + 2 + m * 4.2, 8.4, 1.8, '#d4c5ab'));
      }
      pushLocal(staticParts, seg, wx, wy - 2.5, wz, rot);
    }
    // Dizdar / Clock Watchtower
    const tower = [
      makeBoxPart(11, 22, 11, 0, 11, 0, '#cfc0a6'),
      makeConePart(7.8, 8.5, 4, 0, 26.2, 0, '#964737', 0, Math.PI / 4, 0),
      makeBoxPart(3.2, 3.2, 0.4, 0, 17.5, 5.6, '#f4f0e6'),
    ];
    pushLocal(staticParts, tower, -34, 26.8, -384, -0.35);
  }

  // ========================================================================
  // 7. CERAK VINOGRADI: Overhead Entry Archway, Stepped Terraced Blocks,
  //    Murals & Graffiti Walls, Upgraded "Cerak Teren" Court & FLYING RAVENS!
  // ========================================================================
  const cerakRavens = [];
  {
    const cRange = track.cerakRange;
    const cStart = cRange.start;
    const cEnd = cRange.end;
    const cLen = Math.max(80, cEnd - cStart);

    // Helper: draw a crisp stylized raven silhouette on a 2D canvas
    const drawRavenSilhouette = (ctx, cx, cy, scale, flip = 1) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(scale * flip, scale);
      ctx.fillStyle = '#0f1218';
      ctx.beginPath();
      // Left swept wing -> head/beak -> right swept wing -> tail
      ctx.moveTo(-48, -14);
      ctx.quadraticCurveTo(-24, -34, -6, -10);
      ctx.lineTo(2, -18);
      ctx.lineTo(14, -15); // beak
      ctx.lineTo(5, -10);
      ctx.quadraticCurveTo(22, -32, 48, -12);
      ctx.quadraticCurveTo(24, 4, 8, 2);
      ctx.lineTo(10, 22);
      ctx.lineTo(0, 14);
      ctx.lineTo(-10, 22);
      ctx.lineTo(-8, 2);
      ctx.quadraticCurveTo(-24, 4, -48, -14);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const makeCanvasTex = (w, h, drawFn) => {
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      drawFn(ctx, w, h);
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };

    const makeCerakBannerTex = (topText, subText, accent = '#f5c518', isExit = false) =>
      makeCanvasTex(1024, 256, (ctx, w, h) => {
        // Dark weathered steel/asphalt background
        ctx.fillStyle = isExit ? '#172026' : '#111318';
        ctx.fillRect(0, 0, w, h);
        // Subtle gritty top/bottom hazard stripes
        ctx.fillStyle = accent;
        ctx.fillRect(0, 0, w, 18);
        ctx.fillRect(0, h - 18, w, 18);
        ctx.fillStyle = '#c81e1e';
        for (let sx = -40; sx < w + 40; sx += 56) {
          ctx.beginPath();
          ctx.moveTo(sx, 0);
          ctx.lineTo(sx + 22, 0);
          ctx.lineTo(sx + 6, 18);
          ctx.lineTo(sx - 16, 18);
          ctx.closePath();
          ctx.fill();
        }
        // Subtle inner border
        ctx.strokeStyle = accent;
        ctx.lineWidth = 4;
        ctx.strokeRect(20, 30, w - 40, h - 60);

        // Crisp circular emblem badges behind twin ravens so they pop on the dark banner
        ctx.strokeStyle = '#e5e7eb';
        ctx.lineWidth = 3;
        ctx.fillStyle = isExit ? '#2b3e30' : '#991b1b';
        ctx.beginPath();
        ctx.arc(118, 128, 60, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(w - 118, 128, 60, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        drawRavenSilhouette(ctx, 118, 130, 1.15, 1);
        drawRavenSilhouette(ctx, w - 118, 130, 1.15, -1);

        // Bold street/highway typography
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#f8fafc';
        ctx.font = '900 72px "Arial Black", Impact, sans-serif';
        ctx.fillText(topText, w * 0.5, 102, 620);

        ctx.fillStyle = accent;
        ctx.font = '800 38px Consolas, "Courier New", monospace';
        ctx.fillText(subText, w * 0.5, 174, 620);
      });

    const makeCerakMuralTex = () =>
      makeCanvasTex(1024, 512, (ctx, w, h) => {
        // Brutalist concrete base wall
        ctx.fillStyle = '#b7aea0';
        ctx.fillRect(0, 0, w, h);
        // Subtle horizontal concrete panel seams
        ctx.fillStyle = 'rgba(0,0,0,0.08)';
        for (let y = 64; y < h; y += 64) ctx.fillRect(0, y, w, 4);
        // Dramatic crimson-amber sunset band
        const grad = ctx.createLinearGradient(0, 40, 0, h - 40);
        grad.addColorStop(0, '#18181b');
        grad.addColorStop(0.45, '#7f1d1d');
        grad.addColorStop(0.8, '#d97706');
        grad.addColorStop(1, '#111318');
        ctx.fillStyle = grad;
        ctx.fillRect(36, 36, w - 72, h - 72);

        // Oversized stylized sun disc behind the raven
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(w * 0.5, 220, 145, 0, Math.PI * 2);
        ctx.fill();

        // Huge iconic flying raven silhouette in the mural center
        drawRavenSilhouette(ctx, w * 0.5, 210, 4.4, 1);

        // Paint drip / stencil border accents
        ctx.fillStyle = '#f8fafc';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '900 108px "Arial Black", Impact, sans-serif';
        ctx.fillText('CERAK', w * 0.5, 365);
        ctx.fillStyle = '#fbbf24';
        ctx.font = '800 44px Consolas, monospace';
        ctx.fillText('VINOGRADI · CRNI CERAK · CC', w * 0.5, 434);
      });

    const makeGraffitiWallTex = (title, sub) =>
      makeCanvasTex(512, 256, (ctx, w, h) => {
        ctx.fillStyle = '#9c9589';
        ctx.fillRect(0, 0, w, h);
        // Spray paint base slash
        ctx.fillStyle = '#181b22';
        ctx.fillRect(0, 148, w, 108);
        ctx.fillStyle = '#b91c1c';
        ctx.beginPath();
        ctx.moveTo(0, 130);
        ctx.lineTo(w, 96);
        ctx.lineTo(w, 165);
        ctx.lineTo(0, 180);
        ctx.closePath();
        ctx.fill();

        // Stencil raven
        drawRavenSilhouette(ctx, 88, 92, 1.3, 1);
        drawRavenSilhouette(ctx, 436, 78, 0.9, -1);

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#0b0d12';
        ctx.font = '900 84px "Arial Black", Impact, sans-serif';
        ctx.fillText(title, w * 0.5 + 16, 124);
        ctx.fillStyle = '#facc15';
        ctx.font = '900 84px "Arial Black", Impact, sans-serif';
        ctx.fillText(title, w * 0.5 + 11, 118);

        ctx.fillStyle = '#f8fafc';
        ctx.font = '800 28px Consolas, monospace';
        ctx.fillText(sub, w * 0.5, 208);
      });

    const makeCourtTex = () =>
      makeCanvasTex(512, 256, (ctx, w, h) => {
        // Weathered Belgrade concrete/slate apron
        ctx.fillStyle = '#475569';
        ctx.fillRect(0, 0, w, h);
        // Inner court terracotta/blue paint
        ctx.fillStyle = '#2d4659';
        ctx.fillRect(24, 20, w - 48, h - 40);
        // Key / paint zones in weathered brick red
        ctx.fillStyle = '#9e4130';
        ctx.fillRect(24, h * 0.5 - 38, 92, 76);
        ctx.fillRect(w - 116, h * 0.5 - 38, 92, 76);
        // Crisp court lines
        ctx.strokeStyle = '#f4f0e6';
        ctx.lineWidth = 4;
        ctx.strokeRect(24, 20, w - 48, h - 40);
        // Half-court line & circle
        ctx.beginPath();
        ctx.moveTo(w * 0.5, 20);
        ctx.lineTo(w * 0.5, h - 20);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.5, 32, 0, Math.PI * 2);
        ctx.stroke();
        // 3-point arcs
        ctx.beginPath();
        ctx.arc(62, h * 0.5, 86, -Math.PI * 0.44, Math.PI * 0.44);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(w - 62, h * 0.5, 86, Math.PI * 0.56, Math.PI * 1.44);
        ctx.stroke();
        // Free-throw circles
        ctx.beginPath();
        ctx.arc(116, h * 0.5, 26, -Math.PI * 0.5, Math.PI * 0.5);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(w - 116, h * 0.5, 26, Math.PI * 0.5, Math.PI * 1.5);
        ctx.stroke();
      });

    // Helper: static perched raven geometry (added to staticParts)
    const makePerchedRavenParts = (x, y, z, rotY = 0, scale = 1.0) => {
      const m = new THREE.Matrix4()
        .makeTranslation(x, y, z)
        .multiply(new THREE.Matrix4().makeRotationY(rotY))
        .multiply(new THREE.Matrix4().makeScale(scale, scale, scale));
      const parts = [
        // Body angled slightly upright
        makeBoxPart(0.32, 0.36, 0.62, 0, 0.32, 0, '#11141c', -0.28, 0, 0, 0.01),
        // Folded dark wings
        makeBoxPart(0.08, 0.24, 0.52, -0.18, 0.31, -0.04, '#1b202c', -0.25, 0.08, 0, 0),
        makeBoxPart(0.08, 0.24, 0.52,  0.18, 0.31, -0.04, '#1b202c', -0.25, -0.08, 0, 0),
        // Head + sharp beak
        makeBoxPart(0.24, 0.22, 0.26, 0, 0.52, 0.24, '#0f1218', 0, 0, 0, 0),
        makeConePart(0.06, 0.24, 4, 0, 0.50, 0.44, '#2d333d', Math.PI * 0.5, 0, 0),
        // Tail feathers
        makeBoxPart(0.24, 0.07, 0.46, 0, 0.14, -0.44, '#0e1016', 0.35, 0, 0, 0),
      ];
      for (const p of parts) p.applyMatrix4(m);
      return parts;
    };

    // Helper: animated flying raven with articulated flapping wings!
    const ravenBodyMat = new THREE.MeshStandardMaterial({
      color: '#11141c',
      roughness: 0.42,
      metalness: 0.22,
      flatShading: true,
    });
    const ravenWingMat = new THREE.MeshStandardMaterial({
      color: '#1c212e',
      roughness: 0.48,
      metalness: 0.26,
      flatShading: true,
      side: THREE.DoubleSide,
    });
    const ravenBeakMat = new THREE.MeshStandardMaterial({
      color: '#3a404d',
      roughness: 0.5,
      flatShading: true,
    });

    const createFlyingRaven = (scale = 1.0) => {
      const root = new THREE.Group();

      // Sleek body
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 1.05), ravenBodyMat);
      root.add(body);

      // Head + sharp wedge beak facing +Z
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, 0.32), ravenBodyMat);
      head.position.set(0, 0.06, 0.56);
      root.add(head);
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.28, 4), ravenBeakMat);
      beak.rotation.x = Math.PI * 0.5;
      beak.position.set(0, 0.05, 0.82);
      root.add(beak);

      // Wedge tail fan at -Z
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.62), ravenBodyMat);
      tail.position.set(0, -0.02, -0.74);
      root.add(tail);

      // Articulated Left & Right Wings (inner broad wing + swept outer wingtip!)
      const buildWing = (side) => {
        const pivot = new THREE.Group();
        pivot.position.set(side * 0.16, 0.06, 0.06);

        const inner = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.06, 0.64), ravenWingMat);
        inner.position.set(side * 0.50, 0, -0.04);
        inner.rotation.y = side * -0.14;
        pivot.add(inner);

        const outer = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.045, 0.40), ravenBodyMat);
        outer.position.set(side * 1.32, 0.02, -0.22);
        outer.rotation.y = side * -0.36;
        pivot.add(outer);

        return pivot;
      };

      const leftWing = buildWing(-1);
      const rightWing = buildWing(1);
      root.add(leftWing, rightWing);

      root.scale.setScalar(scale);
      group.add(root);
      return { root, leftWing, rightWing };
    };

    // Helper: Overhead Steel-Truss Cerak Portal Archway spanning cleanly over the road
    const buildCerakArchway = (sPos, topText, subText, accent = '#f5c518', isExit = false) => {
      const pt = track.sampleAt(sPos);
      const spanHalf = pt.barrierHalfWidth + 2.2;
      const beamY = 7.4;
      const archLocal = [
        // Concrete foundation piers outside barriers
        makeBoxPart(2.2, 2.2, 2.2, -spanHalf, 0.9, 0, '#8f887d'),
        makeBoxPart(2.2, 2.2, 2.2,  spanHalf, 0.9, 0, '#8f887d'),
        // Dark steel vertical truss columns
        makeBoxPart(0.95, beamY + 1.2, 0.95, -spanHalf, beamY * 0.5 + 0.6, 0, '#22262f'),
        makeBoxPart(0.95, beamY + 1.2, 0.95,  spanHalf, beamY * 0.5 + 0.6, 0, '#22262f'),
        // Subtle hazard yellow/crimson pier bands
        makeBoxPart(1.08, 0.9, 1.08, -spanHalf, 2.4, 0, accent),
        makeBoxPart(1.08, 0.9, 1.08,  spanHalf, 2.4, 0, accent),
        // Heavy horizontal overhead gantry truss
        makeBoxPart(spanHalf * 2 + 1.6, 1.0, 1.1, 0, beamY + 0.8, 0, '#1f242d'),
        makeBoxPart(spanHalf * 2 + 0.6, 0.35, 0.6, 0, beamY + 1.85, 0, '#2d3340'),
        // Perched ravens watching drivers enter Cerak!
        ...makePerchedRavenParts(-3.8, beamY + 2.02, 0.1, 0.3, 1.35),
        ...makePerchedRavenParts(4.2, beamY + 2.02, -0.05, -0.6, 1.2),
        ...makePerchedRavenParts(-spanHalf, beamY + 1.25, 0, 0.4, 1.3),
      ];
      pushLocal(staticParts, archLocal, pt.x, pt.y, pt.z, pt.yaw);

      // Glowing amber/crimson top beacons
      const beaconLocal = [
        makeBoxPart(0.55, 0.55, 0.55, -spanHalf, beamY + 1.55, 0, isExit ? '#38bdf8' : '#ef4444', 0, 0, 0, 0),
        makeBoxPart(0.55, 0.55, 0.55,  spanHalf, beamY + 1.55, 0, isExit ? '#38bdf8' : '#ef4444', 0, 0, 0, 0),
      ];
      pushLocal(glowParts, beaconLocal, pt.x, pt.y, pt.z, pt.yaw);

      // Double-sided high-contrast Cerak banner mounted on the truss
      const bannerTex = makeCerakBannerTex(topText, subText, accent, isExit);
      const bannerMat = new THREE.MeshStandardMaterial({
        map: bannerTex,
        roughness: 0.48,
        metalness: 0.15,
      });
      const bannerW = Math.min(13.2, spanHalf * 2 - 1.0);
      const bannerMesh = new THREE.Mesh(new THREE.BoxGeometry(bannerW, 2.7, 0.28), bannerMat);
      bannerMesh.position.set(pt.x, pt.y + beamY - 0.15, pt.z);
      bannerMesh.rotation.y = pt.yaw;
      group.add(bannerMesh);
    };

    // 1. Entry Archway right where you cross into Cerak Vinogradi!
    buildCerakArchway(cStart + 6, 'ЦЕРАК ВИНОГРАДИ', 'CRNI CERAK · CC ZONA', '#f5c518', false);
    // 2. Exit Gantry heading into Košutnjak forest stage
    buildCerakArchway(cEnd - 10, 'CERAK TEREN', '→ KOŠUTNJAK OFF-ROAD', '#fb923c', true);

    // 3. Stepped Cerak Vinogradi Terraced Concrete & Terracotta Blocks lined right along the corridor!
    const buildCerakBlock = (wx, wy, wz, rotY, tiers = 3, withMural = false) => {
      const baseW = 32;
      const baseD = 15;
      const blk = [
        // Concrete colonnade ground floor + dark recessed retail base
        makeBoxPart(baseW, 9.5, baseD, 0, 4.75, 0, '#b9afa1'),
        makeBoxPart(baseW + 0.35, 3.1, baseD + 0.35, 0, 1.55, 0, '#3a3d42', 0, 0, 0, 0),
        // Signature Cerak pitched terracotta eaves between every stepped terrace!
        makeBoxPart(baseW + 1.8, 1.4, baseD + 1.8, 0, 9.6, 0, '#9e3f30'),
        // Second terraced tier
        makeBoxPart(baseW - 5, 8.8, baseD - 2.0, 0, 14.3, -0.5, '#cbb190'),
        makeBoxPart(baseW - 3.2, 1.35, baseD - 0.3, 0, 18.8, -0.5, '#a64836'),
      ];
      // Horizontal Belgrade modernist window strips
      blk.push(makeBoxPart(baseW + 0.3, 2.1, baseD + 0.3, 0, 6.2, 0, '#27333f', 0, 0, 0, 0));
      blk.push(makeBoxPart(baseW - 4.6, 2.1, baseD - 1.6, 0, 14.5, -0.5, '#27333f', 0, 0, 0, 0));

      let topY = 19.2;
      if (tiers >= 3) {
        blk.push(makeBoxPart(baseW - 10, 7.8, baseD - 3.8, 0, 22.8, -1.0, '#ddd2bf'));
        blk.push(makeBoxPart(baseW - 9.6, 2.0, baseD - 3.4, 0, 23.0, -1.0, '#27333f', 0, 0, 0, 0));
        blk.push(makeBoxPart(baseW - 8.2, 2.1, baseD - 2.0, 0, 27.6, -1.0, '#943a2b'));
        topY = 28.6;
      }
      // Rooftop elevator shaft + classic Belgrade TV antennas
      blk.push(makeBoxPart(4.6, 4.2, 4.2, -5.5, topY + 1.8, -1.0, '#a89f92'));
      blk.push(makeCylinderPart(0.08, 0.11, 6.2, 5, 5.2, topY + 3.0, -1.0, '#374151'));
      blk.push(makeBoxPart(2.2, 0.12, 0.12, 5.2, topY + 5.2, -1.0, '#374151'));
      blk.push(makeBoxPart(1.6, 0.12, 0.12, 5.2, topY + 4.4, -1.0, '#374151'));

      pushLocal(staticParts, blk, wx, wy - 2.0, wz, rotY);

      // Warm lit apartment accent windows (glow at dusk/golden hour!)
      const winGlow = [
        makeBoxPart(3.2, 1.5, 0.3, -9.0, 6.2, baseD * 0.5 + 0.12, '#ffcf70', 0, 0, 0, 0),
        makeBoxPart(3.2, 1.5, 0.3,  7.5, 6.2, baseD * 0.5 + 0.12, '#ffd784', 0, 0, 0, 0),
        makeBoxPart(2.8, 1.5, 0.3,  2.5, 14.5, (baseD - 2.0) * 0.5 - 0.38, '#ffbe66', 0, 0, 0, 0),
      ];
      pushLocal(glowParts, winGlow, wx, wy - 2.0, wz, rotY);

      if (withMural) {
        const muralTex = makeCerakMuralTex();
        const muralMat = new THREE.MeshStandardMaterial({ map: muralTex, roughness: 0.72 });
        const mural = new THREE.Mesh(new THREE.PlaneGeometry(16.0, 8.0), muralMat);
        // Mount flush onto the road-facing concrete face
        const localPos = new THREE.Vector3(0, 14.3, (baseD - 2.0) * 0.5 - 0.5 + 0.25);
        localPos.applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
        mural.position.set(wx + localPos.x, wy - 2.0 + localPos.y, wz + localPos.z);
        mural.rotation.y = rotY;
        group.add(mural);
      }
    };

    const blockPlacements = [
      { t: 0.22, side: -1, tiers: 3, mural: true  },
      { t: 0.34, side:  1, tiers: 3, mural: true  },
      { t: 0.52, side: -1, tiers: 2, mural: false },
      { t: 0.84, side: -1, tiers: 2, mural: false },
    ];
    for (const bp of blockPlacements) {
      const pt = track.sampleAt(cStart + cLen * bp.t);
      const off = pt.barrierHalfWidth + 14.5;
      const wx = pt.x + pt.rightX * bp.side * off;
      const wz = pt.z + pt.rightZ * bp.side * off;
      // Rotate so the front +Z face always points directly toward the road!
      const rotY = Math.atan2(pt.x - wx, pt.z - wz);
      buildCerakBlock(wx, pt.y, wz, rotY, bp.tiers, bp.mural);
    }

    // 4. Upgraded "CERAK TEREN" Neighborhood Basketball Court right beside the road!
    {
      const pt = track.sampleAt(cStart + cLen * 0.72);
      const side = 1;
      const off = pt.barrierHalfWidth + 10.6;
      const wx = pt.x + pt.rightX * side * off;
      const wz = pt.z + pt.rightZ * side * off;
      const rotY = pt.yaw + Math.PI * 0.5;

      const courtBase = [
        // Concrete apron slab
        makeBoxPart(26.5, 0.55, 15.0, 0, 0.15, 0, '#6e6a62'),
        // Twin steel basketball poles, white backboards & orange rims
        makeCylinderPart(0.14, 0.16, 4.0, 6, -11.4, 2.1, 0, '#272b33'),
        makeBoxPart(0.18, 1.5, 2.3, -10.9, 3.6, 0, '#f4f0e6', 0, 0, 0, 0),
        makeBoxPart(0.55, 0.09, 0.55, -10.45, 3.2, 0, '#f97316', 0, 0, 0, 0),
        makeCylinderPart(0.14, 0.16, 4.0, 6,  11.4, 2.1, 0, '#272b33'),
        makeBoxPart(0.18, 1.5, 2.3,  10.9, 3.6, 0, '#f4f0e6', 0, 0, 0, 0),
        makeBoxPart(0.55, 0.09, 0.55,  10.45, 3.2, 0, '#f97316', 0, 0, 0, 0),
        // Perimeter chain-link fence corner posts & top rails
        makeCylinderPart(0.09, 0.09, 3.4, 5, -12.8, 1.7, -7.1, '#4b5563'),
        makeCylinderPart(0.09, 0.09, 3.4, 5,  12.8, 1.7, -7.1, '#4b5563'),
        makeCylinderPart(0.09, 0.09, 3.4, 5, -12.8, 1.7,  7.1, '#4b5563'),
        makeCylinderPart(0.09, 0.09, 3.4, 5,  12.8, 1.7,  7.1, '#4b5563'),
        makeBoxPart(25.6, 0.12, 0.12, 0, 3.3,  7.1, '#4b5563'),
        makeBoxPart(25.6, 0.12, 0.12, 0, 3.3, -7.1, '#4b5563'),
        // Concrete bleacher steps facing the court
        makeBoxPart(10.0, 0.55, 1.2, 0, 0.55, -8.4, '#8f887d'),
        makeBoxPart(10.0, 1.05, 1.2, 0, 0.80, -9.5, '#7e786e'),
        // Tall court floodlight poles
        makeCylinderPart(0.16, 0.22, 8.8, 6, -12.4, 4.4, -6.5, '#374151'),
        makeBoxPart(1.6, 0.4, 0.7, -12.4, 8.8, -6.1, '#1f2937'),
        makeCylinderPart(0.16, 0.22, 8.8, 6,  12.4, 4.4, -6.5, '#374151'),
        makeBoxPart(1.6, 0.4, 0.7,  12.4, 8.8, -6.1, '#1f2937'),
        // Perched raven right on the backboard!
        ...makePerchedRavenParts(-10.9, 4.35, 0.4, 1.1, 1.25),
      ];
      pushLocal(staticParts, courtBase, wx, pt.y - 0.15, wz, rotY);

      const courtGlow = [
        makeBoxPart(1.3, 0.28, 0.45, -12.4, 8.65, -5.8, '#ffe08a', 0, 0, 0, 0),
        makeBoxPart(1.3, 0.28, 0.45,  12.4, 8.65, -5.8, '#ffe08a', 0, 0, 0, 0),
      ];
      pushLocal(glowParts, courtGlow, wx, pt.y - 0.15, wz, rotY);

      // Painted court surface mesh with crisp 3pt lines & keys
      const courtTex = makeCourtTex();
      const courtPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(24.0, 12.6),
        new THREE.MeshStandardMaterial({ map: courtTex, roughness: 0.85 })
      );
      courtPlane.rotation.x = -Math.PI * 0.5;
      courtPlane.rotation.z = rotY;
      courtPlane.position.set(wx, pt.y + 0.30, wz);
      courtPlane.receiveShadow = true;
      group.add(courtPlane);
    }

    // 5. Brutalist Concrete Sidewalk Graffiti Walls ("CERAK", "CC #2", "TEREN")
    const wallSpecs = [
      { t: 0.14, side: -1, title: 'CERAK',   sub: 'VINOGRADI · ZONA' },
      { t: 0.45, side:  1, title: 'CC #2',   sub: 'CRNI CERAK · BLOKOVI' },
      { t: 0.60, side:  1, title: 'TEREN',   sub: 'CERAK BASKET · 1980' },
    ];
    for (const ws of wallSpecs) {
      const pt = track.sampleAt(cStart + cLen * ws.t);
      const off = pt.barrierHalfWidth + 2.25;
      const wx = pt.x + pt.rightX * ws.side * off;
      const wz = pt.z + pt.rightZ * ws.side * off;
      const rotY = Math.atan2(pt.x - wx, pt.z - wz);

      const wallParts = [
        makeBoxPart(9.0, 3.3, 0.65, 0, 1.65, 0, '#948d82'),
        makeBoxPart(9.4, 0.32, 0.9, 0, 3.35, 0, '#78726a'),
        ...makePerchedRavenParts(2.2, 3.52, 0, 0.25, 1.25),
      ];
      pushLocal(staticParts, wallParts, wx, pt.y - 0.1, wz, rotY);

      const gTex = makeGraffitiWallTex(ws.title, ws.sub);
      const gMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(8.6, 3.0),
        new THREE.MeshStandardMaterial({ map: gTex, roughness: 0.78 })
      );
      const fwd = new THREE.Vector3(0, 1.65, 0.36).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
      gMesh.position.set(wx + fwd.x, pt.y - 0.1 + fwd.y, wz + fwd.z);
      gMesh.rotation.y = rotY;
      group.add(gMesh);
    }

    // 6. FLOCK OF 20 ANIMATED FLYING RAVENS ("GAVRANI") circling & swooping across Cerak!
    const totalRavens = 20;
    for (let i = 0; i < totalRavens; i++) {
      const isSwooper = i < 6; // Low dramatic swoopers crossing right over the road/archway!
      const u = (i * 0.6180339) % 1; // Golden-ratio spacing for natural non-clumped spread
      const centerPt = track.sampleAt(cStart - 12 + (cLen + 28) * u);

      const scale = isSwooper ? 1.15 + (i % 3) * 0.2 : 0.95 + (i % 4) * 0.18;
      const bird = createFlyingRaven(scale);

      const rx = isSwooper ? 18 + (i % 3) * 8 : 26 + (i % 5) * 9;
      const rz = isSwooper ? 14 + (i % 2) * 7 : 22 + (i % 4) * 8;
      const alt = isSwooper ? 8.2 + (i % 3) * 2.2 : 16.0 + (i % 5) * 4.2;
      const speed = (isSwooper ? 0.56 : 0.30 + (i % 4) * 0.065) * (i % 2 === 0 ? 1 : -1);
      const phase = (i * 1.73) % (Math.PI * 2);
      const flapFreq = isSwooper ? 6.8 + (i % 3) * 0.9 : 5.4 + (i % 4) * 0.7;

      cerakRavens.push({
        ...bird,
        cx: centerPt.x + (i % 2 === 0 ? 4 : -6),
        cy: centerPt.y + alt,
        cz: centerPt.z + ((i % 3) - 1) * 8,
        rx,
        rz,
        speed,
        phase,
        flapFreq,
        bobAmp: isSwooper ? 1.1 : 1.7,
        glideOffset: i * 0.9,
      });
    }
  }

  // ========================================================================
  // 8. KOŠUTNJAK OFF-ROAD FOREST: Ski Staza ("Aleksandar") & Hajdučka Česma!
  // ========================================================================
  {
    const sp = lm.kosutnjakSkiPos;
    const skiParts = [
      // Rustic wooden Belgrade Ski Staza chalet lodge perched on Kosutnjak ridge
      makeBoxPart(16, 6.5, 10, 0, 3.25, 0, '#7c5334'),
      makeBoxPart(17.5, 0.6, 11.5, 0, 6.6, 0, '#593a22'),
      makeConePart(12.2, 5.2, 4, 0, 9.4, 0, '#9e3e2f', 0, Math.PI / 4, 0),
      // Warm chalet windows & wooden deck
      makeBoxPart(12, 2.2, 10.2, 0, 3.6, 0, '#ffe099'),
      makeBoxPart(18, 0.6, 5.5, 0, 0.4, 7.2, '#8f6340'),
      // Sloping synthetic white/green ski piste + twin ski-lift pylons!
      makeBoxPart(18, 0.5, 42, 14, -4.5, 18, '#e8ece6', 0.28, 0, 0),
      makeCylinderPart(0.35, 0.45, 9.0, 6, 14, 4.5, 4, '#475569'),
      makeBoxPart(4.5, 0.35, 0.35, 14, 8.8, 4, '#475569'),
      makeCylinderPart(0.35, 0.45, 9.0, 6, 14, -2.5, 28, '#475569'),
      makeBoxPart(4.5, 0.35, 0.35, 14, 1.8, 28, '#475569'),
    ];
    pushLocal(staticParts, skiParts, sp.x, sp.y - 1.5, sp.z, 0.52);

    // Iconic Hajdučka Česma forest stone spring fountain + wooden Belgrade park picnic tables!
    const hc = lm.hajduckaCesmaPos;
    const cesmaParts = [
      makeBoxPart(9.5, 4.8, 3.2, 0, 2.4, 0, '#bfb5a4'),
      makeBoxPart(10.2, 0.9, 3.8, 0, 5.1, 0, '#a69c8b'),
      makeBoxPart(6.5, 0.5, 2.6, 0, 0.3, 2.6, '#d6cfc2'),
      // Sparkling spring water basin
      makeBoxPart(5.4, 0.6, 1.8, 0, 0.65, 2.4, '#38bdf8', 0, 0, 0, 0),
      // Rustic wooden picnic tables in the clearing
      makeBoxPart(3.0, 0.2, 1.4, -7.5, 0.95, 4.0, '#855836'),
      makeBoxPart(3.0, 0.9, 0.2, -7.5, 0.45, 4.0, '#634024'),
      makeBoxPart(3.0, 0.2, 1.4,  7.5, 0.95, 3.5, '#855836'),
      makeBoxPart(3.0, 0.9, 0.2,  7.5, 0.45, 3.5, '#634024'),
    ];
    pushLocal(staticParts, cesmaParts, hc.x, hc.y - 0.8, hc.z, -0.8);
  }

  // Merge all static landmark geometry into 1 ultra-fast draw call!
  const landmarksMesh = new THREE.Mesh(
    mergeColoredGeometries(staticParts),
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      flatShading: true,
      roughness: 0.82,
      metalness: 0.06,
    })
  );
  landmarksMesh.castShadow = true;
  landmarksMesh.receiveShadow = true;
  group.add(landmarksMesh);

  // Glowing landmark accents (Hotel Moskva lit windows, etc.)
  const glowMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    emissive: '#ffcf70',
    emissiveIntensity: 0.55,
    roughness: 0.3,
  });
  if (glowParts.length) {
    const glowMesh = new THREE.Mesh(mergeColoredGeometries(glowParts), glowMat);
    group.add(glowMesh);
  }

  return {
    group,
    setMood(mood) {
      glowMat.emissiveIntensity = mood === 'dusk' ? 1.8 : mood === 'golden' ? 0.55 : 0.1;
    },
    update(timeSec) {
      // Animate Slavija Musical Fountain water jets!
      for (const j of slavijaJets) {
        const wave = j.isCenter
          ? 0.72 + 0.28 * Math.sin(timeSec * 2.4)
          : 0.58 + 0.42 * Math.sin(timeSec * 3.1 + j.phase);
        j.mesh.scale.set(0.85 + wave * 0.25, wave, 0.85 + wave * 0.25);
        j.mesh.position.y = j.baseY + (j.maxH * wave) * 0.5;
      }

      // Animate Cerak flock of flying ravens (flap-and-glide elliptical orbits)!
      for (const r of cerakRavens) {
        const ang = r.phase + timeSec * r.speed;
        const x = r.cx + Math.cos(ang) * r.rx;
        const z = r.cz + Math.sin(ang) * r.rz;
        const y = r.cy + Math.sin(timeSec * 0.9 + r.phase) * r.bobAmp;

        // Tangent heading along ellipse
        const vx = -Math.sin(ang) * r.rx * r.speed;
        const vz =  Math.cos(ang) * r.rz * r.speed;
        r.root.position.set(x, y, z);
        r.root.rotation.y = Math.atan2(vx, vz);

        // Realistic flap-and-glide rhythm (power wingbeats mixed with brief thermal glides)
        const glideCycle = Math.sin(timeSec * 0.65 + r.glideOffset);
        const flapAmp = glideCycle > 0.35 ? 0.14 : 0.72;
        const flap = Math.sin(timeSec * r.flapFreq + r.phase) * flapAmp + 0.12;
        const bank = (r.speed > 0 ? -0.26 : 0.26) + Math.sin(timeSec * 0.8 + r.glideOffset) * 0.08;

        r.leftWing.rotation.z = -flap;
        r.rightWing.rotation.z = flap;
        r.root.rotation.z = bank;
        r.root.rotation.x = Math.cos(timeSec * 0.9 + r.phase) * -0.07;
      }
    },
  };
}
