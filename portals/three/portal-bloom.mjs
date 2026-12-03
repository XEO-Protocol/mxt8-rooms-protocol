import * as T from 'three';

// Small HDR bloom pipeline. Only radiance above the threshold contributes;
// the interface remains normal HTML and never participates in this effect.
export function createPortalBloom(renderer){
  const hdr=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:true,samples:Math.min(2,renderer.capabilities.maxSamples)});
  hdr.texture.colorSpace=T.LinearSRGBColorSpace;
  const options={type:T.HalfFloatType,depthBuffer:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter};
  const horizontal=new T.WebGLRenderTarget(1,1,options),vertical=new T.WebGLRenderTarget(1,1,options);
  const scene=new T.Scene(),camera=new T.Camera(),geometry=new T.PlaneGeometry(2,2);
  const vertexShader='varying vec2 uvScreen;void main(){uvScreen=uv;gl_Position=vec4(position.xy,0.,1.);}';
  const blur=new T.ShaderMaterial({depthTest:false,depthWrite:false,toneMapped:false,
    uniforms:{inputTexture:{value:hdr.texture},direction:{value:new T.Vector2()},extract:{value:1}},vertexShader,
    fragmentShader:/* glsl */`
      uniform sampler2D inputTexture;uniform vec2 direction;uniform float extract;varying vec2 uvScreen;
      vec3 sampleLight(vec2 uv){
        vec3 c=texture2D(inputTexture,clamp(uv,vec2(0.),vec2(1.))).rgb;
        float peak=max(c.r,max(c.g,c.b));
        return mix(c,c*max(peak-1.1,0.)/max(peak,.001),extract);
      }
      void main(){
        vec3 c=sampleLight(uvScreen)*.227027;
        c+=(sampleLight(uvScreen+direction*1.384615)+sampleLight(uvScreen-direction*1.384615))*.316216;
        c+=(sampleLight(uvScreen+direction*3.230769)+sampleLight(uvScreen-direction*3.230769))*.070270;
        gl_FragColor=vec4(c,1.);
      }
    `});
  const composite=new T.ShaderMaterial({depthTest:false,depthWrite:false,toneMapped:true,
    uniforms:{image:{value:hdr.texture},glow:{value:vertical.texture},strength:{value:1}},vertexShader,
    fragmentShader:/* glsl */`
      uniform sampler2D image,glow;uniform float strength;varying vec2 uvScreen;
      void main(){
        vec3 color=texture2D(image,uvScreen).rgb+texture2D(glow,uvScreen).rgb*strength;
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `});
  const quad=new T.Mesh(geometry,blur);quad.frustumCulled=false;scene.add(quad);
  const size=new T.Vector2();
  return {
    render(room,view,enabled,strength){
      if(!enabled){renderer.render(room,view);return;}
      renderer.getDrawingBufferSize(size);
      if(hdr.width!==size.x||hdr.height!==size.y){
        hdr.setSize(size.x,size.y);
        const scale=Math.min(.25,512/Math.max(size.x,size.y)),w=Math.max(1,Math.round(size.x*scale)),h=Math.max(1,Math.round(size.y*scale));
        horizontal.setSize(w,h);vertical.setSize(w,h);
      }
      const previous=renderer.getRenderTarget(),xr=renderer.xr.enabled;
      try{
        renderer.xr.enabled=false;renderer.setRenderTarget(hdr);renderer.clear();renderer.render(room,view);
        quad.material=blur;blur.uniforms.inputTexture.value=hdr.texture;blur.uniforms.extract.value=1;blur.uniforms.direction.value.set(.85/horizontal.width,0);
        renderer.setRenderTarget(horizontal);renderer.clear();renderer.render(scene,camera);
        blur.uniforms.inputTexture.value=horizontal.texture;blur.uniforms.extract.value=0;blur.uniforms.direction.value.set(0,1.4/vertical.height);
        renderer.setRenderTarget(vertical);renderer.clear();renderer.render(scene,camera);
        quad.material=composite;composite.uniforms.strength.value=strength;renderer.setRenderTarget(previous);renderer.render(scene,camera);
      }finally{renderer.setRenderTarget(previous);renderer.xr.enabled=xr;}
    },
    dispose(){hdr.dispose();horizontal.dispose();vertical.dispose();blur.dispose();composite.dispose();geometry.dispose();},
  };
}
