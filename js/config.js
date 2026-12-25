/* Online-Bestenliste (Supabase) – Konfiguration.
   Leer lassen = Online-Bestenliste aus, das Spiel nutzt dann nur die lokale Liste.
   url:     Project URL, z. B. 'https://abcdefghijklmnop.supabase.co'
   anonKey: Publishable Key ('sb_publishable_…') ODER der alte anon Key ('eyJ…').
            Dieser Key darf öffentlich sein (Schutz über Row Level Security).
            NIEMALS den secret / service_role Key hier eintragen!
   Anleitung: docs/LEADERBOARD_SETUP.md */
window.LB_CONFIG = {
  url: 'https://dlaqyphyzzcqrllgkzoo.supabase.co',
  anonKey: 'sb_publishable_TWmaaxNPbz3TwhYZYK4lpQ_vHxhoSQe'
};
