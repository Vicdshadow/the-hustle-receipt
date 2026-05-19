"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";

function SuccessContent({ creatorSlug }: { creatorSlug: string }) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [status, setStatus] = useState<"verifying" | "success" | "error">("verifying");
  const [message, setMessage] = useState("Verifying your payment...");

  useEffect(() => {
    const statusParam = searchParams.get("status");
    const tx_ref = searchParams.get("tx_ref");
    const transaction_id = searchParams.get("transaction_id");

    if (!tx_ref || !transaction_id || statusParam !== "successful") {
      setStatus("error");
      setMessage("Invalid transaction details or payment was not successful.");
      return;
    }

    const verifyTransaction = async () => {
      try {
        const res = await fetch("/api/tips/verify", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ transaction_id, tx_ref }),
        });

        const data = await res.json();

        if (res.ok && data.success) {
          setStatus("success");
          setMessage("Your tip was successfully processed. Thank you!");
        } else {
          setStatus("error");
          setMessage(data.error || "Verification failed. Please contact support.");
        }
      } catch (err) {
        setStatus("error");
        setMessage("An error occurred during verification.");
      }
    };

    verifyTransaction();
  }, [searchParams]);

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8 bg-white p-8 rounded-xl shadow-sm border border-gray-100 text-center">
        {status === "verifying" && (
          <div>
            <div className="mx-auto h-16 w-16 text-blue-500 animate-spin rounded-full border-4 border-solid border-current border-r-transparent mb-4"></div>
            <h2 className="text-2xl font-bold text-gray-900">Verifying...</h2>
            <p className="mt-2 text-gray-600">{message}</p>
          </div>
        )}

        {status === "success" && (
          <div>
            <div className="mx-auto h-16 w-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center text-3xl mb-4">
              ✓
            </div>
            <h2 className="text-2xl font-bold text-gray-900">Payment Successful!</h2>
            <p className="mt-2 text-gray-600">{message}</p>
            <div className="mt-8">
              <Link
                href={`/tip/${creatorSlug}`}
                className="text-blue-600 hover:underline font-medium"
              >
                Return to {creatorSlug}'s page
              </Link>
            </div>
          </div>
        )}

        {status === "error" && (
          <div>
            <div className="mx-auto h-16 w-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center text-3xl mb-4">
              ✕
            </div>
            <h2 className="text-2xl font-bold text-gray-900">Payment Failed</h2>
            <p className="mt-2 text-gray-600">{message}</p>
            <div className="mt-8">
              <Link
                href={`/tip/${creatorSlug}`}
                className="inline-flex justify-center py-3 px-4 border border-transparent text-sm font-medium rounded-lg text-white bg-blue-600 hover:bg-blue-700"
              >
                Try Again
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function SuccessPage({ params }: { params: { "creator-slug": string } }) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-gray-50 flex items-center justify-center"><p>Loading...</p></div>}>
      <SuccessContent creatorSlug={params["creator-slug"]} />
    </Suspense>
  );
}
