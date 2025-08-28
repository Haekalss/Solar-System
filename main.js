// Import dari file lokal
import * as THREE from "./lib/three.module.js";
import { OrbitControls } from "./lib/OrbitControls.js";


// === Setup Scene ===
const scene = new THREE.Scene();

// Camera
const camera = new THREE.PerspectiveCamera(
  60,
  window.innerWidth / window.innerHeight,
  0.1,
  1000
);
camera.position.set(0, 50, 150);

// Renderer
const canvas = document.getElementById("solarSystem");
let renderer;
if (!canvas) {
  console.error("Canvas dengan id 'solarSystem' tidak ditemukan!");
} else {
  renderer = new THREE.WebGLRenderer({ canvas: canvas });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(window.devicePixelRatio);
  // enable shadows
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // NOTE: renderer.physicallyCorrectLights removed in newer three.js; leave defaults
}

// Controls
let controls;
if (canvas) {
  controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.minDistance = 20;
  controls.maxDistance = 300;
  // Rotation limits (prevent flipping too far up/down or unlimited spin left/right)
  // minPolarAngle = how far you can go up (0 = top), maxPolarAngle = how far you can go down (PI = bottom)
  // allow full up/down rotation (no hard limit on X rotation)
  // allow completely free rotation on both axes (no clamp)
  controls.minPolarAngle = -Infinity;
  controls.maxPolarAngle = Infinity;
  controls.minAzimuthAngle = -Infinity;
  controls.maxAzimuthAngle = Infinity;
  // Limit azimuth (left/right). Use -PI..PI range; tighten to prevent full spin if desired
  controls.minAzimuthAngle = -Math.PI * 0.75; // left limit
  controls.maxAzimuthAngle = Math.PI * 0.75;  // right limit

  // Panning / target limits: define bounds for controls.target so user can't pan camera away
  const panBounds = {
    minX: -160, maxX: 160,
    minY: -30,  maxY: 120,
    minZ: -160, maxZ: 160
  };

  // Camera absolute position bounds (safety clamp)
  const cameraBounds = {
    minX: -300, maxX: 300,
    minY: -80,  maxY: 300,
    minZ: -300, maxZ: 300
  };

  // helper clamp function
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  // expose clamp function and bounds on controls so animate() can use them
  controls._clampTarget = function() {
    controls.target.x = clamp(controls.target.x, panBounds.minX, panBounds.maxX);
    controls.target.y = clamp(controls.target.y, panBounds.minY, panBounds.maxY);
    controls.target.z = clamp(controls.target.z, panBounds.minZ, panBounds.maxZ);
  };
  controls._clampCameraPosition = function() {
    camera.position.x = clamp(camera.position.x, cameraBounds.minX, cameraBounds.maxX);
    camera.position.y = clamp(camera.position.y, cameraBounds.minY, cameraBounds.maxY);
    camera.position.z = clamp(camera.position.z, cameraBounds.minZ, cameraBounds.maxZ);
  };
}

// === Lighting ===
// ambient light: slightly stronger so nights are not completely black
const ambientLight = new THREE.AmbientLight(0xffffff, 0.18);
scene.add(ambientLight);

// sun as main scene light: increase intensity and range for stronger illumination
const sunLight = new THREE.PointLight(0xffffff, 4.2, 3000);
sunLight.castShadow = true;
sunLight.shadow.mapSize.width = 1024;
sunLight.shadow.mapSize.height = 1024;
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);

// make a nicer space background using a canvas texture
function createSpaceBackground(width = 2048, height = 1024) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');

  // much darker, near-black base
  const g = ctx.createLinearGradient(0, 0, 0, height);
  g.addColorStop(0, '#000003');
  g.addColorStop(1, '#000000');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);

  // very faint Milky Way band (draw as rotated, blurred strip to avoid hard rectangular edges)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // create a subtle gradient for the band
  const band = ctx.createLinearGradient(0, -1, 0, 1);
  band.addColorStop(0, 'rgba(255,255,255,0)');
  band.addColorStop(0.45, 'rgba(220,220,230,0.006)');
  band.addColorStop(0.5, 'rgba(255,255,255,0.01)');
  band.addColorStop(0.55, 'rgba(220,220,230,0.006)');
  band.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = band;

  // rotate and draw a narrow rectangle centered on the canvas
  const angle = -0.18; // slight tilt
  ctx.translate(width / 2, height / 2);
  ctx.rotate(angle);
  // apply a stronger blur so edges are very smooth and band is subtle
  const prevFilter = ctx.filter;
  try {
    ctx.filter = 'blur(10px)';
  } catch (e) {
    ctx.filter = prevFilter;
  }
  const bandHeight = Math.floor(height * 0.08); // narrower band (~8% of height)
  ctx.fillRect(-width, -bandHeight / 2, width * 2, bandHeight);
  // reset transform/filter
  ctx.filter = prevFilter;
  ctx.restore();

  // very faint nebular smudges
  function addSmudge(x, y, r, alpha) {
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, `rgba(200,200,220,${alpha})`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.globalCompositeOperation = 'source-over';
  }
  addSmudge(width * 0.6, height * 0.35, 220, 0.01);
  addSmudge(width * 0.28, height * 0.5, 160, 0.01);

  // stars - draw in two layers so the texture fully fills the canvas
  // faint background layer (many small, very faint dots)
  const faintCount = Math.floor((width * height) / (1024 * 512) * 1200); // scale with canvas size
  for (let i = 0; i < faintCount; i++) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = Math.random() * 0.9;
    const alpha = 0.03 + Math.random() * 0.07; // very faint
    ctx.beginPath();
    ctx.fillStyle = `rgba(255,255,255,${alpha})`;
    ctx.arc(x, y, Math.max(0.2, r * 0.6), 0, Math.PI * 2);
    ctx.fill();
  }

  // brighter foreground layer (sparser, brighter stars with subtle glow)
  const brightCount = Math.floor((width * height) / (1024 * 512) * 500);
  for (let i = 0; i < brightCount; i++) {
    let x = Math.random() * width;
    let y = Math.random() * height;
    if (Math.random() < 0.36) {
      const bandY = height * (0.45 + (Math.sin((x / width) * Math.PI * 2) * 0.05));
      y = bandY + (Math.random() - 0.5) * height * 0.06 * (1 - Math.random());
    }

    const r = Math.random() * 1.6;
    const alpha = 0.22 + Math.random() * 0.6;
    const glow = Math.random() * 0.6;
    ctx.beginPath();
    ctx.fillStyle = `rgba(255,255,255,${alpha * 0.28})`;
    ctx.arc(x, y, r + glow, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.fillStyle = `rgba(255,255,255,${alpha})`;
    ctx.arc(x, y, Math.max(0.4, r * 0.45), 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  // avoid repeating seams and use linear filtering for smooth look
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = renderer ? renderer.capabilities.getMaxAnisotropy() : 1;
  tex.needsUpdate = true;
  return tex;
}

// Use a rotating skysphere (moving background) instead of a static scene.background
const skyTexture = createSpaceBackground();
// prefer ClampToEdge to avoid a visible seam where the texture would repeat
skyTexture.wrapS = skyTexture.wrapT = THREE.ClampToEdgeWrapping;
let skySphere = null;
{
  // use higher segment count to reduce UV/pole distortion and make the sphere fully smooth
  const skyGeo = new THREE.SphereGeometry(2000, 64, 64);
  const skyMat = new THREE.MeshBasicMaterial({ map: skyTexture, side: THREE.BackSide });
  skySphere = new THREE.Mesh(skyGeo, skyMat);
  skySphere.frustumCulled = false;
  scene.add(skySphere);
}

// make sure sky sphere does not write depth (so sprites can render on top reliably)
if (skySphere && skySphere.material) {
  skySphere.material.depthWrite = false;
  skySphere.renderOrder = 0;
}

// add extra star points (separate from background texture) for depth and parallax
function createStarPoints(count = 1000, radiusMin = 300, radiusMax = 900) {
  const positions = new Float32Array(count * 3);
  const starData = new Array(count);
  for (let i = 0; i < count; i++) {
    // random orbital parameters for a gentle orbit
    const r = radiusMin + Math.random() * (radiusMax - radiusMin);
    // sample uniformly on the sphere: u = cos(theta) in [-1,1], phi in [0,2pi)
    const u = Math.random() * 2 - 1; // y/r (vertical component)
    const phi = Math.random() * Math.PI * 2;
    const speed = (0.0002 + Math.random() * 0.0012) * (1 + (r / radiusMax));
    starData[i] = { r, u, phi, speed };
    // convert to Cartesian
    const cosTerm = Math.sqrt(Math.max(0, 1 - u * u));
    const x = r * cosTerm * Math.cos(phi);
    const y = r * u;
    const z = r * cosTerm * Math.sin(phi);
    positions[i*3] = x;
    positions[i*3+1] = y;
    positions[i*3+2] = z;
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({ color: 0xffffff, size: 2.0, sizeAttenuation: true, transparent: true, opacity: 0.95 });
  const points = new THREE.Points(geom, mat);
  points.frustumCulled = false;
  // attach starData for animation and lookup
  points.userData.starData = starData;
  scene.add(points);
  return points;
}

// make more 3D stars and distribute them across full vertical range so background feels filled
const extraStars = createStarPoints(2200, 300, 1200);

// distant nebula removed per user request

// current center position for orbits (defaults to origin until set to sun later)
let currentCenterObject = null;
const currentCenterPosition = new THREE.Vector3(0, 0, 0);

function setCenterToObject(obj) {
  if (!obj) return;
  currentCenterObject = obj;
  // get world position
  if (obj.getWorldPosition) {
    obj.getWorldPosition(currentCenterPosition);
  } else {
    currentCenterPosition.set(0,0,0);
  }
  // clear any star-focused index since center is now an object
  if (focusState && focusState.starFocus) { focusState.starFocus.pointsObj = null; focusState.starFocus.index = -1; }
  // immediately set controls target to the new center so camera will look at it
  if (controls) {
    controls.target.copy(currentCenterPosition);
    controls._clampTarget && controls._clampTarget();
  }
}

function setCenterToPosition(pos) {
  if (!pos) return;
  currentCenterObject = null;
  currentCenterPosition.copy(pos);
  if (controls) {
    controls.target.copy(currentCenterPosition);
    controls._clampTarget && controls._clampTarget();
  }
}

// ---------- Click-to-focus (raycast) and smooth camera focus transition ----------
// clock for smooth transitions
const _clock = new THREE.Clock();

const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();
const CLICKABLE_DISTANCE = 200; // max camera->object distance to allow click-to-focus
const FOCUS_DURATION = 900; // ms

let focusState = {
  active: false,
  fromPos: new THREE.Vector3(),
  toPos: new THREE.Vector3(),
  fromTarget: new THREE.Vector3(),
  toTarget: new THREE.Vector3(),
  t: 0,
  duration: FOCUS_DURATION
};
// if focusing a star (Points), store reference to points object and index
focusState.starFocus = { pointsObj: null, index: -1 };
// when a focus completes on a moving star, follow it using this offset
focusState.followStar = false;
focusState.followOffset = new THREE.Vector3();

// focus to a world position (Vector3). radiusHint allows closer/farther framing
function startFocusOnPosition(worldPos, radiusHint = 3) {
  if (!worldPos) return;
  const objPos = worldPos.clone();
  // desired camera distance based on hint
  let desiredDistance = Math.max(radiusHint * 4, 6);

  // compute direction from object to current camera and place camera at desiredDistance
  const dir = new THREE.Vector3().subVectors(camera.position, objPos).normalize();
  const desiredCamPos = new THREE.Vector3().copy(objPos).add(dir.multiplyScalar(desiredDistance));

  // store lerp state
  focusState.active = true;
  focusState.fromPos.copy(camera.position);
  focusState.toPos.copy(desiredCamPos);
  // snapshot current controls.target as fromTarget (use clone to avoid reference)
  focusState.fromTarget.copy(controls.target);
  focusState.toTarget.copy(objPos);
  focusState.t = 0;
  focusState.duration = FOCUS_DURATION;
}

function startFocusOn(object) {
  if (!object) return;
  const objPos = new THREE.Vector3();
  // if object is a Points or has no geometry, use its world position
  if (object.getWorldPosition) {
    object.getWorldPosition(objPos);
  } else {
    objPos.set(0,0,0);
  }
  // try to infer radius
  let radius = 3;
  if (object.geometry && object.geometry.parameters && object.geometry.parameters.radius) {
    radius = object.geometry.parameters.radius;
  }
  startFocusOnPosition(objPos, radius);
}

function resetFocusToSun() {
  // focus back to sun and move camera to a pleasing distance
  // clear star follow state
  focusState.starFocus.pointsObj = null;
  focusState.starFocus.index = -1;
  focusState.followStar = false;
  // re-enable controls
  if (controls) controls.enabled = true;
  startFocusOn(sun);
}

// clear follow state without moving camera (used for ESC or clicking empty space)
function clearFollow() {
  if (focusState && focusState.starFocus) {
    focusState.starFocus.pointsObj = null;
    focusState.starFocus.index = -1;
  }
  focusState.followStar = false;
  // re-enable manual controls
  if (controls) controls.enabled = true;
}

// click / pointer handler
if (canvas) {
  canvas.addEventListener('click', function (ev) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(mouse, camera);

    // build list of clickable objects: planets, moons, sun, and extraStars
    const clickable = [];
    planets.forEach(p => clickable.push(p));
    moons.forEach(m => clickable.push(m));
    clickable.push(sun);
    if (extraStars) clickable.push(extraStars);

    const hits = raycaster.intersectObjects(clickable, true);
    // filter out any hits that belong to unpickable objects (nebula sprites)
    const validHits = hits.filter(h => !(h.object && h.object.userData && h.object.userData.unpickable));
    if (validHits.length > 0) {
      const hit = validHits[0];
      const picked = hit.object;
      // If the hit is the Points starfield, use the intersection point
      if (picked === extraStars && hit.point) {
        // determine closest vertex index by scanning positions
        const geom = extraStars.geometry;
        const posAttr = geom.getAttribute('position');
        let closestIdx = -1;
        let closestDist = Infinity;
        for (let i = 0; i < posAttr.count; i++) {
          const vx = posAttr.getX(i);
          const vy = posAttr.getY(i);
          const vz = posAttr.getZ(i);
          const d = hit.point.distanceToSquared(new THREE.Vector3(vx, vy, vz));
          if (d < closestDist) { closestDist = d; closestIdx = i; }
        }
        if (closestIdx >= 0) {
          // compute world pos of that star and set it as current center
          const worldPos = new THREE.Vector3(posAttr.getX(closestIdx), posAttr.getY(closestIdx), posAttr.getZ(closestIdx));
          // clear previous follow flags
          clearFollow();
          // set orbital center immediately so planets start orbiting the clicked star
          setCenterToPosition(worldPos);
          // mark this star as the focused star so focus/follow logic tracks it
          focusState.starFocus.pointsObj = extraStars;
          focusState.starFocus.index = closestIdx;
          // smooth camera focus to that point
          startFocusOnPosition(worldPos, 1.5);
        }
      } else {
        // Focus camera to the picked object (planets/moons) but DO NOT change the orbital center.
        // Only clicking the Sun or clicking a star point will change the system center.
        clearFollow();
        startFocusOn(picked);
        // If user clicked the Sun itself, make it the center; otherwise keep existing center.
        if (picked === sun) {
          setCenterToObject(picked);
        }
      }
    } else {
      // clicked empty space -> clear any follow/focus state but do not move the camera target
      clearFollow();
    }
  }, false);
}

// keyboard: Escape to reset focus to sun
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' || e.key === 'Esc') resetFocusToSun();
});

// === Matahari ===
const sunGeometry = new THREE.SphereGeometry(10, 32, 32);
// physical sun material with emissive color for stronger appearance
const sunMaterial = new THREE.MeshPhysicalMaterial({ color: 0xfff1aa, roughness: 0.08, metalness: 0.0, emissive: 0xffd466, emissiveIntensity: 3.2 });
const sun = new THREE.Mesh(sunGeometry, sunMaterial);
scene.add(sun);

// generate a glow sprite for the sun
function createGlowSprite(size = 512, inner = 'rgba(255,230,120,0.95)', outer = 'rgba(255,150,30,0.0)') {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size/2, size/2, 0, size/2, size/2, size/2);
  g.addColorStop(0, inner);
  g.addColorStop(0.4, 'rgba(255,200,80,0.25)');
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0,0,size,size);
  const tex = new THREE.CanvasTexture(c);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}

// add glow sprite slightly larger than sun
const glowTex = createGlowSprite(512);
const spriteMat = new THREE.SpriteMaterial({ map: glowTex, color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, opacity: 1.0, depthWrite: false });
const glow = new THREE.Sprite(spriteMat);
glow.scale.set(48, 48, 1);
glow.position.copy(sun.position);
glow.renderOrder = 10000;
scene.add(glow);
// ensure the sun light follows the sun position
sunLight.position.copy(sun.position);

// === Data Planet ===
// helper: generate a simple canvas texture for a planet (procedural, no external images)
function colorToHexString(n) {
  return '#' + n.toString(16).padStart(6, '0');
}

// convert numeric hex color (0xRRGGBB) or '#rrggbb' string to 'rgba(r,g,b,a)'
function hexToRgba(input, a = 1.0) {
  let hex = input;
  if (typeof input === 'number') hex = colorToHexString(input);
  if (hex[0] === '#') hex = hex.slice(1);
  const r = parseInt(hex.substring(0,2), 16);
  const g = parseInt(hex.substring(2,4), 16);
  const b = parseInt(hex.substring(4,6), 16);
  return `rgba(${r},${g},${b},${a})`;
}

function generatePlanetTexture(baseColor, name = '', w = 1024, h = 512) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  const baseHex = colorToHexString(baseColor);

  // helpers
  function noiseDots(count, colorFunc, alphaRange = [0.08, 0.35], sizeFactor = 0.02) {
    for (let i = 0; i < count; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      const r = Math.random() * (w * sizeFactor);
      const col = colorFunc ? colorFunc() : baseHex;
      ctx.globalAlpha = alphaRange[0] + Math.random() * (alphaRange[1] - alphaRange[0]);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // fill base
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, w, h);

  const n = name.toLowerCase();
  if (n.includes('bumi') || n.includes('earth')) {
    // Earth-like: oceans + green/brown continents + clouds
    ctx.fillStyle = '#1a4f9c'; // deep ocean
    ctx.fillRect(0, 0, w, h);
    // continents: random blobs
    for (let i = 0; i < 12; i++) {
      const cx = Math.random() * w;
      const cy = Math.random() * h;
      const rw = 120 + Math.random() * 220;
      const rh = 60 + Math.random() * 140;
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(rw, rh));
      grad.addColorStop(0, shadeColor('#2f8a33', -10 + Math.random() * 20));
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.95;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rw, rh, Math.random() * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    // land details
    noiseDots(200, () => shadeColor('#2f8a33', -10 + Math.random() * 30), [0.05, 0.2], 0.01);
    // clouds
    for (let i = 0; i < 60; i++) {
      const cx = Math.random() * w;
      const cy = Math.random() * h;
      const rw = 60 + Math.random() * 160;
      const rh = 20 + Math.random() * 80;
      ctx.globalAlpha = 0.12 + Math.random() * 0.18;
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, rw, rh, Math.random() * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (n.includes('mars')) {
    // Mars: rusty base with darker regions and craters
    ctx.fillStyle = '#b54b2d';
    ctx.fillRect(0, 0, w, h);
    noiseDots(800, () => shadeColor('#b54b2d', -15 + Math.random() * 30), [0.06, 0.25], 0.02);
    // craters
    for (let i = 0; i < 80; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      const r = 6 + Math.random() * 28;
      ctx.globalAlpha = 0.18 + Math.random() * 0.25;
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  } else if (n.includes('jupiter')) {
    // Jupiter: horizontal bands and a large spot
    const bands = 12;
    for (let i = 0; i < bands; i++) {
      const t = i / bands;
      const col = shadeColor('#d99b6b', (Math.random() - 0.5) * 20);
      ctx.fillStyle = col;
      const y = Math.floor(t * h);
      ctx.fillRect(0, y, w, Math.ceil(h / bands) + Math.random() * 6);
    }
    // add band noise
    noiseDots(1200, null, [0.02, 0.08], 0.012);
    // Great Red Spot-ish
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = '#b85a3e';
    ctx.beginPath();
    ctx.ellipse(w * 0.6, h * 0.55, 110, 60, 0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  } else if (n.includes('saturnus') || n.includes('saturn')) {
    // Saturn: pale base with subtle banding
    ctx.fillStyle = '#d8c79a';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) {
      const y = Math.random() * h;
      ctx.globalAlpha = 0.06 + Math.random() * 0.08;
      ctx.fillStyle = shadeColor('#d8c79a', (Math.random() - 0.5) * 12);
      ctx.fillRect(0, y, w, 6 + Math.random() * 12);
    }
    noiseDots(300, null, [0.02, 0.08], 0.015);
  } else if (n.includes('uranus') || n.includes('uran')) {
    ctx.fillStyle = '#76d0e6';
    ctx.fillRect(0, 0, w, h);
    noiseDots(300, () => shadeColor('#76d0e6', -8 + Math.random() * 16), [0.03, 0.09], 0.02);
  } else if (n.includes('neptunus') || n.includes('nept')) {
    ctx.fillStyle = '#2b6fd6';
    ctx.fillRect(0, 0, w, h);
    noiseDots(400, () => shadeColor('#2b6fd6', -8 + Math.random() * 12), [0.03, 0.12], 0.02);
  } else if (n.includes('venus') || n.includes('ven')) {
    // Venus: yellowish, cloudy
    ctx.fillStyle = '#eecb8b';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 120; i++) {
      ctx.globalAlpha = 0.025 + Math.random() * 0.06;
      ctx.fillStyle = '#f2e6c2';
      const y = Math.random() * h;
      ctx.fillRect(0, y, w, 1 + Math.random() * 4);
    }
    noiseDots(200, null, [0.02, 0.05], 0.02);
  } else {
    // generic: base with subtle spots
    noiseDots(600, () => shadeColor(baseHex, -10 + Math.random() * 20), [0.04, 0.2], 0.02);
  }

  ctx.globalAlpha = 1;
  return c;
}

// tiny helper to shade hex color (amount in percent)
function shadeColor(hex, percent) {
  // hex like #rrggbb
  const f = hex.slice(1);
  const r = parseInt(f.substring(0,2), 16);
  const g = parseInt(f.substring(2,4), 16);
  const b = parseInt(f.substring(4,6), 16);
  const t = percent < 0 ? 0 : 255;
  const p = Math.abs(percent) / 100;
  const R = Math.round((t - r) * p) + r;
  const G = Math.round((t - g) * p) + g;
  const B = Math.round((t - b) * p) + b;
  return `rgb(${R},${G},${B})`;
}

const planetsData = [
  { name: "Merkurius", color: 0xaaaaaa, size: 1.5, distance: 15, speed: 0.02 },
  { name: "Venus", color: 0xffcc88, size: 2.5, distance: 25, speed: 0.015 },
  { name: "Bumi", color: 0x3399ff, size: 2.5, distance: 35, speed: 0.01 },
  { name: "Mars", color: 0xff5533, size: 2, distance: 45, speed: 0.008 },
  { name: "Jupiter", color: 0xffaa77, size: 7, distance: 60, speed: 0.005 },
  { name: "Saturnus", color: 0xffdd99, size: 6, distance: 80, speed: 0.003, ring: true },
  { name: "Uranus", color: 0x66ddff, size: 4.5, distance: 100, speed: 0.002 },
  { name: "Neptunus", color: 0x3355ff, size: 4.5, distance: 120, speed: 0.001 },
];

const planets = [];
const moons = [];

// --- Comet system ---
const comets = [];

function spawnCometFromStarIndex(starIndex) {
  if (!extraStars || !extraStars.geometry) return null;
  const posAttr = extraStars.geometry.getAttribute('position');
  if (!posAttr || starIndex < 0 || starIndex >= posAttr.count) return null;
  const sx = posAttr.getX(starIndex);
  const sy = posAttr.getY(starIndex);
  const sz = posAttr.getZ(starIndex);
  const start = new THREE.Vector3(sx, sy, sz);
  // pick a target somewhere near the system center with some randomness
  const dir = new THREE.Vector3().subVectors(currentCenterPosition, start).add(new THREE.Vector3((Math.random()-0.5)*200, (Math.random()-0.5)*80, (Math.random()-0.5)*200)).normalize();
  const speed = 120 + Math.random() * 260; // world units per second (slightly broader distribution)

  // comet visual: small bright sprite + trailing line
  const cTex = createGlowSprite(128, 'rgba(255,255,255,0.95)', 'rgba(255,200,150,0.0)');
  const mat = new THREE.SpriteMaterial({ map: cTex, color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  // choose comet size relative to nearest planet so scale looks realistic
  let cometScale = 2.0;
  try {
    if (planets && planets.length) {
      let minD = Infinity;
      let nearest = null;
      for (let i=0;i<planets.length;i++) {
        const pd = planets[i];
        const d = pd.position.distanceTo(start);
        if (d < minD) { minD = d; nearest = pd; }
      }
      if (nearest && nearest.geometry && nearest.geometry.parameters && nearest.geometry.parameters.radius) {
        const pr = nearest.geometry.parameters.radius;
        // comet is much smaller than planet: scale factor around 0.18..0.45 of planet radius
        cometScale = Math.max(0.6, Math.min(6.0, pr * (0.12 + Math.random()*0.18)));
      }
    }
  } catch(e) {}
    // make head slightly larger than base scale and add separate glow sprite for halo
      sprite.scale.set(cometScale * 1.1, cometScale * 1.1, 1);
    // create head glow as child sprite, larger and softer
    try {
  const glowSize = Math.max(14, cometScale * 3.0);
  const glowTex = createGlowSprite(Math.max(64, Math.round(glowSize * 10)), 'rgba(255,250,220,1)', 'rgba(255,160,80,0.0)');
      const glowMat = new THREE.SpriteMaterial({ map: glowTex, color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
      const headGlow = new THREE.Sprite(glowMat);
  headGlow.scale.set(cometScale * 3.0, cometScale * 3.0, 1);
      headGlow.renderOrder = 10001;
      headGlow.position.set(0,0,0);
      // attach headGlow to main sprite so it follows position/rotation
      sprite.add(headGlow);
      // expose for later per-frame pulsing
      sprite.userData.headGlow = headGlow;
    } catch (e) {
      // ignore glow creation errors
    }
  sprite.position.copy(start);
  sprite.frustumCulled = false;
  // store velocity vector for smooth movement
  const velocity = dir.clone().multiplyScalar(speed);
  sprite.userData = { dir: dir.clone(), velocity: velocity, speed: speed, birth: Date.now()/1000, life: 6 + Math.random()*5 };
  scene.add(sprite);

  // tail: length scaled to comet size but kept bounded so not too long
  const tailCount = Math.max(10, Math.min(36, Math.round(12 + cometScale * 4)));
  const tailPos = new Float32Array(tailCount * 3);
  for (let i=0;i<tailCount;i++){ tailPos[i*3]=start.x; tailPos[i*3+1]=start.y; tailPos[i*3+2]=start.z; }
  const tailGeom = new THREE.BufferGeometry();
  tailGeom.setAttribute('position', new THREE.BufferAttribute(tailPos, 3));
  // tail thickness and opacity scale with comet size
  const tailOpacity = Math.max(0.35, Math.min(0.95, 0.15 + (cometScale / 8)));
  const tailWidth = Math.max(1, Math.min(4, Math.round(cometScale / 1.5)));
  const tailMat = new THREE.LineBasicMaterial({ color: 0xfff2e0, transparent: true, opacity: tailOpacity, linewidth: tailWidth, blending: THREE.AdditiveBlending });
  const tail = new THREE.Line(tailGeom, tailMat);
  tail.frustumCulled = false;
  scene.add(tail);

  const comet = { sprite, tail, tailCount, startTime: Date.now()/1000, tailPos };
  comets.push(comet);
  return comet;
}

// spawn a comet from a random star every 15 seconds
setInterval(()=>{
  if (!extraStars || !extraStars.geometry) return;
  const posAttr = extraStars.geometry.getAttribute('position');
  if (!posAttr) return;
  // pick a random star index biased towards brighter foreground stars
  const idx = Math.floor(Math.random() * posAttr.count);
  spawnCometFromStarIndex(idx);
}, 15000);

planetsData.forEach(p => {
  const geometry = new THREE.SphereGeometry(p.size, 32, 32);
  const material = new THREE.MeshPhongMaterial({ color: p.color, flatShading: true });
  const planet = new THREE.Mesh(geometry, material);

  // generate textured material (pass planet name so each planet gets distinct pattern)
  const canvasTex = new THREE.CanvasTexture(generatePlanetTexture(p.color, p.name));
  canvasTex.anisotropy = renderer ? renderer.capabilities.getMaxAnisotropy() : 1;
  canvasTex.wrapS = canvasTex.wrapT = THREE.RepeatWrapping;
  canvasTex.repeat.set(1, 1);
  canvasTex.encoding = THREE.sRGBEncoding;
  canvasTex.needsUpdate = true;

  // choose material look depending on planet type (cartoon-realistic balance)
  function materialPropsFor(name) {
    const n = name.toLowerCase();
    if (n.includes('jupiter')) return { roughness: 0.6, metalness: 0.0 };
    if (n.includes('saturn')) return { roughness: 0.62, metalness: 0.0 };
    if (n.includes('uran') || n.includes('nept')) return { roughness: 0.7, metalness: 0.0 };
    if (n.includes('bumi') || n.includes('earth')) return { roughness: 0.55, metalness: 0.0 };
    if (n.includes('venus')) return { roughness: 0.8, metalness: 0.0 };
    if (n.includes('mars')) return { roughness: 0.88, metalness: 0.0 };
    return { roughness: 0.85, metalness: 0.0 };
  }

  const props = materialPropsFor(p.name);
  // use a physical material so highlights and subtle reflections look richer
  const texturedMat = new THREE.MeshPhysicalMaterial({ map: canvasTex, roughness: props.roughness, metalness: props.metalness, flatShading: false, clearcoat: 0.08, clearcoatRoughness: 0.6 });
  texturedMat.envMapIntensity = 0.35;
  texturedMat.reflectivity = 0.25;
  // give a subtle emissive tint per-planet so they don't appear too dark
  try {
    const emissiveColor = new THREE.Color(p.color);
    // desaturate the emissive slightly by scaling down
    emissiveColor.multiplyScalar(0.22);
    texturedMat.emissive = emissiveColor;
    // scale emissive intensity based on planet size but keep it subtle
    texturedMat.emissiveIntensity = Math.min(0.9, 0.08 + (p.size * 0.04));
    // strengthen environment response slightly
    texturedMat.envMapIntensity = 0.5;
  } catch (e) {
    texturedMat.emissive = new THREE.Color(0x000000);
    texturedMat.emissiveIntensity = 0.0;
  }

  // Inject a small shader modification that brightens fragments facing the sun
  texturedMat.onBeforeCompile = (shader) => {
  shader.uniforms.sunPos = { value: new THREE.Vector3() };
  shader.uniforms.sunBoost = { value: 2.6 };
    // varyings
    shader.vertexShader = 'varying vec3 vWorldPos;\nvarying vec3 vNormalWorld;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('void main() {', 'void main() {\n    vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;\n    vNormalWorld = normalize(mat3(modelMatrix) * normal);');
    shader.fragmentShader = 'varying vec3 vWorldPos;\nvarying vec3 vNormalWorld;\nuniform vec3 sunPos;\nuniform float sunBoost;\n' + shader.fragmentShader;
    // inject addition before tonemapping so it affects lighting
    const token = '#include <tonemapping_fragment>';
    const insert = '\n    // sun-facing boost\n    float _nl = max(dot(normalize(vNormalWorld), normalize(sunPos - vWorldPos)), 0.0);\n    vec3 _sunAdd = _nl * sunBoost * vec3(1.0);\n    outgoingLight += _sunAdd;\n\n' + token;
    shader.fragmentShader = shader.fragmentShader.replace(token, insert);
    // store refs so we can update them per-frame
    texturedMat.userData._sunUniforms = shader.uniforms;
  };
  planet.material = texturedMat;

  // create a simple bump map from the same canvas (grayscale noise)
  function createBumpFromCanvas(canvas) {
    const w = canvas.width, h = canvas.height;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    ctx.drawImage(canvas, 0, 0);
    const img = ctx.getImageData(0,0,w,h);
    // convert to grayscale and amplify
    for (let i = 0; i < img.data.length; i += 4) {
      const v = (img.data[i] + img.data[i+1] + img.data[i+2]) / 3;
      const nv = Math.min(255, Math.max(0, v * 1.2));
      img.data[i] = img.data[i+1] = img.data[i+2] = nv;
    }
    ctx.putImageData(img, 0, 0);
    const bumpTex = new THREE.CanvasTexture(c);
    bumpTex.wrapS = bumpTex.wrapT = THREE.RepeatWrapping;
    bumpTex.repeat.set(1,1);
    bumpTex.minFilter = THREE.LinearFilter;
    bumpTex.magFilter = THREE.LinearFilter;
    bumpTex.needsUpdate = true;
    return bumpTex;
  }

  const bump = createBumpFromCanvas(canvasTex.image);
  planet.material.bumpMap = bump;
  planet.material.bumpScale = 0.08 * (p.size / 2);
  planet.material.needsUpdate = true;

  // initialize planet with a random orbital phase so they are not lined up on refresh
  const initAngle = Math.random() * Math.PI * 2;
  planet.userData = { name: p.name, angle: initAngle, speed: p.speed, distance: p.distance };
  planet.position.x = currentCenterPosition.x + Math.cos(initAngle) * p.distance;
  planet.position.z = currentCenterPosition.z + Math.sin(initAngle) * p.distance;

  scene.add(planet);
  planets.push(planet);
  // enable shadows on planets
  planet.castShadow = true;
  planet.receiveShadow = true;

  // add a subtle local light for this planet so it appears to have its own glow
    try {
    // slightly stronger local lights so small planets still read as lit objects
    const plIntensity = Math.min(1.6, 0.28 + (p.size * 0.08));
    const plRange = (p.size * 16) + 26;
    const planetLight = new THREE.PointLight(p.color, plIntensity, plRange, 2);
    planetLight.castShadow = false; // local glow doesn't need shadows
    // place at planet center so it lights the nearby surface; attach to planet so it follows
    planetLight.position.set(0, 0, 0);
    planet.add(planetLight);
    planet.userData.localLight = planetLight;
  } catch (e) { /* ignore if lights unavailable */ }

  // add a subtle additive glow sprite so each planet has a soft halo (colored per-planet)
  try {
  const innerRgba = hexToRgba(p.color, 0.92);
  // create a small glow texture tuned to planet color (inner color uses planet rgba)
  const glowTexForPlanet = createGlowSprite(Math.max(128, Math.round(p.size * 40)), innerRgba, 'rgba(0,0,0,0)');
  const glowSpriteMat = new THREE.SpriteMaterial({ map: glowTexForPlanet, color: p.color, transparent: true, blending: THREE.AdditiveBlending, opacity: 0.6, depthWrite: false });
    const glowSprite = new THREE.Sprite(glowSpriteMat);
    // scale glow by planet size (larger planets get larger halo)
    const gScale = Math.max(6, p.size * 6);
    glowSprite.scale.set(gScale, gScale, 1);
    glowSprite.renderOrder = 9000;
    // attach to planet so it moves/rotates with it
    planet.add(glowSprite);
    planet.userData.glowSprite = glowSprite;
  } catch (e) { /* ignore if canvas/texture creation fails */ }

  // Tambahin ring untuk Saturnus
  if (p.ring) {
    const ringGeometry = new THREE.RingGeometry(p.size + 1, p.size + 3, 64);
    // create a simple striped texture for the rings
    const rc = document.createElement('canvas');
    rc.width = 512; rc.height = 128;
    const rctx = rc.getContext('2d');
    rctx.fillStyle = 'rgba(200,200,200,0.9)';
    rctx.fillRect(0, 0, rc.width, rc.height);
    for (let i = 0; i < 20; i++) {
      rctx.fillStyle = `rgba(0,0,0,${0.02 + Math.random() * 0.08})`;
      rctx.fillRect(i * 25, 0, 12, rc.height);
    }
    const ringTex = new THREE.CanvasTexture(rc);
    ringTex.wrapS = ringTex.wrapT = THREE.RepeatWrapping;
    const ringMaterial = new THREE.MeshBasicMaterial({ map: ringTex, side: THREE.DoubleSide, transparent: true });
    const ring = new THREE.Mesh(ringGeometry, ringMaterial);
    ring.rotation.x = Math.PI / 2;
    planet.add(ring);
  }

  // add faint orbital guide (LineLoop) so orbits are visible but subtle
  try {
    const segments = 128;
    const orbitPositions = new Float32Array(segments * 3);
    for (let i = 0; i < segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      orbitPositions[i*3] = currentCenterPosition.x + Math.cos(a) * p.distance;
      orbitPositions[i*3+1] = currentCenterPosition.y;
      orbitPositions[i*3+2] = currentCenterPosition.z + Math.sin(a) * p.distance;
    }
    const orbitGeom = new THREE.BufferGeometry();
    orbitGeom.setAttribute('position', new THREE.BufferAttribute(orbitPositions, 3));
    const orbitMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.09, depthWrite: false });
    const orbitLine = new THREE.LineLoop(orbitGeom, orbitMat);
    orbitLine.renderOrder = 100;
    scene.add(orbitLine);
    planet.userData.orbitLine = orbitLine;
  } catch (e) { /* ignore if geometry creation fails */ }

  // add moon for Earth (Bumi)
  if (p.name.toLowerCase().includes('bumi') || p.name.toLowerCase().includes('earth')) {
    const moonGeo = new THREE.SphereGeometry(0.7, 24, 24);
    const moonMat = new THREE.MeshPhysicalMaterial({ color: '#bbbbbb', roughness: 0.9, metalness: 0 });
    try {
      moonMat.emissive = new THREE.Color(0x222222);
      moonMat.emissiveIntensity = 0.18;
    } catch (e) {}
    // similar sun-facing brightening for moon
    moonMat.onBeforeCompile = (shader) => {
  shader.uniforms.sunPos = { value: new THREE.Vector3() };
  shader.uniforms.sunBoost = { value: 1.9 };
      shader.vertexShader = 'varying vec3 vWorldPos;\nvarying vec3 vNormalWorld;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace('void main() {', 'void main() {\n    vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;\n    vNormalWorld = normalize(mat3(modelMatrix) * normal);');
      shader.fragmentShader = 'varying vec3 vWorldPos;\nvarying vec3 vNormalWorld;\nuniform vec3 sunPos;\nuniform float sunBoost;\n' + shader.fragmentShader;
      const token2 = '#include <tonemapping_fragment>';
      const insert2 = '\n    float _nl = max(dot(normalize(vNormalWorld), normalize(sunPos - vWorldPos)), 0.0);\n    vec3 _sunAdd = _nl * sunBoost * vec3(1.0);\n    outgoingLight += _sunAdd;\n\n' + token2;
      shader.fragmentShader = shader.fragmentShader.replace(token2, insert2);
      moonMat.userData._sunUniforms = shader.uniforms;
    };
    const moon = new THREE.Mesh(moonGeo, moonMat);
    moon.position.set(p.distance + 4, 0, 0); // initial offset relative to world
    moon.userData = { angle: 0, speed: 0.04, distance: 4, parentPlanetIndex: planets.length - 1 };
    moon.castShadow = true;
    moon.receiveShadow = true;
    // to keep moon following the planet, we'll not parent it to planet; animate position relative to planet in loop
    scene.add(moon);
    moons.push(moon);
  }
});

// === Resize Handler ===
window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  if (renderer) {
    renderer.setSize(window.innerWidth, window.innerHeight);
  }
});

// === Procedural Space Ambience (WebAudio) ===
function createAudioAmbience() {
  if (!window.AudioContext && !window.webkitAudioContext) return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  const ctx = new AC();

  // master gain
  const master = ctx.createGain();
  master.gain.value = 0.6;
  master.connect(ctx.destination);

  // create filtered noise pad: pink-ish noise via multiple filtered white noise bands
  function createNoiseNode() {
    const bufferSize = 2 * ctx.sampleRate;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) output[i] = Math.random() * 2 - 1;
    const node = ctx.createBufferSource();
    node.buffer = noiseBuffer;
    node.loop = true;
    return node;
  }

  const noise = createNoiseNode();
  const bandFilter = ctx.createBiquadFilter();
  bandFilter.type = 'lowpass';
  bandFilter.frequency.value = 900;
  bandFilter.Q.value = 0.7;

  const depthLFO = ctx.createOscillator();
  depthLFO.type = 'sine';
  depthLFO.frequency.value = 0.03 + Math.random() * 0.02; // slow ebb
  const depthGain = ctx.createGain();
  depthGain.gain.value = 600; // mod depth for frequency
  depthLFO.connect(depthGain);
  depthGain.connect(bandFilter.frequency);

  const noiseGain = ctx.createGain();
  noiseGain.gain.value = 0.18;

  // spatial movement via stereo panner slowly
  const panner = ctx.createStereoPanner();
  const panLFO = ctx.createOscillator();
  panLFO.type = 'sine';
  panLFO.frequency.value = 0.008 + Math.random() * 0.01;
  const panGain = ctx.createGain();
  panGain.gain.value = 0.6;
  panLFO.connect(panGain);
  panGain.connect(panner.pan);

  noise.connect(bandFilter);
  bandFilter.connect(noiseGain);
  noiseGain.connect(panner);
  panner.connect(master);

  // gentle tonal drones using oscillators
  const drone = ctx.createOscillator();
  drone.type = 'sine';
  drone.frequency.value = 27 + Math.random() * 10; // low sub tone
  const droneGain = ctx.createGain();
  droneGain.gain.value = 0.02;
  drone.connect(droneGain);
  droneGain.connect(master);

  // optional light shimmer using high-frequency noise burst (adsr via gain envelope)
  function shimmer() {
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = 600 + Math.random() * 1000;
    const g = ctx.createGain();
    g.gain.value = 0;
    osc.connect(g);
    g.connect(master);
    osc.start();
    g.gain.setValueAtTime(0, ctx.currentTime);
    g.gain.linearRampToValueAtTime(0.012 + Math.random() * 0.03, ctx.currentTime + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.8 + Math.random() * 1.2);
    setTimeout(() => { try { osc.stop(); osc.disconnect(); g.disconnect(); } catch (e) {} }, 2200);
  }

  // start nodes
  try { depthLFO.start(); panLFO.start(); noise.start(); drone.start(); } catch(e) {}

  // basic API
  return {
    ctx, master, setVolume(v) { master.gain.value = v; },
    play() { if (ctx.state === 'suspended') return ctx.resume(); },
    pause() { if (ctx.state === 'running') return ctx.suspend(); },
    shimmer
  };
}

// wire UI controls
let _amb = null;
window.addEventListener('load', () => {
  try {
    const toggle = document.getElementById('ambToggle');
    _amb = createAudioAmbience();
    if (!_amb) {
      if (toggle) toggle.disabled = true;
      return;
    }
    // set a comfortable default maxed to device volume control. Use fixed master gain.
    try { _amb.setVolume(0.9); } catch (e) {}
    let active = false;
    const stateEl = document.getElementById('ambState');
    const setStateText = (isActive) => {
      if (!stateEl) return;
      stateEl.textContent = isActive ? 'Active' : 'Non-active';
    };

    const updateIcon = (isActive) => {
      if (!toggle) return;
      if (isActive) {
        // normal speaker icon when playing
        toggle.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M5 9V15H9L14 20V4L9 9H5Z" fill="white"/></svg>';
      } else {
        // speaker with slash (muted) when inactive
        toggle.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M5 9V15H9L14 20V4L9 9H5Z" fill="white"/><path d="M2 2l20 20" stroke="white" stroke-width="1.6"/></svg>';
      }
      setStateText(isActive);
    };
    updateIcon(false);
    toggle.addEventListener('click', async () => {
      try {
        if (!active) {
          await _amb.play();
          active = true;
        } else {
          await _amb.pause();
          active = false;
        }
      } catch (e) {
        // some browsers require user gesture to resume; ignore
      }
      updateIcon(active);
    });
    // occasional shimmer for texture
    setInterval(()=>{ if (_amb) _amb.shimmer(); }, 9000 + Math.random() * 6000);
  } catch (e) { /* non-critical */ }
});

// === Animation Loop ===
function animate() {
  requestAnimationFrame(animate);

  planets.forEach(p => {
    p.rotation.y += 0.01;
    p.userData.angle += p.userData.speed;
  // orbit around current center
  p.position.x = currentCenterPosition.x + Math.cos(p.userData.angle) * p.userData.distance;
  p.position.z = currentCenterPosition.z + Math.sin(p.userData.angle) * p.userData.distance;
  });

  // animate moons orbiting their parent planets
  moons.forEach(m => {
    m.userData.angle += m.userData.speed;
    const parent = planets[m.userData.parentPlanetIndex];
    if (parent) {
      const px = parent.position.x;
      const pz = parent.position.z;
      m.position.x = px + Math.cos(m.userData.angle) * m.userData.distance;
      m.position.z = pz + Math.sin(m.userData.angle) * m.userData.distance;
      m.position.y = parent.position.y * 0 + Math.sin(m.userData.angle * 0.5) * 0.2;
    }
  });

  // twinkle extra stars slightly
  if (extraStars && extraStars.material) {
    extraStars.material.opacity = 0.7 + Math.sin(Date.now() * 0.002) * 0.15;
  }

  // slowly rotate the skysphere for a moving background effect
  // Keep the skysphere centered on the camera so it always fully covers the viewport
  if (skySphere) {
    // ensure no parallax / edge gaps by moving the sky sphere with the camera
    skySphere.position.copy(camera.position);
    skySphere.rotation.y += 0.0006; // very slow
  }

  // nebula removed

  // animate stars: advance their angles and update buffer
    if (extraStars && extraStars.userData && extraStars.userData.starData) {
    const sd = extraStars.userData.starData;
    const posAttr = extraStars.geometry.getAttribute('position');
    let needsUpdate = false;
    // if following a star, compute its current absolute position to use as center
    let followIdx = (focusState && focusState.starFocus) ? focusState.starFocus.index : -1;
    let centerX = 0, centerY = 0, centerZ = 0;
    // If we're actively following a star, derive the center from that star's current position
    if (focusState.followStar && followIdx >= 0 && posAttr && posAttr.count > followIdx) {
      centerX = posAttr.getX(followIdx);
      centerY = posAttr.getY(followIdx);
      centerZ = posAttr.getZ(followIdx);
    } else {
      centerX = currentCenterPosition.x;
      centerY = currentCenterPosition.y;
      centerZ = currentCenterPosition.z;
    }
    for (let i = 0; i < sd.length; i++) {
      // advance azimuth (phi)
      sd[i].phi += sd[i].speed;
      const r = sd[i].r;
      const u = sd[i].u;
      const a = sd[i].phi;
      if (focusState.followStar && i === followIdx) {
        // focused star stays at center
        posAttr.setXYZ(i, centerX, centerY, centerZ);
      } else {
  // spherical placement during animation to match initial distribution (uniform-on-sphere)
  const cosTerm = Math.sqrt(Math.max(0, 1 - u * u));
  const x = centerX + r * cosTerm * Math.cos(a);
  const y = centerY + r * u;
  const z = centerZ + r * cosTerm * Math.sin(a);
        posAttr.setXYZ(i, x, y, z);
      }
      needsUpdate = true;
    }
    if (needsUpdate) posAttr.needsUpdate = true;

    // if focusing a specific star, update focusState.toTarget to that star's current position
    if (focusState.starFocus && focusState.starFocus.pointsObj === extraStars && focusState.starFocus.index >= 0) {
      const idx = focusState.starFocus.index;
      const px = posAttr.getX(idx);
      const py = posAttr.getY(idx);
      const pz = posAttr.getZ(idx);
      const currentStarPos = new THREE.Vector3(px, py, pz);
      // update the intended final target so camera lerps to moving point
      focusState.toTarget.copy(currentStarPos);
    }
  }

  if (controls) {
  controls.update();
  // enforce pan/position bounds after controls update
  if (typeof controls._clampTarget === 'function') controls._clampTarget();
  if (typeof controls._clampCameraPosition === 'function') controls._clampCameraPosition();
  }

  // ensure sun light and glow follow the sun mesh each frame
  if (sun) {
    sunLight.position.copy(sun.position);
    if (glow) glow.position.copy(sun.position);
  }

  // refresh orbit line geometries if center moves
  if (planets && planets.length) {
    for (let pi = 0; pi < planets.length; pi++) {
      const pl = planets[pi];
      const ol = pl.userData && pl.userData.orbitLine;
      if (ol && ol.geometry) {
        const posAttr = ol.geometry.getAttribute('position');
        if (posAttr) {
          const segs = posAttr.count;
          for (let si = 0; si < segs; si++) {
            const a = (si / segs) * Math.PI * 2;
            posAttr.setXYZ(si, currentCenterPosition.x + Math.cos(a) * pl.userData.distance, currentCenterPosition.y, currentCenterPosition.z + Math.sin(a) * pl.userData.distance);
          }
          posAttr.needsUpdate = true;
        }
      }
    }
  }

  // update injected shader uniforms so materials know current sun position
  try {
    if (sun && sun.position) {
      const sPos = sun.position;
      // planets
      for (let i = 0; i < planets.length; i++) {
        const mat = planets[i].material;
        if (mat && mat.userData && mat.userData._sunUniforms && mat.userData._sunUniforms.sunPos) {
          mat.userData._sunUniforms.sunPos.value.copy(sPos);
        }
      }
      // moons
      for (let j = 0; j < moons.length; j++) {
        const mm = moons[j];
        const mmat = mm.material;
        if (mmat && mmat.userData && mmat.userData._sunUniforms && mmat.userData._sunUniforms.sunPos) {
          mmat.userData._sunUniforms.sunPos.value.copy(sPos);
        }
      }
    }
  } catch (e) {
    // do not break render loop on missing materials
  }

  // update comets: move sprite along its direction, update tail and fade
  if (comets.length) {
    const nowSec = Date.now()/1000;
    const dt = Math.max(1/120, Math.min(1/15, _clock.getDelta())); // clamp dt to avoid huge jumps
    for (let i = comets.length - 1; i >= 0; i--) {
      const c = comets[i];
      const s = c.sprite;
      const td = c.tail;
      if (!s || !s.userData) { comets.splice(i,1); continue; }
      const age = nowSec - s.userData.birth;
      // move by velocity * dt for smooth frame-rate independent motion
      if (s.userData.velocity) {
        const deltaMove = s.userData.velocity.clone().multiplyScalar(dt);
        s.position.add(deltaMove);
      } else {
        const move = s.userData.dir.clone().multiplyScalar(s.userData.speed * dt);
        s.position.add(move);
      }
      // rotate sprite slowly
      s.material.rotation += 0.15;

      // pulse head glow if present; use sprite scale as base for sizing
      try {
        const hg = s.userData && s.userData.headGlow ? s.userData.headGlow : null;
        if (hg) {
          const baseScale = s.scale.x || 1.0;
          const pulse = 0.9 + Math.sin(nowSec * 6 + i) * 0.08;
          hg.material.opacity = Math.max(0.12, Math.min(1.0, 0.6 * (1 - (age / (s.userData.life || 6))) * pulse));
          const wobble = 1 + 0.06 * Math.sin(nowSec * 3 + i);
          hg.scale.set(baseScale * 2.6 * wobble, baseScale * 2.6 * wobble, 1);
        }
      } catch (e) {}

      // update tail points using stored tailPos buffer for smooth interpolation
      if (td && td.geometry && c.tailPos) {
        const posAttr = td.geometry.getAttribute('position');
        const count = c.tailCount || (posAttr.count || 10);
        // shift buffer back and lerp toward head for smoothness
        for (let k = count - 1; k > 0; k--) {
          const ix = k*3, ixp = (k-1)*3;
          // simple copy with slight damping
          c.tailPos[ix] = c.tailPos[ixp] + (c.tailPos[ix] - c.tailPos[ixp]) * 0.6;
          c.tailPos[ix+1] = c.tailPos[ixp+1] + (c.tailPos[ix+1] - c.tailPos[ixp+1]) * 0.6;
          c.tailPos[ix+2] = c.tailPos[ixp+2] + (c.tailPos[ix+2] - c.tailPos[ixp+2]) * 0.6;
        }
        // set head to current position (with slight lerp)
        c.tailPos[0] += (s.position.x - c.tailPos[0]) * 0.92;
        c.tailPos[1] += (s.position.y - c.tailPos[1]) * 0.92;
        c.tailPos[2] += (s.position.z - c.tailPos[2]) * 0.92;
        // write back to attribute
        for (let m = 0; m < count; m++) {
          const bx = m*3;
          posAttr.setXYZ(m, c.tailPos[bx], c.tailPos[bx+1], c.tailPos[bx+2]);
        }
        posAttr.needsUpdate = true;
        // fade tail opacity over life
        if (td.material && td.material.opacity !== undefined) {
          const life = s.userData.life || 6.0;
          const t = Math.min(1, age / life);
          td.material.opacity = Math.max(0, 0.9 * (1 - t));
        }
      }
      // fade sprite itself as it ages
      if (s.material && s.material.opacity !== undefined) {
        const life = s.userData.life || 6.0;
        const t = Math.min(1, age / life);
        s.material.opacity = Math.max(0, 1 - t);
      }
      // cleanup when done
      if (age > (s.userData.life + 0.5)) {
        // remove sprite and tail from scene
        if (s.parent) s.parent.remove(s);
        if (c.tail && c.tail.parent) c.tail.parent.remove(c.tail);
        comets.splice(i,1);
      }
    }
  }

  // handle smooth focus transitions
  if (focusState.active) {
    const dt = Math.min(1000 / 60, _clock.getDelta() * 1000); // ms
    focusState.t += dt;
    const progress = Math.min(1, focusState.t / focusState.duration);
    // ease in-out cubic
    const ease = progress < 0.5 ? 4 * progress * progress * progress : 1 - Math.pow(-2 * progress + 2, 3) / 2;

    camera.position.lerpVectors(focusState.fromPos, focusState.toPos, ease);
    controls.target.lerpVectors(focusState.fromTarget, focusState.toTarget, ease);
    // after done, ensure final positions and keep controls target clamped
    if (progress >= 1) {
      focusState.active = false;
      controls._clampTarget && controls._clampTarget();
      controls._clampCameraPosition && controls._clampCameraPosition();
      // if we focused on a star, compute offset so camera follows it
      if (focusState.starFocus && focusState.starFocus.pointsObj === extraStars && focusState.starFocus.index >= 0) {
        const posAttr = extraStars.geometry.getAttribute('position');
        const idx = focusState.starFocus.index;
        const starPos = new THREE.Vector3(posAttr.getX(idx), posAttr.getY(idx), posAttr.getZ(idx));
        focusState.followOffset.copy(camera.position).sub(starPos);
        focusState.followStar = true;
  // disable manual controls while auto-following so camera stays locked to the star
  if (controls) controls.enabled = false;
      } else {
        focusState.followStar = false;
  if (controls) controls.enabled = true;
      }
    }
  }

  // If following a star, update camera and controls.target to track it
  if (focusState.followStar && focusState.starFocus && focusState.starFocus.pointsObj === extraStars && focusState.starFocus.index >= 0) {
    const posAttr = extraStars.geometry.getAttribute('position');
    const idx = focusState.starFocus.index;
    const starPos = new THREE.Vector3(posAttr.getX(idx), posAttr.getY(idx), posAttr.getZ(idx));
  // Smooth follow: lerp camera position and target towards starPos + offset
  const desiredCam = new THREE.Vector3().copy(starPos).add(focusState.followOffset);
  camera.position.lerp(desiredCam, 0.18);
  controls.target.lerp(starPos, 0.2);
    controls._clampTarget && controls._clampTarget();
    controls._clampCameraPosition && controls._clampCameraPosition();
  }
  if (renderer) {
    renderer.render(scene, camera);
  }
}
animate();
