import { useEffect, useState } from 'react';
import { Language, TranslationsMap } from '../types';
import { Storage } from './storage';

const STORAGE_CACHE_KEY = 'mobile_web_translator_cache_v2';

let memoryCache: Record<string, string> = {};
let cacheLoaded = false;

const translatorPromises: Partial<Record<Language, Promise<any | null>>> = {};
const inFlightRequests = new Map<string, Promise<string>>();

type ApiMode = 'standard' | 'legacy-translation' | 'legacy-ai' | 'none';

const EXACT_FALLBACK_MAP: Record<string, { en: string; zh: string }> = {
  // Seeded Merchants
  'Nhà Hàng Hoàng Yến Cuisine': { en: 'Hoang Yen Cuisine Restaurant', zh: '黄燕特色美食餐厅' },
  'Kingdom KTV Luxury': { en: 'Kingdom Luxury KTV Club', zh: '王国豪华KTV娱乐会所' },
  'An Nam Traditional Spa & Massage': { en: 'An Nam Wellness Spa & Massage', zh: '安南传统养生水疗按摩' },
  // Seeded Branches
  'Hoàng Yến - Chi nhánh Quận 1': { en: 'Hoang Yen - District 1 Branch', zh: '黄燕 - 第1郡分店' },
  'Kingdom KTV - Chi nhánh Trung Tâm': { en: 'Kingdom KTV - Central Branch', zh: '王国KTV - 中心分店' },
  'An Nam Spa - Chi nhánh Thảo Điền': { en: 'An Nam Spa - Thao Dien Branch', zh: '安南水疗 - 草田分店' },
  'Chi nhánh Quận 1': { en: 'District 1 Branch', zh: '第1郡分店' },
  'Chi nhánh Trung Tâm': { en: 'Central Branch', zh: '中心分店' },
  'Chi nhánh Thảo Điền': { en: 'Thao Dien Branch', zh: '草田分店' },
  // Seeded Addresses
  '148 Hai Bà Trưng, P. Đa Kao, Quận 1, TP.HCM': {
    en: '148 Hai Ba Trung, Da Kao Ward, District 1, Ho Chi Minh City',
    zh: '胡志明市第1郡多考坊二征夫人路148号',
  },
  '148 Hai Bà Trưng, P. Đa Kao, Quận 1': {
    en: '148 Hai Ba Trung, Da Kao Ward, District 1',
    zh: '第1郡多考坊二征夫人路148号',
  },
  '67 Phạm Viết Chánh, P. Nguyễn Cư Trinh, Quận 1, TP.HCM': {
    en: '67 Pham Viet Chanh, Nguyen Cu Trinh Ward, District 1, Ho Chi Minh City',
    zh: '胡志明市第1郡阮居贞坊范曰政路67号',
  },
  '67 Phạm Viết Chánh, Quận 1': {
    en: '67 Pham Viet Chanh, District 1',
    zh: '第1郡范曰政路67号',
  },
  '26 Thảo Điền, TP. Thủ Đức, TP.HCM': {
    en: '26 Thao Dien, Thu Duc City, Ho Chi Minh City',
    zh: '胡志明市守德市草田路26号',
  },
  '26 Thảo Điền, TP. Thủ Đức': {
    en: '26 Thao Dien, Thu Duc City',
    zh: '守德市草田路26号',
  },
  'Chưa cập nhật địa chỉ': { en: 'Address not updated', zh: '暂未更新地址' },
  // Categories
  'Ẩm thực & Nhà hàng': { en: 'Dining & Restaurants', zh: '餐饮美食' },
  'Nhà hàng & Ẩm thực': { en: 'Restaurants & Dining', zh: '餐饮美食' },
  'Karaoke & Giải trí': { en: 'Karaoke & Entertainment', zh: 'KTV与娱乐' },
  'Massage & Spa': { en: 'Spa & Massage', zh: '水疗与按摩' },
  'Spa & Chăm sóc sức khỏe': { en: 'Spa & Wellness', zh: '水疗与养生' },
  'Khách sạn & Lưu trú': { en: 'Hotels & Stays', zh: '酒店住宿' },
  'Thời trang & Mua sắm': { en: 'Fashion & Shopping', zh: '时尚购物' },
  // Packages
  'Gói Khởi Động': { en: 'Starter Pack', zh: '新手体验包' },
  'Gói Tiêu Chuẩn': { en: 'Standard Pack', zh: '标准充值包' },
  'Gói VIP Vàng': { en: 'VIP Gold Pack', zh: '黄金VIP充值包' },
  'Gói VIP Kim Cương': { en: 'VIP Diamond Pack', zh: '钻石尊享充值包' },
  // Common descriptions
  'Giao dịch ví hội viên': { en: 'Member wallet transaction', zh: '会员钱包交易' },
  'Nạp tiền chào mừng - Demo': { en: 'Welcome Top-up Bonus - Demo', zh: '新会员欢迎充值 - 演示' },
  'Admin nạp tiền demo': { en: 'Admin Demo Top-up', zh: '管理员演示充值' },
  'Admin rút tiền demo': { en: 'Admin Demo Withdrawal', zh: '管理员演示扣款' },
  'Thanh toán trực tiếp tại quầy': { en: 'Direct Counter Payment', zh: '柜台直接付款' },
  'Thanh toán hoá đơn dịch vụ': { en: 'Service Bill Payment', zh: '服务账单支付' },
  'Thanh toán hóa đơn dịch vụ': { en: 'Service Bill Payment', zh: '服务账单支付' },
  'Hoàn tiền giao dịch': { en: 'Transaction Refund', zh: '交易退款' },
  'Đề nghị rút tiền': { en: 'Withdrawal request', zh: '提现申请' },
};

const BRAND_PREFIX_MAP: Record<string, { en: string; zh: string }> = {
  'hoàng yến': { en: 'Hoang Yen', zh: '黄燕' },
  'nhà hàng hoàng yến cuisine': { en: 'Hoang Yen Cuisine Restaurant', zh: '黄燕特色美食餐厅' },
  'kingdom ktv': { en: 'Kingdom KTV', zh: '王国KTV' },
  'kingdom ktv luxury': { en: 'Kingdom Luxury KTV Club', zh: '王国豪华KTV娱乐会所' },
  'an nam spa': { en: 'An Nam Spa', zh: '安南水疗' },
  'an nam traditional spa & massage': { en: 'An Nam Wellness Spa & Massage', zh: '安南传统养生水疗按摩' },
};

function stripDiacritics(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

function translateLocationToken(loc: string, lang: 'en' | 'zh'): string {
  const clean = loc.trim();
  const lower = clean.toLowerCase();

  if (lower === 'trung tâm') return lang === 'en' ? 'Central' : '中心';
  if (lower === 'thảo điền') return lang === 'en' ? 'Thao Dien' : '草田';
  if (lower === 'đa kao') return lang === 'en' ? 'Da Kao' : '多考';
  if (lower === 'nguyễn cư trinh') return lang === 'en' ? 'Nguyen Cu Trinh' : '阮居贞';
  if (lower === 'hai bà trưng') return lang === 'en' ? 'Hai Ba Trung' : '二征夫人';
  if (lower === 'phạm viết chánh') return lang === 'en' ? 'Pham Viet Chanh' : '范曰政';

  const qNum = clean.match(/^Quận\s*(\d+)$/i);
  if (qNum) return lang === 'en' ? `District ${qNum[1]}` : `第${qNum[1]}郡`;

  const qName = clean.match(/^Quận\s+(.+)$/i);
  if (qName) {
    const val = translateLocationToken(qName[1], lang);
    return lang === 'en' ? `${val} District` : `${val}郡`;
  }

  const tpMatch = clean.match(/^(?:TP\.?|Thành phố)\s*(.+)$/i);
  if (tpMatch) {
    const cityRaw = tpMatch[1].trim().toLowerCase();
    if (cityRaw === 'hcm' || cityRaw === 'hồ chí minh') {
      return lang === 'en' ? 'Ho Chi Minh City' : '胡志明市';
    }
    if (cityRaw === 'thủ đức') {
      return lang === 'en' ? 'Thu Duc City' : '守德市';
    }
    if (cityRaw === 'hà nội') {
      return lang === 'en' ? 'Hanoi' : '河内市';
    }
    if (cityRaw === 'đà nẵng') {
      return lang === 'en' ? 'Da Nang' : '岘港市';
    }
    const cityName = stripDiacritics(tpMatch[1].trim());
    return lang === 'en' ? `${cityName} City` : `${cityName}市`;
  }

  const wardNum = clean.match(/^(?:P\.|Phường)\s*(\d+)$/i);
  if (wardNum) return lang === 'en' ? `Ward ${wardNum[1]}` : `第${wardNum[1]}坊`;

  const wardName = clean.match(/^(?:P\.|Phường)\s*(.+)$/i);
  if (wardName) {
    const w = wardName[1].trim();
    const mapped = translateLocationToken(w, lang);
    return lang === 'en' ? `${mapped === w ? stripDiacritics(w) : mapped} Ward` : `${mapped}坊`;
  }

  const hcmBare = /^(?:hcm|tp\.?hcm|hồ chí minh)$/i.test(clean);
  if (hcmBare) return lang === 'en' ? 'Ho Chi Minh City' : '胡志明市';

  return lang === 'en' ? stripDiacritics(clean) : clean;
}

function smartTranslateAddress(text: string, lang: 'en' | 'zh'): string | null {
  if (!/(?:,\s*|\b(?:Quận|Phường|P\.|TP\.|Thành phố|Đường|Thảo Điền|Hai Bà Trưng)\b)/i.test(text)) {
    return null;
  }
  const parts = text.split(',').map((p) => p.trim()).filter(Boolean);
  if (parts.length < 2) return null;

  if (lang === 'en') {
    const translatedParts = parts.map((p) => {
      const streetWithNum = p.match(/^(\d+[A-Za-z/-]*)\s+(.+)$/);
      if (streetWithNum && !/^(?:P\.|Phường|Quận|TP\.|Huyện|Xã)/i.test(p)) {
        const rest = streetWithNum[2].trim();
        return `${streetWithNum[1]} ${stripDiacritics(rest)}`;
      }
      return translateLocationToken(p, 'en');
    });
    return translatedParts.join(', ');
  }

  const translatedParts = parts.map((p) => {
    const streetWithNum = p.match(/^(\d+[A-Za-z/-]*)\s+(.+)$/);
    if (streetWithNum && !/^(?:P\.|Phường|Quận|TP\.|Huyện|Xã)/i.test(p)) {
      const roadRaw = streetWithNum[2].trim().replace(/^Đường\s+/i, '');
      const roadMapped = translateLocationToken(roadRaw, 'zh');
      return `${roadMapped === roadRaw ? roadRaw : roadMapped}路${streetWithNum[1]}号`;
    }
    return translateLocationToken(p, 'zh');
  });
  return translatedParts.reverse().join('');
}

export function smartFallbackTranslate(text: string, targetLang: Language): string {
  if (!text || targetLang === 'vi') return text;
  const clean = text.trim();
  if (!clean) return text;
  const lang: 'en' | 'zh' = targetLang === 'zh' ? 'zh' : 'en';

  // 1. Exact known phrase lookup
  const exact = EXACT_FALLBACK_MAP[clean];
  if (exact) return exact[lang];

  // 2. Payment at venue: "Thanh toán tại <venue> [Mã: <code>]" or "Thanh toán tại <venue>"
  const payAtMatch = clean.match(/^Thanh toán tại\s+(.+?)(?:\s*\[Mã:\s*([^\]]+)\])?$/i);
  if (payAtMatch) {
    const venueRaw = payAtMatch[1].trim();
    const code = payAtMatch[2]?.trim();
    const trVenue = smartFallbackTranslate(venueRaw, lang);
    if (lang === 'zh') {
      return code ? `在 ${trVenue} 付款 [编号: ${code}]` : `在 ${trVenue} 付款`;
    }
    return code ? `Payment at ${trVenue} [Code: ${code}]` : `Payment at ${trVenue}`;
  }

  // 3. Bill payment: "Thanh toán hóa đơn [<venue>] - Mã GD: <code>" or similar
  const billMatch = clean.match(/^Thanh toán h[oó]a đơn\s*\[([^\]]+)\](?:\s*-\s*Mã GD:\s*(.+))?$/i);
  if (billMatch) {
    const venueRaw = billMatch[1].trim();
    const code = billMatch[2]?.trim();
    const trVenue = smartFallbackTranslate(venueRaw, lang);
    if (lang === 'zh') {
      return code ? `账单支付 [${trVenue}] - 交易编号: ${code}` : `账单支付 [${trVenue}]`;
    }
    return code ? `Bill payment [${trVenue}] - Tx ID: ${code}` : `Bill payment [${trVenue}]`;
  }

  // 4. SePay VietQR top-up: "Nạp tiền SePay VietQR [Mã: <code>]" or "(<pkg>)"
  const sepayCodeMatch = clean.match(/^Nạp tiền SePay VietQR\s*\[Mã:\s*([^\]]+)\]$/i);
  if (sepayCodeMatch) {
    const code = sepayCodeMatch[1].trim();
    return lang === 'zh' ? `SePay VietQR 充值 [编号: ${code}]` : `SePay VietQR Top-up [Code: ${code}]`;
  }
  const sepayPkgMatch = clean.match(/^Nạp tiền SePay VietQR\s*\(([^)]+)\)$/i);
  if (sepayPkgMatch) {
    const pkg = smartFallbackTranslate(sepayPkgMatch[1].trim(), lang);
    return lang === 'zh' ? `SePay VietQR 充值 (${pkg})` : `SePay VietQR Top-up (${pkg})`;
  }
  const topupNoteMatch = clean.match(/^Nạp tiền ví:\s*(.+)$/i);
  if (topupNoteMatch) {
    const note = smartFallbackTranslate(topupNoteMatch[1].trim(), lang);
    return lang === 'zh' ? `钱包充值: ${note}` : `Wallet top-up: ${note}`;
  }
  const genericTopupMatch = clean.match(/^Nạp tiền\s+(.+)$/i);
  if (genericTopupMatch) {
    const rest = smartFallbackTranslate(genericTopupMatch[1].trim(), lang);
    return lang === 'zh' ? `充值: ${rest}` : `Top-up: ${rest}`;
  }

  // 5. Settlement / Withdrawals
  const holdMatch = clean.match(/^Tạm giữ giải ngân\s*(.+)$/i);
  if (holdMatch) {
    return lang === 'zh' ? `结算暂扣 ${holdMatch[1]}` : `Settlement hold ${holdMatch[1]}`;
  }
  const payoutMatch = clean.match(/^Giải ngân\s*(.+)$/i);
  if (payoutMatch) {
    return lang === 'zh' ? `结算放款 ${payoutMatch[1]}` : `Settlement payout ${payoutMatch[1]}`;
  }

  // 6. Demo POS / Cashier descriptions
  const vipDinnerMatch = clean.match(/^Thanh toán tiệc tối phòng VIP\s*(\S+)(?:\s*\((\d+)\s*khách\))?$/i);
  if (vipDinnerMatch) {
    return lang === 'zh'
      ? (vipDinnerMatch[2]
          ? `VIP ${vipDinnerMatch[1]}号包厢晚宴付款 (${vipDinnerMatch[2]}位客人)`
          : `VIP ${vipDinnerMatch[1]}号包厢晚宴付款`)
      : (vipDinnerMatch[2]
          ? `VIP Room ${vipDinnerMatch[1]} Dinner Payment (${vipDinnerMatch[2]} guests)`
          : `VIP Room ${vipDinnerMatch[1]} Dinner Payment`);
  }

  const massageMatch = clean.match(/^Dịch vụ Massage\s+(.+?)\s*(\d+)\s*(?:phút|p)$/i) || clean.match(/^Dịch vụ Massage\s+(.+?)\s*\((\d+)\s*(?:phút|p)\)$/i);
  if (massageMatch) {
    const style = massageMatch[1].trim();
    const mins = massageMatch[2];
    if (lang === 'zh') {
      const styleZh = /thảo dược/i.test(style)
        ? '草本身体'
        : /bấm huyệt cổ truyền/i.test(style)
        ? '传统穴位推拿'
        : style;
      return `${styleZh}按摩服务 (${mins}分钟)`;
    }
    const styleEn = /body thảo dược/i.test(style)
      ? 'Herbal Body'
      : /bấm huyệt cổ truyền/i.test(style)
      ? 'Traditional Acupressure'
      : stripDiacritics(style);
    return `${styleEn} Massage (${mins} mins)`;
  }

  const guestVipMatch = clean.match(/^Khách\s+(.+?)\s*-\s*Phòng VIP\s*(\S+)$/i);
  if (guestVipMatch) {
    return lang === 'zh'
      ? `贵宾 ${guestVipMatch[1]} - VIP ${guestVipMatch[2]}号包厢`
      : `Guest ${stripDiacritics(guestVipMatch[1])} - VIP Room ${guestVipMatch[2]}`;
  }

  const tableMatch = clean.match(/^Bàn\s*(\S+)\s*-\s*(.+)$/i);
  if (tableMatch) {
    const tbl = tableMatch[1];
    const detail = tableMatch[2].trim();
    let trDetail = detail;
    if (/^Bia tươi và đồ ăn nhẹ$/i.test(detail)) {
      trDetail = lang === 'zh' ? '精酿生啤与小食' : 'Draft Beer & Snacks';
    } else if (/^Combo KTV Luxury\s*(\d+)h$/i.test(detail)) {
      const h = detail.match(/(\d+)/)?.[1] || '3';
      trDetail = lang === 'zh' ? `KTV 豪华套餐 ${h}小时` : `KTV Luxury Combo ${h}h`;
    } else {
      trDetail = smartFallbackTranslate(detail, lang);
    }
    return lang === 'zh' ? `${tbl}号桌 - ${trDetail}` : `Table ${tbl} - ${trDetail}`;
  }

  // 7. Branch name pattern: "<Brand> - Chi nhánh <Loc>" or "Chi nhánh <Loc>"
  const fullBranchMatch = clean.match(/^(.+?)\s*-\s*Chi nhánh\s+(.+)$/i);
  if (fullBranchMatch) {
    const brandRaw = fullBranchMatch[1].trim();
    const locRaw = fullBranchMatch[2].trim();
    const brandKnown = BRAND_PREFIX_MAP[brandRaw.toLowerCase()];
    const trBrand = brandKnown ? brandKnown[lang] : smartFallbackTranslate(brandRaw, lang);
    const trLoc = translateLocationToken(locRaw, lang);
    return lang === 'zh' ? `${trBrand} - ${trLoc}分店` : `${trBrand} - ${trLoc} Branch`;
  }
  const shortBranchMatch = clean.match(/^Chi nhánh\s+(.+)$/i);
  if (shortBranchMatch) {
    const trLoc = translateLocationToken(shortBranchMatch[1].trim(), lang);
    return lang === 'zh' ? `${trLoc}分店` : `${trLoc} Branch`;
  }

  // 8. Brand substring prefix
  const brandMatch = BRAND_PREFIX_MAP[clean.toLowerCase()];
  if (brandMatch) return brandMatch[lang];

  // 9. Address heuristics
  const addrTr = smartTranslateAddress(clean, lang);
  if (addrTr) return addrTr;

  return text;
}

async function ensureCacheLoaded(): Promise<void> {
  if (cacheLoaded) return;
  cacheLoaded = true;
  try {
    const raw = await Storage.getItem(STORAGE_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        memoryCache = { ...parsed, ...memoryCache };
      }
    }
  } catch {
    // Ignore storage read errors
  }
}

async function saveCache(): Promise<void> {
  try {
    const keys = Object.keys(memoryCache);
    if (keys.length > 400) {
      const trimmed: Record<string, string> = {};
      keys.slice(keys.length - 300).forEach((k) => {
        trimmed[k] = memoryCache[k];
      });
      memoryCache = trimmed;
    }
    await Storage.setItem(STORAGE_CACHE_KEY, JSON.stringify(memoryCache));
  } catch {
    // Ignore storage write errors
  }
}

function parseTranslationsMap(raw?: TranslationsMap | string): TranslationsMap | undefined {
  if (!raw) return undefined;
  if (typeof raw === 'object') return raw;
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as TranslationsMap;
    } catch {
      return undefined;
    }
  }
  return undefined;
}

function detectWebTranslatorApi(): ApiMode {
  const g = globalThis as any;
  if (typeof g === 'undefined') return 'none';
  if ('Translator' in g && typeof g.Translator?.create === 'function') return 'standard';
  if ('translation' in g && typeof g.translation?.createTranslator === 'function') return 'legacy-translation';
  if (g.ai?.translator && typeof g.ai.translator.create === 'function') return 'legacy-ai';
  return 'none';
}

async function createPairTranslator(
  mode: ApiMode,
  sourceLanguage: string,
  targetLanguage: string,
  allowCreateOnDownloadable: boolean
): Promise<any | null> {
  const g = globalThis as any;
  const opts = { sourceLanguage, targetLanguage };
  try {
    if (mode === 'standard') {
      if (typeof g.Translator.availability === 'function') {
        const avail = await g.Translator.availability(opts);
        if (avail === 'unavailable') return null;
        if ((avail === 'downloadable' || avail === 'downloading') && !allowCreateOnDownloadable) {
          return null;
        }
      }
      return await g.Translator.create(opts);
    }
    if (mode === 'legacy-translation') {
      if (typeof g.translation.canTranslate === 'function') {
        const can = await g.translation.canTranslate(opts);
        if (can === 'no') return null;
        if (can === 'after-download' && !allowCreateOnDownloadable) return null;
      }
      return await g.translation.createTranslator(opts);
    }
    if (mode === 'legacy-ai') {
      if (typeof g.ai.translator.capabilities === 'function') {
        const caps = await g.ai.translator.capabilities();
        const avail = caps?.languagePairAvailable?.(sourceLanguage, targetLanguage);
        if (avail === 'no') return null;
        if (avail === 'after-download' && !allowCreateOnDownloadable) return null;
      }
      return await g.ai.translator.create(opts);
    }
  } catch {
    return null;
  }
  return null;
}

function getCandidateLangTags(targetLang: Language): string[] {
  if (targetLang === 'zh') return ['zh', 'zh-Hans', 'zh-CN'];
  return [targetLang];
}

async function getTranslatorInstance(
  targetLang: Language,
  allowCreateOnDownloadable = false
): Promise<any | null> {
  if (targetLang === 'vi') return null;
  if (translatorPromises[targetLang]) return translatorPromises[targetLang]!;

  const mode = detectWebTranslatorApi();
  if (mode === 'none') return null;

  const promise = (async () => {
    const candidates = getCandidateLangTags(targetLang);

    // 1. Direct translation (vi -> targetLang / zh-Hans / zh-CN)
    for (const tag of candidates) {
      const direct = await createPairTranslator(mode, 'vi', tag, allowCreateOnDownloadable);
      if (direct && typeof direct.translate === 'function') {
        return direct;
      }
    }

    // 2. 2-hop pivot via English (vi -> en -> zh) for browsers lacking direct vi -> zh
    if (targetLang !== 'en') {
      const viToEn = await createPairTranslator(mode, 'vi', 'en', allowCreateOnDownloadable);
      if (viToEn && typeof viToEn.translate === 'function') {
        for (const tag of candidates) {
          const enToTarget = await createPairTranslator(mode, 'en', tag, allowCreateOnDownloadable);
          if (enToTarget && typeof enToTarget.translate === 'function') {
            return {
              async translate(input: string) {
                const mid = await viToEn.translate(input);
                if (!mid) return input;
                return await enToTarget.translate(mid);
              },
            };
          }
        }
      }
    }

    // Never permanently cache null so later user interactions can retry
    delete translatorPromises[targetLang];
    return null;
  })();

  translatorPromises[targetLang] = promise;
  return promise;
}

export function warmUpWebTranslator(targetLang: Language, allowCreate = false): void {
  if (targetLang === 'vi') return;
  if (allowCreate) {
    // Allow re-attempt if an earlier passive check wasn't ready yet
    translatorPromises[targetLang]?.then((inst) => {
      if (!inst) {
        delete translatorPromises[targetLang];
        void getTranslatorInstance(targetLang, true);
      }
    });
    if (!translatorPromises[targetLang]) {
      void getTranslatorInstance(targetLang, true);
    }
    return;
  }
  void getTranslatorInstance(targetLang, false);
}

export function getDateLocale(lang: Language): string {
  if (lang === 'zh') return 'zh-CN';
  if (lang === 'en') return 'en-US';
  return 'vi-VN';
}

export function formatCurrency(num: number | undefined | null, lang: Language): string {
  const unit = lang === 'vi' ? 'đ' : 'VND';
  return `${Number(num || 0).toLocaleString(getDateLocale(lang))} ${unit}`;
}

function getDbFallback(
  text: string,
  targetLang: Language,
  dbTranslations?: TranslationsMap | string
): string {
  const parsed = parseTranslationsMap(dbTranslations);
  if (parsed && parsed[targetLang]) {
    const candidate = parsed[targetLang]!.trim();
    if (candidate && candidate !== text.trim()) {
      return candidate;
    }
  }
  const smart = smartFallbackTranslate(text, targetLang);
  if (smart && smart !== text.trim()) {
    return smart;
  }
  return text;
}

export function getImmediateTranslatedText(
  text: string | undefined,
  targetLang: Language,
  dbTranslations?: TranslationsMap | string
): string {
  if (!text) return '';
  const clean = text.trim();
  if (!clean || targetLang === 'vi') return text;

  const cacheKey = `${targetLang}:${clean}`;
  if (memoryCache[cacheKey]) return memoryCache[cacheKey];

  return getDbFallback(clean, targetLang, dbTranslations);
}

export async function translateDbText(
  text: string | undefined,
  targetLang: Language,
  dbTranslations?: TranslationsMap | string
): Promise<string> {
  if (!text) return '';
  const clean = text.trim();
  if (!clean || targetLang === 'vi') return text;

  await ensureCacheLoaded();

  const cacheKey = `${targetLang}:${clean}`;
  if (memoryCache[cacheKey]) return memoryCache[cacheKey];

  const pending = inFlightRequests.get(cacheKey);
  if (pending) return pending;

  const task = (async () => {
    const translator = await getTranslatorInstance(targetLang, true);
    if (translator && typeof translator.translate === 'function') {
      try {
        const result = (await translator.translate(clean))?.trim();
        if (result && result !== clean) {
          memoryCache[cacheKey] = result;
          void saveCache();
          return result;
        }
      } catch {
        // Fallback below
      }
    }

    const fallback = getDbFallback(clean, targetLang, dbTranslations);
    if (fallback !== clean) {
      memoryCache[cacheKey] = fallback;
      void saveCache();
    }
    return fallback;
  })().finally(() => {
    inFlightRequests.delete(cacheKey);
  });

  inFlightRequests.set(cacheKey, task);
  return task;
}

export async function translateErrorMessage(
  err: any,
  targetLang: Language,
  fallbackMessage: string
): Promise<string> {
  const raw = err?.message ? String(err.message).trim() : '';
  if (!raw) return fallbackMessage;
  if (targetLang === 'vi') return raw;
  return await translateDbText(raw, targetLang);
}

export function useTranslatedText(
  text: string | undefined,
  targetLang: Language,
  dbTranslations?: TranslationsMap | string
): string {
  const parsed = parseTranslationsMap(dbTranslations);
  const [resolved, setResolved] = useState<string>(() =>
    getImmediateTranslatedText(text, targetLang, parsed)
  );

  useEffect(() => {
    let active = true;
    const immediate = getImmediateTranslatedText(text, targetLang, parsed);
    setResolved(immediate);

    if (!text || targetLang === 'vi') {
      return () => {
        active = false;
      };
    }

    translateDbText(text, targetLang, parsed).then((translated) => {
      if (active && translated) {
        setResolved(translated);
      }
    });

    return () => {
      active = false;
    };
  }, [text, targetLang, parsed?.[targetLang], parsed?.vi]);

  return resolved;
}
