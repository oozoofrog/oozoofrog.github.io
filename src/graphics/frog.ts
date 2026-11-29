import * as T from "three";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {visorOutline} from "./visor-outline";

function applyDryBrushInk(material:T.Material) {
  const mat=material as T.MeshBasicMaterial;
  mat.transparent=true;
  mat.depthWrite=false;
  mat.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader
      .replace("#include <common>","#include <common>\nvarying vec3 vInkPos;\nvarying vec3 vInkViewNormal;")
      .replace("#include <begin_vertex>",`#include <begin_vertex>
        vInkPos=position;
        #ifdef USE_SKINNING
          vInkViewNormal=normalize(transformedNormal);
        #else
          vInkViewNormal=normalize(normalMatrix*normal);
        #endif`);
    shader.fragmentShader=shader.fragmentShader
      .replace("#include <common>",`#include <common>
        varying vec3 vInkPos;
        varying vec3 vInkViewNormal;
        float inkHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}`)
      .replace("#include <opaque_fragment>",`
        // Break up solid CG ink hulls with paper tooth and dry-brush pressure.
        vec3 p=vInkPos;
        float drag=sin(dot(p,vec3(37.,53.,-29.)))*.55+sin(dot(p,vec3(97.,-71.,83.)))*.45;
        float tooth=sin(dot(p,vec3(211.,163.,-139.)))*.5+sin(dot(p,vec3(389.,-277.,241.)))*.5;
        float paper=inkHash(floor(gl_FragCoord.xy*.85));
        float edge=1.-smoothstep(.04,.58,abs(vInkViewNormal.z));
        float dry=smoothstep(-.65,.55,drag*.55+tooth*.30+(paper-.5)*.45);
        float alpha=clamp((.58+.38*dry)*(.76+.24*paper)*(1.-.38*edge*(1.-dry)),0.,.95);
        if(alpha<.12)discard;
        gl_FragColor=vec4(outgoingLight,alpha);`);
  };
  mat.customProgramCacheKey=()=>"dry-brush-ink-v1";
  mat.needsUpdate=true;
}

export async function loadAstronaut() {
  const {scene}=await new GLTFLoader().loadAsync("/assets/models/astronaut-frog.glb");
  const patchedInk=new Set<T.Material>();
  scene.traverse(part=>{
    if(!(part instanceof T.Mesh))return;
    const map=part.material.map;
    if(map)map.anisotropy=8;
    const glass=part.material.name==="Pressure glass";
    const ink=part.material.name==="Olive ink" || part.material.name==="Suit silhouette ink";
    part.userData.glass=glass;
    part.castShadow=part.receiveShadow=!glass && !ink;
    if(ink && !patchedInk.has(part.material)){
      patchedInk.add(part.material);
      applyDryBrushInk(part.material);
    }
    if(glass){
      part.material.depthWrite=false;
      part.add(visorOutline(part.geometry));
      part.renderOrder=3;
    }
  });
  return scene;
}
