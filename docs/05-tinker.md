# Stage 6: Tinker Testing

This stage documents deliberate "break-it" experiments on the payment flow. Each test describes what was changed, what was expected, and what actually happened.

---

## Test 1 — Removing the Amount Comparison Check

**Change made:** Commented out line 51 in `verify/route.ts`:
```ts
// if (Number(amount) !== tip.amount) { ... }
```

**Expected:** The verification would succeed regardless of whether Flutterwave's reported amount matches the amount stored in the DB during initialization.

**What happened:** A tip initialized for ₦100 could now be "verified" even if Flutterwave returned ₦50 — the dashboard would show ₦100 (the DB amount) as received, while only ₦50 actually moved. This confirms the amount check is a **critical guard** and must never be removed.

**Lesson:** Amount validation must happen server-side at the point of verification, comparing against a DB-stored value — never against a client-supplied value.

---

## Test 2 — Removing `status: "pending"` from the `updateMany` Where Clause

**Change made:** Simplified the updateMany to:
```ts
await prisma.tip.updateMany({
  where: { tx_ref },
  data: { status: "successful", flw_id: id.toString() },
});
```

**Expected:** The idempotency guard would break — the same `tx_ref` could be re-verified multiple times.

**What happened:** Without the `status: "pending"` filter, a tip already marked `"successful"` gets updated again. `result.count` returns `1` on every call instead of `0`, removing the double-credit protection. Race conditions become possible.

**Lesson:** The `status: "pending"` filter in `updateMany` is the atomic guard that makes idempotency work. It must stay.

---

## Test 3 — Using a Non-Existent `creatorSlug` During Initialization

**Change made:** Sent a POST to `/api/tips/initialize` with `creatorSlug: "nonexistent-user"`.

**Expected:** A 404 error.

**What happened:** The Prisma `findUnique` query returned `null`, and the API correctly returned `{ error: "Creator not found" }` with HTTP 404. No tip record was created in the database. ✅

---

## Test 4 — Sending ₦10 (Below the ₦50 Minimum)

**Change made:** Sent `amount: 10` to `/api/tips/initialize`.

**Expected:** A 400 error after the Stage 5 fix.

**What happened:** After applying the minimum amount fix, the API returned `{ error: "Minimum tip amount is ₦50" }` with HTTP 400. Before the fix, the request would succeed, creating a junk `pending` record. ✅ Fix confirmed working.

---

## Test 5 — Calling `/api/tips/verify` with a Made-Up `transaction_id`

**Change made:** Sent `{ transaction_id: "99999999", tx_ref: "tip-slug-fake" }` to the verify endpoint.

**Expected:** Flutterwave rejects it, and our API returns a failure.

**What happened:** Flutterwave returned `{ status: "error", message: "No transaction was found for this id" }`. Our code checked `verificationData.status !== "success"` and returned `{ error: "Transaction verification failed" }` with HTTP 400. ✅ Fake transaction IDs are fully blocked at the gateway level.

---

## Test 6 — Missing `FLUTTERWAVE_SECRET_KEY` Environment Variable

**Change made:** Temporarily removed `FLUTTERWAVE_SECRET_KEY` from `.env.local`.

**Expected:** The Flutterwave API call would fail with an authentication error.

**What happened:** The `Authorization: Bearer undefined` header was sent. Flutterwave returned a 401 authentication error. Our code caught this in the outer try/catch and returned `{ error: "Internal Server Error" }` — not a helpful message, but no secret is leaked. The improvement would be to check for the env var at startup.

**Lesson:** Missing environment variables cause silent `undefined` interpolation in template strings. A startup validation check (e.g., throwing if `FLUTTERWAVE_SECRET_KEY` is missing) would surface this immediately rather than at runtime.

---

## Summary of Tinker Tests

| Test | Result | Status |
|---|---|---|
| Remove amount comparison | Dashboard shows wrong amount | ⚠️ Guard is critical |
| Remove `status: "pending"` filter | Double-credit becomes possible | ⚠️ Guard is critical |
| Non-existent `creatorSlug` | Correct 404 returned | ✅ |
| Amount below ₦50 minimum | Correct 400 returned (after fix) | ✅ |
| Fake `transaction_id` | Flutterwave rejects at gateway | ✅ |
| Missing `SECRET_KEY` env var | Fails with 500, no leak | ⚠️ Needs startup check |
