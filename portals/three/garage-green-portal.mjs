import {greenPortalState} from './garage-portal-style.mjs';

// Original illustrated energy: ink channels and lime ribbons, rather than a
// colour replacement of the independent Summer liquid-glass material.
export function createGreenPortal(T,view,surroundings,width,height) {
 return new T.ShaderMaterial({name:'Garage · illustrated green portal',toneMapped:false,side:T.FrontSide,
  uniforms:{view:{value:view},surroundings:{value:surroundings},halfSize:{value:new T.Vector2(width/2,height/2)},
   viewRect: { value: new T.Vector4(0, 0, 1, 1) }, localToClip:{value:new T.Matrix4()},time:{value:0},reveal:{value:0},ignition:{value:0},settled:{value:0},proximity:{value:1},charge:{value:0}},
  vertexShader:/* glsl */`
   varying vec2 local;varying vec4 screen;
   void main(){local=position.xy;screen=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=screen;}
  `,
  fragmentShader:/* glsl */`
   uniform sampler2D view,surroundings;uniform vec2 halfSize;uniform mat4 localToClip; uniform vec4 viewRect;
   uniform float time,reveal,ignition,settled,proximity,charge;varying vec2 local;varying vec4 screen;
   vec2 safeUV(vec2 p){return clamp((p-viewRect.xy)/viewRect.zw,vec2(.001),vec2(.999));}
   vec2 project(vec2 p){vec4 c=localToClip*vec4(p,0.,1.);return c.xy/c.w*.5+.5;}
   float ribbon(float x,float width){return 1.-smoothstep(width,width+.12,abs(sin(x)));}
   float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
   vec3 vortexPaint(vec2 p,float phase){
    float radius=length(p),angle=atan(p.y+.000001,p.x+.000001);
    // One rotating illustrated field continues from the lip into every corner.
    // Integer angular frequencies keep the polar seam continuous.
    float spin=angle-phase*.56;
    float sweep=spin*6.-radius*18.+.75*sin(spin*3.+radius*9.);
    float broad=smoothstep(-.35,.15,sin(sweep));
    float broken=.5+.5*sin(spin*11.+radius*13.);
    float wisps=ribbon(spin*13.-radius*36.+.65*sin(sweep),.12);
    vec3 base=mix(vec3(.32,1.10,.035),vec3(.86,1.9,.20),broad);
    float channel=ribbon(sweep+.7,.14)*(.5+.5*broken);
    base=mix(base,vec3(.075,.48,.012),channel*.78);
    float crest=ribbon(sweep-.55,.20)*smoothstep(.15,.65,broken);
    base=mix(base,vec3(1.55,2.6,.62),crest*.85);
    base+=vec3(.30,.48,.10)*wisps*(.25+.75*broken);
    // Sparse rounded flecks orbit with the same field, rather than flashing
    // random pixels. Their positions are stable when ambient motion is paused.
    float ring=floor(radius*8.),sectors=18.+2.*mod(ring,3.);
    float turn=fract((spin+.11*ring)/6.283185+.5);
    float sector=floor(turn*sectors);
    vec2 id=vec2(sector,ring),cell=vec2(fract(turn*sectors),fract(radius*8.));
    vec2 centre=vec2(.25+.5*hash(id+7.),.25+.5*hash(id+19.));
    vec2 delta=(cell-centre)*vec2(6.283185*max(radius,.1)/sectors,1./8.);
    float size=.010+.010*hash(id+41.);
    float distanceToFleck=length(delta*vec2(.8,1.));
    float fleck=(1.-smoothstep(size*.55,size+fwidth(distanceToFleck),distanceToFleck))*step(.76,hash(id+3.));
    return mix(base,vec3(3.3,4.2,2.2),fleck);
   }
   void main(){
    vec2 uv=screen.xy/screen.w*.5+.5;
    vec3 remote=texture2D(view,safeUV(uv)).rgb;
    float growth=.055+.88*reveal;
    // The seed is round in metres before it stretches to a human-sized oval.
    vec2 scale=mix(vec2(halfSize.x),halfSize,smoothstep(0.,.7,reveal));
    vec2 p=local/scale;float r=length(p),a=atan(p.y+.000001,p.x+.000001);
    float edge=growth*(1.+.035*sin(a*5.-time*.9)+.018*sin(a*11.+time*.6)+.009*sin(a*19.-time*.4));
    float d=r-edge,aa=max(fwidth(d),.003),inside=1.-smoothstep(-aa,aa,d);
    float rho=r/max(growth,.02);
    vec3 emerald=vec3(.006,.17,.002),lime=vec3(.30,1.65,.012),yellow=vec3(1.8,2.4,.045);
    vec3 surround=vortexPaint(local/halfSize,time);
    // Keep the original bold portal circle as a separate visual layer over
    // the finer illustrated field that now fills the doorway corners.
    float curl=a*2.-rho*9.5+time*1.6+.6*sin(a*3.+rho*4.-time*.7);
    float broad=ribbon(curl,.48),thread=ribbon(a*5.-rho*19.+time*2.2+sin(curl)*.8,.18);
    float cell=.5+.5*sin(a*7.+sin(rho*14.-time)*1.6+time*.8);
    vec3 paint=mix(emerald,lime,broad*.88+.10*cell);
    paint=mix(paint,yellow,thread*.70);
    paint*=1.-.55*ribbon(curl+.58,.09);
    float rim=1.-smoothstep(.035,.22,abs(d));
    float innerRim=1.-smoothstep(.015,.055,abs(d+.045));
    float outerInk=1.-smoothstep(.004,.019,abs(d-.004));
    float yellowEdge=1.-smoothstep(.006,.024,abs(d+.019+.006*sin(a*13.-time)));
    vec2 bent=local+vec2(cos(a),sin(a))*rim*.008*sin(a*5.-time);
    vec3 window=texture2D(view,safeUV(project(bent))).rgb;
    float clearRadius=mix(0.,.73,smoothstep(.24,1.,reveal));
    float clearCentre=(1.-smoothstep(clearRadius-.10,clearRadius+.04,rho))*smoothstep(.30,.86,reveal);
    vec3 interior=mix(paint,window,clearCentre);
    interior=mix(interior,paint,innerRim*.45);
    // The opaque spinning surround remains behind the original ring; only
    // the central opening reveals the live destination room.
    vec3 colour=mix(surround*(.62+.38*charge),interior,inside*charge);
    colour=mix(colour,emerald*.28,outerInk*charge*proximity);
    colour+=yellow*yellowEdge*charge*proximity*1.15;
    colour+=lime*exp(-pow(d/.04,2.))*charge*proximity*.22;
    // Crossing has no opaque oval or residual rim filling the camera.
    colour=mix(remote,colour,mix(1.,proximity,settled));
    gl_FragColor=vec4(colour,1.);
    #include <colorspace_fragment>
   }
  `});
}

export function createGreenLightCookie(T){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
 const ctx=canvas.getContext('2d'),texture=new T.CanvasTexture(canvas);texture.name='Garage green portal · soft spiral light';
 texture.generateMipmaps=false;texture.minFilter=T.LinearFilter;texture.colorSpace=T.SRGBColorSpace;
 let last=-Infinity;
 function draw(phase){
  if(Math.abs(phase-last)<.035)return;last=phase;
  ctx.fillStyle='#000';ctx.fillRect(0,0,256,256);ctx.save();ctx.translate(128,128);ctx.rotate(phase*.24);
  for(let i=0;i<5;i++)for(const [w,c] of [[28,'#252525'],[11,'#777777'],[3,'#b6b6b6']]){
   ctx.beginPath();for(let j=0;j<=80;j++){const u=j/80,a=u*4.8+i*2.39996,r=12+u*135;const x=Math.cos(a)*r,y=Math.sin(a)*r;j?ctx.lineTo(x,y):ctx.moveTo(x,y);}
   ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke();
  }
  ctx.restore();const fade=ctx.createRadialGradient(128,128,65,128,128,127);fade.addColorStop(0,'rgba(0,0,0,0)');fade.addColorStop(1,'#000');ctx.fillStyle=fade;ctx.fillRect(0,0,256,256);texture.needsUpdate=true;
 }
 draw(0);return {texture,draw};
}

export function createGreenEnergy(T,scene,door,cookie){
 const root=new T.Group();root.name='Garage portal · green light spill';root.position.set(door.x,door.y,door.z);root.rotation.y=door.yaw;scene.add(root);
 const visuals=new T.Group();visuals.name='Garage portal · floating inked energy ribbons';root.add(visuals);
 const shared={phase:{value:0},growth:{value:.055},amount:{value:0},proximity:{value:1},halfSize:{value:new T.Vector2(door.width/2,door.height/2)}};
 const geometry=new T.PlaneGeometry(1,1,112,2),materials=[];
 for(let i=0;i<2;i++){
  const material=new T.ShaderMaterial({name:'Green dimensional ribbon',side:T.DoubleSide,transparent:true,depthWrite:false,toneMapped:false,
   uniforms:{...shared,strand:{value:i}},
   vertexShader:/* glsl */`
    uniform float phase,growth,strand;uniform vec2 halfSize;varying vec2 ribbonUV;
    void main(){ribbonUV=uv;float a=uv.x*6.283185+strand*2.1+phase*(strand<.5?.46:-.32);
     float r=growth*(.93+.035*sin(a*5.-phase)+.019*sin(a*11.+phase))+(uv.y-.5)*.055;
     vec3 p=vec3(vec2(cos(a),sin(a))*halfSize*r,.018+.018*(1.+sin(a*3.+phase+strand)));
     gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}
   `,
   fragmentShader:/* glsl */`
    uniform float phase,amount,proximity,strand;varying vec2 ribbonUV;
    void main(){float v=abs(ribbonUV.y*2.-1.),u=ribbonUV.x;
     float taper=smoothstep(0.,.04,u)*(1.-smoothstep(.80,1.,u));
     float band=.5+.5*sin(u*27.-phase+strand*2.);
     vec3 col=mix(vec3(.035,.42,.004),vec3(.82,2.15,.025),smoothstep(.28,.7,band));
     col=mix(col,vec3(.008,.055,.001),smoothstep(.65,.95,v));
     gl_FragColor=vec4(col,(1.-smoothstep(.9,1.,v))*amount*proximity*taper);
     #include <colorspace_fragment>
    }
   `});materials.push(material);const mesh=new T.Mesh(geometry,material);mesh.frustumCulled=false;mesh.raycast=()=>{};visuals.add(mesh);
 }
 const lights=[];
 // Both receivers are actual scene surfaces: floor and the inside frame/wall.
 for(const [position,target,power,angle] of [
  [[0,-.30,.21],[0,-door.y,1.25],8,.83],
  [[0,.16,.29],[.69,.22,.06],5,.95],
 ]){
  const light=new T.SpotLight(0x9cff26,0,4.3,angle,.80,1.5);light.position.set(...position);light.target.position.set(...target);
  light.map=cookie.texture;light.castShadow=true;light.shadow.mapSize.set(512,512);light.shadow.bias=-.0002;light.shadow.normalBias=.012;light.shadow.camera.near=.05;light.shadow.camera.far=4.5;light.shadow.autoUpdate=false;light.shadow.needsUpdate=false;light.visible=false;
  light.userData.power=power;light.name='Green portal projected spill';root.add(light,light.target);lights.push(light);
 }
 let state={charge:0,growth:.055,amount:0,light:0},phase=0,lastDoor=-1;
 return {visuals,get needsShadowUpdate(){return lights.some(l=>l.visible&&l.shadow.needsUpdate);},
  update(energy,time){state=greenPortalState(energy);phase=time;shared.phase.value=time;shared.growth.value=state.growth;shared.amount.value=state.amount;visuals.visible=state.amount>0;
   for(const light of lights){light.intensity=state.charge*light.userData.power*(.45+.55*energy.ignition);light.visible=state.charge>0;
    light.shadow.needsUpdate=light.visible&&(lastDoor!==energy.door||!light.shadow.map);
   }lastDoor=energy.door;
  },setProximity(p){shared.proximity.value=p;},
  getState(){return {style:'cartoon-green',phase,...state,ribbons:2,projectedLights:lights.map(l=>l.intensity),proximity:shared.proximity.value};},
  dispose(){root.removeFromParent();geometry.dispose();materials.forEach(m=>m.dispose());lights.forEach(l=>{l.shadow.dispose();l.dispose?.();});}
 };
}
