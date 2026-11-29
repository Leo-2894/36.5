"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const InviteCode = require("../invite-code.js");

const room = "ABC234";

test("one LAN code can reach a host with multiple adapters and a fallback port", () => {
  const origins = ["http://192.168.219.106:49152", "http://10.1.2.3:49152"];
  const code = InviteCode.encode("lan", room, [origins[0], ...origins]);
  assert.match(code, /^L1(?:-[2-9A-HJ-NP-Z]{1,6})+$/);
  assert.deepEqual(InviteCode.decode(code), { mode: "lan", room, origins });
  assert.deepEqual(InviteCode.decode("  " + code.toLowerCase().replaceAll("-", " ") + "\n"),
    { mode: "lan", room, origins });
});

test("Internet invite codes round-trip the public tunnel without sharing a URL", () => {
  for (const origin of ["https://a.trycloudflare.com", "https://battle-cold-winter-stream.trycloudflare.com",
    "https://" + "t".repeat(63) + ".trycloudflare.com"]) {
    const code = InviteCode.encode("internet", room, [origin]);
    assert.match(code, /^N1(?:-[2-9A-HJ-NP-Z]{1,6})+$/);
    assert.ok(code.length < 150);
    assert.deepEqual(InviteCode.decode(code), { mode: "internet", room, origins: [origin] });
  }
});

test("incomplete codes, pasted URLs, old address strings and invalid endpoints are rejected", () => {
  const code = InviteCode.encode("lan", room, ["http://192.168.0.4:3650"]);
  for (const input of [null, "", room, code.slice(0, -1), "N" + code.slice(1), code + "O",
    "http://192.168.0.4:3650/?room=" + room, "LAN | 192.168.0.4:3650 | " + room]) {
    assert.equal(InviteCode.decode(input), null);
  }
  assert.equal(InviteCode.encode("internet", room, ["https://x.example.com"]), null);
  assert.equal(InviteCode.encode("lan", room, ["http://localhost:3650"]), null);
  assert.equal(InviteCode.encode("lan", room, []), null);
});
