import { captureSelectionAtClientPoint, cropFrozenSelection, focusBox, selectionPoint, validatedAutoFocusBox, type FrameCaptureResult } from '../lib/frame-capture';
import { captureNearbyFrames, nearbyCaptureLimitation } from '../lib/nearby-frame-capture';
import { shouldAttemptVpmNearbyRecovery } from '../lib/vpm-quality-recovery';

const OVERLAY_ID = 'vcl-overlay-root';
const RESULT_ID = 'vcl-capture-result';
let activeCapture: AbortController | undefined;
const alphaSessionId = crypto.randomUUID();

const SEARCHING_QUIPS = [
  'Searching…',
  'Finding the perfect fit…',
  'Checking the racks…',
  'Digging through deals…',
  'Chasing that look…',
  'Oops, wrong aisle…',
  'Hippo found the sale…',
  'Dario applied at McDonald’s…',
  'Ferret checked clearance…',
  'Goose wants store credit…',
  'Llama found a coupon…',
  'Pigeon joined the waitlist…',
  'Otter needs express shipping…',
  'Raccoon found the receipt…',
  'Penguin wants free returns…',
  'Capybara checked the cart…',
  'Possum wants next-day delivery…',
  'Duck found your size…',
  'Moth entered luxury retail…',
  'Hamster knows a guy…',
  'Badger found aisle seven…',
  'Walrus checked the markdown…',
  'Alpaca joined Prime somehow…',
  'Crab found better pricing…',
  'Moose entered the outlet…',
  'Frog found deadstock…',
  'Goat knows the seller…',
  'Snail chose express checkout…',
  'Koala found one left…',
  'Panda checked resale…',
  'Fox found a dupe…',
  'Crow found the SKU…',
  'Seal found the listing…',
  'Bear entered checkout…',
  'Sloth found inventory…',
  'Owl checked the tags…',
  'Bee found the drop…',
  'Gecko found the colorway…',
  'Yak found free shipping…',
  'Mole found the listing…',
  'Pelican checked availability…',
  'Turtle found your size…',
  'Octopus checked eight stores…',
  'Eel found the barcode…',
  'Shark wants loyalty points…',
  'Giraffe checked top shelf…',
  'Bison found the outlet…',
  'Squirrel saved the coupon…',
  'Cobra checked the cart…',
  'Dolphin found a restock…',
  'Pony found the markdown…',
  'Wombat found the deal…',
  'Camel checked warehouse stock…',
  'Parrot found the link…',
  'Marmot wants store pickup…',
  'Bunny found the sale…',
  'Hedgehog checked the label…',
  'Toucan found the merchant…',
  'Tiger found a restock…',
  'Monkey checked the backroom…',
  'Donkey found one left…',
  'Swan wants same-day delivery…',
  'Iguana checked the outlet…',
  'Peacock found the premium aisle…',
  'Rhino found a coupon…',
  'Meerkat checked the shelf…',
  'Armadillo found the tag…',
  'Puffin checked the listing…',
  'Bumblebee found the drop…',
  'Mongoose checked stock…',
  'Pangolin found the receipt…',
  'Flamingo wants gift wrap…',
  'Orca found the retailer…',
  'Chinchilla checked clearance…',
  'Bobcat found the colorway…',
  'Lobster wants curbside pickup…',
  'Falcon checked the SKU…',
  'Muppet found the markdown…',
  'Robot wants a coupon…',
  'Intern found the SKU…',
  'CEO checked clearance…',
  'Someone hid the receipt…',
  'Cart escaped again…',
  'Aisle seven is cursed…',
  'Checkout needs supervision…',
  'Retail goblin activated…',
  'Coupon physics engaged…',
  'Inventory gremlin detected…',
  'Fashion detective deployed…',
  'Tiny cart, big dreams…',
  'One sec, bargain wizard…',
  'Plot twist: cheaper elsewhere…',
  'The racks are talking…',
  'This tag looks suspicious…',
  'Merchant maze entered…',
  'Price goblin says wait…',
  'SKU goblin is thinking…',
  'Cart intelligence online…',
  'Deal radar warming up…',
  'Retail archaeology underway…',
  "Quantum AI is making bankers nervous…",
  "Schrödinger’s wallet is both full and empty…",
  "The quantum computer wants a receipt…",
  "Quantum AI versus compound interest…",
  "The qubits are unionizing…",
  "Even quantum computers want free shipping…",
  "Schrödinger’s cart is both empty and full…",
  "Quantum AI walks into a bank. The bank locks up…",
  "The bank would prefer classical physics…",
  "Bitcoin OGs losing their shirts? We sell those…",
  "Satoshi is still typing…",
  "The dip has another dip…",
  "A crypto bro discovers compound interest…",
  "The blockchain remembers your bad decisions…",
  "Your portfolio is experiencing character development…",
  "HODL the shopping cart…",
  "The bull market needs a nap…",
  "Even cold wallets need warm jackets…",
  "The meme coin needs a real job…",
  "Sam Altman went to the gym…",
  "Jensen’s feather jacket is loading…",
  "Jensen’s leather jacket wants a successor…",
  "AGI still can’t fold a fitted sheet…",
  "The robots are negotiating salaries…",
  "An AI is having an existential crisis…",
  "The GPU wants a holiday…",
  "The chatbot needs a coffee…",
  "The singularity can wait…",
  "The AI intern wants stock options…",
  "The transformer forgot its umbrella…",
  "A neural network is overthinking beige…",
  "The data center needs a fan club…",
  "The algorithm is questioning its life choices…",
  "The robots demand casual Fridays…",
  "The GPU has entered its wellness era…",
  "Another AI startup reinvented the spreadsheet…",
  "The benchmark wants a benchmark…",
  "A token walks into a bar…",
  "The model is practicing mindfulness…",
  "The cloud forgot its umbrella…",
  "The supercomputer needs a smaller ego…",
  "Silicon Valley discovered sleep…",
  "The robot is learning to accessorize…",
  "The AI committee is forming a committee…",
  "The spreadsheet has achieved consciousness…",
  "The cooling fan deserves equity…",
  "Financially irresponsible. Aesthetically justified…",
  "Your wardrobe called…",
  "Taste is expensive. Sometimes unnecessarily…",
  "Somewhere, beige costs extra…",
  "Your shopping cart has trust issues…",
  "Luxury is confidence with a receipt…",
  "Fashionably late, computationally early…",
  "The cardigan has a business plan…",
  "The jacket is giving main character…",
  "The handbag demands representation…",
  "The socks have formed a coalition…",
  "The price tag needs therapy…",
  "The mannequin refuses to comment…",
  "The mirror pleads the fifth…",
  "The outfit has entered its villain era…",
  "The shoes want a promotion…",
  "The fitting room knows too much…",
  "The trench coat has secrets…",
  "The belt is under pressure…",
  "The blazer means business…",
  "The hat is above all this…",
  "We take questionable purchases seriously…",
  "Pixels are talking. We’re listening…",
  "Enhancing, unlike in the movies…",
  "No hallucinations in this shopping cart…",
  "The internet is a messy wardrobe…",
  "Leave no pixel unturned…",
  "Good things come to those who Scoop…",
  "Our pixels are working overtime…",
  "Trust the process, not the first AI guess…",
  "Tiny pixels, big ambitions…",
  "The detective misplaced his magnifying glass…",
  "The bargain wizard needs a wand…",
  "The cart is plotting something…",
  "The receipt is in witness protection…",
  "The pixel committee is deliberating…",
  "The shopping goblin has standards…",
  "The internet needs a filing cabinet…",
  "The pixels are wearing disguises…",
  "The SKU is playing hide-and-seek…",
  "The octopus needs more pockets…",
  "The raccoon wants a corner office…",
  "The penguin refuses formalwear…",
  "The hamster is on a coffee break…",
  "The goose has legal representation…",
  "The capybara remains unbothered…",
  "The sloth is considering express shipping…",
] as const;

let remoteLoadingConfig: { remarks: string[]; discoveryPercent: number; rotationMs: number } | undefined;
let remoteInferenceDisabled = false;

function applyLoadingConfig(value: unknown) {
  if (!value || typeof value !== 'object') return;
  const config = value as Record<string, unknown>;
  if (config.version !== 1 || !Array.isArray(config.loading_remarks) ||
      config.loading_remarks.length < 10 || config.loading_remarks.length > 500 ||
      !config.loading_remarks.every((line: unknown) => typeof line === 'string' && line.trim().length > 0 && line.length <= 140) ||
      typeof config.discovery_percent !== 'number' || !Number.isInteger(config.discovery_percent) ||
      config.discovery_percent < 0 || config.discovery_percent > 20) return;
  const rotation = config.rotation_ms === undefined ? 2800 : config.rotation_ms;
  if (typeof rotation !== 'number' || !Number.isInteger(rotation) || rotation < 500 || rotation > 15000) return;
  const remarks = [...new Set<string>(config.loading_remarks)];
  if (remarks.length < 10 || !remarks.some(line => !/\bfound\b/i.test(line))) return;
  remoteLoadingConfig = { remarks, discoveryPercent: config.discovery_percent, rotationMs: rotation };
}

function shuffledSearchingQuips(previous?: string) {
  const shuffle = <T,>(items: T[]): T[] => {
    for (let index = items.length - 1; index > 0; index--) {
      const swapIndex = Math.floor(Math.random() * (index + 1));
      [items[index], items[swapIndex]] = [items[swapIndex]!, items[index]!];
    }
    return items;
  };
  // Preserve legacy lines, but give "X found Y" roughly 5% of the rotation.
  const pool = remoteLoadingConfig?.remarks ?? SEARCHING_QUIPS;
  const percent = remoteLoadingConfig?.discoveryPercent ?? 5;
  const regular = shuffle(pool.filter(quip => !/\bfound\b/i.test(quip)));
  const discoveries = shuffle(pool.filter(quip => /\bfound\b/i.test(quip)));
  const quips = shuffle<string>([...regular, ...discoveries.slice(0, Math.round(regular.length * percent / (100 - percent)))]);
  if (quips.length > 1 && quips[0] === previous) {
    [quips[0], quips[1]] = [quips[1]!, quips[0]!];
  }
  return quips;
}

function startSearchingQuips(title: HTMLElement) {
  let quips = shuffledSearchingQuips();
  let index = -1;
  let active = true;
  let outAnimation: Animation | null = null;
  let inAnimation: Animation | null = null;

  const show = (text: string) => {
    if (!active) return;
    if (typeof (title as any).animate !== 'function') {
      title.textContent = text;
      return;
    }
    const out = (title as any).animate(
      [{ opacity: 1, transform: 'translateY(0)' }, { opacity: 0.35, transform: 'translateY(-2px)' }],
      { duration: 180, easing: 'ease-out' },
    ) as Animation;
    outAnimation = out;
    out.addEventListener('finish', () => {
      if (!active) return;
      title.textContent = text;
      inAnimation = (title as any).animate(
        [{ opacity: 0.35, transform: 'translateY(2px)' }, { opacity: 1, transform: 'translateY(0)' }],
        { duration: 240, easing: 'ease-out' },
      );
    }, { once: true });
  };

  title.textContent = 'Searching…';
  if (typeof window === 'undefined' || typeof window.setInterval !== 'function') {
    return () => { active = false; };
  }
  const interval = window.setInterval(() => {
    index += 1;
    if (index >= quips.length) {
      quips = shuffledSearchingQuips(quips[quips.length - 1]);
      index = 0;
    }
    show(quips[index] ?? 'Searching…');
  }, remoteLoadingConfig?.rotationMs ?? 2800);
  return () => {
    active = false;
    window.clearInterval(interval);
    outAnimation?.cancel();
    inAnimation?.cancel();
  };
}

type ObjectDescription = {
  category: string;
  subcategory: string;
  brand_candidate: string | null;
  model_candidate: string | null;
  color: string;
  material: string;
  style_attributes: string[];
  visible_text?: string[];
  logos_markings?: string[];
  distinctive_features?: string[];
  shape_silhouette?: string[];
  search_terms: string[];
  confidence: number;
  identity_confidence: number;
  multi_frame?: { frames_used: number; changed_hypothesis: boolean; changed_fields: string[] };
};

type DescriptionProduct = {
  id?: string;
  title: string;
  colour?: string;
  price: string;
  currency: string;
  image: string;
  destination: string;
  campaign_id?: string;
};

type ProductCandidate = {
  id: string;
  title: string;
  image_reference: string | null;
  destination: string | null;
  price: string | null;
  currency: string | null;
  result_class: 'EXACT' | 'SIMILAR' | 'RELATED';
  brand?: string | null;
  model?: string | null;
  provenance?: string;
  provider?: string;
  attribution_token?: string;
  click_ref?: string;
};

type CommerceResponse = {
  query: { query: string };
  products: ProductCandidate[];
  latency_ms: number;
  state?: 'RESULTS' | 'NO_RESULTS' | 'TEMPORARILY_UNAVAILABLE';
  failure_state?: 'PROVIDER_BLOCKED' | 'PARTIAL_FAILURE' | 'NO_MATCH' | 'TEMPORARILY_UNAVAILABLE' | 'NO_RESULTS';
  identity_confirmation?: 'required';
  providers_used?: string[];
  timing?: { provider_retrieval_ms?: number; candidate_verification_ms?: number; total_ms?: number };
  verified_mapping?: {
    hit: boolean;
    /** True when the server narrowed the roster by family, so identity is useful
     * but not Exact: never badge it. */
    narrowed?: boolean;
    provenance?: string;
    product_id?: string;
    canonical_key?: string;
    reuse?: string;
    reason?: string;
    confidence?: number;
    visual_similarity?: number;
    visual_confidence?: number;
    candidates_compared?: number;
    visual_failures?: number;
  };
};

function parseObjectDescription(value: unknown): ObjectDescription {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Vision provider returned an invalid response');
  const record = value as Record<string, unknown>;
  if (typeof record.category !== 'string' || typeof record.subcategory !== 'string' ||
      !(record.brand_candidate === null || typeof record.brand_candidate === 'string') ||
      !(record.model_candidate === null || typeof record.model_candidate === 'string') ||
      typeof record.color !== 'string' || typeof record.material !== 'string' ||
      !Array.isArray(record.style_attributes) || !Array.isArray(record.search_terms) ||
      typeof record.confidence !== 'number' || !Number.isFinite(record.confidence) ||
      typeof record.identity_confidence !== 'number' || !Number.isFinite(record.identity_confidence)) {
    throw new Error('Vision provider returned an invalid response');
  }
  return value as ObjectDescription;
}

function parseCommerceResponse(value: unknown): CommerceResponse {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Commerce provider returned an invalid response');
  const record = value as Record<string, unknown>;
  if (!Array.isArray(record.products)) throw new Error('Commerce provider returned an invalid response');
  return value as CommerceResponse;
}

function surfaceContext(currentTime?: number) {
  const youtubeTitle = document.querySelector('h1.ytd-watch-metadata yt-formatted-string')?.textContent?.trim()
    || document.querySelector('h1.title yt-formatted-string')?.textContent?.trim()
    || document.title.replace(/\s*-\s*YouTube\s*$/i, '').trim();
  const youtubeMatch = location.hostname.includes('youtube.com') && typeof location.search === 'string' ? location.search.match(/[?&]v=([^&]+)/) : null;
  const youtubeShortsMatch = location.hostname.includes('youtube.com') && typeof location.pathname === 'string'
    ? location.pathname.match(/^\/shorts\/([^/?#]+)/)
    : null;
  const youtubeId = youtubeMatch?.[1]
    ? decodeURIComponent(youtubeMatch[1])
    : youtubeShortsMatch?.[1]
      ? decodeURIComponent(youtubeShortsMatch[1])
      : null;
  return {
    platform: location.hostname.includes('youtube.com') ? 'youtube' : 'generic-html5',
    title: youtubeTitle || null,
    content_ref: youtubeId ? `youtube:${youtubeId}` : null,
    timestamp_ms: typeof currentTime === 'number' && Number.isFinite(currentTime) ? Math.round(currentTime * 1000) : null,
  };
}

function removeOverlay() { document.getElementById(OVERLAY_ID)?.remove(); }
function removeResult() {
  activeCapture?.abort();
  activeCapture = undefined;
  document.getElementById(RESULT_ID)?.remove();
}
function cleanupScoopUi() {
  removeOverlay();
  removeResult();
}

function basePanel(titleText: string) {
  removeResult();
  const panel = document.createElement('div');
  panel.id = RESULT_ID;
  Object.assign(panel.style, {
    position: 'fixed', right: '20px', bottom: '20px', zIndex: '2147483647', width: '388px',
    maxWidth: 'calc(100vw - 40px)', maxHeight: '78vh', overflowY: 'auto', padding: '18px', borderRadius: '24px',
    background: 'rgba(22,22,26,0.82)', backdropFilter: 'blur(30px) saturate(160%)', WebkitBackdropFilter: 'blur(30px) saturate(160%)',
    border: '1px solid rgba(255,255,255,0.14)', color: '#fff', boxShadow: '0 24px 70px rgba(0,0,0,0.38)',
    font: '13px -apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif',
  });
  const title = document.createElement('div');
  title.textContent = titleText;
  Object.assign(title.style, { fontWeight: '650', fontSize: '15px', letterSpacing: '-0.01em', marginBottom: '14px', paddingRight: '38px' });
  panel.appendChild(title);
  document.documentElement.appendChild(panel);
  return panel;
}

function button(text: string) {
  const element = document.createElement('button');
  element.textContent = text;
  Object.assign(element.style, { padding: '7px 10px', border: '1px solid rgba(255,255,255,.12)', borderRadius: '999px',
    cursor: 'pointer', background: 'rgba(255,255,255,.10)', color: '#fff', backdropFilter: 'blur(12px)' });
  return element;
}

function addClose(panel: HTMLElement) {
  const close = button('Close');
  close.textContent = '×';
  close.setAttribute('aria-label', 'Close');
  Object.assign(close.style, { position: 'absolute', top: '10px', right: '10px', margin: '0', width: '30px', height: '30px',
    padding: '0', fontSize: '18px', lineHeight: '28px', background: 'rgba(255,255,255,.08)' });
  close.addEventListener('click', removeResult);
  panel.appendChild(close);
}

function showFailure(result: Extract<FrameCaptureResult, { ok: false }>) {
  const panel = basePanel('Scoop couldn’t use this selection');
  const message = document.createElement('div');
  message.textContent = `${result.code}: ${result.message}`;
  panel.appendChild(message);
  addClose(panel);
}

function formatLatency(ms: number) {
  const seconds = Math.max(0, ms) / 1000;
  const value = seconds < 10 ? seconds.toFixed(1).replace(/\.0$/, '') : Math.round(seconds).toString();
  return `${value}s`;
}

function productSourceLabel(product: ProductCandidate): string | null {
  if (product.provider && !['admin_verified', 'creator_verified', 'brand_verified', 'test_fixture', 'verified'].includes(product.provider)) {
    return product.provider.toLowerCase() === 'ebay' ? 'eBay' : product.provider;
  }
  if (!product.destination) return null;
  try {
    return new URL(product.destination).hostname.replace(/^www\./, '');
  } catch {
    return null;
  }
}

async function renderProducts(panel: HTMLElement, commerce: CommerceResponse, eventId: string, adminPayload?: { description: ObjectDescription; context: ReturnType<typeof surfaceContext>; timestamp_ms: number }) {
  const admin = adminPayload ? await browser.runtime.sendMessage({ type: 'VCL_ADMIN_STATUS' }).catch(() => ({ admin: false })) : { admin: false };
  const resultsDivider = document.createElement('div');
  Object.assign(resultsDivider.style, { marginTop: '18px', paddingTop: '14px', borderTop: '1px solid rgba(255,255,255,.10)' });
  panel.appendChild(resultsDivider);

  if (admin?.admin && commerce.verified_mapping?.reuse === 'same_video' && !commerce.verified_mapping.hit) {
    const debug = document.createElement('div');
    const vm = commerce.verified_mapping;
    const visual = typeof vm.visual_similarity === 'number' && typeof vm.visual_confidence === 'number'
      ? ` · visual ${vm.visual_similarity.toFixed(2)}/${vm.visual_confidence.toFixed(2)}`
      : '';
    const compared = typeof vm.candidates_compared === 'number' ? ` · compared ${vm.candidates_compared}` : '';
    debug.textContent = `Reuse: ${vm.reason ?? 'unknown'}${visual}${compared}`;
    Object.assign(debug.style, { fontSize: '10px', opacity: '0.5', margin: '-2px 0 8px' });
    panel.appendChild(debug);
  }

  if (__VCL_DEBUG_PROVENANCE__ && commerce.providers_used?.length) {
    const counts = new Map<string, number>();
    for (const product of commerce.products) {
      if (product.provider) counts.set(product.provider, (counts.get(product.provider) ?? 0) + 1);
    }
    if (counts.size) {
      const summary = document.createElement('div');
      summary.textContent = `Providers: ${[...counts.entries()].map(([name, n]) => `${name} ${n}`).join(' · ')}`;
      Object.assign(summary.style, { opacity: '0.6', fontSize: '11px', marginBottom: '6px' });
      panel.appendChild(summary);
    }
  }

  if (commerce.failure_state === 'PARTIAL_FAILURE' && commerce.products.length) {
    const partial = document.createElement('div');
    partial.textContent = 'Some comparisons failed; results may be incomplete.';
    Object.assign(partial.style, { opacity: '0.75', fontSize: '11px', marginBottom: '6px' });
    panel.appendChild(partial);
  }

  if (!commerce.products.length) {
    const empty = document.createElement('div');
    empty.textContent = commerce.identity_confirmation === 'required'
      ? 'Try a clearer view to confirm whether this is the product already verified in this video.'
      : commerce.state === 'TEMPORARILY_UNAVAILABLE'
      ? 'Shopping sources are temporarily unavailable. Try again.'
      : 'No useful product candidates returned.';
    Object.assign(empty.style, { opacity: '0.75' });
    panel.appendChild(empty);
    return;
  }

  const exactProducts = commerce.products.filter((product) => product.result_class === 'EXACT');
  const similarProducts = commerce.products.filter((product) => product.result_class === 'SIMILAR');
  // Keep RELATED in the API and internal data. Do not surface it in the
  // closed alpha until its relevance/utility has been independently validated.
  const SHOW_RELATED_RESULTS = false;
  const relatedProducts = SHOW_RELATED_RESULTS
    ? commerce.products.filter((product) => product.result_class === 'RELATED')
    : [];
  const visibleProducts = [...exactProducts, ...similarProducts, ...relatedProducts].slice(0, 8);

  const resultsMeta = document.createElement('div');
  const resultsCount = document.createElement('span');
  const resultsTime = document.createElement('span');
  resultsCount.textContent = `${visibleProducts.length} ${visibleProducts.length === 1 ? 'result' : 'results'}`;
  resultsTime.textContent = formatLatency(commerce.latency_ms);
  Object.assign(resultsMeta.style, {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    margin: '0 0 14px',
    fontSize: '12px',
    lineHeight: '1.2',
    opacity: '0.58',
    fontVariantNumeric: 'tabular-nums',
  });
  resultsMeta.append(resultsCount, resultsTime);
  panel.appendChild(resultsMeta);

  let currentSection: 'EXACT' | 'SIMILAR' | 'RELATED' | null = null;

  const appendSectionHeading = (relationship: 'EXACT' | 'SIMILAR' | 'RELATED') => {
    const section = document.createElement('div');
    const title = document.createElement('div');
    title.textContent = relationship === 'EXACT' ? 'Exact' : relationship === 'SIMILAR' ? 'Similar' : 'Related';
    Object.assign(section.style, {
      margin: relationship === 'EXACT' ? '0 0 8px' : '20px 0 8px',
      paddingTop: relationship === 'EXACT' ? '0' : '16px',
      borderTop: relationship === 'EXACT' ? 'none' : '1px solid rgba(255,255,255,.10)',
    });
    Object.assign(title.style, { fontSize: '15px', fontWeight: '700', letterSpacing: '-0.015em', lineHeight: '1.25' });
    section.appendChild(title);
    panel.appendChild(section);
  };

  for (const product of visibleProducts) {
    const relationship = product.result_class;
    if (relationship !== currentSection) {
      currentSection = relationship;
      appendSectionHeading(relationship);
    }
    const card = document.createElement('div');
    Object.assign(card.style, {
      margin: '8px 0 0',
      border: '1px solid rgba(255,255,255,.10)',
      borderRadius: '14px',
      background: 'rgba(255,255,255,.045)',
      overflow: 'hidden',
      transition: 'background 160ms ease, border-color 160ms ease',
    });
    card.addEventListener('mouseenter', () => {
      card.style.background = 'rgba(255,255,255,.07)';
      card.style.borderColor = 'rgba(255,255,255,.18)';
    });
    card.addEventListener('mouseleave', () => {
      card.style.background = 'rgba(255,255,255,.045)';
      card.style.borderColor = 'rgba(255,255,255,.10)';
    });

    const row = document.createElement(product.destination ? 'a' : 'div');
    if (row instanceof HTMLAnchorElement && product.destination) {
      row.href = product.destination;
      row.target = '_blank';
      row.rel = 'noopener noreferrer';
      if (product.attribution_token) {
        row.addEventListener('click', () => {
          void browser.runtime.sendMessage({ type: 'VCL_COMMERCE_CLICK', attribution_token: product.attribution_token }).catch(() => undefined);
        });
      }
    }
    Object.assign((row as HTMLElement).style, {
      display: 'grid', gridTemplateColumns: product.image_reference ? '64px 1fr' : '1fr', gap: '10px',
      padding: '10px', color: '#fff', textDecoration: 'none',
    });
    if (product.image_reference) {
      const img = document.createElement('img');
      img.src = product.image_reference;
      img.alt = '';
      Object.assign(img.style, { width: '64px', height: '64px', objectFit: 'cover', borderRadius: '10px' });
      row.appendChild(img);
    }
    const text = document.createElement('div');
    const title = document.createElement('div');
    title.textContent = product.title;
    Object.assign(title.style, { fontWeight: '650', lineHeight: '1.28', letterSpacing: '-0.01em' });
    const meta = document.createElement('div');
    const isCandidateVerified = relationship === 'EXACT' && ['admin_verified', 'creator_verified', 'brand_verified', 'test_fixture'].includes(product.provenance ?? '');
    const parts = [
      product.price && product.currency ? `${product.price} ${product.currency}` : null,
    ];
    if (__VCL_DEBUG_PROVENANCE__ && product.provider) parts.push(`source: ${product.provider}`);
    meta.textContent = parts.filter(Boolean).join(' · ');
    Object.assign(meta.style, { opacity: '0.7', marginTop: '4px' });
    text.append(title, meta);
    const sourceLabel = productSourceLabel(product);
    if (sourceLabel) {
      const providerLabel = document.createElement('div');
      providerLabel.textContent = sourceLabel;
      Object.assign(providerLabel.style, { fontSize: '11px', opacity: '0.62', marginTop: '2px' });
      text.appendChild(providerLabel);
    }
    row.appendChild(text);
    card.appendChild(row);

    if (!isCandidateVerified || (admin?.admin && adminPayload && relationship === 'EXACT')) {
      const feedback = document.createElement('div');
      Object.assign(feedback.style, {
        display: 'flex',
        gap: '6px',
        minHeight: '32px',
        alignItems: 'center',
        flexWrap: 'wrap',
        padding: '8px 10px 10px',
        marginLeft: product.image_reference ? '74px' : '0',
        borderTop: '1px solid rgba(255,255,255,.08)',
      });
      const yes = button('');
      const no = button('');
      yes.setAttribute('aria-label', 'Correct match');
      no.setAttribute('aria-label', 'Wrong match');
      yes.setAttribute('title', 'Correct match');
      no.setAttribute('title', 'Wrong match');
      const thumbUp = '<svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true"><path d="M8.5 20H5V10h3.5v10Zm2-10 3.2-5.2c.5-.8 1.8-.5 1.8.5V9h3.3c1.2 0 2.1 1.1 1.8 2.3l-1.2 5.8A3.5 3.5 0 0 1 16 20h-5.5V10Z" fill="currentColor"/></svg>';
      const thumbDown = '<svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true"><path d="M8.5 4H5v10h3.5V4Zm2 10 3.2 5.2c.5.8 1.8.5 1.8-.5V15h3.3c1.2 0 2.1-1.1 1.8-2.3l-1.2-5.8A3.5 3.5 0 0 0 16 4h-5.5v10Z" fill="currentColor"/></svg>';
      yes.innerHTML = thumbUp;
      no.innerHTML = thumbDown;
      Object.assign(yes.style, { width: '34px', height: '32px', padding: '0', display: 'grid', placeItems: 'center', color: '#fff' });
      Object.assign(no.style, { width: '34px', height: '32px', padding: '0', display: 'grid', placeItems: 'center', color: '#fff', opacity: '0.82' });
      let selectedFeedback: 'correct_match' | 'wrong_item' | null = null;
      const paintFeedback = () => {
        const activeStyle = { background: '#fff', color: '#111', opacity: '1' };
        const idleStyle = { background: 'transparent', color: '#fff', opacity: '0.82' };
        Object.assign(yes.style, selectedFeedback === 'correct_match' ? activeStyle : idleStyle);
        Object.assign(no.style, selectedFeedback === 'wrong_item' ? activeStyle : idleStyle);
        yes.setAttribute('aria-pressed', selectedFeedback === 'correct_match' ? 'true' : 'false');
        no.setAttribute('aria-pressed', selectedFeedback === 'wrong_item' ? 'true' : 'false');
      };
      const submit = async (feedback_type: 'correct_match' | 'wrong_item') => {
        const previous = selectedFeedback;
        selectedFeedback = feedback_type;
        paintFeedback();
        yes.disabled = true; no.disabled = true;
        const response = await browser.runtime.sendMessage({ type: 'VCL_FEEDBACK', event_id: eventId, result_id: product.id, feedback_type }).catch(() => null);
        yes.disabled = false; no.disabled = false;
        if (!response?.accepted) {
          selectedFeedback = previous;
          paintFeedback();
        }
      };
      yes.addEventListener('click', (event) => { event.preventDefault(); event.stopPropagation(); void submit('correct_match'); });
      no.addEventListener('click', (event) => { event.preventDefault(); event.stopPropagation(); void submit('wrong_item'); });
      paintFeedback();
      feedback.append(yes, no);
      if (admin?.admin && adminPayload && relationship === 'EXACT' && commerce.verified_mapping?.canonical_key) {
        const demote = button('Demote to Similar');
        Object.assign(demote.style, { height: '32px', padding: '0 9px', fontSize: '11px', opacity: '0.9' });
        demote.addEventListener('click', (event) => {
          event.preventDefault(); event.stopPropagation();
          demote.disabled = true; demote.textContent = 'Saving…';
          void browser.runtime.sendMessage({
            type: 'VCL_ADMIN_VERIFY',
            payload: {
              action: 'demote',
              platform: adminPayload.context.platform,
              content_ref: adminPayload.context.content_ref,
              canonical_key: commerce.verified_mapping?.canonical_key,
              product,
            },
          }).then((response) => {
            demote.textContent = response?.accepted ? '✓ Similar' : (typeof response?.error === 'string' ? response.error : 'Try again');
            demote.disabled = Boolean(response?.accepted);
          }).catch(() => { demote.textContent = 'Try again'; demote.disabled = false; });
        });
        feedback.appendChild(demote);
      }
      if (admin?.admin && adminPayload && relationship === 'SIMILAR') {
        const rememberedIdentity = Boolean(commerce.verified_mapping?.hit && commerce.verified_mapping?.canonical_key);
        const verify = button(rememberedIdentity ? 'Add verified offer' : 'Promote to Exact');
        Object.assign(verify.style, { height: '32px', padding: '0 9px', fontSize: '11px', opacity: '0.9' });
        verify.disabled = false;
        verify.addEventListener('click', (event) => {
          event.preventDefault(); event.stopPropagation();
          verify.disabled = true; verify.textContent = 'Saving…';
          void browser.runtime.sendMessage({
            type: 'VCL_ADMIN_VERIFY',
            payload: {
              action: 'verify',
              platform: adminPayload.context.platform,
              content_ref: adminPayload.context.content_ref,
              timestamp_ms: adminPayload.timestamp_ms,
              canonical_key_hint: commerce.verified_mapping?.canonical_key,
              description: adminPayload.description,
              product,
            },
          }).then((response) => {
            verify.textContent = response?.accepted
              ? (rememberedIdentity ? '✓ Offer added' : '✓ Verified')
              : (typeof response?.error === 'string' ? response.error : 'Try again');
            verify.disabled = Boolean(response?.accepted);
          }).catch(() => { verify.textContent = 'Try again'; verify.disabled = false; });
        });
        feedback.appendChild(verify);
      }
      card.appendChild(feedback);
    }
    panel.appendChild(card);
  }
}

type RosterResult = { products: readonly DescriptionProduct[]; unavailable: boolean };
const rosterCache = new Map<string, { expires: number; result: RosterResult }>();

function isValidRosterProduct(value: unknown): value is DescriptionProduct {
  if (!value || typeof value !== 'object') return false;
  const product = value as Record<string, unknown>;
  if (typeof product.id !== 'string' || !product.id.trim() || product.id.length > 220) return false;
  if (typeof product.title !== 'string' || !product.title.trim() || product.title.length > 500) return false;
  if (typeof product.destination !== 'string') return false;
  try {
    if (!/^https:\/\//i.test(new URL(product.destination).toString())) return false;
  } catch {
    return false;
  }
  if (product.colour !== undefined && typeof product.colour !== 'string') return false;
  if (product.price !== undefined && typeof product.price !== 'string') return false;
  if (product.currency !== undefined && typeof product.currency !== 'string') return false;
  if (product.image !== undefined && typeof product.image !== 'string') return false;
  if (product.campaign_id !== undefined && typeof product.campaign_id !== 'string') return false;
  if (product.start_ms !== undefined && (typeof product.start_ms !== 'number' || !Number.isFinite(product.start_ms))) return false;
  if (product.end_ms !== undefined && (typeof product.end_ms !== 'number' || !Number.isFinite(product.end_ms))) return false;
  return true;
}

async function loadDescriptionProducts(contentRef: string | null, timestampMs?: number | null): Promise<RosterResult> {
  if (!contentRef) return { products: [], unavailable: false };
  const key = `${contentRef}:${typeof timestampMs === 'number' ? Math.round(timestampMs / 1000) : 'all'}`;
  const cached = rosterCache.get(key);
  if (cached && cached.expires > Date.now()) return cached.result;
  try {
    const response = await Promise.race([
      browser.runtime.sendMessage({
        type: 'VCL_DESCRIPTION_PRODUCTS',
        content_ref: contentRef,
        timestamp_ms: typeof timestampMs === 'number' ? timestampMs : undefined,
      }),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('roster timeout')), 1500)),
    ]);
    if (response?.unavailable === true || !Array.isArray(response?.products)
        || !response.products.every(isValidRosterProduct)) {
      return { products: [], unavailable: true };
    }
    const result = { products: response.products, unavailable: false };
    rosterCache.set(key, { expires: Date.now() + 30_000, result });
    if (rosterCache.size > 20) rosterCache.delete(rosterCache.keys().next().value as string);
    return result;
  } catch {
    return { products: [], unavailable: true };
  }
}

function showDescriptionProducts(products: readonly DescriptionProduct[]) {
  const panel = basePanel('From the video description');
  const note = document.createElement('div');
  note.textContent = 'These product links come from the video description. No visual matching or model call is needed.';
  Object.assign(note.style, { opacity: '0.72', lineHeight: '1.4', marginBottom: '12px' });
  panel.appendChild(note);
  const campaignProduct = products.find((product) => product.campaign_id);
  if (campaignProduct?.campaign_id) {
    void browser.runtime.sendMessage({
      type: 'VCL_CAMPAIGN_EVENT',
      campaign_id: campaignProduct.campaign_id,
      video_id: surfaceContext().content_ref ?? 'unknown',
      product_id: campaignProduct.id ?? null,
      event_type: 'session',
      session_id: alphaSessionId,
      qa: new URL(location.href).searchParams.get('scoop_qa') === '1',
    }).catch(() => undefined);
  }

  for (const product of products) {
    const card = document.createElement('div');
    Object.assign(card.style, {
      margin: '8px 0 0', border: '1px solid rgba(255,255,255,.10)', borderRadius: '14px',
      background: 'rgba(255,255,255,.045)', overflow: 'hidden',
    });
    const row = document.createElement('a');
    row.href = product.destination;
    row.target = '_blank';
    row.rel = 'noopener noreferrer';
    row.addEventListener('click', () => {
      if (!product.campaign_id) return;
      void browser.runtime.sendMessage({
        type: 'VCL_CAMPAIGN_EVENT',
        campaign_id: product.campaign_id,
        video_id: surfaceContext().content_ref ?? 'unknown',
        product_id: product.id ?? product.destination,
        event_type: 'outbound_click',
        session_id: alphaSessionId,
        qa: new URL(location.href).searchParams.get('scoop_qa') === '1',
      }).catch(() => undefined);
    });
    Object.assign(row.style, {
      display: 'grid', gridTemplateColumns: '64px 1fr', gap: '10px', padding: '10px',
      color: '#fff', textDecoration: 'none',
    });
    const img = document.createElement('img');
    img.src = product.image;
    img.alt = '';
    Object.assign(img.style, { width: '64px', height: '64px', objectFit: 'cover', borderRadius: '10px' });
    row.appendChild(img);

    const text = document.createElement('div');
    const title = document.createElement('div');
    title.textContent = product.title;
    Object.assign(title.style, { fontWeight: '650', lineHeight: '1.28', letterSpacing: '-0.01em' });
    const meta = document.createElement('div');
    meta.textContent = [product.price && product.currency ? `${product.price} ${product.currency}` : null,
      product.colour].filter(Boolean).join(' · ');
    Object.assign(meta.style, { opacity: '0.7', marginTop: '4px' });
    const source = document.createElement('div');
    source.textContent = 'quince.com';
    Object.assign(source.style, { fontSize: '11px', opacity: '0.62', marginTop: '2px' });
    text.append(title, meta, source);
    row.appendChild(text);
    card.appendChild(row);
    panel.appendChild(card);
  }

  const footer = document.createElement('div');
  footer.textContent = 'Not a Quince page. Checkout happens on Quince.';
  Object.assign(footer.style, { opacity: '0.55', fontSize: '11px', marginTop: '14px' });
  panel.appendChild(footer);
  addClose(panel);
}

function showRosterUnavailable() {
  const panel = basePanel('Product roster unavailable');
  const message = document.createElement('div');
  message.textContent = 'Scoop could not check the curated product list. No visual search was started. Try again shortly.';
  Object.assign(message.style, { opacity: '0.78', lineHeight: '1.4' });
  panel.appendChild(message);
  addClose(panel);
}

function showInferenceDisabled() {
  const panel = basePanel('Search temporarily unavailable');
  const message = document.createElement('div');
  message.textContent = 'Scoop search is paused. Curated video products remain available.';
  Object.assign(message.style, { opacity: '0.78', lineHeight: '1.4' });
  panel.appendChild(message);
  addClose(panel);
}

async function showAnalysis(result: Extract<FrameCaptureResult, { ok: true }>, supplied?: ObjectDescription, captureDebug?: unknown, stageTiming: Record<string, number | null> = {}) {
  const roster = await loadDescriptionProducts(surfaceContext(result.currentTime).content_ref, Math.round(result.currentTime * 1000));
  if (roster.unavailable) {
    showRosterUnavailable();
    return;
  }
  if (remoteInferenceDisabled) {
    showInferenceDisabled();
    return;
  }
  const scoopEventId = crypto.randomUUID();
  const interactionStarted = Date.now();
  const panel = basePanel('Searching…');
  const controller = new AbortController();
  activeCapture = controller;
  const imageWrap = document.createElement('div');
  Object.assign(imageWrap.style, { display: 'flex', justifyContent: 'center', marginBottom: '10px' });
  const scanSurface = document.createElement('div');
  Object.assign(scanSurface.style, { position: 'relative', display: 'inline-block', overflow: 'hidden', borderRadius: '14px', background: '#000' });
  const image = document.createElement('img');
  image.src = result.dataUrl;
  image.alt = 'Selected item';
  Object.assign(image.style, { display: 'block', maxWidth: '100%', maxHeight: '220px', width: 'auto', height: 'auto' });
  const scanLine = document.createElement('div');
  scanLine.setAttribute('data-vcl-scan-line', 'true');
  Object.assign(scanLine.style, { position: 'absolute', left: '4%', right: '4%', top: '6%', height: '1px', borderRadius: '999px',
    background: 'rgba(255,255,255,.82)', boxShadow: '0 0 8px rgba(255,255,255,.6)', pointerEvents: 'none' });
  scanSurface.append(image, scanLine);
  imageWrap.appendChild(scanSurface);
  panel.appendChild(imageWrap);
  const scanAnimation = typeof (scanLine as any).animate === 'function' ? (scanLine as any).animate(
    [{ top: '6%', opacity: 0.2 }, { top: '92%', opacity: 0.85 }, { top: '6%', opacity: 0.2 }],
    { duration: 3400, iterations: Infinity, easing: 'ease-in-out' },
  ) : null;
  addClose(panel);
  let stopSearchingQuips = () => {};

  try {
    // Alpha baseline: analyze the user-approved 50% crop directly.
    // Model localization/detail crops are intentionally bypassed because they can
    // redirect attention away from the pixels the user actually selected.
    stageTiming.localization_ms = null;
    const panelTitle = panel.firstElementChild as HTMLElement;
    stopSearchingQuips = startSearchingQuips(panelTitle);
    const requestId = crypto.randomUUID();
    const visionStarted = Date.now();
    const response: unknown = supplied ?? await browser.runtime.sendMessage({ type: 'VCL_ANALYZE_SELECTION', requestId, event_id: scoopEventId, dataUrl: result.dataUrl, timestamp: result.currentTime,
      point: result.crop ? selectionPoint(result) : undefined });
    if (!supplied) stageTiming.vision_ms = Date.now() - visionStarted;
    if (controller.signal.aborted) return;
    if (response && typeof response === 'object' && 'error' in response && typeof response.error === 'string') throw new Error(response.error);
    const analysis = parseObjectDescription(response);

    const summary = document.createElement('div');
    const readable = (analysis.visible_text ?? []).map((value) => value.trim()).filter(Boolean);
    const nameLike = readable.find((value) => /^[A-Z][A-Z\-']{2,}$/.test(value));
    const numberLike = readable.find((value) => /^\d{1,3}$/.test(value));
    const strongestRetrievalEvidence = [
      ...(analysis.logos_markings ?? []),
      ...(analysis.distinctive_features ?? []),
      ...(analysis.shape_silhouette ?? []),
    ].map((value) => value.trim()).filter(Boolean);

    const titleParts = [
      analysis.brand_candidate,
      analysis.model_candidate,
      nameLike,
      numberLike,
      analysis.subcategory || analysis.category,
      analysis.color,
    ]
      .filter(Boolean)
      .filter((value, index, arr) => arr.findIndex((other) => String(other).toLowerCase() === String(value).toLowerCase()) === index);

    summary.textContent = titleParts.join(' ') || analysis.category;
    Object.assign(summary.style, { fontWeight: '700', marginBottom: '6px', paddingRight: '34px', fontSize: '14px' });
    panel.appendChild(summary);

    const attrs = document.createElement('div');
    const titleText = titleParts.map(String).join(' ').toLowerCase();
    const detailCandidates = [
      ...strongestRetrievalEvidence,
      ...analysis.style_attributes,
      analysis.material,
    ]
      .map((value) => value?.trim())
      .filter((value): value is string => Boolean(value))
      .filter((value) => !titleText.includes(value.toLowerCase()))
      .filter((value, index, arr) => arr.findIndex((other) => other.toLowerCase() === value.toLowerCase()) === index);

    const lowSignalMaterials = new Set(['polyester', 'cotton', 'synthetic']);
    const detailParts = [
      ...detailCandidates.filter((value) => !lowSignalMaterials.has(value.toLowerCase())),
      ...detailCandidates.filter((value) => lowSignalMaterials.has(value.toLowerCase())),
    ].slice(0, 2);

    attrs.textContent = detailParts.join(' · ');
    Object.assign(attrs.style, { opacity: '0.85', lineHeight: '1.45', marginBottom: '8px' });
    panel.appendChild(attrs);

    const confidence = document.createElement('div');
    confidence.textContent = `Search confidence: ${Math.round(analysis.confidence * 100)}%`;
    Object.assign(confidence.style, { opacity: '0.75' });
    panel.appendChild(confidence);

    const identityConfidence = document.createElement('div');
    identityConfidence.textContent = `Exact item confidence: ${Math.round(analysis.identity_confidence * 100)}%`;
    Object.assign(identityConfidence.style, { opacity: '0.75', marginTop: '3px' });
    panel.appendChild(identityConfidence);

    if (__VCL_DEBUG_PROVENANCE__) {
      const details = document.createElement('details');
      const label = document.createElement('summary'); label.textContent = 'Frame evidence provenance';
      const text = document.createElement('pre');
      text.style.whiteSpace = 'pre-wrap'; text.style.fontSize = '11px';
      text.textContent = JSON.stringify({ evidence: analysis.multi_frame ?? { frames_used: 1, changed_hypothesis: false }, capture: captureDebug, selection: result.crop, timing: stageTiming }, null, 2);
      details.append(label, text); panel.appendChild(details);
    }

    // A confident primary guess must not prevent the user from checking another view.
    // Confidence still comes from grounded evidence, never from action availability.
    let improveControls: HTMLElement[] = [];
    if (!supplied) {
      const improve = button('Check nearby moments');
      const note = document.createElement('div');
      note.textContent = 'Look around this moment for a clearer view.';
      Object.assign(note.style, { marginTop: '10px', lineHeight: '1.35', opacity: '0.78' });
      Object.assign(improve.style, { marginTop: '8px' });
      panel.append(note, improve);
      improveControls = [note, improve];
      improve.addEventListener('click', async () => {
        improve.disabled = true;
        const limitation = nearbyCaptureLimitation(result);
        if (limitation) {
          note.textContent = 'Can’t check nearby moments here. Keeping this result.';
          if (__VCL_DEBUG_PROVENANCE__) note.textContent += ` (${limitation})`;
          return;
        }
        note.textContent = 'Checking nearby moments…';
        let captured;
        try {
          captured = await captureNearbyFrames(result, controller.signal);
          if (controller.signal.aborted) return;
          if (!captured.frames.length) {
            note.textContent = 'No better view found. Keeping this result.';
            if (__VCL_DEBUG_PROVENANCE__) note.textContent += ` ${JSON.stringify(captured)}`;
            return;
          }
          const { multi_frame: _debug, ...primaryDescription } = analysis;
          const response = await browser.runtime.sendMessage({ type: 'VCL_ANALYZE_SELECTION', requestId: crypto.randomUUID(),
            dataUrl: result.dataUrl, timestamp: result.currentTime, primary_description: primaryDescription, nearby_frames: captured.frames,
            point: selectionPoint(result) });
          if (controller.signal.aborted) return;
          if (response?.error) throw new Error('Nearby analysis unavailable');
          const merged = parseObjectDescription(response);
          const debug = { attempts: captured.attempts, limitation: captured.limitation, mode: captured.mode, restored: captured.restored };
          if (merged.multi_frame?.changed_hypothesis) await showAnalysis(result, merged, debug);
          else {
            note.textContent = 'No clearer match found. Keeping this result.';
            if (__VCL_DEBUG_PROVENANCE__) {
              const text = document.createElement('pre'); text.style.whiteSpace = 'pre-wrap';
              text.textContent = JSON.stringify({ evidence: merged.multi_frame, capture: debug }, null, 2); panel.appendChild(text);
            }
          }
        } catch {
          if (!controller.signal.aborted) note.textContent = 'Can’t check nearby moments right now. Keeping this result.';
        } finally { if (captured) captured.frames.length = 0; }
      }, { once: true });
    }

    const commerceRaw = await browser.runtime.sendMessage({
      type: 'VCL_RESOLVE_PRODUCTS',
      requestId: crypto.randomUUID(),
      description: analysis,
      context: surfaceContext(result.currentTime),
      source_image: result.dataUrl,
      telemetry: { event_id: scoopEventId, session_id: alphaSessionId, interaction_started_at: interactionStarted },
    });
    if (controller.signal.aborted) return;
    if (commerceRaw && typeof commerceRaw === 'object' && typeof commerceRaw.error === 'string') throw new Error(commerceRaw.error);
    let commerce = parseCommerceResponse(commerceRaw);

    // Quality-aware VPM recovery: if exactly one known product survived all hard
    // compatibility gates but the current pixels were too weak for Exact, inspect
    // nearby views. Each nearby frame must independently clear the existing Exact
    // visual threshold; no threshold is lowered.
    if (!supplied && shouldAttemptVpmNearbyRecovery(commerce) && !nearbyCaptureLimitation(result)) {
      let captured;
      try {
        captured = await captureNearbyFrames(result, controller.signal);
        if (!controller.signal.aborted && captured.frames.length) {
          const { multi_frame: _debug, ...primaryDescription } = analysis;
          const nearbyRaw = await browser.runtime.sendMessage({
            type: 'VCL_ANALYZE_SELECTION',
            requestId: crypto.randomUUID(),
            dataUrl: result.dataUrl,
            timestamp: result.currentTime,
            primary_description: primaryDescription,
            nearby_frames: captured.frames,
            point: selectionPoint(result),
          });
          if (!controller.signal.aborted && !nearbyRaw?.error) {
            const merged = parseObjectDescription(nearbyRaw);
            if ((merged.multi_frame?.frames_used ?? 1) > 1) {
              for (const frame of captured.frames) {
                const recoveryRaw = await browser.runtime.sendMessage({
                  type: 'VCL_RESOLVE_PRODUCTS',
                  requestId: crypto.randomUUID(),
                  description: merged,
                  context: surfaceContext(result.currentTime),
                  source_image: frame.dataUrl,
                  vpm_observation_mode: 'nearby_frame_recovery',
                  telemetry: { event_id: crypto.randomUUID(), session_id: alphaSessionId, interaction_started_at: interactionStarted },
                });
                if (controller.signal.aborted) break;
                if (recoveryRaw && typeof recoveryRaw === 'object' && typeof recoveryRaw.error !== 'string') {
                  const recovered = parseCommerceResponse(recoveryRaw);
                  if (recovered.verified_mapping?.hit && recovered.products.some((product) => product.result_class === 'EXACT')) {
                    commerce = {
                      ...recovered,
                      verified_mapping: {
                        ...recovered.verified_mapping,
                        reuse: 'same_video',
                        reason: 'nearby_frame_visual_confirmed',
                      },
                    };
                    break;
                  }
                }
              }
            }
          }
        }
      } catch {
        // Recovery is opportunistic. Preserve the original fail-closed result.
      } finally {
        if (captured) captured.frames.length = 0;
      }
    }

    stopSearchingQuips();
    panelTitle.textContent = 'Scoop results';

    // A narrowed roster compares family representatives, not every variant, so
    // its hit is not an Exact. Belt and braces with the server's hit:false: if
    // either says narrowed, the Exact badge is unreachable.
    const narrowedRoster = commerce.verified_mapping?.narrowed === true;
    const verifiedProduct = commerce.verified_mapping?.hit && !narrowedRoster
      ? commerce.products.find((product) => product.result_class === 'EXACT') ?? commerce.products[0]
      : null;
    if (verifiedProduct) {
      const provenance = commerce.verified_mapping?.provenance ?? verifiedProduct.provenance ?? verifiedProduct.provider ?? 'verified_mapping';
      const isTestFixture = provenance === 'test_fixture';

      panel.firstElementChild!.remove();

      const exactBadge = document.createElement('div');
      exactBadge.textContent = '✓ Exact match';
      Object.assign(exactBadge.style, {
        display: 'inline-flex', alignItems: 'center', gap: '6px', width: 'fit-content',
        padding: '5px 9px', margin: '0 0 10px', borderRadius: '999px',
        background: 'rgba(255,255,255,.08)', border: '1px solid rgba(255,255,255,.18)', color: '#fff',
        fontWeight: '650', fontSize: '12px', letterSpacing: '-0.005em',
      });

      summary.textContent = verifiedProduct.title;
      Object.assign(summary.style, { fontSize: '17px', lineHeight: '1.22', letterSpacing: '-0.02em', marginBottom: '8px' });
      summary.before(exactBadge);

      attrs.textContent = verifiedProduct.brand ?? '';
      attrs.style.display = verifiedProduct.brand ? '' : 'none';

      confidence.remove();
      identityConfidence.remove();

      for (const control of improveControls) control.remove();

      if (typeof (panel as any).animate === 'function') {
        (panel as any).animate(
          [{ transform: 'scale(.985)' }, { transform: 'scale(1.012)' }, { transform: 'scale(1)' }],
          { duration: 650, easing: 'cubic-bezier(.2,.8,.2,1)' },
        );
        (exactBadge as any).animate(
          [{ opacity: 0, transform: 'translateY(4px) scale(.92)' }, { opacity: 1, transform: 'translateY(0) scale(1.06)' }, { opacity: 1, transform: 'scale(1)' }],
          { duration: 720, easing: 'cubic-bezier(.2,.8,.2,1)' },
        );
      }

      const sparkle = document.createElement('div');
      sparkle.textContent = '✦';
      sparkle.setAttribute('aria-hidden', 'true');
      Object.assign(sparkle.style, {
        position: 'absolute', top: '42px', right: '46px', pointerEvents: 'none',
        fontSize: '18px', opacity: '0',
      });
      panel.appendChild(sparkle);
      if (typeof (sparkle as any).animate === 'function') {
        const animation = (sparkle as any).animate(
          [{ opacity: 0, transform: 'translateY(4px) scale(.5) rotate(-12deg)' }, { opacity: 1, transform: 'translateY(-3px) scale(1.15) rotate(8deg)' }, { opacity: 0, transform: 'translateY(-10px) scale(.8) rotate(18deg)' }],
          { duration: 800, easing: 'ease-out' },
        );
        animation.addEventListener('finish', () => sparkle.remove(), { once: true });
      } else {
        sparkle.remove();
      }
    }
    if (__VCL_DEBUG_PROVENANCE__) {
      const timing = document.createElement('div');
      const total = Object.values(stageTiming).reduce<number>((sum, value) => sum + (value ?? 0), 0) + (commerce.timing?.total_ms ?? commerce.latency_ms);
      timing.textContent = `Timing · capture ${stageTiming.capture_ms ?? 'n/a'}ms · localization ${stageTiming.localization_ms ?? 'n/a'}ms · vision ${stageTiming.vision_ms ?? 'n/a'}ms · retrieval ${commerce.timing?.provider_retrieval_ms ?? 'n/a'}ms · verification ${commerce.timing?.candidate_verification_ms ?? 'n/a'}ms · total ${total}ms`;
      Object.assign(timing.style, { opacity: '0.6', fontSize: '11px', marginTop: '8px' });
      panel.appendChild(timing);
    }
    scanAnimation?.cancel();
    scanLine.remove();
    await renderProducts(panel, commerce, scoopEventId, {
      description: analysis,
      context: surfaceContext(result.currentTime),
      timestamp_ms: Math.round(result.currentTime * 1000),
    });
  } catch (error) {
    stopSearchingQuips();
    if (controller.signal.aborted) return;
    const panelTitle = panel.firstElementChild as HTMLElement;
    panelTitle.textContent = 'Scoop couldn’t finish the search';
    scanAnimation?.cancel();
    scanLine.remove();
    const message = document.createElement('div');
    const limits = [
      'Daily search limit reached. Resets at midnight UTC.',
      'Search limit reached. Try again in one minute.',
      'Scoop has reached its service budget. Please try later.',
    ];
    message.textContent = error instanceof Error && limits.includes(error.message)
      ? error.message : 'Scoop is temporarily unavailable. Try again in a moment.';
    Object.assign(message.style, { lineHeight: '1.4', opacity: '0.9', marginTop: '10px' });
    panel.appendChild(message);
  }
}

async function showSelectionPreview(clientX: number, clientY: number) {
  const video = document.querySelector('video');
  const currentTime = video instanceof HTMLVideoElement && Number.isFinite(video.currentTime) ? video.currentTime : null;
  const roster = await loadDescriptionProducts(surfaceContext(currentTime ?? undefined).content_ref,
    currentTime === null ? null : Math.round(currentTime * 1000));
  if (roster.unavailable) {
    showRosterUnavailable();
    return;
  }
  if (remoteInferenceDisabled) {
    showInferenceDisabled();
    return;
  }
  let cropFraction = 0.5;
  let manualOverride = false;
  let analysisCapture: Extract<FrameCaptureResult, { ok: true }> | null = null;
  let localizationRun = 0;
  const captureStarted = Date.now();
  let capture = captureSelectionAtClientPoint(clientX, clientY, cropFraction);
  const captureMs = Date.now() - captureStarted;
  if (!capture.ok) { showFailure(capture); return; }

  const panel = basePanel('Scoop this');
  const image = document.createElement('img');
  image.alt = 'Selected item preview';
  Object.assign(image.style, { display: 'block', width: '100%', height: '100%', borderRadius: '10px', background: '#000' });
  const preview = document.createElement('div');
  Object.assign(preview.style, { position: 'relative', width: '220px', height: '220px', margin: '0 auto 10px' });
  const pointMarker = document.createElement('span');
  Object.assign(pointMarker.style, { position: 'absolute', width: '54px', height: '54px', transform: 'translate(-50%, -50%)',
    pointerEvents: 'none', borderRadius: '12px',
    background: 'linear-gradient(#fff,#fff) left top/15px 3px no-repeat, linear-gradient(#fff,#fff) left top/3px 15px no-repeat, linear-gradient(#fff,#fff) right top/15px 3px no-repeat, linear-gradient(#fff,#fff) right top/3px 15px no-repeat, linear-gradient(#fff,#fff) left bottom/15px 3px no-repeat, linear-gradient(#fff,#fff) left bottom/3px 15px no-repeat, linear-gradient(#fff,#fff) right bottom/15px 3px no-repeat, linear-gradient(#fff,#fff) right bottom/3px 15px no-repeat',
    filter: 'drop-shadow(0 1px 2px rgba(0,0,0,.9)) drop-shadow(0 0 5px rgba(255,255,255,.55))' });
  preview.append(image, pointMarker); panel.appendChild(preview);

  const cropLabel = document.createElement('div');
  Object.assign(cropLabel.style, { opacity: '0.7', marginBottom: '10px' });
  panel.appendChild(cropLabel);

  const controls = document.createElement('div');
  Object.assign(controls.style, { display: 'flex', gap: '8px', flexWrap: 'wrap' });
  const tighter = button('− Tighter');
  const wider = button('+ Wider');
  const analyze = button('Search');
  Object.assign(analyze.style, { fontWeight: '700' });
  controls.append(tighter, wider, analyze);
  panel.appendChild(controls);

  const setPointReticle = () => {
    if (!capture.ok) return;
    const point = selectionPoint(capture);
    pointMarker.style.left = `${point.x * 100}%`; pointMarker.style.top = `${point.y * 100}%`;
    pointMarker.style.width = '54px'; pointMarker.style.height = '54px'; pointMarker.style.transform = 'translate(-50%, -50%)';
  };

  const refresh = () => {
    const next = captureSelectionAtClientPoint(clientX, clientY, cropFraction);
    if (!next.ok) { showFailure(next); return; }
    capture = next;
    analysisCapture = null;
    image.src = capture.dataUrl;
    setPointReticle();
    cropLabel.textContent = `Focus on the whole item you want. Use − / + only if Scoop needs more or less context. ${Math.round(cropFraction * 100)}% view.`;
  };

  const tryAutoFocus = async () => {
    if (manualOverride || !capture.ok || !capture.crop) return;
    const run = ++localizationRun;
    try {
      const localView = await cropFrozenSelection(capture, focusBox(capture));
      const located = await browser.runtime.sendMessage({ type: 'VCL_LOCATE_SELECTION', requestId: crypto.randomUUID(),
        dataUrl: capture.dataUrl, focusDataUrl: localView.dataUrl, point: selectionPoint(capture) });
      if (run !== localizationRun || manualOverride || located?.error) return;
      const box = validatedAutoFocusBox(located, capture);
      if (!box) return;
      const focused = await cropFrozenSelection(capture, box);
      if (run !== localizationRun || manualOverride) return;
      analysisCapture = focused;
      pointMarker.style.left = `${box.x * 100}%`; pointMarker.style.top = `${box.y * 100}%`;
      pointMarker.style.width = `${box.width * 100}%`; pointMarker.style.height = `${box.height * 100}%`;
      pointMarker.style.transform = 'none';
      pointMarker.style.transition = 'left .24s ease, top .24s ease, width .24s ease, height .24s ease, transform .24s ease';
      cropLabel.textContent = 'Scoop focused on this item. Widen only if it missed part of what you meant.';
    } catch {
      // Keep the known-good broad crop when localization is unavailable or uncertain.
    }
  };

  tighter.addEventListener('click', () => {
    manualOverride = true; localizationRun++;
    cropFraction = Math.max(0.22, Math.round((cropFraction - 0.1) * 100) / 100);
    refresh();
  });
  wider.addEventListener('click', () => {
    manualOverride = true; localizationRun++;
    cropFraction = Math.min(0.9, Math.round((cropFraction + 0.1) * 100) / 100);
    refresh();
  });
  analyze.addEventListener('click', () => {
    const selected = analysisCapture ?? (capture.ok ? capture : null);
    if (selected) void showAnalysis(selected, undefined, undefined, { capture_ms: captureMs });
  });

  refresh();
  void tryAutoFocus();
  addClose(panel);
}

function showOverlay() {
  cleanupScoopUi();
  const root = document.createElement('div');
  root.id = OVERLAY_ID;
  Object.assign(root.style, { position: 'fixed', inset: '0', zIndex: '2147483647', background: 'rgba(0,0,0,0.12)', cursor: 'crosshair' });
  const label = document.createElement('div');
  label.textContent = 'Scoop · click what you want · Esc to close';
  Object.assign(label.style, { position: 'fixed', top: '16px', left: '50%', transform: 'translateX(-50%)', padding: '8px 12px', borderRadius: '999px', background: '#111', color: '#fff', font: '13px system-ui, sans-serif', pointerEvents: 'none' });
  root.appendChild(label);
  root.addEventListener('click', (event) => {
    event.preventDefault(); event.stopPropagation();
    const clientX = event.clientX;
    const clientY = event.clientY;
    removeOverlay();
    showSelectionPreview(clientX, clientY);
  }, { once: true, capture: true });
  document.documentElement.appendChild(root);
}

function compareVersions(left: string, right: string): number {
  const a = left.split('.').map((value) => Number.parseInt(value, 10) || 0);
  const b = right.split('.').map((value) => Number.parseInt(value, 10) || 0);
  for (let index = 0; index < Math.max(a.length, b.length); index++) {
    const diff = (a[index] ?? 0) - (b[index] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

async function ensureAlphaAccess(): Promise<boolean> {
  const status = await browser.runtime.sendMessage({ type: 'VCL_ALPHA_STATUS' }).catch(() => ({ required: true, active: false }));
  applyLoadingConfig(status && 'ui_config' in status ? status.ui_config : undefined);
  remoteInferenceDisabled = status?.emergency_inference_disabled === true;
  const minimum = typeof status?.min_supported_extension_version === 'string' ? status.min_supported_extension_version : null;
  const current = browser.runtime.getManifest?.().version ?? '0.0.0';
  if (minimum && compareVersions(current, minimum) < 0) {
    window.alert(`This Scoop build (${current}) is below the supported version (${minimum}). Please update from the release link.`);
    return false;
  }
  if (!status?.required || status?.active) return true;
  const token = window.prompt('Paste your personal Scoop alpha invite code');
  if (!token?.trim()) return false;
  const activated = await browser.runtime.sendMessage({ type: 'VCL_ALPHA_ACTIVATE', token: token.trim() }).catch(() => ({ ok: false }));
  if (activated?.ok) return true;
  window.alert('That Scoop invite is invalid, expired, or already used on the maximum number of installs.');
  return false;
}

export default defineContentScript({
  matches: ['https://www.youtube.com/*', 'http://localhost/*', 'http://127.0.0.1/*'],
  main() {
    const toggleOverlay = () => {
      void ensureAlphaAccess().then((allowed) => {
        if (allowed) document.getElementById(OVERLAY_ID) ? removeOverlay() : showOverlay();
      });
    };
    browser.runtime.onMessage.addListener((message) => {
      if (message?.type === 'VCL_TOGGLE_OVERLAY') toggleOverlay();
    });
    // Browser-level regression gate hook: local test pages can open the
    // overlay without relying on an OS-level extension shortcut, which is
    // unavailable in headless Chrome. It has no effect on supported hosts.
    if (location.hostname === '127.0.0.1' || location.hostname === 'localhost') {
      document.documentElement.dataset.vclTestReady = 'true';
      window.addEventListener('vcl-test-toggle', toggleOverlay);
    }
    window.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') cleanupScoopUi();
      if (event.altKey && event.shiftKey && event.code === 'KeyA') {
        event.preventDefault();
        void browser.runtime.sendMessage({ type: 'VCL_ADMIN_STATUS' }).then(async (status) => {
          if (status?.admin) {
            const command = window.prompt('Scoop admin mode is active. Type INVITE to add another admin, LOGOUT to sign out, or Cancel to close.');
            if (!command?.trim()) return;
            if (command.trim().toUpperCase() === 'INVITE') {
              const invite = await browser.runtime.sendMessage({ type: 'VCL_ADMIN_CREATE_INVITE' }).catch(() => null);
              if (invite?.ok && invite?.code) {
                window.prompt('One-time admin invite code. Send this privately to the new admin:', invite.code);
              } else {
                window.alert('Could not create an admin invite.');
              }
              return;
            }
            if (command.trim().toUpperCase() === 'LOGOUT') {
              const result = await browser.runtime.sendMessage({ type: 'VCL_ADMIN_LOGOUT' }).catch(() => null);
              window.alert(result?.ok ? 'Scoop admin mode signed out on this browser.' : 'Could not sign out admin mode.');
            }
            return;
          }

          const token = window.prompt('Paste your Scoop master admin token or a one-time admin invite code');
          if (!token?.trim()) return;
          const response = await browser.runtime.sendMessage({ type: 'VCL_ADMIN_AUTH', token: token.trim() }).catch(() => null);
          window.alert(response?.admin ? 'Scoop admin mode enabled on this browser.' : 'Admin credential was not accepted.');
        }).catch(() => window.alert('Could not open Scoop admin controls.'));
      }
    });
    window.addEventListener('pagehide', cleanupScoopUi, { once: true });
    window.addEventListener('beforeunload', cleanupScoopUi, { once: true });
  },
});
