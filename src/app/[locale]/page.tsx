import Link from "next/link";
import { getPageContext } from "@/lib/page-context";
import { pickLocalized } from "@/lib/localized";
import { rulesForCountry } from "@/lib/repositories/regions";
import { loadImpact } from "@/lib/repositories/impact";
import { Stat } from "@/components/Stat";
import { SectionHead } from "@/components/SectionHead";
import { DisclaimerGate } from "@/components/DisclaimerGate";

type PageProps = { params: Promise<{ locale: string }> };

export default async function HomePage({ params }: PageProps) {
  const { locale } = await params;
  const { t, fmt, country, city, data } = await getPageContext(locale);

  const countryName = pickLocalized(country.names, locale, country.default_language);
  const cityName = pickLocalized(city.names, locale, country.default_language);
  const rules = rulesForCountry(data, country.id);
  const cookedRule = rules.find((rule) => rule.category === "cooked_meal") ?? rules[0];
  const impact = loadImpact();
  const categoryNames = data.categories;

  const disclaimer = cookedRule
    ? pickLocalized(cookedRule.required_disclaimer_text, locale, country.default_language)
    : "";

  const co2Avoided = impact.meals * country.co2_factor_kg_per_meal;
  const sampleHoursAgo = new Date(Date.now() - 3 * 60 * 60 * 1000);

  return (
    <div className="stack gap-28">
      <section className="hero stack gap-6">
        <div className="row">
          <span className="eyebrow">{t("home.eyebrow")}</span>
          <span className="chip chip--brand">
            {cityName} · {countryName}
          </span>
        </div>
        <h1 className="hero__title">{t("home.title")}</h1>
        <p className="hero__sub">{t("home.subtitle")}</p>
        <div className="row" style={{ marginBlockStart: 12 }}>
          <Link className="btn btn--primary" href={`/${locale}/offers/new/`}>
            {t("home.ctaPrimary")}
          </Link>
          <Link className="btn btn--ghost" href={`/${locale}/receivers`}>
            {t("home.ctaSecondary")}
          </Link>
        </div>
      </section>

      <section className="grid grid--stats">
        <Stat value={fmt.compact(impact.meals)} label={t("home.stats.meals")} />
        <Stat value={fmt.number(impact.donors)} label={t("home.stats.donors")} />
        <Stat value={fmt.number(impact.receivers)} label={t("home.stats.receivers")} />
        <Stat value={fmt.number(co2Avoided)} label={t("home.stats.co2")} />
      </section>

      <section className="grid grid--two">
        <div className="card card--accent stack gap-14" id="publish">
          <div className="between">
            <h2>{t("home.publishTitle")}</h2>
            <span className="chip chip--accent">{country.currency}</span>
          </div>
          <p className="small muted">
            {t("home.publishSubtitle", {
              city: cityName,
              hours: fmt.number(cookedRule?.max_hours_after_cooking ?? 0),
            })}
          </p>
          <p className="tiny faint">{t("home.publishGateHint", { country: countryName })}</p>
          <DisclaimerGate
            title={t("home.publishDisclaimer")}
            disclaimer={disclaimer}
            acceptLabel={t("home.publishAccept")}
            buttonLabel={t("home.publishButton")}
            blockedLabel={t("home.publishBlocked")}
            href={`/${locale}/offers/new/`}
          />
        </div>

        <div className="card stack gap-10">
          <div className="between">
            <h2>{t("home.safetyTitle", { country: countryName })}</h2>
            <span className="chip ltr">{country.iso_code}</span>
          </div>
          <p className="small muted">{t("home.safetySubtitle")}</p>
          <ul className="list">
            {rules.map((rule) => (
              <li key={rule.id} className="list-item">
                <span className="list-item__index num">{fmt.number(rule.max_hours_after_cooking)}</span>
                <div className="stack gap-6">
                  <span className="strong">
                    {pickLocalized(
                      categoryNames.find((category) => category.key === rule.category)?.names,
                      locale,
                      country.default_language,
                    ) || rule.category}
                  </span>
                  <span className="tiny faint">
                    {t("common.hours")}
                    {rule.requires_sealed_packaging ? ` · ${t("home.safetyPackaging")}` : ""}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="card stack gap-14">
        <SectionHead title={t("home.formatsTitle")} subtitle={t("home.formatsSubtitle")} />
        <div className="table-wrap">
          <table>
            <tbody>
              <tr>
                <td className="cell-sub">{t("home.formatsNumber")}</td>
                <td className="num">{fmt.number(12840)}</td>
                <td className="cell-sub">{t("home.formatsCurrency")}</td>
                <td className="num">{fmt.currency(1450.5)}</td>
              </tr>
              <tr>
                <td className="cell-sub">{t("home.formatsDate")}</td>
                <td className="num">{fmt.date(new Date())}</td>
                <td className="cell-sub">{t("home.formatsDateTime")}</td>
                <td className="num">{fmt.dateTime(new Date())}</td>
              </tr>
              <tr>
                <td className="cell-sub">{t("home.formatsRelative")}</td>
                <td className="num">{fmt.relative(sampleHoursAgo)}</td>
                <td className="cell-sub">{t("home.formatsPercent")}</td>
                <td className="num">{fmt.percent(0.72)}</td>
              </tr>
              <tr>
                <td className="cell-sub">{t("home.formatsWeight")}</td>
                <td className="num">{fmt.weight(18.4)}</td>
                <td className="cell-sub">{t("home.formatsDistance")}</td>
                <td className="num">{fmt.distance(4.2)}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="tiny faint">
          {t("common.dataSource")}: {data.source === "database" ? t("common.dataSourceDatabase") : t("common.dataSourceFixtures")}
        </p>
      </section>
    </div>
  );
}
