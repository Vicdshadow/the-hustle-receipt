"use client";

import { useSession, signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect } from "react";

type Tip = {
  id: string;
  amount: number;
  name: string | null;
  message: string | null;
  createdAt: string;
};

export default function Dashboard() {
  const { data: session, status } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login");
    }
  }, [status, router]);

  const { data: tips, isLoading } = useQuery<Tip[]>({
    queryKey: ["tips"],
    queryFn: async () => {
      const res = await fetch("/api/tips");
      if (!res.ok) throw new Error("Failed to fetch tips");
      return res.json();
    },
    enabled: status === "authenticated",
    staleTime: 5 * 60 * 1000, // 5 minutes stale time
    refetchOnWindowFocus: true,
  });

  if (status === "loading" || status === "unauthenticated") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <p className="text-gray-500">Loading...</p>
      </div>
    );
  }

  const totalTips = tips?.reduce((acc, tip) => acc + tip.amount, 0) || 0;
  const tipUrl = `${process.env.NEXT_PUBLIC_NEXTAUTH_URL || window.location.origin}/tip/${session?.user?.slug}`;

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <h1 className="text-xl font-bold text-gray-900">Dashboard</h1>
          <div className="flex items-center gap-4">
            <span className="text-sm text-gray-600 font-medium">
              Hello, {session?.user?.name}
            </span>
            <button
              onClick={() => signOut({ callbackUrl: "/" })}
              className="text-sm font-medium text-red-600 hover:text-red-500 transition"
            >
              Log out
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8 p-6 bg-blue-600 rounded-xl text-white shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-blue-100 font-medium mb-1">Your Tip Page</h2>
            <Link
              href={`/tip/${session?.user?.slug}`}
              className="text-lg font-bold hover:underline"
              target="_blank"
            >
              {tipUrl}
            </Link>
          </div>
          <button
            onClick={() => {
              navigator.clipboard.writeText(tipUrl);
              alert("Copied to clipboard!");
            }}
            className="px-4 py-2 bg-white/20 hover:bg-white/30 rounded-lg text-sm font-medium transition"
          >
            Copy Link
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
            <h3 className="text-gray-500 text-sm font-medium mb-2">Total Received</h3>
            <p className="text-3xl font-bold text-gray-900">
              ₦{totalTips.toLocaleString()}
            </p>
          </div>
          <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
            <h3 className="text-gray-500 text-sm font-medium mb-2">Number of Tips</h3>
            <p className="text-3xl font-bold text-gray-900">{tips?.length || 0}</p>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="px-6 py-5 border-b border-gray-100">
            <h3 className="text-lg font-medium text-gray-900">Recent Tips</h3>
          </div>
          
          {isLoading ? (
            <div className="p-6 text-center text-gray-500">Loading tips...</div>
          ) : tips && tips.length > 0 ? (
            <ul className="divide-y divide-gray-100">
              {tips.map((tip) => (
                <li key={tip.id} className="p-6 hover:bg-gray-50 transition">
                  <div className="flex items-center justify-between mb-2">
                    <p className="font-medium text-gray-900">
                      {tip.name || "Anonymous"}
                    </p>
                    <p className="font-bold text-green-600">
                      ₦{tip.amount.toLocaleString()}
                    </p>
                  </div>
                  {tip.message && (
                    <p className="text-gray-600 text-sm mb-2 italic">"{tip.message}"</p>
                  )}
                  <p className="text-xs text-gray-400">
                    {new Date(tip.createdAt).toLocaleString()}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <div className="p-12 text-center">
              <p className="text-gray-500">No tips yet. Share your link to get started!</p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
