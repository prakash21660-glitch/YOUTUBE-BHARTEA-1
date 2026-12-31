export const SAFETY_BLOCK_MESSAGE =
  'Adult or negative content is blocked. Only safe, positive content can be searched or played.';

const BLOCKED_DOMAIN_KEYWORDS = [
  'pornhub',
  'xvideos',
  'xnxx',
  'xhamster',
  'redtube',
  'youporn',
  'tube8',
  'spankbang',
  'beeg',
  'brazzers',
  'bangbros',
  'naughtyamerica',
  'realitykings',
  'onlyfans',
  'fansly',
  'chaturbate',
  'stripchat',
  'cam4',
  'camsoda',
  'livejasmin',
  'bongacams',
  'myfreecams',
  'hentai',
  'rule34',
  'e-hentai',
  'nhentai',
  'hanime',
  'javhd',
  'eporner',
  'tnaflix',
  'txxx',
  'drtuber',
  'motherless',
  'xtube',
  'redgifs',
  'erome',
  'fapello',
  'thothub',
  'hqporner',
  'sex.com',
  'xxx',
  'nsfw',
  'escort',
  'bestgore',
  'kaotic',
  'theync',
  'crazyshit',
  '1xbet',
  'bet365',
  'betway',
  'dream11',
  'satta',
  'matka',
];

const BLOCKED_HOST_SUFFIXES = [
  '.xxx',
  '.porn',
  '.sex',
  '.adult',
  '.cam',
  '.webcam',
  '.tube8.com',
];

// Word-boundary patterns tuned to block adult, vulgar, hateful, violent,
// self-harm, drug, and gambling content without blocking benign school/science terms.
const ADULT_NEGATIVE_RE =
  /\b(porn(?:ography|hub|star|o)?|xxx+|nsfw|nude(?:s|ity)?|naked|hentai|rule\s*34|only\s*fans|fansly|chaturbate|stripchat|cam\s*girl|web\s*cam\s*sex|blow\s*job|hand\s*job|foot\s*job|rim\s*job|boob(?:s|ies)?|tits|titties|pussy|dick|cock|penis|vagina|dildo|vibrator|masturbat(?:e|ion|ing)|orgasm|cumshot|creampie|gang\s*bang|threesome|foursome|milf|incest|step\s*mom\s*sex|step\s*sis\s*sex|rape|rapist|molest|erotic|erotica|sex\s*video|sexy\s*video|hot\s*sex|blue\s*film|bf\s*video|desi\s*sex|indian\s*sex|bhabhi\s*sex|aunty\s*sex|mms\s*leak|leaked\s*mms|viral\s*mms|nanga|nangi|chudai|chodna|lund|chut|gand|bhosdi|madarchod|bhenchod|behenchod|randi|randikhaana|kamina|harami|gaali|gali\s*galoch|abuses?|abusive|fuck(?:ing|ed|er|s)?|mother\s*fucker|bitch|slut|whore|prostitut(?:e|ion)|escort\s*service|strip\s*club|lap\s*dance|kissing\s*scene|hot\s*scene|bed\s*scene|adult\s*movie|adult\s*video|adult\s*film|18\+\s*(?:video|movie|content|scene|web\s*series|hot)|ullu\s*(?:web\s*series|app|hot)|alt\s*balaji\s*hot|gandi\s*baat|savita\s*bhabhi|kam\s*sutra|kamasutra|suhaag\s*raat\s*video|gore|beheading|brutal\s*murder|mass\s*shooting|kill\s*yourself|suicide\s*(?:method|how\s*to|tips)|self\s*harm|cutting\s*wrist|bomb\s*making|how\s*to\s*make\s*(?:a\s*)?bomb|terrorist\s*attack|drug\s*dealer|cocaine|heroin|methamphetamine|weed\s*smoke|ganja|charas|mdma|ecstasy|satta\s*matka|matka\s*trick|teen\s*patti\s*hack|casino\s*hack|betting\s*tips|gambling\s*tips|cricket\s*satta|ipl\s*satta|dark\s*web|hate\s*speech|communal\s*riot)\b/i;

export function isUnsafeText(input: string | undefined | null): boolean {
  if (!input) return false;
  const normalized = input
    .toLowerCase()
    .replace(/[_.\-+]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!normalized) return false;
  return ADULT_NEGATIVE_RE.test(normalized);
}

export function isUnsafeUrl(rawUrl: string | undefined | null): boolean {
  if (!rawUrl) return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;

  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const u = new URL(withProto);
    const host = u.hostname.toLowerCase();

    for (const suffix of BLOCKED_HOST_SUFFIXES) {
      if (host.endsWith(suffix)) return true;
    }

    const hostParts = host.split('.');
    for (const kw of BLOCKED_DOMAIN_KEYWORDS) {
      if (kw.includes('.')) {
        if (host === kw || host.endsWith(`.${kw}`)) return true;
      } else if (hostParts.some((p) => p === kw || p.includes(kw))) {
        return true;
      }
    }

    let decodedPathAndQuery = `${u.pathname} ${u.search} ${u.hash}`;
    try {
      decodedPathAndQuery = decodeURIComponent(decodedPathAndQuery);
    } catch {
      // Keep raw string if percent-encoding is malformed
    }
    if (isUnsafeText(decodedPathAndQuery)) return true;
  } catch {
    return isUnsafeText(trimmed);
  }

  return false;
}

export function isUnsafeBharteaItem(item: {
  title?: string;
  subtitle?: string;
  url?: string;
  body?: string;
}): boolean {
  return (
    isUnsafeUrl(item.url) ||
    isUnsafeText(item.title) ||
    isUnsafeText(item.subtitle) ||
    isUnsafeText(item.body)
  );
}
