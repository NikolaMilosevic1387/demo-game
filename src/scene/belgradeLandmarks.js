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
  // 7. CERAK VINOGRADI: Iconic 1980s Stepped Yugoslav Terraced Blocks + Basketball Court ("Teren")!
  // ========================================================================
  {
    const c = lm.cerakCenter;
    // Two iconic stepped Cerak Vinogradi terraced concrete & terracotta apartment blocks
    for (const [ox, oz, rot] of [[-26, -34, 0.12], [44, -22, -0.18], [-12, 92, 0.08]]) {
      const blk = [
        // Wide concrete/brick ground base + stepped upper terraces + signature pitched terracotta eaves
        makeBoxPart(34, 10, 16, 0, 5, 0, '#c8beb0'),
        makeBoxPart(28, 9, 14, 0, 14.5, 0, '#d6b692'),
        makeBoxPart(22, 8, 12, 0, 23, 0, '#dfd4c2'),
        makeBoxPart(35.2, 1.3, 17.2, 0, 10.2, 0, '#a64836'),
        makeBoxPart(29.2, 1.3, 15.2, 0, 19.2, 0, '#a64836'),
        makeBoxPart(23.5, 2.2, 13.5, 0, 28, 0, '#9e4130'),
        // Horizontal dark Belgrade block windows
        makeBoxPart(34.3, 2.2, 16.3, 0, 5.2, 0, '#2a3742'),
        makeBoxPart(28.3, 2.2, 14.3, 0, 14.5, 0, '#2a3742'),
        makeBoxPart(22.3, 2.2, 12.3, 0, 23.0, 0, '#2a3742'),
      ];
      pushLocal(staticParts, blk, c.x + ox, c.y - 2.2, c.z + oz, rot);
    }

    // Authentic Belgrade Block Basketball Court ("Cerak Teren") beside the road!
    const court = [
      makeBoxPart(24, 0.35, 14, 0, 0.2, 0, '#4f6272'),
      makeBoxPart(22.4, 0.38, 12.4, 0, 0.22, 0, '#3e5263'),
      makeCylinderPart(0.14, 0.16, 3.6, 6, -10.5, 1.9, 0, '#33363a'),
      makeBoxPart(0.18, 1.4, 2.2, -10.1, 3.4, 0, '#f4f0e6'),
      makeBoxPart(0.55, 0.08, 0.55, -9.7, 3.05, 0, '#f97316'),
      makeCylinderPart(0.14, 0.16, 3.6, 6, 10.5, 1.9, 0, '#33363a'),
      makeBoxPart(0.18, 1.4, 2.2, 10.1, 3.4, 0, '#f4f0e6'),
      makeBoxPart(0.55, 0.08, 0.55, 9.7, 3.05, 0, '#f97316'),
    ];
    pushLocal(staticParts, court, c.x + 8, c.y - 0.8, c.z - 8, 0.05);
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
    },
  };
}
