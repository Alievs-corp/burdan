import type { Locale } from "@/i18n/routing";

export const PRIVACY_EMAIL = "antiqajalilova@gmail.com";
export const PRIVACY_DATE = "2026-12-28T00:00:00";

interface Policy {
  title: string;
  intro: string;
  updated: string;
  /** heading, then one item per line */
  parts: [string, string[]][];
  contact: string;
}
/** Says what the code does: change it together with what the site stores or shares. */
export const PRIVACY: Record<Locale, Policy> = {
  az: {
    title: "Məxfilik siyasəti",
    intro: "Burdan.az Azərbaycan üzrə pulsuz elan saytıdır. Burada hansı məlumatları saxladığımız, onlardan nə üçün istifadə etdiyimiz və onları necə sildirə biləcəyin yazılıb.",
    updated: "Son yenilənmə",
    parts: [
      ["Hansı məlumatları saxlayırıq", [
        "Hesab: ad, e-poçt, telefon, şəhər və özün haqqında yazdığın mətn. Şifrənin özünü yox, yalnız geri oxunmayan formasını saxlayırıq.",
        "Google ilə girəndə: Google-dan yalnız adını, e-poçtunu və Google hesabının nömrəsini alırıq. Google şifrəni, məktublarını, kontaktlarını və fayllarını görmürük.",
        "Saytda yerləşdirdiklərin: elanlar, şəkillər, videolar, rəylər, şərhlər, bəyənmələr, seçilmişlər, şikayətlər və mesajlar.",
        "İnternet ünvanın (IP): saytı sui-istifadədən qorumaq və baxışları saymaq üçün müvəqqəti istifadə olunur.",
      ]],
      ["Nə üçün istifadə edirik", [
        "Hesabına giriş, elanların göstərilməsi, alıcı ilə satıcının əlaqəsi, elanların yoxlanması və saytın təhlükəsizliyi üçün.",
        "Məlumatlarını satmırıq və reklam üçün başqalarına vermirik. Google-dan aldığımız məlumatdan yalnız hesabına giriş üçün istifadə edirik.",
      ]],
      ["Kim görür", [
        "Hamı: adın, şəhərin, özün haqqında yazdığın mətn, elanların, videoların, rəylərin və şərhlərin. Elandakı telefon nömrəsi “Nömrəni göstər” düyməsini basan hər kəsə görünür.",
        "E-poçtun başqa istifadəçilərə göstərilmir. Onu saytın adminləri görür.",
        "Mesajlarını sən və yazışdığın şəxs görür.",
        "YouTube videosunu açanda onu YouTube göstərir və öz qaydaları ilə məlumat toplaya bilər.",
      ]],
      ["Brauzerdə saxlanılanlar", [
        "Kukilər: hesabda qalmağın üçün (30 gün), seçdiyin dil üçün (1 il) və Google ilə giriş zamanı (10 dəqiqə).",
        "Baxdığın elanların siyahısı, hesaba girməmisənsə həm də seçilmişlərin yalnız sənin brauzerində qalır.",
        "Reklam və ya izləmə kukiləri istifadə etmirik.",
      ]],
      ["Məlumatını düzəltmək və silmək", [
        "Adını, telefonunu, şəhərini və özün haqqında mətni Profil səhifəsində dəyişə bilərsən. Elanlarını və videolarını özün silə bilərsən.",
        "Silinən elan saytda dərhal görünməz olur. Əlavə şəkilləri 90 gündən sonra silinir; mətni, ilk şəkli, onunla bağlı yazışma və şikayətlər isə bizdə qala bilər.",
        "Hesabını və məlumatlarını tam sildirmək üçün hesabının e-poçtundan bizə yaz.",
      ]],
    ],
    contact: "Sual və müraciətlər üçün:",
  },
  ru: {
    title: "Политика конфиденциальности",
    intro: "Burdan.az — сайт бесплатных объявлений в Азербайджане. Здесь написано, какие данные мы храним, зачем они нужны и как их удалить.",
    updated: "Последнее обновление",
    parts: [
      ["Какие данные мы храним", [
        "Аккаунт: имя, эл. почта, телефон, город и текст о себе. Сам пароль мы не храним, только его необратимую форму.",
        "При входе через Google: мы получаем только ваше имя, эл. почту и номер аккаунта Google. Пароль Google, письма, контакты и файлы нам не видны.",
        "То, что вы размещаете: объявления, фото, видео, отзывы, комментарии, лайки, избранное, жалобы и сообщения.",
        "Ваш интернет-адрес (IP): используется временно, для защиты сайта от злоупотреблений и подсчёта просмотров.",
      ]],
      ["Зачем они нужны", [
        "Для входа в аккаунт, показа объявлений, связи покупателя с продавцом, проверки объявлений и безопасности сайта.",
        "Мы не продаём ваши данные и не передаём их другим для рекламы. Данные от Google используются только для входа в аккаунт.",
      ]],
      ["Кто их видит", [
        "Все: ваше имя, город, текст о себе, объявления, видео, отзывы и комментарии. Телефон из объявления видит каждый, кто нажмёт кнопку показа номера.",
        "Ваша эл. почта не показывается другим пользователям. Её видят администраторы сайта.",
        "Сообщения видите вы и ваш собеседник.",
        "Видео YouTube показывает сам YouTube, он может собирать данные по своим правилам.",
      ]],
      ["Что хранится в браузере", [
        "Куки: чтобы вы оставались в аккаунте (30 дней), для выбранного языка (1 год) и на время входа через Google (10 минут).",
        "Список просмотренных объявлений, а без входа в аккаунт и избранное, остаются только в вашем браузере.",
        "Рекламные и отслеживающие куки мы не используем.",
      ]],
      ["Как исправить или удалить данные", [
        "Имя, телефон, город и текст о себе можно изменить на странице профиля. Свои объявления и видео вы можете удалить сами.",
        "Удалённое объявление сразу исчезает с сайта. Дополнительные фото удаляются через 90 дней, а текст, первое фото, переписка и жалобы по нему могут сохраниться у нас.",
        "Чтобы полностью удалить аккаунт и данные, напишите нам с адреса эл. почты вашего аккаунта.",
      ]],
    ],
    contact: "Вопросы и обращения:",
  },
  en: {
    title: "Privacy policy",
    intro: "Burdan.az is a free classifieds site for Azerbaijan. This page says what data we keep, what we use it for and how to have it deleted.",
    updated: "Last updated",
    parts: [
      ["What we keep", [
        "Account: your name, email, phone, city and the text about yourself. We do not keep your password itself, only a form of it that cannot be read back.",
        "When you sign in with Google: we receive only your name, email and Google account number. We cannot see your Google password, mail, contacts or files.",
        "What you post: ads, photos, videos, reviews, comments, likes, favourites, reports and messages.",
        "Your internet address (IP): used for a short time to protect the site from abuse and to count views.",
      ]],
      ["What we use it for", [
        "Signing you in, showing ads, connecting buyers and sellers, checking ads and keeping the site safe.",
        "We do not sell your data or give it to others for advertising. Data from Google is used only to sign you in to your account.",
      ]],
      ["Who can see it", [
        "Everybody: your name, city, the text about yourself, your ads, videos, reviews and comments. The phone number in an ad is shown to anyone who presses the button for it.",
        "Your email is not shown to other users. The site's admins can see it.",
        "Messages are seen by you and the person you write to.",
        "YouTube videos are shown by YouTube, which may collect data under its own rules.",
      ]],
      ["What stays in your browser", [
        "Cookies: to keep you signed in (30 days), for the language you chose (1 year) and while you sign in with Google (10 minutes).",
        "The list of ads you have opened, and your favourites if you are not signed in, stay only in your browser.",
        "We use no advertising or tracking cookies.",
      ]],
      ["Correcting and deleting your data", [
        "You can change your name, phone, city and the text about yourself on the Profile page. You can delete your own ads and videos.",
        "A deleted ad disappears from the site at once. Its extra photos are erased after 90 days; its text, first photo, and the messages and reports about it may stay with us.",
        "To have your account and data deleted completely, write to us from the email address of your account.",
      ]],
    ],
    contact: "Questions and requests:",
  },
};
