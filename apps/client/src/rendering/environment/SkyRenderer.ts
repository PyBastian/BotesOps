import {
  BackSide,
  Color,
  Mesh,
  ShaderMaterial,
  SphereGeometry,
  type Vector3,
} from "three";
import type { SkyConfig } from "@game/config/public";

export function createSkyDome(
  settings: SkyConfig,
  sunDirection: Vector3,
  sunColor: Color,
  turbulence: number,
) {
  const storm = Math.min(
    1,
    turbulence * turbulence * turbulence * settings.stormMultiplier,
  );
  const sunDiskRadians =
    (Math.max(0.1, settings.sunDiskDegrees) * Math.PI) / 180;
  const sunHaloRadians = (Math.max(1, settings.sunHaloDegrees) * Math.PI) / 180;
  const material = new ShaderMaterial({
    uniforms: {
      uZenith: { value: new Color(settings.zenithColor) },
      uHorizon: { value: new Color(settings.horizonColor) },
      uSunColor: { value: sunColor },
      uSunDirection: { value: sunDirection },
      uStorm: { value: storm },
      uSunDiskCos: { value: Math.cos(sunDiskRadians) },
      uSunHaloExponent: {
        value: Math.max(
          3,
          (1 / Math.max(0.001, 1 - Math.cos(sunHaloRadians))) * 0.16,
        ),
      },
      uSunDiskStrength: { value: settings.sunDiskStrength },
      uSunHaloStrength: { value: settings.sunHaloStrength },
    },
    vertexShader:
      "varying vec3 vDirection;void main(){vDirection=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}",
    fragmentShader:
      "uniform vec3 uZenith,uHorizon,uSunColor,uSunDirection;uniform float uStorm,uSunDiskCos,uSunHaloExponent,uSunDiskStrength,uSunHaloStrength;varying vec3 vDirection;void main(){float height=max(0.0,vDirection.y);vec3 zenith=mix(uZenith,uZenith*0.26,uStorm);vec3 horizon=mix(uHorizon,uHorizon*0.34,uStorm);vec3 color=mix(horizon,zenith,pow(height,0.48));float sunDot=max(dot(normalize(vDirection),normalize(uSunDirection)),0.0);float disk=smoothstep(uSunDiskCos,1.0,sunDot)*uSunDiskStrength;float halo=pow(sunDot,uSunHaloExponent)*uSunHaloStrength;float glow=pow(sunDot,4.0)*(0.06+uSunHaloStrength*0.12);float attenuation=1.0-uStorm*0.48;color+=uSunColor*(disk+halo+glow)*attenuation;float horizonGlow=pow(1.0-abs(vDirection.y),3.0)*(0.025+uSunHaloStrength*0.06);color+=uSunColor*horizonGlow*(1.0-uStorm*0.25);float haze=exp(-abs(vDirection.y)*9.0);color=mix(color,horizon,haze*0.28);gl_FragColor=vec4(color,1.0);}",
    side: BackSide,
    depthWrite: false,
    fog: false,
  });
  const dome = new Mesh(new SphereGeometry(700, 32, 18), material);
  dome.name = "AtmosphericSky";
  dome.frustumCulled = false;
  return dome;
}
