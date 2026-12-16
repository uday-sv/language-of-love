import * as THREE from 'three';

/**
 * Generates a smooth, organically tapered tubular 3D branch or stem along a CatmullRomCurve3.
 * UV.y runs 0 (base) -> 1 (tip) so shaders can sweep growth smoothly along the length.
 */
export function createTaperedStemGeometry(
  curve: THREE.CatmullRomCurve3,
  tubularSegments = 28,
  radialSegments = 8,
  radiusBase = 0.036,
  radiusTip = 0.017,
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const vertexCount = (tubularSegments + 1) * (radialSegments + 1);
  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);
  const indices: number[] = [];

  const pt = new THREE.Vector3();
  const normal = new THREE.Vector3();

  let vIdx = 0;
  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    curve.getPointAt(t, pt);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const radius = THREE.MathUtils.lerp(radiusBase, radiusTip, Math.pow(t, 0.85));

    for (let j = 0; j <= radialSegments; j++) {
      const u = j / radialSegments;
      const theta = u * Math.PI * 2;
      const cos = Math.cos(theta);
      const sin = Math.sin(theta);

      normal
        .set(
          cos * N.x + sin * B.x,
          cos * N.y + sin * B.y,
          cos * N.z + sin * B.z,
        )
        .normalize();

      positions[vIdx * 3] = pt.x + radius * normal.x;
      positions[vIdx * 3 + 1] = pt.y + radius * normal.y;
      positions[vIdx * 3 + 2] = pt.z + radius * normal.z;

      normals[vIdx * 3] = normal.x;
      normals[vIdx * 3 + 1] = normal.y;
      normals[vIdx * 3 + 2] = normal.z;

      uvs[vIdx * 2] = u;
      uvs[vIdx * 2 + 1] = t;
      vIdx++;
    }
  }

  const stride = radialSegments + 1;
  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
}
