import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export default function Hero3D() {
  const mountRef = useRef(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return undefined;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      setFallback(true);
      return undefined;
    }
    if (!renderer.getContext()) {
      setFallback(true);
      return undefined;
    }

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
    camera.position.set(0, 0, 8.1);

    const width = mount.clientWidth || 520;
    const height = mount.clientHeight || 520;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.className = 'hero3d__canvas';
    renderer.domElement.setAttribute('aria-hidden', 'true');
    mount.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new RoomEnvironment();
    const envTexture = pmrem.fromScene(envScene, 0.04).texture;
    scene.environment = envTexture;
    envScene.dispose?.();
    pmrem.dispose();

    const key = new THREE.DirectionalLight(0xffffff, 2.1);
    key.position.set(4, 5, 6);
    scene.add(key);

    const limeLight = new THREE.PointLight(0xd7ff3f, 55, 14, 2);
    limeLight.position.set(-3.6, 1.8, 3.2);
    scene.add(limeLight);

    const warmLight = new THREE.PointLight(0xff7a45, 32, 14, 2);
    warmLight.position.set(3.6, -2.2, 2.6);
    scene.add(warmLight);
    scene.add(new THREE.AmbientLight(0xffffff, 0.35));

    const group = new THREE.Group();
    scene.add(group);

    const knotGeo = new THREE.TorusKnotGeometry(1.22, 0.4, 256, 40, 2, 3);
    const knotMat = new THREE.MeshPhysicalMaterial({
      color: 0x0b0b0c,
      metalness: 0.9,
      roughness: 0.2,
      clearcoat: 1,
      clearcoatRoughness: 0.14,
      envMapIntensity: 1.55,
      sheen: 0.5,
      sheenColor: new THREE.Color(0x8fa8ff),
      sheenRoughness: 0.55,
    });
    const knot = new THREE.Mesh(knotGeo, knotMat);
    group.add(knot);

    const limeGeo = new THREE.SphereGeometry(0.46, 64, 64);
    const limeMat = new THREE.MeshPhysicalMaterial({
      color: 0xd7ff3f,
      roughness: 0.2,
      metalness: 0.05,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
      emissive: 0x394600,
      emissiveIntensity: 0.28,
      envMapIntensity: 0.9,
    });
    const limeBall = new THREE.Mesh(limeGeo, limeMat);
    limeBall.position.set(-2.05, 1.32, -0.65);
    group.add(limeBall);

    const orbitGeo = new THREE.TorusGeometry(2.26, 0.028, 18, 220);
    const orbitMat = new THREE.MeshStandardMaterial({ color: 0xf2efe8, metalness: 0.85, roughness: 0.24, envMapIntensity: 1.2 });
    const orbit = new THREE.Mesh(orbitGeo, orbitMat);
    orbit.rotation.set(1.12, 0.2, 0.38);
    group.add(orbit);

    const chromeGeo = new THREE.SphereGeometry(0.27, 48, 48);
    const chromeMat = new THREE.MeshPhysicalMaterial({ color: 0xf2efe8, metalness: 1, roughness: 0.12, clearcoat: 1, envMapIntensity: 1.5 });
    const chromeBall = new THREE.Mesh(chromeGeo, chromeMat);
    chromeBall.position.set(1.95, -1.42, 0.45);
    group.add(chromeBall);

    const coralGeo = new THREE.TorusGeometry(0.23, 0.075, 24, 80);
    const coralMat = new THREE.MeshPhysicalMaterial({ color: 0xff6a3d, metalness: 0.28, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.12 });
    const coralRing = new THREE.Mesh(coralGeo, coralMat);
    coralRing.position.set(1.8, 1.75, -0.4);
    coralRing.rotation.set(0.6, 0.4, 0.2);
    group.add(coralRing);

    // Dust-like particles orbiting the composition.
    const particleCount = 130;
    const positions = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);
    const limeColor = new THREE.Color(0xd7ff3f);
    const inkColor = new THREE.Color(0x2a2a28);
    for (let i = 0; i < particleCount; i++) {
      const radius = 2.1 + Math.random() * 2.2;
      const angle = Math.random() * Math.PI * 2;
      const y = (Math.random() - 0.5) * 4.2;
      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = Math.sin(angle) * radius * 0.55 - 0.8;
      const c = Math.random() > 0.7 ? limeColor : inkColor;
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    const particlesGeo = new THREE.BufferGeometry();
    particlesGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    particlesGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const particlesMat = new THREE.PointsMaterial({ size: 0.052, vertexColors: true, transparent: true, opacity: 0.72, sizeAttenuation: true });
    const particles = new THREE.Points(particlesGeo, particlesMat);
    group.add(particles);

    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    let visible = true;
    let raf = 0;
    const clock = new THREE.Clock();

    function applyPointer() {
      pointer.x += (pointer.tx - pointer.x) * 0.055;
      pointer.y += (pointer.ty - pointer.y) * 0.055;
    }

    function renderStatic() {
      renderer.render(scene, camera);
    }

    function frame() {
      raf = requestAnimationFrame(frame);
      if (!visible) return;
      const t = clock.getElapsedTime();
      applyPointer();

      group.rotation.y = pointer.x * 0.42 + Math.sin(t * 0.24) * 0.12;
      group.rotation.x = pointer.y * 0.26;
      knot.rotation.x = t * 0.2;
      knot.rotation.y = t * 0.27;
      knot.position.y = Math.sin(t * 0.9) * 0.07;

      limeBall.position.y = 1.32 + Math.sin(t * 1.25 + 0.8) * 0.14;
      limeBall.position.x = -2.05 + Math.cos(t * 0.62) * 0.08;
      chromeBall.position.y = -1.42 + Math.sin(t * 1.05 + 2.2) * 0.12;
      coralRing.position.y = 1.75 + Math.sin(t * 1.4 + 1.1) * 0.12;
      coralRing.rotation.x = 0.6 + t * 0.32;
      coralRing.rotation.y = 0.4 + t * 0.22;

      orbit.rotation.z = 0.38 + t * 0.07;
      orbit.rotation.y = 0.2 + Math.sin(t * 0.34) * 0.22;
      particles.rotation.y = t * 0.045;

      camera.position.x = pointer.x * 0.42;
      camera.position.y = -pointer.y * 0.3;
      camera.lookAt(0, 0, 0);
      renderer.render(scene, camera);
    }

    function onPointerMove(e) {
      pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.ty = (e.clientY / window.innerHeight) * 2 - 1;
    }
    function onPointerLeave() {
      pointer.tx = 0;
      pointer.ty = 0;
    }

    const resizeObserver = new ResizeObserver(() => {
      const w = mount.clientWidth || 1;
      const h = mount.clientHeight || 1;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      if (reduce.matches) renderStatic();
    });
    resizeObserver.observe(mount);

    const intersectionObserver = new IntersectionObserver((entries) => {
      visible = entries[0]?.isIntersecting ?? true;
    }, { rootMargin: '120px' });
    intersectionObserver.observe(mount);

    if (reduce.matches) {
      renderStatic();
    } else {
      window.addEventListener('pointermove', onPointerMove, { passive: true });
      window.addEventListener('blur', onPointerLeave);
      raf = requestAnimationFrame(frame);
    }

    return () => {
      cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('blur', onPointerLeave);
      scene.traverse((object) => {
        if (object.geometry) object.geometry.dispose();
        if (object.material) {
          const mats = Array.isArray(object.material) ? object.material : [object.material];
          mats.forEach((m) => m.dispose());
        }
      });
      envTexture.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) mount.removeChild(renderer.domElement);
    };
  }, []);

  return (
    <div className={`hero3d ${fallback ? 'is-fallback' : ''}`} ref={mountRef} aria-hidden="true">
      {fallback && <div className="hero3d__fallback-orb" />}
    </div>
  );
}
