import type { Metadata } from "next";
import { LoanDetail } from "@/components/LoanDetail";

export const metadata: Metadata = { title: "Loan" };

export default async function Page({ params }: PageProps<"/loans/[loanId]">) {
  return <LoanDetail loanId={(await params).loanId} />;
}
