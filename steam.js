import {vehicleDamageProfile,panelDepth,impactFocus} from './bodywork.js';
// Coolant escapes from the damaged radiator. The lower wisps stay in the nose
// and the older ones rise above the roof or trail behind a moving vehicle.
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const tau = Math.PI * 2;
export function visitRadiatorSteam(cars, time, eye, visit, heightAt) {
  for (const car of cars || []) {
    if ((car.crush?.[0]||0) <= .45 || ['boat', 'plane', 'seaplane'].includes(car.style)) continue;
    if ((car.x-eye[0])**2 + (car.z-eye[2])**2 > 55**2) continue;
    const profile=vehicleDamageProfile(car);
    const radiator=Math.max(panelDepth(profile,0,-.4),panelDepth(profile,0,0),panelDepth(profile,0,.4));
    const heat=clamp((radiator-.45)/.4,0,1);
    if(!heat)continue;
    const sourceX=-.16+.58*impactFocus(profile,0);
    const baseY=(heightAt?.(car.x,car.z)||0)+(car.y||0);
    const phase = ((car.id || 0) * .173) % 1;
    const sin = Math.sin(car.a || 0), cos = Math.cos(car.a || 0);
    const wind = clamp(car.speed || 0, -5, 16);
    const truck = car.style === 'van' || car.style === 'suv';
    for (let i=0; i<10; i++) {
      const age = ((time || 0)*.69 + phase + i/10) % 1;
      const twist = tau*(age*1.12 + phase + (i%3)*.21);
      const side = sourceX + age*(.46 + .30*Math.sin(twist));
      const forward = 1.72 - .38*age - wind*age*age*.55;
      const x = car.x + side*cos + forward*sin;
      const y = baseY + (truck ? 1.05 : .85) + age*(1.65 + .78*heat);
      const z = car.z + side*sin - forward*cos;
      const radius = .105 + age*(.33 + .26*heat);
      const opacity = (.10 + .21*heat)*Math.sin(Math.PI*age)*heat;
      visit(x,y,z,radius,opacity);
    }
  }
}

export function createSteamRenderer(gl) {
  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const message = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error(message);
    }
    return shader;
  }
  const vs = compile(gl.VERTEX_SHADER, `
    attribute vec3 aPoint, aPuff;
    uniform mat4 uView;
    varying mediump vec3 vPuff;
    void main() { gl_Position = uView * vec4(aPoint,1.); vPuff = aPuff; }`);
  const fs = compile(gl.FRAGMENT_SHADER, `
    precision mediump float;
    varying mediump vec3 vPuff;
    void main() {
      float r = dot(vPuff.xy,vPuff.xy);
      float alpha = (1.-smoothstep(.0,1.,r))*vPuff.z;
      gl_FragColor = vec4(.84,.87,.86,alpha);
    }`);
  const program = gl.createProgram();
  gl.attachShader(program,vs); gl.attachShader(program,fs); gl.linkProgram(program);
  gl.deleteShader(vs); gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const message = gl.getProgramInfoLog(program);
    gl.deleteProgram(program);
    throw new Error(message);
  }
  const viewUniform = gl.getUniformLocation(program,'uView');
  const pointAttrib = gl.getAttribLocation(program,'aPoint');
  const puffAttrib = gl.getAttribLocation(program,'aPuff');
  const buffer = gl.createBuffer();
  const corners = [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]];
  let vertices = new Float32Array(6*6*30);

  // This translucent pass runs last. Every scene pass selects its own program
  // and binds its vertex streams again at the start of the next frame.
  function draw(cars,time,view,right,up,eye,heightAt) {
    let count = 0;
    visitRadiatorSteam(cars,time,eye,(x,y,z,r,opacity) => {
      if (count + 36 > vertices.length) {
        const larger = new Float32Array(vertices.length*2);
        larger.set(vertices); vertices = larger;
      }
      for (const [u,v] of corners) {
        for (let i=0;i<3;i++) {
          const center = i===0 ? x : i===1 ? y : z;
          vertices[count++] = center + (right[i]*u + up[i]*v)*r;
        }
        vertices[count++] = u; vertices[count++] = v; vertices[count++] = opacity;
      }
    },heightAt);
    if (!count) return;
    gl.useProgram(program); gl.uniformMatrix4fv(viewUniform,false,view);
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,vertices.subarray(0,count),gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(pointAttrib); gl.enableVertexAttribArray(puffAttrib);
    gl.vertexAttribPointer(pointAttrib,3,gl.FLOAT,false,24,0);
    gl.vertexAttribPointer(puffAttrib,3,gl.FLOAT,false,24,12);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(false);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.TRIANGLES,0,count/6);
    gl.disable(gl.BLEND); gl.depthMask(true);
    gl.disableVertexAttribArray(pointAttrib); gl.disableVertexAttribArray(puffAttrib);
  }
  return {draw, dispose(){gl.deleteBuffer(buffer); gl.deleteProgram(program);}};
}
