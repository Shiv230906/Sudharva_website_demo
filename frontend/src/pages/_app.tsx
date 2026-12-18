import "@/styles/globals.css";
import type { AppProps } from "next/app";
import { Header } from "../components/Header";

export default function App({ Component, pageProps }: AppProps) {
  return (
    <div className="min-h-screen text-slate-800 flex flex-col font-sans">
      <Header />
      <Component {...pageProps} />
    </div>
  );
}
