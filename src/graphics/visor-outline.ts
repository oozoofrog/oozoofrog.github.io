import * as T from "three";
import {paintingScale} from "./painting-frame.mjs";

// A welded edge contributes ink only while one adjacent triangle faces the
// camera and the other faces away. The UV seam is not a silhouette.
export function visorOutline(surface:T.BufferGeometry) {
  const positions=surface.getAttribute("position"), index=surface.getIndex()!;
  const vertices:T.Vector3[]=[], unique=new Map<string,number>(), ids:number[]=[];
  for(let i=0;i<positions.count;i++){
    const p=new T.Vector3().fromBufferAttribute(positions,i);
    const key=[p.x,p.y,p.z].map(x=>Math.round(x*1e6)).join(",");
    let id=unique.get(key);
    if(id===undefined){id=vertices.length;unique.set(key,id);vertices.push(p);}
    ids.push(id);
  }
  const edges=new Map<number,{a:number;b:number;first:T.Vector3;second?:T.Vector3}>();
  const ab=new T.Vector3(),ac=new T.Vector3();
  for(let i=0;i<index.count;i+=3){
    const tri=[ids[index.getX(i)],ids[index.getX(i+1)],ids[index.getX(i+2)]];
    const [a,b,c]=tri.map(id=>vertices[id]);
    const normal=new T.Vector3().crossVectors(ab.subVectors(b,a),ac.subVectors(c,a));
    if(normal.lengthSq()<1e-22)continue;
    normal.normalize();
    for(let j=0;j<3;j++){
      const a=tri[j], b=tri[(j+1)%3], key=Math.min(a,b)*vertices.length+Math.max(a,b);
      const edge=edges.get(key);
      if(edge)edge.second=normal;
      else edges.set(key,{a,b,first:normal});
    }
  }
  const starts:number[]=[], ends:number[]=[], first:number[]=[], second:number[]=[];
  for(const edge of edges.values()){
    if(!edge.second || edge.first.dot(edge.second)>.9999999)continue;
    starts.push(...vertices[edge.a].toArray());ends.push(...vertices[edge.b].toArray());
    first.push(...edge.first.toArray());second.push(...edge.second.toArray());
  }
  const geometry=new T.InstancedBufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute([0,-7,0,1,-7,0,0,13,0,1,13,0],3));
  geometry.setIndex([0,1,2,2,1,3]);
  for(const [name,values] of Object.entries({edgeStart:starts,edgeEnd:ends,firstNormal:first,secondNormal:second})){
    geometry.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(values),3));
  }
  geometry.instanceCount=starts.length/3;
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{brushUnit:{value:paintingScale},pigment:{value:new T.Color(0x181410)}},
    vertexShader:`
      attribute vec3 edgeStart,edgeEnd,firstNormal,secondNormal;
      uniform float brushUnit;
      varying vec3 grainPoint;
      varying float strokeOffset;
      void main(){
        vec4 a=modelViewMatrix*vec4(edgeStart,1.),b=modelViewMatrix*vec4(edgeEnd,1.);
        vec3 sight=isOrthographic?vec3(0.,0.,1.):-(a.xyz+b.xyz);
        bool front=dot(normalMatrix*firstNormal,sight)>0.;
        if(front==(dot(normalMatrix*secondNormal,sight)>0.) || max(a.z,b.z)>=0.){
          gl_Position=vec4(2.,2.,0.,1.);return;
        }
        vec4 p=projectionMatrix*a,q=projectionMatrix*b;
        vec2 scale=vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
        vec2 segment=(q.xy/q.w-p.xy/p.w)/scale;
        vec2 along=segment/max(length(segment),1.e-7);
        vec2 inward=vec2(-along.y,along.x)*(front?1.:-1.);
        grainPoint=mix(edgeStart,edgeEnd,position.x);
        strokeOffset=position.y;
        gl_Position=mix(p,q,position.x);
        gl_Position.xy+=scale*brushUnit*(strokeOffset*inward+1.15*(2.*position.x-1.)*along);
      }`,
    fragmentShader:`
      uniform vec3 pigment;
      varying vec3 grainPoint;
      varying float strokeOffset;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      void main(){
        vec3 p=grainPoint;
        float drag=sin(dot(p,vec3(19.,27.,-15.)))+.52*sin(dot(p,vec3(63.,-49.,57.)));
        float tooth=sin(dot(p,vec3(167.,113.,-103.))+strokeOffset*.95)*.55
          +sin(dot(p,vec3(311.,-227.,193.))-strokeOffset*1.4)*.45;
        float paper=.65+.35*hash(floor(p.xy*190.+strokeOffset*.7));
        float aa=clamp(fwidth(strokeOffset)*.55,.22,1.3);
        // Primary hand-inked nib stroke with dry-brush paper tooth along its edge
        float mainCenter=.45+.62*drag;
        float mainWidth=2.05+.78*drag+.46*tooth;
        float mainLine=1.-smoothstep(mainWidth-aa,mainWidth+aa,abs(strokeOffset-mainCenter));
        // Secondary inner sketch pass (double-line glass rim seen in original)
        float innerCenter=5.6+1.45*drag+.40*sin(dot(p,vec3(41.,53.,-29.)));
        float innerWidth=.95+.38*drag+.28*tooth;
        float innerLoad=smoothstep(-.45,.65,sin(dot(p,vec3(13.,-19.,11.)))+.35*drag);
        float innerLine=(1.-smoothstep(innerWidth-aa,innerWidth+aa,abs(strokeOffset-innerCenter)))*innerLoad;
        // Occasional fine outer sketch pass
        float outerCenter=-3.35-.95*drag;
        float outerLoad=smoothstep(.05,.95,sin(dot(p,vec3(-23.,17.,29.)))+.30*tooth);
        float outerLine=(1.-smoothstep(.65-aa,.65+aa,abs(strokeOffset-outerCenter)))*outerLoad;
        float dry=smoothstep(-.85,.45,drag*.55+tooth*.45);
        float ink=max(
          mainLine*(.62+.38*dry)*(.78+.22*paper),
          max(innerLine*.86*(.72+.28*paper),outerLine*.74*paper)
        );
        if(ink<.04)discard;
        gl_FragColor=vec4(pigment,clamp(ink,0.,.96));
        #include <colorspace_fragment>
      }`,
  });
  const mesh=new T.Mesh(geometry,material);
  mesh.name="Visor silhouette";mesh.userData.glass=true;
  mesh.renderOrder=4;mesh.frustumCulled=false;
  return mesh;
}
