// Minimal MessagePack decoder for the item data feed.

export function decodeMsgpack(input) {
  const data = input instanceof Uint8Array ? input : new Uint8Array(input);
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const utf8 = new TextDecoder();
  let pos = 0;

  function need(count) {
    if (pos + count > data.length) {
      throw new RangeError("Unexpected end of MessagePack data");
    }
  }

  function readString(length) {
    need(length);
    const text = utf8.decode(data.subarray(pos, pos + length));
    pos += length;
    return text;
  }

  function readArray(length) {
    const out = new Array(length);
    for (let index = 0; index < length; index += 1) out[index] = read();
    return out;
  }

  function readBin(length) {
    need(length);
    const bytes = data.slice(pos, pos + length);
    pos += length;
    return bytes;
  }

  function readMap(length) {
    const out = {};
    for (let index = 0; index < length; index += 1) {
      const key = read();
      out[typeof key === "string" ? key : String(key)] = read();
    }
    return out;
  }

  function read() {
    need(1);
    const byte = data[pos];
    pos += 1;

    if (byte <= 0x7f) return byte;
    if (byte >= 0xe0) return byte - 0x100;
    if ((byte & 0xf0) === 0x80) return readMap(byte & 0x0f);
    if ((byte & 0xf0) === 0x90) return readArray(byte & 0x0f);
    if ((byte & 0xe0) === 0xa0) return readString(byte & 0x1f);

    switch (byte) {
      case 0xc0: return null;
      case 0xc2: return false;
      case 0xc3: return true;
      case 0xc4: need(1); { const n = data[pos]; pos += 1; return readBin(n); }
      case 0xc5: need(2); { const n = view.getUint16(pos); pos += 2; return readBin(n); }
      case 0xc6: need(4); { const n = view.getUint32(pos); pos += 4; return readBin(n); }
      case 0xca: need(4); { const v = view.getFloat32(pos); pos += 4; return v; }
      case 0xcb: need(8); { const v = view.getFloat64(pos); pos += 8; return v; }
      case 0xcc: need(1); { const v = view.getUint8(pos); pos += 1; return v; }
      case 0xcd: need(2); { const v = view.getUint16(pos); pos += 2; return v; }
      case 0xce: need(4); { const v = view.getUint32(pos); pos += 4; return v; }
      case 0xcf: need(8); { const v = Number(view.getBigUint64(pos)); pos += 8; return v; }
      case 0xd0: need(1); { const v = view.getInt8(pos); pos += 1; return v; }
      case 0xd1: need(2); { const v = view.getInt16(pos); pos += 2; return v; }
      case 0xd2: need(4); { const v = view.getInt32(pos); pos += 4; return v; }
      case 0xd3: need(8); { const v = Number(view.getBigInt64(pos)); pos += 8; return v; }
      case 0xd9: need(1); { const n = data[pos]; pos += 1; return readString(n); }
      case 0xda: need(2); { const n = view.getUint16(pos); pos += 2; return readString(n); }
      case 0xdb: need(4); { const n = view.getUint32(pos); pos += 4; return readString(n); }
      case 0xdc: need(2); { const n = view.getUint16(pos); pos += 2; return readArray(n); }
      case 0xdd: need(4); { const n = view.getUint32(pos); pos += 4; return readArray(n); }
      case 0xde: need(2); { const n = view.getUint16(pos); pos += 2; return readMap(n); }
      case 0xdf: need(4); { const n = view.getUint32(pos); pos += 4; return readMap(n); }
      default:
        throw new TypeError(`Unsupported MessagePack type 0x${byte.toString(16)}`);
    }
  }

  return read();
}
