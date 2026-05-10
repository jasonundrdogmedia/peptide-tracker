import { sql } from '@vercel/postgres';

export async function initDB() {
  await sql`
    CREATE TABLE IF NOT EXISTS peptide_configs (
      id SERIAL PRIMARY KEY,
      peptide_id VARCHAR(20) NOT NULL UNIQUE,
      vial_mg NUMERIC NOT NULL DEFAULT 5,
      bac_water_ml NUMERIC NOT NULL DEFAULT 2,
      dose_amount NUMERIC NOT NULL DEFAULT 1,
      vials_started INTEGER NOT NULL DEFAULT 1,
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS injection_logs (
      id SERIAL PRIMARY KEY,
      peptide_id VARCHAR(20) NOT NULL,
      timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      doses INTEGER NOT NULL DEFAULT 1,
      note TEXT DEFAULT '',
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `;

  // Seed defaults if empty
  await sql`
    INSERT INTO peptide_configs (peptide_id, vial_mg, bac_water_ml, dose_amount, vials_started)
    VALUES
      ('tesa',  5,  2, 1250, 2),
      ('kiss',  5,  2,   50, 1),
      ('reta',  2,  2,    1, 1),
      ('ss31', 50,  2,    5, 1)
    ON CONFLICT (peptide_id) DO NOTHING;
  `;
}

export async function getConfigs() {
  const { rows } = await sql`SELECT * FROM peptide_configs ORDER BY peptide_id`;
  return rows;
}

export async function updateConfig(
  peptideId: string,
  field: string,
  value: number
) {
  const allowed = ['vial_mg', 'bac_water_ml', 'dose_amount', 'vials_started'];
  if (!allowed.includes(field)) throw new Error('Invalid field');
  // Dynamic field update — safe because we whitelist above
  await sql.query(
    `UPDATE peptide_configs SET ${field} = $1, updated_at = NOW() WHERE peptide_id = $2`,
    [value, peptideId]
  );
}

export async function getLogs() {
  const { rows } = await sql`
    SELECT * FROM injection_logs ORDER BY timestamp DESC LIMIT 500
  `;
  return rows;
}

export async function addLog(peptideId: string, note: string) {
  const { rows } = await sql`
    INSERT INTO injection_logs (peptide_id, timestamp, doses, note)
    VALUES (${peptideId}, NOW(), 1, ${note})
    RETURNING *
  `;
  return rows[0];
}

export async function deleteLog(id: number) {
  await sql`DELETE FROM injection_logs WHERE id = ${id}`;
}
