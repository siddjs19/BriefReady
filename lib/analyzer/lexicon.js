/**
 * Domain vocabulary for the deterministic engine.
 * Every entry exists so the analyser can point at wording the client actually used,
 * or at a decision the request never settles. Nothing here invents client intent.
 */

export const TYPES = [
  "deliverable",
  "feature",
  "constraint",
  "date",
  "dependency",
  "responsibility",
  "decision",
];

export const TYPE_LABEL = {
  deliverable: "Deliverable",
  feature: "Feature",
  constraint: "Constraint",
  date: "Date",
  dependency: "Dependency",
  responsibility: "Responsibility",
  decision: "Open decision",
};

/** Vague wording, grouped by what the client would need to answer. */
export const VAGUE_TERMS = [
  { term: "modern", group: "design" },
  { term: "modern-looking", group: "design" },
  { term: "clean", group: "design" },
  { term: "minimal", group: "design" },
  { term: "minimalist", group: "design" },
  { term: "simple", group: "design" },
  { term: "professional", group: "design" },
  { term: "premium", group: "design" },
  { term: "elegant", group: "design" },
  { term: "sleek", group: "design" },
  { term: "beautiful", group: "design" },
  { term: "attractive", group: "design" },
  { term: "stunning", group: "design" },
  { term: "vibrant", group: "design" },
  { term: "fresh", group: "design" },
  { term: "creative", group: "design" },
  { term: "innovative", group: "design" },
  { term: "unique", group: "design" },
  { term: "world-class", group: "design" },
  { term: "cutting-edge", group: "design" },
  { term: "state-of-the-art", group: "design" },
  { term: "high-quality", group: "quality" },
  { term: "high quality", group: "quality" },
  { term: "user-friendly", group: "usability" },
  { term: "user friendly", group: "usability" },
  { term: "intuitive", group: "usability" },
  { term: "seamless", group: "usability" },
  { term: "smooth", group: "usability" },
  { term: "engaging", group: "usability" },
  { term: "interactive", group: "usability" },
  { term: "dynamic", group: "usability" },
  { term: "fast", group: "speed" },
  { term: "quick", group: "speed" },
  { term: "quickly", group: "speed" },
  { term: "speedy", group: "speed" },
  { term: "snappy", group: "speed" },
  { term: "performant", group: "speed" },
  { term: "asap", group: "deadline" },
  { term: "as early as possible", group: "deadline" },
  { term: "soon", group: "deadline" },
  { term: "shortly", group: "deadline" },
  { term: "at the earliest", group: "deadline" },
  { term: "scalable", group: "quality" },
  { term: "secure", group: "quality" },
  { term: "robust", group: "quality" },
  { term: "reliable", group: "quality" },
  { term: "optimized", group: "quality" },
  { term: "optimised", group: "quality" },
  { term: "responsive", group: "devices" },
  { term: "mobile-friendly", group: "devices" },
  { term: "seo-friendly", group: "seo" },
  { term: "seo friendly", group: "seo" },
  { term: "seo", group: "seo" },
  { term: "search engine friendly", group: "seo" },
  { term: "a few", group: "scope" },
  { term: "some", group: "scope", requiresNoun: true },
  { term: "several", group: "scope" },
  { term: "etc", group: "scope" },
  { term: "etc.", group: "scope" },
  { term: "and so on", group: "scope" },
  { term: "similar to", group: "reference" },
  { term: "roughly", group: "approx" },
  { term: "approximately", group: "approx" },
  { term: "around", group: "approx" },
  { term: "tbd", group: "open" },
  { term: "to be decided", group: "open" },
  { term: "to be confirmed", group: "open" },
  { term: "if possible", group: "open" },
  { term: "as needed", group: "open" },
  { term: "as required", group: "open" },
  { term: "ideally", group: "open" },
  { term: "preferably", group: "open" },
  { term: "not sure", group: "open" },
  { term: "depends on", group: "open" },
  { term: "jaldi", group: "deadline" },
  { term: "urgent", group: "deadline" }
];

export const VAGUE_GROUP_QUESTION = {
  design: (t) => `You used "${t}" for the look and feel. Can you share 2-3 reference sites, or a short description of the visual style you have in mind?`,
  quality: (t) => `"${t}" needs a standard we can check. Which specific requirement or checklist should the build meet for it to count as ${t}?`,
  usability: (t) => `What would make the experience "${t}" for your users - a task they must complete without help, or a specific flow you have in mind?`,
  speed: (t) => `"${t}" can mean a load-time target or a delivery date. Which do you mean, and what is the number?`,
  deadline: (t) => `"${t}" is not a date. What is the actual launch date you are working towards?`,
  devices: (t) => `Which devices and browsers must be supported, and is the mobile view in scope for launch?`,
  seo: (t) => `Which pages and search terms must be optimised, and which tool will you use to check the result?`,
  scope: (t) => `"${t}" leaves the list open. Can you name the exact items or pages you expect?`,
  approx: (t) => `You wrote "${t}" next to a number. What is the exact figure, or is the one you gave a firm ceiling?`,
  reference: (t) => `Which site or product should it be similar to, and which parts of it should we copy?`,
  open: (t) => `"${t}" is still open in the request. What decision should we record before work starts?`,
};

/** Noun phrases that usually signal something the client will receive. */
export const DELIVERABLE_TERMS = [
  "website", "web site", "web app", "web application", "landing page", "homepage",
  "home page", "page", "pages", "blog", "portfolio", "e-commerce", "ecommerce",
  "online store", "store", "checkout", "cart", "dashboard", "admin panel", "cms",
  "contact form", "form", "booking system", "booking", "gallery", "logo",
  "brand identity", "mobile app", "android app", "ios app", "api", "integration",
  "newsletter", "payment gateway", "login", "signup", "sign-up", "authentication",
  "search", "filter", "chat", "chatbot", "analytics", "sitemap", "hosting",
  "domain", "redesign", "wireframe", "mockup", "prototype", "documentation",
  "email template", "brochure site", "catalogue", "catalog", "booking form",
  "revamp", "portal", "web portal", "admin dashboard", "report", "excel export",
  "gst invoice", "invoice", "quotation", "product catalogue", "price list",
  "whatsapp catalog", "brochure site", "microsite", "booking engine", "order tracking",
  "inventory", "payroll", "attendance", "kyc"
];

export const FEATURE_VERBS = [
  "need", "needs", "want", "wants", "should", "must", "include", "includes",
  "including", "add", "support", "supports", "allow", "allows", "enable",
  "enables", "require", "requires", "would like", "expect", "expects", "let",
  "chahiye", "banao", "banwana"
];

export const CONSTRAINT_TERMS = [
  "budget", "cost", "price", "quote", "estimate", "deadline", "timeline",
  "within", "by", "before", "only", "must", "cannot", "can't", "no more than",
  "limit", "cap", "fixed", "maximum", "minimum", "under", "existing",
  "platform", "wordpress", "shopify", "wix", "react", "next.js", "laravel",
  "php", "python", "django", "node", "tech stack", "browser", "desktop",
  "tablet", "hosting", "domain", "server", "deploy", "legal", "gdpr", "compliance",
  "language", "hindi", "marathi", "english", "currency", "inr", "rupees",
  "gst", "gstin", "pan", "upi", "razorpay", "paytm", "cod", "amc", "sla",
  "lakh", "crore", "msme", "tds"
];

export const DEPENDENCY_PATTERNS = [
  /depends? on/i, /waiting (for|on)/i, /we (will|'ll) (provide|send|share)/i,
  /client\s*(will|to)\s+(provide|send|share)/i, /i (will|'ll) (provide|send|share)/i,
  /already have/i, /provided by/i, /from our (designer|team|side)/i,
  /third[- ]party/i, /vendor/i, /api (from|of)/i, /content (from|will come)/i,
  /our (designer|developer|team)\s+(will|is)/i, /\bwe have an?\b/i,
];

export const RESPONSIBILITY_PATTERNS = [
  /you\s*('ll|will|would)\s+(handle|manage|take care|do|build|write|be)/i,
  /developer\s+(will|is|should)/i, /we\s*('ll|will)\s+handle/i, /we handle/i,
  /client (will|is) (responsible|handle|manage)/i, /maintenance/i,
  /support after/i, /after launch/i, /handover/i, /hand over/i, /training/i,
  /documentation/i, /who (will|is going to) (do|handle|provide)/i,
];

export const DATE_PATTERNS = [
  /\b\d{1,2}(st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\b/i,
  /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\s+\d{1,2}(st|nd|rd|th)?\b/i,
  /\b\d{1,2}[\/\-]\d{1,2}([\/\-]\d{2,4})?\b/,
  /\b(next|this|coming)\s+(week|month|quarter|year)\b/i,
  /\bend of (the )?(week|month|quarter|year)\b/i,
  /\bwithin\s+\d+\s*(day|days|week|weeks|month|months)\b/i,
  /\bin\s+\d+\s*(day|days|week|weeks|month|months)\b/i,
  /\bby\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i,
  /\b\d+\s*(day|days|week|weeks)\b/i,
  /\basap\b/i,
  /\b20\d\d\b/,
  /\b(diwali|holi|eid|christmas|navratri|dussehra|durga puja|pongal|onam|rakhi|raksha bandhan|new year|ramadan|ugadi|ganesh chaturthi|baisakhi|janmashtami)\b/i,
];

export const MONEY_PATTERNS = [
  /(₹|\$|rs\.?|inr|usd)\s?[\d,]+(\.\d+)?\s*(k|lakh|lakhs|crore|cr)?/i,
  /\b[\d,]+\s*(rupees|rs|inr|dollars)\b/i,
  /\bbudget\b/i,
  /\bper (hour|day|month|project)\b/i,
  /\b(fixed|total) (price|cost)\b/i,
];

/**
 * Decisions a client request usually has to settle.
 * `detect` returns true when the request already addresses the decision.
 */
export const DECISION_CATALOGUE = [
  {
    key: "deadline",
    label: "Delivery deadline",
    priority: 1,
    blocks: "estimate",
    question: "What is the launch date you are working towards, and is that date fixed?",
    why: "The request does not state a date, so the schedule cannot be estimated.",
    detect: (text) => DATE_PATTERNS.some((re) => re.test(text)),
  },
  {
    key: "pages",
    label: "Number of pages or screens",
    priority: 1,
    blocks: "estimate",
    question: "How many pages or screens are in scope, and which ones are they?",
    why: "The size of the build is not stated, so effort cannot be scoped.",
    detect: (text) => /\b\d+\s*(pages?|screens?)\b/i.test(text) || /\b(one|two|three|four|five|six|single)[- ]page\b/i.test(text),
  },
  {
    key: "content",
    label: "Content and image ownership",
    priority: 1,
    blocks: "start",
    question: "Who will write the page copy and supply the images - you, or should that be part of this scope?",
    why: "The request does not say who provides the content the site will display.",
    detect: (text) => /\b(content|copy|copywriting|text|images?|photos?|pictures?|write|writing)\b/i.test(text),
  },
  {
    key: "done",
    label: "Definition of done",
    priority: 1,
    blocks: "acceptance",
    question: "What has to be true for you to accept the work as finished?",
    why: "No acceptance criteria are given, so 'finished' is open to interpretation.",
    detect: (text) => /\b(accept|acceptance|sign[- ]?off|approv\w*|definition of done|done when|handover|go[- ]?live)\b/i.test(text),
  },
  {
    key: "budget",
    label: "Budget and payment terms",
    priority: 2,
    blocks: "estimate",
    question: "What budget range are you working with, and how would you prefer to pay - milestones or a schedule?",
    why: "No budget or payment terms appear in the request.",
    detect: (text) => MONEY_PATTERNS.some((re) => re.test(text)),
  },
  {
    key: "revisions",
    label: "Revision rounds",
    priority: 2,
    blocks: "acceptance",
    question: "How many rounds of changes are included, and what counts as a round?",
    why: "The number of revision rounds is not stated.",
    detect: (text) => /\b(revision|revisions|iteration|iterations|round of changes|rounds of changes|feedback round)\b/i.test(text),
  },
  {
    key: "devices",
    label: "Target devices and browsers",
    priority: 2,
    blocks: "acceptance",
    question: "Which devices and browsers must the site work on, and is the mobile view in scope for launch?",
    why: "Supported devices and browsers are not specified.",
    detect: (text) => /\b(mobile|desktop|tablet|responsive|browser|chrome|safari|firefox|edge|ios|android|device|devices)\b/i.test(text),
  },
  {
    key: "hosting",
    label: "Hosting and domain",
    priority: 2,
    blocks: "start",
    question: "Where should the site be hosted, and who owns the domain and the hosting account?",
    why: "Hosting and domain ownership are not mentioned.",
    detect: (text) => /\b(host|hosting|domain|server|deploy\w*|vercel|netlify|aws|cloud|shared hosting)\b/i.test(text),
  },
  {
    key: "integration",
    label: "Third-party integrations",
    priority: 2,
    blocks: "estimate",
    question: "Which outside services must the site connect to - payments, WhatsApp, email, CRM - and do you already have accounts for them?",
    why: "Any integrations the build must connect to are not named.",
    detect: (text) => /\b(payment|razorpay|stripe|paypal|whatsapp|instagram|crm|erp|mailchimp|zapier|api|integrat\w*|google analytics|calendar|maps)\b/i.test(text),
  },
  {
    key: "support",
    label: "Post-launch support",
    priority: 3,
    blocks: "cosmetic",
    question: "Do you want support after launch - bug fixes, updates, or a maintenance arrangement?",
    why: "What happens after launch is not described.",
    detect: (text) => /\b(support|maintenance|maintain|warranty|bug ?fix\w*|after launch|post[- ]launch|amc)\b/i.test(text),
  },
  {
    key: "brand",
    label: "Brand assets",
    priority: 3,
    blocks: "start",
    question: "Do you already have a logo, brand colours and fonts, or should those be created as part of this project?",
    why: "The request does not say whether brand assets exist.",
    detect: (text) => /\b(logo|brand|colou?rs?|fonts?|typography|assets?|branding)\b/i.test(text),
  },
  {
    key: "success",
    label: "How success will be measured",
    priority: 3,
    blocks: "cosmetic",
    question: "What should this site achieve in the first three months - enquiries, sales, sign-ups - and how will you check it worked?",
    why: "No goal or success measure is given.",
    detect: (text) => /\b(conversion\w*|leads?|enquir\w*|sales|traffic|sign[- ]?ups?|goal|success|metric|kpi|roi)\b/i.test(text),
  },
  {
    key: "language",
    label: "Language and localisation",
    priority: 3,
    blocks: "cosmetic",
    question: "Which languages should the site be published in?",
    why: "The language of the finished site is not stated.",
    detect: (text) => /\b(language|languages|english|hindi|marathi|bilingual|translat\w*|localis\w*|localiz\w*)\b/i.test(text),
  },
];

