"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { announceCourseAnchor } from "@/lib/course-anchor";

/** Old address of a chapter or lesson that moved. The site is a static export, so the redirect runs in the browser. */
export function Moved({ href }: { href: string }) {
  const router = useRouter();
  useEffect(() => { router.replace(href); announceCourseAnchor(href); }, [href, router]);
  return <p className="mx-auto max-w-[46rem] py-10 text-[15px] text-muted">This page moved. <Link href={href}>Go to its new place</Link>.</p>;
}
