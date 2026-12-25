import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const load = (name) => JSON.parse(readFileSync(join(root, "schema", name), "utf8"));

const commands = load("commands.json");
const events = load("events.json");
const frames = load("frames.json");

function checkRefsAndVersion(doc, label) {
  assert.equal(doc.$schema, "http://json-schema.org/draft-07/schema#", `${label}: Draft-07 $schema`);
  assert.ok(doc.$id?.startsWith("https://chatcode.dev/protocol/"), `${label}: canonical $id`);
  assert.ok(Array.isArray(doc.oneOf) && doc.oneOf.length > 0, `${label}: non-empty oneOf`);

  const defs = doc.definitions || {};
  const seenTypes = new Set();

  for (const entry of doc.oneOf) {
    assert.ok(typeof entry.$ref === "string" && entry.$ref.startsWith("#/definitions/"), `${label}: valid $ref`);
    const defName = entry.$ref.slice("#/definitions/".length);
    const def = defs[defName];
    assert.ok(def, `${label}: definition ${defName} exists`);

    const typeConst = def.properties?.type?.const;
    assert.ok(typeof typeConst === "string" && typeConst.length > 0, `${label}.${defName}: has const type`);
    assert.ok(!seenTypes.has(typeConst), `${label}: duplicate type "${typeConst}"`);
    seenTypes.add(typeConst);

    const inheritsBase = Array.isArray(def.allOf) && def.allOf.some((x) => x.$ref === "#/definitions/BaseCommand" || x.$ref === "#/definitions/BaseEvent");
    const hasOwnVersion = Boolean(def.properties?.schema_version) && Array.isArray(def.required) && def.required.includes("schema_version");
    assert.ok(inheritsBase || hasOwnVersion, `${label}.${defName}: requires schema_version`);
  }

  return seenTypes.size;
}

const cmdCount = checkRefsAndVersion(commands, "commands");
const evtCount = checkRefsAndVersion(events, "events");

assert.equal(frames.$schema, "http://json-schema.org/draft-07/schema#");
assert.equal(frames.$id, "https://chatcode.dev/protocol/frames");
assert.equal(frames.definitions.TerminalOutputFrame.properties.kind.const, 1);
assert.equal(frames.definitions.TerminalOutputFrame["x-layout"].fields.length, 5);
assert.ok(commands.definitions.GatewayUpdate.required.includes("sha256"), "GatewayUpdate requires sha256");
assert.ok(commands.definitions.ClaudePermissionAnswer.properties.decision.properties.behavior.enum.includes("deny"));

console.log(`PASS: validated ${cmdCount} commands, ${evtCount} events, and binary frame schema.`);
