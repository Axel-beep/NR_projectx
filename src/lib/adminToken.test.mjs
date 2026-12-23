// Run with: npm test
import assert from "node:assert/strict";
import test from "node:test";
import { SESSION_SECONDS, checkPassword, checkToken, createToken } from "./adminToken.ts";

const PASSWORD = "a-long-test-password";

test("password", () => {
  assert.equal(checkPassword(PASSWORD, PASSWORD), true);
  assert.equal(checkPassword("wrong", PASSWORD), false);
  assert.equal(checkPassword("", undefined), false); // not configured
  assert.equal(checkPassword("short", "short"), false); // too short to be safe
});

test("token", () => {
  const token = createToken(PASSWORD);
  assert.equal(checkToken(token, PASSWORD), true);
  assert.equal(checkToken(token, "another-long-password"), false);
  assert.equal(checkToken(token, PASSWORD, Date.now() + SESSION_SECONDS * 1000 + 1000), false); // expired
  const signature = token.split(".")[1];
  assert.equal(checkToken(`${Date.now() + 1e12}.${signature}`, PASSWORD), false); // expiry changed
  for (const bad of [undefined, "", ".", "abc", `${Date.now() + 1e6}`]) assert.equal(checkToken(bad, PASSWORD), false);
  assert.equal(checkToken(createToken(""), undefined), false); // not configured
});
