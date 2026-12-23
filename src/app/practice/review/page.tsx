import type { Metadata } from "next";
import { ReviewDue } from "@/components/practice/ReviewDue";
export const metadata: Metadata = { title: "Due today" };
export default function Page() { return <ReviewDue />; }
