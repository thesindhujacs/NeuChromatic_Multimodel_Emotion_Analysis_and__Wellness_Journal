import "./globals.css";
import Footer from "@/components/Footer";
import VerifyBanner from "@/components/VerifyBanner";
import AuthFetchPatch from "@/components/AuthFetchPatch";
import GlobalExtras from "@/components/GlobalExtras";

export const metadata = {
  title: "NeuChromatic",
  description: "Understand your emotions through art, color and words",
  manifest: "/manifest.json",
};

export const viewport = {
  themeColor: "#7C3AED",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>
        <AuthFetchPatch />
        <VerifyBanner />
        {children}
        <Footer />
        <GlobalExtras />
      </body>
    </html>
  );
}