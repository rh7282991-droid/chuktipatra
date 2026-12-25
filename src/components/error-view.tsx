"use client";

import { useEffect } from "react";

export function ErrorView({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-6 text-center" role="alert">
      <h1 className="display text-3xl">কিছু একটা সমস্যা হয়েছে</h1>
      <p className="mt-3 text-slate-600">আপনার তথ্য ঠিক আছে। আবার চেষ্টা করুন।</p>
      <p className="mt-1 text-sm text-slate-500">Something went wrong. Please try again.</p>
      <button type="button" onClick={() => retry()} className="btn-primary mt-7 px-5 py-2.5">
        আবার চেষ্টা করুন
      </button>
    </div>
  );
}
