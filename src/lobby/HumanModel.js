// Procedural ugly PS1-cartoon human. Every option changes the actual geometry.
import * as THREE from 'three';
import { mat, shinyMat } from '../render/ps1.js';

export const HUMAN_OPTIONS = {
  head: { label: 'Kopf', options: { rund: 'Rund', eckig: 'Eckig', ei: 'Eierkopf', birne: 'Birne', zylinder: 'Dose' } },
  face: { label: 'Gesicht', options: { normal: 'Makellos', pickel: 'Pickelgesicht', rouge: 'Rotbäckchen', narbe: 'Narbe', sommersprossen: 'Sommersprossen', warze: 'Hexenwarze' } },
  eyes: { label: 'Augen', options: { glubsch: 'Glubschaugen', klein: 'Knopfaugen', schielend: 'Schielend', zyklop: 'Zyklop', muede: 'Montagmorgen' } },
  nose: { label: 'Nase', options: { knolle: 'Knollennase', spitz: 'Spitznase', schwein: 'Schweinchen', riesig: 'Riesenzinken', keine: 'Keine' } },
  mouth: { label: 'Mund', options: { grinsen: 'Dauergrinsen', offen: 'Maulaffe', zahnluecke: 'Zahnlücke', schmollmund: 'Schmollmund', vampir: 'Vampir' } },
  hair: { label: 'Haare', options: { glatze: 'Glatze', irokese: 'Irokese', afro: 'Afro', vokuhila: 'Vokuhila', scheitel: 'Seitenscheitel', spaghetti: 'Spaghetti' } },
  beard: { label: 'Bart', options: { keiner: 'Keiner', schnauzer: 'Pornobalken', vollbart: 'Vollbart', ziegenbart: 'Ziegenbart', koteletten: 'Koteletten' } },
  clothing: { label: 'Kleidung', options: { unterhemd: 'Feinripp', anzug: 'Anzug', hawaii: 'Hawaiihemd', jogging: 'Ballonseide', latzhose: 'Latzhose' } },
  shoes: { label: 'Schuhe', options: { latschen: 'Latschen', stiefel: 'Gummistiefel', clown: 'Clownschuhe', barfuss: 'Barfuß', socken_sandalen: 'Socken + Sandalen' } },
  accessory: { label: 'Accessoire', options: { keins: 'Nichts', hut: 'Anglerhut', krone: 'Pappkrone', brille: 'Hornbrille', goldkette: 'Goldkette', propeller: 'Propellermütze', zylinder: 'Zylinder' } },
};

export const HUMAN_COLORS = {
  skinColor: 'Haut', hairColor: 'Haare', eyeColor: 'Augen', shirtColor: 'Oberteil', pantsColor: 'Hose', shoeColor: 'Schuhe',
};

export const HUMAN_SLIDERS = {
  height: { label: 'Körpergröße', min: 0.7, max: 1.4, step: 0.05 },
  belly: { label: 'Bauchumfang', min: 0.5, max: 2.2, step: 0.05 },
};

function cyl(rt, rb, h, seg, m) {
  return new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
}
function sph(r, m, w = 7, h = 5) {
  return new THREE.Mesh(new THREE.SphereGeometry(r, w, h), m);
}
function box(x, y, z, m) {
  return new THREE.Mesh(new THREE.BoxGeometry(x, y, z), m);
}

export function buildHuman(cfg) {
  const g = new THREE.Group();
  const skin = mat(cfg.skinColor);
  const hairM = mat(cfg.hairColor);
  const shirt = mat(cfg.shirtColor);
  const pants = mat(cfg.pantsColor);
  const shoeM = mat(cfg.shoeColor);
  const white = mat('#f4f4ea');
  const black = mat('#111111');
  const dark = mat('#3a0a0a');
  const H = cfg.height;
  const legLen = 0.85 * H;
  const torsoLen = 0.7 * (0.85 + H * 0.15);
  const hipY = legLen + 0.08;
  const shoulderY = hipY + torsoLen;

  // ---------- legs + shoes ----------
  const legs = [];
  for (const side of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(side * 0.17, hipY, 0);
    const upper = cyl(0.13, 0.11, legLen, 6, pants);
    upper.position.y = -legLen / 2;
    leg.add(upper);
    if (cfg.clothing === 'jogging') {
      const stripe = box(0.03, legLen * 0.95, 0.03, white);
      stripe.position.set(side * 0.12, -legLen / 2, 0);
      leg.add(stripe);
    }
    // shoes
    const foot = new THREE.Group();
    foot.position.y = -legLen - 0.02;
    leg.add(foot);
    switch (cfg.shoes) {
      case 'stiefel': {
        const b = cyl(0.14, 0.14, 0.4, 6, shoeM);
        b.position.y = 0.15;
        foot.add(b);
        const t = box(0.24, 0.12, 0.36, shoeM);
        t.position.set(0, -0.02, 0.07);
        foot.add(t);
        break;
      }
      case 'clown': {
        const c = sph(0.2, shoeM, 7, 5);
        c.scale.set(1, 0.55, 2.3);
        c.position.set(0, 0, 0.3);
        foot.add(c);
        break;
      }
      case 'barfuss': {
        const f = box(0.2, 0.1, 0.32, skin);
        f.position.set(0, -0.02, 0.08);
        foot.add(f);
        for (let i = 0; i < 5; i++) {
          const toe = sph(0.03, skin, 4, 3);
          toe.position.set(-0.08 + i * 0.04, -0.02, 0.25);
          foot.add(toe);
        }
        break;
      }
      case 'socken_sandalen': {
        const sock = cyl(0.12, 0.12, 0.22, 6, white);
        sock.position.y = 0.08;
        foot.add(sock);
        const s = box(0.22, 0.12, 0.34, white);
        s.position.set(0, -0.02, 0.07);
        foot.add(s);
        const sole = box(0.24, 0.04, 0.38, shoeM);
        sole.position.set(0, -0.08, 0.07);
        foot.add(sole);
        const strap = box(0.25, 0.04, 0.06, shoeM);
        strap.position.set(0, 0.0, 0.12);
        foot.add(strap);
        break;
      }
      case 'latschen':
      default: {
        const f = box(0.2, 0.08, 0.3, skin);
        f.position.set(0, -0.01, 0.07);
        foot.add(f);
        const sole = box(0.24, 0.05, 0.36, shoeM);
        sole.position.set(0, -0.07, 0.07);
        foot.add(sole);
      }
    }
    g.add(leg);
    legs.push(leg);
  }

  // ---------- torso ----------
  const torsoMat = cfg.clothing === 'latzhose' ? pants : shirt;
  const torso = cyl(0.36, 0.33, torsoLen, 7, torsoMat);
  torso.position.y = hipY + torsoLen / 2;
  g.add(torso);
  const pelvis = cyl(0.34, 0.3, 0.2, 7, pants);
  pelvis.position.y = hipY;
  g.add(pelvis);

  // belly: own group so it can be inflated during production
  const belly = new THREE.Group();
  belly.position.set(0, hipY + torsoLen * 0.35, 0.1);
  const bellyMat = cfg.clothing === 'unterhemd' ? shirt : cfg.clothing === 'latzhose' ? pants : shirt;
  const bellyMesh = sph(0.34, bellyMat, 8, 6);
  belly.add(bellyMesh);
  // unterhemd: belly button + skin peeking out at the bottom
  if (cfg.clothing === 'unterhemd') {
    const peek = sph(0.3, skin, 8, 4);
    peek.position.set(0, -0.16, 0.06);
    peek.scale.set(1, 0.5, 1);
    belly.add(peek);
    const navel = sph(0.035, dark, 4, 3);
    navel.position.set(0, -0.15, 0.36);
    belly.add(navel);
  }
  belly.scale.set(cfg.belly, cfg.belly * 0.9, cfg.belly);
  belly.position.z = 0.1 + (cfg.belly - 1) * 0.12;
  g.add(belly);

  // clothing details
  switch (cfg.clothing) {
    case 'anzug': {
      const tie = box(0.08, torsoLen * 0.7, 0.04, mat('#c41a1a'));
      tie.position.set(0, shoulderY - torsoLen * 0.4, 0.37 + (cfg.belly - 1) * 0.2);
      tie.rotation.x = -0.15 * cfg.belly;
      g.add(tie);
      const collar = cyl(0.2, 0.3, 0.1, 7, white);
      collar.position.y = shoulderY;
      g.add(collar);
      break;
    }
    case 'hawaii': {
      const cols = ['#ff4fa0', '#ffd23f', '#4fd0ff', '#ff7a2a'];
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + i;
        const f = sph(0.05, mat(cols[i % 4]), 5, 3);
        f.position.set(Math.cos(a) * 0.36, hipY + 0.1 + ((i * 37) % 10) / 10 * torsoLen * 0.85, Math.sin(a) * 0.36);
        g.add(f);
      }
      break;
    }
    case 'latzhose': {
      for (const side of [-1, 1]) {
        const strap = box(0.08, torsoLen * 0.6, 0.04, pants);
        strap.position.set(side * 0.18, shoulderY - torsoLen * 0.25, 0.32);
        g.add(strap);
        const btn = sph(0.035, mat('#ffd23f'), 5, 3);
        btn.position.set(side * 0.18, shoulderY - torsoLen * 0.45, 0.36);
        g.add(btn);
      }
      break;
    }
    case 'jogging': {
      const zip = box(0.03, torsoLen * 0.9, 0.03, white);
      zip.position.set(0, hipY + torsoLen / 2, 0.37);
      g.add(zip);
      break;
    }
  }

  // ---------- arms ----------
  const arms = [];
  const sleeveless = cfg.clothing === 'unterhemd' || cfg.clothing === 'latzhose';
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(side * 0.44, shoulderY - 0.06, 0);
    const upper = cyl(0.09, 0.08, 0.62, 6, sleeveless ? skin : shirt);
    upper.position.y = -0.3;
    arm.add(upper);
    const hand = sph(0.1, skin, 6, 4);
    hand.position.y = -0.64;
    hand.scale.set(1, 1.2, 0.8);
    arm.add(hand);
    arm.rotation.z = side * 0.25;
    g.add(arm);
    arms.push(arm);
  }
  if (cfg.accessory === 'goldkette') {
    const chain = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.03, 4, 12), shinyMat('#ffd23f', { emissive: new THREE.Color('#5a4000') }));
    chain.position.set(0, shoulderY - 0.08, 0.12);
    chain.rotation.x = 1.2;
    g.add(chain);
    const pend = box(0.1, 0.12, 0.03, shinyMat('#ffd23f'));
    pend.position.set(0, shoulderY - 0.3, 0.33);
    g.add(pend);
  }

  // ---------- head ----------
  const neck = cyl(0.11, 0.13, 0.16, 6, skin);
  neck.position.y = shoulderY + 0.06;
  g.add(neck);
  const head = new THREE.Group();
  const headR = 0.34;
  head.position.y = shoulderY + 0.14 + headR;
  g.add(head);
  let headTop = headR;
  let faceZ = headR;
  switch (cfg.head) {
    case 'eckig': {
      head.add(box(headR * 1.8, headR * 1.9, headR * 1.7, skin));
      headTop = headR * 0.95;
      faceZ = headR * 0.86;
      break;
    }
    case 'ei': {
      const h = sph(headR, skin, 8, 6);
      h.scale.set(0.9, 1.35, 0.95);
      h.position.y = 0.08;
      head.add(h);
      headTop = headR * 1.43;
      faceZ = headR * 0.9;
      break;
    }
    case 'birne': {
      const pts = [];
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        const r = t < 0.6 ? 0.36 * Math.sin((t / 0.6) * Math.PI * 0.5 + 0.3) + 0.04 : 0.4 * (1 - (t - 0.6) * 1.1);
        pts.push(new THREE.Vector2(Math.max(0.01, r), -headR + t * headR * 2.1));
      }
      head.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 8), skin));
      headTop = headR * 1.1;
      faceZ = headR * 0.95;
      break;
    }
    case 'zylinder': {
      head.add(cyl(headR * 0.9, headR * 0.9, headR * 2, 8, skin));
      headTop = headR;
      faceZ = headR * 0.9;
      break;
    }
    case 'rund':
    default:
      head.add(sph(headR, skin, 8, 6));
  }
  // ears
  for (const side of [-1, 1]) {
    const ear = sph(0.09, skin, 5, 4);
    ear.scale.set(0.5, 1, 0.8);
    ear.position.set(side * headR * 0.98, 0, 0);
    head.add(ear);
  }

  // face details
  const dot = (x, y, r, color) => { const d = sph(r, mat(color), 4, 3); d.position.set(x, y, faceZ - r * 0.2); head.add(d); };
  switch (cfg.face) {
    case 'pickel': for (let i = 0; i < 9; i++) dot(((i * 53) % 9) / 9 * 0.5 - 0.25, -0.2 + ((i * 31) % 7) / 7 * 0.3, 0.025, '#e8604a'); break;
    case 'rouge': for (const s of [-1, 1]) { const c = sph(0.07, mat('#f07a8a'), 5, 3); c.scale.z = 0.3; c.position.set(s * 0.18, -0.06, faceZ - 0.02); head.add(c); } break;
    case 'narbe': { const n = box(0.03, 0.22, 0.02, mat('#a8504a')); n.position.set(0.15, 0.05, faceZ + 0.01); n.rotation.z = 0.4; head.add(n); for (let i = 0; i < 3; i++) { const st = box(0.08, 0.015, 0.02, mat('#5a2a2a')); st.position.set(0.15 - (i - 1) * 0.035, 0.05 + (i - 1) * 0.07, faceZ + 0.02); st.rotation.z = 0.4 - Math.PI / 2; head.add(st); } break; }
    case 'sommersprossen': for (let i = 0; i < 14; i++) dot((i % 2 ? 1 : -1) * (0.1 + ((i * 17) % 5) * 0.025), -0.08 + ((i * 7) % 5) * 0.02, 0.015, '#a8643a'); break;
    case 'warze': { dot(-0.16, -0.12, 0.04, '#8a6a4a'); const hair = box(0.005, 0.06, 0.005, black); hair.position.set(-0.16, -0.08, faceZ + 0.03); head.add(hair); break; }
  }

  // eyes
  const eyeColor = mat(cfg.eyeColor);
  const eyes = [];
  const addEye = (x, y, r, pupilOff = [0, 0]) => {
    const e = sph(r, white, 7, 5);
    e.position.set(x, y, faceZ - r * 0.3);
    head.add(e);
    const iris = sph(r * 0.5, eyeColor, 6, 4);
    iris.position.set(x + pupilOff[0] * r, y + pupilOff[1] * r, faceZ + r * 0.55);
    head.add(iris);
    const p = sph(r * 0.25, black, 4, 3);
    p.position.set(x + pupilOff[0] * r, y + pupilOff[1] * r, faceZ + r * 0.75);
    head.add(p);
    eyes.push(e);
    return e;
  };
  switch (cfg.eyes) {
    case 'klein': addEye(-0.11, 0.07, 0.045); addEye(0.11, 0.07, 0.045); break;
    case 'schielend': addEye(-0.12, 0.07, 0.1, [0.4, 0]); addEye(0.12, 0.09, 0.08, [-0.4, 0.2]); break;
    case 'zyklop': addEye(0, 0.09, 0.15); break;
    case 'muede': {
      addEye(-0.12, 0.06, 0.09, [0, -0.3]);
      addEye(0.12, 0.06, 0.09, [0, -0.3]);
      for (const side of [-1, 1]) {
        const lid = sph(0.095, skin, 7, 3);
        lid.scale.y = 0.6;
        lid.position.set(side * 0.12, 0.1, faceZ - 0.02);
        head.add(lid);
        const bag = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.015, 3, 8, Math.PI), mat('#7a5a8a'));
        bag.position.set(side * 0.12, -0.02, faceZ + 0.02);
        bag.rotation.z = Math.PI;
        head.add(bag);
      }
      break;
    }
    case 'glubsch':
    default: addEye(-0.12, 0.08, 0.11, [0.15, 0.1]); addEye(0.13, 0.08, 0.12, [-0.1, -0.1]);
  }
  // eyebrows (hair colored)
  for (const side of [-1, 1]) {
    if (cfg.eyes === 'zyklop' && side === 1) continue;
    const brow = box(0.14, 0.035, 0.04, hairM);
    brow.position.set(cfg.eyes === 'zyklop' ? 0 : side * 0.12, 0.22, faceZ);
    brow.rotation.z = side * 0.15;
    head.add(brow);
  }

  // nose
  const noseG = new THREE.Group();
  noseG.position.set(0, -0.03, faceZ);
  head.add(noseG);
  switch (cfg.nose) {
    case 'spitz': { const n = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.25, 4), skin); n.rotation.x = Math.PI / 2; n.position.z = 0.1; noseG.add(n); break; }
    case 'schwein': {
      const n = cyl(0.08, 0.08, 0.08, 8, mat('#f08ca0'));
      n.rotation.x = Math.PI / 2; n.position.z = 0.04; noseG.add(n);
      for (const s of [-1, 1]) { const h = sph(0.02, dark, 4, 3); h.position.set(s * 0.03, 0, 0.085); noseG.add(h); }
      break;
    }
    case 'riesig': { const n = sph(0.13, mat('#e88a7a'), 6, 5); n.scale.set(0.9, 1, 1.4); n.position.set(0, -0.04, 0.1); noseG.add(n); break; }
    case 'keine': break;
    case 'knolle':
    default: { const n = sph(0.075, mat('#e8907a'), 6, 4); n.position.z = 0.05; noseG.add(n); }
  }

  // mouth (own group so it can open while eating)
  const mouth = new THREE.Group();
  mouth.position.set(0, -0.17, faceZ - 0.01);
  head.add(mouth);
  const lips = mat('#a83a3a');
  switch (cfg.mouth) {
    case 'offen': {
      const m = sph(0.08, dark, 6, 4); m.scale.set(1.3, 1, 0.4); mouth.add(m);
      const t = sph(0.04, mat('#d44a6a'), 5, 3); t.position.set(0, -0.04, 0.02); mouth.add(t);
      break;
    }
    case 'zahnluecke': {
      const m = box(0.2, 0.07, 0.04, dark); mouth.add(m);
      for (const x of [-0.06, 0.06]) { const t = box(0.05, 0.05, 0.03, white); t.position.set(x, 0.015, 0.02); mouth.add(t); }
      break;
    }
    case 'schmollmund': {
      const m = sph(0.07, lips, 6, 4); m.scale.set(1.4, 0.8, 0.8); m.position.z = 0.03; mouth.add(m);
      break;
    }
    case 'vampir': {
      const m = box(0.2, 0.05, 0.04, dark); mouth.add(m);
      for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.08, 4), white); f.rotation.x = Math.PI; f.position.set(s * 0.06, -0.04, 0.03); mouth.add(f); }
      break;
    }
    case 'grinsen':
    default: {
      const m = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.025, 3, 10, Math.PI), dark);
      m.rotation.z = Math.PI; m.position.y = 0.06; mouth.add(m);
    }
  }

  // hair
  switch (cfg.hair) {
    case 'irokese':
      for (let i = 0; i < 6; i++) {
        const c = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.3, 4), hairM);
        c.position.set(0, headTop + 0.08, -headR * 0.7 + i * 0.13);
        head.add(c);
      }
      break;
    case 'afro': {
      const a = new THREE.Mesh(new THREE.IcosahedronGeometry(headR * 1.25, 1), hairM);
      a.position.set(0, headTop * 0.45, -0.05);
      head.add(a);
      break;
    }
    case 'vokuhila': {
      const top = sph(headR * 1.03, hairM, 8, 4);
      top.scale.set(1, 0.45, 1);
      top.position.y = headTop * 0.62;
      head.add(top);
      const back = box(headR * 1.6, headR * 1.8, 0.12, hairM);
      back.position.set(0, -headR * 0.55, -headR * 0.85);
      head.add(back);
      break;
    }
    case 'scheitel': {
      const top = sph(headR * 1.04, hairM, 8, 4);
      top.scale.set(1, 0.5, 1.05);
      top.position.y = headTop * 0.58;
      top.rotation.z = 0.15;
      head.add(top);
      const swoop = box(0.35, 0.08, 0.2, hairM);
      swoop.position.set(0.12, headTop * 0.85, faceZ * 0.6);
      swoop.rotation.z = -0.3;
      head.add(swoop);
      break;
    }
    case 'spaghetti':
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const s = cyl(0.015, 0.015, 0.55, 3, hairM);
        s.position.set(Math.cos(a) * headR * 0.85, headTop * 0.2, Math.sin(a) * headR * 0.85 - 0.03);
        s.rotation.set(Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4);
        head.add(s);
      }
      break;
    case 'glatze':
    default: {
      const shine = sph(0.05, white, 4, 3);
      shine.position.set(0.1, headTop * 0.95, 0.12);
      head.add(shine);
    }
  }

  // beard
  switch (cfg.beard) {
    case 'schnauzer': {
      const s = box(0.24, 0.05, 0.05, hairM); s.position.set(0, -0.1, faceZ + 0.02); head.add(s);
      for (const side of [-1, 1]) { const e = box(0.05, 0.08, 0.04, hairM); e.position.set(side * 0.12, -0.14, faceZ); head.add(e); }
      break;
    }
    case 'vollbart': {
      const b = sph(headR * 0.85, hairM, 8, 4); b.scale.set(1.05, 0.75, 0.7); b.position.set(0, -0.22, faceZ * 0.45); head.add(b);
      const gap = box(0.16, 0.05, 0.05, dark); gap.position.set(0, -0.17, faceZ + 0.02); head.add(gap);
      break;
    }
    case 'ziegenbart': { const b = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.25, 4), hairM); b.rotation.x = Math.PI; b.position.set(0, -0.36, faceZ * 0.8); head.add(b); break; }
    case 'koteletten':
      for (const side of [-1, 1]) { const k = box(0.06, 0.25, 0.12, hairM); k.position.set(side * headR * 0.92, -0.05, 0.08); head.add(k); }
      break;
  }

  // accessories on head
  switch (cfg.accessory) {
    case 'hut': {
      const hm = mat('#7a8a5a');
      const brim = cyl(headR * 1.4, headR * 1.5, 0.04, 8, hm); brim.position.y = headTop * 0.8; head.add(brim);
      const top = cyl(headR * 0.9, headR, 0.22, 8, hm); top.position.y = headTop * 0.8 + 0.12; head.add(top);
      break;
    }
    case 'krone': {
      const cm = shinyMat('#ffd23f', { emissive: new THREE.Color('#4a3000') });
      const band = cyl(headR * 0.85, headR * 0.85, 0.12, 8, cm); band.position.y = headTop * 0.9; head.add(band);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; const c = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 4), cm); c.position.set(Math.cos(a) * headR * 0.85, headTop * 0.9 + 0.12, Math.sin(a) * headR * 0.85); head.add(c); }
      break;
    }
    case 'brille': {
      const fm = mat('#2a1a0a');
      for (const side of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.02, 3, 8), fm); r.position.set(side * 0.12, 0.08, faceZ + 0.08); head.add(r); }
      const bridge = box(0.08, 0.02, 0.02, fm); bridge.position.set(0, 0.1, faceZ + 0.08); head.add(bridge);
      break;
    }
    case 'propeller': {
      const cap = sph(headR * 1.02, mat('#4a7ae8'), 8, 3); cap.scale.y = 0.5; cap.position.y = headTop * 0.65; head.add(cap);
      const stick = cyl(0.015, 0.015, 0.15, 4, black); stick.position.y = headTop + 0.1; head.add(stick);
      const prop = new THREE.Group(); prop.position.y = headTop + 0.18; head.add(prop);
      const b1 = box(0.45, 0.02, 0.07, mat('#e8d23a')); prop.add(b1);
      const b2 = box(0.07, 0.02, 0.45, mat('#e83a3a')); prop.add(b2);
      g.userData.propeller = prop;
      break;
    }
    case 'zylinder': {
      const zm = mat('#151515');
      const brim = cyl(headR * 1.2, headR * 1.2, 0.03, 8, zm); brim.position.y = headTop * 0.85; head.add(brim);
      const top = cyl(headR * 0.75, headR * 0.75, 0.45, 8, zm); top.position.y = headTop * 0.85 + 0.23; head.add(top);
      break;
    }
  }

  const totalHeight = head.position.y + headTop + 0.1;
  let blink = 2;
  Object.assign(g.userData, {
    belly, head, mouth, arms, legs, eyes, skin, baseSkin: skin.color.clone(), height: totalHeight,
    bellyBase: belly.scale.clone(),
    update(t, dt) {
      // idle: breathing + slight sway
      const breathe = 1 + Math.sin(t * 2) * 0.03;
      belly.scale.set(g.userData.bellyBase.x * breathe, g.userData.bellyBase.y * breathe, g.userData.bellyBase.z * breathe);
      head.rotation.z = Math.sin(t * 0.9) * 0.06;
      if (!g.userData.lockArms) for (const [i, a] of arms.entries()) a.rotation.x = Math.sin(t * 1.4 + i * Math.PI) * 0.12;
      if (g.userData.propeller) g.userData.propeller.rotation.y += dt * 12;
      blink -= dt;
      if (blink < 0) {
        for (const e of eyes) e.scale.y = 0.1;
        if (blink < -0.12) { blink = 2 + Math.random() * 3; for (const e of eyes) e.scale.y = 1; }
      }
    },
  });
  return g;
}
