import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

// Hovering 3D bottle. The sticker canvas is wrapped around a cylinder; drag/swipe to spin.
export function createBottle(container, stickerCanvas) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  container.appendChild(renderer.domElement);
  renderer.domElement.style.touchAction = 'pan-y';
  renderer.domElement.style.cursor = 'grab';

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 100);
  camera.position.set(0, 2.4, 19);
  camera.lookAt(0, 0.2, 0);

  scene.add(new THREE.HemisphereLight(0xffffff, 0xcdd5df, 0.6));
  const key = new THREE.DirectionalLight(0xffffff, 1.3);
  key.position.set(4, 8, 8);
  scene.add(key);

  const hover = new THREE.Group();   // bob + tilt
  const spin = new THREE.Group();    // yaw
  hover.add(spin);
  scene.add(hover);
  hover.rotation.x = 0.17;
  hover.rotation.z = -0.13;

  const CENTER = -3.6;
  const radiusAt = (y) => 1.42 + ((y - 0.4) / 5.2) * 0.08;

  // glass body
  const prof = [[0, 0], [1.0, 0], [1.3, 0.03], [1.4, 0.16], [1.42, 0.4], [1.5, 5.6], [1.47, 5.78], [1.36, 5.96], [1.27, 6.1], [1.25, 6.45]]
    .map(([r, y]) => new THREE.Vector2(r, y + CENTER));
  const glass = new THREE.Mesh(
    new THREE.LatheGeometry(prof, 96),
    new THREE.MeshPhysicalMaterial({
      color: 0xdff1ff, transparent: true, opacity: 0.07, roughness: 0.03, metalness: 0,
      clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 0.9, side: THREE.DoubleSide, depthWrite: false,
    }),
  );
  glass.renderOrder = 2;
  spin.add(glass);

  // water
  const water = new THREE.Mesh(
    new THREE.CylinderGeometry(1.43, 1.37, 4.9, 64, 1),
    new THREE.MeshPhysicalMaterial({ color: 0xa9d8f5, transparent: true, opacity: 0.1, roughness: 0.05, depthWrite: false, envMapIntensity: 0.5 }),
  );
  water.position.y = CENTER + 0.15 + 2.45;
  water.renderOrder = 1;
  spin.add(water);

  // sticker band
  const bandH = 4.5, y0 = 0.9;
  const tex = new THREE.CanvasTexture(stickerCanvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const bandGeo = new THREE.CylinderGeometry(radiusAt(y0 + bandH) + 0.012, radiusAt(y0) + 0.012, bandH, 128, 1, true);
  const front = new THREE.Mesh(bandGeo, new THREE.MeshStandardMaterial({
    map: tex, color: 0xdcdcdc, toneMapped: false, transparent: true, roughness: 0.35, metalness: 0, side: THREE.FrontSide, depthWrite: false, envMapIntensity: 0.3,   // printed colours stay true: no filmic tone-mapping, a touch of shading
  }));
  const back = new THREE.Mesh(bandGeo, new THREE.MeshStandardMaterial({
    map: tex, color: 0xdcdcdc, toneMapped: false, transparent: true, opacity: 0.38, roughness: 0.5, side: THREE.BackSide, depthWrite: false, envMapIntensity: 0.2,
  }));
  front.position.y = back.position.y = CENTER + y0 + bandH / 2;
  back.renderOrder = 0; front.renderOrder = 3;
  spin.add(back, front);

  // cap
  const capTexC = document.createElement('canvas'); capTexC.width = 256; capTexC.height = 8;
  const cc = capTexC.getContext('2d');
  for (let i = 0; i < 64; i++) { cc.fillStyle = i % 2 ? '#1b1b1d' : '#2c2c30'; cc.fillRect(i * 4, 0, 4, 8); }
  const capTex = new THREE.CanvasTexture(capTexC); capTex.wrapS = THREE.RepeatWrapping; capTex.colorSpace = THREE.SRGBColorSpace;
  const capMat = new THREE.MeshStandardMaterial({ map: capTex, roughness: 0.55, metalness: 0.05 });
  const capBody = new THREE.Mesh(new THREE.CylinderGeometry(1.34, 1.34, 1.05, 96), capMat);
  capBody.position.y = CENTER + 6.1 + 0.52;
  const capTop = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.34, 0.12, 96), new THREE.MeshStandardMaterial({ color: 0x151517, roughness: 0.4 }));
  capTop.position.y = CENTER + 6.1 + 1.1;
  const loop = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.09, 14, 40), new THREE.MeshStandardMaterial({ color: 0x1b1b1d, roughness: 0.5 }));
  loop.position.set(1.5, CENTER + 6.55, 0); loop.rotation.set(0.3, Math.PI / 2, 0);
  spin.add(capBody, capTop, loop);

  // soft floor shadow
  const sh = document.createElement('canvas'); sh.width = sh.height = 128;
  const sg = sh.getContext('2d'); const gr = sg.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(20,20,30,0.45)'); gr.addColorStop(1, 'rgba(20,20,30,0)');
  sg.fillStyle = gr; sg.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 5.5), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sh), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = -4.9;
  scene.add(shadow);

  // interaction
  let yaw = 0.5, vel = 0.0035, dragging = false, lastX = 0, idleAt = 0;
  const el = renderer.domElement;
  el.addEventListener('pointerdown', (e) => { dragging = true; lastX = e.clientX; vel = 0; el.setPointerCapture(e.pointerId); el.style.cursor = 'grabbing'; container.classList.add('touched'); });
  el.addEventListener('pointermove', (e) => { if (!dragging) return; const dx = e.clientX - lastX; lastX = e.clientX; yaw += dx * 0.011; vel = dx * 0.011; });
  const end = () => { if (!dragging) return; dragging = false; idleAt = performance.now(); el.style.cursor = 'grab'; };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);

  function resize() {
    const w = container.clientWidth, h = container.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    el.style.width = '100%'; el.style.height = '100%';
    camera.aspect = w / h;
    camera.fov = w / h < 0.8 ? 30 : 24;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(container);
  resize();

  let frozen = false;   // still-image mode (used for share cards): fixed angle, no bob, slightly more visible glass
  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0 }).observe(container);

  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clock = new THREE.Clock();
  function frame() {
    requestAnimationFrame(frame);
    if (!visible) return;
    const t = clock.getElapsedTime();
    if (!dragging && !frozen) {
      if (performance.now() - idleAt > 2500) vel += (0.0035 - vel) * 0.03; else vel *= 0.95;
      yaw += vel;
    }
    spin.rotation.y = yaw;
    if (!reduce && !frozen) {
      hover.position.y = Math.sin(t * 1.1) * 0.14;
      hover.rotation.x = 0.17 + Math.sin(t * 0.8) * 0.02;
      hover.rotation.z = -0.13 + Math.sin(t * 0.6) * 0.02;
      const s = 1 - Math.sin(t * 1.1) * 0.04;
      shadow.scale.set(s, s, s);
      shadow.material.opacity = 0.85 + Math.sin(t * 1.1) * -0.1;
    }
    renderer.render(scene, camera);
  }
  frame();

  return { card(y, tilt = 0.08, roll = 0, floor = 0.9, dist = 19) { frozen = true; camera.position.set(0, 2.4, dist); camera.lookAt(0, 0.2, 0); yaw = y; vel = 0; hover.position.y = 0; hover.rotation.x = tilt; hover.rotation.z = roll; glass.material.opacity = 0.2; water.material.opacity = 0.16; shadow.material.opacity = floor; shadow.scale.set(1, 1, 1); }, yaw() { return yaw; }, refresh() { tex.needsUpdate = true; }, resetYaw() { yaw = 0.3; vel = 0; idleAt = performance.now(); } };
}
