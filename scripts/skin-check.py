"""Check the game's packed skinning shader against the Canvas deformation.
WebGL 2 adds a readback stage for this test. The game shader still runs in WebGL 1.
"""
import argparse
import functools
import http.server
import json
import os
import pathlib
import shutil
import threading
from playwright.sync_api import sync_playwright

CHECK = """async () => {
  const {preparePortraits}=await import('/portrait-library.js');
  if(!await preparePortraits())throw Error('Missing portraits');
  const {actorGeometry,actorMovement,articulatePoint,actorMaterial}=await import('/actor-model.js');
  const {packMesh}=await import('/mesh-buffer.js');
  const {shapeMouth}=await import('/expressions.js');
  const {actorJointShader,weightedTag}=await import('/actor-light.js');
  const {skinPalette,order,jointFloats}=await import('/actor-skin.js');
  const {companyCast}=await import('/company-cast.js');
  const {seatedActors}=await import('/vehicle-cabin.js');
  const {motorCatalog}=await import('/motor-catalog.js');
  const {outfits,fitPatterns}=await import('/clothes.js');
  if(!await fitPatterns()||!await fitPatterns('relay'))throw Error('Missing wardrobe library');
  const gl=document.createElement('canvas').getContext('webgl2');
  if(!gl)throw Error('Transform feedback requires WebGL 2');
  const program=gl.createProgram();
  function compile(kind,source){
    const shader=gl.createShader(kind);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);
  }
  compile(gl.VERTEX_SHADER,`#version 300 es
    precision highp float;
    in vec3 aPos,aNorm;
    in float aMat;
    uniform mat4 uJoint[${order.length}];
    out vec3 position,surface;
    out float finish;
    void main(){
      vec3 p=aPos,n=aNorm;
      float material=aMat;
      ${actorJointShader}
      position=p;surface=n;finish=material;gl_Position=vec4(p,1.);
    }`);
  compile(gl.FRAGMENT_SHADER,`#version 300 es
    precision highp float;
    out vec4 colour;
    void main(){colour=vec4(1.);}`);
  gl.transformFeedbackVaryings(program,['position','surface','finish'],gl.INTERLEAVED_ATTRIBS);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const joints=gl.getUniformLocation(program,'uJoint[0]'),palette=new Float32Array(jointFloats);
  const source=gl.createBuffer(),target=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,source);
  function field(name,count,type,normal,offset){
    const i=gl.getAttribLocation(program,name);
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i,count,type,normal,20,offset);
  }
  field('aPos',3,gl.FLOAT,false,0);
  field('aNorm',3,gl.BYTE,true,12);
  field('aMat',1,gl.SHORT,false,18);
  gl.enable(gl.RASTERIZER_DISCARD);
  const club=await import('/shore-team.js');
  if(!await club.loadShoreTeam())throw Error('Missing club library');
  const cast=[
    ...Object.keys(club.team).map(shoreKit=>({shoreKit})),
    ...['Lucia','Jason'].flatMap(lead=>outfits.map(({id:outfit})=>({lead,outfit}))),
    ...Object.keys(companyCast).map(company=>({company})),
    ...['Yvette','Gil','Lin','Andre','Sora','Emil','Paloma','Victor'].map(portrait=>({portrait}))
  ];
  let peak=0,light=0,points=0,draws=0;
  for(const actor of cast)for(const detail of actor.lead?[true]:[true,'mid']){
    for(const [pose,speed,walk] of [
      ['idle',0,0],['walk',1.6,.46],['walk',5.7,1.34],['walk',8,3.65],
      ...(actor.lead?[['steering',0,0]]:[]),
      ['drive',0,0],['ride',0,0],['sit',0,0],['wave',0,0],['talk',0,0],['layup',0,0]
    ]){
      let person={...actor,pose,speed,walk,actionT:.58,sitProgress:1};
      if(pose==='talk'){
        const side=actor.lead==='Jason'?1:-1;
        Object.assign(person,{smile:.79,lipRound:.72,lips:.85,
          eyeContact:{yaw:.92*side,pitch:-.477,distance:1.3},
          acting:{arms:[null,null],tilt:-.094*side,smile:.79}});
      }
      if(pose==='steering'){
        const {name:model,style}=motorCatalog.find(v=>v.shell==='Duval');
        const car={model,style,occupied:true,crewLead:actor.lead,x:0,z:0,a:0};
        person={...seatedActors(car,[0,4,0],{height:0},-.87,0,true)[0],...actor};
        if(!person.rim?.road)throw Error('Missing steering pose');
      }
      const mesh=actorGeometry(person,detail),state=actorMovement(person,1.87,mesh);
      const rotation={matrices:state.matrices};
      const verts=mesh.vertices.filter(v=>v[4]<-32||v[3]===37||v[3]===38||v[3]>=47||pose==='talk'&&v[3]===32);
      if(!verts.length)throw Error('No blended vertices on '+mesh.key);
      const finish=(v,i)=>v[4]<-32?i%5:i%6;
      const raw=[];
      for(const [i,v] of verts.entries()){
        const rigid=actorMaterial(v[3],finish(v,i));
        raw.push(v[0],v[1],v[2],+(i%3===0),+(i%3===1),+(i%3===2),1,1,1,v[4]<-32?weightedTag(v[4],rigid):rigid);
      }
      gl.bufferData(gl.ARRAY_BUFFER,packMesh(raw),gl.STREAM_DRAW);
      gl.uniformMatrix4fv(joints,false,skinPalette(state.matrices,palette,state.expression));
      const values=new Float32Array(verts.length*7);
      gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,target);
      gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER,values.byteLength,gl.STREAM_READ);
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,target);
      gl.beginTransformFeedback(gl.POINTS);
      gl.drawArrays(gl.POINTS,0,verts.length);
      gl.endTransformFeedback();
      gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER,0,values);
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,null);
      if(gl.getError())throw Error('GPU error '+mesh.key);
      for(let i=0;i<verts.length;i++){
        const v=verts[i],p=articulatePoint(v,state);
        const group=finish(v,i);
        const expect=group===5?-30.5:group||v[4]<-32?-27-group:actorMaterial(v[3]);
        if(values[i*7+6]!==expect)throw Error('Material changed at '+mesh.key+' '+i);
        // Each normal starts on the shaped point. A one-metre normal
        // tip is a direction and must not be sampled as another lip.
        const point=(state.expression&&(v[3]===32||v[3]===38)?shapeMouth(v,state.expression):v).slice();
        point[i%3]+=1;
        const tip=articulatePoint(point,rotation);
        for(let k=0;k<3;k++){
          peak=Math.max(peak,Math.abs(p[k]-values[i*7+k]));
          light=Math.max(light,Math.abs(tip[k]-p[k]-values[i*7+3+k]));
        }
      }
      points+=verts.length;draws++;
    }
  }
  if(!(peak<.000005&&light<.000005))throw Error('Divergence in points or normals '+peak+' / '+light);
  return {appearances:cast.length,draws,points,maxComponentMetres:peak,maxNormalComponent:light};
}"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--swiftshader", action="store_true", help="Use software Vulkan even with DISPLAY")
    args = cli.parse_args()
    desktop = bool(os.getenv("DISPLAY")) and not args.swiftshader
    root = pathlib.Path(__file__).resolve().parents[1]
    handler = functools.partial(Quiet, directory=str(root))
    options = ["--use-gl=angle", "--use-angle=gl", "--ignore-gpu-blocklist"] if desktop else ["--enable-unsafe-swiftshader"]
    with http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as pw:
                browser = pw.chromium.launch(executable_path=shutil.which("chromium"), headless=not desktop, args=options)
                page = browser.new_page()
                page.goto(f"http://127.0.0.1:{server.server_port}/README.md")
                print(json.dumps(page.evaluate(CHECK)))
                browser.close()
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
