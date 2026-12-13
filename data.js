/* =====================================================================
   BELL2BELL — program ve beslenme verisi
   Programı / beslenmeyi güncellemek için yalnızca bu dosya değişir.
   Kullanıcının kayıtları (setler, ölçüler, su) telefonda saklanır, bu dosyadan etkilenmez.
   ===================================================================== */

const APP_VERSION = '1.7.0';

/* Programın başlangıcı (Pazartesi). Hafta numarası buna göre hesaplanır. */
/* Açılış cümleleri — her açılışta biri gösterilir */
const QUOTES = [
  'Gong çalana kadar bırakma.',
  'Bir raunt daha. Her zaman bir raunt daha.',
  'Merdivenler seni bekliyor. Bugün bir basamak.',
  'Düşmek var, kalkmak var. Sen kalkanlardansın.',
  'Şampiyonluk kimse bakmıyorken kazanılır.',
  'Soğuk sabah, sıcak kaslar. Kalk.',
  'Bugünkü set, 11 Ocak\'taki aynada görünecek.',
  'Yavaş ilerle ama durma.',
  'Rakibin dünkü sensin.',
  'Son set karakter setidir.',
  'Ter bugün, güç yarın.',
  'Ringe çık. Gerisi gelir.',
  'Her tekrar bir basamak. Zirvede kollarını kaldıracaksın.',
  'Ağırlık hafif olabilir, irade ağır.',
  'Kimse senin yerine koşmayacak.',
  'Yorulunca değil, bitince bırakırsın.',
];

/* Antrenman müziği — YouTube Music aramaları (uygulamada açılır) */
const MUSIC = [
  { title: 'Rocky — Orijinal Soundtrack', sub: 'Bill Conti · Gonna Fly Now, Going the Distance', q: 'Rocky original soundtrack Bill Conti', rocky: true },
  { title: 'Rocky Antrenman Montajları', sub: 'Merdiven koşusu, et dolabı, sabah 5', q: 'Rocky training montage music', rocky: true },
  { title: 'Rocky IV — 80\'ler Synth', sub: 'Hearts on Fire, No Easy Way Out, Training Montage', q: 'Rocky IV soundtrack', rocky: true },
  { title: 'Eye of the Tiger & 80\'ler Rock', sub: 'Survivor ve dönemin ring marşları', q: 'Eye of the Tiger 80s workout rock playlist', rocky: true },
  { title: 'Rocky Balboa & Creed', sub: 'Yeni nesil ring müzikleri', q: 'Creed soundtrack workout', rocky: true },
  { title: 'Boks Antrenmanı Hip Hop', sub: 'Ağır bas, sabit tempo', q: 'boxing workout hip hop playlist' },
  { title: 'Gym Phonk', sub: 'Son setler için', q: 'gym phonk playlist' },
  { title: 'Türkçe Rap — Antrenman', sub: 'Yerli enerji', q: 'Türkçe rap antrenman playlist' },
];

/* Kayıtların otomatik eşitlendiği gizli GitHub deposu */
const SYNC_REPO = 'bakiozesmenn/bell2bell-data';
const SYNC_FILE = 'kayit.json';

const PROGRAM_START = '2026-12-14';
const PROGRAM_WEEKS = 4;
const MEASURE_DAY = '2027-01-11';

/* ------------------------------------------------------------------
   Hareket kütüphanesi
   media: media/<anahtar>.mp4  ·  yt: YouTube araması için İngilizce ad
   side: sol taraf için uyarlama notu
   ------------------------------------------------------------------ */
const EX = {
  bench: {
    name: 'Dambıl bench press', yt: 'dumbbell bench press', media: 'bench', muscle: 'Göğüs · ön omuz · triceps',
    cues: ['Kürek kemiklerini geriye ve aşağıya sıkıştır, göğsü yukarıda tut.', 'Dirsekler gövdeye ~45° açıyla, dambıllar göğüs hizasına insin.', '2 sn kontrollü in, güçlü it.'],
    side: 'Sol dambılı kayışla koluna sabitle. İki kolu aynı anda indir-kaldır.',
  },
  incline: {
    name: 'Eğimli dambıl press', yt: 'incline dumbbell press', media: 'incline', muscle: 'Üst göğüs · ön omuz',
    cues: ['Bench 30° — daha dik açı işi omza kaydırır.', 'Dambılları üst göğüs hizasına indir.', 'Yukarıda dambıllar hafifçe birbirine yaklaşsın.'],
    side: 'Sol dambılı kayışla koluna sabitle.',
  },
  incline_pause: {
    name: 'Eğimli press (duraklamalı)', yt: 'paused incline dumbbell press', media: 'incline', muscle: 'Üst göğüs · ön omuz',
    cues: ['Alt noktada 1 sn tam dur — sekme yok.', 'Duraklamadan sonra patlayıcı it.', 'Bench 30°.'],
    side: 'Sol dambılı kayışla koluna sabitle.',
  },
  sh_press: {
    name: 'Oturarak dambıl omuz press', yt: 'seated dumbbell shoulder press', media: 'sh_press', muscle: 'Ön & yan omuz · triceps',
    cues: ['Bench\'i dik konuma al, sırtını yasla.', 'Kulak hizasından başla, yukarıda kolu kilitleme.', 'Karnı sık, belini kavisleme.'],
    side: 'Sol dambılı kayışla koluna sabitle.',
  },
  sh_press_1: {
    name: 'Tek kol omuz press', yt: 'single arm seated dumbbell shoulder press', media: 'sh_press', muscle: 'Ön & yan omuz',
    cues: ['Oturarak, sırt dik. Boştaki kol gövdeyi dengelesin.', 'Gövdeyi yana eğmeden it.', 'Soldan başla, sağ solun tekrarını geçmesin.'],
    side: 'Sol tarafta dambıl kayışla.', perSide: true,
  },
  lateral: {
    name: 'Lateral raise', yt: 'dumbbell lateral raise', media: 'lateral', muscle: 'Yan omuz',
    cues: ['Dirsek hafif bükük, dirsekten kaldırıyormuş gibi düşün.', 'Omuz hizasında dur, trapezi kulağa çekme.', 'İnişte 2 sn direnç.'],
    side: 'Tek tek çalış: önce sol (kayışla), sonra sağ.', perSide: true,
  },
  lateral_mech: {
    name: 'Lateral raise + yarım tekrar', yt: 'lateral raise partials', media: 'lateral', muscle: 'Yan omuz',
    cues: ['12–15 tam tekrar → 10 sn bekle → 8–10 yarım tekrar (alt yarı).', 'Yükü düşük tut; hedef yanma.', 'Gövdeyi sallama.'],
    side: 'Önce sol (kayışla), sonra sağ.', perSide: true,
  },
  db_fly: {
    name: 'Dambıl fly', yt: 'dumbbell fly', media: 'db_fly', muscle: 'Göğüs (esneme vurgulu)',
    cues: ['Düz bench, dambıllar göğsün üstünde, avuçlar birbirine bakar.', 'Dirsekler hafif bükük ve sabit; kolları yay çizerek yana aç.', 'Göğüste esneme hissedince dur (omuz hizasının altına inme), kucaklar gibi yukarı getir.'],
    side: 'Sol dambılı kayışla sabitle. Hafif başla; iki kol aynı hızda insin.',
  },
  pushup: {
    name: 'Şınav', yt: 'push up', media: 'pushup', muscle: 'Göğüs · triceps · core', bw: true,
    cues: ['Vücut baştan topuğa tek çizgi.', 'Göğüs yere bir yumruk kalana kadar in.', 'Tükenişe 2 tekrar kala bırak.'],
    side: 'Sol tarafta önkol/yumruk desteğini kullandığın şekilde.',
  },
  decline_pushup: {
    name: 'Decline şınav', yt: 'decline push up', media: 'decline_pushup', muscle: 'Üst göğüs · ön omuz · triceps', bw: true,
    cues: ['Ayaklar bench\'te ya da sandalyede, eller yerde.', 'Vücut tek çizgi; kalça düşmesin.', 'Göğüs yere yaklaşana kadar in, tükenişe 3–4 tekrar kala bırak.'],
    side: 'Sol tarafta önkol/yumruk desteğini kullandığın şekilde.',
  },
  close_pushup: {
    name: 'Dar şınav', yt: 'close grip push up', media: 'close_pushup', muscle: 'Triceps · iç göğüs', bw: true,
    cues: ['Eller omuz genişliğinden dar.', 'Dirsekler gövdeye yakın geriye gitsin.', 'Tükenişe 2 tekrar kala bırak.'],
    side: 'Sol tarafta önkol/yumruk desteğini kullandığın şekilde.',
  },
  pushdown: {
    name: 'Lastik triceps pushdown', yt: 'single arm band tricep pushdown', media: 'pushdown', muscle: 'Triceps',
    cues: ['Lastik kapının üstünde.', 'Dirsek gövdeye yapışık, sadece önkol hareket eder.', 'Aşağıda 1 sn sık.'],
    side: 'Lastiği sol önkoluna sar; önce sol.', perSide: true, band: true,
  },
  bulgarian: {
    name: 'Bulgarian split squat', yt: 'dumbbell bulgarian split squat', media: 'bulgarian', muscle: 'Quadriceps · kalça',
    cues: ['Arka ayak bench\'te, ön ayak yeterince önde.', 'Gövde hafif öne, ön dizin ayak ucu yönünde.', 'Arka diz yere yaklaşana kadar in.'],
    side: 'Dambıl sağ elde; iki bacağa da aynı tekrarı yap.', perSide: true,
  },
  rdl: {
    name: 'Dambıl Romanian deadlift', yt: 'dumbbell romanian deadlift', media: 'rdl', muscle: 'Arka bacak · kalça · bel',
    cues: ['Kalçayı geriye it, dizler hafif bükük.', 'Sırt düz, dambıllar bacağa yakın.', 'Arka bacakta gerilme hissedince yukarı.'],
    side: 'Sol dambıl kayışla.',
  },
  hip_thrust: {
    name: 'Bench hip thrust', yt: 'dumbbell hip thrust bench', media: 'hip_thrust', muscle: 'Kalça',
    cues: ['Sırtın üst kısmı bench\'te, dambıl kalçada.', 'Yukarıda kalçayı 1 sn sık.', 'Çene göğse yakın, beli aşırı kavisleme.'],
    side: 'Dambılı sağ elle kalçada tut.',
  },
  plank: {
    name: 'Plank', yt: 'plank', media: 'plank', muscle: 'Core', timed: true,
    cues: ['Önkollar yerde, dirsek omuz altında.', 'Kalçayı düşürme, kaldırma.', 'Karnı ve kalçayı sık, nefes almaya devam et.'],
  },
  leg_raise: {
    name: 'Lying leg raise', yt: 'lying leg raise', media: 'leg_raise', muscle: 'Alt karın', bw: true,
    cues: ['Bel yere/bench\'e bastırılmış kalsın.', 'Bacakları kontrollü indir.', 'Bel kalkıyorsa dizleri bük.'],
  },
  dead_bug: {
    name: 'Dead bug', yt: 'dead bug exercise', media: 'dead_bug', muscle: 'Core', bw: true,
    cues: ['Bel yere yapışık.', 'Karşı kol ve bacağı yavaşça uzat.', 'Nefesi verirken uzat.'],
    perSide: true,
  },
  cs_row: {
    name: 'Göğüs destekli dambıl row', yt: 'chest supported dumbbell row', media: 'cs_row', muscle: 'Sırt ortası · lat · arka omuz',
    cues: ['Bench 30–45°, yüzüstü yat; göğüs bench\'ten kalkmasın.', 'Dirsekleri kalçaya doğru çek.', 'Yukarıda kürek kemiklerini 1 sn sık.'],
    side: 'Sol dambıl kayışla.',
  },
  row1: {
    name: 'Tek kol dambıl row', yt: 'one arm dumbbell row', media: 'row1', muscle: 'Lat · sırt ortası',
    cues: ['Bir dizin ve destek kolun bench\'te, sırt düz.', 'Dambılı kalçaya doğru çek.', 'Altta tam esnet.'],
    side: 'Sol çekişte dambıl kayışla, sol önkolunla bench\'e destek al.', perSide: true,
  },
  band_pulldown: {
    name: 'Lastik tek kol lat pulldown', yt: 'single arm band lat pulldown kneeling', media: 'band_pulldown', muscle: 'Lat',
    cues: ['Lastik kapının üstünde, diz çök.', 'Dirseği kaburgana doğru aşağı çek.', 'Yukarıda latı tam esnet.'],
    side: 'Lastiği sol önkoluna sar; önce sol.', perSide: true, band: true,
  },
  rev_fly: {
    name: 'Yüzüstü reverse fly', yt: 'incline prone reverse fly', media: 'rev_fly', muscle: 'Arka omuz · üst sırt',
    cues: ['Eğimli bench\'te yüzüstü.', 'Kolları yana aç, dirsek hafif bükük.', 'Hafif yükle, kontrollü.'],
    side: 'Sol dambıl kayışla.',
  },
  db_curl: {
    name: 'Dambıl curl', yt: 'dumbbell curl', media: 'db_curl', muscle: 'Biceps',
    cues: ['Dirsek gövdenin yanında sabit.', 'Yukarıda bileği hafif dışa çevir.', '2 sn inişle bitir.'],
    side: 'Tek tek: önce sol (kayışla), sağ solun tekrarını geçmesin.', perSide: true,
  },
  band_curl: {
    name: 'Lastik curl', yt: 'band bicep curl door anchor', media: 'band_curl', muscle: 'Biceps',
    cues: ['Lastik kapının altında.', 'Dirsekler sabit, sadece önkol.', 'Yukarıda 1 sn sık.'],
    side: 'Lastiği sol önkoluna sar; önce sol.', perSide: true, band: true,
  },
  hammer: {
    name: 'Hammer curl', yt: 'hammer curl', media: 'hammer', muscle: 'Brachialis · önkol · biceps',
    cues: ['Avuçlar birbirine bakar.', 'Dirsek sabit, sallanma yok.', 'Kontrollü iniş.'],
    side: 'Tek tek: önce sol (kayışla).', perSide: true,
  },
  band_row: {
    name: 'Oturarak lastik row', yt: 'seated band row door anchor', media: 'band_row', muscle: 'Sırt ortası · lat',
    cues: ['Lastik kapının altında; yere otur, dizler hafif bükük.', 'Göğsü dik tut, dirsekleri gövdene yakın geriye çek.', 'Sonda kürek kemiklerini 1 sn sık, yavaş bırak.'],
    side: 'Lastiği sol önkoluna sar. İki kol birlikte ya da tek tek (soldan) çekebilirsin.', band: true,
  },
  sa_pulldown: {
    name: 'Lastik düz kol pulldown', yt: 'band straight arm pulldown', media: 'sa_pulldown', muscle: 'Lat',
    cues: ['Lastik kapının üstünde; hafif öne eğil.', 'Kollar düz ve kapalı, eller kalçana doğru aşağı süpürsün.', 'Aşağıda latları sık, yukarıda tam esnet.'],
    side: 'Lastiği sol önkoluna sar; iki kol birlikte.', band: true,
  },
  face_pull: {
    name: 'Lastik face pull', yt: 'band face pull', media: 'face_pull', muscle: 'Arka omuz · üst sırt',
    cues: ['Lastik kapının üstünde ya da yüz hizasında.', 'Kolları AÇARAK yüzüne doğru çek, dirsekler yukarıda.', 'Sonda kürek kemiklerini sık, 1 sn bekle.'],
    side: 'Lastiği sol önkoluna sar; iki kol birlikte.', band: true,
  },
  band_crunch: {
    name: 'Lastik crunch', yt: 'band kneeling crunch door anchor', media: 'band_crunch', muscle: 'Karın (üst ve orta)',
    cues: ['Lastik kapının üstünde; kapıya dönük diz çök.', 'Kalça sabit kalsın — karnını büzerek dirseklerini dizlerine doğru indir.', 'Altta 1 sn sık, yukarı yavaş dön. Kollarla değil karınla çek.'],
    side: 'Lastiği iki önkoluna / ensene sar; sol el gerekmez.', band: true,
  },
  z2: {
    name: 'Z2 kardiyo', yt: 'zone 2 cardio walking', media: null, muscle: 'Kondisyon · yağ yakımı', cardio: true,
    cues: ['Tempolu yürüyüş, merdiven ya da yerinde adım.', 'Nabız 116–135 bpm.', 'Konuşabilecek ama şarkı söyleyemeyecek tempo.'],
  },
  /* ısınma */
  arm_circles: { name: 'Kol çevirme', yt: 'arm circles', media: 'arm_circles', muscle: 'Omuz', bw: true, cues: ['10 ileri + 10 geri.'] },
  ext_rot: { name: 'Lastik dış rotasyon', yt: 'band external rotation', media: 'ext_rot', muscle: 'Rotator cuff', bw: true, cues: ['Dirsek gövdeye yapışık, önkolu dışa aç.', 'Kol başına 15.'], perSide: true, band: true },
};

const WARMUP = [
  { t: '2 dk tempolu yürüyüş / jumping jack' },
  { ex: 'arm_circles', t: 'Kol çevirme · 10 ileri + 10 geri' },
  { ex: 'ext_rot', t: 'Lastik dış rotasyon · 15 / kol' },
  { ex: 'pushup', t: 'Scapular şınav · 10 (sadece kürek kemikleri)' },
  { t: 'İlk harekette 2 hazırlık seti: hafif × 10, orta × 5' },
];

/* ------------------------------------------------------------------
   Günler.  sets · reps ('8-12' ya da süre için '30-45s') · rest (sn)
   ------------------------------------------------------------------ */
const DAYS = {
  A: {
    title: 'Göğüs + Omuz', short: 'İtme', min: 55, color: 'lime',
    items: [
      { ex: 'bench', sets: 4, reps: '8-12', rest: 120 },
      { ex: 'incline', sets: 3, reps: '10-12', rest: 90 },
      { ex: 'db_fly', sets: 3, reps: '12-15', rest: 60 },
      { ex: 'sh_press', sets: 3, reps: '8-12', rest: 90 },
      { ex: 'lateral', sets: 4, reps: '12-20', rest: 60 },
      { ex: 'pushdown', sets: 3, reps: '12-15', rest: 45 },
    ],
  },
  B: {
    title: 'Alt vücut + Core', short: 'Bacak', min: 45, color: 'coral',
    items: [
      { ex: 'bulgarian', sets: 3, reps: '8-12', rest: 90 },
      { ex: 'rdl', sets: 3, reps: '10-12', rest: 90 },
      { ex: 'hip_thrust', sets: 3, reps: '12-15', rest: 60 },
      { ex: 'band_crunch', sets: 3, reps: '12-15', rest: 45 },
      { ex: 'plank', sets: 3, reps: '30-45s', rest: 45 },
      { ex: 'leg_raise', sets: 3, reps: '10-15', rest: 45 },
      { ex: 'z2', sets: 1, reps: '15-20dk', rest: 0 },
    ],
  },
  C: {
    title: 'Sırt + Kol', short: 'Çekme', min: 55, color: 'sky',
    items: [
      { ex: 'cs_row', sets: 4, reps: '10-12', rest: 90 },
      { ex: 'band_row', sets: 3, reps: '12-15', rest: 60 },
      { ex: 'band_pulldown', sets: 3, reps: '12-15', rest: 60 },
      { ex: 'sa_pulldown', sets: 3, reps: '12-15', rest: 60 },
      { ex: 'face_pull', sets: 3, reps: '15-20', rest: 45 },
      { ex: 'band_curl', sets: 3, reps: '12-15', rest: 45 },
      { ex: 'pushdown', sets: 3, reps: '12-15', rest: 45 },
    ],
  },
  D: {
    title: 'Üst vücut hacim', short: 'Üst', min: 60, color: 'violet',
    items: [
      { ex: 'incline_pause', sets: 3, reps: '8-10', rest: 120 },
      { ex: 'row1', sets: 3, reps: '10-12', rest: 60 },
      { ex: 'sh_press_1', sets: 3, reps: '10-12', rest: 60 },
      { ex: 'bench', sets: 3, reps: '10-12', rest: 90 },
      { ex: 'lateral_mech', sets: 3, reps: '12-15+½', rest: 60 },
      { ex: 'face_pull', sets: 2, reps: '15-20', rest: 45 },
      { ex: 'band_curl', sets: 3, reps: '12-15', rest: 45 },
      { ex: 'pushdown', sets: 3, reps: '12-15', rest: 45 },
      { ex: 'band_crunch', sets: 2, reps: '15-20', rest: 45 },
      { ex: 'z2', sets: 1, reps: '15-20dk', rest: 0, optional: true },
    ],
  },
};
const ROTATION = ['A', 'B', 'C', 'D'];

/* Haftalık takvim — anahtar: 0 Pazar, 1 Pazartesi … 6 Cumartesi */
const SCHEDULE = { 1: 'A', 2: 'B', 4: 'C', 6: 'D' };

/* Sabah rutini: itiş günleri (Pzt, Cmt) ve ertesi günleri (Sal, Paz) yok — toparlanma */
const MORNING = {
  title: 'Sabah rutini',
  days: [3, 4, 5],
  items: [
    { ex: 'decline_pushup', sets: 2, reps: '3–4 tekrar kala' },
    { ex: 'pushup', sets: 2, reps: '3–4 tekrar kala' },
    { ex: 'plank', sets: 2, reps: '60 sn' },
  ],
  note: 'Önce 1 dk kol çevirme. Şınavları tükenişe 3–4 tekrar kala bitir. A günündeki bench tekrarların düşerse ya da omuz önü ağrırsa sabah şınavını bırak.',
};

/* Haftalık ilerleme. extraSets: günün ilk N hareketine +1 set */
const WEEKS = [
  { n: 1, rir: 3, title: 'Öğren', text: 'Her sette 3 tekrar daha yapabilecekken bırak. Yükü bul, formu oturt.' },
  { n: 2, rir: 2, title: 'Sıkılaştır', text: 'Aynı yük, 2 tekrar kala bırak. Tekrar aralığının üst sınırına çık.' },
  { n: 3, rir: 1.5, title: 'Yükle', text: 'Tüm setlerde üst sınıra ulaştıysan yükü artır. Dambıl son ağırlıktaysa indirmeyi 3 saniyeye çıkar, alt noktada 1 sn bekle ya da 1 set ekle.' },
  { n: 4, rir: 1, title: 'Zirve', text: 'Her günün ilk 2 hareketine +1 set. Son seti tükenişe kadar götürebilirsin.', extraSets: 2 },
];

const RULES = [
  'Pazartesi A · Salı B · Perşembe C · Cumartesi D. Çarşamba, Cuma, Pazar dinlenme.',
  'Bir günü kaçırırsan bir sonraki boş günde yap, sonra takvime dön. 3 gün üst üste antrenman olmasın.',
  'Sabah şınav + plank: Çarşamba, Perşembe, Cuma (itiş günleri ve ertesi günler yok).',
  'Tek taraflı harekette SOLDAN başla; sağ, solun tekrarını geçmesin.',
  'Her gün 8–10 bin adım · 5 g kreatin · ~3 L su.',
];

/* ------------------------------------------------------------------
   Beslenme
   ------------------------------------------------------------------ */
const NUTRITION = {
  targets: { kcal: 2250, protein: 155, fat: 70, carb: 240 },
  water: 12, /* bardak (250 ml) ≈ 3 L */
  home: [
    { meal: 'Kahvaltı', time: '5 dk', kcal: 670, p: 45, title: 'Yulaf kasesi',
      items: ['80 g yulaf', '300 ml süt', '1 ölçek protein tozu', '1 muz'],
      note: 'Akşamdan buzdolabına koy; sabah hazır. Alternatif: 3 yumurta + 2 dilim tam buğday ekmeği + salatalık.' },
    { meal: 'Öğle', time: '5 dk', kcal: 600, p: 50, title: 'Pazar kutusu',
      items: ['150 g pişmiş tavuk', '150 g bulgur ya da pirinç pilavı', 'Donuk sebze', '1 yk zeytinyağı'],
      note: 'Pazar hazırlığından bir kutu ısıt.' },
    { meal: 'Ara öğün', time: '2 dk', kcal: 250, p: 25, title: 'Yoğurt + lor',
      items: ['200 g yoğurt', '100 g lor (bal / tarçın)'],
      note: 'Alternatif: 2 haşlanmış yumurta + 1 meyve.' },
    { meal: 'Akşam', time: '30 dk', kcal: 650, p: 40, title: 'Rotasyondan', dinner: true },
  ],
  office: [
    { meal: 'Çıkmadan önce', time: '1 dk', kcal: 270, p: 34, title: 'Protein shake',
      items: ['300 ml süt', '1 ölçek protein tozu'], note: 'Kahvaltı değil ama sabah proteinini alırsın.' },
    { meal: 'Öğle (dışarıda)', time: '', kcal: 700, p: 45, title: 'Izgara tabak',
      items: ['Tabağın yarısı et / tavuk / köfte', 'Yarım porsiyon pilav ya da bulgur', 'Salata'],
      note: 'Esnaf lokantası ya da ızgara. Döner ise porsiyon (dürüm değil). Hamur işi ve kızartmayı az tut.' },
    { meal: 'Ofiste ara öğün', time: '', kcal: 250, p: 8, title: 'Meyve + kuruyemiş',
      items: ['1 meyve (muz / mandalina)', '30 g çiğ fındık, badem ya da fıstık'], note: 'Sabahtan çantana koy; öğleden sonra açlığını keser.' },
    { meal: 'Akşam', time: '30 dk', kcal: 650, p: 40, title: 'Rotasyondan', dinner: true },
    { meal: 'Akşam ara öğün', time: '2 dk', kcal: 250, p: 25, title: 'Yoğurt + lor', items: ['200 g yoğurt', '100 g lor (bal / tarçın)'] },
  ],
  dinners: [
    { title: 'Tavuk sote', side: 'Bulgur pilavı · yoğurt' },
    { title: 'Kırmızı mercimek çorbası', side: '3 yumurtalı menemen · ekmek' },
    { title: 'Ton balıklı makarna', side: '2 kutu ton · domates sos' },
    { title: 'Tavuklu ıspanak / patates', side: 'Yoğurt' },
    { title: 'Fırında tavuk + patates', side: 'Salata' },
    { title: 'Nohut / kuru fasulye', side: 'Pirinç pilavı · yoğurt' },
    { title: 'Fırında yumurtalı ıspanak / lorlu omlet', side: 'Salata' },
  ],
  prep: [
    '1 kg tavuğu baharatla, 200°C fırında 25 dk → 5 kutuya böl.',
    '2 su bardağı bulgur pişir.',
    '4 yumurta haşla.',
    'Bu sırada akşam için mercimek çorbası pişsin.',
  ],
  notes: [
    'Protein en önemli kalem: günde 150–160 g. Ev ve ofis günü planları bunu karşılıyor.',
    'Hedef 2250 kcal, tahmini harcama ~2450–2600 → günde ~250–350 kcal açık. Haftada ~0,25–0,4 kg kayıp: kas korunurken yağ gider.',
    'Antrenman günü: 1–2 saat önce muz + yoğurt; antrenmandan sonra akşam yemeği (karbonhidrat + protein).',
    'Kilo haftada 0,75 kg\'dan hızlı düşüyor ya da setlerde güç düşüyorsa: günde +200 kcal (ör. +50 g pirinç/bulgur ya da +1 muz).',
    '2–3 hafta kilo ve bel hiç değişmiyorsa: günde −150 kcal (ekmek ya da yağı azalt). Proteine dokunma.',
    'Ayda bel 1–2 cm düşerken kol ve göğüs sabit kalıyor ya da artıyorsa doğru yoldayız.',
  ],
  shopping: {
    weekly: [
      'Yumurta 30\'lu × 1', 'Tavuk göğüs / but 1,5–1,7 kg', 'Tavuk baget 1 kg', 'Ton balığı 2 kutu',
      'Süt 3 L', 'Yoğurt 2 kg', 'Lor peyniri 350–500 g', 'Tam buğday ekmeği × 2', 'Muz 1 kg',
      'Mandalina / elma 1 kg', 'Patates 2 kg', 'Soğan 1 kg', 'Ispanak 1 kg', 'Salatalık', 'Donuk sebze 450 g–1 kg',
    ],
    monthly: [
      'Yulaf 1 kg', 'Bulgur 1 kg', 'Pirinç 1 kg', 'Makarna 500 g', 'Kırmızı mercimek 1 kg',
      'Nohut / kuru fasulye', 'Çiğ fındık / badem / fıstık 250 g', 'Zeytinyağı 1 L', 'Salça', 'Bal', 'Baharat (pul biber, kimyon, kekik)',
    ],
    budget: 'Haftalık 2000 TL (takviyeler hariç)',
  },
};
