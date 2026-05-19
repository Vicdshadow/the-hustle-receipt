import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);

    if (!session || !session.user) {
      return new NextResponse(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
    }

    const tips = await prisma.tip.findMany({
      where: {
        creatorId: session.user.id,
        status: "successful",
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return NextResponse.json(tips);
  } catch (error) {
    console.error("Failed to fetch tips:", error);
    return new NextResponse(JSON.stringify({ error: "Internal Server Error" }), { status: 500 });
  }
}
