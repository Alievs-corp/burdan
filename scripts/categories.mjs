// The 50 categories of the site, each with three subcategories. Used by gen-seed.mjs.
// slug | az | ru | en | icon | subcategories: az / ru / en; …
// The order is the order on the site. Never reorder the first ten: the sample ads point to them by number.
const TABLE = `
neqliyyat | Nəqliyyat | Транспорт | Vehicles | car | Minik avtomobilləri / Легковые автомобили / Cars; Motosiklet və skuterlər / Мотоциклы и скутеры / Motorcycles & scooters; Yük maşınları və avtobuslar / Грузовики и автобусы / Trucks & buses
dasinmaz-emlak | Daşınmaz əmlak | Недвижимость | Property | building | Mənzillər / Квартиры / Apartments; Həyət və bağ evləri / Дома и дачи / Houses & villas; Torpaq və obyektlər / Участки и объекты / Land & commercial
telefonlar | Telefonlar | Телефоны | Phones | phoneDevice | Smartfonlar / Смартфоны / Smartphones; Düyməli telefonlar / Кнопочные телефоны / Feature phones; Telefon aksesuarları / Аксессуары для телефонов / Phone accessories
elektronika | Elektronika | Электроника | Electronics | laptop | Noutbuk və kompüterlər / Ноутбуки и компьютеры / Laptops & computers; Qulaqlıq və dinamiklər / Наушники и колонки / Headphones & speakers; Foto, video və dronlar / Фото, видео и дроны / Cameras & drones
ev-bag | Ev və bağ üçün | Для дома и сада | Home & garden | sofa | Mebel / Мебель / Furniture; Məişət texnikası / Бытовая техника / Home appliances; Bağ əşyaları / Товары для сада / Garden items
sexsi-esyalar | Şəxsi əşyalar | Личные вещи | Personal items | shirt | Geyim / Одежда / Clothing; Çantalar / Сумки / Bags; Qol saatları / Наручные часы / Watches
usaq-alemi | Uşaq aləmi | Детский мир | Kids | baby | Araba və avtooturacaqlar / Коляски и автокресла / Strollers & car seats; Uşaq mebeli / Детская мебель / Kids furniture; Uşaq geyimi / Детская одежда / Kids clothing
hobbi | Hobbi və asudə | Хобби и отдых | Hobbies & leisure | music | Musiqi alətləri / Музыкальные инструменты / Musical instruments; Oyun konsolları / Игровые приставки / Game consoles; Velosiped və turizm / Велосипеды и туризм / Bikes & camping
heyvanlar | Heyvanlar | Животные | Pets | paw | Pişiklər / Кошки / Cats; İtlər / Собаки / Dogs; Quşlar / Птицы / Birds
temir-tikinti | Təmir və tikinti | Ремонт и стройка | Tools & building | drill | Elektrik alətləri / Электроинструменты / Power tools; Əl alətləri / Ручные инструменты / Hand tools; Ölçü cihazları / Измерительные приборы / Measuring tools
avto-hisseler | Avto ehtiyat hissələri | Автозапчасти | Car parts | wrench | Şin və disklər / Шины и диски / Tyres & wheels; Mühərrik hissələri / Детали двигателя / Engine parts; Avto aksesuarlar / Автоаксессуары / Car accessories
kend-texnikasi | Kənd təsərrüfatı texnikası | Сельхозтехника | Farm machinery | truck | Traktorlar / Тракторы / Tractors; Kombaynlar / Комбайны / Harvesters; Qoşqu avadanlığı / Навесное оборудование / Attachments
xususi-texnika | Xüsusi texnika | Спецтехника | Heavy equipment | truck | Ekskavatorlar / Экскаваторы / Excavators; Forkliftlər / Погрузчики / Forklifts; Generatorlar / Генераторы / Generators
su-texnikasi | Qayıq və su texnikası | Лодки и водная техника | Boats & watercraft | boat | Qayıqlar / Лодки / Boats; Su skuterləri / Гидроциклы / Jet skis; Qayıq mühərrikləri / Лодочные моторы / Boat engines
idman | İdman avadanlığı | Спортивные товары | Sports equipment | dumbbell | Trenajorlar / Тренажёры / Gym machines; Top oyunları / Игры с мячом / Ball sports; Döyüş idmanı / Единоборства / Combat sports
ofis-mebeli | Ofis mebeli | Офисная мебель | Office furniture | chair | Ofis masaları / Офисные столы / Office desks; Ofis kresloları / Офисные кресла / Office chairs; Şkaf və rəflər / Шкафы и полки / Cabinets & shelves
metbex | Qab-qacaq və mətbəx | Посуда и кухня | Kitchenware | pot | Qazan və tavalar / Кастрюли и сковороды / Pots & pans; Süfrə dəstləri / Столовые сервизы / Tableware sets; Mətbəx ləvazimatları / Кухонные принадлежности / Kitchen utensils
isiqlandirma | İşıqlandırma | Освещение | Lighting | lamp | Çilçıraqlar / Люстры / Chandeliers; Masa lampaları / Настольные лампы / Table lamps; LED işıqlar / Светодиодный свет / LED lights
xalcalar | Xalça və kilimlər | Ковры и килимы | Carpets & rugs | rug | Əl toxuması xalçalar / Ковры ручной работы / Handmade carpets; Maşın xalçaları / Машинные ковры / Machine-made carpets; Kilim və palazlar / Килимы и паласы / Kilims & flatweaves
ev-tekstili | Ev tekstili | Домашний текстиль | Home textiles | bed | Yataq dəstləri / Постельное бельё / Bedding; Pərdələr / Шторы / Curtains; Dəsmal və süfrələr / Полотенца и скатерти / Towels & tablecloths
istilik-soyutma | İstilik və soyutma | Отопление и охлаждение | Heating & cooling | snowflake | Kondisionerlər / Кондиционеры / Air conditioners; Kombilər / Котлы / Boilers; Qızdırıcılar / Обогреватели / Heaters
santexnika | Santexnika | Сантехника | Plumbing | drop | Qarışdırıcılar / Смесители / Taps & mixers; Vanna və duş / Ванны и душ / Baths & showers; Boru və fitinqlər / Трубы и фитинги / Pipes & fittings
qapi-pencere | Qapı və pəncərələr | Двери и окна | Doors & windows | door | Daxili qapılar / Межкомнатные двери / Interior doors; Giriş qapıları / Входные двери / Entrance doors; Pəncərələr / Окна / Windows
tikinti-materiallari | Tikinti materialları | Стройматериалы | Building materials | bricks | Kərpic və bloklar / Кирпич и блоки / Bricks & blocks; Kafel və laminat / Плитка и ламинат / Tiles & laminate; Boya və laklar / Краски и лаки / Paints & varnishes
elektrik-mallari | Elektrik malları | Электротовары | Electrical supplies | plug | Kabellər / Кабели / Cables; Rozetka və açarlar / Розетки и выключатели / Sockets & switches; Elektrik lövhələri / Электрощиты / Electrical panels
tehlukesizlik | Təhlükəsizlik sistemləri | Системы безопасности | Security systems | shield | Müşahidə kameraları / Камеры наблюдения / Security cameras; Siqnalizasiya / Сигнализация / Alarms; Seyf və kilidlər / Сейфы и замки / Safes & locks
televizorlar | Televizor və proyektorlar | Телевизоры и проекторы | TVs & projectors | tv | Televizorlar / Телевизоры / TVs; Proyektorlar / Проекторы / Projectors; TV bokslar / ТВ-приставки / TV boxes
komputer-hisseleri | Kompüter hissələri | Комплектующие для ПК | Computer parts | chip | Videokartlar / Видеокарты / Graphics cards; Yaddaş və disklər / Память и диски / Memory & drives; Klaviatura və siçanlar / Клавиатуры и мыши / Keyboards & mice
sebeke | Şəbəkə avadanlığı | Сетевое оборудование | Networking | wifi | Routerlər / Роутеры / Routers; Modemlər / Модемы / Modems; Siqnal gücləndiricilər / Усилители сигнала / Signal boosters
printerler | Printer və skanerlər | Принтеры и сканеры | Printers & scanners | printer | Printerlər / Принтеры / Printers; Skanerlər / Сканеры / Scanners; Kartric və kağız / Картриджи и бумага / Cartridges & paper
video-oyunlar | Video oyunlar | Видеоигры | Video games | gamepad | Oyun diskləri / Игровые диски / Game discs; Oyun pultları / Геймпады / Controllers; VR eynəklər / VR-очки / VR headsets
ayaqqabilar | Ayaqqabılar | Обувь | Shoes | shoe | Qadın ayaqqabıları / Женская обувь / Women's shoes; Kişi ayaqqabıları / Мужская обувь / Men's shoes; Uşaq ayaqqabıları / Детская обувь / Kids shoes
zergerlik | Zərgərlik | Ювелирные изделия | Jewellery | gem | Üzüklər / Кольца / Rings; Boyunbağılar / Колье и цепочки / Necklaces; Sırğalar / Серьги / Earrings
kosmetika | Gözəllik və kosmetika | Красота и косметика | Beauty & cosmetics | sparkle | Makiyaj / Макияж / Make-up; Dəriyə qulluq / Уход за кожей / Skin care; Saça qulluq / Уход за волосами / Hair care
etirler | Ətirlər | Парфюмерия | Perfumes | bottle | Qadın ətirləri / Женские ароматы / Women's perfumes; Kişi ətirləri / Мужские ароматы / Men's perfumes; Uniseks ətirlər / Ароматы унисекс / Unisex perfumes
saglamliq | Sağlamlıq ləvazimatı | Товары для здоровья | Health products | heart | Masaj cihazları / Массажёры / Massagers; Təzyiqölçənlər / Тонометры / Blood pressure monitors; Ortopedik məhsullar / Ортопедические товары / Orthopaedic products
toy-merasim | Toy və mərasim | Свадьба и торжества | Weddings & events | star | Gəlinliklər / Свадебные платья / Wedding dresses; Mərasim bəzəkləri / Праздничный декор / Event decor; Xonçalar / Хончи / Khoncha trays
hediyyeler | Hədiyyə və suvenirlər | Подарки и сувениры | Gifts & souvenirs | gift | Suvenirlər / Сувениры / Souvenirs; Hədiyyə dəstləri / Подарочные наборы / Gift sets; Şarlar və açıqcalar / Шары и открытки / Balloons & cards
kitablar | Kitablar | Книги | Books | book | Bədii ədəbiyyat / Художественная литература / Fiction; Dərsliklər / Учебники / Textbooks; Uşaq kitabları / Детские книги / Children's books
defterxana | Dəftərxana | Канцтовары | Stationery | pencil | Dəftər və bloknotlar / Тетради и блокноты / Notebooks; Qələm və karandaşlar / Ручки и карандаши / Pens & pencils; Məktəb çantaları / Школьные рюкзаки / School bags
oyuncaqlar | Oyuncaqlar | Игрушки | Toys | puzzle | Konstruktorlar / Конструкторы / Building sets; Kukla və fiqurlar / Куклы и фигурки / Dolls & figures; Stolüstü oyunlar / Настольные игры / Board games
kolleksiya | Kolleksiya əşyaları | Коллекционирование | Collectibles | coin | Sikkə və əskinaslar / Монеты и банкноты / Coins & banknotes; Markalar / Марки / Stamps; Antik əşyalar / Антиквариат / Antiques
incesenet | İncəsənət | Искусство | Art | palette | Rəsm əsərləri / Картины / Paintings; Heykəllər / Скульптуры / Sculptures; Rəssam ləvazimatları / Товары для художников / Art supplies
el-isleri | Əl işləri | Рукоделие | Handicrafts | scissors | Toxunma işlər / Вязаные изделия / Knitted items; Keramika / Керамика / Ceramics; Tikiş ləvazimatları / Швейные принадлежности / Sewing supplies
baliqciliq | Balıqçılıq | Рыбалка | Fishing | fish | Tilovlar / Удочки / Fishing rods; Balıqçı aksesuarları / Рыболовные снасти / Fishing tackle; Balıqçı geyimi / Одежда для рыбалки / Fishing clothing
heyvan-mehsullari | Heyvanlar üçün məhsullar | Зоотовары | Pet supplies | paw | Yemlər / Корма / Pet food; Qəfəs və yuvalar / Клетки и домики / Cages & beds; Xalta və oyuncaqlar / Ошейники и игрушки / Collars & toys
mal-qara | Mal-qara və ev quşları | Скот и домашняя птица | Livestock & poultry | leaf | İribuynuzlu heyvanlar / Крупный рогатый скот / Cattle; Qoyun və keçilər / Овцы и козы / Sheep & goats; Toyuq və hinduşkalar / Куры и индейки / Chickens & turkeys
bitkiler | Bitki və güllər | Растения и цветы | Plants & flowers | leaf | Otaq bitkiləri / Комнатные растения / Indoor plants; Ağac tingləri / Саженцы / Tree saplings; Toxum və gübrələr / Семена и удобрения / Seeds & fertilisers
erzaq | Ərzaq məhsulları | Продукты питания | Food | basket | Bal və mürəbbələr / Мёд и варенье / Honey & jams; Quru meyvə və çərəzlər / Сухофрукты и орехи / Dried fruit & nuts; Süd məhsulları / Молочные продукты / Dairy products
biznes-avadanligi | Biznes avadanlığı | Оборудование для бизнеса | Business equipment | store | Mağaza avadanlığı / Торговое оборудование / Shop equipment; Restoran avadanlığı / Оборудование для ресторанов / Restaurant equipment; İstehsal avadanlığı / Производственное оборудование / Production equipment
`;

const MAP = { ə: "e", ş: "s", ç: "c", ğ: "g", ı: "i", ö: "o", ü: "u" };
const slugOf = (az) =>
  az
    .toLocaleLowerCase("az")
    .replace(/[əşçğıöü]/g, (c) => MAP[c])
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export const categories = TABLE.trim()
  .split("\n")
  .map((line, i) => {
    const [slug, nameAz, nameRu, nameEn, icon, subs] = line.split(" | ");
    return {
      id: i + 1,
      slug,
      nameAz,
      nameRu,
      nameEn,
      icon,
      sortOrder: i + 1,
      active: true,
      subs: subs.split("; ").map((s) => {
        const [az, ru, en] = s.split(" / ");
        return { slug: slugOf(az), nameAz: az, nameRu: ru, nameEn: en };
      }),
    };
  });

/** Sample ad (start of its title) → subcategory. Ads that fit none are left without one, as on the real site. */
export const SUB_OF = {
  "Hyundai Elantra": "minik-avtomobilleri",
  "Toyota Prius": "minik-avtomobilleri",
  "Mercedes-Benz": "minik-avtomobilleri",
  "Yamaha MT-07": "motosiklet-ve-skuterler",
  "Elektrik skuter": "motosiklet-ve-skuterler",
  "3 otaqlı": "menziller",
  "2 otaqlı": "menziller",
  "Bağ evi": "heyet-ve-bag-evleri",
  "Həyət evi": "heyet-ve-bag-evleri",
  "iPhone": "smartfonlar",
  "Samsung Galaxy": "smartfonlar",
  "Xiaomi": "smartfonlar",
  "Lenovo": "noutbuk-ve-komputerler",
  "Apple AirPods": "qulaqliq-ve-dinamikler",
  "JBL": "qulaqliq-ve-dinamikler",
  "Sony Alpha": "foto-video-ve-dronlar",
  "DJI Mavic": "foto-video-ve-dronlar",
  "Bosch paltaryuyan": "meiset-texnikasi",
  "Retro espresso": "meiset-texnikasi",
  "Sürüşən qapılı": "mebel",
  "Antik yemək masası": "mebel",
  "Antik taxta dolab": "mebel",
  "Əl işi dəri çanta": "cantalar",
  "Azərbaycan milli geyimi": "geyim",
  "Axşam donu": "geyim",
  "Kişi kostyumu": "geyim",
  "Seiko": "qol-saatlari",
  "Uşaq arabası": "araba-ve-avtooturacaqlar",
  "Avtomobil uşaq oturacağı": "araba-ve-avtooturacaqlar",
  "Taxta uşaq çarpayısı": "usaq-mebeli",
  "PlayStation": "oyun-konsollari",
  "Akustik gitara": "musiqi-aletleri",
  "Yamaha sintezator": "musiqi-aletleri",
  "Tar, usta": "musiqi-aletleri",
  "Dağ velosipedi": "velosiped-ve-turizm",
  "4 nəfərlik çadır": "velosiped-ve-turizm",
  "Britaniya": "pisikler",
  "Qızılı retriver": "itler",
  "Alman çoban": "itler",
  "Dalğavari": "quslar",
  "Makita": "elektrik-aletleri",
  "Akkumulyatorlu drel": "elektrik-aletleri",
  "Yüksək təzyiqli": "elektrik-aletleri",
  "Yaşıl şüalı": "olcu-cihazlari",
};
