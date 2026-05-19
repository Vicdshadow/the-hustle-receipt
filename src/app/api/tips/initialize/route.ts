import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request) {
  try {
    const { amount, name, email, message, creatorSlug } = await req.json();

    if (!amount || !email || !creatorSlug) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const numericAmount = parseFloat(amount);
    if (isNaN(numericAmount) || numericAmount <= 0) {
      return NextResponse.json({ error: "Invalid amount" }, { status: 400 });
    }
    if (numericAmount < 50) {
      return NextResponse.json({ error: "Minimum tip amount is ₦50" }, { status: 400 });
    }

    const creator = await prisma.user.findUnique({
      where: { slug: creatorSlug },
    });

    if (!creator) {
      return NextResponse.json({ error: "Creator not found" }, { status: 404 });
    }

    // Generate a cryptographically secure unique transaction reference
    const tx_ref = `tip-${creatorSlug}-${crypto.randomUUID()}`;

    // Create a pending tip in the database
    await prisma.tip.create({
      data: {
        amount: numericAmount,
        name: name || null,
        email,
        message: message || null,
        tx_ref,
        creatorId: creator.id,
        status: "pending",
      },
    });

    const payload = {
      tx_ref,
      amount: numericAmount,
      currency: "NGN",
      redirect_url: `${process.env.NEXTAUTH_URL}/tip/${creatorSlug}/success`,
      customer: {
        email,
        name: name || "Anonymous",
      },
      customizations: {
        title: `Tip for ${creator.name}`,
        description: message || "Support for content",
      },
    };

    const response = await fetch("https://api.flutterwave.com/v3/payments", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.FLUTTERWAVE_SECRET_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await response.json();

    if (data.status === "success" && data.data?.link) {
      return NextResponse.json({ checkoutUrl: data.data.link });
    } else {
      console.error("Flutterwave initialization failed:", data);
      return NextResponse.json({ error: "Could not initialize payment" }, { status: 500 });
    }
  } catch (error) {
    console.error("Payment initialization error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
