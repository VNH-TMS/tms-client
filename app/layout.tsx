import type { Metadata } from "next";
import "./fonts/fonts.css";
import "./globals.css";
import { ThemeLocaleProvider } from "./components/ThemeLocaleContext";

export const metadata: Metadata = {
  title: "VNH-TMS | Hệ thống Quản lý Công việc",
  description:
    "Nền tảng quản lý dự án, phân công công việc và cộng tác đội nhóm chuẩn doanh nghiệp",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "VNH-TMS",
  },
  icons: {
    icon: "/icons/icon-192.png",
    apple: "/icons/apple-touch-icon.png",
  },
};

const themeInitScript = `
(function() {
  try {
    var t = localStorage.getItem('tms_theme');
    document.documentElement.dataset.theme = (t === 'dark') ? 'dark' : 'light';
    var l = localStorage.getItem('tms_locale');
    if (l === 'en' || l === 'vi') document.documentElement.lang = l;
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <head>
        <meta name="theme-color" content="#4F46E5" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <link rel="manifest" href="/manifest.json" />
        <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <link
          rel="stylesheet"
          href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css"
        />
      </head>
      <body>
        <ThemeLocaleProvider>{children}</ThemeLocaleProvider>
      </body>
    </html>
  );
}
