"use client";

import { useEffect, useRef, useCallback } from "react";
import * as THREE from "three";

interface OrbitalSceneProps {
  dayOfYear: number;
  onDistanceUpdate: (km: number) => void;
}

const TO_RAD = Math.PI / 180;
const AU_SCALE = 80; // units per AU in Three.js scene

function solveKepler(M: number, e: number): number {
  let E = M;
  for (let i = 0; i < 15; i++) E = M + e * Math.sin(E);
  return E;
}

function earthPosition(day: number): THREE.Vector3 {
  const a = 1.0, e = 0.0167;
  const n = (2 * Math.PI) / 365.25;
  const M = n * day + 0.05;
  const E = solveKepler(M, e);
  const x = a * (Math.cos(E) - e);
  const z = a * Math.sqrt(1 - e * e) * Math.sin(E);
  return new THREE.Vector3(x * AU_SCALE, 0, z * AU_SCALE);
}

function apophisPosition(day: number): THREE.Vector3 {
  const a = 0.9224, e = 0.1914;
  const period = 323.6;
  const M0 = 2.15;
  const n = (2 * Math.PI) / period;
  const M = M0 + n * day;
  const E = solveKepler(M, e);
  const xOrb = a * (Math.cos(E) - e);
  const yOrb = a * Math.sqrt(1 - e * e) * Math.sin(E);

  const omega = 126.4 * TO_RAD;
  const Omega = 204.0 * TO_RAD;
  const inc = 3.33 * TO_RAD;
  const cosO = Math.cos(Omega), sinO = Math.sin(Omega);
  const coso = Math.cos(omega), sino = Math.sin(omega);
  const cosi = Math.cos(inc), sini = Math.sin(inc);

  const x = (cosO * coso - sinO * sino * cosi) * xOrb + (-cosO * sino - sinO * coso * cosi) * yOrb;
  const y = (sino * sini) * xOrb + (coso * sini) * yOrb;
  const z = (sinO * coso + cosO * sino * cosi) * xOrb + (-sinO * sino + cosO * coso * cosi) * yOrb;

  return new THREE.Vector3(x * AU_SCALE, y * AU_SCALE, z * AU_SCALE);
}

export default function OrbitalScene({ dayOfYear, onDistanceUpdate }: OrbitalSceneProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    earth: THREE.Mesh;
    apophis: THREE.Mesh;
    apophisGlow: THREE.Mesh;
    earthOrbitLine: THREE.Line;
    apophisOrbitLine: THREE.Line;
    distanceLine: THREE.Line;
    animId: number;
    mouse: { x: number; y: number; down: boolean; lastX: number; lastY: number };
    theta: number;
    phi: number;
    radius: number;
    earthLabel: THREE.Sprite;
    apophisLabel: THREE.Sprite;
  } | null>(null);

  const dayRef = useRef(dayOfYear);
  dayRef.current = dayOfYear;

  const makeTextSprite = (text: string, color: string): THREE.Sprite => {
    const canvas = document.createElement("canvas");
    canvas.width = 256; canvas.height = 64;
    const ctx = canvas.getContext("2d")!;
    ctx.font = "bold 22px 'Share Tech Mono', monospace";
    ctx.fillStyle = color;
    ctx.fillText(text, 8, 40);
    const tex = new THREE.CanvasTexture(canvas);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(12, 3, 1);
    return sprite;
  };

  const buildOrbitPoints = (fn: (d: number) => THREE.Vector3, steps = 360): THREE.Vector3[] => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= steps; i++) {
      pts.push(fn((i / steps) * 365.25));
    }
    return pts;
  };

  useEffect(() => {
    if (!mountRef.current) return;
    const el = mountRef.current;
    const W = el.clientWidth, H = el.clientHeight;

    // Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(W, H);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    el.appendChild(renderer.domElement);

    // Scene
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x000408, 0.004);

    // Camera
    const camera = new THREE.PerspectiveCamera(55, W / H, 0.1, 2000);
    camera.position.set(0, 60, 160);
    camera.lookAt(0, 0, 0);

    // Stars
    const starGeo = new THREE.BufferGeometry();
    const starCount = 3000;
    const starPos = new Float32Array(starCount * 3);
    const starColor = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const r = 600 + Math.random() * 400;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      starPos[i * 3 + 2] = r * Math.cos(phi);
      const t = Math.random();
      starColor[i * 3] = 0.7 + t * 0.3;
      starColor[i * 3 + 1] = 0.7 + t * 0.3;
      starColor[i * 3 + 2] = 0.8 + t * 0.2;
    }
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute("color", new THREE.BufferAttribute(starColor, 3));
    const starMat = new THREE.PointsMaterial({ size: 0.6, vertexColors: true, transparent: true, opacity: 0.9 });
    scene.add(new THREE.Points(starGeo, starMat));

    // Sun
    const sunGeo = new THREE.SphereGeometry(4, 32, 32);
    const sunMat = new THREE.MeshBasicMaterial({ color: 0xffd700 });
    const sun = new THREE.Mesh(sunGeo, sunMat);
    scene.add(sun);
    // Sun glow
    const sunGlowGeo = new THREE.SphereGeometry(7, 32, 32);
    const sunGlowMat = new THREE.MeshBasicMaterial({ color: 0xff8800, transparent: true, opacity: 0.15, side: THREE.BackSide });
    scene.add(new THREE.Mesh(sunGlowGeo, sunGlowMat));
    // Sun light
    const sunLight = new THREE.PointLight(0xfff5e0, 2.5, 800);
    scene.add(sunLight);
    const ambient = new THREE.AmbientLight(0x050d20, 1);
    scene.add(ambient);

    // Earth
    const earthGeo = new THREE.SphereGeometry(2.8, 64, 64);
    const earthMat = new THREE.MeshPhongMaterial({
      color: 0x1a6b9a,
      emissive: 0x001122,
      specular: 0x334455,
      shininess: 80,
    });
    // Land texture via canvas
    const landCanvas = document.createElement("canvas");
    landCanvas.width = 512; landCanvas.height = 256;
    const lctx = landCanvas.getContext("2d")!;
    lctx.fillStyle = "#1a6b9a";
    lctx.fillRect(0, 0, 512, 256);
    // Simple continent blobs
    lctx.fillStyle = "#2d8a4e";
    const continents = [
      [80, 80, 60, 40], [160, 70, 80, 50], [240, 90, 40, 60],
      [300, 70, 50, 45], [200, 140, 35, 25], [350, 120, 45, 35],
      [420, 80, 50, 40], [60, 150, 30, 20], [100, 130, 25, 18],
    ];
    continents.forEach(([x, y, w, h]) => {
      lctx.beginPath();
      lctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
      lctx.fill();
    });
    lctx.fillStyle = "rgba(255,255,255,0.08)";
    lctx.fillRect(0, 0, 512, 30);
    lctx.fillRect(0, 226, 512, 30);
    const earthTex = new THREE.CanvasTexture(landCanvas);
    earthMat.map = earthTex;
    const earth = new THREE.Mesh(earthGeo, earthMat);

    // Earth atmosphere
    const atmGeo = new THREE.SphereGeometry(3.1, 32, 32);
    const atmMat = new THREE.MeshPhongMaterial({ color: 0x4499ff, transparent: true, opacity: 0.12, side: THREE.BackSide });
    earth.add(new THREE.Mesh(atmGeo, atmMat));
    scene.add(earth);

    // Moon
    const moonGeo = new THREE.SphereGeometry(0.75, 20, 20);
    const moonMat = new THREE.MeshPhongMaterial({ color: 0x888888, emissive: 0x111111 });
    const moon = new THREE.Mesh(moonGeo, moonMat);
    scene.add(moon);

    // Apophis
    const apophisGeo = new THREE.SphereGeometry(0.8, 32, 32);
    const apophisMat = new THREE.MeshPhongMaterial({
      color: 0xff4400,
      emissive: 0x330800,
      specular: 0x884422,
      shininess: 40,
    });
    const apophis = new THREE.Mesh(apophisGeo, apophisMat);
    scene.add(apophis);

    // Apophis glow
    const agGeo = new THREE.SphereGeometry(1.6, 20, 20);
    const agMat = new THREE.MeshBasicMaterial({ color: 0xff4400, transparent: true, opacity: 0.18, side: THREE.BackSide });
    const apophisGlow = new THREE.Mesh(agGeo, agMat);
    apophis.add(apophisGlow);

    // Orbit lines
    const earthOrbitPts = buildOrbitPoints(earthPosition);
    const apophisOrbitPts = buildOrbitPoints(apophisPosition, 500);

    const earthOrbitGeo = new THREE.BufferGeometry().setFromPoints(earthOrbitPts);
    const earthOrbitMat = new THREE.LineBasicMaterial({ color: 0x1155aa, transparent: true, opacity: 0.35 });
    const earthOrbitLine = new THREE.Line(earthOrbitGeo, earthOrbitMat);
    scene.add(earthOrbitLine);

    const apophisOrbitGeo = new THREE.BufferGeometry().setFromPoints(apophisOrbitPts);
    const apophisOrbitMat = new THREE.LineBasicMaterial({ color: 0xff6600, transparent: true, opacity: 0.3 });
    const apophisOrbitLine = new THREE.Line(apophisOrbitGeo, apophisOrbitMat);
    scene.add(apophisOrbitLine);

    // Distance line
    const distGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
    const distMat = new THREE.LineBasicMaterial({ color: 0x00ffcc, transparent: true, opacity: 0.4 });
    const distanceLine = new THREE.Line(distGeo, distMat);
    scene.add(distanceLine);

    // GEO ring around Earth (shown near close approach)
    const geoRingGeo = new THREE.RingGeometry(3.5, 3.6, 64);
    const geoRingMat = new THREE.MeshBasicMaterial({ color: 0xff2244, transparent: true, opacity: 0.4, side: THREE.DoubleSide });
    const geoRing = new THREE.Mesh(geoRingGeo, geoRingMat);
    geoRing.rotation.x = Math.PI / 2;
    earth.add(geoRing);

    // Labels
    const earthLabel = makeTextSprite("EARTH", "#4499ff");
    const apophisLabel = makeTextSprite("APOPHIS 99942", "#ff6600");
    scene.add(earthLabel);
    scene.add(apophisLabel);

    // Sun label
    const sunLabel = makeTextSprite("SOL", "#ffd700");
    sunLabel.position.set(0, 6, 0);
    scene.add(sunLabel);

    // Mouse controls
    const mouse = { x: 0, y: 0, down: false, lastX: 0, lastY: 0 };
    let theta = 0.3, phi = 1.1, radius = 160;

    const onMouseDown = (e: MouseEvent) => { mouse.down = true; mouse.lastX = e.clientX; mouse.lastY = e.clientY; };
    const onMouseUp = () => { mouse.down = false; };
    const onMouseMove = (e: MouseEvent) => {
      if (!mouse.down) return;
      const dx = e.clientX - mouse.lastX;
      const dy = e.clientY - mouse.lastY;
      theta -= dx * 0.005;
      phi = Math.max(0.2, Math.min(Math.PI - 0.2, phi + dy * 0.005));
      mouse.lastX = e.clientX; mouse.lastY = e.clientY;
    };
    const onWheel = (e: WheelEvent) => { radius = Math.max(60, Math.min(400, radius + e.deltaY * 0.1)); };

    const onTouchStart = (e: TouchEvent) => { mouse.down = true; mouse.lastX = e.touches[0].clientX; mouse.lastY = e.touches[0].clientY; };
    const onTouchEnd = () => { mouse.down = false; };
    const onTouchMove = (e: TouchEvent) => {
      if (!mouse.down) return;
      const dx = e.touches[0].clientX - mouse.lastX;
      const dy = e.touches[0].clientY - mouse.lastY;
      theta -= dx * 0.005; phi = Math.max(0.2, Math.min(Math.PI - 0.2, phi + dy * 0.005));
      mouse.lastX = e.touches[0].clientX; mouse.lastY = e.touches[0].clientY;
    };

    el.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mouseup", onMouseUp);
    window.addEventListener("mousemove", onMouseMove);
    el.addEventListener("wheel", onWheel, { passive: true });
    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchend", onTouchEnd);
    el.addEventListener("touchmove", onTouchMove, { passive: true });

    let animId = 0;
    let moonAngle = 0;
    const clock = new THREE.Clock();

    function animate() {
      animId = requestAnimationFrame(animate);
      const delta = clock.getDelta();

      // Auto-rotate if not dragging
      if (!mouse.down) theta += delta * 0.08;

      // Camera orbit
      camera.position.x = radius * Math.sin(phi) * Math.cos(theta);
      camera.position.y = radius * Math.cos(phi);
      camera.position.z = radius * Math.sin(phi) * Math.sin(theta);
      camera.lookAt(0, 0, 0);

      const day = dayRef.current;
      const ep = earthPosition(day);
      const ap = apophisPosition(day);

      // Update positions
      earth.position.copy(ep);
      earth.rotation.y += delta * 0.5;
      apophis.position.copy(ap);
      apophis.rotation.x += delta * 0.3;
      apophis.rotation.y += delta * 0.7;

      // Moon orbit around Earth
      moonAngle += delta * 0.5;
      moon.position.set(
        ep.x + Math.cos(moonAngle) * 6,
        ep.y + Math.sin(moonAngle * 0.3) * 0.5,
        ep.z + Math.sin(moonAngle) * 6
      );

      // Labels
      earthLabel.position.set(ep.x, ep.y + 5, ep.z);
      apophisLabel.position.set(ap.x, ap.y + 3, ap.z);

      // Distance line
      const posArr = distanceLine.geometry.attributes.position.array as Float32Array;
      posArr[0] = ep.x; posArr[1] = ep.y; posArr[2] = ep.z;
      posArr[3] = ap.x; posArr[4] = ap.y; posArr[5] = ap.z;
      distanceLine.geometry.attributes.position.needsUpdate = true;

      // Distance in km
      const dist_AU = ep.distanceTo(ap) / AU_SCALE;
      const dist_km = dist_AU * 149597870.7;
      onDistanceUpdate(dist_km);

      // Apophis glow intensity by distance
      const proximity = Math.max(0, 1 - dist_km / 1000000);
      agMat.opacity = 0.1 + proximity * 0.4;
      agMat.color.setHex(dist_km < 100000 ? 0xff2244 : 0xff4400);
      (apophisMat as THREE.MeshPhongMaterial).emissive.setHex(dist_km < 100000 ? 0x440000 : 0x220800);

      // Distance line opacity
      (distMat as THREE.LineBasicMaterial).opacity = 0.15 + proximity * 0.5;

      renderer.render(scene, camera);
    }

    animate();

    sceneRef.current = { renderer, scene, camera, earth, apophis, apophisGlow, earthOrbitLine, apophisOrbitLine, distanceLine, animId, mouse, theta, phi, radius, earthLabel, apophisLabel };

    const onResize = () => {
      const w = el.clientWidth, h = el.clientHeight;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    window.addEventListener("resize", onResize);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("mouseup", onMouseUp);
      window.removeEventListener("mousemove", onMouseMove);
      el.removeEventListener("mousedown", onMouseDown);
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchend", onTouchEnd);
      el.removeEventListener("touchmove", onTouchMove);
      renderer.dispose();
      if (el.contains(renderer.domElement)) el.removeChild(renderer.domElement);
    };
  }, []);

  return <div ref={mountRef} style={{ width: "100%", height: "100%", cursor: "grab" }} />;
}
