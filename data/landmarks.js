// Real landmarks around Flatiron / NoMad / Chelsea and downtown Jersey City (Grove St) —
// big, easy to spot things you can find a place by. Anywhere else, Walkie looks them up
// on OpenStreetMap when you open a place (walk-core.js, fetchOsmLandmarks).
// Walkie shows the nearest few (within ~250 m) on a place's card and on the map.
// Coordinates are the landmark's entrance or centre, good to ~20 m.
// `art` is a little isometric 3D drawing of it (img/landmarks/, made for Walkie).
const LANDMARKS = [
  { name: 'Flatiron Building', art: 'img/landmarks/flatiron.svg', zh: '熨斗大楼', icon: '🏛', lat: 40.74110, lng: -73.98970 },
  { name: 'Madison Square Park', art: 'img/landmarks/park.svg', zh: 'Madison Square 公园', icon: '🌳', lat: 40.74200, lng: -73.98770 },
  { name: 'MetLife clock tower', art: 'img/landmarks/metlife.svg', zh: 'MetLife 钟楼', icon: '🕰', lat: 40.74120, lng: -73.98730 },
  { name: 'New York Life Building (gold top)', art: 'img/landmarks/nylife.svg', zh: '纽约人寿大楼（金色塔顶）', icon: '🏛', lat: 40.74320, lng: -73.98620 },
  { name: 'Eataly', art: 'img/landmarks/market.svg', zh: 'Eataly 意大利超市', icon: '🛒', lat: 40.74220, lng: -73.98980 },
  { name: 'Shake Shack (the original)', art: 'img/landmarks/kiosk.svg', zh: 'Shake Shack 第一家店', icon: '🍔', lat: 40.74140, lng: -73.98820 },
  { name: 'Worth Square obelisk', art: 'img/landmarks/obelisk.svg', zh: 'Worth 广场方尖碑', icon: '🗿', lat: 40.74320, lng: -73.98910 },
  { name: 'Theodore Roosevelt Birthplace', art: 'img/landmarks/brownstone.svg', zh: '西奥多·罗斯福故居', icon: '🏠', lat: 40.73870, lng: -73.98930 },
  { name: 'ABC Carpet & Home', art: 'img/landmarks/store.svg', zh: 'ABC Carpet & Home 家居店', icon: '🛋', lat: 40.73810, lng: -73.98970 },
  { name: 'Church of the Holy Communion (Limelight)', art: 'img/landmarks/church.svg', zh: '圣餐教堂（Limelight）', icon: '⛪', lat: 40.74090, lng: -73.99400 },
  { name: '23 St station · R W', art: 'img/landmarks/subway.svg', zh: '23 街地铁站 · R W 线', icon: '🚇', lat: 40.74130, lng: -73.98930 },
  { name: '23 St station · 6', art: 'img/landmarks/subway.svg', zh: '23 街地铁站 · 6 号线', icon: '🚇', lat: 40.73960, lng: -73.98660 },
  { name: '23 St station · F M · PATH', art: 'img/landmarks/subway.svg', zh: '23 街地铁站 · F M 线 · PATH', icon: '🚇', lat: 40.74290, lng: -73.99290 },
  { name: '18 St station · 1', art: 'img/landmarks/subway.svg', zh: '18 街地铁站 · 1 号线', icon: '🚇', lat: 40.74100, lng: -73.99790 },
  { name: 'Gramercy Park', art: 'img/landmarks/park.svg', zh: 'Gramercy 公园', icon: '🌳', lat: 40.73770, lng: -73.98610 },
  // Downtown Jersey City, around Grove St (home)
  { name: 'Grove St PATH station', art: 'img/landmarks/path.svg', zh: 'Grove St PATH 站', icon: '🚆', lat: 40.71950, lng: -74.04310 },
  { name: 'Newark Ave pedestrian plaza', art: 'img/landmarks/plaza.svg', zh: 'Newark Ave 步行街', icon: '🏮', lat: 40.72040, lng: -74.04430 },
  { name: 'Jersey City City Hall (gold dome)', art: 'img/landmarks/cityhall.svg', zh: '泽西市政厅（金色圆顶）', icon: '🏛', lat: 40.71798, lng: -74.04330 },
  { name: 'Van Vorst Park', art: 'img/landmarks/park.svg', zh: 'Van Vorst 公园', icon: '🌳', lat: 40.71861, lng: -74.04806 },
  { name: 'Hamilton Park', art: 'img/landmarks/park.svg', zh: 'Hamilton 公园', icon: '🌳', lat: 40.72750, lng: -74.04500 },
  { name: 'Trump Bay Street (50-floor glass tower)', art: 'img/landmarks/glasstower.svg', zh: 'Trump Bay Street（50 层玻璃大楼）', icon: '🏙', lat: 40.71969, lng: -74.03562 },
  { name: 'Colgate Clock (on the river)', art: 'img/landmarks/clock.svg', zh: 'Colgate 大钟（河边）', icon: '🕰', lat: 40.71203, lng: -74.03389 },
  { name: 'Empire State Building', art: 'img/landmarks/empire.svg', zh: '帝国大厦', icon: '🏙', lat: 40.74840, lng: -73.98570 },
];
