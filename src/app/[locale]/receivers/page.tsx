import { getPageContext } from "@/lib/page-context";
import { pickLocalized } from "@/lib/localized";
import { receiverTypesForCountry } from "@/lib/repositories/regions";

type PageProps = { params: Promise<{ locale: string }> };

export default async function ReceiversPage({ params }: PageProps) {
  const { locale } = await params;
  const { t, country, data } = await getPageContext(locale);
  const fallback = country.default_language;
  const types = receiverTypesForCountry(data, country.id);

  return (
    <div className="stack gap-28">
      <div className="stack gap-6">
        <span className="eyebrow">{t("nav.receivers")}</span>
        <h1>{t("receivers.title")}</h1>
        <p className="muted" style={{ maxWidth: "70ch" }}>
          {t("receivers.subtitle")}
        </p>
      </div>

      <div className="grid grid--cards">
        {types.map((type) => (
          <article key={type.id} className="card stack gap-10">
            <div className="between">
              <h2>{pickLocalized(type.names, locale, fallback)}</h2>
              <span className={`badge ${type.country_id ? "badge--off" : "badge--on"}`}>
                {type.country_id ? t("receivers.scopeCountry") : t("receivers.scopeGlobal")}
              </span>
            </div>
            <span className="tiny faint mono">{type.key}</span>
            <hr className="hr" />
            <span className="tiny strong muted">{t("receivers.requiredDocuments")}</span>
            {type.requires_documents.length ? (
              <ul className="list">
                {type.requires_documents.map((document, index) => (
                  <li key={index} className="list-item">
                    <span className="list-item__index">{index + 1}</span>
                    <span className="small">{pickLocalized(document, locale, fallback)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <span className="small faint">{t("receivers.noDocuments")}</span>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
