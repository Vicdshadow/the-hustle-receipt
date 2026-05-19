import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request) {
  try {
    const { transaction_id, tx_ref } = await req.json();

    if (!transaction_id || !tx_ref) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    // Call Flutterwave's verify endpoint
    const response = await fetch(`https://api.flutterwave.com/v3/transactions/${transaction_id}/verify`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${process.env.FLUTTERWAVE_SECRET_KEY}`,
        "Content-Type": "application/json",
      },
    });

    const verificationData = await response.json();

    if (verificationData.status !== "success" || !verificationData.data) {
      return NextResponse.json({ error: "Transaction verification failed" }, { status: 400 });
    }

    const { status, tx_ref: verify_tx_ref, amount, currency, id } = verificationData.data;

    // Server-side verification (defense in depth):
    // 1. Ensure the transaction is marked as successful by Flutterwave
    // 2. Ensure currency matches
    // 3. Ensure tx_ref matches our DB record
    if (status !== "successful" || currency !== "NGN" || verify_tx_ref !== tx_ref) {
      return NextResponse.json({ error: "Invalid transaction details" }, { status: 400 });
    }

    // Fetch local record for pre-claim checks
    const tip = await prisma.tip.findUnique({
      where: { tx_ref },
    });

    if (!tip) {
      return NextResponse.json({ error: "Tip record not found" }, { status: 404 });
    }

    if (tip.status === "successful") {
      return NextResponse.json({ success: true, message: "Already verified" });
    }

    // Normalize both sides to numbers before comparing
    if (Number(amount) !== tip.amount) {
      return NextResponse.json({ error: "Amount mismatch" }, { status: 400 });
    }

    // Atomic claim: only succeeds if tip is still pending (prevents race conditions)
    const result = await prisma.tip.updateMany({
      where: { tx_ref, status: "pending" },
      data: {
        status: "successful",
        flw_id: id.toString(),
      },
    });

    if (result.count === 0) {
      return NextResponse.json({ success: true, message: "Already verified" });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Verification error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
