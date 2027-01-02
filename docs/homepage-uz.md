# Ecobazar bosh sahifasini boshqarish

API yangilanganda `Version20270102000100` migratsiyasini qo‘llang. U avvalgi yozuvlarni saqlab, slayder, banner va galereya uchun 12 ta boshlang‘ich yozuv qo‘shadi.

## Banner joylash

1. Administrator sifatida [Bosh sahifa](http://localhost:5174/#/homepage) bo‘limiga kiring. Yangi yozuv oching yoki mavjud slaydni tanlang.
2. EN oynasida asosiy matnni kiriting. UZ va RU tarjimalari bo‘sh qolgan joylarda asosiy matn ko‘rinadi. Tugma matni va havolasini tekshiring.
3. Rasm yuklang yoki [media kutubxonasi](http://localhost:5174/#/media)dan tanlang. Mobil rasmni alohida yuklasangiz, u 600 px gacha bo‘lgan ekranlarda chiqadi. Aks holda asosiy rasm ishlatiladi.
4. Tartib raqamini belgilang. Kichik raqam oldin chiqadi. Vaqtlar UTC bo‘yicha kiritiladi. Masalan, Toshkentda soat 09:00 da boshlash uchun 04:00 UTC kiriting. Yozuv boshlanish vaqtida ko‘rinadi va tugash vaqtida yashiriladi.
5. Telefon va kompyuter ko‘rinishini tekshiring, nashr qilishni yoqing va saqlang. [Do‘konda](http://localhost:5173/) kerakli tilni tanlab, havolani sinab ko‘ring.

[Yangiliklar](http://localhost:5174/#/news) va [mijozlar fikrlari](http://localhost:5174/#/testimonials) uchun alohida sahifalar bor. Keyinroq ishlatiladigan rasmni kutubxonada mahkamlab qo‘ying. Shunda u hech bir yozuvga bog‘lanmagan bo‘lsa ham avtomatik tozalashda saqlanadi.

## Mahsulotlar qanday tanlanadi?

| Bo‘lim | Tanlash qoidasi |
| --- | --- |
| Popular Products | To‘langan va bekor qilinmagan buyurtmalarda jami sotilgan dona soni |
| Featured Products | Administrator tanlagan mahsulotlar va ularning tartibi |
| Hot Deals | Administrator mahsulotga bog‘lagan faol promokod. Xaridor kodni buyurtmada qo‘llaydi. Mahsulotning asosiy narxi o‘zgarmaydi. |
| New Arrivals | Qo‘shilgan vaqt bo‘yicha yangilari oldin. Eski yozuvlarda vaqt noma’lum bo‘lgani uchun katta ID oldin chiqadi. |
| Top Rated | Tasdiqlangan sharhlarning o‘rtacha bahosi, teng bo‘lsa sharhlar soni |
| Affordable Picks | Butun katalogdagi sotuvda bor variantlarning eng arzon narxi |
| Related Products | Mahsulot sahifasida umumiy toifa va teglar. Mahsulotni tahrirlashda teglarni vergul bilan ajrating. |

Bo‘lim bo‘sh bo‘lsa, mahsulot nashr qilinganini, toifa ko‘rinishini, valyuta va faol variant qoldig‘ini tekshiring. Aksiya uchun kodning amal qilish muddati va foydalanish limitini ham tekshiring. Bosh sahifadagi tanlovlarni `GET /api/homepage` javobining `sections` maydonida, o‘xshash mahsulotlarni `GET /api/products?relatedTo=ID` orqali ko‘rish mumkin.
