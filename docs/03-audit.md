# Stage 4: The Audit

Here are the hard questions regarding our payment integration, along with a detailed security audit of the current implementation.

## 1. What if an attacker calls your success route directly with a fake transaction ID?
**The Risk:** A bad actor inspects the network traffic, sees the `/tip/creator/success?transaction_id=123` callback format, and manually navigates to `/tip/creator/success?transaction_id=999999999&tx_ref=tip-creator-12345` without actually making a payment.
**How our code handles it:** 
The client-side page blindly sends this fake `transaction_id` to our server (`/api/tips/verify`). However, our server takes that `999999999` and makes a secure, server-to-server HTTP request directly to Flutterwave using our private `FLUTTERWAVE_SECRET_KEY`. Flutterwave will look up `999999999`, realize it doesn't exist (or belongs to someone else), and return an error. Our server checks `verificationData.status !== "success"`, rejects the request, and leaves the tip as `"pending"`. The attacker gains nothing.

## 2. What if Flutterwave's callback fires twice (double-credit risk)?
**The Risk:** Network stutters or user behavior (like frantically refreshing the success page) causes the `/api/tips/verify` endpoint to be hit multiple times for the exact same valid transaction. If we just blindly add the money every time the endpoint is called, the creator gets double or triple credited.
**How our code handles it:** 
We implemented **idempotency**. When the verify endpoint is called, we fetch the existing tip record from the database using the unique `tx_ref`. We then check:
```typescript
if (tip.status === "successful") {
  return NextResponse.json({ success: true, message: "Already verified" });
}
```
If it was already verified on the first hit, the second hit simply returns early without running another database update. Double-crediting is mathematically impossible.

## 3. Is the secret key ever exposed to the client bundle?
**The Risk:** If the `FLUTTERWAVE_SECRET_KEY` ends up in the browser's JavaScript bundle, an attacker can extract it and create charges, process refunds, or view all customer transaction data on our Flutterwave account.
**How our code handles it:** 
No, it is never exposed. In Next.js, environment variables are strictly server-side unless prefixed with `NEXT_PUBLIC_`. Since our key is named `FLUTTERWAVE_SECRET_KEY`, it remains exclusively on the Node.js backend. Furthermore, we only ever read this variable inside `/api/...` route handlers, which only run on the server. The client never sees it.

## 4. What if the verify API call fails?
**The Risk:** The user successfully pays on Flutterwave, but when our server tries to verify the transaction, Flutterwave's API is down, or there is a network timeout.
**How our code handles it:** 
Our server code wraps the verification fetch call in a `try/catch` block. If the fetch fails, it throws an error, gets caught, logs the error internally, and returns a `500 Internal Server Error` to the client. Crucially, because it failed, the database `update` query is never reached. The tip remains in the `"pending"` state safely. A background cron job or a manual retry button could later sweep for "pending" transactions and re-verify them.

## 5. Are amounts validated server-side or only on the client?
**The Risk:** An attacker intercepts the outgoing request from their browser and changes the `amount` field from `1000` to `1` right before it hits the Flutterwave checkout, paying 1 Naira but getting credited for 1000 Naira on the creator's dashboard.
**How our code handles it:** 
We validate amounts server-side during verification. When the tip is initialized, we save `tip.amount = 1000` in our database. During verification, Flutterwave tells us exactly how much was *actually* charged (`verificationData.data.amount`). 
Our server explicitly checks:
```typescript
if (tip.amount !== amount) {
  return NextResponse.json({ error: "Amount mismatch" }, { status: 400 });
}
```
If the attacker paid 1 Naira, Flutterwave will report `amount: 1`. Our server compares this against the `1000` in our database, realizes it's a mismatch, and rejects the verification. The attacker just wasted 1 Naira.
