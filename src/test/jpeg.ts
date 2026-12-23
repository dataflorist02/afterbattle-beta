/**
 * A baseline JPEG decoder for tests (sequential, 8 bits, Huffman, 1 or 3 components): enough to
 * read the still pictures of the live background without a new dependency.
 */
const ZIGZAG = [
  0, 1, 8, 16, 9, 2, 3, 10, 17, 24, 32, 25, 18, 11, 4, 5, 12, 19, 26, 33, 40, 48, 41, 34, 27, 20,
  13, 6, 7, 14, 21, 28, 35, 42, 49, 56, 57, 50, 43, 36, 29, 22, 15, 23, 30, 37, 44, 51, 58, 59, 52,
  45, 38, 31, 39, 46, 53, 60, 61, 54, 47, 55, 62, 63,
];
const COSINE = Array.from({ length: 64 }, (_, at) => {
  const [x, u] = [at >> 3, at & 7];
  return (Math.cos(((2 * x + 1) * u * Math.PI) / 16) * (u === 0 ? Math.SQRT1_2 : 1)) / 2;
});

interface Component {
  id: number;
  h: number;
  v: number;
  table: number;
  dc: number;
  ac: number;
  last: number;
  stride: number;
  samples: Float32Array;
}

/** Code (with a leading 1 for its length) → symbol. */
function huffman(counts: Uint8Array, symbols: Uint8Array): Map<number, number> {
  const codes = new Map<number, number>();
  let code = 0;
  let next = 0;
  counts.forEach((count, index) => {
    for (let i = 0; i < count; i++) codes.set((1 << (index + 1)) | code++, symbols[next++]);
    code <<= 1;
  });
  return codes;
}

export function decodeJpeg(file: Uint8Array): { width: number; height: number; rgb: Uint8Array } {
  const word = (at: number) => file[at] * 256 + file[at + 1];
  const quantization: number[][] = [];
  const tables = new Map<number, Map<number, number>>();
  let components: Component[] = [];
  let [width, height, restart, at] = [0, 0, 0, 2];
  for (;;) {
    const marker = file[at + 1];
    const start = at + 4;
    const end = at + 2 + word(at + 2);
    if (marker === 0xdb)
      for (let i = start; i < end; i += 65) quantization[file[i]] = [...file.slice(i + 1, i + 65)];
    else if (marker === 0xc4)
      for (let i = start; i < end;) {
        const counts = file.slice(i + 1, i + 17);
        const size = counts.reduce((sum, count) => sum + count, 0);
        tables.set(file[i], huffman(counts, file.slice(i + 17, i + 17 + size)));
        i += 17 + size;
      }
    else if (marker === 0xdd) restart = word(start);
    else if (marker === 0xc0) {
      height = word(start + 1);
      width = word(start + 3);
      components = Array.from({ length: file[start + 5] }, (_, index) => {
        const base = start + 6 + index * 3;
        const [id, sampling, table] = file.slice(base, base + 3);
        const none = { dc: 0, ac: 0, last: 0, stride: 0, samples: new Float32Array(0) };
        return { id, h: sampling >> 4, v: sampling & 15, table, ...none };
      });
    } else if (marker > 0xc0 && marker < 0xd0) throw new Error("jpeg: only baseline");
    else if (marker === 0xda) {
      for (let i = 0; i < file[start]; i++) {
        const component = components.find((item) => item.id === file[start + 1 + i * 2])!;
        component.dc = file[start + 2 + i * 2] >> 4;
        component.ac = 16 + (file[start + 2 + i * 2] & 15);
      }
      at = end;
      break;
    }
    at = end;
  }

  const [h, v] = [Math.max(...components.map((c) => c.h)), Math.max(...components.map((c) => c.v))];
  const [across, down] = [Math.ceil(width / (8 * h)), Math.ceil(height / (8 * v))];
  for (const component of components) {
    component.stride = across * component.h * 8;
    component.samples = new Float32Array(component.stride * down * component.v * 8);
  }
  let [bits, held] = [0, 0];
  const bit = () => {
    if (held === 0) {
      bits = file[at++];
      if (bits === 0xff) at++;
      held = 8;
    }
    return (bits >> --held) & 1;
  };
  const symbol = (table: Map<number, number>) => {
    for (let code = 1; code < 1 << 17;) {
      code = (code << 1) | bit();
      const found = table.get(code);
      if (found !== undefined) return found;
    }
    throw new Error("jpeg: bad code");
  };
  const receive = (size: number) => {
    let value = 0;
    for (let i = 0; i < size; i++) value = (value << 1) | bit();
    return size > 0 && value < 1 << (size - 1) ? value - (1 << size) + 1 : value;
  };
  const block = new Float32Array(64);
  const rows = new Float32Array(64);
  const readBlock = (component: Component, left: number, top: number) => {
    block.fill(0);
    const scale = quantization[component.table];
    component.last += receive(symbol(tables.get(component.dc)!));
    block[0] = component.last * scale[0];
    for (let k = 1; k < 64; k++) {
      const code = symbol(tables.get(component.ac)!);
      const size = code & 15;
      if (size === 0 && code !== 0xf0) break;
      k += code >> 4;
      if (size > 0) block[ZIGZAG[k]] = receive(size) * scale[k];
    }
    for (let y = 0; y < 8; y++)
      for (let x = 0; x < 8; x++) {
        let sum = 0;
        for (let u = 0; u < 8; u++) sum += block[y * 8 + u] * COSINE[x * 8 + u];
        rows[y * 8 + x] = sum;
      }
    for (let y = 0; y < 8; y++)
      for (let x = 0; x < 8; x++) {
        let sum = 0;
        for (let u = 0; u < 8; u++) sum += rows[u * 8 + x] * COSINE[y * 8 + u];
        component.samples[(top + y) * component.stride + left + x] = sum + 128;
      }
  };
  for (let unit = 0; unit < across * down; unit++) {
    if (restart > 0 && unit > 0 && unit % restart === 0) {
      held = 0;
      at += 2;
      for (const component of components) component.last = 0;
    }
    for (const component of components)
      for (let y = 0; y < component.v; y++)
        for (let x = 0; x < component.h; x++)
          readBlock(
            component,
            ((unit % across) * component.h + x) * 8,
            (Math.floor(unit / across) * component.v + y) * 8,
          );
  }

  const rgb = new Uint8Array(width * height * 3);
  const byte = (value: number) => Math.max(0, Math.min(255, Math.round(value)));
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const [luma, blue = 128, red = 128] = components.map(
        (c) => c.samples[Math.floor((y * c.v) / v) * c.stride + Math.floor((x * c.h) / h)],
      );
      rgb.set(
        [
          byte(luma + 1.402 * (red - 128)),
          byte(luma - 0.344136 * (blue - 128) - 0.714136 * (red - 128)),
          byte(luma + 1.772 * (blue - 128)),
        ],
        (y * width + x) * 3,
      );
    }
  return { width, height, rgb };
}
