import { NextResponse } from "next-auth/next";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request) {
  try {
    const { name, email, password } = await req.json();

    if (!name || !email || !password) {
      return new Response(JSON.stringify({ error: "Missing fields" }), {
        status: 400,
      });
    }

    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return new Response(JSON.stringify({ error: "Email already exists" }), {
        status: 400,
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    
    // Generate a simple slug from the name
    let slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    
    // Ensure slug is unique
    let existingSlug = await prisma.user.findUnique({ where: { slug } });
    let counter = 1;
    while (existingSlug) {
      const newSlug = `${slug}-${counter}`;
      existingSlug = await prisma.user.findUnique({ where: { slug: newSlug } });
      if (!existingSlug) {
        slug = newSlug;
      }
      counter++;
    }

    const user = await prisma.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
        slug,
      },
    });

    return new Response(JSON.stringify({ success: true }), { status: 201 });
  } catch (error) {
    console.error("Signup error:", error);
    return new Response(JSON.stringify({ error: "Something went wrong" }), {
      status: 500,
    });
  }
}
