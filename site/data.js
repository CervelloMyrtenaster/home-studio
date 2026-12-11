const rooms = [
  {
    id: "living", name: "客廳", zone: "公共空間", pin: [619, 359], studioPin: [561, 294], bounds: [532, 269, 719, 441],
    shape: [[518, 263], [730, 263], [730, 452], [518, 452]],
    next: ["hall", "balcony", "dining"],
    photos: [
      ["132812", "由餐廳望向客廳", "沿著公領域往前，可看見客廳的落地窗。", "50% 52%"],
      ["132747", "視線朝向落地窗", "落地窗連接客廳陽台。", "50% 50%"],
      ["132753", "客廳側牆與走道口", "由客廳一側可通往兩間臥室。"],
      ["132757", "客廳側牆近景", "查看牆面與較低位置的插座。", "50% 67%"],
    ],
  },
  {
    id: "dining", name: "玄關・餐廳", zone: "公共空間", pin: [613, 130], studioPin: [576, 88], bounds: [537, 65, 719, 205],
    shape: [[518, 54], [653, 54], [653, 37], [730, 37], [730, 263], [518, 263], [518, 205]],
    next: ["living", "hall"],
    photos: [
      ["141212", "從室內回望玄關", "餐廳位於入口與客廳之間。", "50% 58%"],
      ["141209", "玄關入口近景", "回望入戶門與鄰近牆面。", "50% 55%"],
      ["141207", "玄關側牆", "查看入口一側的牆面。", "50% 63%"],
    ],
  },
  {
    id: "hall", name: "走道", zone: "室內動線", pin: [421, 233],
    shape: [[334, 205], [518, 205], [518, 263], [334, 263]],
    next: ["main", "small", "kitchen", "bath", "living"],
    photos: [["132823", "由公領域走向臥室", "走道連接臥室、廚房與客用浴室。", "50% 52%"]],
  },
  {
    id: "main", name: "主臥室", zone: "私領域", pin: [240, 368], studioPin: [208, 259], bounds: [120, 304, 345, 479],
    shape: [[176, 193], [353, 193], [353, 488], [111, 488], [111, 294], [176, 294]],
    next: ["ensuite", "hall"],
    photos: [
      ["132936", "由房門望向主臥窗", "房內鋪有木紋地板，右側通往主臥浴室。", "50% 55%"],
      ["132955", "主臥窗景", "近距離查看窗邊與採光。", "50% 52%"],
      ["133014", "主臥內側", "回看主臥靠門的一側。", "50% 64%"],
    ],
  },
  {
    id: "small", name: "小臥室", zone: "私領域", pin: [429, 363], studioPin: [391, 295], bounds: [363, 274, 508, 441],
    shape: [[353, 263], [518, 263], [518, 452], [353, 452]],
    next: ["hall"],
    photos: [
      ["132929", "由門口望向小臥室", "可查看房內採光與木紋地板。", "50% 58%"],
      ["132925", "窗與相鄰牆面", "由另一角度查看窗邊。", "50% 58%"],
      ["132909", "小臥室窗景", "近看窗戶與窗下空間。", "50% 54%"],
    ],
  },
  {
    id: "kitchen", name: "廚房", zone: "機能空間", pin: [303, 127], bounds: [201, 106, 397, 151],
    shape: [[186, 54], [405, 54], [405, 205], [353, 205], [353, 193], [186, 193]],
    next: ["service", "hall"],
    photos: [
      ["134325", "由入口看向廚房", "廚房內側的玻璃門通往工作陽台。", "50% 58%"],
      ["134319", "廚具與流理台", "查看爐台、水槽與櫃體位置。", "50% 56%"],
      ["134322", "廚具側邊", "近看流理台旁的牆角與預留空間。", "50% 62%"],
      ["134318", "廚具與陽台出入口", "由廚具旁望向工作陽台。", "50% 55%"],
      ["134316", "朝向工作陽台", "查看通往室外的玻璃門。", "50% 56%"],
      ["133122", "陽台門與廚具", "從廚房內側查看陽台門。", "50% 48%"],
    ],
  },
  {
    id: "bath", name: "客用浴室", zone: "機能空間", pin: [463, 129],
    shape: [[405, 54], [518, 54], [518, 205], [405, 205]],
    next: ["hall"],
    photos: [
      ["134421", "由門口看客用浴室", "可查看洗手台、馬桶與淋浴間。", "50% 63%"],
      ["134419", "客用浴室內側", "由另一角度查看淋浴間。", "50% 63%"],
    ],
  },
  {
    id: "ensuite", name: "主臥浴室", zone: "私領域", pin: [110, 246],
    shape: [[46, 193], [176, 193], [176, 294], [46, 294]],
    next: ["main"],
    photos: [
      ["133035", "由主臥看浴室", "浴室內有對外窗與玻璃淋浴隔間。", "50% 55%"],
      ["132946", "主臥浴室窗邊", "近看窗戶與淋浴隔間。", "50% 52%"],
    ],
  },
  {
    id: "balcony", name: "客廳陽台", zone: "戶外空間", pin: [584, 488], bounds: [505, 462, 658, 512],
    shape: [[494, 452], [670, 452], [670, 523], [494, 523]],
    next: ["living"],
    photos: [["132750", "從室內望向客廳陽台", "由客廳透過落地窗查看陽台位置。", "50% 51%"]],
  },
  {
    id: "service", name: "工作陽台", zone: "戶外空間", pin: [124, 118], bounds: [87, 69, 178, 181],
    shape: [[75, 54], [186, 54], [186, 193], [75, 193]],
    next: ["kitchen"],
    photos: [["134330", "工作陽台實景", "由廚房出口查看陽台地面與欄杆。", "50% 57%"]],
  },
];

const drawings = [
  ["客戶變更設計圖", "plan-custom.jpg"],
  ["家具參考平面配置圖", "plan-furniture.jpg"],
  ["插座設計圖", "plan-electrical.jpg"],
];

const finishes = {
  original: { name: "原始地坪", color: "#eadbc1" },
  oak: { name: "淺橡木", color: "#ddc098", pattern: "wood" },
  walnut: { name: "暖胡桃木", color: "#b7906f", pattern: "wood" },
  stone: { name: "霧灰石紋磚", color: "#c9cec7", pattern: "tile" },
  ivory: { name: "米白磁磚", color: "#eee8d4", pattern: "tile" },
};

const furniture = {
  sofa: { name: "雙人沙發", width: 91, height: 38, icon: "sofa", color: "#a6ad96" },
  table: { name: "四人餐桌", width: 66, height: 37, icon: "table", color: "#c59a73" },
  bed: { name: "雙人床", width: 68, height: 88, icon: "bed", color: "#e4d2a9" },
  desk: { name: "書桌", width: 57, height: 28, icon: "table", color: "#c7ab8b" },
  shelf: { name: "收納櫃", width: 57, height: 21, icon: "shelf", color: "#b3ab95" },
  plant: { name: "植栽", width: 25, height: 25, icon: "plant", color: "#90a275" },
};

const icons = {
  brand: '<path d="M2 14 12 4l10 10M5 12v8h14v-8M10 20v-6h4v6"/>',
  camera: '<path d="M4 6h4l2-2h4l2 2h4a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Z"/><circle cx="12" cy="13" r="3.2"/>',
  studio: '<path d="M4 3h15a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Zm5 0v8H3m6 0h11m-5 0v9"/>',
  layers: '<path d="m12 3 10 5-10 5L2 8l10-5Zm-10 9 10 5 10-5M2 16l10 5 10-5"/>',
  map: '<path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2V5Zm6-2v16m6-14v16"/>',
  door: '<path d="M4 20h16M7 20V4h10v16m-4-7h.01"/>',
  expand: '<path d="M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5"/>',
  left: '<path d="m14 6-6 6 6 6"/>',
  right: '<path d="m10 6 6 6-6 6"/>',
  images: '<rect x="5" y="4" width="15" height="13" rx="2"/><path d="M16 21H4a2 2 0 0 1-2-2V9m4 6 4-4 3 3 2-2 4 4"/>',
  arrow: '<path d="M5 12h14m-5-5 5 5-5 5"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
  rotate: '<path d="M4 12a8 8 0 1 1 2 5m-2-5V5m0 7h7"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5"/>',
  sofa: '<path d="M5 11V7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v4m-14 0a2 2 0 0 0-3 2v5h20v-5a2 2 0 0 0-3-2v3H5v-3Zm0 7v2m14-2v2"/>',
  table: '<path d="M3 8h18v4H3zm3 4v7m12-7v7"/>',
  bed: '<path d="M3 18V6m18 12v-5a3 3 0 0 0-3-3h-7v5m-8 0h18M6 12h2"/>',
  shelf: '<path d="M4 4h16v16H4zM4 12h16m-9-4h2m-2 8h2"/>',
  plant: '<path d="M12 13C6 13 5 9 5 5c4 0 7 2 7 8Zm0-1c0-5 3-7 7-7 0 4-2 7-7 7Zm-6 2h12l-2 6H8l-2-6Z"/>',
};

function icon(name) {
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + icons[name] + '</svg>';
}
