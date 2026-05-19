# Stage 3: Principles Spotting

Here is the mapping of our code to core payment integration principles, including definitions and exact line references.

## 1. Trust Boundaries Between Client and Server
**Definition:** The principle that data originating from the client (browser) must never be trusted. The server must assume the client can be manipulated by an attacker, and therefore all critical logic and state changes must happen on the server, across the trust boundary.
**Where it's demonstrated:** 
In `src/app/tip/[creator-slug]/success/page.tsx`, we have the client receiving the `transaction_id` and `status` from the URL. However, the client *does not* tell the database to update the tip. It simply passes the data across the trust boundary to the server.
**Line References:**
- `src/app/tip/[creator-slug]/success/page.tsx:L25-L31`: The client sends the raw IDs to the server (`/api/tips/verify`) instead of trying to process the success itself.

## 2. Server-Side Verification as the Only Source of Truth
**Definition:** The rule that no payment is considered successful until the server independently contacts the payment gateway (Flutterwave) to confirm the transaction status, amount, and currency.
**Where it's demonstrated:** 
In the verification API, we ignore what the client told us about the status, and instead directly query the Flutterwave API using our private key. We then manually verify the `status`, `currency`, `amount`, and `tx_ref`.
**Line References:**
- `src/app/api/tips/verify/route.ts:L13-L19`: The server makes a direct `GET` request to Flutterwave's verify endpoint.
- `src/app/api/tips/verify/route.ts:L31-L33`: The server strictly checks if the status is `"successful"`, the currency is `"NGN"`, and the reference matches.

## 3. Idempotency for Repeated Webhook or Callback Hits
**Definition:** Designing systems so that an operation can be performed multiple times without changing the result beyond the initial application. In payments, this prevents a user from being double-credited if a callback fires twice or they refresh the success page.
**Where it's demonstrated:** 
Before updating the database, the server checks if the tip is already marked as "successful". If it is, the server simply returns a success response without modifying the database again.
**Line References:**
- `src/app/api/tips/verify/route.ts:L43-L46`: 
  ```typescript
  if (tip.status === "successful") {
    // Idempotency: prevent double crediting
    return NextResponse.json({ success: true, message: "Already verified" });
  }
  ```

## 4. Separation of Test and Production Keys
**Definition:** Maintaining entirely separate environments and credentials for testing versus real money, ensuring test data never leaks into production and test cards cannot steal real services.
**Where it's demonstrated:** 
Our application uses environment variables for the keys, allowing different environments to inject different keys without changing the code. As required by the assessment rules, we used the `_TEST` suffix keys.
**Line References:**
- `.env.local` (and `.env.example`): We use keys like `FLWPUBK_TEST-...` and `FLWSECK_TEST-...`.
- `src/app/api/tips/initialize/route.ts:L41`: `Authorization: \`Bearer ${process.env.FLUTTERWAVE_SECRET_KEY}\``

## 5. Never Logging or Exposing Secret Keys
**Definition:** Keeping secret API keys strictly on the server and never accidentally printing them to the terminal console (which might end up in log files) or shipping them to the client's browser bundle.
**Where it's demonstrated:** 
We use `process.env.FLUTTERWAVE_SECRET_KEY` only in API routes (`src/app/api/...`) which only execute on the server. The Next.js framework explicitly prevents `process.env` variables without the `NEXT_PUBLIC_` prefix from being sent to the browser. Furthermore, our catch blocks log the `error` object, but never the request headers or environment variables.
**Line References:**
- `src/app/api/tips/initialize/route.ts:L41`: The secret key is safely used server-side.
- `src/app/api/tips/verify/route.ts:L16`: The secret key is used in server-to-server communication only.
