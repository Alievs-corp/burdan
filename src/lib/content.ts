import seed from "./seed.json";

/*
 * Russian and English versions of the sample content (ads, sellers' notes, sample messages).
 * Texts are looked up by the original wording, so an ad that a visitor wrote or edited stays exactly as written.
 */

/** listing id → [title ru, title en, description ru, description en] */
export const ADS: Record<number, [string, string, string, string]> = {
  1048: ["Hyundai Elantra, 2021", "Hyundai Elantra, 2021", "Один владелец, не бита, не крашена. Есть сервисная книжка, масло всегда менялось вовремя. Камера заднего вида, подогрев сидений и Apple CarPlay работают. Можно проверить на любом сервисе.", "One owner, no accidents, original paint. Service book included, oil always changed on time. Rear camera, heated seats and Apple CarPlay all work. You can have it checked at any garage."],
  1047: ["3-комнатная в новостройке, с ремонтом, 96 м²", "3-room flat in a new building, renovated, 96 m²", "7 минут до метро, дом с газом и лифтом. Квартира полностью отремонтирована, кухонная мебель и кондиционеры остаются. Документы в порядке, напрямую от владельца.", "7 minutes from the metro, building with gas and a lift. Fully renovated; the kitchen units and air conditioners stay. Papers in order, directly from the owner."],
  1046: ["iPhone 13 Pro, 256 GB, графитовый", "iPhone 13 Pro, 256 GB, graphite", "Состояние батареи 91%. На экране нет царапин, всегда был с защитным стеклом. Отдаю с коробкой и кабелем, обмен не предлагать.", "Battery health 91%. No scratches on the screen, always used with a screen protector. Comes with box and cable, no swaps."],
  1045: ["Британский короткошёрстный котёнок", "British Shorthair kitten", "Привит, есть ветеринарный паспорт. Приучен к лотку, ласков с детьми. Отдаём в новый дом с кормом и игрушкой.", "Vaccinated, with a vet passport. Litter-trained and gentle with children. Goes to a new home with food and a toy."],
  1044: ["Ноутбук Lenovo ThinkPad, 16 GB / 512 GB", "Lenovo ThinkPad laptop, 16 GB / 512 GB", "Надёжный ноутбук для офиса и программирования. SSD-диск, клавиатура с подсветкой, батарея держит 5–6 часов. Зарядное устройство оригинальное.", "A reliable laptop for office work and programming. SSD, backlit keyboard, 5–6 hours of battery life. Original charger."],
  1043: ["Стиральная машина Bosch, 7 кг", "Bosch washing machine, 7 kg", "В рабочем состоянии, тихая, не протекает. Продаём, потому что купили новую. Могу помочь с доставкой по Гяндже.", "In working order, quiet, no leaks. Selling because we bought a new one. I can help with delivery within Ganja."],
  1042: ["Toyota Prius, 2012, гибрид", "Toyota Prius, 2012, hybrid", "Батарея проверена, расход 4,5 литра на 100 км. Салон чистый, кондиционер холодит. Шины заменены в этом году.", "Battery tested, uses 4.5 litres per 100 km. Clean interior, cold air conditioning. Tyres replaced this year."],
  1041: ["Samsung Galaxy S23 Ultra, 256 GB", "Samsung Galaxy S23 Ultra, 256 GB", "С пером, коробкой и адаптером. В ремонте не был. При встрече можно проверить все функции.", "With the pen, box and adapter. Never repaired. You can test every function when we meet."],
  1040: ["Кожаная сумка ручной работы", "Handmade leather bag", "Из натуральной кожи, сшита и украшена вручную. Длина плечевого ремня регулируется. Ни разу не использовалась, подойдёт и в подарок.", "Real leather, sewn and tooled by hand. Adjustable shoulder strap. Never used, also makes a good gift."],
  1039: ["Детская коляска (0–3 года)", "Pushchair (0–3 years)", "Складывается одной рукой, легко помещается в багажник. Чехлы выстираны, колёса в хорошем состоянии. Дождевик тоже отдаём.", "Folds with one hand and fits easily in a car boot. Covers washed, wheels in good condition. Rain cover included."],
  1038: ["Дача с участком 6 соток", "Summer house with 600 m² of land", "Огороженный двор, фруктовые деревья, своя скважина. Свет, газ и вода постоянно. До моря 10 минут, есть купчая.", "Fenced yard, fruit trees and its own well. Constant electricity, gas and water. 10 minutes from the sea, title deed available."],
  1037: ["PlayStation 5 с двумя джойстиками", "PlayStation 5 with two controllers", "Версия с дисководом, пломба на месте. Два джойстика и все кабели в комплекте. Мало использовалась, не греется и не шумит.", "Disc version, seal intact. Two controllers and all cables included. Lightly used, runs cool and quiet."],
  1036: ["Apple AirPods Pro", "Apple AirPods Pro", "Шумоподавление полностью работает, наушники почищены. Есть запасные силиконовые насадки и кабель для зарядки.", "Noise cancelling works fully, earbuds cleaned. Spare silicone tips and a charging cable included."],
  1035: ["Перфоратор Makita (3 Дж)", "Makita rotary hammer (3 J)", "Легко работает по бетону и кирпичу. Продаётся с кейсом, боковой ручкой и тремя бурами. Можно проверить при встрече.", "Handles concrete and brick with ease. Sold with case, side handle and three drill bits. You can test it when we meet."],
  1034: ["Мотоцикл Yamaha MT-07", "Yamaha MT-07 motorcycle", "Не падал, хранился в гараже. Цепь и тормозные колодки новые. Документы полностью в порядке.", "Never dropped, kept in a garage. New chain and brake pads. Papers fully in order."],
  1033: ["Щенок золотистого ретривера", "Golden Retriever puppy", "Привит, родителей можно посмотреть на месте. Очень ласковый и игривый, подойдёт семье с детьми.", "Vaccinated, and you can see both parents. Very affectionate and playful, a good fit for a family with children."],
  1032: ["Шкаф-купе с зеркалом", "Sliding-door wardrobe with mirror", "Ширина 2,4 метра, внутри полки и ящики. Продаём в связи с переездом. Разборка и вывоз за счёт покупателя.", "2.4 metres wide with shelves and drawers inside. Selling because we are moving. Buyer takes it apart and transports it."],
  1031: ["iPhone 12, 128 GB, синий", "iPhone 12, 128 GB, blue", "Батарея 84%. На корпусе мелкие следы использования, экран чистый. Face ID и камеры работают.", "Battery 84%. Small signs of use on the body, clean screen. Face ID and cameras work."],
  1030: ["Азербайджанский национальный костюм", "Azerbaijani national dress", "Для хна-яхды и выступлений на сцене. Надевали один раз, после химчистки. Головной платок в комплекте.", "For henna nights and stage performances. Worn once, dry-cleaned. Headscarf included."],
  1029: ["Hyundai Elantra N Line, синяя", "Hyundai Elantra N Line, blue", "Заводская краска, без аварий. Полная комплектация, LED-фары, люк. С серьёзным покупателем договоримся о цене.", "Factory paint, no accidents. Fully equipped, LED headlights, sunroof. Price can be discussed with a serious buyer."],
  1028: ["Акустическая гитара Walden + чехол", "Walden acoustic guitar + bag", "Идеальна для начинающих, звук мягкий и чистый. Струны недавно заменены. Чехол и каподастр в подарок.", "Ideal for beginners, with a soft, clear sound. Strings just replaced. Bag and capo included for free."],
  1027: ["Sony Alpha 7R IV + объектив Zeiss", "Sony Alpha 7R IV + Zeiss lens", "Небольшой пробег, матрица чистая. На объективе нет царапин и пыли. Две батареи и сумка в комплекте.", "Low shutter count, clean sensor. No scratches or dust in the lens. Two batteries and a bag included."],
  1026: ["2-комнатная квартира с видом на море", "2-room flat with a sea view", "Окна выходят на море, квартира светлая и тёплая. Газ, вода и свет постоянно. Мебель может остаться по договорённости.", "Windows face the sea; the flat is bright and warm. Constant gas, water and electricity. Furniture can stay by agreement."],
  1025: ["Деревянная детская кроватка + матрас", "Wooden cot + mattress", "Из прочного дерева, высота регулируется. Продаётся с ортопедическим матрасом. Отдаём в разобранном виде.", "Solid wood, adjustable height. Sold with an orthopaedic mattress. Handed over disassembled."],
  1024: ["Аккумуляторная дрель, набор", "Cordless drill set", "Две батареи, зарядное устройство и биты. Использовалась дома несколько раз. Хранится в коробке.", "Two batteries, charger and bits. Used at home a few times. Kept in its box."],
  1023: ["Автоматические часы Seiko, жёлтый циферблат", "Seiko automatic watch, yellow dial", "Коллекционные часы, механизм работает хорошо. Проверены часовщиком. Заметных царапин на стекле нет.", "A collector's watch with a movement that runs well. Checked by a watchmaker. No visible scratches on the glass."],
  1022: ["Ретро-кофемашина эспрессо", "Retro espresso machine", "Есть паровая трубка для кофе и напитков с молоком. Регулярно чистилась, накипи нет. Мерная ложка в комплекте.", "Steam wand for coffee and milk drinks. Cleaned regularly, no limescale. Measuring spoon included."],
  1021: ["Смартфон Xiaomi, в коробке", "Xiaomi smartphone, boxed", "Использовался как запасной телефон. Батарея держит день, камера и динамик работают. Есть коробка.", "Used as a spare phone. The battery lasts a day; camera and speaker work. Box included."],
  1020: ["Горный велосипед Cube (29\")", "Cube mountain bike (29\")", "Гидравлические тормоза, передний амортизатор, рама размера L. Весной прошёл полный сервис. Насос и замок в подарок.", "Hydraulic brakes, front suspension, size L frame. Fully serviced this spring. Pump and lock included for free."],
  1019: ["Электросамокат (25 км/ч)", "Electric scooter (25 km/h)", "На одном заряде проезжает около 25 км, складывается и помещается в лифт. Тормоза обновлены, зарядка оригинальная.", "Goes about 25 km on one charge, folds and fits in a lift. Brakes renewed, original charger."],
  1018: ["Волнистый попугай с клеткой", "Budgerigar with cage", "Здоровый и голосистый, привык к рукам. Отдаём с клеткой, кормом и поилкой.", "Healthy, chatty and hand-tame. Comes with its cage, food and water bowls."],
  1017: ["Портативная колонка JBL", "JBL portable speaker", "Звук мощный и чистый, батарея держит долго. Водостойкая. Кабель для зарядки есть.", "Loud, clear sound and long battery life. Water-resistant. Charging cable included."],
  1016: ["Вечернее платье, оливковое", "Evening dress, olive green", "Надевали один раз на помолвку, после химчистки. Ткань плотная и красиво сидит.", "Worn once for an engagement party, dry-cleaned. The fabric is heavy and hangs beautifully."],
  1015: ["Apple Watch со спортивным ремешком", "Apple Watch with sport band", "На экране нет царапин, батарея держит больше суток. Пульс и GPS работают. Зарядка в комплекте.", "No scratches on the screen, battery lasts over a day. Heart rate and GPS work. Charger included."],
  1014: ["Дом с двором в классическом стиле", "House with a courtyard, classic style", "Дом с высокими потолками и просторным залом. Подойдёт и как гостевой дом. Документы в порядке.", "A house with high ceilings and a spacious hall. Also suitable as a guest house. Papers in order."],
  1013: ["Синтезатор Yamaha (61 клавиша)", "Yamaha keyboard (61 keys)", "Все клавиши работают, есть подставка и адаптер. Удобен для детей, которые ходят в музыкальную школу.", "All keys work; stand and adapter included. Good for children at music school."],
  1012: ["Антикварный обеденный стол с 4 стульями", "Antique dining table with 4 chairs", "Старая работа мастера, очень прочный. Обивка стульев заменена. Вывоз организует покупатель.", "Old craftsman's work, very sturdy. Chairs reupholstered. Buyer arranges transport."],
  1011: ["Mercedes-Benz E-Class, 2014", "Mercedes-Benz E-Class, 2014", "Кожаный салон, панорамный люк. Обслуживался на официальном сервисе, вложений не требует. Посмотреть можно в Баку.", "Leather interior, panoramic roof. Maintained at the official dealer, needs no work. Can be viewed in Baku."],
  1010: ["Детское автокресло", "Child car seat", "Крепление ISOFIX, в авариях не было. Чехол снимается и стирается.", "ISOFIX mount, never in an accident. The cover comes off and can be washed."],
  1009: ["Лазерный нивелир с зелёным лучом", "Green-beam laser level", "Точный нивелир для плитки и гипсокартона. Отдаётся со штативом и сумкой.", "An accurate level for tiling and drywall. Comes with tripod and bag."],
  1008: ["Тар, работа мастера", "Tar (string instrument), made by a craftsman", "Из тутового дерева, звук глубокий и чистый. Подходит для музыкальной школы и выступлений. Есть футляр.", "Mulberry wood with a deep, clear sound. Suitable for music school and performances. Case included."],
  1007: ["Щенок немецкой овчарки", "German Shepherd puppy", "Все прививки сделаны, знает основные команды. Будет хорошим сторожем для частного дома.", "Fully vaccinated and knows the basic commands. Will make a good guard for a house with a yard."],
  1006: ["Мойка высокого давления (150 бар)", "Pressure washer (150 bar)", "Для мытья машины и двора. Есть шланг, пистолет и пенная насадка. В рабочем состоянии.", "For washing cars and yards. Hose, gun and foam nozzle included. In working order."],
  1005: ["Детский велосипед (5–8 лет)", "Children's bicycle (5–8 years)", "Боковые колёса снимаются. Тормоза и цепь в хорошем состоянии.", "Removable training wheels. Brakes and chain in good condition."],
  1004: ["Дрон DJI Mavic Air 2", "DJI Mavic Air 2 drone", "Три батареи и запасные лопасти. Не падал, камера и датчики полностью работают.", "Three batteries and spare propellers. Never crashed; camera and sensors work fully."],
  1003: ["Мужской костюм, тёмно-синий", "Men's suit, navy blue", "Двойка, надевали один раз. После химчистки, хранится в чехле.", "Two-piece, worn once. Dry-cleaned and kept in its cover."],
  1002: ["Палатка на 4 человека", "4-person tent", "Два входа и тент от дождя. Все колышки и дуги на месте.", "Two entrances and a rain fly. All pegs and poles included."],
  1001: ["Антикварный деревянный шкаф с зеркалом", "Antique wooden wardrobe with mirror", "Три дверцы, резной узор. Отреставрирован, дверцы открываются легко. Отлично подойдёт для дачи или декора.", "Three doors with carved ornament. Restored; the doors open smoothly. Great for a country house or as decor."],
};

/** Short texts of the sample data and common values sellers type: original → [ru, en] */
const PHRASES: Record<string, [string, string]> = {
  // districts
  "Nərimanov": ["Нариманов", "Narimanov"], "Yasamal": ["Ясамал", "Yasamal"], "Nəsimi": ["Насими", "Nasimi"], "Xətai": ["Хатаи", "Khatai"],
  "Binəqədi": ["Бинагади", "Binagadi"], "Səbail": ["Сабаил", "Sabail"], "Nizami": ["Низами", "Nizami"], "Mərdəkan": ["Мардакян", "Mardakan"],
  "Kəpəz": ["Кяпаз", "Kapaz"], "Mərkəz": ["Центр", "Centre"], "Bulvar": ["Бульвар", "Boulevard"], "Göygöl yolu": ["Гёйгёльская дорога", "Goygol road"],
  "9-cu mkr": ["9-й мкр", "9th microdistrict"], "12-ci mkr": ["12-й мкр", "12th microdistrict"],
  // attribute values
  "Qrafit": ["Графитовый", "Graphite"], "Qara": ["Чёрный", "Black"], "Ağ": ["Белый", "White"], "Göy": ["Синий", "Blue"], "Boz": ["Серый", "Grey"],
  "Metal": ["Металл", "Metal"], "Laminat": ["Ламинат", "Laminate"], "Qoz ağacı": ["Орех", "Walnut"], "Massiv ağac": ["Массив дерева", "Solid wood"],
  "Orta": ["Средний", "Medium"], "Əl işi": ["Ручная работа", "Handmade"], "Usta işi": ["Работа мастера", "Craftsman-made"], "Kempinq": ["Кемпинг", "Camping"],
  "Elektrik skuter": ["Электросамокат", "Electric scooter"], "Lazer nivelir": ["Лазерный нивелир", "Laser level"], "150 bar": ["150 бар", "150 bar"],
  "689 sm³": ["689 см³", "689 cc"], "2.0 L": ["2.0 л", "2.0 L"], "1.8 L": ["1.8 л", "1.8 L"], "1.6 L turbo": ["1.6 л турбо", "1.6 L turbo"],
  "Britaniya qısatüklü": ["Британская короткошёрстная", "British Shorthair"], "Qızılı retriver": ["Золотистый ретривер", "Golden Retriever"],
  "Dalğavari": ["Волнистый", "Budgerigar"], "Alman çoban iti": ["Немецкая овчарка", "German Shepherd"],
  "41 mm": ["41 мм", "41 mm"], "2 ay": ["2 месяца", "2 months"], "3 ay": ["3 месяца", "3 months"], "5 ay": ["5 месяцев", "5 months"], "8 ay": ["8 месяцев", "8 months"],
  "0–3 yaş": ["0–3 года", "0–3 years"], "0–4 yaş": ["0–4 года", "0–4 years"], "1–12 yaş": ["1–12 лет", "1–12 years"], "5–8 yaş": ["5–8 лет", "5–8 years"],
  // sellers' notes
  "Elektronika və avtomobil satıram. Hər əşyanı görüşdə yoxlaya bilərsiniz.": ["Продаю электронику и автомобили. Любую вещь можно проверить при встрече.", "I sell electronics and cars. You can check every item when we meet."],
  "Geyim və uşaq əşyaları — hamısı təmiz və səliqəli.": ["Одежда и детские вещи — всё чистое и аккуратное.", "Clothes and children's things, all clean and well kept."],
  "Usta alətləri və ev texnikası.": ["Инструменты и бытовая техника.", "Tools and home appliances."],
  "Daşınmaz əmlak üzrə birbaşa sahibindən elanlar.": ["Объявления о недвижимости напрямую от владельцев.", "Property ads directly from the owners."],
  "Musiqi alətləri və idman əşyaları.": ["Музыкальные инструменты и спортивные товары.", "Musical instruments and sports gear."],
  // sample conversations and report
  "Salam! iPhone hələ satışdadır?": ["Здравствуйте! iPhone ещё продаётся?", "Hi! Is the iPhone still for sale?"],
  "Salam, bəli. Nəsimidə görüşüb yoxlaya bilərsiniz.": ["Здравствуйте, да. Можем встретиться в Насими, и вы всё проверите.", "Hi, yes. We can meet in Nasimi and you can check it."],
  "Sabah saat 6-da uyğundur?": ["Завтра в 6 удобно?", "Does tomorrow at 6 work?"],
  "Salam, 650 manata razısınız?": ["Здравствуйте, за 650 манатов отдадите?", "Hi, would you take 650 manat?"],
  "Təsvirdəki məsafə şəkildəki modelə uyğun gəlmir.": ["Запас хода в описании не соответствует модели на фото.", "The range in the description does not match the model in the photo."],
};

const TEXTS = new Map<string, [string, string]>(Object.entries(PHRASES));
for (const l of seed.listings) {
  const a = ADS[l.id];
  if (!a) continue;
  TEXTS.set(l.title, [a[0], a[1]]);
  TEXTS.set(l.description, [a[2], a[3]]);
}

/** Sample text in the visitor's language; anything written by a visitor comes back unchanged. */
export function tr(text: string, locale: string): string {
  const t = locale === "az" ? undefined : TEXTS.get(text);
  return t ? t[locale === "ru" ? 0 : 1] : text;
}
/** The text in every language it exists in, so search works whatever language the visitor types. */
export const allTexts = (text: string) => [text, ...(TEXTS.get(text) ?? [])];
