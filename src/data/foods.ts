import type { Food, Serving } from '../types';
import { getLang, t, type Lang, type TKey } from '../i18n';

/**
 * Caltag built-in food database (values per 100 g, or 100 ml for drinks).
 * Approximate averages compiled from generally accepted nutrition values.
 * Columns: [[en, tr, es, de], category, kcal, protein, carbs, fat, fiber, sugar, sat fat, sodium(mg), servings]
 * Serving: [unit key, grams, optional language-neutral note such as "200 ml"]
 */
type Names = [string, string, string, string];
type Srv = [string, number, string?];
type Row = [Names, string, number, number, number, number, number, number, number, number, Srv[]];

const G: Srv = ['g100', 100];

const ROWS: Row[] = [
  // ---- Breakfast ----
  [['Egg (boiled)', 'Yumurta (haşlanmış)', 'Huevo (cocido)', 'Ei (gekocht)'], 'breakfast', 155, 12.6, 1.1, 10.6, 0, 1.1, 3.3, 124, [['piece_l', 50], ['piece_m', 44], G]],
  [['Egg (fried)', 'Yumurta (sahanda, yağlı)', 'Huevo frito', 'Spiegelei'], 'breakfast', 196, 13.6, 0.8, 15, 0, 0.4, 4.3, 207, [['piece', 46], G]],
  [['Omelette (2 eggs)', 'Omlet (2 yumurtalı)', 'Tortilla francesa (2 huevos)', 'Omelett (2 Eier)'], 'breakfast', 154, 10.6, 0.6, 11.7, 0, 0.6, 3.2, 155, [['portion', 120], G]],
  [['Menemen (eggs with tomato & pepper)', 'Menemen', 'Menemen (huevos con tomate y pimiento)', 'Menemen (Eier mit Tomate & Paprika)'], 'breakfast', 105, 5.2, 4.6, 7.4, 1.2, 3.2, 1.8, 290, [['portion', 200], ['bowl', 250], G]],
  [['White cheese (feta-style)', 'Beyaz peynir (inek)', 'Queso blanco (tipo feta)', 'Weißkäse (Feta-Art)'], 'breakfast', 264, 14.2, 4.1, 21.3, 0, 4.1, 14.9, 1116, [['slice', 30], ['matchbox', 20], G]],
  [['Kashar cheese', 'Kaşar peyniri', 'Queso kashar', 'Kaschkawal-Käse'], 'breakfast', 371, 25, 1.5, 29.5, 0, 0.5, 18.5, 700, [['slice', 20], ['matchbox', 30], G]],
  [['Curd cheese (lor)', 'Lor peyniri', 'Requesón (lor)', 'Quarkkäse (Lor)'], 'breakfast', 98, 11.1, 3.4, 4.3, 0, 2.7, 2.7, 364, [['tbsp', 20], G]],
  [['Tulum cheese', 'Tulum peyniri', 'Queso tulum', 'Tulum-Käse'], 'breakfast', 352, 22, 1.8, 28.5, 0, 1, 18, 1300, [['slice', 25], G]],
  [['Labneh (cream cheese)', 'Labne', 'Labneh (queso crema)', 'Labneh (Frischkäse)'], 'breakfast', 230, 6, 4, 21, 0, 3.5, 13, 380, [['tbsp', 15], G]],
  [['Black olives', 'Siyah zeytin', 'Aceitunas negras', 'Schwarze Oliven'], 'breakfast', 280, 1.6, 4.6, 29, 3.2, 0, 3.8, 2000, [['n5', 20], ['n10', 40], G]],
  [['Green olives', 'Yeşil zeytin', 'Aceitunas verdes', 'Grüne Oliven'], 'breakfast', 145, 1, 3.8, 15.3, 3.3, 0.5, 2, 1556, [['n5', 20], ['n10', 40], G]],
  [['Honey', 'Bal', 'Miel', 'Honig'], 'breakfast', 304, 0.3, 82.4, 0, 0.2, 82.1, 0, 4, [['tsp', 7], ['tbsp', 21], G]],
  [['Jam', 'Reçel', 'Mermelada', 'Marmelade'], 'breakfast', 278, 0.4, 68.9, 0.1, 1.1, 48.5, 0, 32, [['tsp', 7], ['tbsp', 20], G]],
  [['Butter', 'Tereyağı', 'Mantequilla', 'Butter'], 'breakfast', 717, 0.9, 0.1, 81.1, 0, 0.1, 51.4, 11, [['tsp', 5], ['tbsp', 14], G]],
  [['Clotted cream (kaymak)', 'Kaymak', 'Nata espesa (kaymak)', 'Clotted Cream (Kaymak)'], 'breakfast', 470, 2.5, 3, 50, 0, 3, 31, 30, [['tbsp', 15], G]],
  [['Tahini', 'Tahin', 'Tahini', 'Tahini'], 'breakfast', 595, 17, 21.2, 53.8, 9.3, 0.5, 7.5, 115, [['tbsp', 15], G]],
  [['Grape molasses', 'Pekmez (üzüm)', 'Melaza de uva', 'Traubensirup'], 'breakfast', 293, 0.7, 72.8, 0.1, 0, 68, 0, 40, [['tbsp', 20], G]],
  [['Hazelnut cocoa spread', 'Fındık ezmesi (kakaolu)', 'Crema de cacao y avellanas', 'Nuss-Nougat-Creme'], 'breakfast', 539, 6.3, 57.5, 30.9, 3.4, 56.3, 10.6, 41, [['tbsp', 15], G]],
  [['Peanut butter', 'Fıstık ezmesi', 'Crema de cacahuete', 'Erdnussbutter'], 'breakfast', 588, 25, 20, 50, 6, 9.2, 10.3, 459, [['tbsp', 16], G]],
  [['Sucuk (spicy beef sausage)', 'Sucuk', 'Sucuk (embutido de ternera)', 'Sucuk (Rindswurst)'], 'breakfast', 452, 21, 2, 40, 0, 0.5, 15, 1300, [['slice', 8], ['n5slices', 40], G]],
  [['Simit (sesame bread ring)', 'Simit', 'Simit (rosca de sésamo)', 'Simit (Sesamkringel)'], 'breakfast', 275, 9, 49, 4.7, 2.5, 4, 0.8, 520, [['piece', 110], ['half', 55], G]],
  [['Cheese pastry (poğaça)', 'Poğaça (peynirli)', 'Bollo de queso (poğaça)', 'Käsegebäck (Poğaça)'], 'breakfast', 360, 8.5, 41, 18, 1.3, 3, 7, 480, [['piece', 70], G]],
  [['Su böreği (layered pastry)', 'Börek (su böreği)', 'Su böreği (hojaldre de queso)', 'Su Böreği (Teigauflauf)'], 'breakfast', 245, 9, 25, 12, 1, 1.5, 6, 450, [['slice', 150], G]],
  [['Gözleme (cheese flatbread)', 'Gözleme (peynirli)', 'Gözleme (pan plano con queso)', 'Gözleme (Fladen mit Käse)'], 'breakfast', 230, 9, 30, 8, 1.4, 1.5, 4, 430, [['piece', 200], G]],
  [['Rolled oats', 'Yulaf ezmesi', 'Copos de avena', 'Haferflocken'], 'breakfast', 379, 13.2, 67.7, 6.5, 10.1, 1, 1.1, 6, [['tbsp', 10], ['cup', 80], G]],
  [['Granola', 'Granola', 'Granola', 'Granola'], 'breakfast', 471, 10, 64, 20, 7, 20, 3.7, 26, [['bowl', 50], G]],
  [['Cornflakes', 'Mısır gevreği', 'Copos de maíz', 'Cornflakes'], 'breakfast', 357, 7.5, 84, 0.4, 3.3, 9.5, 0.1, 729, [['bowl', 30], G]],

  // ---- Bread & grains ----
  [['White bread', 'Beyaz ekmek', 'Pan blanco', 'Weißbrot'], 'bread', 265, 9, 49, 3.2, 2.7, 5, 0.7, 491, [['slice', 25], ['slice_thin', 20], G]],
  [['Whole wheat bread', 'Tam buğday ekmeği', 'Pan integral', 'Vollkornbrot'], 'bread', 247, 13, 41, 3.4, 7, 6, 0.7, 450, [['slice', 30], G]],
  [['Rye bread', 'Çavdar ekmeği', 'Pan de centeno', 'Roggenbrot'], 'bread', 259, 8.5, 48, 3.3, 5.8, 3.9, 0.6, 603, [['slice', 30], G]],
  [['Lavash flatbread', 'Lavaş', 'Pan lavash', 'Lavash-Fladenbrot'], 'bread', 275, 9, 55, 1.5, 2.2, 1.5, 0.3, 500, [['piece', 60], G]],
  [['Pide bread', 'Pide ekmeği', 'Pan pide', 'Pide-Brot'], 'bread', 270, 9, 53, 2.5, 2.2, 2, 0.4, 520, [['slice', 40], G]],
  [['Rice pilaf', 'Pirinç pilavı', 'Arroz pilaf', 'Reis-Pilaw'], 'bread', 170, 3, 30, 4.2, 0.4, 0, 1.8, 290, [['portion', 150], ['tbsp', 20], G]],
  [['Bulgur pilaf', 'Bulgur pilavı', 'Pilaf de bulgur', 'Bulgur-Pilaw'], 'bread', 150, 3.8, 24, 4.2, 4.5, 0.2, 1.5, 300, [['portion', 150], ['tbsp', 20], G]],
  [['Pasta (cooked)', 'Makarna (haşlanmış)', 'Pasta (cocida)', 'Nudeln (gekocht)'], 'bread', 158, 5.8, 30.9, 0.9, 1.8, 0.6, 0.2, 1, [['portion', 180], ['cup', 140], G]],
  [['Rice (raw)', 'Pirinç (çiğ)', 'Arroz (crudo)', 'Reis (roh)'], 'bread', 360, 6.6, 79, 0.6, 1.3, 0.1, 0.2, 5, [['cup', 180], G]],
  [['Bulgur (raw)', 'Bulgur (çiğ)', 'Bulgur (crudo)', 'Bulgur (roh)'], 'bread', 342, 12.3, 76, 1.3, 12.5, 0.4, 0.2, 17, [['cup', 160], G]],
  [['Quinoa (cooked)', 'Kinoa (pişmiş)', 'Quinoa (cocida)', 'Quinoa (gekocht)'], 'bread', 120, 4.4, 21.3, 1.9, 2.8, 0.9, 0.2, 7, [['bowl', 185], G]],
  [['Potato (boiled)', 'Patates (haşlanmış)', 'Patata (cocida)', 'Kartoffel (gekocht)'], 'bread', 87, 1.9, 20, 0.1, 1.8, 0.9, 0, 4, [['piece_m', 150], G]],
  [['French fries', 'Patates kızartması', 'Patatas fritas', 'Pommes frites'], 'bread', 312, 3.4, 41, 15, 3.8, 0.3, 2.3, 210, [['portion', 120], ['portion_l', 180], G]],
  [['Corn on the cob (boiled)', 'Mısır (haşlanmış)', 'Mazorca de maíz (cocida)', 'Maiskolben (gekocht)'], 'bread', 96, 3.4, 21, 1.5, 2.4, 4.5, 0.2, 1, [['cob', 100], G]],

  // ---- Meat, poultry & fish ----
  [['Chicken breast (grilled)', 'Tavuk göğsü (ızgara)', 'Pechuga de pollo (a la plancha)', 'Hähnchenbrust (gegrillt)'], 'meat', 165, 31, 0, 3.6, 0, 0, 1, 74, [['portion', 150], ['breast', 170], G]],
  [['Chicken thigh (roasted)', 'Tavuk but (fırın)', 'Muslo de pollo (al horno)', 'Hähnchenschenkel (gebraten)'], 'meat', 209, 26, 0, 10.9, 0, 0, 3, 84, [['piece', 120], G]],
  [['Chicken shish kebab', 'Tavuk şiş', 'Brocheta de pollo', 'Hähnchenspieß'], 'meat', 180, 27, 2, 7, 0.3, 1, 1.8, 400, [['skewer', 100], ['portion', 200], G]],
  [['Ground beef, 20% fat (cooked)', 'Dana kıyma (%20 yağlı, pişmiş)', 'Carne picada de ternera, 20% grasa (cocida)', 'Rinderhack, 20 % Fett (gegart)'], 'meat', 254, 25.8, 0, 16.4, 0, 0, 6.3, 75, [['portion', 100], G]],
  [['Beef tenderloin (grilled)', 'Dana bonfile (ızgara)', 'Solomillo de ternera (a la plancha)', 'Rinderfilet (gegrillt)'], 'meat', 218, 30, 0, 10, 0, 0, 4, 60, [['portion', 150], G]],
  [['Lamb chops', 'Kuzu pirzola', 'Chuletas de cordero', 'Lammkoteletts'], 'meat', 294, 25, 0, 21, 0, 0, 9, 72, [['piece', 60], ['portion', 180], G]],
  [['Meatballs (grilled köfte)', 'Köfte (ızgara)', 'Albóndigas (köfte a la parrilla)', 'Frikadellen (gegrillte Köfte)'], 'meat', 245, 18.5, 6, 16.5, 0.5, 1, 6.5, 480, [['piece', 30], ['n6', 180], G]],
  [['Adana kebab', 'Adana kebap', 'Kebab Adana', 'Adana-Kebab'], 'meat', 280, 17, 2, 22.5, 0.2, 0.5, 9.5, 550, [['portion', 200], G]],
  [['Döner (beef)', 'Döner (et)', 'Döner (ternera)', 'Döner (Rind)'], 'meat', 255, 20, 3, 18, 0.3, 1, 7.5, 600, [['portion', 150], G]],
  [['Döner (chicken)', 'Döner (tavuk)', 'Döner (pollo)', 'Döner (Hähnchen)'], 'meat', 210, 22, 3, 12, 0.3, 1, 3.4, 580, [['portion', 150], G]],
  [['Salmon (baked)', 'Somon (fırın)', 'Salmón (al horno)', 'Lachs (gebacken)'], 'meat', 206, 22, 0, 12.4, 0, 0, 2.5, 61, [['fillet', 150], G]],
  [['Sea bass (grilled)', 'Levrek (ızgara)', 'Lubina (a la plancha)', 'Wolfsbarsch (gegrillt)'], 'meat', 124, 23.6, 0, 2.6, 0, 0, 0.7, 87, [['portion', 200], G]],
  [['Anchovies (pan-fried)', 'Hamsi (tava)', 'Anchoas fritas', 'Sardellen (gebraten)'], 'meat', 230, 19, 7, 14, 0.3, 0, 3, 200, [['portion', 150], G]],
  [['Tuna (canned in water)', 'Ton balığı (konserve, suda)', 'Atún (en conserva, al natural)', 'Thunfisch (Dose, im eigenen Saft)'], 'meat', 116, 25.5, 0, 0.8, 0, 0, 0.2, 338, [['can_drained', 120], G]],
  [['Smoked turkey slices', 'Hindi füme', 'Pechuga de pavo ahumada', 'Geräucherte Putenbrust'], 'meat', 104, 17, 4, 2, 0, 3.5, 0.6, 1015, [['slice', 15], G]],
  [['Shrimp (boiled)', 'Karides (haşlanmış)', 'Gambas (cocidas)', 'Garnelen (gekocht)'], 'meat', 99, 24, 0.2, 0.3, 0, 0, 0.1, 111, [['portion', 100], G]],

  // ---- Vegetables ----
  [['Tomato', 'Domates', 'Tomate', 'Tomate'], 'veg', 18, 0.9, 3.9, 0.2, 1.2, 2.6, 0, 5, [['piece_m', 120], ['slice', 20], G]],
  [['Cucumber', 'Salatalık', 'Pepino', 'Gurke'], 'veg', 15, 0.7, 3.6, 0.1, 0.5, 1.7, 0, 2, [['piece_m', 150], G]],
  [['Green pepper', 'Biber (yeşil)', 'Pimiento verde', 'Grüne Paprika'], 'veg', 20, 0.9, 4.6, 0.2, 1.7, 2.4, 0, 3, [['piece', 30], G]],
  [['Lettuce', 'Marul', 'Lechuga', 'Kopfsalat'], 'veg', 15, 1.4, 2.9, 0.2, 1.3, 0.8, 0, 28, [['bowl', 50], G]],
  [['Carrot', 'Havuç', 'Zanahoria', 'Karotte'], 'veg', 41, 0.9, 9.6, 0.2, 2.8, 4.7, 0, 69, [['piece_m', 60], G]],
  [['Broccoli', 'Brokoli', 'Brócoli', 'Brokkoli'], 'veg', 34, 2.8, 6.6, 0.4, 2.6, 1.7, 0, 33, [['bowl', 90], G]],
  [['Spinach (cooked)', 'Ispanak (pişmiş)', 'Espinacas (cocidas)', 'Spinat (gegart)'], 'veg', 23, 3, 3.8, 0.3, 2.4, 0.4, 0, 70, [['bowl', 180], G]],
  [['Eggplant', 'Patlıcan', 'Berenjena', 'Aubergine'], 'veg', 25, 1, 5.9, 0.2, 3, 3.5, 0, 2, [['piece_m', 250], G]],
  [['Zucchini', 'Kabak', 'Calabacín', 'Zucchini'], 'veg', 17, 1.2, 3.1, 0.3, 1, 2.5, 0.1, 8, [['piece_m', 200], G]],
  [['Onion', 'Soğan', 'Cebolla', 'Zwiebel'], 'veg', 40, 1.1, 9.3, 0.1, 1.7, 4.2, 0, 4, [['piece_m', 110], G]],
  [['Shepherd’s salad (çoban salata)', 'Çoban salata', 'Ensalada de pastor (çoban)', 'Hirtensalat (Çoban)'], 'veg', 70, 1, 4.5, 5.5, 1.3, 2.8, 0.8, 160, [['portion', 200], G]],
  [['Mixed green salad (dressed)', 'Mevsim salata (soslu)', 'Ensalada verde mixta (aliñada)', 'Gemischter grüner Salat (mit Dressing)'], 'veg', 85, 1.2, 4, 7, 1.6, 2, 1, 180, [['portion', 200], G]],

  // ---- Fruit ----
  [['Apple', 'Elma', 'Manzana', 'Apfel'], 'fruit', 52, 0.3, 13.8, 0.2, 2.4, 10.4, 0, 1, [['piece_m', 180], ['piece_s', 130], G]],
  [['Banana', 'Muz', 'Plátano', 'Banane'], 'fruit', 89, 1.1, 22.8, 0.3, 2.6, 12.2, 0.1, 1, [['piece_m', 118], ['piece_l', 136], G]],
  [['Orange', 'Portakal', 'Naranja', 'Orange'], 'fruit', 47, 0.9, 11.8, 0.1, 2.4, 9.4, 0, 0, [['piece_m', 130], G]],
  [['Mandarin', 'Mandalina', 'Mandarina', 'Mandarine'], 'fruit', 53, 0.8, 13.3, 0.3, 1.8, 10.6, 0, 2, [['piece', 75], G]],
  [['Strawberries', 'Çilek', 'Fresas', 'Erdbeeren'], 'fruit', 32, 0.7, 7.7, 0.3, 2, 4.9, 0, 1, [['bowl', 150], ['n5', 60], G]],
  [['Grapes', 'Üzüm', 'Uvas', 'Weintrauben'], 'fruit', 69, 0.7, 18.1, 0.2, 0.9, 15.5, 0.1, 2, [['bowl', 150], ['bunch', 250], G]],
  [['Watermelon', 'Karpuz', 'Sandía', 'Wassermelone'], 'fruit', 30, 0.6, 7.6, 0.2, 0.4, 6.2, 0, 1, [['slice', 280], G]],
  [['Melon', 'Kavun', 'Melón', 'Honigmelone'], 'fruit', 34, 0.8, 8.2, 0.2, 0.9, 7.9, 0, 16, [['slice', 200], G]],
  [['Pear', 'Armut', 'Pera', 'Birne'], 'fruit', 57, 0.4, 15.2, 0.1, 3.1, 9.8, 0, 1, [['piece_m', 178], G]],
  [['Peach', 'Şeftali', 'Melocotón', 'Pfirsich'], 'fruit', 39, 0.9, 9.5, 0.3, 1.5, 8.4, 0, 0, [['piece_m', 150], G]],
  [['Cherries', 'Kiraz', 'Cerezas', 'Kirschen'], 'fruit', 63, 1.1, 16, 0.2, 2.1, 12.8, 0, 0, [['bowl', 140], G]],
  [['Apricot', 'Kayısı', 'Albaricoque', 'Aprikose'], 'fruit', 48, 1.4, 11.1, 0.4, 2, 9.2, 0, 1, [['piece', 35], G]],
  [['Dried apricots', 'Kuru kayısı', 'Orejones', 'Getrocknete Aprikosen'], 'fruit', 241, 3.4, 62.6, 0.5, 7.3, 53.4, 0, 10, [['piece', 8], ['n5', 40], G]],
  [['Dried figs', 'Kuru incir', 'Higos secos', 'Getrocknete Feigen'], 'fruit', 249, 3.3, 63.9, 0.9, 9.8, 47.9, 0.1, 10, [['piece', 20], G]],
  [['Dates', 'Hurma', 'Dátiles', 'Datteln'], 'fruit', 282, 2.5, 75, 0.4, 8, 63.4, 0, 2, [['piece', 8], G]],
  [['Avocado', 'Avokado', 'Aguacate', 'Avocado'], 'fruit', 160, 2, 8.5, 14.7, 6.7, 0.7, 2.1, 7, [['half', 100], ['piece', 200], G]],
  [['Pomegranate', 'Nar', 'Granada', 'Granatapfel'], 'fruit', 83, 1.7, 18.7, 1.2, 4, 13.7, 0.1, 3, [['piece', 280], G]],
  [['Kiwi', 'Kivi', 'Kiwi', 'Kiwi'], 'fruit', 61, 1.1, 14.7, 0.5, 3, 9, 0, 3, [['piece', 75], G]],

  // ---- Dairy ----
  [['Milk (whole)', 'Süt (tam yağlı)', 'Leche (entera)', 'Milch (Vollmilch)'], 'dairy', 61, 3.2, 4.8, 3.3, 0, 5.1, 1.9, 43, [['cup', 200, '200 ml'], ['coffee_cup', 100], G]],
  [['Milk (semi-skimmed)', 'Süt (yarım yağlı)', 'Leche (semidesnatada)', 'Milch (fettarm)'], 'dairy', 46, 3.3, 4.8, 1.5, 0, 4.8, 1, 44, [['cup', 200, '200 ml'], G]],
  [['Yogurt (whole milk)', 'Yoğurt (tam yağlı)', 'Yogur (entero)', 'Joghurt (vollfett)'], 'dairy', 61, 3.5, 4.7, 3.3, 0, 4.7, 2.1, 46, [['bowl', 200], ['tbsp', 20], G]],
  [['Yogurt (low-fat)', 'Yoğurt (light)', 'Yogur (desnatado)', 'Joghurt (fettarm)'], 'dairy', 42, 4, 5, 0.8, 0, 5, 0.5, 50, [['bowl', 200], G]],
  [['Strained yogurt (Greek-style)', 'Süzme yoğurt', 'Yogur colado (tipo griego)', 'Abgetropfter Joghurt (griechische Art)'], 'dairy', 97, 9, 3.9, 5, 0, 3.6, 3.2, 35, [['bowl', 150], G]],
  [['Ayran (yogurt drink)', 'Ayran', 'Ayran (bebida de yogur)', 'Ayran (Joghurtgetränk)'], 'dairy', 36, 1.7, 2.4, 2, 0, 2.4, 1.3, 330, [['cup', 200, '200 ml'], ['can', 300, '300 ml'], G]],
  [['Kefir', 'Kefir', 'Kéfir', 'Kefir'], 'dairy', 52, 3.4, 4.5, 2, 0, 4.5, 1.2, 40, [['cup', 200], G]],

  // ---- Soups & legumes ----
  [['Red lentil soup', 'Mercimek çorbası', 'Sopa de lentejas rojas', 'Rote Linsensuppe'], 'soup', 66, 3.6, 9.5, 1.6, 2.3, 1, 0.3, 300, [['bowl', 250], G]],
  [['Ezogelin soup (lentil & bulgur)', 'Ezogelin çorbası', 'Sopa ezogelin (lentejas y bulgur)', 'Ezogelin-Suppe (Linsen & Bulgur)'], 'soup', 70, 3.3, 10.5, 1.8, 2.3, 1, 0.4, 310, [['bowl', 250], G]],
  [['Tomato soup', 'Domates çorbası', 'Sopa de tomate', 'Tomatensuppe'], 'soup', 50, 1.3, 6.5, 2.2, 1, 3.5, 0.9, 330, [['bowl', 250], G]],
  [['Chicken soup', 'Tavuk suyu çorba', 'Sopa de pollo', 'Hühnersuppe'], 'soup', 45, 3, 5, 1.4, 0.3, 0.4, 0.4, 340, [['bowl', 250], G]],
  [['Yayla soup (yogurt & rice)', 'Yayla çorbası', 'Sopa yayla (yogur y arroz)', 'Yayla-Suppe (Joghurt & Reis)'], 'soup', 62, 2.4, 7.8, 2.4, 0.2, 1.5, 1.3, 290, [['bowl', 250], G]],
  [['White bean stew', 'Kuru fasulye (yemeği)', 'Guiso de alubias blancas', 'Weißer Bohneneintopf'], 'soup', 115, 6, 15, 3.5, 5.5, 1.5, 0.8, 330, [['portion', 250], G]],
  [['Chickpeas (boiled)', 'Nohut (haşlanmış)', 'Garbanzos (cocidos)', 'Kichererbsen (gekocht)'], 'soup', 164, 8.9, 27.4, 2.6, 7.6, 4.8, 0.3, 7, [['bowl', 160], G]],
  [['Hummus', 'Humus', 'Hummus', 'Hummus'], 'soup', 166, 7.9, 14.3, 9.6, 6, 0.3, 1.4, 379, [['tbsp', 15], ['portion', 100], G]],
  [['Lentil patties (mercimek köftesi)', 'Mercimek köftesi', 'Croquetas de lentejas (mercimek köftesi)', 'Linsenbällchen (Mercimek Köftesi)'], 'soup', 165, 5.5, 26, 4.5, 4.5, 1.5, 0.6, 350, [['piece', 30], G]],

  // ---- Main dishes ----
  [['Karnıyarık (stuffed eggplant)', 'Karnıyarık', 'Karnıyarık (berenjena rellena)', 'Karnıyarık (gefüllte Aubergine)'], 'mains', 135, 5, 8, 9.5, 3, 4, 2.6, 330, [['piece', 250], G]],
  [['İmam bayıldı (olive-oil eggplant)', 'İmam bayıldı', 'İmam bayıldı (berenjena en aceite de oliva)', 'İmam Bayıldı (Aubergine in Olivenöl)'], 'mains', 120, 1.5, 9, 9, 3.4, 5, 1.3, 260, [['portion', 250], G]],
  [['Green beans in olive oil', 'Taze fasulye (zeytinyağlı)', 'Judías verdes en aceite de oliva', 'Grüne Bohnen in Olivenöl'], 'mains', 75, 1.8, 7.5, 4.6, 3, 3, 0.7, 250, [['portion', 200], G]],
  [['Stuffed vine leaves (sarma)', 'Yaprak sarma (zeytinyağlı)', 'Hojas de parra rellenas (sarma)', 'Gefüllte Weinblätter (Sarma)'], 'mains', 160, 2.5, 22, 7, 2.5, 3, 1, 450, [['piece', 25], ['n6', 150], G]],
  [['Stuffed peppers with meat', 'Dolma biber (etli)', 'Pimientos rellenos de carne', 'Gefüllte Paprika mit Fleisch'], 'mains', 140, 7, 12, 7, 1.6, 2.5, 2.8, 380, [['piece', 120], G]],
  [['Mantı (Turkish dumplings)', 'Mantı', 'Mantı (raviolis turcos)', 'Mantı (türkische Teigtaschen)'], 'mains', 180, 8, 22, 6.5, 1.2, 1.8, 3.2, 320, [['portion', 250], G]],
  [['Lahmacun (thin meat flatbread)', 'Lahmacun', 'Lahmacun (pan fino con carne)', 'Lahmacun (dünnes Fladenbrot mit Fleisch)'], 'mains', 235, 10, 33, 7, 2.3, 2.5, 2.5, 520, [['piece', 130], G]],
  [['Pide with minced meat', 'Pide (kıymalı)', 'Pide de carne picada', 'Pide mit Hackfleisch'], 'mains', 245, 11, 30, 9, 1.6, 2, 3.8, 540, [['piece', 300], ['slice', 75], G]],
  [['İskender kebab', 'İskender kebap', 'Kebab İskender', 'İskender-Kebab'], 'mains', 210, 12, 14, 12, 0.7, 2.5, 6, 560, [['portion', 400], G]],
  [['Hünkar beğendi (lamb on eggplant purée)', 'Hünkar beğendi', 'Hünkar beğendi (cordero sobre puré de berenjena)', 'Hünkar Beğendi (Lamm auf Auberginenpüree)'], 'mains', 160, 9, 7, 10.5, 1.6, 2.5, 5.5, 360, [['portion', 300], G]],
  [['Moussaka', 'Musakka', 'Musaka', 'Moussaka'], 'mains', 130, 6.5, 6.5, 8.8, 2.4, 3.6, 3, 300, [['portion', 250], G]],
  [['Chicken sauté', 'Tavuk sote', 'Salteado de pollo', 'Hähnchenpfanne'], 'mains', 125, 15, 4, 5.5, 1, 2.5, 1.2, 320, [['portion', 250], G]],
  [['Dry köfte (fried meatballs)', 'Kuru köfte', 'Albóndigas fritas (kuru köfte)', 'Gebratene Frikadellen (Kuru Köfte)'], 'mains', 260, 17, 9, 17, 0.5, 1, 6.6, 500, [['piece', 35], G]],
  [['Pizza (mixed toppings)', 'Pizza (karışık)', 'Pizza (variada)', 'Pizza (gemischt)'], 'mains', 266, 11, 33, 10, 2.3, 3.6, 4.5, 598, [['slice', 107], ['whole_small', 400], G]],
  [['Hamburger', 'Hamburger', 'Hamburguesa', 'Hamburger'], 'mains', 254, 13, 24, 11.5, 1.4, 5, 4.3, 430, [['piece', 220], G]],
  [['Cheese toastie', 'Tost (kaşarlı)', 'Sándwich tostado de queso', 'Käsetoast'], 'mains', 310, 13, 33, 14, 1.8, 3, 7.5, 650, [['piece', 130], G]],
  [['Chicken wrap (dürüm)', 'Dürüm (tavuk)', 'Wrap de pollo (dürüm)', 'Hähnchen-Wrap (Dürüm)'], 'mains', 215, 13, 22, 8.3, 1.5, 1.8, 2, 520, [['piece', 300], G]],
  [['Çiğ köfte (spicy bulgur wrap)', 'Çiğ köfte', 'Çiğ köfte (bulgur picante)', 'Çiğ Köfte (scharfe Bulgurbällchen)'], 'mains', 165, 4, 30, 3, 5, 2, 0.4, 420, [['wrap', 220], ['portion', 150], G]],

  [['Artichokes in olive oil', 'Enginar (zeytinyağlı)', 'Alcachofas en aceite de oliva', 'Artischocken in Olivenöl'], 'mains', 90, 2.5, 9, 5.2, 4.5, 2.5, 0.8, 260, [['piece', 120], ['portion', 200], G]],
  [['Beef sauté (et sote)', 'Et sote', 'Salteado de ternera (et sote)', 'Rindfleischpfanne (Et Sote)'], 'mains', 150, 16, 4, 7.8, 1, 2.5, 3, 330, [['portion', 250], G]],
  [['İçli köfte (stuffed bulgur croquettes)', 'İçli köfte', 'İçli köfte (croquetas rellenas de bulgur)', 'İçli Köfte (gefüllte Bulgurbällchen)'], 'mains', 260, 10, 25, 13.5, 3, 1, 4, 400, [['piece', 70], G]],
  [['İzmir köfte (meatballs with potatoes in tomato sauce)', 'İzmir köfte', 'İzmir köfte (albóndigas con patatas en salsa de tomate)', 'İzmir Köfte (Frikadellen mit Kartoffeln in Tomatensoße)'], 'mains', 135, 8, 9, 7.5, 1.3, 2.5, 2.8, 350, [['portion', 300], G]],
  [['Zucchini fritters (mücver)', 'Mücver', 'Buñuelos de calabacín (mücver)', 'Zucchinipuffer (Mücver)'], 'mains', 190, 6, 12, 13, 1.5, 2.5, 3, 300, [['piece', 50], ['portion', 150], G]],
  [['Kısır (bulgur salad)', 'Kısır', 'Kısır (ensalada de bulgur)', 'Kısır (Bulgursalat)'], 'veg', 165, 3.8, 24, 6, 4.5, 2.5, 0.9, 380, [['portion', 150], ['tbsp', 20], G]],
  [['Aşure (Noah’s pudding)', 'Aşure', 'Aşure (pudín de Noé)', 'Aşure (Noahs Pudding)'], 'sweets', 140, 3, 28, 2.5, 2.5, 16, 0.4, 20, [['bowl', 200], G]],

  // ---- Nuts & seeds ----
  [['Almonds', 'Badem', 'Almendras', 'Mandeln'], 'nuts', 579, 21.2, 21.6, 49.9, 12.5, 4.4, 3.8, 1, [['n10', 12], ['handful', 28], G]],
  [['Walnuts', 'Ceviz', 'Nueces', 'Walnüsse'], 'nuts', 654, 15.2, 13.7, 65.2, 6.7, 2.6, 6.1, 2, [['kernel', 4], ['handful', 28], G]],
  [['Hazelnuts', 'Fındık', 'Avellanas', 'Haselnüsse'], 'nuts', 628, 15, 16.7, 60.8, 9.7, 4.3, 4.5, 0, [['n10', 14], ['handful', 28], G]],
  [['Pistachios', 'Antep fıstığı', 'Pistachos', 'Pistazien'], 'nuts', 562, 20.2, 27.2, 45.3, 10.6, 7.7, 5.9, 1, [['handful', 28], G]],
  [['Cashews', 'Kaju', 'Anacardos', 'Cashewkerne'], 'nuts', 553, 18.2, 30.2, 43.9, 3.3, 5.9, 7.8, 12, [['handful', 28], G]],
  [['Sunflower seeds (shelled)', 'Ay çekirdeği (iç)', 'Pipas de girasol (peladas)', 'Sonnenblumenkerne (geschält)'], 'nuts', 584, 20.8, 20, 51.5, 8.6, 2.6, 4.5, 9, [['handful', 28], G]],
  [['Roasted chickpeas (leblebi)', 'Leblebi', 'Garbanzos tostados (leblebi)', 'Geröstete Kichererbsen (Leblebi)'], 'nuts', 370, 22, 58, 5, 15, 5, 0.6, 20, [['handful', 30], G]],

  // ---- Sweets & snacks ----
  [['Baklava', 'Baklava', 'Baklava', 'Baklava'], 'sweets', 428, 6.7, 37.6, 29, 2.5, 22, 9, 260, [['slice', 40], ['n3slices', 120], G]],
  [['Rice pudding (sütlaç)', 'Sütlaç', 'Arroz con leche (sütlaç)', 'Milchreis (Sütlaç)'], 'sweets', 130, 3.5, 22, 3, 0.1, 15, 1.9, 55, [['bowl', 200], G]],
  [['Künefe (cheese pastry dessert)', 'Künefe', 'Künefe (postre de queso)', 'Künefe (Käse-Dessert)'], 'sweets', 340, 7, 40, 17, 0.6, 25, 9, 180, [['portion', 180], G]],
  [['Kazandibi (caramelized milk pudding)', 'Kazandibi', 'Kazandibi (pudín de leche caramelizado)', 'Kazandibi (karamellisierter Milchpudding)'], 'sweets', 150, 3.8, 24, 4, 0.2, 18, 2.5, 60, [['portion', 150], G]],
  [['Turkish delight (lokum)', 'Lokum', 'Delicia turca (lokum)', 'Türkischer Honig (Lokum)'], 'sweets', 380, 0.2, 94, 0.2, 0.1, 75, 0, 20, [['piece', 12], G]],
  [['Tahini halva', 'Helva (tahin)', 'Halva de tahini', 'Tahin-Halva'], 'sweets', 520, 12, 53, 29, 4, 45, 5, 60, [['slice', 40], G]],
  [['Milk chocolate', 'Sütlü çikolata', 'Chocolate con leche', 'Vollmilchschokolade'], 'sweets', 535, 7.7, 59.4, 29.7, 3.4, 51.5, 18.5, 79, [['square', 5], ['bar', 80, '80 g'], G]],
  [['Dark chocolate (70%)', 'Bitter çikolata (%70)', 'Chocolate negro (70 %)', 'Zartbitterschokolade (70 %)'], 'sweets', 598, 7.8, 45.9, 42.6, 10.9, 24, 24.5, 20, [['square', 5], G]],
  [['Vanilla ice cream', 'Dondurma (vanilyalı)', 'Helado de vainilla', 'Vanilleeis'], 'sweets', 207, 3.5, 23.6, 11, 0.7, 21.2, 6.8, 80, [['ice_scoop', 66], G]],
  [['Plain cake', 'Kek (sade)', 'Bizcocho', 'Rührkuchen'], 'sweets', 377, 5.5, 52, 16.5, 1, 30, 4.5, 330, [['slice', 60], G]],
  [['Plain biscuits', 'Bisküvi (sade)', 'Galletas', 'Kekse'], 'sweets', 435, 7, 72, 13, 2.5, 22, 6, 380, [['piece', 8], ['n5', 40], G]],
  [['Potato chips', 'Cips (patates)', 'Patatas chips', 'Kartoffelchips'], 'sweets', 536, 7, 53, 34.6, 4.4, 0.3, 3.1, 525, [['pack_s', 30], ['pack_l', 150], G]],
  [['Popcorn', 'Patlamış mısır', 'Palomitas', 'Popcorn'], 'sweets', 387, 13, 78, 4.5, 15, 0.9, 0.6, 8, [['bowl', 25], G]],
  [['Rice cake', 'Pirinç patlağı', 'Tortita de arroz', 'Reiswaffel'], 'sweets', 387, 8.2, 81.5, 2.8, 4.2, 0.9, 0.6, 29, [['piece', 9], G]],

  // ---- Drinks ----
  [['Tea (unsweetened)', 'Çay (şekersiz)', 'Té (sin azúcar)', 'Tee (ungesüßt)'], 'drinks', 1, 0, 0.3, 0, 0, 0, 0, 3, [['tea_glass', 100], ['mug', 250], G]],
  [['Turkish coffee (unsweetened)', 'Türk kahvesi (şekersiz)', 'Café turco (sin azúcar)', 'Türkischer Kaffee (ungesüßt)'], 'drinks', 2, 0.1, 0.3, 0, 0, 0, 0, 2, [['coffee_cup', 70], G]],
  [['Filter coffee', 'Filtre kahve', 'Café de filtro', 'Filterkaffee'], 'drinks', 2, 0.3, 0, 0, 0, 0, 0, 2, [['mug', 240], G]],
  [['Latte', 'Latte', 'Café con leche (latte)', 'Latte'], 'drinks', 56, 3.4, 5, 2.4, 0, 5, 1.4, 45, [['drink_m', 350], G]],
  [['Cola', 'Kola', 'Refresco de cola', 'Cola'], 'drinks', 42, 0, 10.6, 0, 0, 10.6, 0, 4, [['can', 330, '330 ml'], ['cup', 200], G]],
  [['Cola (sugar-free)', 'Kola (şekersiz)', 'Refresco de cola (sin azúcar)', 'Cola (zuckerfrei)'], 'drinks', 0.4, 0, 0, 0, 0, 0, 0, 10, [['can', 330, '330 ml'], G]],
  [['Orange juice', 'Portakal suyu', 'Zumo de naranja', 'Orangensaft'], 'drinks', 45, 0.7, 10.4, 0.2, 0.2, 8.4, 0, 1, [['cup', 200], G]],
  [['Şalgam (fermented turnip juice)', 'Şalgam suyu', 'Şalgam (zumo de nabo fermentado)', 'Şalgam (fermentierter Rübensaft)'], 'drinks', 8, 0.3, 1.5, 0, 0.3, 0.5, 0, 650, [['cup', 200], G]],
  [['Sparkling mineral water', 'Maden suyu', 'Agua mineral con gas', 'Mineralwasser mit Kohlensäure'], 'drinks', 0, 0, 0, 0, 0, 0, 0, 40, [['bottle', 200, '200 ml'], G]],
  [['Beer', 'Bira', 'Cerveza', 'Bier'], 'drinks', 43, 0.5, 3.6, 0, 0, 0, 0, 4, [['can', 500, '500 ml'], ['bottle', 330, '330 ml'], G]],
  [['Red wine', 'Şarap (kırmızı)', 'Vino tinto', 'Rotwein'], 'drinks', 85, 0.1, 2.6, 0, 0, 0.6, 0, 4, [['wine_glass', 150], G]],
  [['Rakı (anise spirit)', 'Rakı', 'Rakı (aguardiente de anís)', 'Rakı (Anisschnaps)'], 'drinks', 280, 0, 0, 0, 0, 0, 0, 0, [['shot_single', 35, '35 ml'], ['shot_double', 70, '70 ml'], G]],
  [['Whey protein powder', 'Protein tozu (whey)', 'Proteína de suero en polvo', 'Molkenprotein-Pulver'], 'drinks', 400, 78, 8, 6, 0, 4, 3, 200, [['scoop', 30], G]],

  // ---- Oils, sauces & sugar ----
  [['Olive oil', 'Zeytinyağı', 'Aceite de oliva', 'Olivenöl'], 'fats', 884, 0, 0, 100, 0, 0, 13.8, 2, [['tsp', 5], ['tbsp', 13.5], G]],
  [['Sunflower oil', 'Ayçiçek yağı', 'Aceite de girasol', 'Sonnenblumenöl'], 'fats', 884, 0, 0, 100, 0, 0, 10.3, 0, [['tbsp', 13.6], G]],
  [['Mayonnaise', 'Mayonez', 'Mayonesa', 'Mayonnaise'], 'fats', 680, 1, 0.6, 75, 0, 0.6, 11.7, 635, [['tbsp', 14], G]],
  [['Ketchup', 'Ketçap', 'Kétchup', 'Ketchup'], 'fats', 112, 1.7, 25.8, 0.1, 0.3, 21, 0, 907, [['tbsp', 17], G]],
  [['Sugar', 'Şeker', 'Azúcar', 'Zucker'], 'fats', 387, 0, 100, 0, 0, 100, 0, 1, [['tsp', 4], ['cube', 3], G]],
];

const LANG_INDEX: Record<Lang, number> = { en: 0, tr: 1, es: 2, de: 3 };

function slug(s: string): string {
  return s
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i').replace(/ğ/g, 'g').replace(/ü/g, 'u')
    .replace(/ş/g, 's').replace(/ö/g, 'o').replace(/ç/g, 'c')
    .replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

/** Language-independent records. IDs come from the Turkish name so earlier diary entries keep resolving. */
const RECORDS = ROWS.map(([names, category, kcal, p, c, f, fiber, sugar, sat, sodium, servings]) => ({
  id: 'b-' + slug(names[1]),
  names,
  category,
  per100: { calories: kcal, protein: p, carbs: c, fat: f, fiber, sugar, sat_fat: sat, sodium },
  servings,
}));

export const BUILTIN_IDS = new Set(RECORDS.map((r) => r.id));

export function servingLabel(unit: string, note?: string): string {
  const base = t(('unit.' + unit) as TKey);
  return note ? `${base} (${note})` : base;
}

const cache = new Map<Lang, Food[]>();

/** Built-in foods localized for the current UI language (memoized per language). */
export function builtinFoods(): Food[] {
  const lang = getLang();
  const hit = cache.get(lang);
  if (hit) return hit;
  const i = LANG_INDEX[lang];
  const list: Food[] = RECORDS.map((r) => ({
    id: r.id,
    name: r.names[i],
    category: r.category,
    source: 'builtin',
    per100: { ...r.per100 },
    servings: r.servings.map(([unit, grams, note]): Serving => ({ label: servingLabel(unit, note), grams, unit })),
  }));
  cache.set(lang, list);
  return list;
}

export function builtinFood(id: string): Food | undefined {
  return builtinFoods().find((f) => f.id === id);
}

/** All language names for a built-in food (used so search works in any language). */
export function builtinSearchText(id: string): string {
  return RECORDS.find((r) => r.id === id)?.names.join(' ') ?? '';
}

export const FOOD_CATEGORY_KEYS = Array.from(new Set(RECORDS.map((r) => r.category)));

export function categoryLabel(key: string): string {
  return t(('cat.' + key) as TKey);
}
