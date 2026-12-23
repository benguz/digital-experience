import * as T from 'three';
import { cream, drawTexture, parkScale } from './art';

// The same four outfits have a print in the picker, lobby and every room.
export const floral = (color: number) => [0, 3, 4, 5].includes(color);

// Printed in the dress's own UVs so the flowers wrap around the folds.
const daisies = drawTexture(1024, 256, (c) => {
  for (let row = 0; row < 3; ++row) {
    const count = 11 - row;
    for (let i = -1; i <= count; ++i) {
      c.save();
      c.translate(((i + 0.5 * (row % 2)) * 1024) / count, 193 - 68 * row);
      c.rotate(i * 0.48 + row);
      c.fillStyle = '#fff9ee';
      for (let petal = 0; petal < 6; petal++) {
        c.rotate(Math.PI / 3);
        c.beginPath();
        c.ellipse(0, -13, 7.6, 11.6, 0, 0, Math.PI * 2);
        c.fill();
      }
      c.fillStyle = '#ffbc29';
      c.beginPath();
      c.arc(0, 0, 7, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
  }
  c.lineWidth = 2.6;
  c.strokeStyle = '#fff6dfcc';
  c.setLineDash([6, 6.8]);
  c.beginPath();
  c.moveTo(0, 232);
  c.lineTo(1024, 232);
  c.stroke();
});
daisies.wrapS = T.RepeatWrapping;

function dressGeometry() {
  const profile = [
    [0, -0.31],
    [0.372, -0.31],
    [0.402, -0.305],
    [0.419, -0.295],
    [0.423, -0.277],
    [0.418, -0.259],
    [0.383, -0.18],
    [0.342, -0.084],
    [0.309, 0.006],
    [0.29, 0.08],
    [0.27, 0.133],
    [0.233, 0.179],
    [0.164, 0.208],
    [0, 0.215],
  ].map(([x, y]) => new T.Vector2(x, y));
  const g = new T.LatheGeometry(profile, 96);
  const { position: p, uv } = g.attributes;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i),
      a = uv.getX(i) * Math.PI * 2;
    const drape = (1 - T.MathUtils.smoothstep(y, -0.32, 0.1)) ** 2;
    const r = 1 + drape * 0.023 * Math.cos(10 * a);
    p.setXYZ(i, p.getX(i) * r, 0.923 * y + 0.012 + 0.0035 * drape * Math.cos(10 * a), p.getZ(i) * r * 0.86);
    uv.setY(i, T.MathUtils.clamp((y + 0.305) / 0.51, 0, 1));
  }
  g.computeVertexNormals();
  return g;
}

export const dressShape = dressGeometry();
export const headShape = new T.SphereGeometry(1, 64, 44);
const materials = new Map<string, T.ShaderMaterial>();
type Finish = 'plain' | 'head' | 'ear' | 'paw' | 'dress' | 'sleeve' | 'eye' | 'stitch';

// Soft studio lighting with warm bounce from the mat, cool fill, seam shadows,
// and a grazing highlight on the flocked surfaces. No screen-space passes.
export function finish(kind: Finish, color = cream) {
  const key = kind + color;
  const old = materials.get(key);
  if (old) return old;
  const mat = new T.ShaderMaterial({
    defines: { [kind.toUpperCase()]: 1 },
    uniforms: {
      dye: { value: new T.Color(color).convertLinearToSRGB() },
      printMap: { value: daisies },
      parkScale,
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 local;
      varying vec2 tex;
      varying float fog;
      uniform float parkScale;
      void main() {
        vNormal=normalMatrix*normal;
        local=position;
        tex=uv;
        vec4 v=modelViewMatrix*vec4(position,1.);
        fog=clamp(((-v.z-max(0.,cameraPosition.y-7.)*.86)/parkScale-12.)*.014,0.,.80);
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader: `
      uniform vec3 dye;
      uniform sampler2D printMap;
      varying vec3 vNormal;
      varying vec3 local;
      varying vec2 tex;
      varying float fog;
      void main(){
        vec3 n=normalize(vNormal);
        float key=dot(n,normalize(vec3(-.5,.78,.62)));
        float soft=smoothstep(-.88,.87,key);
        float side=max(0.,dot(n,normalize(vec3(.88,.62,-.47))));
        float edge=pow(1.-clamp(n.z,0.,1.),3.);
        vec3 base=dye;
        float shade=1.;
        #ifdef HEAD
          shade-=.09*smoothstep(.64,1.,local.y)*(1.-smoothstep(.13,.56,abs(local.z)));
        #endif
        #ifdef EAR
          shade-=.18*(1.-smoothstep(-.2,.06,local.y));
        #endif
        #ifdef DRESS
          vec4 flower=texture2D(printMap,tex);
          base=mix(base,flower.rgb,flower.a);
        #endif
        vec3 c=base*mix(vec3(.71,.664,.76),vec3(1.025,1.015,.997),soft)*shade;
        c+=vec3(.119,.051,.045)*max(0.,-n.y)+vec3(.16,.21,.26)*side*side;
        c+=vec3(.14,.115,.14)*edge;
        #if defined(DRESS) || defined(PLAIN) || defined(SLEEVE)
          // The sleeves and dress share one dye, even directly under the chin.
          c=mix(base,c,.30);
        #endif
        #if defined(EYE) || defined(STITCH)
          c=base*(.67+.45*soft);
          #ifdef EYE
            float glint=max(0.,dot(n,normalize(vec3(-.34,.46,.78))));
            c+=vec3(.96,.94,1.)*pow(glint,84.) + vec3(.26,.19,.35)*pow(glint,9.);
          #endif
        #else
          // Fine fibres are only visible in a close-up.
          float pixel=length(fwidth(local));
          float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
          c+=(grain-.5)*.044*(1.-smoothstep(.006,.025,pixel));
        #endif
        gl_FragColor=vec4(mix(c,vec3(.88,.91,1.),fog),1.);
      }`,
  });
  materials.set(key, mat);
  return mat;
}
