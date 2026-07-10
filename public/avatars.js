// 统一的扁平人物系统：120×120 圆形画布、固定头肩基线、纯色块与一致线宽。
// 每个人保留独立脸型、发型、眼镜、胡须和服装特征，避免“同一张脸换发型”。

const W = (bg, inner) => `
<svg viewBox="0 0 120 120" class="avatar-svg" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <circle cx="60" cy="60" r="60" fill="${bg}"/>
  ${inner}
</svg>`;

const shoulders = (coat, shirt = "#f3eee4") => `
  <path d="M12 120c4-20 22-30 48-30s44 10 48 30Z" fill="${coat}"/>
  <path d="M43 96l17 11 17-11 5 24H38Z" fill="${shirt}"/>`;
const dotEyes = (y = 59, color = "#302b27", gap = 12, r = 2.5) => `
  <circle cx="${60 - gap}" cy="${y}" r="${r}" fill="${color}"/>
  <circle cx="${60 + gap}" cy="${y}" r="${r}" fill="${color}"/>`;
const nose = (x = 60, y = 62, color = "#cf825d") => `
  <path d="M${x} ${y}l-3.5 11h7" fill="none" stroke="${color}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`;
const smile = (y = 82, color = "#9f6249", width = 8) => `
  <path d="M${60 - width} ${y}q${width} ${Math.round(width * .7)} ${width * 2} 0" fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round"/>`;
const flatMouth = (y = 82, color = "#8f5e4c", width = 7) => `
  <path d="M${60 - width} ${y}h${width * 2}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round"/>`;

const AVATAR_SVG = {
  // 芒格：宽额、稀疏银发、厚黑方镜、严肃嘴角。
  munger: () => W("#ebe8df", `
    ${shoulders("#525a55", "#e8e0d1")}
    <ellipse cx="31" cy="64" rx="5" ry="8" fill="#dfb779"/>
    <ellipse cx="89" cy="64" rx="5" ry="8" fill="#dfb779"/>
    <path d="M30 58c0-22 11-34 30-34s30 12 30 34v11c0 18-12 29-30 29S30 87 30 69Z" fill="#e8c47e"/>
    <path d="M31 48c4-13 13-21 25-23M89 48c-4-13-13-21-25-23" fill="none" stroke="#c9c7c2" stroke-width="6" stroke-linecap="round"/>
    <path d="M43 27c7-4 15-5 23-3" fill="none" stroke="#d8d6d1" stroke-width="5" stroke-linecap="round"/>
    <g fill="#fff" fill-opacity=".22" stroke="#302f2d" stroke-width="3.6">
      <rect x="34" y="51" width="23" height="18" rx="4"/>
      <rect x="63" y="51" width="23" height="18" rx="4"/>
      <path d="M57 59h6"/>
    </g>
    ${dotEyes(60, "#302f2d", 14, 2.4)}
    ${nose(60, 63, "#c97d58")}
    ${flatMouth(84, "#885a48", 7)}
  `),

  // 巴菲特：圆脸、白色侧分、棕色大框镜和亲切笑容。
  buffett: () => W("#eee8db", `
    ${shoulders("#40536a", "#f5f1e7")}
    <path d="M57 105h6l3 15H54Z" fill="#a75842"/>
    <ellipse cx="30" cy="63" rx="5" ry="8" fill="#e2bc7d"/>
    <ellipse cx="90" cy="63" rx="5" ry="8" fill="#e2bc7d"/>
    <ellipse cx="60" cy="62" rx="31" ry="36" fill="#edcb86"/>
    <path d="M29 49c2-19 13-30 31-30 15 0 26 8 31 24-9-10-18-14-29-13-12 0-22 6-33 19Z" fill="#ebe9e3"/>
    <path d="M38 31c8-7 19-10 30-8" fill="none" stroke="#f4f2ed" stroke-width="6" stroke-linecap="round"/>
    <g fill="#fff" fill-opacity=".18" stroke="#765b3b" stroke-width="3">
      <rect x="34" y="53" width="23" height="17" rx="6"/>
      <rect x="63" y="53" width="23" height="17" rx="6"/>
      <path d="M57 60h6"/>
    </g>
    ${dotEyes(61, "#332d28", 14, 2.3)}
    ${nose(60, 64, "#d18860")}
    ${smile(84, "#9e6146", 9)}
  `),

  // 乔布斯：高额光顶、灰鬓、圆镜、胡茬和黑色高领。
  jobs: () => W("#e7e9e8", `
    <path d="M11 120c5-20 23-30 49-30s44 10 49 30Z" fill="#242527"/>
    <path d="M43 120c1-17 7-25 17-25s16 8 17 25Z" fill="#333438"/>
    <ellipse cx="31" cy="63" rx="5" ry="8" fill="#ddb47a"/>
    <ellipse cx="89" cy="63" rx="5" ry="8" fill="#ddb47a"/>
    <path d="M31 57c0-22 11-35 29-35s29 13 29 35v11c0 18-11 30-29 30S31 86 31 68Z" fill="#e7c27f"/>
    <path d="M32 60c-2-17 1-27 9-34-4 11-4 22-2 34M88 60c2-17-1-27-9-34 4 11 4 22 2 34" fill="#aaa9a7"/>
    <path d="M38 77c6 13 14 19 22 19s16-6 22-19c-7 7-14 10-22 10s-15-3-22-10Z" fill="#b8b4ad" opacity=".55"/>
    <g fill="#fff" fill-opacity=".12" stroke="#55524e" stroke-width="2.4">
      <circle cx="48" cy="59" r="10"/>
      <circle cx="72" cy="59" r="10"/>
      <path d="M58 59h4"/>
    </g>
    ${dotEyes(60, "#302d29", 12, 2.3)}
    ${nose(60, 63, "#c87c57")}
    ${flatMouth(83, "#7f5849", 7)}
  `),

  // 马斯克：宽脸、高额头、后移的浅棕发际线、窄眼和不对称笑容。
  musk: () => W("#dfe6eb", `
    ${shoulders("#314357", "#202c36")}
    <ellipse cx="28" cy="63" rx="5" ry="8" fill="#ddb58a"/>
    <ellipse cx="92" cy="63" rx="5" ry="8" fill="#ddb58a"/>
    <path d="M27 56c0-21 12-33 33-33 22 0 34 13 33 35l-1 11c-2 18-14 29-32 29-19 0-31-12-33-30Z" fill="#e9c39c"/>
    <path d="M31 49c2-17 13-28 29-29 14-1 25 6 31 20-8-8-15-11-23-10 3 3 2 6-2 7-5-5-10-5-14 0-5-3-11 1-21 12Z" fill="#8a674f"/>
    <path d="M39 47c6-4 12-5 18-2M65 44c6-2 12 0 17 4" fill="none" stroke="#775744" stroke-width="2.7" stroke-linecap="round"/>
    <path d="M42 59q6 3 12 0M66 59q6 3 12 0" fill="none" stroke="#39312c" stroke-width="2.7" stroke-linecap="round"/>
    <path d="M58 63l-2 11 7 1" fill="none" stroke="#cf8667" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M50 83q8 5 19-1" fill="none" stroke="#9e644f" stroke-width="2.7" stroke-linecap="round"/>
  `),

  // 纳瓦尔：光头、暖麦色、完整深色短须和安静神情。
  naval: () => W("#e3e9e2", `
    ${shoulders("#4d6155", "#e8e4d8")}
    <ellipse cx="31" cy="63" rx="5" ry="8" fill="#c88f66"/>
    <ellipse cx="89" cy="63" rx="5" ry="8" fill="#c88f66"/>
    <ellipse cx="60" cy="61" rx="30" ry="36" fill="#d7a173"/>
    <path d="M31 61c2 23 12 36 29 38 17-2 27-15 29-38-7 8-16 12-29 12S38 69 31 61Z" fill="#302a25"/>
    <path d="M47 78q13 7 26 0c-2 9-7 13-13 13s-11-4-13-13Z" fill="#d7a173"/>
    <path d="M40 50q7-4 14 0M66 50q7-4 14 0" fill="none" stroke="#302a25" stroke-width="2.6" stroke-linecap="round"/>
    ${dotEyes(58, "#28231f", 12, 2.3)}
    ${nose(60, 62, "#bb7454")}
    ${smile(74, "#80503e", 7)}
  `),

  // 段永平：方圆脸、整齐短发、银色鬓角、无框镜和平常心式微笑。
  duan: () => W("#e4e9e3", `
    ${shoulders("#536b60", "#edf0e8")}
    <ellipse cx="31" cy="63" rx="5" ry="8" fill="#dfb879"/>
    <ellipse cx="89" cy="63" rx="5" ry="8" fill="#dfb879"/>
    <path d="M31 55c0-20 11-31 29-31s29 11 29 31v15c0 18-11 28-29 28S31 88 31 70Z" fill="#e9c580"/>
    <path d="M31 51c2-19 12-28 29-28 15 0 25 8 29 25-9-8-19-12-29-11-11 0-20 4-29 14Z" fill="#302d29"/>
    <path d="M31 49l8-5M89 49l-8-5" stroke="#b8b5ad" stroke-width="4" stroke-linecap="round"/>
    <g fill="none" stroke="#706658" stroke-width="1.8">
      <circle cx="48" cy="59" r="9"/><circle cx="72" cy="59" r="9"/><path d="M57 59h6"/>
    </g>
    ${dotEyes(59, "#302c27", 12, 2.2)}
    ${nose(60, 63, "#cd8059")}
    ${smile(83, "#986049", 7)}
  `),

  // 苏格拉底：秃顶、两侧白卷发、宽鼻和浓密卷须。
  socrates: () => W("#e8e4dc", `
    ${shoulders("#9a7057", "#eee4d4")}
    <ellipse cx="30" cy="62" rx="5" ry="8" fill="#d6a579"/>
    <ellipse cx="90" cy="62" rx="5" ry="8" fill="#d6a579"/>
    <ellipse cx="60" cy="58" rx="30" ry="33" fill="#e0b184"/>
    <path d="M29 55c-4-12 0-20 8-19-4-7 4-12 10-7 3-6 11-7 15-1 5-5 13-2 13 4 8-2 14 6 10 13-3 6-1 10 4 14-7-3-12-9-13-17-9-4-21-5-32 0-1 8-6 14-15 13Z" fill="#e9e6df"/>
    <path d="M33 62c2 24 11 37 27 39 16-2 25-15 27-39-7 6-13 9-19 10 3 5 0 9-4 9 0 5-8 5-8 0-5 0-7-4-4-9-7-1-13-4-19-10Z" fill="#e8e4dc"/>
    <path d="M39 49q7-4 14 0M67 49q7-4 14 0" fill="none" stroke="#b9b3a9" stroke-width="2.8" stroke-linecap="round"/>
    ${dotEyes(57, "#3b322c", 12, 2.4)}
    <path d="M59 61l-5 13h10" fill="none" stroke="#be7453" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round"/>
  `),

  // 孔子：束发、长脸、细眼、八字须与长须、交领长袍。
  confucius: () => W("#e9e1d7", `
    ${shoulders("#76524a", "#e9dccb")}
    <path d="M45 120l15-19 15 19" fill="none" stroke="#b89475" stroke-width="2"/>
    <ellipse cx="32" cy="62" rx="5" ry="8" fill="#ddb275"/>
    <ellipse cx="88" cy="62" rx="5" ry="8" fill="#ddb275"/>
    <path d="M32 52c0-19 10-30 28-30s28 11 28 30v15c0 20-10 31-28 31S32 87 32 67Z" fill="#e8bf7d"/>
    <path d="M32 50c0-20 10-30 28-30s28 10 28 30c-7-10-16-15-28-15S39 40 32 50Z" fill="#35302b"/>
    <path d="M50 22c2-8 18-8 20 0-7-3-13-3-20 0Z" fill="#51463d"/>
    <path d="M34 65c3 20 12 32 26 36 14-4 23-16 26-36-6 7-11 10-17 11 3 12-1 23-9 28-8-5-12-16-9-28-6-1-11-4-17-11Z" fill="#423a33"/>
    <path d="M46 69q7-5 14 2M74 69q-7-5-14 2" fill="none" stroke="#423a33" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M41 51q7-4 13 0M66 51q7-4 13 0" fill="none" stroke="#35302b" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M43 59q5 3 10 0M67 59q5 3 10 0" fill="none" stroke="#302b27" stroke-width="2.3" stroke-linecap="round"/>
    ${nose(60, 62, "#c77b55")}
  `),

  // 奥特曼：窄长脸、明显耳朵、深棕短卷发、浓眉和小幅闭嘴笑。
  altman: () => W("#e1e7e4", `
    ${shoulders("#344c47", "#263a36")}
    <ellipse cx="31" cy="61" rx="6" ry="9" fill="#e0b98d"/>
    <ellipse cx="89" cy="61" rx="6" ry="9" fill="#e0b98d"/>
    <path d="M34 51c0-20 9-31 26-31s26 11 26 31v17c0 19-10 31-26 31S34 87 34 68Z" fill="#ecc59a"/>
    <path d="M34 50c-2-17 7-29 20-30 3-6 11-6 15-1 7-3 14 2 14 8 7 3 8 12 3 20-3-9-8-13-14-13 1 5-4 7-7 3-4 4-9 2-9-2-6 0-12 5-22 15Z" fill="#5a4133"/>
    <path d="M41 50q7-4 13 0M66 50q7-4 13 0" fill="none" stroke="#4f392e" stroke-width="3" stroke-linecap="round"/>
    ${dotEyes(59, "#302a27", 12, 2.2)}
    <path d="M59 62v12h5" fill="none" stroke="#ce8465" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M53 83q7 3 14 0" fill="none" stroke="#985f4c" stroke-width="2.4" stroke-linecap="round"/>
  `),

  // 达利欧：方脸、银灰波浪发、细矩形镜和克制表情。
  dalio: () => W("#e1e5e7", `
    ${shoulders("#56687a", "#edf0f1")}
    <ellipse cx="29" cy="62" rx="5" ry="8" fill="#dfb784"/>
    <ellipse cx="91" cy="62" rx="5" ry="8" fill="#dfb784"/>
    <path d="M29 54c0-19 11-30 31-30s31 11 31 30v16c0 18-12 28-31 28S29 88 29 70Z" fill="#ebc392"/>
    <path d="M29 51c0-14 7-24 18-28-1 6 3 8 7 4 2-7 10-9 14-3 5-4 13 0 13 6 8 1 12 10 10 20-7-9-17-13-31-13S37 42 29 51Z" fill="#b9b8b4"/>
    <path d="M31 48l8-5M89 48l-8-5" stroke="#b9b8b4" stroke-width="4" stroke-linecap="round"/>
    <g fill="#fff" fill-opacity=".1" stroke="#716d67" stroke-width="1.8">
      <rect x="37" y="53" width="20" height="14" rx="4"/><rect x="63" y="53" width="20" height="14" rx="4"/><path d="M57 59h6"/>
    </g>
    ${dotEyes(60, "#312d29", 13, 2.2)}
    ${nose(60, 63, "#ca805f")}
    ${flatMouth(83, "#895e50", 7)}
  `),

  // 万维钢：偏长脸、整齐侧分、厚黑方镜和轻微思考式嘴角。
  wanwg: () => W("#e1e8e6", `
    ${shoulders("#42636a", "#e8eeeb")}
    <ellipse cx="32" cy="63" rx="5" ry="8" fill="#dfb474"/>
    <ellipse cx="88" cy="63" rx="5" ry="8" fill="#dfb474"/>
    <path d="M32 52c0-19 10-30 28-30s28 11 28 30v17c0 19-10 30-28 30S32 88 32 69Z" fill="#e9c079"/>
    <path d="M32 50c1-19 11-29 28-29 13 0 23 6 28 19-13-6-28-7-44-1-4 2-8 6-12 11Z" fill="#282522"/>
    <path d="M41 29c10-5 21-6 32-2" fill="none" stroke="#36312c" stroke-width="5" stroke-linecap="round"/>
    <g fill="#fff" fill-opacity=".14" stroke="#2f2e2c" stroke-width="3.2">
      <rect x="35" y="52" width="22" height="17" rx="4"/><rect x="63" y="52" width="22" height="17" rx="4"/><path d="M57 59h6"/>
    </g>
    ${dotEyes(60, "#2e2a26", 13, 2.2)}
    ${nose(60, 63, "#cb7f57")}
    <path d="M52 84q8 2 16-1" fill="none" stroke="#8d5d48" stroke-width="2.4" stroke-linecap="round"/>
  `),

  // 余华：宽脸、蓬松乱发、弯眼和招牌大笑。
  yuhua: () => W("#e7e1de", `
    ${shoulders("#704b51", "#eee6df")}
    <ellipse cx="29" cy="62" rx="5" ry="8" fill="#ddb278"/>
    <ellipse cx="91" cy="62" rx="5" ry="8" fill="#ddb278"/>
    <path d="M29 54c0-20 11-31 31-31s31 11 31 31v15c0 18-12 29-31 29S29 87 29 69Z" fill="#e7bd7e"/>
    <path d="M29 52c-3-18 7-30 21-31 4-6 12-5 15 0 7-5 15 0 15 6 9 0 13 10 9 20-4-7-8-10-13-11 1 6-5 8-8 3-5 5-10 2-10-3-6 1-11 6-14 12-4-2-9-1-15 4Z" fill="#272421"/>
    <path d="M39 50q7-5 14 0M67 50q7-5 14 0" fill="none" stroke="#272421" stroke-width="2.8" stroke-linecap="round"/>
    <path d="M42 59q6 5 12 0M66 59q6 5 12 0" fill="none" stroke="#302b27" stroke-width="2.7" stroke-linecap="round"/>
    ${nose(60, 62, "#c87a55")}
    <path d="M47 80q13 13 26 0" fill="none" stroke="#98583f" stroke-width="3" stroke-linecap="round"/>
  `),
};

// 品牌 Logo：圆桌 + 灯泡（智识的操作系统）
const LOGO_SVG = `
<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" class="logo-mark">
  <circle cx="24" cy="24" r="20.5" fill="#f5ecd7" stroke="#cbab6c" stroke-width="2.5"/>
  <ellipse cx="24" cy="30" rx="12.5" ry="5.5" fill="#c69a55"/>
  <ellipse cx="24" cy="28.5" rx="12.5" ry="5.5" fill="#e0b56b"/>
  <path d="M24 10a6.6 6.6 0 0 1 3.8 11.9c-.6.5-.9 1.3-.9 2.1h-5.8c0-.8-.3-1.6-.9-2.1A6.6 6.6 0 0 1 24 10Z" fill="#ffd45e"/>
  <path d="M24 10a6.6 6.6 0 0 1 3.8 11.9c-.6.5-.9 1.3-.9 2.1h-5.8c0-.8-.3-1.6-.9-2.1A6.6 6.6 0 0 1 24 10Z" fill="#fff2b8" opacity=".5"/>
  <rect x="21" y="24.5" width="6" height="2.2" rx="1.1" fill="#a07f3c"/>
</svg>`;

const PROP_SVG = {
  book: `
  <svg viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg" class="prop-svg">
    <rect x="10" y="16" width="40" height="30" rx="3" fill="#b9764f"/>
    <rect x="14" y="12" width="34" height="30" rx="3" fill="#d98b57"/>
    <rect x="14" y="12" width="34" height="30" rx="3" fill="#fff" opacity=".12"/>
    <path d="M31 12v30" stroke="#a85f3a" stroke-width="1.5" opacity=".5"/>
    <path d="M19 22h9M19 27h9M35 22h9M35 27h9" stroke="#fff" stroke-width="1.6" opacity=".55" stroke-linecap="round"/>
  </svg>`,
  coffee: `
  <svg viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg" class="prop-svg">
    <path d="M17 26h22v10a11 11 0 0 1-22 0Z" fill="#f4ead2"/>
    <path d="M39 28h4a5 5 0 0 1 0 10h-4" fill="none" stroke="#f4ead2" stroke-width="3"/>
    <ellipse cx="28" cy="26" rx="11" ry="3.4" fill="#6f4a2f"/>
    <path d="M23 16q3-4 0-8M30 16q3-4 0-8" stroke="#c9b78e" stroke-width="2" fill="none" stroke-linecap="round" opacity=".8"/>
  </svg>`,
};

export { AVATAR_SVG, LOGO_SVG, PROP_SVG };
