-- FitTrack AI seed: Bangladeshi-focused food database
-- Nutrition values are ESTIMATES per 100 g (typical home/restaurant
-- preparations). Refine with USDA FoodData Central + local lab data.
-- Run after 0001_init.sql: paste into Supabase SQL Editor or `supabase db seed`.

insert into public.food_categories (name, sort_order) values
  ('Rice & Grains', 0),
  ('Vegetables', 1),
  ('Dal & Legumes', 2),
  ('Fish & Seafood', 3),
  ('Meat & Eggs', 4),
  ('Dairy', 5),
  ('Fruits', 6),
  ('Snacks', 7),
  ('Drinks', 8)
on conflict (name) do nothing;

insert into public.food_items
  (category_id, name, calories_per_100g, protein_per_100g, carbs_per_100g,
   fat_per_100g, fibre_per_100g, typical_serving_grams, serving_label)
values
  ((select id from public.food_categories where name = 'Rice & Grains'), 'Cooked white rice', 130, 2.7, 28, 0.3, 0.4, 150, '1 cup'),
  ((select id from public.food_categories where name = 'Rice & Grains'), 'Brown rice (cooked)', 112, 2.6, 23, 0.9, 1.8, 150, '1 cup'),
  ((select id from public.food_categories where name = 'Rice & Grains'), 'Ruti / chapati', 297, 9, 49, 7, 4, 40, '1 piece'),
  ((select id from public.food_categories where name = 'Rice & Grains'), 'Paratha', 320, 6, 45, 13, 3, 60, '1 piece'),
  ((select id from public.food_categories where name = 'Rice & Grains'), 'Khichuri', 140, 4.5, 22, 3.5, 2, 200, '1 plate'),
  ((select id from public.food_categories where name = 'Rice & Grains'), 'Biryani (chicken)', 170, 7, 22, 6, 1, 250, '1 plate'),
  ((select id from public.food_categories where name = 'Rice & Grains'), 'Pulao', 160, 3, 26, 5, 1, 200, '1 plate'),
  ((select id from public.food_categories where name = 'Rice & Grains'), 'Oats (cooked)', 68, 2.4, 12, 1.4, 1.7, 200, '1 bowl'),
  ((select id from public.food_categories where name = 'Vegetables'), 'Boiled potato', 77, 2, 17, 0.1, 2.2, 100, '1 medium'),
  ((select id from public.food_categories where name = 'Vegetables'), 'Mixed vegetables (sabzi)', 70, 2, 9, 3, 3, 150, '1 bowl'),
  ((select id from public.food_categories where name = 'Vegetables'), 'Lal shak (red amaranth)', 45, 3, 5, 1.5, 3, 100, '1 bowl'),
  ((select id from public.food_categories where name = 'Vegetables'), 'Palong shak (spinach)', 35, 3, 4, 1, 2.5, 100, '1 bowl'),
  ((select id from public.food_categories where name = 'Vegetables'), 'Begun bhaja (fried eggplant)', 110, 1.5, 8, 8, 3, 80, '2 slices'),
  ((select id from public.food_categories where name = 'Vegetables'), 'Shosha salad (cucumber)', 15, 0.7, 3.6, 0.1, 0.5, 100, '1 bowl'),
  ((select id from public.food_categories where name = 'Dal & Legumes'), 'Masoor dal (cooked)', 116, 9, 20, 0.4, 5, 150, '1 bowl'),
  ((select id from public.food_categories where name = 'Dal & Legumes'), 'Moong dal (cooked)', 105, 7, 19, 0.4, 4, 150, '1 bowl'),
  ((select id from public.food_categories where name = 'Dal & Legumes'), 'Chola / chickpeas (cooked)', 164, 9, 27, 2.6, 7.6, 100, '1 small bowl'),
  ((select id from public.food_categories where name = 'Fish & Seafood'), 'Rui fish curry', 150, 18, 3, 7, 0.5, 120, '1 piece with gravy'),
  ((select id from public.food_categories where name = 'Fish & Seafood'), 'Ilish (hilsa) fry', 310, 22, 0, 25, 0, 80, '1 piece'),
  ((select id from public.food_categories where name = 'Fish & Seafood'), 'Pabda fish curry', 140, 16, 3, 7, 0.5, 120, '1 piece with gravy'),
  ((select id from public.food_categories where name = 'Fish & Seafood'), 'Chingri (prawn) curry', 120, 18, 4, 3.5, 0.5, 100, '1 bowl'),
  ((select id from public.food_categories where name = 'Fish & Seafood'), 'Tuna (canned in water)', 116, 26, 0, 1, 0, 100, '1 small can'),
  ((select id from public.food_categories where name = 'Meat & Eggs'), 'Chicken curry', 165, 20, 4, 7.5, 0.5, 150, '1 piece with gravy'),
  ((select id from public.food_categories where name = 'Meat & Eggs'), 'Grilled chicken breast', 165, 31, 0, 3.6, 0, 120, '1 breast'),
  ((select id from public.food_categories where name = 'Meat & Eggs'), 'Beef curry', 250, 20, 4, 17, 0.5, 120, '1 bowl'),
  ((select id from public.food_categories where name = 'Meat & Eggs'), 'Beef bhuna', 280, 24, 3, 19, 0.5, 100, '1 bowl'),
  ((select id from public.food_categories where name = 'Meat & Eggs'), 'Boiled egg', 155, 13, 1.1, 11, 0, 50, '1 egg'),
  ((select id from public.food_categories where name = 'Meat & Eggs'), 'Fried egg', 196, 13, 1, 15, 0, 55, '1 egg'),
  ((select id from public.food_categories where name = 'Meat & Eggs'), 'Egg omelette (masala)', 180, 12, 3, 13, 0.5, 80, '1 omelette'),
  ((select id from public.food_categories where name = 'Dairy'), 'Milk (whole)', 61, 3.2, 4.8, 3.3, 0, 200, '1 glass'),
  ((select id from public.food_categories where name = 'Dairy'), 'Tok doi (plain yogurt)', 59, 3.5, 4.7, 3.3, 0, 150, '1 cup'),
  ((select id from public.food_categories where name = 'Dairy'), 'Sweet yogurt (mishti doi)', 110, 3.5, 16, 3.5, 0, 100, '1 cup'),
  ((select id from public.food_categories where name = 'Dairy'), 'Paneer / chhana', 265, 18, 3.6, 20, 0, 50, 'small portion'),
  ((select id from public.food_categories where name = 'Fruits'), 'Banana (shagor kola)', 89, 1.1, 23, 0.3, 2.6, 100, '1 banana'),
  ((select id from public.food_categories where name = 'Fruits'), 'Mango (ripe)', 60, 0.8, 15, 0.4, 1.6, 150, '1 mango'),
  ((select id from public.food_categories where name = 'Fruits'), 'Guava (peyara)', 68, 2.6, 14, 1, 5.4, 100, '1 guava'),
  ((select id from public.food_categories where name = 'Fruits'), 'Papaya (ripe)', 43, 0.5, 11, 0.3, 1.7, 150, '1 bowl'),
  ((select id from public.food_categories where name = 'Fruits'), 'Apple', 52, 0.3, 14, 0.2, 2.4, 150, '1 apple'),
  ((select id from public.food_categories where name = 'Fruits'), 'Orange', 47, 0.9, 12, 0.1, 2.4, 130, '1 orange'),
  ((select id from public.food_categories where name = 'Snacks'), 'Singara', 290, 5, 32, 15, 2, 60, '1 piece'),
  ((select id from public.food_categories where name = 'Snacks'), 'Samosa', 308, 5, 32, 18, 2, 60, '1 piece'),
  ((select id from public.food_categories where name = 'Snacks'), 'Puri', 330, 6, 42, 15, 2, 40, '1 piece'),
  ((select id from public.food_categories where name = 'Snacks'), 'Jhal muri', 380, 8, 60, 12, 4, 60, '1 bowl'),
  ((select id from public.food_categories where name = 'Snacks'), 'Roasted chickpeas', 364, 19, 61, 6, 17, 30, 'small handful'),
  ((select id from public.food_categories where name = 'Snacks'), 'Peanuts', 567, 26, 16, 49, 8.5, 30, 'small handful'),
  ((select id from public.food_categories where name = 'Drinks'), 'Sweet tea (cha with sugar)', 45, 0.5, 9, 1, 0, 150, '1 cup'),
  ((select id from public.food_categories where name = 'Drinks'), 'Unsweetened tea', 2, 0, 0.5, 0, 0, 150, '1 cup'),
  ((select id from public.food_categories where name = 'Drinks'), 'Coconut water', 19, 0.7, 3.7, 0.2, 1.1, 250, '1 glass'),
  ((select id from public.food_categories where name = 'Drinks'), 'Soft drink (cola)', 42, 0, 10.6, 0, 0, 250, '1 glass')
on conflict (name) do update set
  category_id = excluded.category_id,
  calories_per_100g = excluded.calories_per_100g,
  protein_per_100g = excluded.protein_per_100g,
  carbs_per_100g = excluded.carbs_per_100g,
  fat_per_100g = excluded.fat_per_100g,
  fibre_per_100g = excluded.fibre_per_100g,
  typical_serving_grams = excluded.typical_serving_grams,
  serving_label = excluded.serving_label;
