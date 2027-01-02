import { redirect } from "next/navigation";

// The old per-industry demo pages now open the one shared demo with that sample business picked,
// so the time limit and privacy note are written once (CLAIMS.demo).
export default async function Try({ params }: { params: Promise<{ industry: string }> }) {
  const { industry } = await params;
  redirect(`/ar/demo?d=${encodeURIComponent(industry)}`);
}
