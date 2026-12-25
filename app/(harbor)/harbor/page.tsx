"use client";
import { useEffect } from "react";

export default function HarborPage() {
  useEffect(() => {
    let active = true;
    async function init() {
      await import("../../../lib/harbor/tides.js");
      const ui = await import("../../../lib/harbor/interface.mjs");
      if (active) await ui.start();
    }
    init().catch(() => {
      const a = document.getElementById("atlas");
      if (active && a) {
        a.innerHTML = '<main><h1>해도를 불러오지 못했어요</h1><button onclick="location.reload()">다시 열기</button></main>';
      }
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div id="atlas">
      <div className="loader" aria-label="준비 중">✦</div>
    </div>
  );
}
