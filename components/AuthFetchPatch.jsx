'use client';
import { useEffect } from "react";
import { auth } from "@/lib/firebase";
import { notify } from "@/lib/notify";

export default function AuthFetchPatch() {
  useEffect(() => {
    if (window.__ncFetchPatched) return;
    window.__ncFetchPatched = true;
    const original = window.fetch.bind(window);

    window.fetch = async (input, init = {}) => {
      const url = typeof input === "string" ? input : input?.url || "";
      const isAi = url.startsWith("/api/") && !url.startsWith("/api/db");

      if (isAi && auth.currentUser) {
        try {
          const token = await auth.currentUser.getIdToken();
          const headers = new Headers(init.headers || {});
          if (!headers.has("Authorization")) headers.set("Authorization", "Bearer " + token);
          init = { ...init, headers };
        } catch (e) {}
      }

      const res = await original(input, init);
      if (isAi && [401, 422, 429].includes(res.status)) {
        try {
          const j = await res.clone().json();
          if (j?.error) notify(j.error);
        } catch (e) {}
      }
      return res;
    };
  }, []);
  return null;
}