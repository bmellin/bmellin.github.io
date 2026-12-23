// Rocket orbiting a moon — hero section visual.
// Built with Three.js r128. Restyled as a flat, line-drawing style scene:
// matte flat colors, thin black outlines, no metallic shine, no emissive
// glow — meant to read like a plain technical diagram, not a rendered
// product shot.
//
// Initialization is driven by a ResizeObserver on the container rather
// than a one-time size check, since the container is hidden below a CSS
// breakpoint and would otherwise report 0 size on a narrow initial load.

(function () {
  const container = document.getElementById('hero-canvas');
  if (!container || typeof THREE === 'undefined') return;

  const prefersReducedMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)'
  ).matches;

  const INK = 0x111111;
  const ACCENT = 0x16406f;
  const PAPER = 0xf6f4ef;
  const GREY = 0x9a968c;
  const DARK_GREY = 0x3f3f3f;

  let scene, camera, renderer, root, moon, orbitGroup, rocket;
  let initialized = false;
  let isVisible = true;
  let mouseX = 0;
  let mouseY = 0;
  let theta = 0;
  let currentRotY = 0;
  let currentRotX = 0;

  function addOutline(mesh, color) {
    const edges = new THREE.EdgesGeometry(mesh.geometry, 20);
    const line = new THREE.LineSegments(
      edges,
      new THREE.LineBasicMaterial({ color: color || INK })
    );
    mesh.add(line);
  }

  function initScene(width, height) {
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(0, 0.6, 6.2);

    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    container.appendChild(renderer.domElement);

    root = new THREE.Group();
    scene.add(root);

    // Single soft, neutral light — just enough to reveal the moon's
    // faceted low-poly surface. No color tinting, no glow.
    scene.add(new THREE.AmbientLight(0xffffff, 0.75));
    const light = new THREE.DirectionalLight(0xffffff, 0.6);
    light.position.set(4, 5, 6);
    scene.add(light);

    // ---------- moon ----------
    const moonRadius = 1.15;
    const moonGeo = new THREE.IcosahedronGeometry(moonRadius, 3);

    function hash(n) {
      return (Math.sin(n * 12.9898) * 43758.5453) % 1;
    }
    const posAttr = moonGeo.attributes.position;
    const vertex = new THREE.Vector3();
    for (let i = 0; i < posAttr.count; i++) {
      vertex.fromBufferAttribute(posAttr, i);
      const n = Math.abs(hash(vertex.x * 3.1 + vertex.y * 5.7 + vertex.z * 7.3));
      const displacement = 1 + (n - 0.5) * 0.07;
      vertex.multiplyScalar(displacement);
      posAttr.setXYZ(i, vertex.x, vertex.y, vertex.z);
    }
    moonGeo.computeVertexNormals();

    // Lambert = flat matte diffuse shading only, no specular highlight,
    // no metalness/roughness shine of any kind.
    const moonMaterial = new THREE.MeshLambertMaterial({
      color: GREY,
      flatShading: true,
    });
    moon = new THREE.Mesh(moonGeo, moonMaterial);
    root.add(moon);

    // ---------- orbit path (reference line only) ----------
    const orbitRadius = moonRadius * 2.5;
    orbitGroup = new THREE.Group();
    orbitGroup.rotation.x = -0.4;
    orbitGroup.rotation.z = 0.15;
    root.add(orbitGroup);

    const ringSegments = 96;
    const ringPositions = [];
    for (let i = 0; i <= ringSegments; i++) {
      const t = (i / ringSegments) * Math.PI * 2;
      ringPositions.push(Math.cos(t) * orbitRadius, 0, Math.sin(t) * orbitRadius);
    }
    const ringGeo = new THREE.BufferGeometry();
    ringGeo.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(ringPositions, 3)
    );
    const ringMaterial = new THREE.LineBasicMaterial({
      color: INK,
      transparent: true,
      opacity: 0.35,
    });
    orbitGroup.add(new THREE.LineLoop(ringGeo, ringMaterial));

    // ---------- rocket — flat shapes with thin black outlines ----------
    rocket = new THREE.Group();

    const bodyMaterial = new THREE.MeshBasicMaterial({ color: PAPER });
    const stripeMaterial = new THREE.MeshBasicMaterial({ color: ACCENT });
    const finMaterial = new THREE.MeshBasicMaterial({ color: DARK_GREY });
    const engineMaterial = new THREE.MeshBasicMaterial({ color: INK });
    const windowMaterial = new THREE.MeshBasicMaterial({ color: ACCENT });

    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.09, 0.5, 14),
      bodyMaterial
    );
    body.position.y = 0.25;
    addOutline(body, INK);
    rocket.add(body);

    const noseCone = new THREE.Mesh(
      new THREE.ConeGeometry(0.09, 0.22, 14),
      stripeMaterial
    );
    noseCone.position.y = 0.61;
    addOutline(noseCone, INK);
    rocket.add(noseCone);

    const windowDetail = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 10, 10),
      windowMaterial
    );
    windowDetail.position.set(0, 0.32, 0.085);
    rocket.add(windowDetail);

    const finGeo = new THREE.ConeGeometry(0.07, 0.16, 4);
    for (let i = 0; i < 3; i++) {
      const fin = new THREE.Mesh(finGeo, finMaterial);
      const angle = (i / 3) * Math.PI * 2;
      fin.position.set(Math.cos(angle) * 0.12, 0.05, Math.sin(angle) * 0.12);
      fin.rotation.x = Math.PI / 2.6;
      fin.rotation.y = -angle;
      rocket.add(fin);
    }

    const engine = new THREE.Mesh(
      new THREE.ConeGeometry(0.06, 0.12, 10),
      engineMaterial
    );
    engine.rotation.x = Math.PI;
    engine.position.y = -0.08;
    rocket.add(engine);

    orbitGroup.add(rocket);

    // ---------- interaction ----------
    window.addEventListener('pointermove', onPointerMove);

    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            isVisible = entry.isIntersecting;
          });
        },
        { threshold: 0.05 }
      );
      io.observe(container);
    }
  }

  function onPointerMove(e) {
    const rect = container.getBoundingClientRect();
    mouseX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    mouseY = ((e.clientY - rect.top) / rect.height) * 2 - 1;
  }

  function animate() {
    requestAnimationFrame(animate);
    if (!isVisible) return;

    if (!prefersReducedMotion) {
      theta += 0.008;
      moon.rotation.y += 0.0015;
    }

    const orbitRadius = moon.geometry.parameters.radius * 2.5;
    const x = Math.cos(theta) * orbitRadius;
    const z = Math.sin(theta) * orbitRadius;
    rocket.position.set(x, 0, z);

    const tangent = new THREE.Vector3(-Math.sin(theta), 0, Math.cos(theta));
    const quat = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      tangent
    );
    rocket.quaternion.copy(quat);

    currentRotY += (mouseX * 0.35 - currentRotY) * 0.04;
    currentRotX += (mouseY * 0.2 - currentRotX) * 0.04;
    root.rotation.y = currentRotY;
    root.rotation.x = currentRotX;

    renderer.render(scene, camera);
  }

  function handleSize(width, height) {
    if (width === 0 || height === 0) return;

    if (!initialized) {
      initialized = true;
      initScene(width, height);
      animate();
      return;
    }

    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
  }

  if ('ResizeObserver' in window) {
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      const { width, height } = entry.contentRect;
      handleSize(Math.round(width), Math.round(height));
    });
    ro.observe(container);
  } else {
    handleSize(container.clientWidth, container.clientHeight);
    window.addEventListener('resize', () => {
      handleSize(container.clientWidth, container.clientHeight);
    });
  }
})();
