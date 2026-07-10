import test from "node:test";
import assert from "node:assert/strict";
import {
  isEntitlementsRelaxed,
  isFirebaseAdminConfigured,
  isStrictAuthEnabled,
  resolveAuthMode
} from "../server/auth/guard.mjs";

test("isStrictAuthEnabled respects AUTH_RELAXED", () => {
  const prevRelaxed = process.env.AUTH_RELAXED;
  const prevStrict = process.env.STRICT_AUTH;
  const prevJson = process.env.FIREBASE_ADMIN_SERVICE_ACCOUNT_JSON;
  try {
    process.env.AUTH_RELAXED = "1";
    process.env.STRICT_AUTH = "1";
    assert.equal(isStrictAuthEnabled(), false);
  } finally {
    if (prevRelaxed === undefined) delete process.env.AUTH_RELAXED;
    else process.env.AUTH_RELAXED = prevRelaxed;
    if (prevStrict === undefined) delete process.env.STRICT_AUTH;
    else process.env.STRICT_AUTH = prevStrict;
    if (prevJson === undefined) delete process.env.FIREBASE_ADMIN_SERVICE_ACCOUNT_JSON;
    else process.env.FIREBASE_ADMIN_SERVICE_ACCOUNT_JSON = prevJson;
  }
});

test("isFirebaseAdminConfigured is false without credentials", () => {
  const prevJson = process.env.FIREBASE_ADMIN_SERVICE_ACCOUNT_JSON;
  const prevGac = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  try {
    delete process.env.FIREBASE_ADMIN_SERVICE_ACCOUNT_JSON;
    delete process.env.GOOGLE_APPLICATION_CREDENTIALS;
    assert.equal(isFirebaseAdminConfigured(), false);
  } finally {
    if (prevJson === undefined) delete process.env.FIREBASE_ADMIN_SERVICE_ACCOUNT_JSON;
    else process.env.FIREBASE_ADMIN_SERVICE_ACCOUNT_JSON = prevJson;
    if (prevGac === undefined) delete process.env.GOOGLE_APPLICATION_CREDENTIALS;
    else process.env.GOOGLE_APPLICATION_CREDENTIALS = prevGac;
  }
});

test("isEntitlementsRelaxed defaults true without Stripe", () => {
  const prev = process.env.ENTITLEMENTS_RELAXED;
  const prevStripe = process.env.STRIPE_SECRET_KEY;
  try {
    delete process.env.ENTITLEMENTS_RELAXED;
    delete process.env.STRIPE_SECRET_KEY;
    assert.equal(isEntitlementsRelaxed(), true);
    process.env.ENTITLEMENTS_RELAXED = "0";
    assert.equal(isEntitlementsRelaxed(), false);
  } finally {
    if (prev === undefined) delete process.env.ENTITLEMENTS_RELAXED;
    else process.env.ENTITLEMENTS_RELAXED = prev;
    if (prevStripe === undefined) delete process.env.STRIPE_SECRET_KEY;
    else process.env.STRIPE_SECRET_KEY = prevStripe;
  }
});

test("resolveAuthMode honors AUTH_MODE and legacy env", () => {
  const prevMode = process.env.AUTH_MODE;
  const prevRelaxed = process.env.AUTH_RELAXED;
  const prevStrict = process.env.STRICT_AUTH;
  try {
    process.env.AUTH_MODE = "off";
    assert.equal(resolveAuthMode(), "off");
    assert.equal(isStrictAuthEnabled(), false);

    process.env.AUTH_MODE = "required";
    assert.equal(resolveAuthMode(), "required");
    assert.equal(isStrictAuthEnabled(), true);

    delete process.env.AUTH_MODE;
    process.env.AUTH_RELAXED = "1";
    assert.equal(resolveAuthMode(), "off");

    delete process.env.AUTH_RELAXED;
    process.env.STRICT_AUTH = "1";
    assert.equal(resolveAuthMode(), "required");
  } finally {
    if (prevMode === undefined) delete process.env.AUTH_MODE;
    else process.env.AUTH_MODE = prevMode;
    if (prevRelaxed === undefined) delete process.env.AUTH_RELAXED;
    else process.env.AUTH_RELAXED = prevRelaxed;
    if (prevStrict === undefined) delete process.env.STRICT_AUTH;
    else process.env.STRICT_AUTH = prevStrict;
  }
});
