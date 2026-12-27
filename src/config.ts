import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';

dotenv.config({ quiet: true });

const token = process.env.COR_REVIEW_TOKEN;
export const reviewOnly = Boolean(token) || process.env.COR_ADMIN !== 'true';
const key = (token ? process.env.SUPABASE_PUBLISHABLE_KEY : process.env.SUPABASE_SERVICE_ROLE_KEY) || '';
if (token && !process.env.SUPABASE_PUBLISHABLE_KEY) throw new Error('Review mode requires SUPABASE_PUBLISHABLE_KEY');
export const supabase = createClient(process.env.SUPABASE_URL || '', key, {
  db: { schema: 'cor' },
  auth: { persistSession: false, autoRefreshToken: false },
  ...(token ? { global: { headers: { Authorization: 'Bearer ' + token } } } : {}),
});
