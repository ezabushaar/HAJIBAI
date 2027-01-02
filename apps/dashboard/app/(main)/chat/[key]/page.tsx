import { notFound } from "next/navigation";
import { WebChat } from "@/components/web-chat";
import { adminDb } from "@/lib/server/admin-db";

export const metadata = { title: "Chat", robots: { index: false } };

// The chat window a business puts on its own website (inside the widget's frame, or opened directly).
export default async function ChatPage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(key)) notFound();
  const { data } = await adminDb().from("receptionist_configs").select("display_name, chat_enabled, published").eq("chat_key", key).maybeSingle();
  if (!data?.chat_enabled || !data.published) notFound();
  return <WebChat chatKey={key} business={String(data.display_name ?? "")} />;
}
