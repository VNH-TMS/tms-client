"use client";

import { Suspense } from "react";
import GroupTasksBoard from "./GroupTasksBoard";

export default function GroupTasksPage() {
  return (
    <Suspense fallback={<div style={{ padding: "3rem", textAlign: "center", color: "#9ca3af" }}>Đang tải...</div>}>
      <GroupTasksBoard />
    </Suspense>
  );
}
