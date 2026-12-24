/**
 * Canonical list of the journal's 12 indexing partners: logo (in
 * public/images/indexing/) and the exact page that verifies the listing.
 *
 * Used (1) as the fallback when the IndexingPartner table is empty, (2) to fill
 * in a missing logo / link on rows an editor created in Admin -> CMS, and
 * (3) by `npm run db:indexing` to seed the table.
 */
export interface CanonicalIndexingPartner {
  name: string;
  badgeNote: string;
  logoUrl: string;
  profileUrl: string;
  /** Extra spellings that should map to this partner (e.g. earlier typos). */
  aliases?: string[];
}

export const CANONICAL_INDEXING_PARTNERS: CanonicalIndexingPartner[] = [
  {
    name: "SJIF",
    badgeNote: "Journal Impact Factor",
    logoUrl: "/images/indexing/sjif.png",
    profileUrl: "https://sjifactor.com/passport.php?id=25632",
  },
  {
    name: "ORCID",
    badgeNote: "Researcher ID",
    logoUrl: "/images/indexing/orcid.jpg",
    profileUrl:
      "https://orcid.org/orcid-search/search?searchQuery=0009-0004-0387-8342",
  },
  {
    name: "ZENODO",
    badgeNote: "Open Repository",
    logoUrl: "/images/indexing/zenodo.png",
    profileUrl: "https://zenodo.org/",
    aliases: ["Zenodo"],
  },
  {
    name: "Bing",
    badgeNote: "Search Index",
    logoUrl: "/images/indexing/bing.webp",
    profileUrl:
      "https://www.bing.com/search?q=ZEEL%20MULTIDISCIPLINARY%20RESEARCH%20JOURNAL&qs=n&form=QBRE&sp=-1&ghc=1&lq=0&pq=zeel%20multidisciplinary%20research%20journal&sc=12-42&sk=&cvid=654616890C7F4CABBA01B5518E349446",
  },
  {
    name: "ISSN",
    badgeNote: "International Registry",
    logoUrl: "/images/indexing/issn.jpg",
    profileUrl: "https://portal.issn.org/resource/ISSN/3139-1486",
  },
  {
    name: "ROAD",
    badgeNote: "Open Access Directory",
    logoUrl: "/images/indexing/road.jpg",
    profileUrl: "https://publishers.issn.org/resource/ISSN/3139-1486",
  },
  {
    name: "Yahoo!",
    badgeNote: "Search Index",
    logoUrl: "/images/indexing/yahoo.jpg",
    profileUrl: "https://shorturl.at/lc3GL",
    aliases: ["Yahoo"],
  },
  {
    name: "Google",
    badgeNote: "Web Discovery",
    logoUrl: "/images/indexing/google.jpg",
    profileUrl: "https://shorturl.at/bpQqx",
  },
  {
    name: "ResearchGate",
    badgeNote: "Research Network",
    logoUrl: "/images/indexing/researchgate.jpg",
    profileUrl:
      "https://www.researchgate.net/publication/404682333_Exploring_Teacher-Student_Dynamics_Through_Collaborative_AI_Integration",
  },
  {
    name: "EuroPub",
    badgeNote: "Academic Database",
    logoUrl: "/images/indexing/europub.jpg",
    profileUrl:
      "https://europub.co.uk/search?text=ZEEL+MULTIDISCIPLINARY+RESEARCH+JOURNAL&publisher-select=&language-select=&apc=&type=journal&license=&index=",
  },
  {
    name: "ImpactFactorService",
    badgeNote: "Impact Indexing",
    logoUrl: "/images/indexing/impactfactroservice.jpg",
    profileUrl: "https://impactfactorservice.com/home/journal/2473",
    // The earlier fallback list spelled it "ImpactFactroService".
    aliases: ["ImpactFactroService", "Impact Factor Service"],
  },
  {
    name: "Google Scholar",
    badgeNote: "Scholarly Search",
    logoUrl: "/images/indexing/google_scholar.jpg",
    profileUrl: "https://scholar.google.com/schhp?hl=en&as_sdt=0,5",
  },
];

const normalise = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");

export function findCanonicalPartner(
  name: string
): CanonicalIndexingPartner | undefined {
  const key = normalise(name);
  return CANONICAL_INDEXING_PARTNERS.find(
    (p) =>
      normalise(p.name) === key ||
      (p.aliases ?? []).some((a) => normalise(a) === key)
  );
}
