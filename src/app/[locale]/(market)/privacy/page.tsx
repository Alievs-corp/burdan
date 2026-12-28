import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { fmtDate } from "@/lib/format";
import { PRIVACY, PRIVACY_DATE, PRIVACY_EMAIL } from "@/lib/privacy";
import { alternates } from "@/lib/site";

type Props = { params: Promise<{ locale: string }> };
const policy = (locale: string) => PRIVACY[routing.locales.find((l) => l === locale) ?? routing.defaultLocale];

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const p = policy(locale);
  return { title: p.title, description: p.intro, alternates: alternates(locale, "/privacy") };
}

export default async function PrivacyPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const p = policy(locale);
  return (
    <article className="mx-auto max-w-[760px] px-4 py-10 text-[16px] leading-[1.6] sm:px-6 md:py-16">
      <h1 className="text-[28px] font-semibold leading-[1.15] tracking-[-0.03em] sm:text-[36px]">{p.title}</h1>
      <p className="mt-2 text-[14px] text-foggy">
        {p.updated}: <time dateTime={PRIVACY_DATE.slice(0, 10)}>{fmtDate(PRIVACY_DATE, locale)}</time>
      </p>
      <p className="mt-6">{p.intro}</p>
      {p.parts.map(([title, items]) => (
        <section key={title} className="mt-10">
          <h2 className="text-[20px] font-semibold tracking-[-0.02em]">{title}</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5">
            {items.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </section>
      ))}
      <p className="mt-10 border-t border-hair pt-6">
        {p.contact}{" "}
        <a href={`mailto:${PRIVACY_EMAIL}`} className="font-medium underline underline-offset-2">
          {PRIVACY_EMAIL}
        </a>
      </p>
    </article>
  );
}
