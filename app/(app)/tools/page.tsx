import type { Metadata } from "next";
import { ToolBoard } from "@/components/ToolBoard";

export const metadata: Metadata = { title: "Tool board" };

export default function Page() {
  return <ToolBoard />;
}
