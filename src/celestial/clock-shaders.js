import * as THREE from 'three';

/**
 * Procedural watchmaker circular brushed-metal bump/roughness map (100% offline).
 * Gives machined titanium bezels & rings fine concentric satin grain that catches realistic moonlight.
 */
export function createBrushedMetalMap() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  let seed = 133742;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };

  for (let r = 8; r < size * 0.72; r += 1.2) {
    const v = Math.round(108 + rand() * 44);
    ctx.strokeStyle = `rgb(${v},${v},${v})`;
    ctx.lineWidth = 0.8 + rand() * 0.9;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Custom GLSL Horological Brushed Titanium & Fresnel Rim-Light Shader.
 * Produces rich anisotropic metallic shading with soft silver-lavender moonlight grazing rims
 * and zero flat/plastic studio look.
 */
export function createBrushedMetalShaderMaterial({
  baseColor = 0x26203d,
  highlightColor = 0xd9cff2,
  rimColor = 0xa995d8,
  metalness = 0.72,
  roughness = 0.34,
  rimStrength = 0.75,
  brushStrength = 0.14,
}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uBaseColor: { value: new THREE.Color(baseColor) },
      uHighlightColor: { value: new THREE.Color(highlightColor) },
      uRimColor: { value: new THREE.Color(rimColor) },
      uKeyDir: { value: new THREE.Vector3(-0.48, 0.58, 0.66).normalize() },
      uRimDir: { value: new THREE.Vector3(0.62, -0.46, 0.64).normalize() },
      uMetalness: { value: metalness },
      uRoughness: { value: roughness },
      uRimStrength: { value: rimStrength },
      uBrushStrength: { value: brushStrength },
      uGlow: { value: 1.0 },
    },
    vertexShader: `
      varying vec3 vNormalW;
      varying vec3 vViewPos;
      varying vec3 vLocalPos;

      void main() {
        vLocalPos = position;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uBaseColor;
      uniform vec3 uHighlightColor;
      uniform vec3 uRimColor;
      uniform vec3 uKeyDir;
      uniform vec3 uRimDir;
      uniform float uMetalness;
      uniform float uRoughness;
      uniform float uRimStrength;
      uniform float uBrushStrength;
      uniform float uGlow;

      varying vec3 vNormalW;
      varying vec3 vViewPos;
      varying vec3 vLocalPos;

      void main() {
        vec3 N = normalize(vNormalW);
        vec3 V = normalize(vViewPos);

        // Procedural circular watchmaker brushed micro-grain
        float radial = length(vLocalPos.xy);
        float angle = atan(vLocalPos.y, vLocalPos.x);
        float brush = sin(radial * 210.0) * 0.5 + 0.5;
        float aniso = sin(angle * 2.0 + 0.6) * 0.5 + 0.5;
        float grain = mix(1.0 - uBrushStrength, 1.0 + uBrushStrength, brush * 0.65 + aniso * 0.35);

        // Key + secondary moonlight diffuse (wrapped slightly for soft nocturnal falloff)
        float ndl1 = clamp(dot(N, uKeyDir) * 0.72 + 0.28, 0.0, 1.0);
        float ndl2 = clamp(dot(N, uRimDir) * 0.65 + 0.35, 0.0, 1.0);

        // Crisp Blinn-Phong metallic specular lobes
        vec3 H1 = normalize(uKeyDir + V);
        vec3 H2 = normalize(uRimDir + V);
        float shininess = mix(96.0, 18.0, clamp(uRoughness, 0.05, 0.95));
        float spec1 = pow(max(dot(N, H1), 0.0), shininess) * (0.45 + 0.55 * uMetalness);
        float spec2 = pow(max(dot(N, H2), 0.0), shininess * 0.7) * 0.42;

        // Schlick Fresnel grazing edge luminescence (machined bevel rims catch moonlight cleanly!)
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);

        vec3 diffuse = uBaseColor * grain * (0.65 + 0.72 * ndl1 + 0.32 * ndl2);
        vec3 spec = uHighlightColor * spec1 * 0.55 + uRimColor * spec2 * 0.42;
        vec3 rim = uRimColor * fresnel * uRimStrength * 0.55 * mix(0.55, 1.25, clamp(uGlow, 0.0, 1.5) / 1.5);

        // Deep horological cavity ambient occlusion: deeper layers (mainplate & lower gears)
        // sit naturally darker in shadow while raised bridges, bezels & hands catch full moonlight
        float depthShade = smoothstep(-0.20, 0.04, vLocalPos.z);
        // Inner cylindrical bezel wall casts a soft shadow rim onto the outer edge of the gear chamber
        float inChamber = step(vLocalPos.z, -0.025) * step(length(vLocalPos.xy), 0.69);
        float wallShadow = 1.0 - inChamber * smoothstep(0.36, 0.62, length(vLocalPos.xy)) * 0.42;
        // Directional shadow contrast: faces turned away from the key light fall deeper into shadow
        float keyContrast = mix(0.56, 1.12, ndl1);

        vec3 color = (diffuse * keyContrast + spec) * mix(0.46, 1.08, depthShade) * wallShadow + rim * mix(0.55, 1.0, depthShade);

        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Custom GLSL Refractive Smoked-Amethyst & Shattered Crystal Glass Shader.
 * Renders photorealistic cut glass facets using flat geometric face normals (dFdx/dFdy),
 * Schlick Fresnel luminous crystal edges, subtle internal iridescent dispersion,
 * and dual specular facet glints—eliminating CAD wireframe outlines completely!
 */
export function createCrystalGlassShaderMaterial({
  deepColor = 0x261e45,
  midColor = 0x624e9c,
  edgeColor = 0xe7e2f2,
  dispersionColor = 0x9ec5ff,
  opacity = 0.92,
  fresnelPower = 2.6,
  fresnelIntensity = 0.95,
  specIntensity = 0.75,
  shardMotion = 0.0,
}) {
  return new THREE.ShaderMaterial({
    transparent: opacity < 0.99,
    depthWrite: opacity >= 0.92,
    uniforms: {
      uDeepColor: { value: new THREE.Color(deepColor) },
      uMidColor: { value: new THREE.Color(midColor) },
      uEdgeColor: { value: new THREE.Color(edgeColor) },
      uDispersionColor: { value: new THREE.Color(dispersionColor) },
      uKeyDir: { value: new THREE.Vector3(-0.48, 0.58, 0.66).normalize() },
      uRimDir: { value: new THREE.Vector3(0.62, -0.46, 0.64).normalize() },
      uOpacity: { value: opacity },
      uFresnelPower: { value: fresnelPower },
      uFresnelIntensity: { value: fresnelIntensity },
      uSpecIntensity: { value: specIntensity },
      uShardMotion: { value: shardMotion },
      uTime: { value: 0 },
      uGlow: { value: 1.0 },
    },
    vertexShader: `
      attribute vec3 aShardCenter;
      attribute vec4 aShardSeed;

      uniform float uTime;
      uniform float uShardMotion;

      varying vec3 vWorldPos;
      varying vec3 vViewPos;
      varying vec3 vLocalPos;

      mat3 rotXYZ(vec3 a) {
        float cx = cos(a.x), sx = sin(a.x);
        float cy = cos(a.y), sy = sin(a.y);
        float cz = cos(a.z), sz = sin(a.z);
        mat3 rx = mat3(1.0, 0.0, 0.0,  0.0, cx, -sx,  0.0, sx, cx);
        mat3 ry = mat3(cy, 0.0, sy,   0.0, 1.0, 0.0,  -sy, 0.0, cy);
        mat3 rz = mat3(cz, -sz, 0.0,  sz, cz, 0.0,   0.0, 0.0, 1.0);
        return rz * ry * rx;
      }

      void main() {
        vec3 pos = position;

        if (uShardMotion > 0.001) {
          float phase = aShardSeed.x * 6.2831853;
          float speed = mix(0.42, 1.18, aShardSeed.y);
          float t = uTime * speed + phase;

          // Outer floating splinters drift & tumble more freely than inner snapped rim plates
          float radialFree = mix(0.55, 1.45, smoothstep(0.68, 1.45, length(aShardCenter.xy)));

          // Independent organic 3D zero-gravity tumbling per shard
          vec3 tumble = vec3(
            sin(t * 0.92 + aShardSeed.z * 5.0) * 0.22 + cos(t * 0.41 + aShardSeed.w * 4.0) * 0.11,
            cos(t * 0.78 + aShardSeed.w * 6.2) * 0.24 + sin(t * 0.37 + aShardSeed.x * 3.0) * 0.10,
            sin(t * 0.63 + aShardSeed.y * 7.1) * 0.16
          ) * radialFree * uShardMotion;

          // Independent 3D floating bob & gentle radial breathing per shard
          vec2 radDir = normalize(aShardCenter.xy + vec2(0.0001));
          float radialPulse = sin(t * 0.58 + aShardSeed.z * 4.3) * 0.016 * radialFree;
          vec3 drift = vec3(
            sin(t * 0.85 + aShardSeed.w * 5.1) * 0.015 + radDir.x * radialPulse,
            cos(t * 0.71 + aShardSeed.x * 4.7) * 0.015 + radDir.y * radialPulse,
            sin(t * 1.04 + aShardSeed.y * 6.3) * 0.024
          ) * radialFree * uShardMotion;

          pos = aShardCenter + rotXYZ(tumble) * (position - aShardCenter) + drift;
        }

        vLocalPos = pos;
        vec4 worldPos = modelMatrix * vec4(pos, 1.0);
        vWorldPos = worldPos.xyz;
        vec4 mvPos = viewMatrix * worldPos;
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uDeepColor;
      uniform vec3 uMidColor;
      uniform vec3 uEdgeColor;
      uniform vec3 uDispersionColor;
      uniform vec3 uKeyDir;
      uniform vec3 uRimDir;
      uniform float uOpacity;
      uniform float uFresnelPower;
      uniform float uFresnelIntensity;
      uniform float uSpecIntensity;
      uniform float uTime;
      uniform float uGlow;

      varying vec3 vWorldPos;
      varying vec3 vViewPos;
      varying vec3 vLocalPos;

      void main() {
        // Exact flat crystal facet normal via screen-space derivatives (zero smooth-normal blotches!)
        vec3 N = normalize(cross(dFdx(vWorldPos), dFdy(vWorldPos)));
        vec3 V = normalize(vViewPos);
        if (dot(N, V) < 0.0) N = -N;

        float ndv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = pow(1.0 - ndv, uFresnelPower);

        // Internal subsurface amethyst body gradient (deeper at center, brighter near beveled facets)
        float bevelCatch = 1.0 - abs(N.z);
        float ndl1 = max(dot(N, uKeyDir), 0.0);
        float ndl2 = max(dot(N, uRimDir), 0.0);

        // Subtle internal crystalline caustic / refraction sheen
        float caustic = sin(vLocalPos.x * 26.0 + vLocalPos.y * 19.0 + uTime * 0.45) * 0.5 + 0.5;
        vec3 body = mix(uDeepColor, uMidColor, clamp(0.32 + bevelCatch * 0.62 + ndl1 * 0.42 + caustic * 0.14, 0.0, 1.0));

        // Razor-crisp crystal specular reflections (capped smoothly so XII never washes out white!)
        vec3 H1 = normalize(uKeyDir + V);
        vec3 H2 = normalize(uRimDir + V);
        float spec1 = pow(max(dot(N, H1), 0.0), 64.0) * uSpecIntensity;
        float spec2 = pow(max(dot(N, H2), 0.0), 42.0) * (uSpecIntensity * 0.6);

        // Subtle iridescent violet-silver-ice edge refraction along beveled crystal rims
        vec3 irid = mix(uEdgeColor, uDispersionColor, 0.25 + 0.25 * sin(bevelCatch * 5.0 + vLocalPos.x * 6.0));
        float glowBoost = mix(0.55, 1.25, clamp(uGlow, 0.0, 1.5) / 1.5);
        vec3 edgeGlow = irid * (fresnel * uFresnelIntensity * 0.65 + bevelCatch * 0.24) * glowBoost;

        vec3 color = body + uEdgeColor * (spec1 + spec2) * 0.52 + edgeGlow;
        float alpha = clamp(uOpacity + fresnel * 0.22, 0.0, 1.0);

        gl_FragColor = vec4(color, alpha);
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Subtle curved Anti-Reflective Sapphire Watch-Crystal Dome over the recessed inner chamber.
 * Crystal clear dead-on; casts a realistic soft diagonal lavender watch-glass reflection as you tilt.
 */
export function createSapphireDomeMaterial({ tintColor = 0xc9b8ef }) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTint: { value: new THREE.Color(tintColor) },
      uLightDir: { value: new THREE.Vector3(-0.55, 0.62, 0.56).normalize() },
      uGlow: { value: 1.0 },
    },
    vertexShader: `
      varying vec3 vNormalW;
      varying vec3 vViewPos;
      varying vec2 vLocalXY;

      void main() {
        vLocalXY = position.xy;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uTint;
      uniform vec3 uLightDir;
      uniform float uGlow;

      varying vec3 vNormalW;
      varying vec3 vViewPos;
      varying vec2 vLocalXY;

      void main() {
        vec3 N = normalize(vNormalW);
        vec3 V = normalize(vViewPos);
        float ndv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = pow(1.0 - ndv, 3.8);

        // Soft curved sapphire crystal specular streak sweeping gently across the watch face
        vec3 H = normalize(uLightDir + V);
        float sheen = pow(max(dot(N, H), 0.0), 36.0) * 0.22;

        // Fade out softly near outer rim so there is no hard circle boundary
        float radialFade = smoothstep(0.69, 0.58, length(vLocalXY));
        float alpha = (fresnel * 0.18 + sheen * 0.75) * radialFade * mix(0.5, 1.15, clamp(uGlow, 0.0, 1.5) / 1.5);

        gl_FragColor = vec4(uTint, alpha);
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Custom GLSL 4-Point Crystalline Diamond Star-Flare Glint Shader.
 * Renders razor-sharp luxury jewelry sparkles along shattered crystal corners & cardinal lugs.
 */
export function createStarGlintShaderMaterial({ color = 0xf4f0ff, accentColor = 0xc9b8ef, glow = 1.0 } = {}) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uAccent: { value: new THREE.Color(accentColor) },
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uGlow: { value: glow },
    },
    vertexShader: `
      attribute float aSize;
      attribute float aPhase;
      attribute float aSpeed;

      uniform float uTime;
      uniform float uPixelRatio;

      varying float vPulse;
      varying float vRot;

      void main() {
        float wave = 0.5 + 0.5 * sin(uTime * aSpeed + aPhase);
        // Sharp sparkle envelope: quiet glow most of the time, crisp crystalline flash at peaks
        vPulse = 0.22 + 0.78 * pow(wave, 2.8);
        vRot = aPhase * 0.5 + sin(uTime * 0.35 + aPhase) * 0.22;

        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPos;
        gl_PointSize = aSize * (0.72 + 0.45 * vPulse) * uPixelRatio * (185.0 / max(1.0, -mvPos.z));
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform vec3 uAccent;
      uniform float uGlow;

      varying float vPulse;
      varying float vRot;

      void main() {
        vec2 uv = gl_PointCoord - vec2(0.5);
        float c = cos(vRot), s = sin(vRot);
        uv = mat2(c, -s, s, c) * uv;

        float ax = abs(uv.x);
        float ay = abs(uv.y);
        float d = length(uv);
        if (d > 0.5) discard;

        // Razor-sharp 4-point diamond needle rays + soft circular halo core
        float rayH = exp(-ay * 34.0) * smoothstep(0.5, 0.0, ax);
        float rayV = exp(-ax * 34.0) * smoothstep(0.5, 0.0, ay);
        float diag = exp(-abs(ax - ay) * 28.0) * smoothstep(0.28, 0.0, d) * 0.38;
        float core = exp(-d * 13.0);

        float shape = clamp(rayH + rayV + diag + core * 1.15, 0.0, 1.0);
        vec3 col = mix(uAccent, uColor, clamp(core * 1.2 + (rayH + rayV) * 0.45, 0.0, 1.0));
        float glowScale = mix(0.45, 1.25, clamp(uGlow, 0.0, 1.5) / 1.5);
        float alpha = shape * vPulse * glowScale * 0.92;

        gl_FragColor = vec4(col, alpha);
        #include <colorspace_fragment>
      }
    `,
  });
}
