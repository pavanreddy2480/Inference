import type { Metadata } from "next";
import { MockRound } from "@/components/practice/MockRound";
export const metadata: Metadata = { title: "Mock round" };
export default function Page() { return <MockRound />; }
