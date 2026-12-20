"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  const p = usePathname();
  return <Link href={href} className={p === href || p.startsWith(href + "/") ? "on" : ""}>{children}</Link>;
}
