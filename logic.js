// Exempel för Supabase Edge Function / Node-cron
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const supabase = createClient(
  Deno.env.get("SUPABASE_URL"),
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")
);

Deno.serve(async () => {
  // Hämta dagens datum (YYYY-MM-DD) i svensk tid
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Stockholm",
  }).format(new Date());

  // Systembolagets publika sök-endpoint för butiker
  const res = await fetch(
    "https://api-extern.systembolaget.se/site/V2/Store/GetStores"
  );
  const rawStores = await res.json();

  const rows = rawStores
    .filter((s) => s.position && s.isStore)
    .map((s) => {
      const todayHours = (s.openingHours || []).find((h) =>
        h.date?.startsWith(today)
      );
      return {
        id: String(s.siteId),
        name: s.alias || s.streetAddress,
        address: s.streetAddress,
        lat: s.position.latitude,
        lon: s.position.longitude,
        open_time: todayHours?.openFrom?.slice(0, 5) || null,
        close_time: todayHours?.openTo?.slice(0, 5) || null,
        updated_at: new Date().toISOString(),
      };
    });

  const { error } = await supabase.from("systembolaget_stores").upsert(rows);
  if (error) return new Response(error.message, { status: 500 });

  return new Response(`Uppdaterade ${rows.length} butiker för ${today}`);
});