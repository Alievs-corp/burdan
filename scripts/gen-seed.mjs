// Builds src/lib/seed.json (the starting catalogue). Run: node scripts/gen-seed.mjs
import fs from "node:fs";
import { createHash } from "node:crypto";

const credits = JSON.parse(fs.readFileSync(new URL("./photo-credits.json", import.meta.url), "utf8"));

const categories = [
  [1, "neqliyyat", "Nəqliyyat", "Транспорт", "Vehicles", "car"],
  [2, "dasinmaz-emlak", "Daşınmaz əmlak", "Недвижимость", "Property", "building"],
  [3, "telefonlar", "Telefonlar", "Телефоны", "Phones", "phoneDevice"],
  [4, "elektronika", "Elektronika", "Электроника", "Electronics", "laptop"],
  [5, "ev-bag", "Ev və bağ üçün", "Для дома и сада", "Home & garden", "sofa"],
  [6, "sexsi-esyalar", "Şəxsi əşyalar", "Личные вещи", "Personal items", "shirt"],
  [7, "usaq-alemi", "Uşaq aləmi", "Детский мир", "Kids", "baby"],
  [8, "hobbi", "Hobbi və asudə", "Хобби и отдых", "Hobbies & leisure", "music"],
  [9, "heyvanlar", "Heyvanlar", "Животные", "Pets", "paw"],
  [10, "temir-tikinti", "Təmir və tikinti", "Ремонт и стройка", "Tools & building", "drill"],
].map(([id, slug, nameAz, nameRu, nameEn, icon]) => ({ id, slug, nameAz, nameRu, nameEn, icon, sortOrder: id, active: true }));

// Only the salted PBKDF2 hash is kept here; the password itself is not in the repo.
const admin = { id: 1, name: "Admin", email: "admin@burdan.az", role: "ADMIN", city: null, phone: null, bio: null, joinedAt: "2026-12-23T10:00:00", enabled: true, pass: { hash: "7c9b562f2fcc9343a3406ccea7b4406d0935cc96f031fd7ee2a865c781f7e1ed", salt: "dc7891bcda42502fa227d96ba8de8013" } };

// Invented people. The 000 phone numbers do not belong to anyone.
const users = [
  [2, "Aysel Quliyeva", "aysel@burdan.example", "USER", "Bakı", "50 000 00 02", null, "2026-02-14"],
  [3, "Rəşad Həsənov", "rashad@burdan.example", "USER", "Bakı", "55 000 00 03", "Elektronika və avtomobil satıram. Hər əşyanı görüşdə yoxlaya bilərsiniz.", "2025-10-05"],
  [4, "Nigar Əliyeva", "nigar@burdan.example", "USER", "Bakı", "70 000 00 04", "Geyim və uşaq əşyaları — hamısı təmiz və səliqəli.", "2025-11-20"],
  [5, "Elvin Məmmədov", "elvin@burdan.example", "USER", "Gəncə", "51 000 00 05", "Usta alətləri və ev texnikası.", "2025-12-11"],
  [6, "Leyla İsmayılova", "leyla@burdan.example", "USER", "Sumqayıt", "77 000 00 06", null, "2026-01-08"],
  [7, "Orxan Babayev", "orxan@burdan.example", "USER", "Bakı", "99 000 00 07", "Daşınmaz əmlak üzrə birbaşa sahibindən elanlar.", "2026-03-02"],
  [8, "Tural Nəbiyev", "tural@burdan.example", "USER", "Gəncə", "50 000 00 08", "Musiqi alətləri və idman əşyaları.", "2026-04-17"],
].map(([id, name, email, role, city, phone, bio, joined]) => ({ id, name, email, role, city, phone: `+994 ${phone}`, bio, joinedAt: `${joined}T10:00:00`, enabled: true }));

const [N, L, G, F] = ["NEW", "LIKE_NEW", "GOOD", "FAIR"];
// category, seller, title, price, condition, city, district, photos, attrs, flags (v = VIP, n = negotiable, d = delivery), description
const items = [
  [1, 3, "Hyundai Elantra, 2021", 28500, L, "Bakı", "Nərimanov", ["hyundai-0", "hyundai-3"], { brand: "Hyundai", year: "2021", mileage: "46000", engine: "2.0 L", fuel: "Benzin", gearbox: "Avtomat" }, "vn", "Tək sahibdən, vuruğu və boyası yoxdur. Servis kitabçası var, bütün yağlar vaxtında dəyişilib. Arxa kamera, isidilən oturacaqlar və Apple CarPlay işləkdir. İstənilən servisdə yoxlatmaq olar."],
  [2, 7, "3 otaqlı yeni tikili, təmirli, 96 m²", 215000, null, "Bakı", "Yasamal", ["living-0", "kitchen-0", "bedroom-0"], { rooms: "3", area: "96", floor: "9 / 16", repair: "Var" }, "vn", "Metroya 7 dəqiqəlik məsafədə, qazlı və liftli bina. Mənzil tam təmirlidir, mətbəx mebeli və kondisionerlər qalır. Sənədləri qaydasındadır, birbaşa sahibindən."],
  [3, 3, "iPhone 13 Pro, 256 GB, qrafit", 1150, L, "Bakı", "Nəsimi", ["b-iphone-0"], { brand: "Apple", memory: "256 GB", color: "Qrafit" }, "vd", "Batareya sağlamlığı 91%. Ekranda cızıq yoxdur, həmişə qoruyucu şüşə ilə istifadə olunub. Qutusu və kabeli verilir, barter yoxdur."],
  [9, 6, "Britaniya qısatüklü pişik balası", 350, null, "Sumqayıt", "9-cu mkr", ["cat-0", "cat-2"], { breed: "Britaniya qısatüklü", age: "2 ay" }, "v", "Peyvəndləri edilib, baytar pasportu var. Qabına öyrəşib, uşaqlarla mehribandır. Yeni evinə yem və oyuncağı ilə verilir."],
  [4, 3, "Lenovo ThinkPad noutbuk, 16 GB / 512 GB", 890, G, "Bakı", "Xətai", ["laptop-0"], { brand: "Lenovo" }, "nd", "Ofis işi və proqramlaşdırma üçün etibarlı noutbuk. SSD disk, işıqlanan klaviatura, batareya 5–6 saat saxlayır. Şarj cihazı orijinaldır."],
  [5, 5, "Bosch paltaryuyan maşın, 7 kq", 420, G, "Gəncə", "Kəpəz", ["b-washer-2"], { material: "Metal" }, "nd", "İşlək vəziyyətdədir, səssizdir, su buraxmır. Yenisini aldığımız üçün satılır. Gəncə daxili çatdırmada kömək edə bilərəm."],
  [1, 3, "Toyota Prius, 2012, hibrid", 17900, G, "Bakı", "Binəqədi", ["prius-3", "prius-5"], { brand: "Toyota", year: "2012", mileage: "198000", engine: "1.8 L", fuel: "Hibrid", gearbox: "Variator" }, "n", "Batareyası yoxlanılıb, 100 km-ə 4,5 litr yanacaq sərf edir. Salonu təmizdir, kondisioner soyudur. Təkərlər bu il dəyişilib."],
  [3, 6, "Samsung Galaxy S23 Ultra, 256 GB", 1390, L, "Sumqayıt", "Mərkəz", ["samsung-3"], { brand: "Samsung", memory: "256 GB", color: "Qara" }, "d", "Qələmi, qutusu və adapteri ilə birlikdə. Təmirdə olmayıb. Görüşdə bütün funksiyaları yoxlaya bilərsiniz."],
  [6, 4, "Əl işi dəri çanta", 95, N, "Bakı", "Səbail", ["bag-0"], { brand: "Əl işi", size: "Orta" }, "d", "Təbii dəridən, əl ilə tikilib və naxışlanıb. Çiyin qayışının uzunluğu tənzimlənir. Heç istifadə olunmayıb, hədiyyə üçün də uyğundur."],
  [7, 4, "Uşaq arabası (0–3 yaş)", 180, L, "Bakı", "Nizami", ["s-stroller-0", "s-stroller-1"], { age: "0–3 yaş" }, "nd", "Bir əllə qatlanır, maşının yük yerinə rahat yerləşir. Üzlükləri yuyulub, təkərləri yaxşı vəziyyətdədir. Yağış örtüyü də verilir."],
  [2, 7, "Bağ evi, 6 sot torpaqla", 168000, null, "Bakı", "Mərdəkan", ["house-1", "house-2"], { rooms: "4", area: "140", floor: "2 / 2", repair: "Var" }, "n", "Hasarlı həyət, meyvə ağacları, öz su quyusu. İşıq, qaz və su daimidir. Dənizə 10 dəqiqəlik məsafədədir, çıxarışı var."],
  [8, 8, "PlayStation 5, iki pultla", 890, L, "Gəncə", "Nizami", ["s-ps5-0", "s-ps5-1", "s-ps5-2"], { brand: "Sony" }, "d", "Diskli versiyadır, plomb yerindədir. İki pult və bütün kabelləri verilir. Az istifadə olunub, qızmır və səs salmır."],
  [4, 3, "Apple AirPods Pro", 240, L, "Bakı", "Nəsimi", ["airpods-0", "airpods-1"], { brand: "Apple" }, "d", "Səs izolyasiyası tam işləkdir, qulaqlıqlar təmizlənib. Ehtiyat silikon başlıqları və şarj kabeli var."],
  [10, 5, "Makita perforator (3 J)", 165, G, "Gəncə", "Nizami", ["s-hammer-0", "s-hammer-1"], { brand: "Makita" }, "n", "Beton və kərpicdə rahat işləyir. Çantası, yan tutacağı və üç ədəd burğusu ilə satılır. Görüşdə yoxlamaq mümkündür."],
  [1, 8, "Yamaha MT-07 motosiklet", 11800, L, "Gəncə", "Kəpəz", ["moto-2"], { brand: "Yamaha", year: "2016", mileage: "21500", engine: "689 sm³", fuel: "Benzin", gearbox: "Mexaniki" }, "n", "Yıxılmayıb, qarajda saxlanılıb. Zənciri və əyləc bəndləri təzədir. Sənədləri tam qaydasındadır."],
  [9, 8, "Qızılı retriver balası", 600, null, "Gəncə", "Göygöl yolu", ["b-dog-0"], { breed: "Qızılı retriver", age: "3 ay" }, "n", "Peyvəndlidir, ata-anasını yerində görə bilərsiniz. Çox mehriban və oynaqdır, uşaqlı ailə üçün uyğundur."],
  [5, 7, "Sürüşən qapılı, güzgülü dolab", 540, L, "Bakı", "Yasamal", ["bed-2"], { material: "Laminat" }, "n", "Eni 2,4 metrdir, içində rəflər və siyirmələr var. Köçdüyümüz üçün satılır. Sökülməsi və daşınması alıcıya aiddir."],
  [3, 2, "iPhone 12, 128 GB, göy", 690, G, "Bakı", "Nərimanov", ["b-iphone12-4"], { brand: "Apple", memory: "128 GB", color: "Göy" }, "n", "Batareya 84%. Korpusda xırda istifadə izləri var, ekran təmizdir. Face ID və kameralar işləyir."],
  [6, 4, "Azərbaycan milli geyimi", 260, L, "Bakı", "Səbail", ["s-national-0", "s-national-1", "s-national-2"], { size: "M" }, "n", "Xınayaxdı və səhnə çıxışları üçün. Bir dəfə geyinilib, kimyəvi təmizləmədən çıxıb. Baş örtüyü də daxildir."],
  [1, 6, "Hyundai Elantra N Line, göy", 34900, L, "Sumqayıt", "Mərkəz", ["hyundai-2"], { brand: "Hyundai", year: "2022", mileage: "31000", engine: "1.6 L turbo", fuel: "Benzin", gearbox: "Avtomat" }, "n", "Zavod boyasındadır, qəzası olmayıb. Tam komplektasiya, LED faralar, lyuk. Ciddi alıcı ilə qiymətdə razılaşmaq olar."],
  [8, 8, "Akustik gitara Walden + çanta", 210, G, "Gəncə", "Nizami", ["s-guitar-0", "s-guitar-1", "s-guitar-2"], { brand: "Walden" }, "d", "Yeni başlayanlar üçün ideal, səsi yumşaq və təmizdir. Simləri təzə dəyişilib. Çanta və kapodastr hədiyyə verilir."],
  [4, 2, "Sony Alpha 7R IV + Zeiss obyektiv", 3650, L, "Bakı", "Nəsimi", ["s-sony-a7-0", "s-sony-a7-1"], { brand: "Sony" }, "n", "Az çəkiliş edilib, sensoru təmizdir. Obyektivdə cızıq və toz yoxdur. İki batareya və çanta verilir."],
  [2, 7, "2 otaqlı mənzil, dəniz mənzərəli", 138000, null, "Sumqayıt", "Bulvar", ["b-living-0"], { rooms: "2", area: "68", floor: "8 / 9", repair: "Var" }, "n", "Pəncərələri dənizə baxır, işıqlı və isti mənzildir. Qaz, su və işıq daimidir. Mebel razılaşma ilə qala bilər."],
  [7, 4, "Taxta uşaq çarpayısı + döşək", 130, G, "Bakı", "Nizami", ["s-cot-0", "s-cot-1"], { age: "0–4 yaş" }, "n", "Möhkəm taxtadandır, hündürlüyü tənzimlənir. Ortopedik döşəyi ilə birlikdə satılır. Sökülmüş halda təhvil verilir."],
  [10, 5, "Akkumulyatorlu drel dəsti", 120, L, "Gəncə", "Kəpəz", ["s-drill-0", "s-drill-1", "s-drill-2"], { brand: "18V" }, "d", "İki batareya, şarj cihazı və bitləri var. Evdə bir neçə dəfə istifadə olunub. Qutusunda saxlanılır."],
  [6, 3, "Seiko avtomatik qol saatı, sarı siferblat", 780, G, "Bakı", "Nəsimi", ["wristwatch-1", "wristwatch-2"], { brand: "Seiko", size: "41 mm" }, "n", "Kolleksiya saatıdır, mexanizmi yaxşı işləyir. Saatsaz tərəfindən yoxlanılıb. Şüşəsində nəzərəçarpan cızıq yoxdur."],
  [5, 4, "Retro espresso maşını", 230, G, "Bakı", "Xətai", ["b-coffee-2"], { material: "Metal" }, "d", "Kofe və südlü içkilər üçün buxar borusu var. Müntəzəm təmizlənib, ərpi yoxdur. Ölçü qaşığı da verilir."],
  [3, 3, "Xiaomi smartfon, qutusunda", 210, G, "Bakı", "Binəqədi", ["b-xiaomi-2"], { brand: "Xiaomi", memory: "64 GB", color: "Boz" }, "nd", "Ehtiyat telefon kimi istifadə olunub. Batareyası bir gün saxlayır, kamera və dinamik işləkdir. Qutusu var."],
  [8, 8, "Dağ velosipedi Cube (29\")", 1150, G, "Gəncə", "Göygöl yolu", ["s-mtb-0", "s-mtb-1", "s-mtb-2"], { brand: "Cube" }, "n", "Hidravlik əyləclər, ön amortizator, L ölçülü çərçivə. Bu yaz tam servisdən keçib. Nasos və qıfıl hədiyyədir."],
  [1, 6, "Elektrik skuter (25 km/s)", 480, G, "Sumqayıt", "12-ci mkr", ["s-scooter-0", "s-scooter-1"], { brand: "Elektrik skuter", fuel: "Elektro" }, "nd", "Bir şarjla təxminən 25 km yol gedir, qatlanır və liftə sığır. Əyləcləri təzələnib, şarj cihazı orijinaldır."],
  [9, 4, "Dalğavari tutuquşu, qəfəslə", 70, null, "Bakı", "Nizami", ["b-parrot-2"], { breed: "Dalğavari", age: "8 ay" }, "", "Sağlam və səslidir, ələ öyrəşib. Qəfəsi, yem və su qabları ilə birlikdə verilir."],
  [4, 8, "JBL portativ dinamik", 390, L, "Gəncə", "Mərkəz", ["s-speaker-0", "s-speaker-1"], { brand: "JBL" }, "d", "Səsi güclü və təmizdir, batareyası uzun saxlayır. Suya davamlıdır. Şarj kabeli var."],
  [6, 4, "Axşam donu, zeytun yaşılı", 110, L, "Bakı", "Səbail", ["s-gown-0", "s-gown-1"], { size: "S/M" }, "n", "Nişan üçün bir dəfə geyinilib, təmizləmədən çıxıb. Parçası ağırdır və gözəl dayanır."],
  [4, 3, "Apple Watch, idman qayışı ilə", 320, G, "Bakı", "Nərimanov", ["watch-1"], { brand: "Apple" }, "d", "Ekranda cızıq yoxdur, batareya bir gündən çox saxlayır. Nəbz və GPS işləyir. Şarj cihazı verilir."],
  [2, 7, "Həyət evi, klassik üslubda", 245000, null, "Şəki", "Mərkəz", ["b-living-1", "b-living-3"], { rooms: "5", area: "210", floor: "1 / 1", repair: "Var" }, "n", "Hündür tavanlı, geniş zallı ev. Qonaq evi kimi istifadə üçün də uyğundur. Sənədləri qaydasındadır."],
  [8, 8, "Yamaha sintezator (61 klaviş)", 340, G, "Gəncə", "Nizami", ["s-piano-0", "s-piano-1"], { brand: "Yamaha" }, "nd", "Bütün klavişləri işləyir, dayağı və adapteri var. Musiqi məktəbinə gedən uşaqlar üçün rahatdır."],
  [5, 7, "Antik yemək masası, 4 stulla", 1250, F, "Bakı", "Səbail", ["table-0", "table-1"], { material: "Qoz ağacı" }, "n", "Köhnə usta işidir, möhkəmdir. Stulların üzlüyü dəyişdirilib. Daşınmasını alıcı təşkil edir."],
  [1, 3, "Mercedes-Benz E-Class, 2014", 46500, L, "Bakı", "Xətai", ["merc-1"], { brand: "Mercedes-Benz", year: "2014", mileage: "124000", engine: "2.0 L", fuel: "Benzin", gearbox: "Avtomat" }, "n", "Salonu dəridir, panoram lyuku var. Rəsmi servisdə baxılıb, heç bir xərci yoxdur. Baxış Bakıda mümkündür."],
  [7, 6, "Avtomobil uşaq oturacağı", 140, L, "Sumqayıt", "9-cu mkr", ["s-carseat-0", "s-carseat-1"], { age: "1–12 yaş" }, "d", "ISOFIX bərkidicilidir, qəzada olmayıb. Üzlüyü çıxır və yuyulur."],
  [10, 5, "Yaşıl şüalı lazer nivelir", 190, L, "Gəncə", "Nizami", ["s-laser-0", "s-laser-1"], { brand: "Lazer nivelir" }, "d", "Kafel və alçıpan işləri üçün dəqiq nivelir. Ştativi və çantası ilə verilir."],
  [8, 8, "Tar, usta işi", 650, G, "Şəki", "Mərkəz", ["s-tar-0", "s-tar-1", "s-tar-2"], { brand: "Usta işi" }, "n", "Tut ağacından, səsi dərin və təmizdir. Musiqi məktəbi və çıxışlar üçün uyğundur. Futlyarı var."],
  [9, 5, "Alman çoban iti balası", 450, null, "Gəncə", "Kəpəz", ["b-dog2-2", "b-dog2-3"], { breed: "Alman çoban iti", age: "5 ay" }, "n", "Peyvəndləri tamdır, əsas əmrləri bilir. Həyət evi üçün yaxşı gözətçi olacaq."],
  [10, 5, "Yüksək təzyiqli yuyucu (150 bar)", 220, G, "Gəncə", "Kəpəz", ["s-washer-0", "s-washer-1", "s-washer-2"], { brand: "150 bar" }, "n", "Maşın və həyət yumaq üçün. Şlanqı, tapançası və köpük başlığı var. İşlək vəziyyətdədir."],
  [7, 4, "Uşaq velosipedi (5–8 yaş)", 85, G, "Bakı", "Nizami", ["s-kidsbike-0", "s-kidsbike-1"], { age: "5–8 yaş" }, "", "Köməkçi təkərləri çıxarıla bilir. Əyləcləri və zənciri yaxşı vəziyyətdədir."],
  [4, 3, "DJI Mavic Air 2 dron", 1480, L, "Bakı", "Yasamal", ["s-drone-0", "s-drone-1", "s-drone-2"], { brand: "DJI" }, "n", "Üç batareya və ehtiyat pərlər var. Düşməyib, kamerası və sensorları tam işləkdir."],
  [6, 4, "Kişi kostyumu, tünd göy", 130, L, "Bakı", "Səbail", ["s-suit-0", "s-suit-1"], { size: "50" }, "n", "İki hissəlidir, bir dəfə geyinilib. Təmizləmədən çıxıb, örtüyündə saxlanılır."],
  [8, 6, "4 nəfərlik çadır", 150, G, "Quba", "Mərkəz", ["s-tent-0", "s-tent-1"], { brand: "Kempinq" }, "nd", "İki girişi və yağışdan qoruyan tenti var. Bütün mıxları və çubuqları yerindədir."],
  [5, 2, "Antik taxta dolab, güzgülü", 980, F, "Bakı", "Səbail", ["bed-3", "bed-4"], { material: "Massiv ağac" }, "n", "Üç qapılı, oyma naxışlı. Bərpa olunub, qapıları rahat açılır. Bağ evi və ya dekor üçün əladır."],
];

const end = Date.UTC(2026, 11, 19, 9, 40);
let photoId = 1;
let at = end;
const views = (i) => 40 + ((i * 7919) % 611);
const listings = items.map(([categoryId, sellerId, title, price, condition, city, district, pics, attrs, flags, description], i) => {
  at -= (2 + ((i * 37) % 11)) * 3600e3 + ((i * 13) % 60) * 60e3;
  return {
    id: 1048 - i,
    title,
    description,
    price,
    negotiable: flags.includes("n"),
    delivery: flags.includes("d"),
    condition,
    city,
    district,
    categoryId,
    attrs,
    photos: pics.map((p) => {
      if (!credits[p] || !fs.existsSync(new URL(`../public/photos/${p}.webp`, import.meta.url))) throw new Error(`photo missing: ${p}`);
      return { id: photoId++, url: `/photos/${p}.webp`, ...credits[p] };
    }),
    sellerId,
    phone: users.find((u) => u.id === sellerId).phone,
    status: "ACTIVE",
    vip: flags.includes("v"),
    views: views(i) + (flags.includes("v") ? 420 : 0),
    createdAt: new Date(at).toISOString().slice(0, 19),
  };
});
const idOf = (title) => listings.find((l) => l.title.startsWith(title)).id;
const msg = (id, senderId, createdAt, body) => ({ id, senderId, body, createdAt });

const db = {
  version: "",
  session: null,
  users: [admin, ...users],
  categories,
  listings,
  favs: { 2: [idOf("Hyundai Elantra, 2021"), idOf("Uşaq arabası")], 4: [idOf("iPhone 13 Pro")], 6: [idOf("iPhone 13 Pro"), idOf("Lenovo")] },
  conversations: [
    {
      id: 1,
      listingId: idOf("iPhone 13 Pro"),
      buyerId: 2,
      sellerId: 3,
      messages: [
        msg(1, 2, "2026-12-18T18:05:00", "Salam! iPhone hələ satışdadır?"),
        msg(2, 3, "2026-12-18T18:12:00", "Salam, bəli. Nəsimidə görüşüb yoxlaya bilərsiniz."),
        msg(3, 2, "2026-12-18T18:20:00", "Sabah saat 6-da uyğundur?"),
      ],
      readBy: { 2: 3, 3: 2 },
    },
    {
      id: 2,
      listingId: idOf("iPhone 12, 128"),
      buyerId: 6,
      sellerId: 2,
      messages: [msg(1, 6, "2026-12-18T11:30:00", "Salam, 650 manata razısınız?")],
      readBy: { 6: 1 },
    },
  ],
  reports: [{ id: 1, listingId: idOf("Elektrik skuter"), reporterId: 2, reason: "Təsvirdəki məsafə şəkildəki modelə uyğun gəlmir.", status: "OPEN", createdAt: "2026-12-18T20:15:00" }],
};
// a new version makes browsers drop the demo data they saved from an older catalogue
db.version = createHash("sha1").update(JSON.stringify(db)).digest("hex").slice(0, 10);
fs.writeFileSync(new URL("../src/lib/seed.json", import.meta.url), JSON.stringify(db));
console.log(`${listings.length} listings, ${photoId - 1} photos, version ${db.version}`);
