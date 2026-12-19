import * as THREE from 'three';
import {
  mergeColoredGeometries,
  makeBoxPart,
  makeCylinderPart,
  makeConePart,
  makeSpherePart,
} from '../utils/geo.js';

/**
 * Builds all 21 iconic Belgrade architectural landmarks placed at their 100% REAL
 * OpenStreetMap / Google Maps GPS coordinates, scaled to true 1:1 Belgrade proportions!
 */
export function buildBelgradeLandmarks(track) {
  const group = new THREE.Group();
  const lm = track.landmarks;
  const staticParts = [];
  const glowParts = [];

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
  // 1. TRG REPUBLIKE: Spomenik Knezu Mihailu, Narodno Pozorište & Narodni Muzej
  // ========================================================================
  {
    const p = lm.princeMihailo;
    const parts = [
      makeBoxPart(9.0, 0.8, 9.0, 0, 0.4, 0, '#cfc7ba'),
      makeBoxPart(6.0, 1.0, 6.0, 0, 1.3, 0, '#d8d1c5'),
      makeBoxPart(3.6, 4.6, 5.0, 0, 4.1, 0, '#bfb5a4'),
      makeBoxPart(1.3, 1.6, 3.6, 0, 7.6, 0, '#364d47'),
      makeBoxPart(0.9, 1.4, 0.9, 0, 8.8, 1.4, '#364d47', 0.35),
      makeBoxPart(0.32, 1.6, 0.32, -0.45, 6.8, -1.1, '#2b3d38'),
      makeBoxPart(0.32, 1.6, 0.32,  0.45, 6.8, -1.1, '#2b3d38'),
      makeBoxPart(0.32, 1.6, 0.32, -0.45, 6.9,  1.1, '#2b3d38', -0.25),
      makeBoxPart(0.32, 1.6, 0.32,  0.45, 6.8,  1.1, '#2b3d38'),
      makeBoxPart(0.85, 1.7, 0.85, 0, 9.2, -0.1, '#364d47'),
      makeSpherePart(0.38, 7, 6, 0, 10.35, -0.1, '#364d47'),
      makeBoxPart(0.28, 0.28, 1.35, 0.35, 9.6, 0.65, '#364d47', -0.2),
    ];
    pushLocal(staticParts, parts, p.x, p.y - 0.1, p.z, 0.3);
  }

  // Narodno Pozorište (National Theatre — NE corner of Trg Republike!)
  {
    const p = lm.nationalTheatre;
    const parts = [
      makeBoxPart(38, 17, 28, 0, 8.5, 0, '#e2c595'),
      makeBoxPart(40, 1.6, 30, 0, 17.5, 0, '#cbb083'),
      makeConePart(22, 7.2, 4, 0, 21.8, 0, '#a84f3c', 0, Math.PI / 4, 0),
      makeBoxPart(22, 12, 5.5, 0, 6.0, 16.5, '#ebd2a8'),
      makeBoxPart(24, 1.6, 6.4, 0, 12.6, 16.5, '#d1b588'),
    ];
    for (let k = -3; k <= 3; k++) {
      parts.push(makeCylinderPart(0.48, 0.52, 10.8, 8, k * 3.1, 5.4, 18.8, '#f0e6d2'));
    }
    pushLocal(staticParts, parts, p.x, p.y - 1.2, p.z, -0.68);
  }

  // Narodni Muzej (National Museum — NW grand classical facade facing Trg Republike!)
  {
    const p = lm.nationalMuseum;
    const parts = [
      makeBoxPart(44, 18, 30, 0, 9, 0, '#dfd6c6'),
      makeBoxPart(46, 1.6, 32, 0, 18.5, 0, '#c8bfb0'),
      makeCylinderPart(6.8, 7.4, 5.2, 12, 0, 21.5, 4, '#e6dfd0'),
      makeSpherePart(6.8, 12, 8, 0, 24.5, 4, '#4e7c6d', 1, 0.85, 1),
      makeBoxPart(18, 13, 4.5, 0, 6.5, 16.5, '#e8e1d2'),
    ];
    for (let k = -2; k <= 2; k++) {
      parts.push(makeCylinderPart(0.55, 0.6, 11.5, 8, k * 3.4, 5.8, 18.4, '#f2ece0'));
    }
    pushLocal(staticParts, parts, p.x, p.y - 1.2, p.z, 0.68);
  }

  // ========================================================================
  // 2. TERAZIJE: Palata Albanija & Iconic Hotel Moskva (EXACT WEST SIDE!)
  // ========================================================================
  {
    const p = lm.palataAlbanija;
    const parts = [
      makeBoxPart(24, 28, 22, 0, 14, 0, '#dfd6c4'),
      makeBoxPart(19, 22, 17, 0, 39, 0, '#e7dfd0'),
      makeBoxPart(13, 10, 12, 0, 55, 0, '#efe8da'),
      makeCylinderPart(0.28, 0.5, 12, 6, 0, 66, 0, '#5a5f64'),
    ];
    for (let fl = 0; fl < 10; fl++) {
      const w = fl < 6 ? 24.4 : 19.4;
      const d = fl < 6 ? 22.4 : 17.4;
      parts.push(makeBoxPart(w, 1.8, d, 0, 5 + fl * 4.5, 0, '#2c3c4a'));
    }
    pushLocal(staticParts, parts, p.x - 4, p.y - 1.5, p.z, 0.12);
  }

  // Hotel Moskva (Art Nouveau ceramic tile palace + green copper domes + golden spires on WEST side of Terazije!)
  {
    const p = lm.hotelMoskva;
    const parts = [
      makeBoxPart(32, 18, 22, 0, 9, 0, '#d8d0a6'),
      makeBoxPart(32.6, 4.6, 22.6, 0, 2.3, 0, '#9e9278'),
      makeBoxPart(33.2, 1.5, 23.2, 0, 18.4, 0, '#5b8a72'),
      makeBoxPart(30.5, 4.8, 20.5, 0, 21.5, 0, '#446e5b'),
      makeCylinderPart(5.4, 5.8, 6.0, 10, 13.5, 22.0, -8.5, '#e8dfb4'),
      makeSpherePart(5.5, 10, 8, 13.5, 25.8, -8.5, '#3b7d65', 1, 1.25, 1),
      makeConePart(1.2, 5.5, 8, 13.5, 34.2, -8.5, '#e8b931'),
      makeSpherePart(3.4, 8, 6, -12.0, 24.5, -8.5, '#3b7d65', 1, 1.15, 1),
      makeConePart(0.8, 3.4, 6, -12.0, 29.8, -8.5, '#e8b931'),
      makeBoxPart(26, 0.45, 5.5, 1, 4.4, 13.0, '#b5342a', -0.14),
    ];
    const localGlow = [];
    for (let fl = 0; fl < 3; fl++) {
      for (let col = -4; col <= 4; col++) {
        localGlow.push(makeBoxPart(1.8, 2.4, 0.35, col * 3.1, 7.2 + fl * 3.6, 11.2, '#ffe39c', 0, 0, 0, 0));
      }
    }
    // Rotate so main ornate facade faces east-northeast onto Terazije boulevard!
    pushLocal(staticParts, parts, p.x - 10, p.y - 1.5, p.z, 1.38);
    pushLocal(glowParts, localGlow, p.x - 10, p.y - 1.5, p.z, 1.38);
  }

  // ========================================================================
  // 3. NARODNA SKUPŠTINA, STARI DVOR & BEOGRADJANKA
  // ========================================================================
  {
    const p = lm.narodnaSkupstina;
    const parts = [
      makeBoxPart(78, 22, 36, 0, 11, 0, '#e5ded0'),
      makeBoxPart(80, 1.8, 38, 0, 22.5, 0, '#cdc5b4'),
      // Central grand copper dome!
      makeCylinderPart(11.5, 12.2, 8.5, 14, 0, 26.5, 0, '#ece6d8'),
      makeSpherePart(11.6, 14, 10, 0, 32.0, 0, '#448c76', 1, 0.85, 1),
      makeConePart(1.8, 6.5, 8, 0, 44.0, 0, '#5da890'),
      // Twin flanking side domes
      makeSpherePart(5.8, 10, 8, -28, 26.5, 0, '#448c76', 1, 0.85, 1),
      makeSpherePart(5.8, 10, 8,  28, 26.5, 0, '#448c76', 1, 0.85, 1),
      // Portico steps facing Trg Nikole Pašića
      makeBoxPart(26, 2.6, 12, 0, 1.3, 22, '#d6cfc0'),
    ];
    for (let k = -3; k <= 3; k++) {
      parts.push(makeCylinderPart(0.65, 0.72, 16, 8, k * 3.5, 10.5, 20.5, '#f4efe4'));
    }
    pushLocal(staticParts, parts, p.x, p.y - 2.0, p.z, -0.62);
  }

  // Stari Dvor (Belgrade City Hall flanking Pionirski Park!)
  {
    const p = lm.stariDvor;
    const parts = [
      makeBoxPart(44, 19, 30, 0, 9.5, 0, '#e6dcc8'),
      makeBoxPart(46, 1.5, 32, 0, 19.4, 0, '#cfc4ad'),
      makeSpherePart(5.2, 10, 8, 0, 22.8, 0, '#4a8572', 1, 1.15, 1),
      makeSpherePart(3.4, 8, 6, -16, 21.8, 0, '#4a8572', 1, 1.1, 1),
      makeSpherePart(3.4, 8, 6,  16, 21.8, 0, '#4a8572', 1, 1.1, 1),
    ];
    pushLocal(staticParts, parts, p.x, p.y - 1.5, p.z, 0.42);
  }

  // Beograđanka (Palace of Belgrade — 101m iconic dark modernist tower on EAST side of Kralja Milana!)
  {
    const p = lm.beogradjanka;
    const parts = [
      makeBoxPart(34, 16, 26, 0, 8, 0, '#444240'),
      makeBoxPart(20, 76, 17, 0, 54, 0, '#232428'),
      makeBoxPart(21.0, 4.2, 18.0, 0, 91.5, 0, '#dcd8ce'),
      makeCylinderPart(0.25, 0.75, 24, 6, 0, 105, 0, '#cbd0d4'),
    ];
    const localGlow = [];
    for (let fl = 0; fl < 16; fl++) {
      parts.push(makeBoxPart(20.5, 0.85, 17.5, 0, 20 + fl * 4.4, 0, '#555e68'));
      if (fl % 2 === 0) {
        localGlow.push(makeBoxPart(20.6, 0.7, 17.6, 0, 21.5 + fl * 4.4, 0, '#ffd98a', 0, 0, 0, 0));
      }
    }
    pushLocal(staticParts, parts, p.x + 8, p.y - 1.5, p.z, 0.44);
    pushLocal(glowParts, localGlow, p.x + 8, p.y - 1.5, p.z, 0.44);
  }

  // ========================================================================
  // 4. TRG SLAVIJA: Musical Illuminated Fountain + HRAM SVETOG SAVE!
  // ========================================================================
  const slavijaJets = [];
  {
    const p = lm.slavijaFountain;
    const fParts = [
      makeCylinderPart(22, 23.2, 1.0, 24, 0, 0.5, 0, '#dcd5c7'),
      makeCylinderPart(18.5, 19.4, 1.4, 24, 0, 1.2, 0, '#c6beb0'),
      makeCylinderPart(17.6, 17.6, 0.5, 24, 0, 1.75, 0, '#38bdf8', 0, 0, 0, 0),
      makeCylinderPart(6.5, 7.2, 1.1, 16, 0, 2.2, 0, '#ece7dc'),
      makeCylinderPart(2.2, 2.8, 2.2, 10, 0, 3.0, 0, '#f5f0e6'),
    ];
    pushLocal(staticParts, fParts, p.x, p.y - 0.1, p.z, 0);

    const jetMat = new THREE.MeshStandardMaterial({
      color: '#bae6fd',
      emissive: '#38bdf8',
      emissiveIntensity: 0.95,
      flatShading: true,
      transparent: true,
      opacity: 0.88,
    });
    const centerJet = new THREE.Mesh(new THREE.ConeGeometry(1.7, 19, 8), jetMat);
    centerJet.position.set(p.x, p.y + 11.5, p.z);
    group.add(centerJet);
    slavijaJets.push({ mesh: centerJet, baseY: p.y + 3.2, maxH: 18.5, phase: 0, isCenter: true });

    for (let k = 0; k < 12; k++) {
      const ang = (k / 12) * Math.PI * 2;
      const r = 11.5;
      const jMesh = new THREE.Mesh(new THREE.ConeGeometry(0.8, 10.5, 6), jetMat);
      jMesh.position.set(p.x + Math.cos(ang) * r, p.y + 6.0, p.z + Math.sin(ang) * r);
      group.add(jMesh);
      slavijaJets.push({ mesh: jMesh, baseY: p.y + 2.0, maxH: 10.5, phase: k * 0.52, isCenter: false });
    }
  }

  // Hram Svetog Save (Monumental 79m Temple of Saint Sava rising on Vračar plateau!)
  {
    const p = lm.stSava;
    const parts = [
      makeBoxPart(82, 4.5, 82, 0, 2.25, 0, '#ddd7cb'),
      makeBoxPart(68, 30, 42, 0, 19, 0, '#f4f0e6'),
      makeBoxPart(42, 30, 68, 0, 19, 0, '#f4f0e6'),
      ...[-1, 1].flatMap((sx) =>
        [-1, 1].flatMap((sz) => [
          makeBoxPart(13, 38, 13, sx * 24, 23, sz * 24, '#ede7da'),
          makeSpherePart(6.4, 10, 8, sx * 24, 43.5, sz * 24, '#499e84', 1, 1.05, 1),
          makeBoxPart(0.7, 5.2, 0.7, sx * 24, 51.5, sz * 24, '#f5c518'),
        ])
      ),
      makeCylinderPart(21.5, 22.5, 14, 16, 0, 41, 0, '#f2ede1'),
      makeSpherePart(21.6, 16, 10, 0, 51.5, 0, '#449e82', 1, 0.88, 1),
      makeCylinderPart(2.8, 3.6, 5.5, 8, 0, 71.0, 0, '#f5c518'),
      makeBoxPart(1.3, 13.0, 1.3, 0, 80.0, 0, '#facc15'),
      makeBoxPart(7.8, 1.3, 1.3, 0, 82.5, 0, '#facc15'),
    ];
    pushLocal(staticParts, parts, p.x, p.y - 2.5, p.z, -0.52);
  }

  // ========================================================================
  // 5. SAVSKI TRG (Old Main Railway Station), SAVAMALA (Geozavod) & KULA BEOGRAD!
  // ========================================================================
  {
    const p = lm.oldRailStation;
    const parts = [
      makeBoxPart(62, 14, 22, 0, 7, 0, '#e3c78a'),
      makeBoxPart(22, 18, 25, 0, 9, 0, '#ebd094'),
      makeConePart(14, 6.5, 4, 0, 21.2, 0, '#8c4435', 0, Math.PI / 4, 0),
      makeBoxPart(64, 1.4, 23, 0, 14.5, 0, '#c9ae74'),
      // Stefan Nemanja Monument in front of station!
      makeCylinderPart(5.5, 7.2, 5.5, 10, 0, 2.75, -24, '#594a3c'),
      makeBoxPart(2.6, 9.5, 2.4, 0, 10.2, -24, '#364d47'),
      makeSpherePart(1.1, 8, 6, 0, 15.8, -24, '#364d47'),
    ];
    pushLocal(staticParts, parts, p.x, p.y - 1.5, p.z, 0.56);
  }

  // Geozavod (Ornate domed Savamala landmark on Karađorđeva!)
  {
    const p = lm.geozavod;
    const parts = [
      makeBoxPart(36, 17, 26, 0, 8.5, 0, '#e6ddcc'),
      makeBoxPart(38, 1.6, 28, 0, 17.5, 0, '#cdc4b3'),
      makeCylinderPart(6.2, 6.8, 6.0, 10, 0, 21.0, 0, '#eee6d6'),
      makeSpherePart(6.2, 10, 8, 0, 25.0, 0, '#497d6b', 1, 1.2, 1),
      makeConePart(1.4, 5.0, 8, 0, 33.0, 0, '#e8b931'),
    ];
    pushLocal(staticParts, parts, p.x, p.y - 1.2, p.z, 0.45);
  }

  // Kula Beograd (Iconic 168m twisting glass Belgrade Waterfront tower on the Sava!)
  {
    const p = lm.kulaBeograd;
    const parts = [];
    const localGlow = [];
    // 10 gently twisting architectural segments recreating Kula Beograd's unmistakable silhouette!
    for (let s = 0; s < 10; s++) {
      const t = s / 9;
      const rot = t * 1.48; // Signature 90-degree hourglass twist!
      const w = s < 3 ? 28 - s * 2.0 : 21 + (s - 3) * 1.1;
      const d = s < 3 ? 18 - s * 1.0 : 14 + (s - 3) * 0.5;
      const col = s % 2 === 0 ? '#cadce8' : '#b2cadb';
      parts.push(makeBoxPart(w, 16.5, d, 0, 8.5 + s * 16.2, 0, col, 0, rot, 0, 0.01));
      if (s >= 2) {
        localGlow.push(makeBoxPart(w + 0.3, 1.8, d + 0.3, 0, 12.0 + s * 16.2, 0, '#d8f0ff', 0, rot, 0, 0));
      }
    }
    parts.push(makeBoxPart(29, 3.0, 19, 0, 171, 0, '#e8eef2', 0, 1.48, 0, 0));
    pushLocal(staticParts, parts, p.x, p.y - 0.5, p.z, 0.2);
    pushLocal(glowParts, localGlow, p.x, p.y - 0.5, p.z, 0.2);
  }

  // ========================================================================
  // 6. NOVI BEOGRAD: Ušće Twin Towers, Palata Srbija, Genex Tower & Ada Bridge!
  // ========================================================================
  {
    const p = lm.usceTower;
    const parts = [];
    const localGlow = [];
    // Twin sleek 115m glass towers of PC Ušće flanking Bulevar Mihajla Pupina!
    for (const [ox, oz, h] of [[-18, -14, 112], [22, 12, 102]]) {
      parts.push(
        makeBoxPart(26, h, 18, ox, h * 0.5, oz, '#5e88a6', 0, 0.42, 0, 0.01),
        makeBoxPart(27, 3.0, 19, ox, h + 1.5, oz, '#dbe4ec', 0, 0.42, 0, 0)
      );
      for (let fl = 0; fl < 14; fl++) {
        localGlow.push(makeBoxPart(26.4, 1.1, 18.4, ox, 12 + fl * 6.8, oz, '#c7e9ff', 0, 0.42, 0, 0));
      }
    }
    // Wide TC Ušće shopping mall podium!
    parts.push(makeBoxPart(96, 16, 52, -35, 8, -32, '#cfd6dc', 0, 0.42, 0, 0.015));
    pushLocal(staticParts, parts, p.x, p.y - 1.2, p.z, 0);
    pushLocal(glowParts, localGlow, p.x, p.y - 1.2, p.z, 0);
  }

  // Palata Srbija (Grand White H-Shaped Modernist Federal Palace on Novi Beograd Danube Bank!)
  {
    const p = lm.palataSrbija;
    const parts = [
      makeBoxPart(160, 22, 26, 0, 11, 0, '#ece8de'),
      makeBoxPart(32, 22, 118, -68, 11, 14, '#e6e1d5'),
      makeBoxPart(32, 22, 118,  68, 11, 14, '#e6e1d5'),
      makeCylinderPart(22, 24, 12, 14, 0, 26, 22, '#f2eee4'),
      makeBoxPart(164, 2.2, 28, 0, 22.8, 0, '#d5cfc2'),
    ];
    pushLocal(staticParts, parts, p.x, p.y - 1.5, p.z, -0.42);
  }

  // Genex Tower (Western City Gate — iconic Brutalist twin-tower skybridge + rotating restaurant!)
  {
    const p = lm.genexTower;
    const parts = [
      makeBoxPart(26, 148, 30, 0, 74, -24, '#b5b1a8'),
      makeBoxPart(26, 128, 24, 0, 64,  22, '#a9a59c'),
      makeCylinderPart(7.0, 7.0, 150, 10, 0, 75, -40, '#9c988f'),
      makeCylinderPart(6.5, 6.5, 130, 10, 0, 65,  36, '#9c988f'),
      makeBoxPart(22, 15, 32, 0, 118, -1, '#c4c0b6'),
      makeCylinderPart(17, 14, 12, 14, 0, 138, -1, '#c8c3b8'),
      makeCylinderPart(18, 18, 3.0, 14, 0, 138, -1, '#2f3d4a'),
    ];
    pushLocal(staticParts, parts, p.x, p.y - 2, p.z, 0.25);
  }

  // Most na Adi (Ada Bridge — iconic 200m single-pylon cable-stayed harp over southern Sava!)
  {
    const p = lm.adaBridge;
    const parts = [
      makeBoxPart(560, 4.0, 24, 0, 22, 0, '#d8d5ce'),
      makeConePart(10.5, 196, 8, -32, 98, 0, '#f2efe8'),
      makeCylinderPart(1.1, 1.8, 28, 6, -32, 206, 0, '#d8dde2'),
    ];
    for (let k = 1; k <= 9; k++) {
      const dx = k * 28;
      const len = Math.hypot(dx, 142);
      const ang = Math.atan2(dx, 142);
      parts.push(
        makeBoxPart(0.8, len, 0.8, -32 + dx * 0.5, 92, 0, '#e2e6ea', 0, 0, ang),
        makeBoxPart(0.8, len * 0.85, 0.8, -32 - dx * 0.42, 92, 0, '#e2e6ea', 0, 0, -ang * 0.85)
      );
    }
    pushLocal(staticParts, parts, p.x, p.y, p.z, 0.48);
  }

  // ========================================================================
  // 7. KOSANČIĆEV VENAC (Saborna Crkva), KALEMEGDAN (Pobednik + Fortress + Sahat Kula) & KAPETAN MIŠINO!
  // ========================================================================
  {
    const p = lm.sabornaCrkva;
    const parts = [
      makeBoxPart(22, 16, 36, 0, 8, 0, '#e2d7be'),
      makeConePart(15, 6.5, 4, 0, 19.2, 0, '#627368', 0, Math.PI / 4, 0),
      // Iconic gilded baroque belltower spire visible from Kosančićev Venac & Brankov Most!
      makeBoxPart(7.5, 28, 7.5, 0, 20, -16, '#ebe0c6'),
      makeSpherePart(4.2, 10, 8, 0, 36.5, -16, '#e5b82e', 1, 1.35, 1),
      makeConePart(1.5, 9.5, 8, 0, 44.5, -16, '#f5c518'),
    ];
    pushLocal(staticParts, parts, p.x, p.y - 1.5, p.z, -0.52);
  }

  // Kapetan Mišino Zdanje (Belgrade University Rectorate on Studentski trg!)
  {
    const p = lm.kapetanMisino;
    const parts = [
      makeBoxPart(42, 18, 22, 0, 9, 0, '#c8664b'),
      makeBoxPart(44, 1.5, 24, 0, 18.4, 0, '#dfd4be'),
      makeBoxPart(12, 6, 10, 0, 21.5, 0, '#d67456'),
      makeConePart(7.5, 5.0, 4, 0, 26.8, 0, '#5a6368', 0, Math.PI / 4, 0),
    ];
    pushLocal(staticParts, parts, p.x, p.y - 1.5, p.z, 0.72);
  }

  // Pobednik (The Victor) Monument at EXACT GPS promontory overlooking Sava-Danube confluence!
  {
    const p = lm.pobednik;
    const parts = [
      makeBoxPart(26, 12, 26, 0, 2, 0, '#c8bca6'),
      makeBoxPart(14, 3.5, 14, 0, 9.5, 0, '#d9ceba'),
      makeCylinderPart(1.25, 1.65, 18.5, 10, 0, 20.5, 0, '#efe9dc'),
      makeBoxPart(3.6, 1.2, 3.6, 0, 30.2, 0, '#e5ddce'),
      makeBoxPart(1.15, 4.0, 0.95, 0, 32.8, 0, '#364d47'),
      makeSpherePart(0.50, 8, 6, 0, 35.4, 0, '#364d47'),
      makeBoxPart(0.34, 0.34, 1.9, 0.75, 34.0, 0.65, '#364d47'),
      makeBoxPart(0.25, 2.5, 0.25, -0.85, 32.2, 0.2, '#364d47'),
    ];
    pushLocal(staticParts, parts, p.x, p.y - 1.5, p.z, -2.35);
  }

  // Kalemegdan Fortress Crenellated Ramparts + Sahat Kula (Clock Tower) along real Kalemegdan ridge!
  {
    const sk = lm.sahatKula;
    const tower = [
      makeBoxPart(12, 26, 12, 0, 13, 0, '#cfc0a6'),
      makeConePart(8.5, 9.5, 4, 0, 30.5, 0, '#964737', 0, Math.PI / 4, 0),
      makeBoxPart(3.6, 3.6, 0.45, 0, 21.0, 6.1, '#f4f0e6'),
    ];
    pushLocal(staticParts, tower, sk.x, sk.y - 1.5, sk.z, -0.45);

    // Fortress bastion walls crowning the cliff between Pobednik, Sahat Kula & Pariska!
    const wallPts = [
      [lm.pobednik.x - 18, lm.pobednik.y + 4, lm.pobednik.z + 45, 1.35, 62],
      [lm.pobednik.x + 12, lm.pobednik.y + 6, lm.pobednik.z - 28, 0.52, 66],
      [lm.pobednik.x + 75, lm.sahatKula.y + 1, lm.pobednik.z - 62, 0.12, 74],
      [lm.sahatKula.x - 10, lm.sahatKula.y + 1, lm.sahatKula.z + 52, -0.65, 78],
      [lm.sahatKula.x + 58, lm.sahatKula.y,     lm.sahatKula.z + 92, -0.78, 76],
    ];
    for (const [wx, wy, wz, rot, len] of wallPts) {
      const seg = [
        makeBoxPart(len, 12.0, 5.2, 0, 2.5, 0, '#cbbba0', 0, 0, 0, 0.025),
        makeBoxPart(len + 0.6, 1.4, 5.8, 0, 8.8, 0, '#b5a387'),
      ];
      const count = Math.floor(len / 4.8);
      for (let m = 0; m < count; m++) {
        seg.push(makeBoxPart(2.4, 1.6, 1.4, -len * 0.5 + 2.4 + m * 4.8, 10.2, 2.0, '#d4c5ab'));
      }
      pushLocal(staticParts, seg, wx, wy - 4.0, wz, rot);
    }
  }

  // Merge all static hero landmarks into 1 fast draw call!
  const landmarksMesh = new THREE.Mesh(
    mergeColoredGeometries(staticParts),
    new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.80, metalness: 0.08 })
  );
  landmarksMesh.castShadow = true;
  landmarksMesh.receiveShadow = true;
  group.add(landmarksMesh);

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
      glowMat.emissiveIntensity = mood === 'dusk' ? 1.85 : mood === 'golden' ? 0.55 : 0.1;
    },
    update(timeSec) {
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
