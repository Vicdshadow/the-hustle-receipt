import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import TipForm from "./TipForm";

export default async function TipPage({ params }: { params: { "creator-slug": string } }) {
  const slug = params["creator-slug"];
  
  const creator = await prisma.user.findUnique({
    where: { slug },
    select: { id: true, name: true, slug: true }
  });

  if (!creator) {
    notFound();
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8 bg-white p-8 rounded-xl shadow-sm border border-gray-100">
        <div className="text-center">
          <div className="mx-auto h-20 w-20 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-3xl font-bold mb-4">
            {creator.name?.charAt(0) || "U"}
          </div>
          <h2 className="mt-2 text-3xl font-extrabold text-gray-900">
            Support {creator.name}
          </h2>
          <p className="mt-2 text-sm text-gray-600">
            Send a tip to show your appreciation for their work.
          </p>
        </div>
        
        <TipForm creatorSlug={creator.slug} />
      </div>
    </div>
  );
}
