// Extra content for the places near 23rd St: photos, a short hook, why it's worth going, what to try.
// Keyed by the place's exact name. Photos were collected from the web for a class demo
// (see README → Photo credits). Facts come from Time Out, The Infatuation, the Michelin Guide,
// Secret NYC and the venues' own pages (checked Dec 2026). Prices come from Google Maps' price ranges and
// recent reviews — they change, so the app labels them as approximate.
const PLACE_EXTRAS = {
  'SALSWEE': {
    find: { en: 'West side of 5th Ave between 22nd and 23rd — right across the avenue from the Flatiron Building. Look for the baguette-shaped door handles.', zh: '在第五大道西侧、22 和 23 街之间，正对着马路对面的熨斗大楼。门把手是法棍形状的。' },
    price: { min: 10, max: 20, label: { en: '$10–20 per person', zh: '人均 $10–20' }, detail: { en: 'Mousse cakes $7–10 · croissants ~$5.50 · espresso $4', zh: '慕斯蛋糕 $7–10 · 可颂约 $5.5 · 浓缩咖啡 $4' } },
    photos: ['img/places/salswee-2.jpg', 'img/places/salswee-1.jpg'],
    hook: { en: 'mousse cakes shaped like mangoes and mushrooms', zh: '做成芒果和小蘑菇样子的慕斯蛋糕' },
    why: {
      en: 'French-Asian pastry shop on Fifth Ave. The mousse cakes look like real fruit and mushrooms — almost too pretty to eat. They sell out, so go early.',
      zh: '第五大道上的法式亚洲甜点店。慕斯蛋糕做成水果和小蘑菇的样子，好看到舍不得吃。卖得很快，早点去。',
    },
    try: { en: 'Mango mousse + a jasmine latte', zh: '芒果慕斯 + 茉莉拿铁' },
  },
  'Lysée': {
    find: { en: 'On E 21st St between Broadway and Park Ave South — a quiet, white gallery-like front, two blocks south of Madison Square Park.', zh: '在东 21 街、百老汇和 Park Ave South 之间，白色画廊一样的店面，在 Madison Square 公园南边两个街口。' },
    price: { min: 20, max: 30, label: { en: '$20–30 per person', zh: '人均 $20–30' }, detail: { en: 'Pastries $15–18 (Corn $18) · drinks ~$10', zh: '甜点 $15–18（玉米 $18）· 饮料约 $10' } },
    photos: ['img/places/lysee-1.jpg', 'img/places/lysee-2.jpg'],
    hook: { en: 'the corn cake that went viral', zh: '那个爆红的玉米蛋糕' },
    why: {
      en: 'Chef Eunji Lee’s “gallery of confections” — French technique, Korean flavors, displayed like art. Sweets only, and there can be a line.',
      zh: '主厨 Eunji Lee 的「甜点画廊」：法式手法加韩国味道，甜点像艺术品一样摆着。只卖甜点，可能要排队。',
    },
    try: { en: 'Corn mousse cake', zh: '玉米慕斯蛋糕' },
  },
  'Tenjou': {
    find: { en: 'On W 23rd St, half a block west of 5th Ave — walk past Eataly and the Flatiron Building corner.', zh: '在西 23 街、第五大道往西半个街口，经过 Eataly 和熨斗大楼那个路口就到。' },
    price: { min: 20, max: 30, label: { en: '$20–30 per person', zh: '人均 $20–30' } },
    photos: ['img/places/tenjou-1.jpg'],
    hook: { en: 'omurice and tonkotsu ramen at a cozy counter', zh: '小吧台上的蛋包饭和豚骨拉面' },
    why: {
      en: 'Cozy Japanese spot with counter seats and an open kitchen. People come for the omurice and the Tokyo tonkotsu ramen.',
      zh: '有吧台座位和开放厨房的日式小店。大家来吃蛋包饭和东京豚骨拉面。',
    },
    try: { en: 'Omurice', zh: '蛋包饭' },
  },
  'Dim Sum Sam－金满庭粤菜餐厅': {
    find: { en: 'On E 23rd St facing the south side of Madison Square Park, a short walk east of the MetLife clock tower.', zh: '在东 23 街，正对 Madison Square 公园的南边，从 MetLife 钟楼往东走一点就到。' },
    price: { min: 10, max: 20, label: { en: '$10–20 per person', zh: '人均 $10–20' } },
    photos: ['img/places/dimsumsam-2.jpg', 'img/places/dimsumsam-1.jpg'],
    hook: { en: 'quick dim sum right on 23rd', zh: '23 街上的快手点心' },
    why: {
      en: 'Sleek, quick dim sum on 23rd St — order at the counter and eat the dumplings and buns while they’re hot. Good between classes.',
      zh: '23 街上干净利落的点心店，在柜台点餐，虾饺和包子趁热吃。适合两节课之间来一顿。',
    },
    try: { en: 'Shrimp dumplings + BBQ pork buns', zh: '虾饺 + 叉烧包' },
  },
  'NAR | Modern Turkish & Mediterranean': {
    find: { en: 'On E 20th St, next door to the Theodore Roosevelt Birthplace (a brownstone with flags).', zh: '在东 20 街，就在西奥多·罗斯福故居（挂着旗子的褐石房子）隔壁。' },
    price: { min: 50, max: 100, label: { en: '$50–100 per person', zh: '人均 $50–100' } },
    photos: ['img/places/nar-1.jpg', 'img/places/nar-2.jpg'],
    hook: { en: 'modern Turkish with turquoise banquettes', zh: '绿松石色座椅的现代土耳其菜' },
    why: {
      en: 'Regional Turkish dishes, reimagined, in a whitewashed room with turquoise banquettes. Nice for a sit-down dinner with friends.',
      zh: '把土耳其各地的家乡菜重新做了一遍，白墙配绿松石色座椅。适合跟朋友好好吃一顿晚饭。',
    },
    try: { en: 'Quail skewers + kazandibi for dessert', zh: '烤鹌鹑串 + 甜点 kazandibi' },
  },
  'TOWA': {
    find: { en: 'On W 26th St between 6th Ave and Broadway, on the same block as Hill Country.', zh: '在西 26 街、第六大道和百老汇之间，跟 Hill Country 在同一个街区。' },
    price: { min: 100, max: 150, label: { en: '$100+ per person', zh: '人均 $100 以上' }, detail: { en: 'Counter omakase was $100 (2022)', zh: '吧台 omakase 曾是 $100（2022 年）' } },
    photos: ['img/places/towa-1.jpg', 'img/places/towa-2.jpg'],
    hook: { en: 'a quiet, Michelin-listed Japanese counter', zh: '米其林指南里的安静日式吧台' },
    why: {
      en: 'Contemporary, kaiseki-inspired Japanese with low lights and warm wood — listed in the Michelin Guide. Sit at the counter.',
      zh: '受怀石料理启发的现代日料，灯光很暗、木头很暖，在米其林指南里。推荐坐吧台。',
    },
    try: { en: 'Sake-kasu cheesecake with yuzu honey', zh: '酒粕芝士蛋糕配柚子蜂蜜' },
  },
  'Hill Country Barbecue Market': {
    find: { en: 'On W 26th St between 6th Ave and Broadway — look for the big neon "Barbecue & Live Music" sign.', zh: '在西 26 街、第六大道和百老汇之间，找那块很大的「Barbecue & Live Music」霓虹招牌。' },
    price: { min: 20, max: 60, label: { en: '$20–60 per person', zh: '人均 $20–60' } },
    photos: ['img/places/hillcountry-1.jpg', 'img/places/hillcountry-2.jpg'],
    hook: { en: 'Texas barbecue and live music', zh: '德州烧烤加现场音乐' },
    why: {
      en: 'Texas-style barbecue: brisket and ribs by the pound on butcher paper, with live music downstairs. Big, loud and fun with a group.',
      zh: '德州风味烧烤：牛胸肉和排骨按磅卖，铺在牛皮纸上，楼下还有现场音乐。人多一起去很热闹。',
    },
    try: { en: 'Brisket + cornbread', zh: '牛胸肉 + 玉米面包' },
  },
  'Ten Ichi Mart': {
    find: { en: 'Right next door to SALSWEE on 5th Ave, across from the Flatiron Building.', zh: '就在第五大道 SALSWEE 隔壁，对面是熨斗大楼。' },
    price: { min: 5, max: 15, est: true, label: { en: '≈ $5–15 (est.)', zh: '约 $5–15（估计）' } },
    at: '178 5th Ave', // the 23rd St branch only
    photos: ['img/places/tenichi-2.jpg'],
    hook: { en: 'onigiri and snacks, steps from 23rd St', zh: '23 街旁边的饭团和零食' },
    why: {
      en: 'Small Japanese grocery with onigiri, bento, snacks and drinks — the easiest quick bite near school.',
      zh: '日本小超市，有饭团、便当、零食和饮料，是学校附近最方便的快速一餐。',
    },
    try: { en: 'An onigiri + a bottle of tea', zh: '一个饭团 + 一瓶茶' },
  },
  'Madison Square Park': {
    find: { en: 'Between 23rd and 26th St, from 5th Ave/Broadway to Madison Ave. The Flatiron Building is at its southwest corner; the original Shake Shack is inside, near 23rd St.', zh: '在 23 到 26 街之间，第五大道／百老汇到 Madison 大道。熨斗大楼在公园西南角，第一家 Shake Shack 就在公园里靠 23 街那边。' },
    price: { min: 0, max: 0, label: { en: 'Free', zh: '免费' } },
    photos: ['img/places/madisonsq-2.jpg', 'img/places/madisonsq-3.jpg', 'img/places/madisonsq-1.jpg'],
    hook: { en: 'lawns, a fountain and the Flatiron view', zh: '草坪、喷泉和熨斗大楼的风景' },
    why: {
      en: 'A green break between Flatiron and NoMad — lawns, a fountain, rotating public art, and the classic view of the Flatiron Building.',
      zh: '熨斗区和 NoMad 之间的一片绿地：草坪、喷泉、不定期更换的公共艺术，还有看熨斗大楼最经典的角度。',
    },
    try: { en: 'Sit by the fountain with a coffee', zh: '买杯咖啡，坐在喷泉边' },
  },
  'National Museum of Mathematics': {
    find: { en: 'On 6th Ave at W 19th St, in Chelsea — a block south of the old Church of the Holy Communion (Limelight).', zh: '在切尔西的第六大道和西 19 街路口，圣餐教堂（Limelight）往南一个街口。' },
    price: { min: 11, max: 17, label: { en: '$17 · students $11', zh: '$17 · 学生 $11' }, detail: { en: 'Adults $17 · students, seniors and kids $11', zh: '成人 $17 · 学生、老人和儿童 $11' } },
    photos: ['img/places/momath-1.jpg', 'img/places/momath-3.jpg', 'img/places/momath-2.jpg'],
    hook: { en: 'ride a trike with square wheels', zh: '骑一辆方形轮子的三轮车' },
    why: {
      en: 'A hands-on math museum. Ride the square-wheeled trike and play on the glowing floor — fun even if you don’t like math.',
      zh: '可以动手玩的数学博物馆。骑方形轮子的三轮车、在会发光的地板上玩，就算不喜欢数学也很好玩。',
    },
    try: { en: 'The square-wheeled trike', zh: '方形轮子三轮车' },
  },
};
