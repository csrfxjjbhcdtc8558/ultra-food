import { getPageContext } from "@/lib/page-context";
import { pickLocalized } from "@/lib/localized";
import { SectionHead } from "@/components/SectionHead";
import { getMessages } from "@/i18n/config";
import { flatten } from "@/i18n/format-keys";
import { isSupabaseConfigured } from "@/lib/supabase/browser";
import { AdminReceivers } from "@/components/receiver/AdminReceivers";
import { AdminSupport } from "@/components/support/AdminSupport";

type PageProps = { params: Promise<{ locale: string }> };

export default async function AdminPage({ params }: PageProps) {
  const { locale } = await params;
  const { t, fmt, country, city, data } = await getPageContext(locale);
  const fallback = country.default_language;

  const label = (value: Record<string, string> | null | undefined) => pickLocalized(value, locale, fallback);
  const categoryLabel = (key: string) => label(data.categories.find((row) => row.key === key)?.names) || key;
  const scopeLabel = (scope: string) =>
    scope === "global" ? t("admin.scopeGlobal") : scope === "country" ? t("admin.scopeCountry") : t("admin.scopeCity");

  return (
    <div className="stack gap-28">
      <div className="stack gap-6">
        <div className="row">
          <span className="eyebrow">{t("nav.admin")}</span>
          <span className="chip">
            {t("common.dataSource")}:{" "}
            {data.source === "database" ? t("common.dataSourceDatabase") : t("common.dataSourceFixtures")}
          </span>
        </div>
        <h1>{t("admin.title")}</h1>
        <p className="muted">{t("admin.subtitle")}</p>
      </div>

      <section>
        <SectionHead title={t("admin.countriesTitle")} subtitle={t("admin.countriesSubtitle")} />
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{t("admin.colName")}</th>
                <th>{t("admin.colIso")}</th>
                <th>{t("admin.colPhone")}</th>
                <th>{t("admin.colLanguage")}</th>
                <th>{t("admin.colCurrency")}</th>
                <th>{t("admin.colTimezone")}</th>
                <th>{t("admin.colUnits")}</th>
                <th>{t("admin.colStatus")}</th>
              </tr>
            </thead>
            <tbody>
              {data.countries.map((row) => (
                <tr key={row.id}>
                  <td>
                    <div className="cell-title">{label(row.names) || row.name_en}</div>
                    <div className="cell-sub">{row.name_en}</div>
                  </td>
                  <td className="mono ltr">{row.iso_code}</td>
                  <td className="num"><span className="ltr">{row.phone_code}</span></td>
                  <td>{row.default_language}</td>
                  <td>{row.currency}</td>
                  <td className="mono tiny ltr">{row.timezone}</td>
                  <td className="tiny">
                    {row.distance_unit} / {row.weight_unit}
                  </td>
                  <td>
                    <span className={`badge ${row.is_active ? "badge--on" : "badge--off"}`}>
                      {row.is_active ? t("common.active") : t("common.inactive")}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <SectionHead title={t("admin.citiesTitle")} subtitle={t("admin.citiesSubtitle")} />
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{t("admin.colName")}</th>
                <th>{t("admin.colCountry")}</th>
                <th>{t("admin.colCoords")}</th>
                <th>{t("admin.colStatus")}</th>
              </tr>
            </thead>
            <tbody>
              {data.cities.map((row) => {
                const owner = data.countries.find((item) => item.id === row.country_id);
                return (
                  <tr key={row.id}>
                    <td>
                      <div className="cell-title">{label(row.names) || row.name}</div>
                      <div className="cell-sub mono tiny ltr">{row.id}</div>
                    </td>
                    <td>{owner ? label(owner.names) || owner.name_en : "—"}</td>
                    <td className="num tiny">
                      <span className="ltr">
                        {fmt.number(row.lat)}, {fmt.number(row.lng)}
                      </span>
                    </td>
                    <td>
                      <span className={`badge ${row.is_active ? "badge--on" : "badge--off"}`}>
                        {row.is_active ? t("common.active") : t("common.inactive")}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <SectionHead title={t("admin.rulesTitle")} subtitle={t("admin.rulesSubtitle")} />
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{t("common.category")}</th>
                <th>{t("admin.colMaxHours")}</th>
                <th>{t("admin.colSealed")}</th>
                <th>{t("admin.colAllowedDonors")}</th>
                <th>{t("home.safetyDisclaimer")}</th>
              </tr>
            </thead>
            <tbody>
              {data.safetyRules.map((rule) => (
                <tr key={rule.id}>
                  <td className="cell-title">{categoryLabel(rule.category)}</td>
                  <td className="num">
                    {fmt.number(rule.max_hours_after_cooking)} {t("common.hours")}
                  </td>
                  <td>{rule.requires_sealed_packaging ? t("common.yes") : t("common.no")}</td>
                  <td>
                    <div className="badge-row">
                      {rule.allowed_donor_types.map((donor) => (
                        <span key={donor} className="badge">
                          {donor}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="small muted" style={{ maxWidth: 320 }}>
                    {label(rule.required_disclaimer_text)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <SectionHead title={t("admin.rolesTitle")} subtitle={t("admin.rolesSubtitle")} />
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{t("admin.colRole")}</th>
                <th>{t("admin.colScope")}</th>
                <th>{t("admin.colPermissions")}</th>
              </tr>
            </thead>
            <tbody>
              {data.roles.map((role) => (
                <tr key={role.id}>
                  <td className="cell-title">{label(role.names)}</td>
                  <td>
                    <span className="chip">{scopeLabel(role.scope)}</span>
                  </td>
                  <td>
                    <div className="badge-row">
                      {role.permissions.map((permission) => {
                        const description = data.permissions.find((row) => row.key === permission);
                        return (
                          <span key={permission} className="badge" title={permission}>
                            {description ? label(description.description) : permission}
                          </span>
                        );
                      })}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <SectionHead title={t("admin.receiversTitle")} subtitle={t("admin.receiversSubtitle")} />
        <AdminReceivers
          msgs={flatten(getMessages(locale))}
          cityId={city.id}
          types={data.receiverTypes
            .filter((type) => type.country_id === null || type.country_id === country.id)
            .map((type) => ({ key: type.key, label: label(type.names) || type.key }))}
          demoMode={!isSupabaseConfigured()}
        />
      </section>

      <section>
        <SectionHead title={t("support.adminTitle")} subtitle={t("support.adminSubtitle")} />
        <AdminSupport msgs={flatten(getMessages(locale))} cityId={city.id} demoMode={!isSupabaseConfigured()} />
      </section>

      <section>
        <SectionHead title={t("admin.phase2Title")} />
        <div className="grid grid--cards">
          <div className="phase2 stack gap-6">
            <div className="row">
              <h3>{t("admin.communityPoints")}</h3>
              <span className="chip">{t("common.phase2")}</span>
            </div>
            <p className="small muted">{t("admin.communityPointsDesc")}</p>
            <p className="tiny faint mono">community_points · city_id · geography(Point,4326)</p>
          </div>
          <div className="phase2 stack gap-6">
            <div className="row">
              <h3>{t("admin.emergencies")}</h3>
              <span className="chip">{t("common.phase2")}</span>
            </div>
            <p className="small muted">{t("admin.emergenciesDesc")}</p>
            <p className="tiny faint mono">emergencies · area_polygon · geography(Polygon,4326)</p>
          </div>
        </div>
      </section>
    </div>
  );
}
