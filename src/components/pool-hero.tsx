"use client";

import { useEffect, useRef, useState } from "react";
import { burstAt } from "@/components/bubbles";

/**
 * Three.js pool: tiled floor, a rippling surface, lane ropes and rising bubbles.
 * Loads three.js only on the client, caps the pixel ratio for phones, pauses when
 * off-screen or in a background tab, and stays a plain gradient if WebGL is missing.
 */
export function PoolHero() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [hint, setHint] = useState(true);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let disposed = false;
    let cleanup = () => {};

    import("three").then((THREE) => {
      if (disposed) return;
      let renderer: InstanceType<typeof THREE.WebGLRenderer>;
      try {
        renderer = new THREE.WebGLRenderer({ canvas, antialias: window.devicePixelRatio < 2, alpha: true, powerPreference: "low-power" });
      } catch {
        return; // no WebGL: the CSS gradient behind the canvas stays
      }
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));

      const scene = new THREE.Scene();
      scene.fog = new THREE.FogExp2(0x0a3d86, 0.05);
      const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 80);
      scene.add(new THREE.HemisphereLight(0xc9f4ff, 0x06204a, 1.05));
      const sun = new THREE.DirectionalLight(0xffffff, 0.75);
      sun.position.set(3, 10, 6);
      scene.add(sun);

      // tiled floor with four lane lines
      const tile = document.createElement("canvas");
      tile.width = tile.height = 256;
      const g = tile.getContext("2d")!;
      g.fillStyle = "#2aa6e6";
      g.fillRect(0, 0, 256, 256);
      g.strokeStyle = "rgba(210,245,255,.55)";
      g.lineWidth = 2;
      for (let i = 0; i <= 256; i += 16) {
        g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke();
        g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke();
      }
      g.fillStyle = "#0a2f6b";
      [0.125, 0.375, 0.625, 0.875].forEach((u) => g.fillRect(u * 256 - 6, 0, 12, 256));
      const tex = new THREE.CanvasTexture(tile);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(1, 4);
      tex.colorSpace = THREE.SRGBColorSpace;
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 44), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55 }));
      floor.rotation.x = -Math.PI / 2;
      floor.position.set(0, -2.2, -10);
      scene.add(floor);
      const wallMat = new THREE.MeshStandardMaterial({ color: 0x1f8fd0, roughness: 0.6 });
      for (const x of [-6, 6]) {
        const wall = new THREE.Mesh(new THREE.PlaneGeometry(44, 2.4), wallMat);
        wall.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2;
        wall.position.set(x, -1, -10);
        scene.add(wall);
      }

      // water surface
      const waterGeo = new THREE.PlaneGeometry(12, 44, 36, 90);
      waterGeo.rotateX(-Math.PI / 2);
      const water = new THREE.Mesh(
        waterGeo,
        new THREE.MeshStandardMaterial({ color: 0x5fd8ff, transparent: true, opacity: 0.32, roughness: 0.08, metalness: 0.2, side: THREE.DoubleSide }),
      );
      water.position.set(0, 0, -10);
      scene.add(water);
      const wpos = waterGeo.attributes.position;
      const wave = (x: number, z: number, t: number) => Math.sin(x * 0.7 + t * 1.4) * 0.09 + Math.cos(z * 0.45 + t * 1.1) * 0.09;

      // lane ropes
      const per = 80;
      const lanes = [-3, 0, 3];
      const ropes = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 10, 8), new THREE.MeshStandardMaterial({ roughness: 0.35 }), per * lanes.length);
      const ropeCols = [0x33d6f7, 0x33d6f7, 0xffffff, 0xffffff, 0x0b3a8a, 0x0b3a8a, 0xffd84d];
      const ropePos: [number, number][] = [];
      lanes.forEach((x) => {
        for (let i = 0; i < per; i++) {
          ropes.setColorAt(ropePos.length, new THREE.Color(ropeCols[i % ropeCols.length]));
          ropePos.push([x, 10 - i * 0.5]);
        }
      });
      scene.add(ropes);

      // bubbles
      const NB = 70;
      const bubbles = new THREE.InstancedMesh(
        new THREE.SphereGeometry(1, 14, 10),
        new THREE.MeshStandardMaterial({ color: 0xd8f8ff, emissive: 0x2aa8ff, emissiveIntensity: 0.45, transparent: true, opacity: 0.6, roughness: 0.05, metalness: 0.1 }),
        NB,
      );
      type B = { x: number; y: number; z: number; s: number; v: number; p: number };
      const reset = (b: B, at?: { x: number; z: number }) => {
        b.x = at ? at.x + (Math.random() - 0.5) * 1.2 : (Math.random() - 0.5) * 11;
        b.z = at ? at.z + (Math.random() - 0.5) * 1.2 : -20 + Math.random() * 24;
        b.y = at ? -1.9 + Math.random() * 0.4 : -2 - Math.random() * 2;
        b.s = at ? 0.12 + Math.random() * 0.2 : 0.08 + Math.random() * 0.2;
        b.v = at ? 1.2 + Math.random() * 1.2 : 0.35 + Math.random() * 0.5;
        b.p = Math.random() * 6.28;
      };
      const bs: B[] = Array.from({ length: NB }, () => {
        const b = { x: 0, y: 0, z: 0, s: 0, v: 0, p: 0 };
        reset(b);
        b.y = -2 + Math.random() * 2;
        return b;
      });
      scene.add(bubbles);

      const tmp = new THREE.Object3D();
      const target = { x: 0, y: 0 };
      const t0 = performance.now();
      const frame = (now: number) => {
        const t = (now - t0) / 1000;
        camera.position.x += (1.5 + target.x * 1.4 - camera.position.x) * 0.05; // sit over a lane, not a rope
        camera.position.y += (3.2 - target.y * 0.8 - camera.position.y) * 0.05;
        camera.position.z = 7.5;
        camera.lookAt(camera.position.x * 0.3, -1.2, -6);
        for (let i = 0; i < wpos.count; i++) wpos.setY(i, wave(wpos.getX(i), wpos.getZ(i) - 10, t));
        wpos.needsUpdate = true;
        waterGeo.computeVertexNormals();
        ropePos.forEach(([x, z], i) => {
          tmp.position.set(x, wave(x, z, t) + 0.02, z);
          tmp.scale.setScalar(1);
          tmp.updateMatrix();
          ropes.setMatrixAt(i, tmp.matrix);
        });
        ropes.instanceMatrix.needsUpdate = true;
        bs.forEach((b, i) => {
          if (!reduce) {
            b.y += b.v / 60;
            if (b.y > -0.05) reset(b);
          }
          tmp.position.set(b.x + Math.sin(t * 2 + b.p) * 0.12, b.y, b.z);
          tmp.scale.setScalar(b.s);
          tmp.updateMatrix();
          bubbles.setMatrixAt(i, tmp.matrix);
        });
        bubbles.instanceMatrix.needsUpdate = true;
        renderer.render(scene, camera);
      };

      let raf = 0;
      let visible = true;
      const loop = () => {
        cancelAnimationFrame(raf);
        if (reduce || !visible || document.hidden) return;
        const tick = (now: number) => {
          frame(now);
          raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      };
      const resize = () => {
        const w = canvas.clientWidth;
        const h = canvas.clientHeight;
        if (!w || !h) return;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.fov = w < 600 ? 62 : 50;
        camera.updateProjectionMatrix();
        frame(performance.now());
      };
      const ro = new ResizeObserver(resize);
      ro.observe(canvas);
      const io = new IntersectionObserver((entries) => {
        visible = entries[0].isIntersecting;
        loop();
      });
      io.observe(canvas);
      document.addEventListener("visibilitychange", loop);

      const hero = canvas.parentElement!;
      const onMove = (e: PointerEvent) => {
        const r = hero.getBoundingClientRect();
        target.x = ((e.clientX - r.left) / r.width - 0.5) * 2;
        target.y = ((e.clientY - r.top) / r.height - 0.5) * 2;
      };
      const onLeave = () => {
        target.x = 0;
        target.y = 0;
      };
      const raycaster = new THREE.Raycaster();
      const onDown = (e: PointerEvent) => {
        if ((e.target as HTMLElement).closest("a,button")) return;
        const r = canvas.getBoundingClientRect();
        const nd = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
        raycaster.setFromCamera(nd, camera);
        const hit = raycaster.intersectObject(floor)[0];
        const at = hit ? { x: hit.point.x, z: hit.point.z } : { x: 0, z: -4 };
        for (let i = 0; i < 14; i++) reset(bs[Math.floor(Math.random() * NB)], at);
        setHint(false);
        if (reduce) frame(performance.now());
        burstAt(e.clientX, e.clientY, 8);
      };
      hero.addEventListener("pointermove", onMove);
      hero.addEventListener("pointerleave", onLeave);
      hero.addEventListener("pointerdown", onDown);
      resize();
      loop();

      cleanup = () => {
        cancelAnimationFrame(raf);
        ro.disconnect();
        io.disconnect();
        document.removeEventListener("visibilitychange", loop);
        hero.removeEventListener("pointermove", onMove);
        hero.removeEventListener("pointerleave", onLeave);
        hero.removeEventListener("pointerdown", onDown);
        renderer.dispose();
        tex.dispose();
      };
    });

    return () => {
      disposed = true;
      cleanup();
    };
  }, []);

  return (
    <>
      <canvas
        ref={canvasRef}
        className="absolute inset-0 size-full touch-pan-y"
        aria-label="A 3D swimming pool with lanes and bubbles. Tap the water to make bubbles."
        role="img"
      />
      {hint && (
        <span className="pointer-events-none absolute top-4 right-[max(16px,env(safe-area-inset-right))] z-[2] rounded-full border bg-background/60 px-2.5 py-0.5 text-xs font-medium backdrop-blur">
          Tap the pool
        </span>
      )}
    </>
  );
}
