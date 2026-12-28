import assert from "node:assert/strict";
import { test } from "node:test";
import { allowed, mayPass, onThisComputer } from "../lib/changes.ts";

const ask = (method: string, headers: Record<string, string>) => mayPass(new Headers(headers), method);
const OWN = { host: "127.0.0.1:3200", origin: "http://127.0.0.1:3200", "content-type": "application/json" };

test("the panel's own changes pass", () => {
  assert.equal(ask("POST", OWN), true);
  assert.equal(ask("PUT", { ...OWN, host: "localhost:3200", origin: "http://localhost:3200" }), true);
  assert.equal(ask("GET", { host: "127.0.0.1:3200" }), true);
});

test("other websites, other names and plain forms don't", () => {
  assert.equal(ask("POST", { ...OWN, origin: "https://evil.example" }), false);
  assert.equal(ask("POST", { ...OWN, origin: "http://127.0.0.1:3100" }), false);
  assert.equal(ask("POST", { ...OWN, origin: "null" }), false);
  assert.equal(ask("POST", { host: OWN.host, "content-type": "application/json" }), false);
  assert.equal(ask("POST", { ...OWN, "content-type": "text/plain" }), false);
  assert.equal(ask("POST", { ...OWN, host: "evil.example", origin: "http://evil.example" }), false);
  assert.equal(ask("GET", { host: "evil.example" }), false);
  assert.equal(ask("GET", {}), false);
});

test("only the calendar's own routes are passed on", () => {
  assert.deepEqual([["POST", "blocks"], ["POST", "holds"], ["GET", "clashes"], ["PATCH", "entries", "OT-1"], ["POST", "entries", "OT-1", "release"], ["POST", "entries", "OT-1", "confirm"], ["GET", "stays", "x", "rooms"], ["PUT", "stays", "x", "rooms"]]
    .map(([method, ...path]) => allowed(method!, path)), Array(8).fill(true));
  assert.deepEqual([["GET", "bookings"], ["POST", "clashes"], ["DELETE", "entries", "OT-1"], ["POST", "entries", "OT-1", "other"], ["GET", "..", "account"], ["POST", "entries", "..", "release"], ["GET"]]
    .map(([method, ...path]) => allowed(method!, path)), Array(7).fill(false));
});

test("guest discounts and loyalty levels are passed on, and nothing else about guests", () => {
  assert.deepEqual([["POST", "guests", "a-1b", "discounts"], ["POST", "discounts", "1b-2c", "remove"], ["PUT", "loyalty"]].map(([method, ...path]) => allowed(method!, path)), Array(3).fill(true));
  assert.deepEqual([["GET", "guests"], ["GET", "guests", "a-1b"], ["DELETE", "discounts", "1b"], ["POST", "guests", "..", "discounts"], ["POST", "loyalty"]].map(([method, ...path]) => allowed(method!, path)), Array(5).fill(false));
});

test("pages open only at this computer's own address", () => {
  assert.deepEqual(["127.0.0.1:3200", "localhost:3200", "localhost"].map(onThisComputer), [true, true, true]);
  assert.deepEqual(["evil.example", "evil.example:3200", "localhost.evil.example", "192.168.1.5:3200", "", null].map(onThisComputer), Array(6).fill(false));
});
