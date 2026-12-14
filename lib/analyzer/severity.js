export const SEVERITY_RANK = { estimate: 0, start: 1, acceptance: 2, cosmetic: 3 };

export const SEVERITY_LABEL = {
  estimate: "Blocks estimating",
  start: "Blocks starting",
  acceptance: "Blocks acceptance",
  cosmetic: "Nice to settle",
};

export const IMPACT = {
  estimate: "The build cannot be priced until this is answered.",
  start: "Work cannot begin until this is decided.",
  acceptance: "The work cannot be accepted as finished until this is agreed.",
  cosmetic: "Useful to know, but nothing is blocked without it.",
};

export const GROUP_SEVERITY = {
  scope: "estimate", approx: "estimate", deadline: "estimate", design: "estimate",
  quality: "start", reference: "start", open: "start",
  speed: "acceptance", devices: "acceptance", seo: "acceptance", usability: "acceptance",
};

const CATEGORY_SIGNALS = {
  redesign: [/redesign/i, /refresh/i, /revamp/i, /looks? dated/i, /outdated/i, /new look/i],
  "feature-add": [/already have/i, /existing (site|website|app|dashboard|store)/i, /add a (section|page|module|feature)/i, /someone to add/i],
  integration: [/shopify|razorpay|stripe|paypal|whatsapp|instagram|mailchimp|crm|erp|api\b|integrat/i],
  site: [/website|web site|landing page|portfolio|brochure|microsite/i],
};

export function detectCategory(text) {
  let best = "site";
  let bestScore = 0;
  for (const [category, patterns] of Object.entries(CATEGORY_SIGNALS)) {
    const score = patterns.filter((re) => re.test(text)).length;
    if (score > bestScore) { best = category; bestScore = score; }
  }
  return best;
}

export function decisionApplies(entry, category) {
  return !entry.categories || entry.categories.includes(category);
}

/** Questions are only generated for severities that block something. */
export function blocksWork(severity) {
  return severity === "estimate" || severity === "start" || severity === "acceptance";
}
