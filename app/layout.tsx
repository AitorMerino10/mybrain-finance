import type { Metadata, Viewport } from "next";
import "./globals.css";
import { SyncUserProfile } from "@/components/sync-user-profile";
import PwaRegister from "@/components/PwaRegister";
import SplashScreen from "@/components/SplashScreen";
import SectionTransitionHost from "@/components/SectionTransition";
import { splashStartupImages } from "@/lib/app-splash";

export const metadata: Metadata = {
  title: "MyBrain finance",
  description: "Gestión inteligente de finanzas personales y familiares",
  applicationName: "MyBrain finance",
  appleWebApp: { capable: true, title: "MyBrain", statusBarStyle: "black", startupImage: splashStartupImages },
  icons: { icon: "/icono/rounded/192?v=3", apple: "/icono/1024?v=3" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#121418",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body className="font-sans antialiased">
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{if(localStorage.getItem('mybrain:sidebar')==='collapsed')document.documentElement.dataset.sidebar='collapsed'}catch(e){}",
          }}
        />
        <SplashScreen />
        <SyncUserProfile />
        <PwaRegister />
        {children}
        <SectionTransitionHost />
      </body>
    </html>
  );
}
