import { DBClient, getDB, uuidv4 } from './index.js';
import { runMigrations } from './migrations.js';

async function ensureOperationalSeeds(db: DBClient): Promise<void> {
  // Find Kingdom KTV (or first merchant/branch) to link owner & staff accounts
  const merchant =
    (await db.queryOne(`SELECT id FROM merchants WHERE name LIKE '%Kingdom%' LIMIT 1`)) ||
    (await db.queryOne(`SELECT id FROM merchants LIMIT 1`));
  const branch = merchant
    ? await db.queryOne(`SELECT id FROM branches WHERE merchant_id = $1 LIMIT 1`, [merchant.id])
    : null;

  // 1. Ensure admin@system.vn exists with ADMIN role
  const adminCheck = await db.queryOne(`SELECT id FROM users WHERE email = $1`, ['admin@system.vn']);
  if (!adminCheck) {
    const adminId = uuidv4();
    await db.execute(
      `INSERT INTO users (id, phone, email, full_name, preferred_locale, status) VALUES
       ($1, '0908888999', 'admin@system.vn', 'Quản Trị Viên Hệ Thống', 'vi', 'ACTIVE')`,
      [adminId]
    );
    await db.execute(
      `INSERT INTO role_assignments (id, user_id, role) VALUES ($1, $2, 'ADMIN')`,
      [uuidv4(), adminId]
    );
  }

  // 2. Ensure phamtheants@gmail.com exists as MERCHANT_OWNER (Chủ cơ sở)
  let ownerUser = await db.queryOne(`SELECT id FROM users WHERE email = $1`, ['phamtheants@gmail.com']);
  if (!ownerUser) {
    const ownerId = uuidv4();
    await db.execute(
      `INSERT INTO users (id, phone, email, full_name, preferred_locale, status) VALUES
       ($1, '0909111222', 'phamtheants@gmail.com', 'Phạm Thế Anh (Chủ Cơ Sở)', 'vi', 'ACTIVE')`,
      [ownerId]
    );
    ownerUser = { id: ownerId };
  }
  const ownerRole = await db.queryOne(
    `SELECT id FROM role_assignments WHERE user_id = $1 AND role = 'MERCHANT_OWNER'`,
    [ownerUser.id]
  );
  if (!ownerRole) {
    await db.execute(
      `INSERT INTO role_assignments (id, user_id, role, merchant_id, branch_id) VALUES ($1, $2, 'MERCHANT_OWNER', $3, $4)`,
      [uuidv4(), ownerUser.id, merchant?.id || null, branch?.id || null]
    );
  }

  // 3. Ensure anmsat8@gmail.com exists as CASHIER (Nhân viên thu ngân)
  let staffUser = await db.queryOne(`SELECT id FROM users WHERE email = $1`, ['anmsat8@gmail.com']);
  if (!staffUser) {
    const staffId = uuidv4();
    await db.execute(
      `INSERT INTO users (id, phone, email, full_name, preferred_locale, status) VALUES
       ($1, '0901234821', 'anmsat8@gmail.com', 'Nhân Viên Thu Ngân', 'vi', 'ACTIVE')`,
      [staffId]
    );
    staffUser = { id: staffId };
  }
  const staffRole = await db.queryOne(
    `SELECT id FROM role_assignments WHERE user_id = $1 AND role = 'CASHIER'`,
    [staffUser.id]
  );
  if (!staffRole) {
    await db.execute(`DELETE FROM role_assignments WHERE user_id = $1`, [staffUser.id]);
    await db.execute(
      `INSERT INTO role_assignments (id, user_id, role, merchant_id, branch_id) VALUES ($1, $2, 'CASHIER', $3, $4)`,
      [uuidv4(), staffUser.id, merchant?.id || null, branch?.id || null]
    );
  }

  // 4. Ensure kimchi2008@gmail.com exists as MEMBER with balance
  let kimchiUser = await db.queryOne(`SELECT id FROM users WHERE email = $1`, ['kimchi2008@gmail.com']);
  if (!kimchiUser) {
    const kimchiId = uuidv4();
    await db.execute(
      `INSERT INTO users (id, phone, email, full_name, preferred_locale, status) VALUES
       ($1, '0906857332', 'kimchi2008@gmail.com', 'Kim Chi', 'vi', 'ACTIVE')`,
      [kimchiId]
    );
    await db.execute(
      `INSERT INTO role_assignments (id, user_id, role) VALUES ($1, $2, 'MEMBER')`,
      [uuidv4(), kimchiId]
    );
    kimchiUser = { id: kimchiId };
  }
  const kimchiWallet = await db.queryOne(`SELECT id FROM member_wallets WHERE user_id = $1`, [kimchiUser.id]);
  if (!kimchiWallet) {
    const wid = uuidv4();
    await db.execute(
      `INSERT INTO member_wallets (id, user_id, balance, promotional_balance, status) VALUES ($1, $2, 0, 0, 'ACTIVE')`,
      [wid, kimchiUser.id]
    );
  }

  // 5. Settlement batches: không seed demo, dùng dữ liệu thực tế

  // 6. Backfill translations for seeded merchants & branches on existing databases
  const merchantAddressSeed: Array<{ match: string; addressTranslations: Record<string, string> }> = [
    {
      match: 'Hoàng Yến',
      addressTranslations: {
        vi: '148 Hai Bà Trưng, P. Đa Kao, Quận 1, TP.HCM',
        en: '148 Hai Ba Trung, Da Kao Ward, District 1, Ho Chi Minh City',
        zh: '胡志明市第1郡多考坊二征夫人路148号',
      },
    },
    {
      match: 'Kingdom KTV',
      addressTranslations: {
        vi: '67 Phạm Viết Chánh, P. Nguyễn Cư Trinh, Quận 1, TP.HCM',
        en: '67 Pham Viet Chanh, Nguyen Cu Trinh Ward, District 1, Ho Chi Minh City',
        zh: '胡志明市第1郡阮居贞坊范曰政路67号',
      },
    },
    {
      match: 'An Nam',
      addressTranslations: {
        vi: '26 Thảo Điền, TP. Thủ Đức, TP.HCM',
        en: '26 Thao Dien, Thu Duc City, Ho Chi Minh City',
        zh: '胡志明市守德市草田路26号',
      },
    },
  ];
  for (const item of merchantAddressSeed) {
    await db.execute(
      `UPDATE merchants SET address_translations = $1 WHERE name LIKE $2 AND (address_translations IS NULL OR address_translations = '')`,
      [item.addressTranslations, `%${item.match}%`]
    );
  }

  const branchSeed: Array<{
    qrToken: string;
    translations: Record<string, string>;
    addressTranslations: Record<string, string>;
  }> = [
    {
      qrToken: 'BRANCH_QR:hoang_yen_q1',
      translations: {
        vi: 'Hoàng Yến - Chi nhánh Quận 1',
        en: 'Hoang Yen - District 1 Branch',
        zh: '黄燕 - 第1郡分店',
      },
      addressTranslations: {
        vi: '148 Hai Bà Trưng, P. Đa Kao, Quận 1',
        en: '148 Hai Ba Trung, Da Kao Ward, District 1',
        zh: '第1郡多考坊二征夫人路148号',
      },
    },
    {
      qrToken: 'BRANCH_QR:kingdom_ktv_hbt',
      translations: {
        vi: 'Kingdom KTV - Chi nhánh Trung Tâm',
        en: 'Kingdom KTV - Central Branch',
        zh: '王国KTV - 中心分店',
      },
      addressTranslations: {
        vi: '67 Phạm Viết Chánh, Quận 1',
        en: '67 Pham Viet Chanh, District 1',
        zh: '第1郡范曰政路67号',
      },
    },
    {
      qrToken: 'BRANCH_QR:annam_spa_td',
      translations: {
        vi: 'An Nam Spa - Chi nhánh Thảo Điền',
        en: 'An Nam Spa - Thao Dien Branch',
        zh: '安南水疗 - 草田分店',
      },
      addressTranslations: {
        vi: '26 Thảo Điền, TP. Thủ Đức',
        en: '26 Thao Dien, Thu Duc City',
        zh: '守德市草田路26号',
      },
    },
  ];
  for (const b of branchSeed) {
    await db.execute(
      `UPDATE branches SET translations = $1 WHERE counter_qr_token = $2 AND (translations IS NULL OR translations = '')`,
      [b.translations, b.qrToken]
    );
    await db.execute(
      `UPDATE branches SET address_translations = $1 WHERE counter_qr_token = $2 AND (address_translations IS NULL OR address_translations = '')`,
      [b.addressTranslations, b.qrToken]
    );
  }
}

export async function seedDatabase(db: DBClient): Promise<void> {
  console.log('[Seed] Seeding initial data...');

  // Check if categories already exist
  const existingCategories = await db.query('SELECT id FROM categories LIMIT 1');
  if (existingCategories.length > 0) {
    await ensureOperationalSeeds(db);
    console.log('[Seed] Database already contains data. Operational seeds verified.');
    return;
  }

  // 1. Categories
  const catRestaurantId = uuidv4();
  const catKtvId = uuidv4();
  const catMassageId = uuidv4();

  await db.execute(
    `INSERT INTO categories (id, code, name, translations, icon, is_active) VALUES 
     ($1, 'RESTAURANT', 'Nhà hàng ẩm thực', $2, 'utensils', 1),
     ($3, 'KTV', 'Karaoke & KTV', $4, 'mic', 1),
     ($5, 'MASSAGE', 'Massage & Spa trị liệu', $6, 'spa', 1)`,
    [
      catRestaurantId,
      { vi: 'Nhà hàng ẩm thực', en: 'Fine Dining & Restaurant', zh: '餐饮美食' },
      catKtvId,
      { vi: 'Karaoke & KTV', en: 'Karaoke & KTV Lounge', zh: '量贩KTV娱乐' },
      catMassageId,
      { vi: 'Massage & Spa trị liệu', en: 'Traditional Massage & Spa', zh: '养生水疗按摩' },
    ]
  );

  // 2. Merchants & Branches
  const merchant1Id = uuidv4();
  const branch1Id = uuidv4();
  await db.execute(
    `INSERT INTO merchants (id, name, category_id, translations, status, address, address_translations, cover_image, phone) VALUES 
     ($1, 'Nhà Hàng Hoàng Yến Cuisine', $2, $3, 'ACTIVE', '148 Hai Bà Trưng, P. Đa Kao, Quận 1, TP.HCM', $4, 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=800&q=80', '02838234567')`,
    [
      merchant1Id,
      catRestaurantId,
      { vi: 'Nhà Hàng Hoàng Yến Cuisine', en: 'Hoang Yen Cuisine Restaurant', zh: '黄燕特色美食餐厅' },
      {
        vi: '148 Hai Bà Trưng, P. Đa Kao, Quận 1, TP.HCM',
        en: '148 Hai Ba Trung, Da Kao Ward, District 1, Ho Chi Minh City',
        zh: '胡志明市第1郡多考坊二征夫人路148号',
      },
    ]
  );
  await db.execute(
    `INSERT INTO branches (id, merchant_id, name, translations, address, address_translations, phone, counter_qr_token, is_active) VALUES 
     ($1, $2, 'Hoàng Yến - Chi nhánh Quận 1', $3, '148 Hai Bà Trưng, P. Đa Kao, Quận 1', $4, '02838234567', 'BRANCH_QR:hoang_yen_q1', 1)`,
    [
      branch1Id,
      merchant1Id,
      { vi: 'Hoàng Yến - Chi nhánh Quận 1', en: 'Hoang Yen - District 1 Branch', zh: '黄燕 - 第1郡分店' },
      { vi: '148 Hai Bà Trưng, P. Đa Kao, Quận 1', en: '148 Hai Ba Trung, Da Kao Ward, District 1', zh: '第1郡多考坊二征夫人路148号' },
    ]
  );

  const merchant2Id = uuidv4();
  const branch2Id = uuidv4();
  await db.execute(
    `INSERT INTO merchants (id, name, category_id, translations, status, address, address_translations, cover_image, phone) VALUES 
     ($1, 'Kingdom KTV Luxury', $2, $3, 'ACTIVE', '67 Phạm Viết Chánh, P. Nguyễn Cư Trinh, Quận 1, TP.HCM', $4, 'https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?auto=format&fit=crop&w=800&q=80', '0909999888')`,
    [
      merchant2Id,
      catKtvId,
      { vi: 'Kingdom KTV Luxury', en: 'Kingdom Luxury KTV Club', zh: '王国豪华KTV娱乐会所' },
      {
        vi: '67 Phạm Viết Chánh, P. Nguyễn Cư Trinh, Quận 1, TP.HCM',
        en: '67 Pham Viet Chanh, Nguyen Cu Trinh Ward, District 1, Ho Chi Minh City',
        zh: '胡志明市第1郡阮居贞坊范曰政路67号',
      },
    ]
  );
  await db.execute(
    `INSERT INTO branches (id, merchant_id, name, translations, address, address_translations, phone, counter_qr_token, is_active) VALUES 
     ($1, $2, 'Kingdom KTV - Chi nhánh Trung Tâm', $3, '67 Phạm Viết Chánh, Quận 1', $4, '0909999888', 'BRANCH_QR:kingdom_ktv_hbt', 1)`,
    [
      branch2Id,
      merchant2Id,
      { vi: 'Kingdom KTV - Chi nhánh Trung Tâm', en: 'Kingdom KTV - Central Branch', zh: '王国KTV - 中心分店' },
      { vi: '67 Phạm Viết Chánh, Quận 1', en: '67 Pham Viet Chanh, District 1', zh: '第1郡范曰政路67号' },
    ]
  );

  const merchant3Id = uuidv4();
  const branch3Id = uuidv4();
  await db.execute(
    `INSERT INTO merchants (id, name, category_id, translations, status, address, address_translations, cover_image, phone) VALUES 
     ($1, 'An Nam Traditional Spa & Massage', $2, $3, 'ACTIVE', '26 Thảo Điền, TP. Thủ Đức, TP.HCM', $4, 'https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&w=800&q=80', '02837442345')`,
    [
      merchant3Id,
      catMassageId,
      { vi: 'An Nam Traditional Spa & Massage', en: 'An Nam Wellness Spa & Massage', zh: '安南传统养生水疗按摩' },
      {
        vi: '26 Thảo Điền, TP. Thủ Đức, TP.HCM',
        en: '26 Thao Dien, Thu Duc City, Ho Chi Minh City',
        zh: '胡志明市守德市草田路26号',
      },
    ]
  );
  await db.execute(
    `INSERT INTO branches (id, merchant_id, name, translations, address, address_translations, phone, counter_qr_token, is_active) VALUES 
     ($1, $2, 'An Nam Spa - Chi nhánh Thảo Điền', $3, '26 Thảo Điền, TP. Thủ Đức', $4, '02837442345', 'BRANCH_QR:annam_spa_td', 1)`,
    [
      branch3Id,
      merchant3Id,
      { vi: 'An Nam Spa - Chi nhánh Thảo Điền', en: 'An Nam Spa - Thao Dien Branch', zh: '安南水疗 - 草田分店' },
      { vi: '26 Thảo Điền, TP. Thủ Đức', en: '26 Thao Dien, Thu Duc City', zh: '守德市草田路26号' },
    ]
  );

  // 3. Topup Packages
  await db.execute(
    `INSERT INTO topup_packages (id, name, translations, amount, bonus_amount, is_active) VALUES
     ($1, 'Gói Khởi Động', $2, 500000, 25000, 1),
     ($3, 'Gói Tiêu Chuẩn', $4, 1000000, 60000, 1),
     ($5, 'Gói VIP Vàng', $6, 2000000, 150000, 1),
     ($7, 'Gói VIP Kim Cương', $8, 5000000, 500000, 1)`,
    [
      uuidv4(), { vi: 'Gói Khởi Động', en: 'Starter Pack', zh: '新手体验包' },
      uuidv4(), { vi: 'Gói Tiêu Chuẩn', en: 'Standard Pack', zh: '标准充值包' },
      uuidv4(), { vi: 'Gói VIP Vàng', en: 'VIP Gold Pack', zh: '黄金VIP充值包' },
      uuidv4(), { vi: 'Gói VIP Kim Cương', en: 'VIP Diamond Pack', zh: '钻石尊享充值包' },
    ]
  );

  // 4. Commission & Discount Rules
  await db.execute(
    `INSERT INTO commission_rules (id, rule_type, percentage, fixed_amount, min_amount, max_amount, is_active, priority) VALUES
     ($1, 'MEMBER_DISCOUNT', 10.0, 0, 0, 200000, 1, 10),
     ($2, 'PLATFORM_COMMISSION', 30.0, 0, 0, NULL, 1, 5),
     ($3, 'PARTNER_FEE', 2.0, 0, 0, NULL, 1, 1)`,
    [uuidv4(), uuidv4(), uuidv4()]
  );

  // 5. Demo Users & Wallets (không có số dư demo — bắt đầu từ 0đ như thực tế)
  // Member demo 1
  const memberUserId = uuidv4();
  await db.execute(
    `INSERT INTO users (id, phone, email, full_name, preferred_locale, status) VALUES
     ($1, '0901234567', 'member@demo.com', 'Nguyễn Văn Hội Viên', 'vi', 'ACTIVE')`,
    [memberUserId]
  );
  await db.execute(
    `INSERT INTO role_assignments (id, user_id, role) VALUES ($1, $2, 'MEMBER')`,
    [uuidv4(), memberUserId]
  );
  await db.execute(
    `INSERT INTO member_wallets (id, user_id, balance, promotional_balance, status) VALUES ($1, $2, 0, 0, 'ACTIVE')`,
    [uuidv4(), memberUserId]
  );

  // Member demo 2 - kimchi
  const kimchiId = uuidv4();
  await db.execute(
    `INSERT INTO users (id, phone, email, full_name, preferred_locale, status) VALUES
     ($1, '0906857332', 'kimchi2008@gmail.com', 'Kim Chi', 'vi', 'ACTIVE')`,
    [kimchiId]
  );
  await db.execute(
    `INSERT INTO role_assignments (id, user_id, role) VALUES ($1, $2, 'MEMBER')`,
    [uuidv4(), kimchiId]
  );
  await db.execute(
    `INSERT INTO member_wallets (id, user_id, balance, promotional_balance, status) VALUES ($1, $2, 0, 0, 'ACTIVE')`,
    [uuidv4(), kimchiId]
  );

  // Cashier
  const cashierUserId = uuidv4();
  await db.execute(
    `INSERT INTO users (id, phone, email, full_name, preferred_locale, status) VALUES
     ($1, '0902345678', 'cashier@demo.com', 'Trần Thị Thu Ngân (Kingdom KTV)', 'vi', 'ACTIVE')`,
    [cashierUserId]
  );
  await db.execute(
    `INSERT INTO role_assignments (id, user_id, role, merchant_id, branch_id) VALUES ($1, $2, 'CASHIER', $3, $4)`,
    [uuidv4(), cashierUserId, merchant2Id, branch2Id]
  );

  // Merchant Owner
  const ownerUserId = uuidv4();
  await db.execute(
    `INSERT INTO users (id, phone, email, full_name, preferred_locale, status) VALUES
     ($1, '0903456789', 'owner@demo.com', 'Lê Văn Chủ Quán (Kingdom KTV)', 'vi', 'ACTIVE')`,
    [ownerUserId]
  );
  await db.execute(
    `INSERT INTO role_assignments (id, user_id, role, merchant_id) VALUES ($1, $2, 'MERCHANT_OWNER', $3)`,
    [uuidv4(), ownerUserId, merchant2Id]
  );

  // Admin
  const adminUserId = uuidv4();
  await db.execute(
    `INSERT INTO users (id, phone, email, full_name, preferred_locale, status) VALUES
     ($1, '0904567890', 'admin@system.vn', 'Quản Trị Viên Hệ Thống', 'vi', 'ACTIVE')`,
    [adminUserId]
  );
  await db.execute(
    `INSERT INTO role_assignments (id, user_id, role) VALUES ($1, $2, 'ADMIN')`,
    [uuidv4(), adminUserId]
  );

  await ensureOperationalSeeds(db);

  console.log('[Seed] Database seeded with initial packages, merchants, commission rules, and demo accounts successfully.');
}

// Standalone execution support
if (process.argv[1]?.includes('seed.ts') || process.argv[1]?.includes('seed.js')) {
  const db = getDB();
  runMigrations(db)
    .then(() => seedDatabase(db))
    .then(() => {
      console.log('[Seed] Finished.');
      process.exit(0);
    })
    .catch(err => {
      console.error('[Seed] Error:', err);
      process.exit(1);
    });
}
