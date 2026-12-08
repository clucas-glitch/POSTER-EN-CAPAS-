import * as THREE from 'three';
import './styles.css';

const $ = id => document.getElementById(id);
const PAPER = '#f2e2bc', INK = '#0a0f24', ACCENT = '#ffb21c';

const renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene();
scene.fog = new THREE.Fog('#0a1a3f1', 12, 42);
const camera = new THREE.PerspectiveCamera(40, 1, .1, 100);

// Texturas originales dibujadas en canvas: puertas con trama de puntos
function texture(kind){
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = kind % 3 === 2 ? ACCENT : PAPER; g.fillRect(0,0,256,256);
  g.fillStyle = INK;
  for(let y=4;y<256;y+=11) for(let x=4;x<256;x+=11){
    const r = Math.hypot(x-128,y-128)/48;
    g.beginPath(); g.arc(x,y,Math.min(r,4.6),0,7); g.fill();
  }
  // arcos concéntricos, como pasillos que se alejan
  for(let i=0;i<4;i++){
    const w = 144 - i*36, top = 40 + i*30, bottom = 224 - i*14;
    g.fillStyle = i % 2 ? (kind % 2 ? ACCENT : PAPER) : INK;
    g.beginPath();
    g.moveTo(128-w/2,bottom); g.lineTo(128-w/2,top+w/2);
    g.arc(128,top+w/2,w/2,Math.PI,0); g.lineTo(128+w/2,bottom); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
const textures = [0,1,2,3,4,5].map(texture);

// Cubo 3x3x3: cada pieza es una caja oscura con calcomanías
const cube = new THREE.Group(); scene.add(cube);
const cubies = [];
const box = new THREE.BoxGeometry(.98,.98,.98);
const sticker = new THREE.PlaneGeometry(.88,.88);
const dark = new THREE.MeshBasicMaterial({ color: INK });
const mats = textures.map(map => new THREE.MeshBasicMaterial({ map }));
// eje, lado, rotX, rotY
const faces = [
  ['z',1,0,0], ['z',-1,0,Math.PI], ['x',1,0,Math.PI/2],
  ['x',-1,0,-Math.PI/2], ['y',1,-Math.PI/2,0], ['y',-1,Math.PI/2,0]
];
for(let x=-1;x<=1;x++) for(let y=-1;y<=1;y++) for(let z=-1;z<=1;z++){
  if(!x && !y && !z) continue;
  const g = new THREE.Group(), pos = {x,y,z};
  g.add(new THREE.Mesh(box, dark));
  faces.forEach(([axis,side,rx,ry],n) => {
    if(pos[axis] !== side) return;
    const m = new THREE.Mesh(sticker, mats[(n+x+y+z+6) % 6]);
    m.rotation.set(rx,ry,0);
    m.position[axis] = side*.495;
    g.add(m);
  });
  cube.add(g); cubies.push({g,x,y,z});
}

// Profundidad: marcos que avanzan y partículas
const square = new THREE.BufferGeometry().setFromPoints(
  [[-4,-4],[4,-4],[4,4],[-4,4]].map(([x,y]) => new THREE.Vector3(x,y,0)));
const rings = Array.from({length:12},() => {
  const r = new THREE.LineLoop(square,
    new THREE.LineBasicMaterial({ color: PAPER, transparent: true, opacity: .3 }));
  scene.add(r); return r;
});
const points = new Float32Array(600*3).map((_,i) =>
  (Math.random()-.5) * (i%3 === 2 ? 40 : 22));
const dustGeo = new THREE.BufferGeometry();
dustGeo.setAttribute('position', new THREE.BufferAttribute(points,3));
const dust = new THREE.Points(dustGeo,
  new THREE.PointsMaterial({ color: ACCENT, size: .09 }));
scene.add(dust);
// Imagen del ojo dentro del cubo
const eyeMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 });
const eye = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), eyeMat);
eye.position.z = -2;
eye.visible = false;
scene.add(eye);

new THREE.TextureLoader().load('ojos.jpg.jpg', t => {
  t.colorSpace = THREE.SRGBColorSpace;
  eyeMat.map = t;
  eyeMat.needsUpdate = true;
  eye.userData.ratio = t.image.width / t.image.height;
  eye.visible = true;
});

const clamp = v => Math.max(0,Math.min(1,v));
const ease = t => t*t*(3-2*t);
const range = (p,a,b) => ease(clamp((p-a)/(b-a)));
const fade = (p,a,b) => clamp(Math.min((p-a)/.05+1, (b-p)/.05+1));

let target = 0, p = 0, mx = 0, my = 0, sx = 0, sy = 0;
const read = () => target = clamp(scrollY / (document.documentElement.scrollHeight - innerHeight || 1));
addEventListener('scroll',read,{passive:true});
addEventListener('pointermove',e => { mx = e.clientX/innerWidth-.5; my = e.clientY/innerHeight-.5; });
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

function resize(){
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth/innerHeight;
  camera.updateProjectionMatrix();
  read();
}
addEventListener('resize', resize);

function frame(){
  p += (target-p) * (calm ? 1 : .08);
  sx += (mx-sx)*.06; sy += (my-sy)*.06;

  // La cámara avanza de verdad hacia el centro del cubo
  const fit = Math.max(1, .85/camera.aspect);
  const dist = (13 - range(p,.05,.65)*4) * fit * (1-range(p,.7,1)) + range(p,.7,1)*.2;
  camera.position.set(sx*1.5*(1-p), -sy*1.5*(1-p), dist);
  camera.lookAt(0, (1-range(p,0,.2))*.8, 0);

  const turn = range(p,0,.82);
  cube.rotation.set((24 - 24*turn)*Math.PI/180 + sy*.3,
                    (35 + 685*turn)*Math.PI/180 + sx*.4, 0);

  const twist = range(p,.2,.45)*Math.PI*2;
  const gap = 1 + range(p,.72,1)*1.7;
  const up = new THREE.Vector3(0,1,0);
  cubies.forEach(({g,x,y,z}) => {
    g.position.set(x*gap, y*gap, z*gap).applyAxisAngle(up, y*twist);
    g.rotation.y = y*twist;
  });

  rings.forEach((r,i) => {
    const d = (i/rings.length + p*2.5) % 1;
    r.position.z = -36 + d*40;
    r.rotation.z = i*.18 + p*3;
    r.material.opacity = Math.sin(d*Math.PI)*.4;
  });
  dust.position.z = p*8;
  dust.rotation.z = p*.8;

  [['t1',0,.1],['t2',.25,.45],['t3',.58,.72],['t4',.94,1]].forEach(([id,a,b]) =>
    $(id).style.opacity = fade(p,a,b));
  $('bar').style.transform = `scaleX(${p})`;
   const ratio = eye.userData.ratio || 1;
  const width = Math.min(1.8, 1.5 * camera.aspect); // tamaño del ojo
  eye.scale.set(width, width / ratio, 1);
  eyeMat.opacity = range(p, .75, .95); 
  renderer.render(scene, camera);
}
resize();
renderer.setAnimationLoop(frame);
