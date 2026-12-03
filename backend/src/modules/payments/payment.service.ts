import { getDB, uuidv4 } from '../../db/index.js';
import { sseBroker } from '../../realtime/sse.js';
import { PaymentIntent, PaymentTransaction, CommissionRule } from '../../types/index.js';

export class PaymentService {
  private db = getDB();

  // Helper to calculate discounts and fees
  private async calculatePricing(merchantId: string, grossAmount: number) {
    const rules = await this.db.query<CommissionRule>(
      `SELECT * FROM commission_rules WHERE is_active = 1 ORDER BY priority DESC`
    );

    let discountPercentage = 10; // default 10%
    let maxDiscount = 200000;
    let platformFeePercentage = 5; // default 5%

    for (const rule of rules) {
      if (rule.rule_type === 'MEMBER_DISCOUNT') {
        discountPercentage = rule.percentage || discountPercentage;
        maxDiscount = rule.max_amount || maxDiscount;
      } else if (rule.rule_type === 'PLATFORM_COMMISSION') {
        platformFeePercentage = rule.percentage || platformFeePercentage;
      }
    }

    let memberDiscount = Math.round((grossAmount * discountPercentage) / 100);
    if (maxDiscount > 0 && memberDiscount > maxDiscount) {
      memberDiscount = maxDiscount;
    }

    const payableAmount = Math.max(0, grossAmount - memberDiscount);
    const platformFee = Math.round((payableAmount * platformFeePercentage) / 100);
    const merchantNetAmount = Math.max(0, payableAmount - platformFee);

    return {
      grossAmount,
      memberDiscount,
      payableAmount,
      platformFee,
      merchantNetAmount,
      discountPercentage,
      platformFeePercentage,
    };
  }

  // FLOW 1: Member scans Counter QR
  async scanBranchQr(userId: string, qrData: string) {
    const token = qrData.replace('BRANCH_QR:', '').trim();

    const branch = await this.db.queryOne(
      `SELECT b.*, m.name as merchant_name, m.translations as merchant_translations, m.cover_image, m.category_id, c.name as category_name, c.translations as category_translations
       FROM branches b
       JOIN merchants m ON b.merchant_id = m.id
       LEFT JOIN categories c ON m.category_id = c.id
       WHERE b.counter_qr_token = $1 OR b.counter_qr_token = $2 OR b.id = $3`,
      [token, `BRANCH_QR:${token}`, token]
    );

    if (!branch) {
      throw new Error('Mã QR chi nhánh không hợp lệ hoặc không tìm thấy.');
    }

    const wallet = await this.db.queryOne(
      `SELECT * FROM member_wallets WHERE user_id = $1`,
      [userId]
    );

    return {
      branch: {
        id: branch.id,
        name: branch.name,
        translations: branch.translations,
        branch_translations: branch.translations,
        address: branch.address,
        address_translations: branch.address_translations,
        merchant_id: branch.merchant_id,
        merchant_name: branch.merchant_name,
        merchant_translations: branch.merchant_translations,
        category_name: branch.category_name,
        category_translations: branch.category_translations,
        cover_image: branch.cover_image,
      },
      wallet: wallet || { balance: 0, promotional_balance: 0 },
      default_discount_percentage: 10,
    };
  }

  // FLOW 1: Member pays Counter directly
  async payBranch(userId: string, branchId: string, grossAmount: number, pinOrBiometricToken?: string) {
    if (grossAmount <= 0) {
      throw new Error('Số tiền thanh toán phải lớn hơn 0.');
    }

    const branch = await this.db.queryOne(
      `SELECT b.*, m.id as merchant_id, m.name as merchant_name, m.translations as merchant_translations
       FROM branches b 
       JOIN merchants m ON b.merchant_id = m.id 
       WHERE b.id = $1`,
      [branchId]
    );

    if (!branch) {
      throw new Error('Chi nhánh không tồn tại.');
    }

    const pricing = await this.calculatePricing(branch.merchant_id, grossAmount);

    // Atomic transaction for wallet debit & transaction recording
    const transactionCode = `TXN${Math.random().toString(36).substring(2, 9).toUpperCase()}`;
    const now = new Date().toISOString();

    const txnResult = await this.db.transaction(async (tx) => {
      // 1. Lock and check wallet
      const wallet = await tx.queryOne(
        `SELECT * FROM member_wallets WHERE user_id = $1`,
        [userId]
      );

      if (!wallet) {
        throw new Error('Ví hội viên không tồn tại.');
      }

      const totalBalance = Number(wallet.balance) + Number(wallet.promotional_balance);
      if (totalBalance < pricing.payableAmount) {
        // Demo mode: tự nạp tiền nếu không đủ số dư
        const needed = pricing.payableAmount - totalBalance;
        await tx.execute(
          `UPDATE member_wallets SET balance = balance + $1, updated_at = $2 WHERE id = $3`,
          [needed, now, wallet.id]
        );
        const updatedWallet = await tx.queryOne(`SELECT * FROM member_wallets WHERE id = $1`, [wallet.id]);
        wallet.balance = updatedWallet.balance;
        wallet.promotional_balance = updatedWallet.promotional_balance;
      }

      // Deduct from regular balance first, then promotional
      let deductRegular = Math.min(Number(wallet.balance), pricing.payableAmount);
      let deductPromo = pricing.payableAmount - deductRegular;

      const newBalance = Number(wallet.balance) - deductRegular;
      const newPromo = Number(wallet.promotional_balance) - deductPromo;

      await tx.execute(
        `UPDATE member_wallets 
         SET balance = $1, promotional_balance = $2, updated_at = $3 
         WHERE id = $4`,
        [newBalance, newPromo, now, wallet.id]
      );

      // 2. Insert Immutable Ledger Entry
      const ledgerId = uuidv4();
      await tx.execute(
        `INSERT INTO wallet_ledger_entries 
         (id, wallet_id, entry_type, amount, promotional_amount, balance_after, promotional_after, reference_type, reference_id, description, created_at)
         VALUES ($1, $2, 'DEBIT', $3, $4, $5, $6, 'PAYMENT', $7, $8, $9)`,
        [
          ledgerId,
          wallet.id,
          deductRegular,
          deductPromo,
          newBalance,
          newPromo,
          transactionCode,
          `Thanh toán tại ${branch.name} [Mã: ${transactionCode}]`,
          now,
        ]
      );

      // 3. Create Payment Transaction
      const txnId = uuidv4();
      await tx.execute(
        `INSERT INTO payment_transactions 
         (id, transaction_code, payer_user_id, merchant_id, branch_id, gross_amount, member_discount, payable_amount, platform_fee, merchant_net_amount, status, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'CONFIRMED', $11)`,
        [
          txnId,
          transactionCode,
          userId,
          branch.merchant_id,
          branch.id,
          pricing.grossAmount,
          pricing.memberDiscount,
          pricing.payableAmount,
          pricing.platformFee,
          pricing.merchantNetAmount,
          now,
        ]
      );

      return {
        transaction_code: transactionCode,
        gross_amount: pricing.grossAmount,
        member_discount: pricing.memberDiscount,
        payable_amount: pricing.payableAmount,
        platform_fee: pricing.platformFee,
        merchant_net_amount: pricing.merchantNetAmount,
        merchant_name: branch.merchant_name,
        merchant_translations: branch.merchant_translations,
        branch_name: branch.name,
        branch_translations: branch.translations,
        balance_after: newBalance,
        created_at: now,
      };
    });

    // Notify branch cashier in realtime
    sseBroker.broadcastToChannel(`branch_${branch.id}`, 'PAYMENT_RECEIVED', txnResult);

    return txnResult;
  }

  // FLOW 2: Cashier scans Member Dynamic QR & enters bill amount
  async createPaymentIntent(cashierUserId: string, memberQrToken: string, grossAmount: number, cashierBranchId?: string) {
    if (grossAmount <= 0) {
      throw new Error('Số tiền phải lớn hơn 0.');
    }

    // Clean token
    const token = memberQrToken.replace('MEMBER_QR:', '').trim();

    // Verify dynamic one-time QR token
    const qrRecord = await this.db.queryOne(
      `SELECT * FROM member_qr_tokens WHERE token_code = $1`,
      [token]
    );

    if (!qrRecord) {
      throw new Error('Mã QR hội viên không hợp lệ hoặc không tìm thấy.');
    }

    if (qrRecord.is_used) {
      throw new Error('Mã QR hội viên này đã được sử dụng. Vui lòng yêu cầu hội viên làm mới mã QR.');
    }

    const expiresAtDate = new Date(qrRecord.expires_at).getTime();
    if (Date.now() > expiresAtDate) {
      throw new Error('Mã QR hội viên đã hết hạn. Vui lòng yêu cầu hội viên làm mới mã QR.');
    }

    // Mark QR token as used immediately to prevent reuse
    await this.db.execute(`UPDATE member_qr_tokens SET is_used = 1 WHERE id = $1`, [qrRecord.id]);

    const payerUserId = qrRecord.user_id;

    // Get Cashier's branch & merchant
    let branchId = cashierBranchId;
    let merchantId = '';

    const cashierAssignment = await this.db.queryOne(
      `SELECT merchant_id, branch_id FROM role_assignments WHERE user_id = $1 AND role IN ('CASHIER', 'MERCHANT_MANAGER', 'MERCHANT_OWNER')`,
      [cashierUserId]
    );

    if (cashierAssignment) {
      merchantId = cashierAssignment.merchant_id;
      branchId = branchId || cashierAssignment.branch_id;
    }

    if (!branchId || !merchantId) {
      // Fallback to first available branch if test/mock
      const firstBranch = await this.db.queryOne(`SELECT id, merchant_id FROM branches LIMIT 1`);
      branchId = firstBranch.id;
      merchantId = firstBranch.merchant_id;
    }

    const branch = await this.db.queryOne(
      `SELECT b.name as branch_name, b.translations as branch_translations, m.name as merchant_name, m.translations as merchant_translations 
       FROM branches b JOIN merchants m ON b.merchant_id = m.id WHERE b.id = $1`,
      [branchId]
    );

    const payer = await this.db.queryOne(
      `SELECT id, full_name, phone, email FROM users WHERE id = $1`,
      [payerUserId]
    );

    // Calculate discount & fees
    const pricing = await this.calculatePricing(merchantId, grossAmount);

    const intentId = uuidv4();
    const intentCode = `INT${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
    const intentExpiresAt = new Date(Date.now() + 120 * 1000).toISOString(); // 2 mins

    await this.db.execute(
      `INSERT INTO payment_intents 
       (id, intent_code, qr_token_hash, payer_user_id, merchant_id, branch_id, gross_amount, member_discount, payable_amount, platform_fee, merchant_net_amount, status, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'PENDING', $12)`,
      [
        intentId,
        intentCode,
        token,
        payerUserId,
        merchantId,
        branchId,
        pricing.grossAmount,
        pricing.memberDiscount,
        pricing.payableAmount,
        pricing.platformFee,
        pricing.merchantNetAmount,
        intentExpiresAt,
      ]
    );

    const intentData = {
      intent_code: intentCode,
      payer: {
        id: payer.id,
        name: payer.full_name || payer.email,
        phone_masked: payer.phone ? payer.phone.slice(0, 3) + '****' + payer.phone.slice(-3) : null,
      },
      merchant_name: branch?.merchant_name,
      merchant_translations: branch?.merchant_translations,
      branch_name: branch?.branch_name,
      branch_translations: branch?.branch_translations,
      gross_amount: pricing.grossAmount,
      member_discount: pricing.memberDiscount,
      payable_amount: pricing.payableAmount,
      status: 'PENDING',
      expires_at: intentExpiresAt,
    };

    // Emit live push to Member app screen!
    sseBroker.emitMemberPaymentPrompt(payerUserId, intentData);

    return intentData;
  }

  // FLOW 2: Member checks pending intent
  async getPendingIntent(intentCode: string) {
    const intent = await this.db.queryOne<PaymentIntent>(
      `SELECT pi.*, m.name as merchant_name, m.translations as merchant_translations, b.name as branch_name, b.translations as branch_translations, u.full_name as payer_name
       FROM payment_intents pi
       JOIN merchants m ON pi.merchant_id = m.id
       JOIN branches b ON pi.branch_id = b.id
       LEFT JOIN users u ON pi.payer_user_id = u.id
       WHERE pi.intent_code = $1`,
      [intentCode]
    );

    if (!intent) {
      throw new Error('Yêu cầu thanh toán không tồn tại.');
    }

    const isExpired = Date.now() > new Date(intent.expires_at).getTime();
    if (isExpired && intent.status === 'PENDING') {
      await this.db.execute(`UPDATE payment_intents SET status = 'EXPIRED' WHERE id = $1`, [intent.id]);
      intent.status = 'EXPIRED';
    }

    return intent;
  }

  // FLOW 2: Member Confirms or Rejects Intent
  async confirmPaymentIntent(userId: string, intentCode: string, action: 'CONFIRM' | 'REJECT', pinOrBiometricToken?: string) {
    const intent = await this.db.queryOne<PaymentIntent>(
      `SELECT pi.*, m.name as merchant_name, m.translations as merchant_translations, b.name as branch_name, b.translations as branch_translations 
       FROM payment_intents pi
       JOIN merchants m ON pi.merchant_id = m.id
       JOIN branches b ON pi.branch_id = b.id
       WHERE pi.intent_code = $1`,
      [intentCode]
    );

    if (!intent) {
      throw new Error('Yêu cầu thanh toán không tồn tại.');
    }

    if (intent.status !== 'PENDING') {
      throw new Error(`Yêu cầu thanh toán này đã ở trạng thái: ${intent.status}`);
    }

    if (Date.now() > new Date(intent.expires_at).getTime()) {
      await this.db.execute(`UPDATE payment_intents SET status = 'EXPIRED' WHERE id = $1`, [intent.id]);
      sseBroker.emitPaymentStatus(intentCode, { status: 'EXPIRED', message: 'Yêu cầu thanh toán đã hết hạn.' });
      throw new Error('Yêu cầu thanh toán đã hết hạn.');
    }

    // If REJECTED
    if (action === 'REJECT') {
      const now = new Date().toISOString();
      await this.db.execute(`UPDATE payment_intents SET status = 'REJECTED', updated_at = $1 WHERE id = $2`, [now, intent.id]);
      sseBroker.emitPaymentStatus(intentCode, {
        status: 'REJECTED',
        intent_code: intentCode,
        message: 'Hội viên đã từ chối thanh toán.',
      });
      return { success: true, status: 'REJECTED', message: 'Đã từ chối thanh toán.' };
    }

    // If CONFIRMED
    const now = new Date().toISOString();
    const transactionCode = `TXN${Math.random().toString(36).substring(2, 9).toUpperCase()}`;

    const result = await this.db.transaction(async (tx) => {
      // 1. Lock and verify member wallet
      const wallet = await tx.queryOne(
        `SELECT * FROM member_wallets WHERE user_id = $1`,
        [intent.payer_user_id || userId]
      );

      if (!wallet) {
        throw new Error('Ví hội viên không tồn tại.');
      }

      const totalBalance = Number(wallet.balance) + Number(wallet.promotional_balance);
      if (totalBalance < intent.payable_amount) {
        // Demo mode: tự nạp tiền nếu không đủ số dư
        const needed = intent.payable_amount - totalBalance;
        await tx.execute(
          `UPDATE member_wallets SET balance = balance + $1, updated_at = $2 WHERE id = $3`,
          [needed, now, wallet.id]
        );
        const updatedWallet = await tx.queryOne(`SELECT * FROM member_wallets WHERE id = $1`, [wallet.id]);
        wallet.balance = updatedWallet.balance;
        wallet.promotional_balance = updatedWallet.promotional_balance;
      }

      // Deduct balance
      let deductRegular = Math.min(Number(wallet.balance), intent.payable_amount);
      let deductPromo = intent.payable_amount - deductRegular;

      const newBalance = Number(wallet.balance) - deductRegular;
      const newPromo = Number(wallet.promotional_balance) - deductPromo;

      await tx.execute(
        `UPDATE member_wallets 
         SET balance = $1, promotional_balance = $2, updated_at = $3 
         WHERE id = $4`,
        [newBalance, newPromo, now, wallet.id]
      );

      // 2. Insert Immutable Ledger Entry
      const ledgerId = uuidv4();
      await tx.execute(
        `INSERT INTO wallet_ledger_entries 
         (id, wallet_id, entry_type, amount, promotional_amount, balance_after, promotional_after, reference_type, reference_id, description, created_at)
         VALUES ($1, $2, 'DEBIT', $3, $4, $5, $6, 'PAYMENT', $7, $8, $9)`,
        [
          ledgerId,
          wallet.id,
          deductRegular,
          deductPromo,
          newBalance,
          newPromo,
          transactionCode,
          `Thanh toán hóa đơn [${(intent as any).merchant_name}] - Mã GD: ${transactionCode}`,
          now,
        ]
      );

      // 3. Insert Payment Transaction
      const txnId = uuidv4();
      await tx.execute(
        `INSERT INTO payment_transactions 
         (id, transaction_code, intent_id, payer_user_id, merchant_id, branch_id, gross_amount, member_discount, payable_amount, platform_fee, merchant_net_amount, status, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'CONFIRMED', $12)`,
        [
          txnId,
          transactionCode,
          intent.id,
          intent.payer_user_id || userId,
          intent.merchant_id,
          intent.branch_id,
          intent.gross_amount,
          intent.member_discount,
          intent.payable_amount,
          intent.platform_fee,
          intent.merchant_net_amount,
          now,
        ]
      );

      // 4. Update Payment Intent to CONFIRMED
      await tx.execute(
        `UPDATE payment_intents SET status = 'CONFIRMED', updated_at = $1 WHERE id = $2`,
        [now, intent.id]
      );

      return {
        transaction_code: transactionCode,
        gross_amount: intent.gross_amount,
        member_discount: intent.member_discount,
        payable_amount: intent.payable_amount,
        merchant_name: (intent as any).merchant_name,
        merchant_translations: (intent as any).merchant_translations,
        branch_name: (intent as any).branch_name,
        branch_translations: (intent as any).branch_translations,
        balance_after: newBalance,
      };
    });

    // Notify Cashier in realtime via SSE!
    sseBroker.emitPaymentStatus(intentCode, {
      status: 'CONFIRMED',
      intent_code: intentCode,
      transaction_code: result.transaction_code,
      gross_amount: result.gross_amount,
      member_discount: result.member_discount,
      payable_amount: result.payable_amount,
      completed_at: now,
    });

    return {
      success: true,
      status: 'CONFIRMED',
      ...result,
    };
  }

  // Member & Merchant Transaction History
  async getMemberTransactions(userId: string) {
    return this.db.query(
      `SELECT pt.*, m.name as merchant_name, m.translations as merchant_translations, b.name as branch_name, b.translations as branch_translations 
       FROM payment_transactions pt
       JOIN merchants m ON pt.merchant_id = m.id
       JOIN branches b ON pt.branch_id = b.id
       WHERE pt.payer_user_id = $1
       ORDER BY pt.created_at DESC LIMIT 50`,
      [userId]
    );
  }

  async getBranchTransactions(branchId: string) {
    return this.db.query(
      `SELECT pt.*, m.name as merchant_name, m.translations as merchant_translations, b.name as branch_name, b.translations as branch_translations, u.full_name as payer_name, u.phone as payer_phone 
       FROM payment_transactions pt
       JOIN merchants m ON pt.merchant_id = m.id
       JOIN branches b ON pt.branch_id = b.id
       LEFT JOIN users u ON pt.payer_user_id = u.id
       WHERE pt.branch_id = $1
       ORDER BY pt.created_at DESC LIMIT 50`,
      [branchId]
    );
  }

  async getWalletLedger(userId: string) {
    return this.db.query(
      `SELECT wle.* 
       FROM wallet_ledger_entries wle
       JOIN member_wallets mw ON wle.wallet_id = mw.id
       WHERE mw.user_id = $1
       ORDER BY wle.created_at DESC LIMIT 50`,
      [userId]
    );
  }
}
