import type { City } from "../data/cities";
import type { Restaurant } from "../data/types";
import { LOCALES, pagePath, restaurantPath, type Locale, type PageKey } from "../i18n/locale";
import { MESSAGES } from "../i18n/messages";

export interface PageMeta {
  title: string;
  description: string;
  canonical: string;
  /** The page's language, for `og:locale` and `<html lang>`. */
  locale: Locale;
  /** The same page in every language, for the hreflang links. */
  alternates: Record<Locale, string>;
  ogImage?: string;
  ogImageAlt?: string;
  ogImageWidth?: number;
  ogImageHeight?: number;
  ogImageType?: string;
  jsonLd?: Record<string, unknown>;
}

export const OG_LOCALES: Record<Locale, string> = { fr: "fr_FR", en: "en_GB" };

function siteRoot(siteUrl: string): string {
  return siteUrl.replace(/\/$/, "");
}

/** The one share image, on every page. Rendered by scripts/generate-share-image.ts. */
function shareImage(siteUrl: string, locale: Locale): Partial<PageMeta> {
  return {
    ogImage: `${siteRoot(siteUrl)}/og-image.png`,
    ogImageAlt: MESSAGES[locale].seo.shareImageAlt,
    ogImageWidth: 1200,
    ogImageHeight: 630,
    ogImageType: "image/png",
  };
}

function languageVersions(
  siteUrl: string,
  locale: Locale,
  pathIn: (locale: Locale) => string,
): Pick<PageMeta, "canonical" | "locale" | "alternates"> {
  const alternates = Object.fromEntries(
    LOCALES.map((each) => [each, `${siteRoot(siteUrl)}${pathIn(each)}`]),
  ) as Record<Locale, string>;
  return { canonical: alternates[locale], locale, alternates };
}

function pageVersions(siteUrl: string, page: PageKey, locale: Locale) {
  return languageVersions(siteUrl, locale, (each) => pagePath(page, each));
}

/** The landing page at `/` — explains the project; the map itself lives at `/carte/`. */
export function buildHomeMeta(siteUrl: string, locale: Locale = "fr"): PageMeta {
  const seo = MESSAGES[locale].seo;
  return {
    ...shareImage(siteUrl, locale),
    // Not the page's heading: this is what a search result, a tab or a shared link shows, so it
    // says what the site has ("menus", "allergènes") in the words people search with. No city
    // named on purpose: the site covers several, and more are coming.
    title: seo.homeTitle,
    description: seo.homeDescription,
    ...pageVersions(siteUrl, "home", locale),
    // The name Google shows above our results, instead of the bare domain. It reads it only from
    // the root of the domain, so `/en/` does not carry it.
    ...(locale === "fr" && {
      jsonLd: {
        "@context": "https://schema.org",
        "@type": "WebSite",
        name: MESSAGES.fr.siteName,
        alternateName: "sans-allergenes.fr",
        url: `${siteRoot(siteUrl)}/`,
      },
    }),
  };
}

export function buildMapMeta(siteUrl: string, locale: Locale = "fr"): PageMeta {
  const seo = MESSAGES[locale].seo;
  return {
    ...shareImage(siteUrl, locale),
    title: seo.mapTitle,
    description: seo.mapDescription,
    ...pageVersions(siteUrl, "map", locale),
  };
}

/** The map of one city: the same page as the map, which its title and its list make the city's. */
export function buildCityMapMeta(city: City, siteUrl: string, locale: Locale = "fr"): PageMeta {
  const seo = MESSAGES[locale].seo;
  return {
    ...shareImage(siteUrl, locale),
    title: seo.cityMapTitle(city.name),
    description: seo.cityMapDescription(city.name),
    ...pageVersions(siteUrl, city.page, locale),
  };
}

export function buildLegalMeta(siteUrl: string, locale: Locale = "fr"): PageMeta {
  const seo = MESSAGES[locale].seo;
  return {
    ...shareImage(siteUrl, locale),
    title: seo.legalTitle,
    description: seo.legalDescription,
    ...pageVersions(siteUrl, "legal", locale),
  };
}

export function buildPrivacyMeta(siteUrl: string, locale: Locale = "fr"): PageMeta {
  const seo = MESSAGES[locale].seo;
  return {
    ...shareImage(siteUrl, locale),
    title: seo.privacyTitle,
    description: seo.privacyDescription,
    ...pageVersions(siteUrl, "privacy", locale),
  };
}

/** Shared by the note, its search metadata and its teaser on the landing page. */
export const ALLERGENS_ONLINE_NOTE_TITLE = MESSAGES.fr.seo.noteTitle;
/** The note's date, shown under its title and given to search engines as its publication date. */
export const ALLERGENS_ONLINE_NOTE_DATE = "2026-10-08";
/** Written out rather than formatted from the ISO date, which would shift a day west of Paris. */
export const ALLERGENS_ONLINE_NOTE_DATE_LABEL = MESSAGES.fr.seo.noteDateLabel;

export function buildAllergensOnlineNoteMeta(siteUrl: string, locale: Locale = "fr"): PageMeta {
  const seo = MESSAGES[locale].seo;
  const title = seo.noteTitle;
  const versions = pageVersions(siteUrl, "allergensOnlineNote", locale);
  return {
    ...shareImage(siteUrl, locale),
    title: `${title} · ${MESSAGES[locale].siteName}`,
    description: seo.noteDescription,
    ...versions,
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: title,
      datePublished: ALLERGENS_ONLINE_NOTE_DATE,
      author: { "@type": "Person", name: "Julie Thiebaut" },
      inLanguage: locale,
      url: versions.canonical,
      // The English page is a translation of the French note, which stays the original.
      ...(locale === "en"
        ? {
            translationOfWork: {
              "@type": "Article",
              url: versions.alternates.fr,
              inLanguage: "fr",
            },
          }
        : {}),
    },
  };
}

/** Au-delà, Google coupe le titre d'un résultat ou le réécrit. */
const TITLE_MAX_LENGTH = 60;
/** Au-delà, Google coupe la description d'un résultat. */
const DESCRIPTION_MAX_LENGTH = 160;

/** Les villes à arrondissements : 75001 à 75020 (et 75116) pour Paris, 69001 à 69009 pour Lyon, 13001 à 13016 pour Marseille. */
const DISTRICT_CITIES = [
  { city: "Paris", prefix: "75", districts: 20 },
  { city: "Lyon", prefix: "69", districts: 9 },
  { city: "Marseille", prefix: "13", districts: 16 },
] as const;

function districtNumber(postalCode: string, prefix: string): number | undefined {
  if (!postalCode.startsWith(prefix)) return undefined;
  const code = Number(postalCode.slice(prefix.length));
  if (prefix === "75" && code === 116) return 16;
  return code >= 1 ? code : undefined;
}

/**
 * L'arrondissement, « Paris 9e », « Lyon 2e » ou « Paris 9th », lu dans le code postal : c'est
 * ainsi que les gens situent un restaurant dans une recherche (« orgasmeat 15e paris »). Ailleurs,
 * la ville.
 */
export function districtLabel(
  restaurant: Pick<Restaurant, "postalCode" | "city">,
  locale: Locale,
): string {
  for (const { city, prefix, districts } of DISTRICT_CITIES) {
    if (restaurant.city !== city) continue;
    const district = districtNumber(restaurant.postalCode, prefix);
    if (district === undefined || district > districts) continue;
    if (locale === "fr") return district === 1 ? `${city} 1er` : `${city} ${district}e`;
    const suffix =
      district >= 11 && district <= 13 ? "th" : (["th", "st", "nd", "rd"][district % 10] ?? "th");
    return `${city} ${district}${suffix}`;
  }
  return restaurant.city;
}

/**
 * Le titre d'une fiche, tel qu'il s'affiche dans un résultat de recherche ou un résumé d'IA : le
 * nom et l'arrondissement d'abord, comme les gens les tapent (« menu de kozy notre dame »), puis ce
 * que la page en dit. Il ne porte pas le nom du site : « 211 · Bar à Paris | Sans Allergènes » se
 * lit comme une promesse sur ce restaurant, même quand sa fiche n'a aucune information ; et seule
 * une fiche qui a la carte dit « menu ». Une enseigne présente deux fois dans le même
 * arrondissement, ou dans une même ville sans arrondissements, se distingue par sa rue, sinon ces
 * fiches auraient le même titre.
 */
function restaurantTitle(
  restaurant: Restaurant,
  catalog: readonly Restaurant[],
  locale: Locale,
): string {
  const seo = MESSAGES[locale].seo;
  const name = restaurant.name.trim().toLowerCase();
  const namesakes = catalog.filter(
    (other) => other.id !== restaurant.id && other.name.trim().toLowerCase() === name,
  );
  // Le libellé et non le code postal : 33000 et 33300 se lisent tous deux « Bordeaux ».
  const district = districtLabel(restaurant, locale);
  const sharesDistrict = namesakes.some((other) => districtLabel(other, locale) === district);
  // « Orgasmeat Paris 15e » dit déjà où il est.
  const namesDistrict = name.includes(districtLabel(restaurant, "fr").toLowerCase());
  const topic = restaurant.allergenInformationAvailable
    ? seo.restaurantTopicWith
    : seo.restaurantTopicWithout;
  // A space before the colon in French, none in English.
  const colon = locale === "fr" ? " :" : ":";

  if (sharesDistrict) return `${restaurant.name}, ${restaurant.address}${colon} ${topic}`;
  if (namesDistrict) return `${restaurant.name}${colon} ${topic}`;
  const title = `${restaurant.name} (${district})${colon} ${topic}`;
  // Un nom long perd son arrondissement plutôt que d'être coupé par Google, sauf s'il est le seul à
  // distinguer cette adresse d'une autre de l'enseigne.
  return title.length <= TITLE_MAX_LENGTH || namesakes.length > 0
    ? title
    : `${restaurant.name}${colon} ${topic}`;
}

/**
 * Ce qu'un résultat de recherche dit de la fiche : où est le restaurant, et que la page donne sa
 * carte avec les allergènes de chaque plat. La présentation du restaurant reste sur la page : à
 * côté de l'adresse, elle dépasserait presque toujours la longueur qu'affiche Google. Une fiche
 * sans allergènes ne s'annonce pas comme leur source : elle dit ce qui manque, et ce qu'on peut y
 * faire.
 */
function restaurantDescription(restaurant: Restaurant, locale: Locale): string {
  const seo = MESSAGES[locale].seo;
  const district = districtLabel(restaurant, locale);
  if (!restaurant.allergenInformationAvailable) {
    return seo.restaurantDescriptionWithout(restaurant.name, restaurant.address, district);
  }
  const description = seo.restaurantDescriptionWith(restaurant.name, restaurant.address, district);
  const withInvitation = `${description} ${seo.restaurantDescriptionInvitation}`;
  return withInvitation.length <= DESCRIPTION_MAX_LENGTH ? withInvitation : description;
}

export function buildRestaurantMeta(
  restaurant: Restaurant,
  siteUrl: string,
  catalog: readonly Restaurant[],
  locale: Locale = "fr",
): PageMeta {
  const versions = languageVersions(siteUrl, locale, (each) =>
    restaurantPath(restaurant.slug, each),
  );
  const title = restaurantTitle(restaurant, catalog, locale);
  const description = restaurantDescription(restaurant, locale);

  const jsonLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Restaurant",
    name: restaurant.name,
    address: {
      "@type": "PostalAddress",
      streetAddress: restaurant.address,
      postalCode: restaurant.postalCode,
      addressLocality: restaurant.city,
      addressCountry: "FR",
    },
    servesCuisine: restaurant.cuisineTypes,
    geo: {
      "@type": "GeoCoordinates",
      latitude: restaurant.latitude,
      longitude: restaurant.longitude,
    },
    // `url` désigne le restaurant, sur son propre site ; la page qui le décrit est celle-ci.
    mainEntityOfPage: versions.canonical,
  };
  if (restaurant.websiteUrl) {
    jsonLd.url = restaurant.websiteUrl;
  }
  if (restaurant.phone) {
    jsonLd.telephone = restaurant.phone;
  }
  if (restaurant.priceLevel) {
    jsonLd.priceRange = "€".repeat(restaurant.priceLevel);
  }

  return { ...shareImage(siteUrl, locale), title, description, ...versions, jsonLd };
}
