import { BufferGeometry, Euler, Float32BufferAttribute, MathUtils, Matrix4, Quaternion, Vector3 } from 'three';
import type { Hairstyle } from '../avatar';

export type HatStyle = 'santa-hat' | 'cap-and-sunglasses';

const brimHeights: Partial<Record<Hairstyle, number>> = {
  classic: .866,
  curly: .874,
  mohawk: .879,
  chestnut: .834,
  bob: .865,
  bun: .879,
  braids: .865,
};

export function santaHatFit(hair: Hairstyle) {
  return {
    position: new Vector3(0, brimHeights[hair] ?? .89, hair === 'bun' ? .049 : .026),
    rotation: new Euler(.025, 0, hair === 'mohawk' ? .066 : .045),
    scale: new Vector3(.75, 1, .83),
  };
}

export function baseballCapFit(hair: Hairstyle) {
  const height = hair === 'chestnut' ? .666 : hair === 'bun' ? .672 : .686;
  return {
    position: new Vector3(0, height, hair === 'bun' ? -.007 : .009),
    rotation: new Euler(-.085, 0, .025),
    scale: new Vector3(.965, 1, .975),
  };
}

export function baseballCapBandDrop(z: number) {
  return MathUtils.lerp(.078, .023, MathUtils.smoothstep(-z, .31, .48));
}

type ClippedVertex = number | { start: number; end: number; t: number };

function clipHairAtCapOpening(geometry: BufferGeometry, hair: Hairstyle, offsetY: number) {
  const { position, rotation, scale } = baseballCapFit(hair);
  position.y -= offsetY;
  const transform = new Matrix4().compose(position, new Quaternion().setFromEuler(rotation), scale);
  const toCap = transform.clone().invert();
  const edgeHeight = -.091;
  const original = geometry.getAttribute('position');
  const capPositions = new Float32BufferAttribute(new Float32Array(original.count * 3), 3);
  const point = new Vector3();
  const distances = new Float32Array(original.count);
  for (let i = 0; i < original.count; i++) {
    point.fromBufferAttribute(original, i).applyMatrix4(toCap);
    // Lower the fringe before clipping so the locks emerge from underneath the visor.
    const front = MathUtils.smoothstep(-point.z, .27, .47);
    const center = 1 - MathUtils.smoothstep(Math.abs(point.x), .28, .44);
    point.y -= .041 * front * center;
    capPositions.setXYZ(i, point.x, point.y, point.z);
    distances[i] = point.y - edgeHeight;
  }

  const attributes = ['position', 'normal', 'uv'].map((name) => ({
    name, source: geometry.getAttribute(name), values: [] as number[],
  }));
  const endPoint = new Vector3();

  function addVertex(vertex: ClippedVertex) {
    const start = typeof vertex === 'number' ? vertex : vertex.start;
    const end = typeof vertex === 'number' ? vertex : vertex.end;
    const t = typeof vertex === 'number' ? 0 : vertex.t;
    for (const { source, values } of attributes) {
      if (source === original) {
        point.fromBufferAttribute(capPositions, start).lerp(endPoint.fromBufferAttribute(capPositions, end), t);
        // Leave the locks visible below the lower band, with the upper edge tucked inside it.
        const bandHeight = edgeHeight - baseballCapBandDrop(point.z);
        const taper = MathUtils.smoothstep(point.y, bandHeight - .022, bandHeight + .047);
        const radius = Math.hypot(point.x / .506, point.z / .455);
        let squeeze = MathUtils.lerp(1, 1 / Math.max(1, radius), taper);
        if (hair === 'chestnut') {
          // Keep the temple lock against the visor where the brim meets the band.
          const side = MathUtils.smoothstep(Math.abs(point.x), .34, .39)
            * (1 - MathUtils.smoothstep(Math.abs(point.x), .46, .51));
          const front = MathUtils.smoothstep(-point.z, .21, .26)
            * (1 - MathUtils.smoothstep(-point.z, .35, .42));
          const edge = MathUtils.smoothstep(point.y, bandHeight - .015, bandHeight + .015)
            * (1 - MathUtils.smoothstep(point.y, bandHeight + .038, bandHeight + .063));
          squeeze *= 1 + .07 * side * front * edge;
        }
        point.x *= squeeze;
        point.z *= squeeze;
        point.applyMatrix4(transform);
        values.push(point.x, point.y, point.z);
        continue;
      }
      for (let component = 0; component < source.itemSize; component++) {
        values.push(MathUtils.lerp(source.getComponent(start, component), source.getComponent(end, component), t));
      }
    }
  }

  // Clip only the part covered by the cap, keeping the original fringe and side locks below it.
  const polygon: ClippedVertex[] = [];
  for (let i = 0; i < original.count; i += 3) {
    polygon.length = 0;
    let start = i + 2;
    for (let end = i; end < i + 3; end++) {
      const startInside = distances[start] <= 0;
      const endInside = distances[end] <= 0;
      if (startInside !== endInside) {
        polygon.push({ start, end, t: distances[start] / (distances[start] - distances[end]) });
      }
      if (endInside) polygon.push(end);
      start = end;
    }
    for (let j = 1; j < polygon.length - 1; j++) {
      addVertex(polygon[0]);
      addVertex(polygon[j]);
      addVertex(polygon[j + 1]);
    }
  }

  const clipped = new BufferGeometry();
  for (const { name, source, values } of attributes) {
    clipped.setAttribute(name, new Float32BufferAttribute(values, source.itemSize));
  }
  return clipped;
}

export function fitHairUnderHat(geometry: BufferGeometry, hair: Hairstyle, offsetY: number, hat: HatStyle) {
  if (hat === 'cap-and-sunglasses') return clipHairAtCapOpening(geometry, hair, offsetY);

  const { position, rotation, scale } = santaHatFit(hair);
  const hatToHead = new Matrix4().compose(position, new Quaternion().setFromEuler(rotation), scale);
  const headToHat = hatToHead.clone().invert();
  const original = geometry.getAttribute('position');
  const positions = new Float32BufferAttribute(new Float32Array(original.array), 3);
  const vertex = new Vector3();

  for (let i = 0; i < original.count; i++) {
    vertex.fromBufferAttribute(original, i);
    vertex.y += offsetY;
    vertex.applyMatrix4(headToHat);
    if (vertex.y <= -.1) continue;

    // Tuck the crown into the space inside the band, with a smooth transition below it.
    const tuck = MathUtils.smoothstep(vertex.y, -.1, .006);
    const radius = Math.hypot(vertex.x / .438, vertex.z / .354);
    const squeeze = MathUtils.lerp(1, 1 / Math.max(1, radius), tuck);
    vertex.x *= squeeze;
    vertex.z *= squeeze;
    if (vertex.y > -.018) {
      vertex.y = -.018 + .052 * (1 - Math.exp(-(vertex.y + .018) / .052));
    }

    vertex.applyMatrix4(hatToHead);
    positions.setXYZ(i, vertex.x, vertex.y - offsetY, vertex.z);
  }

  const fitted = new BufferGeometry();
  fitted.setAttribute('position', positions);
  fitted.setAttribute('normal', geometry.getAttribute('normal'));
  fitted.setAttribute('uv', geometry.getAttribute('uv'));
  return fitted;
}
