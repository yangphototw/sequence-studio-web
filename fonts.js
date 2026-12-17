// 20 Chinese families (17 bundled offline, 3 system) + 15 Latin system references.
window.STUDIO_FONTS = [
  {
    "id": "noto-sans-tc",
    "label": "思源黑體 · Noto Sans TC (內附字體)",
    "family": "Noto Sans TC",
    "weights": [
      400,
      700
    ],
    "bundled": true,
    "category": "sans",
    "scripts": "zh",
    "weightRange": [
      100,
      900
    ],
    "source": "bundled",
    "fallback": "\"Noto Sans TC\", sans-serif"
  },
  {
    "id": "noto-serif-tc",
    "label": "思源宋體 · Noto Serif TC (內附字體)",
    "family": "Noto Serif TC",
    "weights": [
      400,
      700
    ],
    "bundled": true,
    "category": "serif",
    "scripts": "zh",
    "weightRange": [
      200,
      900
    ],
    "source": "bundled",
    "fallback": "\"Noto Serif TC\", serif"
  },
  {
    "id": "microsoft-jhenghei",
    "label": "微軟正黑體 · Microsoft JhengHei（系統字體）",
    "family": "Microsoft JhengHei",
    "weights": [
      400,
      700
    ],
    "bundled": false,
    "source": "system",
    "category": "sans",
    "scripts": "zh",
    "fallback": "\"Microsoft JhengHei\", \"Noto Sans TC\", sans-serif"
  },
  {
    "id": "pmingliu",
    "label": "新細明體 · PMingLiU（系統字體）",
    "family": "PMingLiU",
    "weights": [
      400
    ],
    "bundled": false,
    "source": "system",
    "category": "serif",
    "scripts": "zh",
    "fallback": "\"PMingLiU\", \"Noto Sans TC\", serif"
  },
  {
    "id": "dfkai-sb",
    "label": "標楷體 · DFKai-SB（系統字體）",
    "family": "DFKai-SB",
    "weights": [
      400
    ],
    "bundled": false,
    "source": "system",
    "category": "kai",
    "scripts": "zh",
    "fallback": "\"DFKai-SB\", \"Noto Sans TC\", serif"
  },
  {
    "id": "huninn",
    "label": "粉圓 Huninn（內建離線）",
    "family": "Huninn",
    "weights": [
      400
    ],
    "bundled": true,
    "source": "bundled",
    "scripts": "zh",
    "category": "rounded",
    "remote": false,
    "fallback": "\"Huninn\", \"Noto Sans TC\", sans-serif",
    "license": "OFL-1.1",
    "sourceURL": "https://github.com/justfont/Huninn",
    "licenseURL": "https://github.com/justfont/Huninn/blob/main/OFL.txt",
    "coverageNote": "臺灣常用字、注音與台客語用字。",
    "sourceChecked": "2026-11-16",
    "lazy": true,
    "fontURL": "fonts/huninn.woff2",
    "localNames": [
      "Huninn-Regular",
      "粉圓 Regular",
      "Huninn Regular"
    ]
  },
  {
    "id": "iansui",
    "label": "芫荽 Iansui（內建離線）",
    "family": "Iansui",
    "weights": [
      400
    ],
    "bundled": true,
    "source": "bundled",
    "scripts": "zh",
    "category": "handwriting",
    "remote": false,
    "fallback": "\"Iansui\", \"Noto Sans TC\", sans-serif",
    "license": "OFL-1.1",
    "sourceURL": "https://github.com/ButTaiwan/iansui",
    "licenseURL": "https://github.com/ButTaiwan/iansui/blob/main/OFL.txt",
    "coverageNote": "Big5 約8170字及 jf 當務字集；不含完整 Big5。",
    "sourceChecked": "2026-11-17",
    "upstreamFontURL": "https://raw.githubusercontent.com/ButTaiwan/iansui/main/fonts/ttf/Iansui-Regular.ttf",
    "lazy": true,
    "fontURL": "fonts/iansui.woff2",
    "localNames": [
      "Iansui-Regular",
      "芫荽 Regular",
      "Iansui Regular"
    ]
  },
  {
    "id": "lxgw-wenkai-tc",
    "label": "霞鶩文楷 TC（內建離線）",
    "family": "LXGW WenKai TC",
    "weights": [
      400
    ],
    "bundled": true,
    "source": "bundled",
    "scripts": "zh",
    "category": "kai",
    "remote": false,
    "fallback": "\"LXGW WenKai TC\", \"Noto Sans TC\", sans-serif",
    "license": "OFL-1.1",
    "sourceURL": "https://github.com/lxgw/LxgwWenkaiTC",
    "licenseURL": "https://github.com/lxgw/LxgwWenkaiTC/blob/main/OFL.txt",
    "coverageNote": "繁體中文版本；含 Big5 漢字，採傳承字形。",
    "sourceChecked": "2026-11-17",
    "upstreamFontURL": "https://raw.githubusercontent.com/lxgw/LxgwWenkaiTC/main/fonts/TTF/LXGWWenKaiTC-Regular.ttf",
    "lazy": true,
    "fontURL": "fonts/lxgw-wenkai-tc.woff2",
    "localNames": [
      "LXGWWenKaiTC-Regular",
      "LXGW WenKai TC Regular"
    ]
  },
  {
    "id": "chenyuluoyan",
    "label": "辰宇落雁體（內建離線）",
    "family": "StudioChenYuluoyan",
    "weights": [
      100
    ],
    "bundled": true,
    "source": "bundled",
    "scripts": "zh",
    "category": "handwriting",
    "remote": false,
    "fallback": "\"StudioChenYuluoyan\", \"Noto Sans TC\", sans-serif",
    "license": "OFL-1.1",
    "sourceURL": "https://github.com/Chenyu-otf/chenyuluoyan_thin",
    "licenseURL": "https://github.com/Chenyu-otf/chenyuluoyan_thin/blob/main/license.txt",
    "coverageNote": "繁體中文手寫細體；生僻字可能缺字。",
    "sourceChecked": "2026-11-16",
    "fontURL": "fonts/chenyuluoyan.woff2",
    "lazy": true,
    "localNames": [
      "ChenYuluoyan-2.0-Thin",
      "辰宇落雁體 2.0 細體",
      "ChenYuluoyan-2.0 Thin"
    ]
  },
  {
    "id": "jason-handwriting",
    "label": "清松手寫體 1（內建離線）",
    "family": "StudioJasonHandwriting",
    "weights": [
      400
    ],
    "bundled": true,
    "source": "bundled",
    "scripts": "zh",
    "category": "handwriting",
    "remote": false,
    "fallback": "\"StudioJasonHandwriting\", \"Noto Sans TC\", sans-serif",
    "license": "OFL-1.1",
    "sourceURL": "https://github.com/jasonhandwriting/JasonHandwriting",
    "licenseURL": "https://github.com/jasonhandwriting/JasonHandwriting/blob/master/README.md",
    "coverageNote": "圓潤手寫風格；未宣稱涵蓋所有漢字。",
    "sourceChecked": "2026-11-16",
    "fontURL": "fonts/jason-handwriting.woff2",
    "lazy": true,
    "localNames": [
      "JasonHandwriting1-Regular",
      "JasonHandwriting1 Regular",
      "清松手寫體1",
      "清松手写体1"
    ]
  },
  {
    "id": "masa-font",
    "label": "正風毛筆（內建離線）",
    "family": "StudioMasaFont",
    "weights": [
      400
    ],
    "bundled": true,
    "source": "bundled",
    "scripts": "zh",
    "category": "brush",
    "remote": false,
    "fallback": "\"StudioMasaFont\", \"Noto Sans TC\", sans-serif",
    "license": "OFL-1.1",
    "sourceURL": "https://github.com/max32002/masafont",
    "licenseURL": "https://github.com/max32002/masafont/blob/master/README.md",
    "coverageNote": "已補齊教育部4808常用字；部分字形保留日式寫法。",
    "sourceChecked": "2026-11-16",
    "fontURL": "fonts/masa-font.woff2",
    "lazy": true,
    "localNames": [
      "MasaFont-Regular",
      "MasaFont Regular",
      "正風毛筆-Regular",
      "正風毛筆フォント-Regular"
    ]
  },
  {
    "id": "bakudai-font",
    "label": "莫大毛筆（內建離線）",
    "family": "StudioBakudaiFont",
    "weights": [
      400
    ],
    "bundled": true,
    "source": "bundled",
    "scripts": "zh",
    "category": "brush",
    "remote": false,
    "fallback": "\"StudioBakudaiFont\", \"Noto Sans TC\", sans-serif",
    "license": "OFL-1.1",
    "sourceURL": "https://github.com/max32002/bakudaifont",
    "licenseURL": "https://github.com/max32002/bakudaifont/blob/master/SIL_Open_Font_License_1.1.txt",
    "coverageNote": "已補齊教育部4808常用字；部分字形保留日式寫法。",
    "sourceChecked": "2026-11-16",
    "fontURL": "fonts/bakudai-font.woff2",
    "lazy": true,
    "localNames": [
      "Bakudai-Regular",
      "Bakudai Regular",
      "莫大毛筆-Regular",
      "莫大毛筆フォント-Regular"
    ]
  },
  {
    "id": "gensen-rounded",
    "label": "源泉圓體（內建離線）",
    "family": "StudioGenSenRounded",
    "weights": [
      400
    ],
    "bundled": true,
    "source": "bundled",
    "scripts": "zh",
    "category": "rounded",
    "remote": false,
    "fallback": "\"StudioGenSenRounded\", \"Noto Sans TC\", sans-serif",
    "license": "OFL-1.1",
    "sourceURL": "https://github.com/ButTaiwan/gensen-font",
    "licenseURL": "https://github.com/ButTaiwan/gensen-font/blob/master/SIL_Open_Font_License_1.1.txt",
    "coverageNote": "TW月版；含台客語漢字、HKSCS及jf7000。",
    "sourceChecked": "2026-11-16",
    "fontURL": "fonts/gensen-rounded.woff2",
    "lazy": true,
    "localNames": [
      "GenSenRounded2TW-R",
      "GenSenRounded2 TW R",
      "源泉圓體月 R"
    ]
  },
  {
    "id": "genryu-min",
    "label": "源流明體（內建離線）",
    "family": "StudioGenRyuMin",
    "weights": [
      400
    ],
    "bundled": true,
    "source": "bundled",
    "scripts": "zh",
    "category": "serif",
    "remote": false,
    "fallback": "\"StudioGenRyuMin\", \"Noto Sans TC\", sans-serif",
    "license": "OFL-1.1",
    "sourceURL": "https://github.com/ButTaiwan/genryu-font",
    "licenseURL": "https://github.com/ButTaiwan/genryu-font/blob/master/SIL_Open_Font_License_1.1.txt",
    "coverageNote": "TW月版；較修長的橫筆與傳統鉛字風格。",
    "sourceChecked": "2026-11-16",
    "fontURL": "fonts/genryu-min.woff2",
    "lazy": true,
    "localNames": [
      "GenRyuMin2TW-R",
      "GenRyuMin2 TW R",
      "源流明體月 R"
    ]
  },
  {
    "id": "genwan-min",
    "label": "源雲明體（內建離線）",
    "family": "StudioGenWanMin",
    "weights": [
      400
    ],
    "bundled": true,
    "source": "bundled",
    "scripts": "zh",
    "category": "serif",
    "remote": false,
    "fallback": "\"StudioGenWanMin\", \"Noto Sans TC\", sans-serif",
    "license": "OFL-1.1",
    "sourceURL": "https://github.com/ButTaiwan/genwan-font",
    "licenseURL": "https://github.com/ButTaiwan/genwan-font/blob/master/SIL_Open_Font_License_1.1.txt",
    "coverageNote": "TW月版；墨暈交接與柔和邊緣。",
    "sourceChecked": "2026-11-16",
    "fontURL": "fonts/genwan-min.woff2",
    "lazy": true,
    "localNames": [
      "GenWanMin2TW-R",
      "GenWanMin2 TW R",
      "源雲明體月 R"
    ]
  },
  {
    "id": "chiron-goround-tc",
    "label": "昭源環方（內建離線）",
    "family": "Chiron GoRound TC",
    "weights": [
      400
    ],
    "bundled": true,
    "source": "bundled",
    "scripts": "zh",
    "category": "rounded",
    "remote": false,
    "fallback": "\"Chiron GoRound TC\", \"Noto Sans TC\", sans-serif",
    "license": "OFL-1.1",
    "sourceURL": "https://github.com/chiron-fonts/chiron-go-round-tc",
    "licenseURL": "https://github.com/chiron-fonts/chiron-go-round-tc/blob/release/LICENSE.md",
    "coverageNote": "繁體中文現代筆形仿圓體；不支援簡化字。",
    "sourceChecked": "2026-11-16",
    "lazy": true,
    "fontURL": "fonts/chiron-goround-tc.woff2",
    "localNames": [
      "ChironGoRoundTC-Regular",
      "Chiron GoRound TC"
    ]
  },
  {
    "id": "cactus-classical-serif",
    "label": "仙人掌明體（內建離線）",
    "family": "Cactus Classical Serif",
    "weights": [
      400
    ],
    "bundled": true,
    "source": "bundled",
    "scripts": "zh",
    "category": "serif",
    "remote": false,
    "fallback": "\"Cactus Classical Serif\", \"Noto Sans TC\", sans-serif",
    "license": "OFL-1.1",
    "sourceURL": "https://github.com/MoonlitOwen/CactusSerif",
    "licenseURL": "https://github.com/MoonlitOwen/CactusSerif/blob/main/license.md",
    "coverageNote": "繁體中文傳承字形明體；非簡繁轉換版。",
    "sourceChecked": "2026-11-16",
    "lazy": true,
    "fontURL": "fonts/cactus-classical-serif.woff2",
    "localNames": [
      "CactusClassicalSerif-Regular",
      "仙人掌明體",
      "Cactus Classical Serif Regular"
    ]
  },
  {
    "id": "cubic11",
    "label": "俐方體 11 號（內建離線）",
    "family": "StudioCubic11",
    "weights": [
      400
    ],
    "bundled": true,
    "source": "bundled",
    "scripts": "zh",
    "category": "pixel",
    "remote": false,
    "fallback": "\"StudioCubic11\", \"Noto Sans TC\", sans-serif",
    "license": "OFL-1.1",
    "sourceURL": "https://github.com/ACh-K/Cubic-11",
    "licenseURL": "https://github.com/ACh-K/Cubic-11/blob/v1.500/OFL.txt",
    "coverageNote": "含4808常用國字、Big5第一字面5401字；非全部漢字。",
    "sourceChecked": "2026-11-16",
    "fontURL": "fonts/cubic11.woff2",
    "lazy": true,
    "localNames": [
      "Cubic_11",
      "Cubic 11",
      "俐方體11號",
      "俐方體11号",
      "俐方体11号"
    ]
  },
  {
    "id": "boutique-bitmap",
    "label": "精品點陣體 9×9（內建離線）",
    "family": "StudioBoutiqueBitmap",
    "weights": [
      400
    ],
    "bundled": true,
    "source": "bundled",
    "scripts": "zh",
    "category": "pixel",
    "remote": false,
    "fallback": "\"StudioBoutiqueBitmap\", \"Noto Sans TC\", sans-serif",
    "license": "OFL-1.1",
    "sourceURL": "https://github.com/scott0107000/BoutiqueBitmap9x9",
    "licenseURL": "https://github.com/scott0107000/BoutiqueBitmap9x9/blob/main/OFL.txt",
    "coverageNote": "普通版收錄12858字符，含繁簡與台客閩粵常用字。",
    "sourceChecked": "2026-11-16",
    "fontURL": "fonts/boutique-bitmap.woff2",
    "lazy": true,
    "localNames": [
      "BoutiqueBitmap9x9_1.93_R",
      "精品點陣體9×9 1.93 R",
      "精品点阵体9×9 1.93 R"
    ]
  },
  {
    "id": "nani-font",
    "label": "何某手寫體（內建離線）",
    "family": "StudioNaniFont",
    "weights": [
      400
    ],
    "bundled": true,
    "source": "bundled",
    "scripts": "zh",
    "category": "handwriting",
    "remote": false,
    "fallback": "\"StudioNaniFont\", \"Noto Sans TC\", sans-serif",
    "license": "OFL-1.1",
    "sourceURL": "https://github.com/max32002/nanifont",
    "licenseURL": "https://github.com/max32002/nanifont/blob/master/SIL_Open_Font_License_1.1.txt",
    "coverageNote": "已新增10676中文字；部分字形保留日式寫法。",
    "sourceChecked": "2026-11-16",
    "fontURL": "fonts/nani-font.woff2",
    "lazy": true,
    "localNames": [
      "NaniFont-Regular",
      "NaniFont Regular",
      "何某手寫-Regular"
    ]
  },
  {
    "id": "impact",
    "label": "強烈標題 · Impact (系統字體)",
    "family": "Impact",
    "weights": [
      400
    ],
    "bundled": false,
    "source": "system",
    "category": "display",
    "scripts": "latin",
    "fallback": "\"Impact\", \"Noto Sans TC\", sans-serif"
  },
  {
    "id": "bahnschrift",
    "label": "現代工業 · Bahnschrift (系統字體)",
    "family": "Bahnschrift",
    "weights": [
      400,
      700
    ],
    "bundled": false,
    "source": "system",
    "category": "sans",
    "scripts": "latin",
    "fallback": "\"Bahnschrift\", \"Noto Sans TC\", sans-serif"
  },
  {
    "id": "georgia",
    "label": "經典襯線 · Georgia (系統字體)",
    "family": "Georgia",
    "weights": [
      400,
      700
    ],
    "bundled": false,
    "source": "system",
    "category": "serif",
    "scripts": "latin",
    "fallback": "\"Georgia\", \"Noto Sans TC\", sans-serif"
  },
  {
    "id": "arial",
    "label": "簡潔無襯線 · Arial (系統字體)",
    "family": "Arial",
    "weights": [
      400,
      700
    ],
    "bundled": false,
    "source": "system",
    "category": "sans",
    "scripts": "latin",
    "fallback": "\"Arial\", \"Noto Sans TC\", sans-serif"
  },
  {
    "id": "century-gothic",
    "label": "Century Gothic (系統字體)",
    "family": "Century Gothic",
    "weights": [
      400,
      700
    ],
    "bundled": false,
    "source": "system",
    "category": "sans",
    "scripts": "latin",
    "fallback": "\"Century Gothic\", \"Noto Sans TC\", sans-serif"
  },
  {
    "id": "garamond",
    "label": "Garamond (系統字體)",
    "family": "Garamond",
    "weights": [
      400,
      700
    ],
    "bundled": false,
    "source": "system",
    "category": "serif",
    "scripts": "latin",
    "fallback": "\"Garamond\", \"Noto Sans TC\", serif"
  },
  {
    "id": "palatino-linotype",
    "label": "Palatino Linotype (系統字體)",
    "family": "Palatino Linotype",
    "weights": [
      400,
      700
    ],
    "bundled": false,
    "source": "system",
    "category": "serif",
    "scripts": "latin",
    "fallback": "\"Palatino Linotype\", \"Noto Sans TC\", serif"
  },
  {
    "id": "times-new-roman",
    "label": "Times New Roman (系統字體)",
    "family": "Times New Roman",
    "weights": [
      400,
      700
    ],
    "bundled": false,
    "source": "system",
    "category": "serif",
    "scripts": "latin",
    "fallback": "\"Times New Roman\", \"Noto Sans TC\", serif"
  },
  {
    "id": "verdana",
    "label": "Verdana (系統字體)",
    "family": "Verdana",
    "weights": [
      400,
      700
    ],
    "bundled": false,
    "source": "system",
    "category": "sans",
    "scripts": "latin",
    "fallback": "\"Verdana\", \"Noto Sans TC\", sans-serif"
  },
  {
    "id": "trebuchet-ms",
    "label": "Trebuchet MS (系統字體)",
    "family": "Trebuchet MS",
    "weights": [
      400,
      700
    ],
    "bundled": false,
    "source": "system",
    "category": "sans",
    "scripts": "latin",
    "fallback": "\"Trebuchet MS\", \"Noto Sans TC\", sans-serif"
  },
  {
    "id": "consolas",
    "label": "Consolas (系統字體)",
    "family": "Consolas",
    "weights": [
      400,
      700
    ],
    "bundled": false,
    "source": "system",
    "category": "monospace",
    "scripts": "latin",
    "fallback": "\"Consolas\", \"Noto Sans TC\", monospace"
  },
  {
    "id": "segoe-print",
    "label": "Segoe Print (系統字體)",
    "family": "Segoe Print",
    "weights": [
      400,
      700
    ],
    "bundled": false,
    "source": "system",
    "category": "handwriting",
    "scripts": "latin",
    "fallback": "\"Segoe Print\", \"Noto Sans TC\", sans-serif"
  },
  {
    "id": "segoe-script",
    "label": "Segoe Script (系統字體)",
    "family": "Segoe Script",
    "weights": [
      400,
      700
    ],
    "bundled": false,
    "source": "system",
    "category": "handwriting",
    "scripts": "latin",
    "fallback": "\"Segoe Script\", \"Noto Sans TC\", sans-serif"
  },
  {
    "id": "ink-free",
    "label": "Ink Free (系統字體)",
    "family": "Ink Free",
    "weights": [
      400
    ],
    "bundled": false,
    "source": "system",
    "category": "handwriting",
    "scripts": "latin",
    "fallback": "\"Ink Free\", \"Noto Sans TC\", sans-serif"
  },
  {
    "id": "franklin-gothic-medium",
    "label": "Franklin Gothic Medium (系統字體)",
    "family": "Franklin Gothic Medium",
    "weights": [
      400
    ],
    "bundled": false,
    "source": "system",
    "category": "sans",
    "scripts": "latin",
    "fallback": "\"Franklin Gothic Medium\", \"Noto Sans TC\", sans-serif"
  }
];
