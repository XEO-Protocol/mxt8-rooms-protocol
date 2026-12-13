import * as T from 'three';

// The membrane occupies the native frame. Only pixels inside the negotiated
// opening can see a different room. Motion moves light, never the collision edge.
export function bubbleMaterial(view, frame, aperture, decode = 'vec3 pairedColour(vec3 c){return c;}', shellOnly = false) {
  const { width, height, corner = 0 } = aperture;
  return new T.ShaderMaterial({
    name: 'Bubble · nacre', toneMapped: false, side: T.FrontSide,
    uniforms: {
      view: { value: view }, viewRect: { value: new T.Vector4(0, 0, 1, 1) },
      extent: { value: new T.Vector2(frame.width / 2, frame.height / 2) },
      passage: { value: new T.Vector2(width / 2, height / 2) },
      corner: { value: corner }, time: { value: 0 }, outputExposure: { value: 0 },
      reveal: { value: 0 }, ignition: { value: 0 }, settled: { value: 0 },
      proximity: { value: 1 }, localToClip: { value: new T.Matrix4() },
    },
    vertexShader: `
      varying vec2 point;
      varying vec4 clipPos;
      void main() {
        point = position.xy;
        clipPos = projectionMatrix * modelViewMatrix * vec4(position,1.);
        gl_Position = clipPos;
      }`,
    fragmentShader: `
      ${decode}
      uniform sampler2D view;
      uniform vec4 viewRect;
      uniform vec2 extent, passage;
      uniform float time, reveal, ignition, settled, proximity, corner;
      varying vec2 point;
      varying vec4 clipPos;
      float hash(vec2 p) {
        vec3 v=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
        v+=dot(v, v.yzx+33.33);
        return fract((v.x+v.y)*v.z);
      }
      float dust(vec2 p, float t, float scale) {
        vec2 g=p*scale+vec2(.27*sin(p.y*2.+t),-t);
        vec2 id=floor(g);
        float n=hash(id);
        vec2 o=fract(g)-.25-.5*vec2(n,hash(id+17.));
        float star=1.-smoothstep(.003,.055+fwidth(g.x)*.5,length(o));
        return star*step(.68,n)*(.5+.5*sin(t*2.+n*33.));
      }
      float boundary(vec2 p, vec2 b, float r) {
        float rad=p.y>0.?r:0.;
        vec2 q=abs(p)-b+rad;
        return length(max(q,0.))+min(max(q.x,q.y),0.)-rad;
      }
      float band(float x, float s) {return exp(-abs(x)*s);}
      void main() {
        vec2 p=point+vec2(0.,extent.y-passage.y);
        float t=time*.69;
        float a=atan(p.y+.00001,p.x+.00001);
        float d=boundary(p,passage,corner);
        ${shellOnly ? 'if (d < 0.) discard;' : ''}
        float aa=max(.001,fwidth(d));
        float field=sin(3.*a+t+2.2*d)+.45*sin(7.*a-t*1.3-2.*d)+.18*sin(13.*a+t);
        float shimmer=.5+.5*sin(4.*a+2.*field+2.3*t+7.*d);
        vec3 pearl=.56+.44*cos(vec3(4.4,2.4,1.1)+2.*field+4.*a+t*1.5+8.*d);
        vec3 tint=mix(vec3(.035,.50,.74),vec3(.68,.25,.57),shimmer);
        vec3 opal=mix(tint,pearl,.54);
        float outer=max(d,0.);
        float wave=outer-.085*field;
        float stream=sin(3.8*wave-1.8*t+2.*a+.8*sin(6.*a+t+3.*wave));
        float veil=.5+.5*cos(9.*wave+2.3*stream+t+field);
        vec3 colour=vec3(.0025,.009,.022)+vec3(.004,.029,.048)*veil;
        colour+=opal*(.038*veil*veil+.11*band(stream,11.)+.16*band(wave-.19,24.));
        colour+=tint*(.065+.085*veil)*band(outer,2.);
        float edge=abs(outer-.065-.032*field);
        colour+=opal*(.45*band(edge,75.)+.20*band(outer,7.));
        colour+=(vec3(.55,.85,1.)+pearl)*(.8*dust(p,t,8.)+.46*dust(p,t*1.7,16.));
        // A second, expanding film opens entirely inside the stable vault.
        float radius=length(p/passage);
        float cut=max(d,(radius-1.52*reveal)*passage.x);
        float live=step(d,0.)*step(cut,0.)*ignition*step(.001,reveal);
        vec2 uv=clipPos.xy/clipPos.w*.5+.5;
        if(${shellOnly ? 'false' : 'live>0.'}){
          vec2 st=(uv-viewRect.xy)/viewRect.zw;
          vec3 farSide=pairedColour(texture2D(view,clamp(st,vec2(.0001),vec2(.9999))).rgb);
          colour=mix(colour,farSide,live);
        }
        float hot=band(cut,1./(.005+aa));
        float gleam=band(cut,22.)*proximity;
        float rim=hot*(1.1+.65*shimmer)+.47*gleam;
        colour+=((vec3(.62,.97,1.)+pearl)*rim+opal*band(cut,8.)*.20)*ignition;
        float trim=min(extent.x-abs(point.x),extent.y-abs(point.y));
        colour+=vec3(.15,.57,.66)*band(trim,92.)*proximity;
        gl_FragColor=vec4(colour,1.);
        #include <colorspace_fragment>
      }`,
  });
}

export function bubble({ view, frame, aperture = frame }) {
  const material = bubbleMaterial(view, frame, aperture);
  const u = material.uniforms, spill = { intensity: 0 };
  return { material, apertureAware: true, spill, bloom: () => spill.intensity,
    update(state, dt, motion) {
      if (motion && state.door > 0) u.time.value += Math.min(dt, .1);
      spill.intensity = .32 * state.ignition;
      u.ignition.value = state.ignition;
      u.reveal.value = state.reveal;
      u.settled.value = state.settled;
    },
  };
}
