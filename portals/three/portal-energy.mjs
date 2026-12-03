import * as T from 'three';

// A real light cookie: PBR surfaces receive it through Three's spotlight
// shading and shadow maps, rather than a transparent decal over the scene.
function lightCookie() {
  const canvas=document.createElement('canvas');canvas.width=canvas.height=matchMedia('(max-width:760px)').matches?256:512;
  const ctx=canvas.getContext('2d'),texture=new T.CanvasTexture(canvas);
  ctx.scale(canvas.width/256,canvas.height/256);
  texture.name='Ion cyclone animated caustics';texture.colorSpace=T.SRGBColorSpace;
  texture.generateMipmaps=false;texture.minFilter=T.LinearFilter;
  let last=-Infinity;
  function draw(phase){
    if(Math.abs(phase-last)<.025)return;last=phase;
    ctx.globalCompositeOperation='source-over';ctx.fillStyle='#000000';ctx.fillRect(0,0,256,256);
    ctx.save();ctx.translate(128,128);ctx.rotate(phase*.37);
    ctx.globalCompositeOperation='lighter';
    for(let ribbon=0;ribbon<7;ribbon++){
      for(const [width,colour] of [[13,'rgba(0,105,190,.16)'],[4.3,'rgba(40,210,255,.62)'],[1.1,'rgba(220,255,255,.8)']]){
        ctx.beginPath();
        for(let j=0;j<=105;j++){
          const t=j/105,angle=t*Math.PI*1.7+ribbon*2.39996+phase*.25;
          const radius=18+t*175+Math.sin(angle*3+phase*.43+ribbon)*13;
          const x=Math.cos(angle)*radius,y=Math.sin(angle)*radius*.82;
          j?ctx.lineTo(x,y):ctx.moveTo(x,y);
        }
        ctx.lineWidth=width;ctx.strokeStyle=colour;ctx.stroke();
      }
    }
    ctx.restore();
    // Black feathering stops the rectangular texture boundary appearing.
    const fade=ctx.createRadialGradient(128,128,65,128,128,133);
    fade.addColorStop(0,'rgba(0,0,0,0)');fade.addColorStop(1,'rgba(0,0,0,1)');
    ctx.globalCompositeOperation='source-over';ctx.fillStyle=fade;ctx.fillRect(0,0,256,256);
    texture.needsUpdate=true;
  }
  draw(0);return {texture,draw};
}

function ribbonGeometry(){
  const vertices=[],uv=[],indices=[],segments=128,cross=8;
  for(let i=0;i<=segments;i++)for(let j=0;j<=cross;j++){
    vertices.push(i/segments,j/cross,0);uv.push(i/segments,j/cross);
    if(i<segments&&j<cross){const a=i*(cross+1)+j,b=a+cross+1;indices.push(a,b,a+1,b,b+1,a+1);}
  }
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geometry.setIndex(indices);return geometry;
}

export function createPortalEnergy(scene,door,cookie){
  const root=new T.Group();root.name='Ion cyclone light and ribbons';root.position.set(door.x,door.y,door.z);root.rotation.y=door.yaw;scene.add(root);
  const visuals=new T.Group();visuals.name='Ion cyclone visual layers';root.add(visuals);
  const shared={phase:{value:0},reveal:{value:0},amount:{value:0},proximity:{value:1},halfSize:{value:new T.Vector2(door.width/2,door.height/2)}};
  const geometry=ribbonGeometry(),materials=[];
  for(let i=0;i<5;i++){
    const material=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false,
      uniforms:{...shared,offset:{value:i*Math.PI*2/5},strand:{value:i}},
      vertexShader:/* glsl */`
        uniform float phase,reveal,offset,strand;uniform vec2 halfSize;
        varying vec2 ribbonUV;varying vec3 world;
        void main(){
          ribbonUV=uv;
          float u=position.x,v=position.y*2.-1.;
          float a=u*5.4+offset+phase*(mod(strand,2.)<.5?.8:-.46);
          float sweep=sin(u*3.14159);
          float rho=mix(.12+.85*u,.78+.15*u+.025*sin(a*3.-phase),reveal);
          float width=(.012+.060*sweep*sweep)*(.85+.15*reveal);
          float r=rho+v*width;
          vec2 direction=vec2(cos(a),sin(a));
          // Rounder during ignition, rounded-rectangular after opening so the
          // centre remains walkable and the strands sit inside the timber.
          direction=sign(direction)*pow(abs(direction),vec2(mix(1.,.56,reveal)));
          vec3 p=vec3(direction*halfSize*.97*r,.035+.055*sin(a*2.+phase+strand)+.035*(1.-v*v));
          p.z=max(.006,p.z);
          world=(modelMatrix*vec4(p,1.)).xyz;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }
      `,
      fragmentShader:/* glsl */`
        uniform float phase,amount,proximity,strand;
        varying vec2 ribbonUV;varying vec3 world;
        void main(){
          float v=ribbonUV.y*2.-1.,u=ribbonUV.x;
          vec3 normal=normalize(cross(dFdx(world),dFdy(world)));
          vec3 eye=normalize(cameraPosition-world);
          float fresnel=pow(1.-abs(dot(normal,eye)),2.);
          float veins=pow(.5+.5*sin(u*140.+sin(u*37.-phase*2.)*3.+v*7.+phase*2.),16.);
          float edge=pow(abs(v),9.);
          float silver=pow(.5+.5*sin(v*4.5+u*18.+phase*.9+strand),5.);
          vec3 col=mix(vec3(.008,.12,.25),vec3(.78,.92,.96),silver);
          col+=vec3(.78,.95,1.)*(edge*2.8+fresnel*1.5);
          col+=vec3(.05,.65,1.)*veins*2.4;
          col*=2.3;
          float ends=smoothstep(0.,.07,u)*(1.-smoothstep(.91,1.,u));
          float alpha=(.45+silver*.35+edge*.2)*ends*amount*proximity;
          gl_FragColor=vec4(col,alpha);
          #include <colorspace_fragment>
        }
      `});
    const mesh=new T.Mesh(geometry,material);mesh.name='Flowing silver ribbon';mesh.frustumCulled=false;mesh.raycast=()=>{};visuals.add(mesh);materials.push(material);
  }
  const count=100,positions=new Float32Array(count*3),sizes=new Float32Array(count);
  for(let i=0;i<count;i++)sizes[i]=i%7===0?3.8:1.6;
  const particlesGeometry=new T.BufferGeometry();particlesGeometry.setAttribute('position',new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage));particlesGeometry.setAttribute('size',new T.BufferAttribute(sizes,1));
  const particlesMaterial=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,uniforms:shared,
    vertexShader:'attribute float size;uniform float amount,proximity;varying float alpha;void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=clamp(size*2.8/max(.6,-p.z),1.,12.);alpha=amount*proximity;}',
    fragmentShader:'varying float alpha;void main(){float d=length(gl_PointCoord-.5)*2.;float a=exp(-d*d*5.)*(1.-smoothstep(.55,1.,d));gl_FragColor=vec4(.25,.8,1.,a*alpha);\n#include <colorspace_fragment>\n}'});
  const particles=new T.Points(particlesGeometry,particlesMaterial);particles.name='Charged spiral droplets';particles.frustumCulled=false;particles.raycast=()=>{};visuals.add(particles);
  const arcCount=5,arcSteps=24,arcPositions=new Float32Array(arcCount*arcSteps*6);
  const arcGeometry=new T.BufferGeometry();arcGeometry.setAttribute('position',new T.BufferAttribute(arcPositions,3).setUsage(T.DynamicDrawUsage));
  const arcMaterial=new T.LineBasicMaterial({color:0x65dfff,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});
  const arcs=new T.LineSegments(arcGeometry,arcMaterial);arcs.name='Electrical bridges between liquid strands';arcs.frustumCulled=false;arcs.raycast=()=>{};visuals.add(arcs);
  // Three patterned projectors illuminate the floor, plaster and leaf; a fourth washes the frame white.
  // Target and light share the doorway frame, so differently rotated rooms work.
  const spots=[
    {position:[0,-.12,.35],target:[0,-door.y+.04,1.45],power:90,angle:1.08},
    {position:[0,.22,.40],target:[-1.25,.05,-.02],power:34,angle:1.0},
    {position:[-.15,.10,.38],target:[.72,.03,.67],power:20,angle:1.06},
    {position:[0,.08,.56],target:[0,0,0],power:48,angle:1.30,penumbra:.12,distance:2.1,white:true},
  ].map((spec,i)=>{
    const light=new T.SpotLight(spec.white?0xf5fbff:0xb9f4ff,0,spec.distance??4.2,spec.angle,spec.penumbra??.65,2);light.name=['Portal floor caustics','Portal wall caustics','Portal door caustics','White portal spill onto timber frame'][i];
    light.position.set(...spec.position);light.target.position.set(...spec.target);light.map=spec.white?null:cookie.texture;light.castShadow=true;
    light.shadow.mapSize.set(512,512);light.shadow.camera.near=.035;light.shadow.camera.far=4.2;light.shadow.bias=-.00015;light.shadow.normalBias=.006;light.shadow.radius=1.4;light.shadow.autoUpdate=false;light.shadow.needsUpdate=true;
    root.add(light,light.target);return {light,power:spec.power};
  });
  const lintelLight=new T.PointLight(0xf6fbff,0,1.2,2);lintelLight.name='White glancing light across the wooden lintel';lintelLight.position.set(0,.92,.22);root.add(lintelLight);
  let lastDoor=-1,lastShadowPhase=-1;
  function update(state,phase){
    shared.phase.value=phase;shared.reveal.value=state.reveal;shared.amount.value=state.amount;
    lintelLight.intensity=state.power*2.6+state.white*3;
    visuals.visible=state.amount>0;
    const dirty=lastDoor!==state.door||Math.abs(phase-lastShadowPhase)>.28;
    if(dirty){lastDoor=state.door;lastShadowPhase=phase;}
    for(const {light,power} of spots){const intensity=light.map?state.power:state.power+state.white;light.intensity=intensity*power*(.92+.08*Math.sin(phase*1.7));if(dirty&&intensity>0)light.shadow.needsUpdate=true;}
    for(let i=0;i<count;i++){
      const u=((i*.618034+phase*.055)%1),a=i*2.39996+phase*(i%2?.65:-.43)+u*7;
      const rho=T.MathUtils.lerp(.18+.82*u,.88+.07*Math.sin(u*Math.PI),state.reveal);
      const exponent=T.MathUtils.lerp(1,.56,state.reveal),x=Math.cos(a),y=Math.sin(a);
      positions[i*3]=Math.sign(x)*Math.pow(Math.abs(x),exponent)*door.width*.47*rho;
      positions[i*3+1]=Math.sign(y)*Math.pow(Math.abs(y),exponent)*door.height*.47*rho;
      positions[i*3+2]=.07+.08*Math.sin(a*2+i);
    }
    particlesGeometry.attributes.position.needsUpdate=true;
    for(let arc=0;arc<arcCount;arc++)for(let segment=0;segment<arcSteps;segment++)for(let end=0;end<2;end++){
      const t=(segment+end)/arcSteps,a=arc*1.2566+t*.9+phase*(arc%2?.8:-.46);
      const zig=Math.sin(t*73.+arc*7.+phase*5.)*.016+Math.sin(t*137.+phase*2.)*.008;
      const rho=T.MathUtils.lerp(.28+.66*t,.85+.07*Math.sin(t*Math.PI),state.reveal)+zig;
      const exponent=T.MathUtils.lerp(1,.56,state.reveal),x=Math.cos(a),y=Math.sin(a),j=(arc*arcSteps+segment)*6+end*3;
      arcPositions[j]=Math.sign(x)*Math.pow(Math.abs(x),exponent)*door.width*.47*rho;
      arcPositions[j+1]=Math.sign(y)*Math.pow(Math.abs(y),exponent)*door.height*.47*rho;
      arcPositions[j+2]=.10+zig;
    }
    arcGeometry.attributes.position.needsUpdate=true;arcMaterial.opacity=state.amount*(.55+.25*Math.sin(phase*1.7));
  }
  return {visuals,update,setProximity(value){shared.proximity.value=value;arcs.visible=value>.3;},
    get needsShadowUpdate(){return spots.some(({light})=>light.shadow.needsUpdate);},
    getState(){return {phase:shared.phase.value,amount:shared.amount.value,projectors:spots.map(({light})=>({intensity:light.intensity,shadow:!!light.shadow.map}))};},
    dispose(){root.removeFromParent();geometry.dispose();materials.forEach(m=>m.dispose());particlesGeometry.dispose();particlesMaterial.dispose();arcGeometry.dispose();arcMaterial.dispose();spots.forEach(({light})=>light.shadow.dispose());}};
}

export const createPortalLightCookie=lightCookie;
