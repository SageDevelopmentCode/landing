import { notFound } from "next/navigation";
import Image from "next/image";
import GardenRoot from "@/app/_garden/GardenRoot";
import { SHARE_CARDS } from "./cards";

/** Shows each exported link preview the way people see it. Development only. */
export default function Page() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <GardenRoot>
      <main className="mx-auto max-w-5xl px-8 py-12">
        <h1 className="sf-display text-5xl">Link previews</h1>
        <div className="mt-10 grid gap-12">
          {Object.entries(SHARE_CARDS).map(([key, { share }]) => (
            <section key={key}>
              <h2 className="sf-display mb-4 text-2xl">{share.path}</h2>
              <div className="flex items-start gap-10">
                <figure className="w-[330px] shrink-0">
                  <div className="overflow-hidden rounded-[20px] bg-[#e9e9eb] font-sans">
                    <Image src={share.image} alt={share.alt} width={1200} height={630} unoptimized />
                    <div className="px-3.5 pb-3 pt-2.5">
                      <p className="text-[14px] font-semibold leading-tight text-black">{share.title}</p>
                      <p className="mt-1 text-[12px] text-black/60">sagefield.co</p>
                    </div>
                  </div>
                  <figcaption className="mt-2 text-sm text-[var(--sf-soft)]">Text message</figcaption>
                </figure>
                <figure className="w-[500px] shrink-0">
                  <div className="overflow-hidden border border-black/10 bg-white font-sans">
                    <Image src={share.image} alt="" width={1200} height={630} unoptimized />
                    <div className="bg-[#f0f2f5] px-4 py-3">
                      <p className="text-[12px] text-black/60">sagefield.co</p>
                      <p className="text-[16px] font-semibold leading-snug text-black">{share.title}</p>
                      <p className="truncate text-[14px] text-black/60">{share.description}</p>
                    </div>
                  </div>
                  <figcaption className="mt-2 text-sm text-[var(--sf-soft)]">Social post</figcaption>
                </figure>
              </div>
            </section>
          ))}
        </div>
      </main>
    </GardenRoot>
  );
}
