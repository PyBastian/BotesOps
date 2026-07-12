import {
  Color,
  DoubleSide,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  Vector2,
  Vector3,
} from "three";
import type { OceanConfig } from "@game/protocol";
export class OceanRenderer {
  readonly mesh: Mesh;
  private material: ShaderMaterial;
  constructor(
    size: number,
    config: OceanConfig,
    segments = 128,
    colors?: { deepColor: string; shallowColor: string; horizonColor: string },
  ) {
    const waves = config.components.slice(0, 6);
    const padded = Array.from(
      { length: 6 },
      (_, index) =>
        waves[index] ?? {
          directionX: 1,
          directionZ: 0,
          amplitude: 0,
          wavelength: 1,
          speed: 0,
          phase: 0,
        },
    );
    this.material = new ShaderMaterial({
      transparent: false,
      uniforms: {
        uTime: { value: 0 },
        uTurbulence: { value: config.turbulence },
        uDeep: { value: new Color(colors?.deepColor ?? 0x063c55) },
        uShallow: { value: new Color(colors?.shallowColor ?? 0x16a6b6) },
        uHorizon: { value: new Color(colors?.horizonColor ?? 0x72bdc8) },
        uSun: { value: new Vector3(-0.45, 0.82, 0.32).normalize() },
        uSunColor: { value: new Color(0xffe6b0) },
        uSpecularPower: { value: 42 },
        uSpecularIntensity: { value: 0.72 },
        uBandScale: { value: 0.048 },
        uBandSpeed: { value: 0.32 },
        uBandIntensity: { value: 0.13 },
        uCount: { value: waves.length },
        uDir: {
          value: padded.map((w) => new Vector2(w.directionX, w.directionZ)),
        },
        uAmp: { value: padded.map((w) => w.amplitude) },
        uWave: { value: padded.map((w) => w.wavelength) },
        uSpeed: { value: padded.map((w) => w.speed) },
        uPhase: { value: padded.map((w) => w.phase) },
      },
      vertexShader: `uniform float uTime;uniform int uCount;uniform vec2 uDir[6];uniform float uAmp[6],uWave[6],uSpeed[6],uPhase[6];varying float vHeight;varying vec3 vNormal;varying vec3 vWorldPosition;void main(){vec3 p=position;float h=0.;vec2 grad=vec2(0.);for(int i=0;i<6;i++){if(i>=uCount)break;float k=6.283185/uWave[i];float a=k*dot(uDir[i],p.xy)-uSpeed[i]*uTime+uPhase[i];h+=uAmp[i]*sin(a);grad+=uDir[i]*k*uAmp[i]*cos(a);}p.z=h;vec4 world=modelMatrix*vec4(p,1.);vWorldPosition=world.xyz;vHeight=h;vNormal=normalize(normalMatrix*vec3(-grad.x,-grad.y,1.));gl_Position=projectionMatrix*viewMatrix*world;}`,
      fragmentShader: `uniform float uTime;uniform vec3 uDeep,uShallow,uHorizon,uSun,uSunColor;uniform float uTurbulence,uSpecularPower,uSpecularIntensity,uBandScale,uBandSpeed,uBandIntensity;varying float vHeight;varying vec3 vNormal;varying vec3 vWorldPosition;void main(){vec3 viewDir=normalize(cameraPosition-vWorldPosition);vec2 uv=vWorldPosition.xz;float medium=sin(dot(uv,vec2(.075,.018))+uTime*.18)+sin(dot(uv,vec2(-.021,.062))-uTime*.13);float detail=sin(dot(uv,vec2(.21,-.14))+uTime*.42)+sin(dot(uv,vec2(-.17,-.25))-uTime*.34);vec3 n=normalize(vNormal+vec3(medium*.055+detail*.018,.0,medium*.04));float sunAmount=max(dot(n,normalize(uSun)),0.);float spec=pow(max(dot(reflect(-normalize(uSun),n),viewDir),0.),uSpecularPower)*uSpecularIntensity;float fres=pow(1.-max(dot(n,viewDir),0.),3.);float bands=.5+.5*sin(dot(uv,vec2(uBandScale,uBandScale*.63))+uTime*uBandSpeed+medium*.8);float lightBand=smoothstep(.62,.98,bands)*uBandIntensity*sunAmount;float crest=smoothstep(.48,.95,vHeight)*(uTurbulence*.34);float horizon=smoothstep(90.,280.,distance(cameraPosition,vWorldPosition));vec3 color=mix(uDeep,uShallow,clamp(vHeight*.28+.48,0.,1.));color=mix(color,uHorizon,horizon*.52);color+=uSunColor*(spec+lightBand)+fres*.16+crest;gl_FragColor=vec4(color,1.);}`,
      side: DoubleSide,
    });
    const geometry = new PlaneGeometry(size, size, segments, segments);
    this.mesh = new Mesh(geometry, this.material);
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.frustumCulled = false;
  }
  setConfig(config: OceanConfig) {
    const waves = config.components.slice(0, 6);
    const padded = Array.from(
      { length: 6 },
      (_, index) =>
        waves[index] ?? {
          directionX: 1,
          directionZ: 0,
          amplitude: 0,
          wavelength: 1,
          speed: 0,
          phase: 0,
        },
    );
    this.material.uniforms.uTurbulence!.value = config.turbulence;
    this.material.uniforms.uCount!.value = waves.length;
    this.material.uniforms.uDir!.value = padded.map(
      (wave) => new Vector2(wave.directionX, wave.directionZ),
    );
    this.material.uniforms.uAmp!.value = padded.map((wave) => wave.amplitude);
    this.material.uniforms.uWave!.value = padded.map((wave) => wave.wavelength);
    this.material.uniforms.uSpeed!.value = padded.map((wave) => wave.speed);
    this.material.uniforms.uPhase!.value = padded.map((wave) => wave.phase);
  }
  update(time: number) {
    this.material.uniforms.uTime!.value = time;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
