// Which rows of Wikipedia's film-song tables become 🎞️ Song cards: songs people know, whose raag musicians agree on.
//   raag id → [how the table begins the song's name, the film as the table has it, the usual spelling]
// Film, composer, singers and year come from the tables and are not repeated here, except where they are wrong: both songs of
// Pakeezah are by Ghulam Mohammed (Wikipedia, "Pakeezah"), Naushad finished the film's score after he died.
// `quiet` songs are shown among the songs of a raag but not asked about: too few people know them. build-songs-pack.mjs drops a pick by
// itself when another row of the tables puts the same song in another raag.
//
// Left out on purpose: Hum Ko Man Ki Shakti Dena (Kedar in one table, usually called Yaman), Kabhi Kabhi Mere Dil Mein
// (Yaman and Pahadi), E Ajnabi (Bhimpalasi and Patdeep), Sayonara (Bhoopali and Deshkar), Gori Tera Gaon Bada Pyara
// (Dhani and Palasi), Brindavan Ka Krishna Kanhaiya (Durga and Pahadi), Kuhu Kuhu Bole Koyaliya (four raags in turn), Ye
// Raaten Ye Mausam and Bhor Bhaye Panghat Pe (the tables name the wrong singer).
export const PICKS = {
  yaman: [
    ["Chandan Sa Badan", "Saraswatichandra", "Chandan Sa Badan"], ["Jab Deep Jale Aana", "Chitchor", "Jab Deep Jale Aana"], ["Ehsan Tera Hoga", "Junglee", "Ehsaan Tera Hoga Mujh Par"],
    ["Zindagi Bhar Nahi", "Barsaat Ki Raat", "Zindagi Bhar Nahin Bhoolegi"], ["Beeti Na Beetayi", "Parichay", "Beeti Na Bitaai Raina"], ["Aansu bhari hai", "Parvarish", "Aansoo Bhari Hain"],
    ["Hothon Se Chulo", "Prem Geet", "Honthon Se Chhu Lo Tum"], ["Woh Jab Yaad", "Parasmani", "Woh Jab Yaad Aaye"], ["Nigahen Milaane", "Dil Hi To Hai", "Nigahen Milane Ko Jee Chahta Hai"],
    ["Abhi Na Jao", "Hum Dono", "Abhi Na Jao Chhod Kar"], ["Is Mod Se", "Aandhi", "Is Mod Se Jaate Hain"], ["Naam Gum", "Kinara", "Naam Gum Jaayega"],
    ["Woh Sham Kuch", "Khamoshi", "Woh Shaam Kuch Ajeeb Thi"], ["Zaraasi Aahat", "Haqeeqat", "Zara Si Aahat Hoti Hai"], ["Inhi logon ne", "Pakeezah", "Inhi Logon Ne", { composer: ["Ghulam Mohammed"] }],
    ["Mausam Hai Aash", "Pakeezah", "Mausam Hai Aashiqana", { composer: ["Ghulam Mohammed"] }], ["Chupa Lo Yun", "Mamta", "Chhupa Lo Yun Dil Mein Pyar Mera"],
  ],
  bhimpalasi: [
    ["Naino Me Badra", "Mera Saaya", "Nainon Mein Badra Chhaye"], ["Yeh Zindagi Usiki", "Anarkali", "Yeh Zindagi Usi Ki Hai"], ["Khilte Hain Gul", "Sharmeelee", "Khilte Hain Gul Yahan"],
    ["Kuch Dil Ne", "Anupama", "Kuchh Dil Ne Kaha"], ["Eri Main To Prem", "Naubahar", "Eri Main To Prem Diwani"], ["Aa Neele Gagan", "Badshah", "Aa Neele Gagan Tale", { quiet: true }],
    ["Masoom Chehra", "Dil Tera Diwana", "Masoom Chehra", { quiet: true }], ["Tu Cheez Badi", "Mohra", "Tu Cheez Badi Hai Mast Mast"], ["Samay O Dhire", "Rudaali", "Samay O Dheere Chalo", { quiet: true }],
    ["Naghma-O-Sher", "Gazal", "Naghma-o-Sher Ki Saugaat", { quiet: true }],
  ],
  khamaj: [
    ["Kuch To Log", "Amar Prem", "Kuchh To Log Kahenge"], ["Bada Natkhat", "Amar Prem", "Bada Natkhat Hai Re"], ["Piya Tose Naina", "Guide", "Piya Tose Naina Laage Re"],
    ["Nazar Lagi Raja", "Kala Pani", "Nazar Laagi Raja"], ["Ayo Kahan Se", "Buddha Mil Gaya", "Aayo Kahan Se Ghanshyam"], ["O Sajna Barakha", "Parakh", "O Sajna Barkha Bahar Aayi"],
    ["Dhal Chuki Sham", "Kohinoor", "Dhal Chuki Shaam-e-Gham", { quiet: true }],
  ],
  kafi: [["Chupke Chupke Raat", "Nikaah", "Chupke Chupke Raat Din"]],
  asavari: [["Chale Jana Nahin", "Bari Behen", "Chale Jaana Nahin"], ["Lo Aa Gayi Unki", "Do Badan", "Lo Aa Gayi Unki Yaad"], ["Piya Te Kaha", "Toofan Aur Deeya", "Piya Te Kahan Gayo", { quiet: true }], ["Mujhe Gale Se", "Aaj Aur Kal", "Mujhe Gale Se Laga Lo", { quiet: true }]],
  bhairavi: [
    ["Baabul Mora", "Street Singer", "Babul Mora Naihar"], ["Laga", "Dil Hi To Hai", "Laaga Chunari Mein Daag"], ["Jyot Se Jyot", "Sant Gyaneshwar", "Jyot Se Jyot Jagate Chalo"],
    ["Mera Juta Hai", "Shree 420", "Mera Joota Hai Japani"], ["Pyaar Hua Ikraar", "Shree 420", "Pyar Hua Ikraar Hua"], ["Awara Hun", "Awaara", "Awaara Hoon"], ["Chingari Koi", "Amar Prem", "Chingari Koi Bhadke"],
    ["Hame Tumse Pyar", "Kudrat", "Hamen Tumse Pyar Kitna"], ["Phool Gendava", "Dooj Ka Chaand", "Phool Gendwa Na Maro"], ["Do Hanson Ka", "Gunga Jumna", "Do Hanson Ka Joda"],
    ["Dil Ka Khilona", "Goonj Uthi Shehnai", "Dil Ka Khilona Haye Toot Gaya"], ["Jo Tum Todo", "Jhanak Jhanak Payal Baaje", "Jo Tum Todo Piya"], ["Tu Ganga Ki", "Baiju Bawra", "Tu Ganga Ki Mauj"],
    ["Dost Dost Na", "Sangam", "Dost Dost Na Raha"], ["Sab Kuch Sikha", "Anari", "Sab Kuchh Seekha Hamne"], ["Mithe Bol", "Kinara", "Meethe Bol Bole", { quiet: true }], ["Nache Man Mora", "Meri Surat Teri Ankhen", "Nache Man Mora Magan"],
    ["Kaise Samjhaun", "Suraj", "Kaise Samjhaun", { quiet: true }],
  ],
  bhairav: [["Jaago, Mohan", "Jagte Raho", "Jaago Mohan Pyare"]],
  bhoopali: [
    ["Jyoti Kalash", "Bhabhi Ki Chudiyan", "Jyoti Kalash Chhalke"], ["Pankh Hote To", "Sehra", "Pankh Hote To Ud Aati Re"], ["Dekha Ek Khvab", "Silsila", "Dekha Ek Khwab"],
    ["In Ankhon Ki Masti", "Umrao Jaan", "In Aankhon Ki Masti"], ["Dil Hun Hun", "Rudaali", "Dil Hoom Hoom Kare"], ["Panchhi Banu", "Chori Chori", "Panchhi Banoon Udti Phiroon"],
    ["Nil Gagan Ki", "Amrapali", "Neel Gagan Ki Chhaon Mein"], ["Kanchi Re", "Haré Rama Haré Krishna", "Kanchi Re Kanchi Re"],
  ],
  durga: [["Hum Intezar", "Bahu Begum", "Hum Intezar Karenge"], ["Geet Gaya Patt", "Geet Gaya Patharon Ne", "Geet Gaya Pattharon Ne", { quiet: true }], ["Hoga Tumse", "Zamane Ko Dikhana Hai", "Hoga Tumse Pyara Kaun"], ["Chanda Re Mori", "Banjaarin", "Chanda Re Mori Patiya Le Ja", { quiet: true }]],
  darbari: [
    ["O Duniya Ke", "Baiju Bawra", "O Duniya Ke Rakhwale"], ["Jhanak Jhanak Tori", "Mere Huzoor", "Jhanak Jhanak Tori Baaje Payaliya"], ["Tora Man Darpan", "Kaajal", "Tora Man Darpan Kehlaye"],
    ["Mohabbat Ki Jhuti", "Mughal-e-Azam", "Mohabbat Ki Jhoothi Kahani"], ["Tu Pyar Ka Sagar", "Seema", "Tu Pyar Ka Sagar Hai"], ["Koi Matwala", "Love in Tokyo", "Koi Matwala Aaya Mere Dware"],
    ["Pag Ghoongroo", "Namak Halaal", "Pag Ghunghroo Bandh"], ["Dil Jalta Hai", "Pahali nazar", "Dil Jalta Hai To Jalne De"], ["Ham Tum Se Juda", "Ek Sapera Ek Lutera", "Hum Tumse Juda Hoke"],
    ["Agar Mujhse", "Aap Ki Parchhaiyan", "Agar Mujhse Mohabbat Hai", { quiet: true }],
  ],
  malkauns: [["Man Tarpat Hari", "Baiju Bawra", "Man Tarpat Hari Darshan Ko Aaj"], ["Aadha Hai Chandrama", "Navrang", "Aadha Hai Chandrama"], ["Ek Ladki Thi", "Love You Hamesha", "Ek Ladki Thi", { quiet: true }]],
  bageshri: [
    ["Radha Na bole", "Azaad", "Radha Na Bole Na Bole Re"], ["Jaag Dard-E-Ishq", "Anarkali", "Jaag Dard-e-Ishq Jaag"], ["Aja Re, Par", "Madhumati", "Aaja Re Pardesi"], ["Hamse Aya", "Dekh Kabira Roya", "Humse Aaya Na Gaya"],
    ["Ghadi Ghadi Mora", "Madhumati", "Ghadi Ghadi Mora Dil Dhadke"], ["Divane Tum", "Bezubaan", "Deewane Tum Deewane Hum", { quiet: true }], ["Ja Re, Beiman", "Private Secretary", "Ja Re Beimaan", { quiet: true }],
  ],
  desh: [
    ["Aaji Ruth", "Arzoo", "Aji Rooth Kar Ab"], ["Dukh Ke Ab", "Devdas", "Dukh Ke Ab Din Beetat Naahi"], ["Gori Tore Nain", "Main Suhagan H", "Gori Tore Nainwa", { quiet: true }], ["Aap Ko Pyar", "Neela Aakash", "Aap Ko Pyar Chhupane Ki"],
    ["Door Koi Gaaye", "Baiju Bawra", "Door Koi Gaaye"], ["Pyar Hua Chupke", "1942: A Love Story", "Pyar Hua Chupke Se"],
  ],
  todi: [["Insan Bano", "Baiju Bawra", "Insaan Bano"], ["Duniya Na Bhaye", "Basant Bahar", "Duniya Na Bhaye Mohe", { quiet: true }], ["Eri Main To Prem", "Meera", "Eri Main To Prem Diwani"]],
  hamsadhwani: [["Ja Tose Nahin", "Parivar", "Ja Tose Nahin Boloon Kanhaiya"], ["Woh Chaand Jahaan", "Sharada", "Woh Chand Jahan Woh Jaaye", { quiet: true }]],
  bihag: [
    ["Tere Sur Aur", "Goonj Uthi Shehnai", "Tere Sur Aur Mere Geet"], ["Zindagi Ke Safar", "Aap Ki Kasam", "Zindagi Ke Safar Mein"], ["Koi Gata Main", "Alaap", "Koi Gaata Main So Jaata", { quiet: true }],
    ["Yeh Kya Jagah", "Umrao Jaan", "Yeh Kya Jagah Hai Doston"], ["Tere Pyar Mein Dildar", "Mere Mehboob", "Tere Pyar Mein Dildar"],
  ],
  "brindavani-sarang": [["Saavan Aye", "Dil Diya Dard Liya", "Saawan Aaye Ya Na Aaye"], ["Jaadugar Sainyan", "Nagin", "Jadugar Saiyan", { quiet: true }], ["Jhuthi Muthi", "Rudaali", "Jhoothi Moothi Mitwa", { quiet: true }]],

  // raags the app has no scale for yet: the songs are here, the ladder of notes isn't
  "ahir-bhairav": [["Poochho Na Kaise", "Meri Surat Teri Ankhen", "Poochho Na Kaise Maine"], ["Albela Sajan", "Hum Dil De Chuke Sanam", "Albela Sajan Aayo Re"], ["Meri Veena", "Dekh Kabira Roya", "Meri Veena Tum Bin Roye"], ["Man Anand", "Vijeta", "Man Anand Anand Chhayo", { quiet: true }]],
  pahadi: [
    ["Chaudavin Ka Chand", "Chaudhvin Ka Chand", "Chaudhvin Ka Chand Ho"], ["Suhani Raat", "Dulari", "Suhani Raat Dhal Chuki"], ["Jo Vada Kiya", "Taj Mahal", "Jo Wada Kiya Woh"], ["Lag Jaa Gale", "Woh Kaun Thi?", "Lag Ja Gale"],
    ["Savan Ka Mahina", "Milan", "Saawan Ka Mahina"], ["Isharon Isharon", "Kashmir Ki Kali", "Isharon Isharon Mein"], ["Kora Kagaz", "Aradhana", "Kora Kagaz Tha Yeh Man Mera"],
    ["Karavate Badalte", "Aap Ki Kasam", "Karvaten Badalte Rahe"], ["Chalo Dildar", "Pakeezah", "Chalo Dildar Chalo"], ["Awaz De Kahan", "Anmol Ghadi", "Awaaz De Kahan Hai"],
  ],
  pilu: [
    ["Ab Ke Baras", "Bandini", "Ab Ke Baras Bhej"], ["Nadiya Kinare", "Abhimaan", "Nadiya Kinare"], ["Dhoondho Dhoondho", "Gunga Jumna", "Dhoondho Dhoondho Re Saajna"], ["Na Jhatko", "Shehnai", "Na Jhatko Zulf Se Pani"],
    ["Kali Ghata", "Sujata", "Kali Ghata Chhaye"], ["Dheere Se Aaja", "Albela", "Dheere Se Aaja Ri", { quiet: true }], ["Sur Na Saje", "Basant Bahar", "Sur Na Saje"],
  ],
  kirwani: [
    ["Yad Na Jaye", "Dil Ek Mandir", "Yaad Na Jaaye"], ["Ye Raat Bheegi", "Chori Chori", "Yeh Raat Bheegi Bheegi"], ["Pukarta Chala", "Mere Sanam", "Pukarta Chala Hoon Main"], ["Anewala Pal", "Gol Maal", "Aane Wala Pal"],
    ["Mera Dil Yeh", "Nagin", "Mera Dil Yeh Pukare Aaja"], ["Meri Bhigi", "Anamika", "Meri Bheegi Bheegi Si"],
  ],
  charukesi: [
    ["Bedardi Balama", "Arzoo", "Bedardi Balma"], ["Akele Hain", "Raaz", "Akele Hain Chale Aao"], ["Bekhudi Mein", "Haseena Maan Jayegi", "Bekhudi Mein Sanam"], ["Ek Tu Jo", "Himalay Ki God Mein", "Ek Tu Jo Mila"],
    ["Megha Re", "Pyaasa Sawan", "Megha Re Megha Re"], ["Shyam Teri Bansi", "Geet Gaata Chal", "Shyam Teri Bansi"],
  ],
  shivaranjani: [["Mere Naina Sawan", "Mehbooba", "Mere Naina Saawan Bhadon"], ["Tumhen Dekhti", "Tumhare Liye", "Tumhen Dekhti Hoon", { quiet: true }]],
  jaijaivanti: [["Manmohana Bade", "Seema", "Manmohana Bade Jhoothe"], ["Zindagi Aaj Mere", "Son of India", "Zindagi Aaj Mere Naam Se", { quiet: true }], ["Bairan Ho", "Dekh Kabira Roya", "Bairan Ho Gayi Raina", { quiet: true }], ["Yeh Dil Ki Lagi", "Mughal-e-Azam", "Yeh Dil Ki Lagi", { quiet: true }]],
  kedar: [["Dharsan Do Ghan", "Narsi Bhagat", "Darshan Do Ghanshyam"], ["Bekas pe karam", "Mughal-e-Azam", "Bekas Pe Karam Kijiye"], ["Aap Yun Hi", "Ek Musafir Ek Hasina", "Aap Yun Hi Agar Humse Milte Rahe"], ["Bole To Baansuri", "Sawan Ko Aane Do", "Bole To Bansuri", { quiet: true }]],
  lalit: [["Ek Shahenshah", "Leader", "Ek Shahenshah Ne Banwa Ke"], ["Tu Hai Mera Prem", "Kalpana", "Tu Hai Mera Prem Devta"], ["Badi Dheere", "Ishqiya", "Badi Dheere Jali"]],
  hameer: [["Madhuban Mein", "Kohinoor", "Madhuban Mein Radhika Nache Re"]],
  "gaud-sarang": [["Allah Tero", "Hum Dono", "Allah Tero Naam"]],
  bahar: [["Chham Chham", "Chhaya", "Chham Chham Nachat Aayi Bahar"], ["Man Ki Bin", "Shabaab", "Man Ki Been Matwari Baaje", { quiet: true }], ["Sakal Bana Gagan", "Mamta", "Sakal Ban Gagan", { quiet: true }]],
  "tilak-kamod": [["Aaoge Jab", "Jab We Met", "Aaoge Jab Tum"], ["Hiya Jarat", "Godaan", "Hiya Jarat Rahat Din Rain", { quiet: true }], ["Teri Yaad Dil", "Hariyali Aur Rasta", "Teri Yaad Dil Se Bhulane", { quiet: true }]],
  "miyan-ki-malhar": [["Bole Re Papihara", "Guddi", "Bole Re Papihara"]],
  dhani: [["Prabhu Tero", "Hum Dono", "Prabhu Tero Naam"], ["Kabhi Tanhaiyon", "Hamari Yaad Aayegi", "Kabhi Tanhaiyon Mein Yun"]],
  sohni: [["Prem Jogan", "Mughal-e-Azam", "Prem Jogan Ban Ke", { quiet: true }], ["Jhumati Chali", "Sangeet Samrat Tansen", "Jhoomti Chali Hawa", { quiet: true }]],
};

/** Raags the app has no scale for (src/data/raags.js): only their names. */
export const NAMES = {
  "ahir-bhairav": "Ahir Bhairav", pahadi: "Pahadi", pilu: "Pilu", kirwani: "Kirwani", charukesi: "Charukesi", shivaranjani: "Shivaranjani", jaijaivanti: "Jaijaivanti", kedar: "Kedar", lalit: "Lalit", hameer: "Hameer",
  "gaud-sarang": "Gaud Sarang", bahar: "Bahar", "tilak-kamod": "Tilak Kamod", "miyan-ki-malhar": "Miyan ki Malhar", dhani: "Dhani", sohni: "Sohni",
};

/** What the tables call a raag → its id. A row may name several. */
export const RAAG_WORDS = {
  yaman: /yaman|\bkaly[aā]n[iī]|\biman\b/i, khamaj: /kham[aā]j/i, kafi: /\bk[aā]fi\b/i, asavari: /asavari/i, bhairavi: /bhairavi/i, "ahir-bhairav": /ahir.?bhairav/i, bhairav: /(?<!ahir )\bbhairav\b/i,
  bhoopali: /bh[ou]+pali|bhoopali/i, durga: /durga/i, darbari: /darbari/i, malkauns: /malkauns/i, bageshri: /b[aā]geshri/i, desh: /\bdesh\b/i, todi: /^(miyan ki )?todi/i, bhimpalasi: /bhimpalasi/i,
  hamsadhwani: /hamsadh[vw]ani/i, bihag: /^bihag/i, "brindavani-sarang": /brindavani/i, pahadi: /pahadi/i, pilu: /pilu/i, kirwani: /kirwani/i, charukesi: /charukesi/i, shivaranjani: /shiv[aā]?ranjani/i,
  jaijaivanti: /jaijaivanti/i, kedar: /kedar/i, lalit: /^lalit/i, hameer: /^hameer/i, "gaud-sarang": /gaud sarang/i, bahar: /^bahar/i, "tilak-kamod": /tilak kamod/i, "miyan-ki-malhar": /miyan ki malhar/i,
  dhani: /\bdhani\b/i, sohni: /^sohni/i, deshkar: /deshkar/i, patdeep: /patdeep/i, palasi: /^palasi/i, megh: /^megh/i, rageshree: /rageshr/i, adana: /adana/i, jaunpuri: /jaunpuri/i,
};

/** The raags' names in Devanagari. */
export const RAAG_HI = {
  yaman: "यमन", khamaj: "खमाज", kafi: "काफ़ी", asavari: "आसावरी", bhairavi: "भैरवी", bhairav: "भैरव", bhoopali: "भूपाली", durga: "दुर्गा", darbari: "दरबारी", malkauns: "मालकौंस", bageshri: "बागेश्री", desh: "देस",
  todi: "तोड़ी", bhimpalasi: "भीमपलासी", hamsadhwani: "हंसध्वनि", bihag: "बिहाग", "brindavani-sarang": "वृंदावनी सारंग", "ahir-bhairav": "अहीर भैरव", pahadi: "पहाड़ी", pilu: "पीलू", kirwani: "किरवानी",
  charukesi: "चारुकेशी", shivaranjani: "शिवरंजनी", jaijaivanti: "जयजयवंती", kedar: "केदार", lalit: "ललित", hameer: "हमीर", "gaud-sarang": "गौड़ सारंग", bahar: "बहार", "tilak-kamod": "तिलक कामोद",
  "miyan-ki-malhar": "मियाँ की मल्हार", dhani: "धानी", sohni: "सोहनी",
};

/** The songs' names in Devanagari, as people write them (only the name a song goes by, no more of its words). */
export const HI = {
  "Chandan Sa Badan": "चंदन सा बदन", "Jab Deep Jale Aana": "जब दीप जले आना", "Ehsaan Tera Hoga Mujh Par": "एहसान तेरा होगा मुझ पर", "Zindagi Bhar Nahin Bhoolegi": "ज़िंदगी भर नहीं भूलेगी",
  "Beeti Na Bitaai Raina": "बीती ना बिताई रैना", "Aansoo Bhari Hain": "आँसू भरी हैं", "Honthon Se Chhu Lo Tum": "होंठों से छू लो तुम", "Woh Jab Yaad Aaye": "वो जब याद आए",
  "Nigahen Milane Ko Jee Chahta Hai": "निगाहें मिलाने को जी चाहता है", "Abhi Na Jao Chhod Kar": "अभी ना जाओ छोड़ कर", "Is Mod Se Jaate Hain": "इस मोड़ से जाते हैं", "Naam Gum Jaayega": "नाम गुम जाएगा",
  "Woh Shaam Kuch Ajeeb Thi": "वो शाम कुछ अजीब थी", "Zara Si Aahat Hoti Hai": "ज़रा सी आहट होती है", "Inhi Logon Ne": "इन्हीं लोगों ने", "Mausam Hai Aashiqana": "मौसम है आशिक़ाना", "Chhupa Lo Yun Dil Mein Pyar Mera": "छुपा लो यूँ दिल में प्यार मेरा",
  "Nainon Mein Badra Chhaye": "नैनों में बदरा छाए", "Yeh Zindagi Usi Ki Hai": "ये ज़िंदगी उसी की है", "Khilte Hain Gul Yahan": "खिलते हैं गुल यहाँ", "Kuchh Dil Ne Kaha": "कुछ दिल ने कहा", "Eri Main To Prem Diwani": "ए री मैं तो प्रेम दीवानी",
  "Aa Neele Gagan Tale": "आ नीले गगन तले", "Masoom Chehra": "मासूम चेहरा", "Tu Cheez Badi Hai Mast Mast": "तू चीज़ बड़ी है मस्त मस्त", "Samay O Dheere Chalo": "समय ओ धीरे चलो", "Naghma-o-Sher Ki Saugaat": "नग़मा-ओ-शेर की सौग़ात",
  "Kuchh To Log Kahenge": "कुछ तो लोग कहेंगे", "Bada Natkhat Hai Re": "बड़ा नटखट है रे", "Piya Tose Naina Laage Re": "पिया तोसे नैना लागे रे", "Nazar Laagi Raja": "नज़र लागी राजा", "Aayo Kahan Se Ghanshyam": "आयो कहाँ से घनश्याम",
  "O Sajna Barkha Bahar Aayi": "ओ सजना बरखा बहार आई", "Dhal Chuki Shaam-e-Gham": "ढल चुकी शाम-ए-ग़म", "Chupke Chupke Raat Din": "चुपके चुपके रात दिन",
  "Chale Jaana Nahin": "चले जाना नहीं", "Lo Aa Gayi Unki Yaad": "लो आ गई उनकी याद", "Piya Te Kahan Gayo": "पिया ते कहाँ गयो", "Mujhe Gale Se Laga Lo": "मुझे गले से लगा लो",
  "Babul Mora Naihar": "बाबुल मोरा नैहर", "Laaga Chunari Mein Daag": "लागा चुनरी में दाग", "Jyot Se Jyot Jagate Chalo": "ज्योत से ज्योत जगाते चलो", "Mera Joota Hai Japani": "मेरा जूता है जापानी", "Pyar Hua Ikraar Hua": "प्यार हुआ इक़रार हुआ",
  "Awaara Hoon": "आवारा हूँ", "Chingari Koi Bhadke": "चिंगारी कोई भड़के", "Hamen Tumse Pyar Kitna": "हमें तुमसे प्यार कितना", "Phool Gendwa Na Maro": "फूल गेंदवा ना मारो", "Do Hanson Ka Joda": "दो हंसों का जोड़ा",
  "Dil Ka Khilona Haye Toot Gaya": "दिल का खिलौना हाय टूट गया", "Jo Tum Todo Piya": "जो तुम तोड़ो पिया", "Tu Ganga Ki Mauj": "तू गंगा की मौज", "Dost Dost Na Raha": "दोस्त दोस्त ना रहा", "Sab Kuchh Seekha Hamne": "सब कुछ सीखा हमने",
  "Meethe Bol Bole": "मीठे बोल बोले", "Nache Man Mora Magan": "नाचे मन मोरा मगन", "Kaise Samjhaun": "कैसे समझाऊँ", "Jaago Mohan Pyare": "जागो मोहन प्यारे",
  "Jyoti Kalash Chhalke": "ज्योति कलश छलके", "Pankh Hote To Ud Aati Re": "पंख होते तो उड़ आती रे", "Dekha Ek Khwab": "देखा एक ख़्वाब", "In Aankhon Ki Masti": "इन आँखों की मस्ती", "Dil Hoom Hoom Kare": "दिल हूम हूम करे",
  "Panchhi Banoon Udti Phiroon": "पंछी बनूँ उड़ती फिरूँ", "Neel Gagan Ki Chhaon Mein": "नील गगन की छाँव में", "Kanchi Re Kanchi Re": "कांची रे कांची रे",
  "Hum Intezar Karenge": "हम इंतज़ार करेंगे", "Geet Gaya Pattharon Ne": "गीत गाया पत्थरों ने", "Hoga Tumse Pyara Kaun": "होगा तुमसे प्यारा कौन", "Chanda Re Mori Patiya Le Ja": "चंदा रे मोरी पतिया ले जा",
  "O Duniya Ke Rakhwale": "ओ दुनिया के रखवाले", "Jhanak Jhanak Tori Baaje Payaliya": "झनक झनक तोरी बाजे पायलिया", "Tora Man Darpan Kehlaye": "तोरा मन दर्पण कहलाए", "Mohabbat Ki Jhoothi Kahani": "मोहब्बत की झूठी कहानी",
  "Tu Pyar Ka Sagar Hai": "तू प्यार का सागर है", "Koi Matwala Aaya Mere Dware": "कोई मतवाला आया मेरे द्वारे", "Pag Ghunghroo Bandh": "पग घुँघरू बाँध", "Dil Jalta Hai To Jalne De": "दिल जलता है तो जलने दे", "Hum Tumse Juda Hoke": "हम तुमसे जुदा होके",
  "Agar Mujhse Mohabbat Hai": "अगर मुझसे मोहब्बत है", "Man Tarpat Hari Darshan Ko Aaj": "मन तड़पत हरि दर्शन को आज", "Aadha Hai Chandrama": "आधा है चंद्रमा", "Ek Ladki Thi": "एक लड़की थी",
  "Radha Na Bole Na Bole Re": "राधा ना बोले ना बोले रे", "Jaag Dard-e-Ishq Jaag": "जाग दर्द-ए-इश्क़ जाग", "Aaja Re Pardesi": "आजा रे परदेसी", "Humse Aaya Na Gaya": "हमसे आया ना गया", "Ghadi Ghadi Mora Dil Dhadke": "घड़ी घड़ी मोरा दिल धड़के",
  "Deewane Tum Deewane Hum": "दीवाने तुम दीवाने हम", "Ja Re Beimaan": "जा रे बेईमान", "Aji Rooth Kar Ab": "अजी रूठ कर अब", "Dukh Ke Ab Din Beetat Naahi": "दुख के अब दिन बीतत नाहीं", "Gori Tore Nainwa": "गोरी तोरे नैनवा",
  "Aap Ko Pyar Chhupane Ki": "आप को प्यार छुपाने की", "Door Koi Gaaye": "दूर कोई गाए", "Pyar Hua Chupke Se": "प्यार हुआ चुपके से", "Insaan Bano": "इंसान बनो", "Duniya Na Bhaye Mohe": "दुनिया ना भाए मोहे",
  "Ja Tose Nahin Boloon Kanhaiya": "जा तोसे नहीं बोलूँ कन्हैया", "Woh Chand Jahan Woh Jaaye": "वो चाँद जहाँ वो जाए", "Tere Sur Aur Mere Geet": "तेरे सुर और मेरे गीत", "Zindagi Ke Safar Mein": "ज़िंदगी के सफ़र में",
  "Koi Gaata Main So Jaata": "कोई गाता मैं सो जाता", "Yeh Kya Jagah Hai Doston": "ये क्या जगह है दोस्तो", "Tere Pyar Mein Dildar": "तेरे प्यार में दिलदार", "Saawan Aaye Ya Na Aaye": "सावन आए या ना आए", "Jadugar Saiyan": "जादूगर सैयाँ", "Jhoothi Moothi Mitwa": "झूठी मूठी मितवा",
  "Poochho Na Kaise Maine": "पूछो ना कैसे मैंने", "Albela Sajan Aayo Re": "अलबेला सजन आयो रे", "Meri Veena Tum Bin Roye": "मेरी वीणा तुम बिन रोए", "Man Anand Anand Chhayo": "मन आनंद आनंद छायो",
  "Chaudhvin Ka Chand Ho": "चौदहवीं का चाँद हो", "Suhani Raat Dhal Chuki": "सुहानी रात ढल चुकी", "Jo Wada Kiya Woh": "जो वादा किया वो", "Lag Ja Gale": "लग जा गले", "Saawan Ka Mahina": "सावन का महीना", "Isharon Isharon Mein": "इशारों इशारों में",
  "Kora Kagaz Tha Yeh Man Mera": "कोरा काग़ज़ था ये मन मेरा", "Karvaten Badalte Rahe": "करवटें बदलते रहे", "Chalo Dildar Chalo": "चलो दिलदार चलो", "Awaaz De Kahan Hai": "आवाज़ दे कहाँ है",
  "Ab Ke Baras Bhej": "अब के बरस भेज", "Nadiya Kinare": "नदिया किनारे", "Dhoondho Dhoondho Re Saajna": "ढूँढो ढूँढो रे साजना", "Na Jhatko Zulf Se Pani": "ना झटको ज़ुल्फ़ से पानी", "Kali Ghata Chhaye": "काली घटा छाए", "Dheere Se Aaja Ri": "धीरे से आजा री", "Sur Na Saje": "सुर ना सजे",
  "Yaad Na Jaaye": "याद ना जाए", "Yeh Raat Bheegi Bheegi": "ये रात भीगी भीगी", "Pukarta Chala Hoon Main": "पुकारता चला हूँ मैं", "Aane Wala Pal": "आने वाला पल", "Mera Dil Yeh Pukare Aaja": "मेरा दिल ये पुकारे आजा", "Meri Bheegi Bheegi Si": "मेरी भीगी भीगी सी",
  "Bedardi Balma": "बेदर्दी बालमा", "Akele Hain Chale Aao": "अकेले हैं चले आओ", "Bekhudi Mein Sanam": "बेख़ुदी में सनम", "Ek Tu Jo Mila": "एक तू जो मिला", "Megha Re Megha Re": "मेघा रे मेघा रे", "Shyam Teri Bansi": "श्याम तेरी बंसी",
  "Mere Naina Saawan Bhadon": "मेरे नैना सावन भादों", "Tumhen Dekhti Hoon": "तुम्हें देखती हूँ", "Manmohana Bade Jhoothe": "मनमोहना बड़े झूठे", "Zindagi Aaj Mere Naam Se": "ज़िंदगी आज मेरे नाम से", "Bairan Ho Gayi Raina": "बैरन हो गई रैना", "Yeh Dil Ki Lagi": "ये दिल की लगी",
  "Darshan Do Ghanshyam": "दर्शन दो घनश्याम", "Bekas Pe Karam Kijiye": "बेकस पे करम कीजिए", "Aap Yun Hi Agar Humse Milte Rahe": "आप यूँ ही अगर हमसे मिलते रहे", "Bole To Bansuri": "बोले तो बाँसुरी",
  "Ek Shahenshah Ne Banwa Ke": "एक शहंशाह ने बनवा के", "Tu Hai Mera Prem Devta": "तू है मेरा प्रेम देवता", "Badi Dheere Jali": "बड़ी धीरे जली", "Madhuban Mein Radhika Nache Re": "मधुबन में राधिका नाचे रे", "Allah Tero Naam": "अल्लाह तेरो नाम",
  "Chham Chham Nachat Aayi Bahar": "छम छम नाचत आई बहार", "Man Ki Been Matwari Baaje": "मन की बीन मतवारी बाजे", "Sakal Ban Gagan": "सकल बन गगन", "Aaoge Jab Tum": "आओगे जब तुम", "Hiya Jarat Rahat Din Rain": "हिया जरत रहत दिन रैन", "Teri Yaad Dil Se Bhulane": "तेरी याद दिल से भुलाने",
  "Bole Re Papihara": "बोले रे पपीहरा", "Prabhu Tero Naam": "प्रभु तेरो नाम", "Kabhi Tanhaiyon Mein Yun": "कभी तन्हाइयों में यूँ", "Prem Jogan Ban Ke": "प्रेम जोगन बन के", "Jhoomti Chali Hawa": "झूमती चली हवा",
};
