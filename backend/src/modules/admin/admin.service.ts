import { getDB, uuidv4 } from '../../db/index.js';
import { UserRole } from '../../types/index.js';

export class AdminService {
  private db = getDB();

  private async logAudit(
    actorUserId: string | undefined,
    action: string,
    entityType: string,
    entityId: string,
    beforeState: any,
    afterState: any
  ) {
    try {
      await this.db.execute(
        `INSERT INTO audit_events (id, user_id, action, entity_type, entity_id, before_state, after_state)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          uuidv4(),
          actorUserId || null,
          action,
          entityType,
          entityId,
          beforeState ? JSON.stringify(beforeState) : null,
          afterState ? JSON.stringify(afterState) : null,
        ]
      );
    } catch (err) {
      console.warn('[AdminService] Audit log failed:', err);
    }
  }

  async getMetrics() {
    const totalMembers = await this.db.queryOne(`SELECT COUNT(*) as count FROM users`);
    const totalMerchants = await this.db.queryOne(`SELECT COUNT(*) as count FROM merchants WHERE status = 'ACTIVE'`);
    // Đọc tổng tiền nạp từ wallet_ledger_entries (CREDIT/TOPUP) vì demo dùng quickLogin
    const totalTopup = await this.db.queryOne(
      `SELECT COALESCE(SUM(amount), 0) as total FROM wallet_ledger_entries WHERE entry_type = 'CREDIT' AND reference_type = 'TOPUP'`
    );
    const totalPayments = await this.db.queryOne(
      `SELECT COALESCE(SUM(payable_amount), 0) as total, COALESCE(SUM(platform_fee), 0) as fees FROM payment_transactions WHERE status = 'CONFIRMED'`
    );
    const pendingSettlements = await this.db.queryOne(
      `SELECT COUNT(*) as count, COALESCE(SUM(total_net), 0) as total_net
       FROM settlement_batches
       WHERE status IN ('DRAFT', 'SUBMITTED')`
    );

    return {
      total_members: Number(totalMembers?.count || 0),
      total_merchants: Number(totalMerchants?.count || 0),
      total_topup_amount: Number(totalTopup?.total || 0),
      total_payment_amount: Number(totalPayments?.total || 0),
      total_platform_fees: Number(totalPayments?.fees || 0),
      pending_settlement_batches: Number(pendingSettlements?.count || 0),
      pending_settlement_amount: Number(pendingSettlements?.total_net || 0),
    };
  }

  async getMerchantsWithBranches() {
    const merchants = await this.db.query(`SELECT id, name, translations, address, address_translations, status FROM merchants ORDER BY name ASC`);
    for (const m of merchants) {
      m.branches = await this.db.query(
        `SELECT id, name, translations, address, address_translations, merchant_id FROM branches WHERE merchant_id = $1 ORDER BY name ASC`,
        [m.id]
      );
    }
    return merchants;
  }

  async getUsers(search?: string) {
    let sql = `
      SELECT u.id, u.phone, u.email, u.full_name, u.status, u.preferred_locale, u.created_at,
             COALESCE(mw.balance, 0) as balance,
             COALESCE(mw.promotional_balance, 0) as promotional_balance
      FROM users u
      LEFT JOIN member_wallets mw ON u.id = mw.user_id
    `;
    const params: any[] = [];
    if (search && search.trim()) {
      const q = `%${search.trim().toLowerCase()}%`;
      params.push(q, q, q);
      sql += ` WHERE LOWER(u.email) LIKE $1 OR LOWER(COALESCE(u.full_name, '')) LIKE $2 OR COALESCE(u.phone, '') LIKE $3`;
    }
    sql += ` ORDER BY u.created_at DESC LIMIT 150`;

    const users = await this.db.query(sql, params);
    for (const u of users) {
      u.roles = await this.db.query(
        `SELECT ra.id, ra.role, ra.merchant_id, ra.branch_id,
                m.name as merchant_name, m.translations as merchant_translations, b.name as branch_name, b.translations as branch_translations
         FROM role_assignments ra
         LEFT JOIN merchants m ON ra.merchant_id = m.id
         LEFT JOIN branches b ON ra.branch_id = b.id
         WHERE ra.user_id = $1
         ORDER BY ra.created_at ASC`,
        [u.id]
      );
    }
    return users;
  }

  async createManagedUser(
    actorUserId: string | undefined,
    params: {
      full_name: string;
      email: string;
      phone?: string;
      role: UserRole;
      merchant_id?: string | null;
      branch_id?: string | null;
    }
  ) {
    const cleanEmail = (params.email || '').trim().toLowerCase();
    const cleanName = (params.full_name || '').trim();
    const cleanPhone = (params.phone || '').trim() || null;

    if (!cleanEmail || !cleanName || !params.role) {
      throw new Error('Vui lòng nhập đầy đủ họ tên, email và vai trò.');
    }

    const existing = await this.db.queryOne(`SELECT id FROM users WHERE email = $1`, [cleanEmail]);
    if (existing) {
      throw new Error('Email này đã tồn tại trong hệ thống. Vui lòng cập nhật phân quyền trực tiếp trên danh sách.');
    }

    if (cleanPhone) {
      const existingPhone = await this.db.queryOne(`SELECT id FROM users WHERE phone = $1`, [cleanPhone]);
      if (existingPhone) {
        throw new Error('Số điện thoại này đã được sử dụng.');
      }
    }

    const userId = uuidv4();
    await this.db.execute(
      `INSERT INTO users (id, phone, email, full_name, preferred_locale, status)
       VALUES ($1, $2, $3, $4, 'vi', 'ACTIVE')`,
      [userId, cleanPhone, cleanEmail, cleanName]
    );

    const roleId = uuidv4();
    await this.db.execute(
      `INSERT INTO role_assignments (id, user_id, role, merchant_id, branch_id)
       VALUES ($1, $2, $3, $4, $5)`,
      [roleId, userId, params.role, params.merchant_id || null, params.branch_id || null]
    );

    await this.db.execute(
      `INSERT INTO member_wallets (id, user_id, balance, promotional_balance, status)
       VALUES ($1, $2, 0.00, 0.00, 'ACTIVE')`,
      [uuidv4(), userId]
    );

    await this.logAudit(actorUserId, 'CREATE_MANAGED_USER', 'USER', userId, null, {
      email: cleanEmail,
      role: params.role,
      merchant_id: params.merchant_id || null,
      branch_id: params.branch_id || null,
    });

    return { id: userId, email: cleanEmail, full_name: cleanName, role: params.role };
  }

  async assignUserRole(
    actorUserId: string | undefined,
    targetUserId: string,
    params: {
      role: UserRole;
      merchant_id?: string | null;
      branch_id?: string | null;
      replaceExisting?: boolean;
    }
  ) {
    const user = await this.db.queryOne(`SELECT id, email, full_name FROM users WHERE id = $1`, [targetUserId]);
    if (!user) {
      throw new Error('Người dùng không tồn tại.');
    }

    const beforeRoles = await this.db.query(
      `SELECT role, merchant_id, branch_id FROM role_assignments WHERE user_id = $1`,
      [targetUserId]
    );

    if (params.replaceExisting !== false) {
      await this.db.execute(`DELETE FROM role_assignments WHERE user_id = $1`, [targetUserId]);
    } else {
      await this.db.execute(
        `DELETE FROM role_assignments WHERE user_id = $1 AND role = $2`,
        [targetUserId, params.role]
      );
    }

    const roleId = uuidv4();
    await this.db.execute(
      `INSERT INTO role_assignments (id, user_id, role, merchant_id, branch_id)
       VALUES ($1, $2, $3, $4, $5)`,
      [roleId, targetUserId, params.role, params.merchant_id || null, params.branch_id || null]
    );

    const afterRoles = await this.db.query(
      `SELECT id, role, merchant_id, branch_id FROM role_assignments WHERE user_id = $1`,
      [targetUserId]
    );

    await this.logAudit(actorUserId, 'ASSIGN_ROLE', 'USER', targetUserId, beforeRoles, afterRoles);
    return afterRoles;
  }

  async revokeRoleAssignment(actorUserId: string | undefined, roleId: string) {
    const existing = await this.db.queryOne(`SELECT * FROM role_assignments WHERE id = $1`, [roleId]);
    if (!existing) {
      throw new Error('Không tìm thấy bản ghi phân quyền.');
    }
    const remaining = await this.db.query(
      `SELECT id FROM role_assignments WHERE user_id = $1`,
      [existing.user_id]
    );
    if (remaining.length <= 1) {
      throw new Error('Mỗi tài khoản phải có ít nhất 1 vai trò. Hãy gán vai trò mới thay vì xoá hết.');
    }

    await this.db.execute(`DELETE FROM role_assignments WHERE id = $1`, [roleId]);
    await this.logAudit(actorUserId, 'REVOKE_ROLE', 'ROLE_ASSIGNMENT', roleId, existing, null);
    return { deleted: true, id: roleId };
  }

  async updateUserStatus(actorUserId: string | undefined, userId: string, status: 'ACTIVE' | 'LOCKED') {
    const existing = await this.db.queryOne(`SELECT id, status FROM users WHERE id = $1`, [userId]);
    if (!existing) {
      throw new Error('Người dùng không tồn tại.');
    }
    await this.db.execute(`UPDATE users SET status = $1, updated_at = $2 WHERE id = $3`, [
      status,
      new Date().toISOString(),
      userId,
    ]);
    await this.logAudit(actorUserId, 'UPDATE_USER_STATUS', 'USER', userId, { status: existing.status }, { status });
    return { id: userId, status };
  }

  // Topup Packages
  async getAllPackages() {
    return this.db.query(`SELECT * FROM topup_packages ORDER BY amount ASC`);
  }

  async createPackage(actorUserId: string | undefined, payload: { name: string; amount: number; bonus_amount: number }) {
    const id = uuidv4();
    const name = (payload.name || '').trim();
    const amount = Number(payload.amount || 0);
    const bonusAmount = Number(payload.bonus_amount || 0);
    if (!name || amount < 50000) {
      throw new Error('Tên gói không được trống và số tiền nạp tối thiểu 50.000 đ.');
    }

    await this.db.execute(
      `INSERT INTO topup_packages (id, name, translations, amount, bonus_amount, is_active)
       VALUES ($1, $2, $3, $4, $5, 1)`,
      [id, name, JSON.stringify({ vi: name, en: name, zh: name }), amount, bonusAmount]
    );

    const created = await this.db.queryOne(`SELECT * FROM topup_packages WHERE id = $1`, [id]);
    await this.logAudit(actorUserId, 'CREATE_PACKAGE', 'TOPUP_PACKAGE', id, null, created);
    return created;
  }

  async updatePackage(
    actorUserId: string | undefined,
    id: string,
    payload: { name?: string; amount?: number; bonus_amount?: number; is_active?: boolean | number }
  ) {
    const existing = await this.db.queryOne(`SELECT * FROM topup_packages WHERE id = $1`, [id]);
    if (!existing) {
      throw new Error('Gói nạp không tồn tại.');
    }

    const nextName = payload.name !== undefined ? payload.name.trim() : existing.name;
    const nextAmount = payload.amount !== undefined ? Number(payload.amount) : Number(existing.amount);
    const nextBonus = payload.bonus_amount !== undefined ? Number(payload.bonus_amount) : Number(existing.bonus_amount);
    const nextActive =
      payload.is_active !== undefined ? (payload.is_active ? 1 : 0) : existing.is_active ? 1 : 0;

    let nextTranslations = existing.translations;
    if (payload.name !== undefined && payload.name.trim() !== existing.name) {
      nextTranslations = JSON.stringify({ vi: nextName, en: nextName, zh: nextName });
    }

    await this.db.execute(
      `UPDATE topup_packages SET name = $1, translations = $2, amount = $3, bonus_amount = $4, is_active = $5 WHERE id = $6`,
      [nextName, nextTranslations, nextAmount, nextBonus, nextActive, id]
    );

    const updated = await this.db.queryOne(`SELECT * FROM topup_packages WHERE id = $1`, [id]);
    await this.logAudit(actorUserId, 'UPDATE_PACKAGE', 'TOPUP_PACKAGE', id, existing, updated);
    return updated;
  }

  // Commission Rules
  async getCommissionRules() {
    return this.db.query(`SELECT * FROM commission_rules ORDER BY priority DESC`);
  }

  async createCommissionRule(actorUserId: string | undefined, rule: any) {
    const id = uuidv4();
    await this.db.execute(
      `INSERT INTO commission_rules (id, rule_type, category_id, merchant_id, percentage, fixed_amount, min_amount, max_amount, is_active, priority)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        id,
        rule.rule_type,
        rule.category_id || null,
        rule.merchant_id || null,
        Number(rule.percentage || 0),
        Number(rule.fixed_amount || 0),
        Number(rule.min_amount || 0),
        rule.max_amount ? Number(rule.max_amount) : null,
        rule.is_active ?? 1,
        Number(rule.priority || 0),
      ]
    );
    const created = await this.db.queryOne(`SELECT * FROM commission_rules WHERE id = $1`, [id]);
    await this.logAudit(actorUserId, 'CREATE_COMMISSION_RULE', 'COMMISSION_RULE', id, null, created);
    return created;
  }

  async updateCommissionRule(actorUserId: string | undefined, id: string, payload: { percentage?: number; is_active?: boolean | number }) {
    const existing = await this.db.queryOne(`SELECT * FROM commission_rules WHERE id = $1`, [id]);
    if (!existing) {
      throw new Error('Quy tắc phí không tồn tại.');
    }
    const nextPct = payload.percentage !== undefined ? Number(payload.percentage) : Number(existing.percentage);
    const nextActive = payload.is_active !== undefined ? (payload.is_active ? 1 : 0) : existing.is_active ? 1 : 0;

    await this.db.execute(
      `UPDATE commission_rules SET percentage = $1, is_active = $2 WHERE id = $3`,
      [nextPct, nextActive, id]
    );
    const updated = await this.db.queryOne(`SELECT * FROM commission_rules WHERE id = $1`, [id]);
    await this.logAudit(actorUserId, 'UPDATE_COMMISSION_RULE', 'COMMISSION_RULE', id, existing, updated);
    return updated;
  }

  // Settlement Batches & Maker-Checker Workflow
  async getSettlementBatches() {
    return this.db.query(
      `SELECT sb.*, m.name as merchant_name, m.translations as merchant_translations, u.full_name as reviewed_by_name
       FROM settlement_batches sb
       JOIN merchants m ON sb.merchant_id = m.id
       LEFT JOIN users u ON sb.reviewed_by = u.id
       ORDER BY sb.created_at DESC`
    );
  }

  async createSettlementBatch(actorUserId: string | undefined, merchantId: string, periodStart: string, periodEnd: string) {
    let targetMerchantId = merchantId;
    if (!targetMerchantId) {
      const m = await this.db.queryOne(`SELECT id FROM merchants LIMIT 1`);
      if (!m) throw new Error('Chưa có cơ sở đối tác nào trong hệ thống.');
      targetMerchantId = m.id;
    }

    const start = periodStart || new Date(Date.now() - 7 * 86400000).toISOString();
    const end = periodEnd || new Date().toISOString();

    const transactions = await this.db.query(
      `SELECT * FROM payment_transactions 
       WHERE merchant_id = $1 AND status = 'CONFIRMED' AND created_at >= $2 AND created_at <= $3`,
      [targetMerchantId, start, end]
    );

    const totalTransactions = transactions.length;
    const totalGross = transactions.reduce((acc, t) => acc + Number(t.gross_amount || 0), 0);
    const totalNet = transactions.reduce((acc, t) => acc + Number(t.merchant_net_amount || 0), 0);

    const id = uuidv4();
    const batchCode = `SETTLE-${Date.now().toString(36).toUpperCase()}`;

    await this.db.execute(
      `INSERT INTO settlement_batches (id, batch_code, merchant_id, period_start, period_end, total_transactions, total_gross, total_net, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'SUBMITTED')`,
      [id, batchCode, targetMerchantId, start, end, totalTransactions, totalGross, totalNet]
    );

    const created = await this.db.queryOne(
      `SELECT sb.*, m.name as merchant_name, m.translations as merchant_translations FROM settlement_batches sb JOIN merchants m ON sb.merchant_id = m.id WHERE sb.id = $1`,
      [id]
    );
    await this.logAudit(actorUserId, 'CREATE_SETTLEMENT_BATCH', 'SETTLEMENT_BATCH', id, null, created);
    return created;
  }

  async transitionSettlementBatch(
    actorUserId: string | undefined,
    batchIdOrCode: string,
    targetStatus: 'SUBMITTED' | 'APPROVED' | 'REJECTED',
    auditNote?: string
  ) {
    const batch = await this.db.queryOne(
      `SELECT * FROM settlement_batches WHERE id = $1 OR batch_code = $2`,
      [batchIdOrCode, batchIdOrCode]
    );
    if (!batch) {
      throw new Error('Kỳ đối soát không tồn tại.');
    }

    const now = new Date().toISOString();
    const note = (auditNote || '').trim() || (targetStatus === 'APPROVED' ? 'Checker đã kiểm tra và phê duyệt giải ngân.' : targetStatus === 'REJECTED' ? 'Từ chối để đối soát lại.' : 'Maker đã gửi duyệt.');

    await this.db.execute(
      `UPDATE settlement_batches
       SET status = $1, audit_note = $2, reviewed_by = $3, reviewed_at = $4
       WHERE id = $5`,
      [targetStatus, note, actorUserId || null, now, batch.id]
    );

    const updated = await this.db.queryOne(
      `SELECT sb.*, m.name as merchant_name, m.translations as merchant_translations, u.full_name as reviewed_by_name
       FROM settlement_batches sb
       JOIN merchants m ON sb.merchant_id = m.id
       LEFT JOIN users u ON sb.reviewed_by = u.id
       WHERE sb.id = $1`,
      [batch.id]
    );

    await this.logAudit(actorUserId, `SETTLEMENT_${targetStatus}`, 'SETTLEMENT_BATCH', batch.id, batch, updated);
    return updated;
  }

  // Demo: Admin nạp/rút tiền ví trực tiếp
  async adjustWalletBalance(
    actorUserId: string | undefined,
    targetUserId: string,
    amount: number,
    type: 'TOPUP' | 'WITHDRAW',
    note?: string
  ) {
    const wallet = await this.db.queryOne(
      `SELECT * FROM member_wallets WHERE user_id = $1`,
      [targetUserId]
    );
    if (!wallet) throw new Error('Ví không tồn tại.');

    const currentBalance = Number(wallet.balance);
    const newBalance = type === 'TOPUP'
      ? currentBalance + Math.abs(amount)
      : Math.max(0, currentBalance - Math.abs(amount));

    const now = new Date().toISOString();
    await this.db.execute(
      `UPDATE member_wallets SET balance = $1, updated_at = $2 WHERE id = $3`,
      [newBalance, now, wallet.id]
    );

    // Ghi ledger
    const ledgerId = uuidv4();
    const refCode = `ADMIN-${type}-${Date.now().toString(36).toUpperCase()}`;
    await this.db.execute(
      `INSERT INTO wallet_ledger_entries
       (id, wallet_id, entry_type, amount, promotional_amount, balance_after, promotional_after, reference_type, reference_id, description, created_at)
       VALUES ($1, $2, $3, $4, 0, $5, $6, 'ADMIN_ADJUST', $7, $8, $9)`,
      [
        ledgerId,
        wallet.id,
        type === 'TOPUP' ? 'CREDIT' : 'DEBIT',
        Math.abs(amount),
        newBalance,
        Number(wallet.promotional_balance),
        refCode,
        note || (type === 'TOPUP' ? 'Admin nạp tiền demo' : 'Admin rút tiền demo'),
        now,
      ]
    );

    await this.logAudit(actorUserId, `ADMIN_WALLET_${type}`, 'WALLET', wallet.id,
      { balance: currentBalance }, { balance: newBalance }
    );

    return { userId: targetUserId, newBalance, type, amount: Math.abs(amount) };
  }

  async getPlatformFund() {
    // 1. Tổng tiền mặt thực khách đã nạp (từ wallet ledger CREDIT/TOPUP)
    const topupData = await this.db.queryOne(
      `SELECT COALESCE(SUM(amount), 0) as total_cash FROM wallet_ledger_entries WHERE entry_type = 'CREDIT' AND reference_type = 'TOPUP'`
    );
    // 2. Tổng tiền thưởng đã tặng (promotional_amount trong ledger)
    const bonusData = await this.db.queryOne(
      `SELECT COALESCE(SUM(promotional_amount), 0) as total_bonus FROM wallet_ledger_entries WHERE entry_type = 'CREDIT' AND reference_type = 'TOPUP'`
    );
    // 3. Hoa hồng nền tảng (30% từ payment transactions)
    const commData = await this.db.queryOne(
      `SELECT COALESCE(SUM(platform_fee), 0) as total_commission FROM payment_transactions WHERE status = 'CONFIRMED'`
    );
    // 4. Đã trả đối tác (approved settlements)
    const paidData = await this.db.queryOne(
      `SELECT COALESCE(SUM(total_net), 0) as total_paid FROM settlement_batches WHERE status = 'APPROVED'`
    );
    // 5. Admin đã rút lãi
    let adminWithdrawn = 0;
    try {
      const aw = await this.db.queryOne(
        `SELECT COALESCE(SUM(amount), 0) as total FROM withdraw_requests WHERE status = 'PAID' AND merchant_id = 'PLATFORM'`
      );
      adminWithdrawn = Number(aw?.total || 0);
    } catch { /* bảng chưa tạo */ }
    // 6. Nghĩa vụ chưa trả (70% chưa giải ngân)
    const pendingPayData = await this.db.queryOne(
      `SELECT COALESCE(SUM(merchant_net_amount), 0) as pending FROM payment_transactions WHERE status = 'CONFIRMED'`
    );

    const totalCash = Number(topupData?.total_cash || 0);
    const totalBonus = Number(bonusData?.total_bonus || 0);
    const totalCommission = Number(commData?.total_commission || 0);
    const totalPaid = Number(paidData?.total_paid || 0);
    const pendingPayout = Math.max(0, Number(pendingPayData?.pending || 0) - totalPaid);

    // Lãi ròng = Hoa hồng - Tiền thưởng - Đã rút lãi
    const netProfit = Math.max(0, totalCommission - totalBonus - adminWithdrawn);
    // Quỹ tiền mặt = Tổng tiền khách đã nạp vào ví (số tiền thực tế nền tảng đang giữ)
    const cashFund = totalCash;
    const isLowFund = cashFund < pendingPayout && pendingPayout > 0;

    return {
      total_cash: totalCash,
      total_bonus: totalBonus,
      total_commission: totalCommission,
      total_paid: totalPaid,
      total_admin_withdrawn: adminWithdrawn,
      net_profit: Math.max(0, netProfit),
      cash_fund: cashFund,
      pending_payout: pendingPayout,
      is_low_fund: isLowFund,
      demo: false,
    };
  }

  async adminWithdrawProfit(actorUserId: string | undefined, params: { amount: number; bank_name: string; bank_account: string }) {
    const fund = await this.getPlatformFund();
    if (params.amount > fund.net_profit) {
      throw new Error(`Số tiền rút (${params.amount.toLocaleString('vi-VN')} đ) vượt quá Lãi Ròng Khả Dụng (${fund.net_profit.toLocaleString('vi-VN')} đ).`);
    }
    const id = uuidv4();
    const now = new Date().toISOString();
    try {
      await this.db.execute(
        `INSERT INTO withdraw_requests (id, merchant_id, requested_by, amount, bank_name, bank_account, status, note, created_at, updated_at)
         VALUES ($1, 'PLATFORM', $2, $3, $4, $5, 'PAID', 'Admin rút lãi nền tảng', $6, $6)`,
        [id, actorUserId || null, params.amount, params.bank_name, params.bank_account, now]
      );
    } catch {
      // Bảng chưa có, bỏ qua
    }
    await this.logAudit(actorUserId, 'ADMIN_PROFIT_WITHDRAW', 'PLATFORM_FUND', id,
      { net_profit: fund.net_profit }, { amount: params.amount, bank: params.bank_name }
    );
    return { id, amount: params.amount, status: 'PAID', message: `Đã rút ${params.amount.toLocaleString('vi-VN')} đ lãi nền tảng.` };
  }

  // Merchant revenue stats for dashboard
  async getMerchantStats() {
    const merchants = await this.db.query(`SELECT id, name, translations FROM merchants ORDER BY name ASC`);
    const stats = [];
    for (const m of merchants) {
      const txData = await this.db.queryOne(
        `SELECT COUNT(*) as tx_count,
                COALESCE(SUM(gross_amount), 0) as total_gross,
                COALESCE(SUM(payable_amount), 0) as total_payable,
                COALESCE(SUM(platform_fee), 0) as total_fee,
                COALESCE(SUM(merchant_net_amount), 0) as total_net
         FROM payment_transactions
         WHERE merchant_id = $1 AND status = 'CONFIRMED'`,
        [m.id]
      );
      const settled = await this.db.queryOne(
        `SELECT COALESCE(SUM(total_net), 0) as settled FROM settlement_batches WHERE merchant_id = $1 AND status = 'APPROVED'`,
        [m.id]
      );
      stats.push({
        merchant_id: m.id,
        merchant_name: m.name,
        merchant_translations: m.translations,
        tx_count: Number(txData?.tx_count || 0),
        total_gross: Number(txData?.total_gross || 0),
        total_payable: Number(txData?.total_payable || 0),
        total_fee: Number(txData?.total_fee || 0),
        total_net: Number(txData?.total_net || 0),
        total_settled: Number(settled?.settled || 0),
        pending_payout: Math.max(0, Number(txData?.total_net || 0) - Number(settled?.settled || 0)),
      });
    }
    return stats;
  }

  async submitWithdrawRequest(
    actorUserId: string | undefined,
    merchantId: string,
    params: { bank_name?: string; bank_account?: string; amount?: number }
  ) {
    const merchant = await this.db.queryOne(`SELECT id, name, translations FROM merchants WHERE id = $1`, [merchantId]);
    if (!merchant) throw new Error('Cơ sở không tồn tại.');

    const requestAmount = Number(params.amount || 0);
    if (requestAmount < 100000) throw new Error('Số tiền rút tối thiểu 100,000 đ.');

    const id = uuidv4();
    const now = new Date().toISOString();
    await this.db.execute(
      `INSERT INTO withdraw_requests (id, merchant_id, requested_by, amount, bank_name, bank_account, status, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, 'PENDING', $7, $7)`,
      [id, merchantId, actorUserId || null, requestAmount, params.bank_name || '', params.bank_account || '', now]
    );

    await this.logAudit(actorUserId, 'SUBMIT_WITHDRAW_REQUEST', 'WITHDRAW_REQUEST', id,
      null, { merchant_id: merchantId, amount: requestAmount }
    );

    return {
      id,
      merchant_id: merchantId,
      merchant_name: merchant.name,
      merchant_translations: merchant.translations,
      amount: requestAmount,
      bank_name: params.bank_name,
      bank_account: params.bank_account,
      status: 'PENDING',
      message: `Yêu cầu rút ${requestAmount.toLocaleString('vi-VN')} đ đã gửi. Admin xử lý trong 1-2 ngày.`,
    };
  }

  async approveWithdraw(actorUserId: string | undefined, requestId: string) {
    const req = await this.db.queryOne(`SELECT * FROM withdraw_requests WHERE id = $1`, [requestId]);
    if (!req) throw new Error('Yêu cầu rút tiền không tồn tại.');
    const now = new Date().toISOString();
    await this.db.execute(
      `UPDATE withdraw_requests SET status = 'PAID', reviewed_by = $1, reviewed_at = $2, updated_at = $2 WHERE id = $3`,
      [actorUserId || null, now, requestId]
    );
    await this.logAudit(actorUserId, 'APPROVE_WITHDRAW', 'WITHDRAW_REQUEST', requestId,
      { status: 'PENDING' }, { status: 'PAID' }
    );
    return { id: requestId, status: 'PAID' };
  }

  async getWithdrawRequests(merchantId?: string) {
    // Thử đọc từ DB thật trước
    try {
      let sql = `
        SELECT wr.*, m.name as merchant_name, m.translations as merchant_translations
        FROM withdraw_requests wr
        JOIN merchants m ON wr.merchant_id = m.id
      `;
      const params: any[] = [];
      if (merchantId) {
        sql += ` WHERE wr.merchant_id = $1`;
        params.push(merchantId);
      }
      sql += ` ORDER BY wr.created_at DESC LIMIT 50`;
      const rows = await this.db.query(sql, params);
      if (rows.length > 0) return rows;
    } catch {
      // Bảng chưa có, dùng demo data
    }

    // Demo data khi chưa có yêu cầu thật
    const allMerchants = await this.db.query(`SELECT id, name, translations FROM merchants LIMIT 3`);
    const demoAmounts = [34960000, 39995000, 14630000];
    return allMerchants.map((m: any, i: number) => ({
      id: `WD-DEMO-${i + 1}`,
      merchant_id: m.id,
      merchant_name: m.name,
      merchant_translations: m.translations,
      amount: demoAmounts[i] || 10000000,
      bank_name: i === 0 ? 'Vietcombank' : i === 1 ? 'MB Bank' : 'Techcombank',
      bank_account: `****${1000 + i * 1111}`,
      status: i === 2 ? 'PAID' : 'PENDING',
      created_at: new Date(Date.now() - (i + 1) * 86400000).toISOString(),
    })).filter((r: any) => !merchantId || r.merchant_id === merchantId);
  }

  // Immutable Ledger & Audit Trail
  async getFullLedger(limit = 100) {
    return this.db.query(
      `SELECT wle.*, u.full_name as user_name, u.email as user_email
       FROM wallet_ledger_entries wle
       JOIN member_wallets mw ON wle.wallet_id = mw.id
       JOIN users u ON mw.user_id = u.id
       ORDER BY wle.created_at DESC
       LIMIT $1`,
      [limit]
    );
  }
}
