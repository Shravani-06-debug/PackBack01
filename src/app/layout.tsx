import { cookies } from "next/headers";
import "./style.css";
import { Recycle } from "lucide-react";
export const metadata = { title: "PackBack • Neighbourhood recovery" };
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const lang = (await cookies()).get("language")?.value;
  return (
    <html lang={lang === "hi" || lang === "mr" ? lang : "en"}>
      <body>
        <header>
          <div className="flex items-center gap-2">
            <Recycle size={30} />
            <a href="/">PackBack</a>
            <small className="ml-auto">Demo data</small>
          </div>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
