import type { Metadata } from "next";
import { ToolDetail } from "@/components/ToolDetail";

export const metadata: Metadata = { title: "Tool" };

export default async function Page({ params }: PageProps<"/tools/[toolId]">) {
  return <ToolDetail toolId={(await params).toolId} />;
}
