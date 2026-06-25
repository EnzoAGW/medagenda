"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/store/auth";

export default function Home() {
  const { token, role } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!token) { router.replace("/login"); return; }
    if (role === "medico") router.replace("/medico");
    else if (role === "admin") router.replace("/admin");
    else router.replace("/consultas");
  }, [token, role, router]);

  return null;
}
