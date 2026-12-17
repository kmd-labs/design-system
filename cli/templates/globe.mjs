/**
 * Generates optional `--globe` Three.js 3D Globe component: photoreal NASA day Earth (light theme) / Black Marble night Earth (dark theme),
 * atmosphere shells, 1:1 OrbitControls and live theme reactivity. Textures ship in `assets/textures/earth/`.
 */
export function createGlobeFiles() {
  return [
    [
      'src/app/components/globe/globe.component.html',
      `<canvas #canvasRef id="c"></canvas>\n`
    ],
    [
      'src/app/components/globe/globe.component.scss',
      `:host {
  display: block;
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

#c {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
  touch-action: none;
}
`
    ],
    [
      'src/app/components/globe/globe.component.ts',
      `/*
 * Earth/atmosphere shaders adapted from Seismoscope-View (MIT), https://github.com/loopfreeltd/Seismoscope-View
 *
 * MIT License
 * Copyright (c) 2026 Seismoscope Contributors
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
 * associated documentation files (the "Software"), to deal in the Software without restriction, including
 * without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the
 * following conditions: The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY
 * KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A
 * PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR
 * ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 *
 * Imagery: NASA Blue Marble Next Generation (NASA Earth Observatory), NASA Black Marble 2016
 * (NASA Earth Observatory / NOAA NGDC). Public domain. Water mask: Natural Earth via world-atlas (public domain).
 */
import {
  AfterViewInit,
  Component,
  ElementRef,
  NgZone,
  OnDestroy,
  ViewChild,
  effect,
  inject
} from '@angular/core';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { ThemeService } from '@kmd/design-system/services/theme.service';
import { isAtMost } from '@kmd/design-system/utils/breakpoints';

@Component({
  selector: 'app-globe',
  standalone: true,
  templateUrl: './globe.component.html',
  styleUrl: './globe.component.scss'
})
export class GlobeComponent implements AfterViewInit, OnDestroy {
  @ViewChild('canvasRef', { static: true }) canvasRef!: ElementRef<HTMLCanvasElement>;

  private readonly ngZone = inject(NgZone);
  private readonly theme = inject(ThemeService);

  private readonly R = 10;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private controls!: OrbitControls;
  private earthMat?: THREE.ShaderMaterial;
  private innerAtmoMat?: THREE.ShaderMaterial;
  private outerAtmoMat?: THREE.ShaderMaterial;
  private readonly sphereGeos: THREE.BufferGeometry[] = [];
  private readonly earthTextures: THREE.Texture[] = [];
  private animId = 0;
  private lastTime = 0;

  // uModeMix: 0 = Black Marble night (dark theme), 1 = sunlit day (light theme); eased toward targetMix
  private modeMix = 1;
  private targetMix = 1;
  private readonly tmpV = new THREE.Vector3();
  private readonly sunDir = new THREE.Vector3(0.68, 0.34, 0.65).normalize();
  // View-space direction of the night-mode rim crescent
  private readonly rimViewDir = new THREE.Vector3(0.55, 0.74, 0.36).normalize();

  private readonly onResize = () => this.handleResize();

  constructor() {
    this.targetMix = this.modeMix = this.theme.isDark() ? 0 : 1;

    effect(() => {
      this.theme.mode();
      this.targetMix = this.theme.isDark() ? 0 : 1;
      if (this.scene) {
        this.scene.background = new THREE.Color(this.theme.getTokenColor('globe-bg', '#f5f7fb'));
      }
    });
  }

  ngAfterViewInit(): void {
    this.ngZone.runOutsideAngular(() => {
      this.initScene();
      window.addEventListener('resize', this.onResize);
      this.animate(0);
    });
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.animId);
    window.removeEventListener('resize', this.onResize);
    this.controls?.dispose();
    this.earthTextures.forEach(t => t.dispose());
    this.sphereGeos.forEach(g => g.dispose());
    this.earthMat?.dispose();
    this.innerAtmoMat?.dispose();
    this.outerAtmoMat?.dispose();
    this.renderer?.dispose();
  }

  private initScene(): void {
    const canvas = this.canvasRef.nativeElement;
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h, false);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(this.theme.getTokenColor('globe-bg', '#f5f7fb'));

    this.camera = new THREE.PerspectiveCamera(40, w / (h || 1), 0.1, 800);
    this.camera.position.set(0, 12, 31);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.14;
    this.controls.minDistance = 12;
    this.controls.maxDistance = 60;
    this.controls.enablePan = false;
    this.controls.target.set(0, 0, 0);
    this.updateOrbitRotateSpeed();
    this.controls.update();

    this.initEarth();
    this.initAtmosphere();
    this.updateSunDir();
  }

  /** Inner (R*1.015) + outer (R*1.05, BackSide) atmosphere shells; NormalBlending keeps the rim visible on the light background. */
  private initAtmosphere(): void {
    const R = this.R;
    const shared = () => ({
      uRimViewDir: { value: this.rimViewDir },
      uModeMix: { value: this.modeMix }
    });
    const vertexShader = \`
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        vNormalView = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    \`;
    const head = \`
      uniform vec3 uRimViewDir;
      uniform float uModeMix;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
    \`;

    this.innerAtmoMat = new THREE.ShaderMaterial({
      uniforms: shared(),
      vertexShader,
      fragmentShader: \`\${head}
        void main() {
          float ndv = clamp(dot(normalize(vNormalView), normalize(vViewDir)), 0.0, 1.0);
          float sharpRim = pow(1.0 - ndv, 4.8);
          float softRim = pow(1.0 - ndv, 2.5);

          float nightCrescent = smoothstep(-0.35, 0.75, dot(normalize(vNormalView), normalize(uRimViewDir)));
          vec3 nightCol = mix(vec3(0.01, 0.48, 0.78), vec3(0.10, 0.94, 1.0), nightCrescent * 0.85 + sharpRim * 0.35);
          float nightAlpha = sharpRim * (0.44 + nightCrescent * 0.95) + softRim * nightCrescent * 0.16;

          vec3 dayCol = vec3(0.45, 0.78, 1.0);
          float dayAlpha = sharpRim * 0.35;

          vec3 col = mix(nightCol, dayCol, uModeMix);
          float alpha = mix(nightAlpha, dayAlpha, uModeMix);
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      \`,
      transparent: true,
      blending: THREE.NormalBlending,
      depthWrite: false
    });
    const innerGeo = new THREE.SphereGeometry(R * 1.015, 96, 72);
    const innerMesh = new THREE.Mesh(innerGeo, this.innerAtmoMat);
    innerMesh.renderOrder = 2;
    this.scene.add(innerMesh);

    this.outerAtmoMat = new THREE.ShaderMaterial({
      uniforms: shared(),
      vertexShader,
      fragmentShader: \`\${head}
        void main() {
          float ndv = clamp(dot(-normalize(vNormalView), normalize(vViewDir)), 0.0, 1.0);
          float glow = pow(clamp(0.68 - ndv, 0.0, 1.0), 3.8);

          float nightCrescent = smoothstep(-0.45, 0.72, dot(normalize(vNormalView), normalize(uRimViewDir)));
          vec3 nightCol = mix(vec3(0.02, 0.38, 0.72), vec3(0.0, 0.9, 1.0), nightCrescent);
          float nightAlpha = glow * (0.34 + nightCrescent * 0.85);

          vec3 dayCol = vec3(0.32, 0.72, 1.0);
          float dayAlpha = glow * 0.9;

          vec3 col = mix(nightCol, dayCol, uModeMix);
          float alpha = mix(nightAlpha, dayAlpha, uModeMix);
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      \`,
      transparent: true,
      blending: THREE.NormalBlending,
      side: THREE.BackSide,
      depthWrite: false
    });
    const outerGeo = new THREE.SphereGeometry(R * 1.05, 96, 72);
    const outerMesh = new THREE.Mesh(outerGeo, this.outerAtmoMat);
    outerMesh.renderOrder = 2;
    this.scene.add(outerMesh);
    this.sphereGeos.push(innerGeo, outerGeo);
  }

  private initEarth(): void {
    const solid = (r: number, g: number, b: number) => {
      const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1, THREE.RGBAFormat);
      t.needsUpdate = true;
      this.earthTextures.push(t);
      return t;
    };
    // Placeholders until the maps load: pale ground, no city lights, flat normals, no water
    const placeholderDay = solid(150, 170, 190);
    placeholderDay.colorSpace = THREE.SRGBColorSpace;
    const placeholderNight = solid(0, 0, 0);
    const flatNormal = solid(128, 128, 255);

    this.earthMat = new THREE.ShaderMaterial({
      uniforms: {
        uDayMap: { value: placeholderDay },
        uNightMap: { value: placeholderNight },
        uNormalMap: { value: flatNormal },
        uWaterMask: { value: placeholderNight },
        uSunDir: { value: this.sunDir },
        uRimViewDir: { value: this.rimViewDir },
        uModeMix: { value: this.modeMix },
        uHasNormalMap: { value: 0.0 }
      },
      vertexShader: \`
        varying vec2 vUv;
        varying vec3 vWorldNormal;
        varying vec3 vWorldPos;
        varying vec3 vViewNormal;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldPos = worldPos.xyz;
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          vViewNormal = normalize(normalMatrix * normal);
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      \`,
      fragmentShader: \`
        uniform sampler2D uDayMap;
        uniform sampler2D uNightMap;
        uniform sampler2D uNormalMap;
        uniform sampler2D uWaterMask;
        uniform vec3 uSunDir;
        uniform vec3 uRimViewDir;
        uniform float uModeMix;
        uniform float uHasNormalMap;

        varying vec2 vUv;
        varying vec3 vWorldNormal;
        varying vec3 vWorldPos;
        varying vec3 vViewNormal;
        varying vec3 vViewDir;

        // Tangent-space normal map (x = east, y = north)
        vec3 computePerturbedNormal(vec3 N, vec2 uv) {
          if (uHasNormalMap < 0.5) return N;
          vec3 mapN = texture2D(uNormalMap, uv).xyz * 2.0 - 1.0;
          vec3 T = normalize(cross(vec3(0.0, 1.0, 0.0), N));
          vec3 B = cross(N, T);
          return normalize(T * mapN.x + B * mapN.y + N * mapN.z);
        }

        void main() {
          vec3 N = normalize(vWorldNormal);
          vec3 perturbedN = computePerturbedNormal(N, vUv);
          vec3 V = normalize(cameraPosition - vWorldPos);
          vec3 sunDir = normalize(uSunDir);

          vec3 dayTex = texture2D(uDayMap, vUv, -0.5).rgb;
          vec3 nightTex = texture2D(uNightMap, vUv, -0.5).rgb;
          float waterMask = texture2D(uWaterMask, vUv).r;

          // MODE A (uModeMix = 0): Black Marble night orbital Earth
          float viewNdv = clamp(dot(normalize(vViewNormal), normalize(vViewDir)), 0.0, 1.0);
          float nightCrescent = smoothstep(-0.35, 0.85, dot(normalize(vViewNormal), normalize(uRimViewDir)));
          float nightRimLight = pow(1.0 - viewNdv, 2.2) * (0.25 + nightCrescent * 0.95);

          vec3 deepOcean = vec3(0.006, 0.032, 0.115) + vec3(0.012, 0.062, 0.165) * (0.32 + nightCrescent * 0.68);
          vec3 deepLand = vec3(0.012, 0.044, 0.13) + dayTex * vec3(0.09, 0.15, 0.29);
          vec3 nightBase = mix(deepLand, deepOcean, waterMask);
          float nightRelief = 0.76 + 0.36 * clamp(dot(perturbedN, normalize(vec3(0.55, 0.72, 0.42))), 0.0, 1.0);
          nightBase *= nightRelief;
          nightBase += vec3(0.04, 0.24, 0.54) * nightRimLight * (0.45 + waterMask * 0.35);

          float cityLuma = dot(nightTex, vec3(0.3, 0.59, 0.11));
          vec3 boostedLights = pow(max(nightTex, vec3(0.0)), vec3(0.86)) * 1.58;
          boostedLights += vec3(1.0, 0.9, 0.68) * smoothstep(0.4, 0.92, cityLuma) * 0.65;
          float cityMask = smoothstep(0.028, 0.12, cityLuma) * (1.0 - waterMask * 0.85);
          vec3 nightFinal = nightBase + boostedLights * cityMask;

          // MODE B (uModeMix = 1): evenly sunlit day with relief, ocean glint and limb rim
          float diffuse = max(dot(perturbedN, sunDir), 0.0);
          vec3 dayFinal = dayTex * (0.45 + diffuse * 0.85);

          vec3 H = normalize(sunDir + V);
          float oceanSpec = pow(max(dot(perturbedN, H), 0.0), 52.0) * waterMask;
          dayFinal += vec3(0.94, 0.97, 1.0) * oceanSpec * 0.30;

          float limbFactor = pow(1.0 - viewNdv, 3.2);
          dayFinal = mix(dayFinal, vec3(0.28, 0.60, 0.98), limbFactor * 0.38);

          gl_FragColor = vec4(mix(nightFinal, dayFinal, uModeMix), 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      \`
    });

    const earthGeo = new THREE.SphereGeometry(this.R, 128, 64);
    this.sphereGeos.push(earthGeo);
    this.scene.add(new THREE.Mesh(earthGeo, this.earthMat));
    this.loadEarthTextures();
  }

  /** NASA Blue Marble NG / Black Marble WebP maps; 4K tier only on desktop GPUs, 2K otherwise. */
  private loadEarthTextures(): void {
    const hd = !isAtMost('mobile') && this.renderer.capabilities.maxTextureSize >= 8192;
    const size = hd ? '4k' : '2k';
    const loader = new THREE.TextureLoader();
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const load = (name: string, uniform: string, color: boolean) => {
      loader.load(
        \`assets/design-system/textures/earth/\${name}.webp\`,
        tex => {
          tex.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
          tex.anisotropy = maxAniso;
          tex.generateMipmaps = true;
          tex.minFilter = THREE.LinearMipmapLinearFilter;
          tex.magFilter = THREE.LinearFilter;
          tex.wrapS = THREE.RepeatWrapping;
          tex.needsUpdate = true;
          this.earthTextures.push(tex);
          if (!this.earthMat) return;
          this.earthMat.uniforms[uniform].value = tex;
          if (uniform === 'uNormalMap') this.earthMat.uniforms['uHasNormalMap'].value = 1.0;
        },
        undefined,
        () => console.warn('Could not load earth texture:', name)
      );
    };
    load(\`day-\${size}\`, 'uDayMap', true);
    load(\`night-\${size}\`, 'uNightMap', true);
    load('normal-2k', 'uNormalMap', false);
    load('water-2k', 'uWaterMask', false);
  }

  /** Camera headlight, nudged toward the upper left so the visible hemisphere is evenly lit with soft relief. */
  private updateSunDir(): void {
    const e = this.camera.matrixWorld.elements;
    this.sunDir.copy(this.camera.position).normalize()
      .addScaledVector(this.tmpV.set(e[0], e[1], e[2]), -0.35)
      .addScaledVector(this.tmpV.set(e[4], e[5], e[6]), 0.35)
      .normalize();
  }

  /** Scales OrbitControls rotateSpeed with camera distance so dragging tracks 1:1 with the globe surface. */
  private updateOrbitRotateSpeed(): void {
    if (!this.controls || !this.camera) return;
    const dist = this.camera.position.length();
    const halfFovRad = THREE.MathUtils.degToRad(this.camera.fov * 0.5);
    const speed = ((dist - this.R) * Math.tan(halfFovRad)) / (Math.PI * this.R);
    this.controls.rotateSpeed = Math.max(0.02, speed);
  }

  private animate = (now: number): void => {
    this.animId = requestAnimationFrame(this.animate);
    const dt = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;

    this.updateOrbitRotateSpeed();
    this.controls.update();

    // Headlight follows the camera; ease uModeMix toward the theme look
    this.updateSunDir();
    if (Math.abs(this.modeMix - this.targetMix) > 0.001) {
      this.modeMix = THREE.MathUtils.damp(this.modeMix, this.targetMix, 5.2, dt);
    } else {
      this.modeMix = this.targetMix;
    }
    for (const m of [this.earthMat, this.innerAtmoMat, this.outerAtmoMat]) {
      if (m) m.uniforms['uModeMix'].value = this.modeMix;
    }

    this.renderer.render(this.scene, this.camera);
  };

  private handleResize(): void {
    if (!this.canvasRef || !this.renderer || !this.camera) return;
    const canvas = this.canvasRef.nativeElement;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }
}
`
    ]
  ];
}
