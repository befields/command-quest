// A small GLB reader for the one model the game carries (the Operator). It reads bytes that are
// already in the page, so it never fetches anything: three's GLTFLoader pulls in FileLoader and
// ImageBitmapLoader, which use fetch and would trip the build's network guard.
// Supports what the hero needs: node tree (TRS or matrix), one or more meshes with indexed
// triangle primitives, a skin, base-color textures embedded as JPEG/PNG bufferViews.
import * as THREE from 'three';

interface GltfJson {
  scene?: number;
  scenes: { nodes: number[] }[];
  nodes: { name?: string; children?: number[]; mesh?: number; skin?: number; matrix?: number[]; translation?: number[]; rotation?: number[]; scale?: number[] }[];
  meshes: { primitives: { attributes: Record<string, number>; indices?: number; material?: number; mode?: number }[] }[];
  materials?: { doubleSided?: boolean; pbrMetallicRoughness?: { baseColorFactor?: number[]; baseColorTexture?: { index: number }; metallicFactor?: number; roughnessFactor?: number } }[];
  textures?: { source: number }[];
  images?: { bufferView: number; mimeType: string }[];
  skins?: { joints: number[]; inverseBindMatrices?: number }[];
  accessors: { bufferView?: number; byteOffset?: number; componentType: number; count: number; type: string; normalized?: boolean }[];
  bufferViews: { byteOffset?: number; byteLength: number; byteStride?: number }[];
}

const COMPONENTS: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const ARRAYS: Record<number, { new (b: ArrayBuffer): ArrayLike<number> & { BYTES_PER_ELEMENT: number } }> = {
  5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array,
};

export function decodeBase64(s: string): ArrayBuffer {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
}

export interface GlbScene {
  root: THREE.Group;
  meshes: THREE.Mesh[];
  bones: Map<string, THREE.Bone>;
  /** Resolves once every embedded texture is decoded and on its material. */
  ready: Promise<void>;
}

export function parseGlb(buf: ArrayBuffer): GlbScene {
  const dv = new DataView(buf);
  if (dv.getUint32(0, true) !== 0x46546c67) throw new Error('not a GLB');
  let json: GltfJson | null = null;
  let bin: ArrayBuffer | null = null;
  for (let off = 12; off < dv.byteLength;) {
    const len = dv.getUint32(off, true), type = dv.getUint32(off + 4, true);
    const body = buf.slice(off + 8, off + 8 + len);
    if (type === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(body));
    else if (type === 0x004e4942) bin = body;
    off += 8 + len;
  }
  if (!json || !bin) throw new Error('GLB without JSON or BIN chunk');
  const g = json, data = bin;

  const view = (i: number) => {
    const v = g.bufferViews[i];
    return data.slice(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength);
  };
  const accessor = (i: number) => {
    const a = g.accessors[i];
    const n = COMPONENTS[a.type], Arr = ARRAYS[a.componentType];
    const v = g.bufferViews[a.bufferView ?? 0];
    const start = (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
    const elem = n * Arr.prototype.BYTES_PER_ELEMENT;
    if (v.byteStride && v.byteStride !== elem) {
      // interleaved: copy out element by element
      const out = new (Arr as unknown as { new (n: number): { [k: number]: number; length: number } })(a.count * n);
      const src = new DataView(data, start);
      const size = Arr.prototype.BYTES_PER_ELEMENT;
      const get = (o: number) => size === 4 ? (a.componentType === 5126 ? src.getFloat32(o, true) : src.getUint32(o, true))
        : size === 2 ? src.getUint16(o, true) : src.getUint8(o);
      for (let e = 0; e < a.count; e++) for (let c = 0; c < n; c++) out[e * n + c] = get(e * v.byteStride + c * size);
      return { array: out as unknown as ArrayLike<number>, n, normalized: !!a.normalized };
    }
    return { array: new Arr(data.slice(start, start + a.count * elem)), n, normalized: !!a.normalized };
  };

  // textures: decode the embedded images without any URL or fetch
  const textures: Promise<THREE.Texture>[] = (g.textures ?? []).map((t) => {
    const img = g.images![t.source];
    const blob = new Blob([view(img.bufferView)], { type: img.mimeType });
    return createImageBitmap(blob).then((bmp) => {
      const tex = new THREE.Texture(bmp as unknown as HTMLImageElement);
      tex.flipY = false;
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.generateMipmaps = true;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.anisotropy = 4;
      tex.needsUpdate = true;
      return tex;
    });
  });
  const pending: Promise<void>[] = [];
  const materials = (g.materials ?? []).map((m) => {
    const p = m.pbrMetallicRoughness ?? {};
    const mat = new THREE.MeshStandardMaterial({
      color: p.baseColorFactor ? new THREE.Color().fromArray(p.baseColorFactor) : 0xffffff,
      metalness: p.metallicFactor ?? 1, roughness: p.roughnessFactor ?? 1,
      side: m.doubleSided ? THREE.DoubleSide : THREE.FrontSide,
    });
    if (p.baseColorTexture) pending.push(textures[p.baseColorTexture.index].then((t) => { mat.map = t; mat.needsUpdate = true; }));
    return mat;
  });

  const skinJoints = new Set<number>();
  for (const s of g.skins ?? []) for (const j of s.joints) skinJoints.add(j);

  const objects: THREE.Object3D[] = g.nodes.map((n, i) => {
    let o: THREE.Object3D;
    if (skinJoints.has(i)) o = new THREE.Bone();
    else o = new THREE.Group();
    o.name = n.name ?? '';
    if (n.matrix) new THREE.Matrix4().fromArray(n.matrix).decompose(o.position, o.quaternion, o.scale);
    else {
      if (n.translation) o.position.fromArray(n.translation);
      if (n.rotation) o.quaternion.fromArray(n.rotation);
      if (n.scale) o.scale.fromArray(n.scale);
    }
    return o;
  });

  const meshes: THREE.Mesh[] = [];
  const skinned: { mesh: THREE.SkinnedMesh; skin: number }[] = [];
  g.nodes.forEach((n, i) => {
    if (n.mesh == null) return;
    for (const prim of g.meshes[n.mesh].primitives) {
      if (prim.mode != null && prim.mode !== 4) continue;
      const geo = new THREE.BufferGeometry();
      const names: Record<string, string> = { POSITION: 'position', NORMAL: 'normal', TEXCOORD_0: 'uv', JOINTS_0: 'skinIndex', WEIGHTS_0: 'skinWeight' };
      for (const [k, idx] of Object.entries(prim.attributes)) {
        if (!names[k]) continue;
        const a = accessor(idx);
        geo.setAttribute(names[k], new THREE.BufferAttribute(a.array as unknown as THREE.TypedArray, a.n, a.normalized));
      }
      if (prim.indices != null) geo.setIndex(new THREE.BufferAttribute(accessor(prim.indices).array as unknown as THREE.TypedArray, 1));
      if (!geo.getAttribute('normal')) geo.computeVertexNormals();
      const mat = prim.material != null ? materials[prim.material] : new THREE.MeshStandardMaterial();
      let mesh: THREE.Mesh;
      if (n.skin != null && geo.getAttribute('skinIndex')) {
        const sm = new THREE.SkinnedMesh(geo, mat);
        sm.normalizeSkinWeights();
        skinned.push({ mesh: sm, skin: n.skin });
        mesh = sm;
      } else mesh = new THREE.Mesh(geo, mat);
      objects[i].add(mesh);
      meshes.push(mesh);
    }
  });

  g.nodes.forEach((n, i) => { for (const c of n.children ?? []) objects[i].add(objects[c]); });
  const root = new THREE.Group();
  for (const i of g.scenes[g.scene ?? 0].nodes) root.add(objects[i]);
  root.updateMatrixWorld(true);

  for (const { mesh, skin } of skinned) {
    // glTF ignores a skinned mesh's own node transform (the joints place it), so hang it on the
    // scene root at identity; otherwise a translated parent node (Tripo's Armature) shifts the
    // skin off its bones.
    root.add(mesh);
    mesh.position.set(0, 0, 0); mesh.quaternion.identity(); mesh.scale.set(1, 1, 1);
    mesh.updateMatrixWorld(true);
    const s = g.skins![skin];
    const bones = s.joints.map((j) => objects[j] as THREE.Bone);
    const inv: THREE.Matrix4[] = [];
    if (s.inverseBindMatrices != null) {
      const a = accessor(s.inverseBindMatrices).array;
      for (let k = 0; k < bones.length; k++) inv.push(new THREE.Matrix4().fromArray(a as unknown as number[], k * 16));
    }
    mesh.bind(new THREE.Skeleton(bones, inv.length ? inv : undefined), mesh.matrixWorld);
  }

  const bones = new Map<string, THREE.Bone>();
  for (const o of objects) if ((o as THREE.Bone).isBone) bones.set(o.name, o as THREE.Bone);
  return { root, meshes, bones, ready: Promise.all(pending).then(() => undefined) };
}
