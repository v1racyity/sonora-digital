import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://dsadfyebhglnaqpxxmxu.supabase.co';
const supabasePublishableKey = 'sb_publishable_4ArW6ENo7ew8Oocaiwx1Nw_aOh4VUhP';

export const supabase = createClient(supabaseUrl, supabasePublishableKey);
