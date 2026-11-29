"use strict";

const InviteCode = (() => {
  const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  const roomPattern = /^[2-9A-HJ-NP-Z]{6}$/;
  const tunnelLabel = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
  const tunnelSuffix = ".trycloudflare.com";
  const maxLanAddresses = 6;

  function encodeBytes(bytes) {
    let buffer = 0;
    let bits = 0;
    let result = "";
    for (const byte of bytes) {
      buffer = (buffer << 8) | byte;
      bits += 8;
      while (bits >= 5) {
        bits -= 5;
        result += alphabet[(buffer >>> bits) & 31];
      }
    }
    if (bits) result += alphabet[(buffer << (5 - bits)) & 31];
    return result;
  }

  function decodeBytes(code) {
    let buffer = 0;
    let bits = 0;
    const bytes = [];
    for (const char of code) {
      buffer = (buffer << 5) | alphabet.indexOf(char);
      bits += 5;
      if (bits >= 8) {
        bits -= 8;
        bytes.push((buffer >>> bits) & 255);
      }
    }
    return encodeBytes(bytes) === code ? bytes : null;
  }

  function encodeLan(origins) {
    let port = 0;
    const addresses = new Map();
    for (const origin of origins) {
      const url = new URL(origin);
      if (url.protocol !== "http:" || !/^\d+\.\d+\.\d+\.\d+$/.test(url.hostname)) continue;
      const candidatePort = Number(url.port || 80);
      if (!candidatePort || (port && port !== candidatePort)) continue;
      port = candidatePort;
      addresses.set(url.hostname, url.hostname.split(".").map(Number));
      if (addresses.size === maxLanAddresses) break;
    }
    return addresses.size ? [port >> 8, port & 255, ...[...addresses.values()].flat()] : null;
  }

  function encodeInternet(origin) {
    if (!origin) return null;
    const url = new URL(origin);
    if (url.protocol !== "https:" || url.port || !url.hostname.endsWith(tunnelSuffix)) return null;
    const label = url.hostname.slice(0, -tunnelSuffix.length);
    return tunnelLabel.test(label) ? Array.from(label, char => char.charCodeAt(0)) : null;
  }

  function encode(mode, room, origins) {
    if (!roomPattern.test(room)) return null;
    const bytes = mode === "lan" ? encodeLan(origins) : mode === "internet" ? encodeInternet(origins[0]) : null;
    if (!bytes) return null;
    const prefix = mode === "lan" ? "L1" : "N1";
    return [prefix, ...encodeBytes(bytes).match(/.{1,6}/g), room].join("-");
  }

  function decode(value) {
    if (typeof value !== "string" || value.length > 150) return null;
    const code = value.toUpperCase().replace(/[\s-]/g, "");
    if (!/^[LN]1[2-9A-HJ-NP-Z]+$/.test(code)) return null;
    const room = code.slice(-6);
    const bytes = decodeBytes(code.slice(2, -6));
    if (!roomPattern.test(room) || !bytes?.length) return null;
    if (code.startsWith("N1")) {
      const label = String.fromCharCode(...bytes);
      return tunnelLabel.test(label) ? { mode: "internet", room, origins: ["https://" + label + tunnelSuffix] } : null;
    }
    const port = (bytes[0] << 8) | bytes[1];
    const count = (bytes.length - 2) / 4;
    if (!port || !Number.isInteger(count) || count < 1 || count > maxLanAddresses) return null;
    const origins = [];
    for (let i = 2; i < bytes.length; i += 4) {
      origins.push("http://" + bytes.slice(i, i + 4).join(".") + ":" + port);
    }
    return { mode: "lan", room, origins };
  }

  return { encode, decode, roomPattern };
})();

if (typeof module !== "undefined" && module.exports) module.exports = InviteCode;
