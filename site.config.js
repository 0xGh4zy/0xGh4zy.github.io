// ─────────────────────────────────────────────────────────────
//  THE RESEARCHER'S HIDEOUT — 0xGh4zy
//  Site settings and the small lists shown around the site.
//  Edit this file, then run `npm run build` (or keep `npm run dev` running).
// ─────────────────────────────────────────────────────────────

export default {
  title: "0xGh4zy",
  tagline: "Security Researcher · Bug Bounty Hunter",
  description:
    "Youssef Wael (0xGh4zy) — security researcher and bug bounty hunter. Web security writeups and research, in Arabic and English.",

  // Canonical address. Keep it: every article URL is built from it.
  url: "https://0xGh4zy.github.io",

  // Default language for the site and for posts without `lang:`.
  lang: "en",
  // Used for the build time (footer year, feed date) and for post dates
  // written without a UTC offset.
  timezone: "Africa/Cairo",

  author: {
    name: "Youssef Wael",
    alias: "0xGh4zy",
    url: "https://0xGh4zy.github.io/about/",
  },

  // Profiles search engines associate with the home and about pages.
  sameAs: [
    "https://github.com/0xGh4zy",
    "https://www.linkedin.com/in/youssef-wael-mohamed",
    "https://0xgh4zy.medium.com/",
  ],

  // Profile portrait (a .webp next to it is used when present).
  portrait: "/assets/images/profile-portrait.png",

  // The home page lists this many articles; beyond that it links to /archives/.
  homeLimit: 20,

  // Main navigation.
  nav: [
    { label: "Home", url: "/" },
    { label: "About", url: "/about/" },
  ],

  // Public profiles. `icon` is a symbol id in templates/layout.js (#i-…).
  // Entries with `copy` become a "copy handle" button instead of a link.
  social: [
    { name: "GitHub", url: "https://github.com/0xGh4zy", icon: "github", rel: "me" },
    { name: "LinkedIn", url: "https://www.linkedin.com/in/youssef-wael-mohamed", icon: "linkedin", rel: "me" },
    { name: "Medium", url: "https://0xgh4zy.medium.com/", icon: "medium", rel: "me" },
    { name: "Discord", url: "https://discord.com/users/765166818167226368", icon: "discord", copy: "0xgh4zy" },
  ],

  // Interests listed on the About page.
  interests: ["Web Application Security", "Vulnerability Research", "Bug Bounty Hunting"],

  // "Companies I've Hacked" on the About page. Logos live in
  // assets/images/orgs/ (they are the organizations' own marks; sources noted).
  researchOrgs: [
    { name: "MongoDB", url: "https://mongodb.com/", logo: "/assets/images/orgs/mongodb.svg" }, // Wikimedia Commons — File:MongoDB_Logo.svg
    { name: "AWS", url: "https://aws.amazon.com/", logo: "/assets/images/orgs/aws.svg" }, // Wikimedia Commons — File:Amazon_Web_Services_Logo.svg
    { name: "City of Vienna", url: "https://www.wien.gv.at/", logo: "/assets/images/orgs/wien.svg" }, // Wikimedia Commons — File:Logo_Stadt_Wien_04-2019.svg
    { name: "Maryland.gov", url: "https://maryland.gov/", logo: "/assets/images/orgs/maryland.png" }, // maryland.gov — /themes/custom/maryland/logo.png
    { name: "UXCam", url: "https://uxcam.com/", logo: "/assets/images/orgs/uxcam.svg" }, // uxcam.com — /logo.svg
    { name: "XTRM", url: "https://xtrm.com/", logo: "/assets/images/orgs/xtrm.svg" }, // xtrm.com — /assets/images/logo.svg
  ],
};
