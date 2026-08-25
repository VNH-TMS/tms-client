"use client";

import { useEffect, useState } from "react";
import { ChatPanel } from "@/app/components/ChatPanel";

function userNameFromCookie(): string {
  const nameCookie = document.cookie
    .split("; ")
    .find((cookie) => cookie.startsWith("tms_user_name="));

  return nameCookie
    ? decodeURIComponent(nameCookie.split("=").slice(1).join("="))
    : "User";
}

export default function ChatPage() {
  const [userName, setUserName] = useState("User");

  useEffect(() => {
    setUserName(userNameFromCookie());
  }, []);

  return <ChatPanel userName={userName} fullPage />;
}
