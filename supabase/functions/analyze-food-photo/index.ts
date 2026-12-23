// FitTrack AI — analyze-food-photo Edge Function (Deno)
//
// The Flutter app sends a meal photo; this function calls a vision AI
// model with a SERVER-SIDE secret (never a key in the app), maps the
// detected foods to rows in `food_items`, and returns gram estimates,
// confidence and nutrition for the user to confirm/correct.
//
// Deploy:
//   supabase functions deploy analyze-food-photo
//   supabase secrets set VISION_AI_API_KEY=sk-...   (your provider key)
//   supabase secrets set VISION_AI_MODEL=gpt-4o-mini (optional)
//
// If no key is configured the function returns 501 with
// { error: "vision_ai_not_configured" } and the app falls back to
// manual item confirmation.

import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

interface DetectedItem {
  name: string;
  estimated_grams: number;
  confidence: number;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return json({ error: "method_not_allowed" }, 405);
  }

  // --- Authenticate the user (RLS-scoped client with their JWT) ---
  const authHeader = req.headers.get("Authorization") ?? "";
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_ANON_KEY") ?? "",
    { global: { headers: { Authorization: authHeader } } },
  );
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return json({ error: "unauthorized" }, 401);
  }

  // --- Parse request ---
  let imageBase64 = "";
  let mealCategory = "";
  try {
    const body = await req.json();
    imageBase64 = body.image_base64 ?? "";
    mealCategory = body.meal_category ?? "";
  } catch {
    return json({ error: "invalid_json" }, 400);
  }
  if (!imageBase64) {
    return json({ error: "image_base64_required" }, 400);
  }

  // --- Vision AI (provider key stays in Supabase secrets) ---
  const apiKey = Deno.env.get("VISION_AI_API_KEY");
  if (!apiKey) {
    return json(
      {
        error: "vision_ai_not_configured",
        message:
          "Set the VISION_AI_API_KEY secret to enable AI food recognition. " +
          "The app will ask the user to confirm items manually.",
      },
      501,
    );
  }
  const model = Deno.env.get("VISION_AI_MODEL") ?? "gpt-4o-mini";

  const prompt =
    "You are a nutrition assistant specialising in Bangladeshi cuisine. " +
    "Identify each distinct food item in this meal photo" +
    (mealCategory ? ` (meal: ${mealCategory})` : "") +
    ". Estimate the portion in grams for each item and your confidence " +
    "(0 to 1). Use common names like 'Cooked white rice', 'Rui fish curry', " +
    "'Masoor dal (cooked)', 'Mixed vegetables (sabzi)', 'Boiled egg'. " +
    'Reply with ONLY JSON: {"items":[{"name":"...","estimated_grams":150,' +
    '"confidence":0.85}]}. A photo cannot show exact weight, oil or hidden ' +
    "ingredients, so be conservative with portions.";

  let detected: DetectedItem[] = [];
  try {
    const visionResponse = await fetch(
      "https://api.openai.com/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "user",
              content: [
                { type: "text", text: prompt },
                {
                  type: "image_url",
                  image_url: {
                    url: `data:image/jpeg;base64,${imageBase64}`,
                  },
                },
              ],
            },
          ],
        }),
      },
    );
    if (!visionResponse.ok) {
      const detail = await visionResponse.text();
      console.error("Vision API error", visionResponse.status, detail);
      return json({ error: "vision_api_error" }, 502);
    }
    const visionJson = await visionResponse.json();
    const content = visionJson.choices?.[0]?.message?.content ?? "{}";
    const parsed = JSON.parse(content);
    detected = Array.isArray(parsed.items) ? parsed.items : [];
  } catch (err) {
    console.error("Vision call failed", err);
    return json({ error: "vision_api_error" }, 502);
  }

  // --- Map detected names to the food database and compute nutrition ---
  const { data: foods } = await supabase
    .from("food_items")
    .select(
      "id, name, calories_per_100g, protein_per_100g, carbs_per_100g, " +
        "fat_per_100g, fibre_per_100g, typical_serving_grams",
    );

  const items = detected.map((item) => {
    const needle = String(item.name ?? "").toLowerCase().trim();
    const match = (foods ?? []).find((food) => {
      const name = String(food.name).toLowerCase();
      return name === needle || name.includes(needle) ||
        needle.includes(name);
    });
    const grams = Number(item.estimated_grams) ||
      Number(match?.typical_serving_grams ?? 100);
    const factor = grams / 100;
    return {
      name: match?.name ?? item.name,
      food_item_id: match?.id ?? null,
      estimated_grams: grams,
      confidence: Number(item.confidence) || null,
      nutrition: match
        ? {
          calories: Number(match.calories_per_100g) * factor,
          protein_g: Number(match.protein_per_100g) * factor,
          carbs_g: Number(match.carbs_per_100g) * factor,
          fat_g: Number(match.fat_per_100g) * factor,
          fibre_g: Number(match.fibre_per_100g) * factor,
        }
        : null,
      // Photos cannot pin down oil/hidden ingredients: show a range.
      calorie_range: match
        ? {
          low: Math.round(Number(match.calories_per_100g) * factor * 0.8),
          high: Math.round(Number(match.calories_per_100g) * factor * 1.25),
        }
        : null,
    };
  });

  return json({
    items,
    uncertainty_note:
      "Estimates only: a photo cannot reliably determine exact weight, " +
      "cooking oil, or hidden ingredients. Please confirm portions.",
  });
});
