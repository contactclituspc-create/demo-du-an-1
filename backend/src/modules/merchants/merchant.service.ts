import { getDB } from '../../db/index.js';
import { Category, Merchant } from '../../types/index.js';

export class MerchantService {
  private db = getDB();

  async getCategories(): Promise<Category[]> {
    return this.db.query<Category>(
      `SELECT * FROM categories WHERE is_active = 1 ORDER BY code ASC`
    );
  }

  async getMerchants(categoryId?: string, search?: string): Promise<Merchant[]> {
    let sql = `
      SELECT m.*, c.name as category_name, c.code as category_code, c.translations as category_translations
      FROM merchants m
      LEFT JOIN categories c ON m.category_id = c.id
      WHERE m.status = 'ACTIVE'
    `;
    const params: any[] = [];

    if (categoryId) {
      params.push(categoryId);
      sql += ` AND m.category_id = $${params.length}`;
    }

    if (search) {
      params.push(`%${search.toLowerCase()}%`);
      sql += ` AND (LOWER(m.name) LIKE $${params.length} OR LOWER(m.address) LIKE $${params.length})`;
    }

    sql += ` ORDER BY m.created_at DESC`;

    const merchants = await this.db.query<Merchant>(sql, params);

    // Attach branches for each merchant
    for (const m of merchants) {
      (m as any).branches = await this.db.query(
        `SELECT * FROM branches WHERE merchant_id = $1 AND is_active = 1`,
        [m.id]
      );
    }

    return merchants;
  }

  async getMerchantById(id: string) {
    const merchant = await this.db.queryOne(
      `SELECT m.*, c.name as category_name, c.code as category_code, c.translations as category_translations
       FROM merchants m
       LEFT JOIN categories c ON m.category_id = c.id
       WHERE m.id = $1`,
      [id]
    );

    if (!merchant) {
      throw new Error('Cơ sở không tồn tại');
    }

    const branches = await this.db.query(
      `SELECT * FROM branches WHERE merchant_id = $1 AND is_active = 1`,
      [id]
    );

    return {
      ...merchant,
      branches,
    };
  }

  async getBranchById(branchId: string) {
    const branch = await this.db.queryOne(
      `SELECT b.*, b.translations as branch_translations, b.address_translations as branch_address_translations,
              m.name as merchant_name, m.translations as merchant_translations, m.address_translations as merchant_address_translations,
              m.cover_image, m.category_id, c.name as category_name, c.translations as category_translations
       FROM branches b
       JOIN merchants m ON b.merchant_id = m.id
       LEFT JOIN categories c ON m.category_id = c.id
       WHERE b.id = $1`,
      [branchId]
    );

    if (!branch) {
      throw new Error('Chi nhánh không tồn tại');
    }

    return branch;
  }
}
