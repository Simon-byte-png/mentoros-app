// 扁平极简插画头像（对齐 MoMA 艺术家风格参考图）：
// 白色圆底、暖黄肤色、几何化五官、极简线条、柔和高级配色。
// 每人保留辨识特征，但整体统一在同一套画法与配色里。

const W = (id, bg, inner) => `
<svg viewBox="0 0 120 120" class="avatar-svg" xmlns="http://www.w3.org/2000/svg">
  <defs><clipPath id="cl_${id}"><circle cx="60" cy="60" r="60"/></clipPath></defs>
  <g clip-path="url(#cl_${id})">
    <rect width="120" height="120" fill="${bg}"/>
    ${inner}
  </g>
</svg>`;

// 通用五官小工具
const nose = (x = 60, c = "#dd8a63") => `<path d="M${x} 62 l-4 12 h8 Z" fill="${c}" opacity=".85"/>`;
const eyes = (c = "#3a2f28", y = 60) => `
  <circle cx="48" cy="${y}" r="2.6" fill="${c}"/>
  <circle cx="72" cy="${y}" r="2.6" fill="${c}"/>`;
const smile = (y = 82, c = "#c07a55", w = 7) => `<path d="M${60 - w} ${y} q${w} ${w * .8} ${w * 2} 0" stroke="${c}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
const flatMouth = (y = 83, c = "#b47a58") => `<path d="M53 ${y} h14" stroke="${c}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;

const AVATAR_SVG = {
  // 芒格：稀疏银发、标志性厚黑框方镜、严肃
  munger: () => W("mg", "#f6f1e6", `
    <ellipse cx="60" cy="66" rx="31" ry="35" fill="#ecc873"/>
    <path d="M30 46 q30 -30 60 0 q-6 -16 -30 -16 q-24 0 -30 16Z" fill="#cfcbc4"/>
    <path d="M28 48 q6 -6 6 6 M92 48 q-6 -6 -6 6" stroke="#cfcbc4" stroke-width="7" stroke-linecap="round"/>
    <g stroke="#2f2c28" stroke-width="4" fill="#fff" fill-opacity=".28">
      <rect x="33" y="50" width="23" height="19" rx="6"/>
      <rect x="64" y="50" width="23" height="19" rx="6"/>
      <line x1="56" y1="59" x2="64" y2="59"/>
    </g>
    <circle cx="45" cy="60" r="2.7" fill="#2f2c28"/>
    <circle cx="76" cy="60" r="2.7" fill="#2f2c28"/>
    ${nose(60, "#d9895f")}
    ${flatMouth(84, "#a86b47")}
  `),

  // 巴菲特：白发侧分、大方框镜、慈祥微笑
  buffett: () => W("bf", "#f7efe0", `
    <ellipse cx="60" cy="66" rx="31" ry="35" fill="#eecf82"/>
    <path d="M29 48 q4 -34 31 -34 q27 0 31 34 q-9 -20 -31 -20 q-22 0 -31 20Z" fill="#eeece7"/>
    <ellipse cx="60" cy="22" rx="20" ry="8" fill="#eeece7"/>
    <path d="M40 47 q8 -3 15 0 M65 47 q8 -3 15 0" stroke="#dcdad4" stroke-width="3" fill="none" stroke-linecap="round"/>
    <g stroke="#7a5e34" stroke-width="3.2" fill="#fff" fill-opacity=".22">
      <rect x="34" y="52" width="22" height="18" rx="8"/>
      <rect x="64" y="52" width="22" height="18" rx="8"/>
      <line x1="56" y1="60" x2="64" y2="60"/>
    </g>
    <circle cx="45" cy="61" r="2.7" fill="#3a2f28"/>
    <circle cx="75" cy="61" r="2.7" fill="#3a2f28"/>
    ${nose(60, "#dd9166")}
    ${smile(83, "#b9764f", 8)}
  `),

  // 乔布斯：高额光顶、灰鬓、圆细框镜、灰胡茬、黑高领
  jobs: () => W("jb", "#eef0f1", `
    <path d="M20 120 q40 -26 80 0 Z" fill="#2b2b2e"/>
    <ellipse cx="60" cy="60" rx="30" ry="34" fill="#e8c273"/>
    <path d="M31 64 q-4 -26 8 -34 q-10 14 -6 30Z" fill="#b9b8bd"/>
    <path d="M89 64 q4 -26 -8 -34 q10 14 6 30Z" fill="#b9b8bd"/>
    <path d="M36 66 q6 20 24 24 q18 -4 24 -24 q-8 8 -24 8 q-16 0 -24 -8Z" fill="#cbc7c0" opacity=".55"/>
    <g stroke="#57534d" stroke-width="2.4" fill="#fff" fill-opacity=".14">
      <circle cx="48" cy="58" r="10.5"/>
      <circle cx="72" cy="58" r="10.5"/>
      <line x1="58.5" y1="58" x2="61.5" y2="58"/>
    </g>
    <circle cx="48" cy="59" r="2.7" fill="#2f2a26"/>
    <circle cx="72" cy="59" r="2.7" fill="#2f2a26"/>
    ${nose(60, "#d68c62")}
    ${flatMouth(82, "#a9765a")}
  `),

  // 马斯克：深棕短发（微秃）、无镜、自信笑
  musk: () => W("mk", "#eaeef2", `
    <ellipse cx="60" cy="64" rx="30" ry="34" fill="#ecc06f"/>
    <path d="M31 50 q3 -28 29 -28 q26 0 29 28 q-9 -14 -18 -12 q3 5 -3 7 q-8 -12 -12 -5 q1 6 -6 6 q-9 -3 -19 4Z" fill="#4a3a2e"/>
    <path d="M40 48 q8 -3 15 0 M65 48 q8 -3 15 0" stroke="#4a3a2e" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    ${eyes("#2f2a26", 58)}
    ${nose(60, "#dd8a5f")}
    ${smile(80, "#b9764f", 9)}
  `),

  // 纳瓦尔：光头、络腮短须、暖麦色、平和
  naval: () => W("nv", "#eaefe9", `
    <ellipse cx="60" cy="60" rx="30" ry="34" fill="#dca878"/>
    <path d="M60 26 q-30 0 -30 34 q0 -12 30 -12 q30 0 30 12 q0 -34 -30 -34Z" fill="#dca878"/>
    <path d="M32 60 q4 24 28 30 q24 -6 28 -30 q-7 12 -28 12 q-21 0 -28 -12Z" fill="#332a24"/>
    <path d="M46 74 q14 7 28 0 q-6 8 -14 8 q-8 0 -14 -8Z" fill="#dca878"/>
    <path d="M40 50 q8 -3 14 0 M66 50 q8 -3 14 0" stroke="#332a24" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    ${eyes("#2b241f", 56)}
    ${nose(60, "#c07a52")}
    ${smile(68, "#8a5038", 7)}
  `),

  // 段永平：温和中年、短黑发微白、无框细镜、亲切微笑
  duan: () => W("dy", "#eef1ec", `
    <ellipse cx="60" cy="62" rx="30" ry="34" fill="#ecc079"/>
    <path d="M31 52 q2 -26 29 -26 q27 0 29 26 q-9 -13 -29 -13 q-20 0 -29 13Z" fill="#2f2a26"/>
    <path d="M31 50 q6 -4 10 2 M89 50 q-6 -4 -10 2" stroke="#c9c4bc" stroke-width="3" stroke-linecap="round"/>
    <g stroke="#6b5c48" stroke-width="2" fill="none">
      <circle cx="48" cy="57" r="9"/><circle cx="72" cy="57" r="9"/><line x1="57" y1="57" x2="63" y2="57"/>
    </g>
    ${eyes("#2f2a26", 57)}
    ${nose(60, "#dd8f63")}
    ${smile(80, "#b9764f", 8)}
  `),

  // 苏格拉底：秃顶、白色卷发圈、浓密卷白胡、古希腊气质
  socrates: () => W("sc", "#eae7de", `
    <ellipse cx="60" cy="58" rx="30" ry="32" fill="#e6b98a"/>
    <path d="M30 62 q-4 -20 8 -22 q-6 -4 -10 6 q-2 8 2 16Z" fill="#efece6"/>
    <path d="M90 62 q4 -20 -8 -22 q6 -4 10 6 q2 8 -2 16Z" fill="#efece6"/>
    <path d="M33 44 q6 -8 14 -6 q4 -6 13 -6 q9 0 13 6 q8 -2 14 6 q-8 -4 -14 0 q-6 -4 -13 -3 q-7 -1 -13 3 q-6 -4 -14 0Z" fill="#efece6"/>
    <path d="M34 62 q3 26 26 32 q23 -6 26 -32 q-6 8 -13 10 q4 6 -3 8 q-4 4 -10 4 q-6 0 -10 -4 q-7 -2 -3 -8 q-7 -2 -13 -10Z" fill="#e9e5dd"/>
    <path d="M50 82 q10 5 20 0" stroke="#cfc9bd" stroke-width="2.2" fill="none"/>
    <path d="M40 48 q7 -3 13 1 M67 49 q7 -4 13 -1" stroke="#d8d3c8" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    ${eyes("#3a2f28", 56)}
    ${nose(60, "#cf8259")}
  `),

  // 孔子：束发长须、古代中式、慈眉、发冠一缕
  confucius: () => W("cf", "#efe7dc", `
    <ellipse cx="60" cy="60" rx="29" ry="33" fill="#ecc079"/>
    <path d="M31 52 q0 -30 29 -30 q29 0 29 30 q-4 -20 -29 -20 q-25 0 -29 20Z" fill="#3a332b"/>
    <path d="M52 24 q8 -8 16 0 q-8 -3 -16 0Z" fill="#5a4d3f"/>
    <path d="M36 60 q2 26 24 34 q22 -8 24 -34 q-5 10 -12 12 q3 14 -12 20 q-15 -6 -12 -20 q-7 -2 -12 -12Z" fill="#4a4038"/>
    <path d="M46 66 q14 6 28 0 q-5 8 -14 8 q-9 0 -14 -8Z" fill="#ecc079"/>
    <path d="M39 50 q8 -4 15 0 M66 50 q8 -4 15 0" stroke="#3a332b" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    ${eyes("#2f2a26", 57)}
    ${nose(60, "#d68a5f")}
    <path d="M52 62 q3 4 0 8" stroke="#3a332b" stroke-width="1.6" fill="none" opacity=".5"/>
  `),

  // 山姆·奥特曼：年轻、棕色卷短发、无镜、机灵的微笑
  altman: () => W("al", "#e9edf1", `
    <ellipse cx="60" cy="62" rx="29" ry="33" fill="#eec48a"/>
    <path d="M31 54 q0 -30 29 -30 q29 0 29 30 q-3 -12 -10 -15 q2 6 -4 5 q-5 -9 -11 -6 q1 6 -6 4 q-6 -6 -12 -1 q-3 5 -5 14Z" fill="#6b4a2e"/>
    <path d="M40 50 q8 -3 15 0 M65 50 q8 -3 15 0" stroke="#6b4a2e" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    ${eyes("#2f2a26", 58)}
    ${nose(60, "#e0925f")}
    ${smile(80, "#bd7a4f", 8)}
  `),

  // 达利欧：银灰卷发、方脸、细框镜、沉稳
  dalio: () => W("da", "#e8eaec", `
    <ellipse cx="60" cy="62" rx="31" ry="34" fill="#eec48a"/>
    <path d="M29 52 q1 -20 12 -25 q-3 8 0 12 q4 -10 12 -12 q-2 7 2 9 q5 -10 13 -8 q6 3 8 10 q5 -3 9 3 q4 8 3 16 q-6 -16 -30 -16 q-24 0 -30 16Z" fill="#c8c4bd"/>
    <path d="M30 52 q4 -6 9 -3 M90 52 q-4 -6 -9 -3" stroke="#c8c4bd" stroke-width="4" stroke-linecap="round"/>
    <g stroke="#7a6f5e" stroke-width="1.8" fill="none">
      <rect x="39" y="52" width="18" height="13" rx="5"/><rect x="63" y="52" width="18" height="13" rx="5"/><line x1="57" y1="58" x2="63" y2="58"/>
    </g>
    ${eyes("#2f2a26", 58)}
    ${nose(60, "#e0925f")}
    ${flatMouth(81, "#a9765a")}
  `),

  // 万维钢：中年学者、短黑发、黑框方镜、理性温和
  wanwg: () => W("ww", "#eceee9", `
    <ellipse cx="60" cy="62" rx="29" ry="33" fill="#ecc079"/>
    <path d="M32 52 q1 -28 28 -28 q27 0 28 28 q-8 -14 -28 -14 q-20 0 -28 14Z" fill="#2b2620"/>
    <g stroke="#33302b" stroke-width="3.4" fill="#fff" fill-opacity=".2">
      <rect x="36" y="52" width="20" height="16" rx="5"/><rect x="64" y="52" width="20" height="16" rx="5"/><line x1="56" y1="59" x2="64" y2="59"/>
    </g>
    ${eyes("#2f2a26", 60)}
    ${nose(60, "#dd8f63")}
    ${flatMouth(81, "#ab6f4f")}
  `),

  // 余华：中年、蓬松黑发略乱、无镜、含笑带狡黠（招牌笑）
  yuhua: () => W("yh", "#ece8e2", `
    <ellipse cx="60" cy="62" rx="29" ry="33" fill="#e8be7c"/>
    <path d="M30 54 q-2 -32 30 -32 q32 0 30 32 q-4 -10 -9 -14 q1 7 -5 4 q-4 -8 -10 -8 q0 6 -6 5 q-4 -6 -11 -3 q1 6 -6 6 q-5 3 -3 12Z" fill="#26221d"/>
    <path d="M39 51 q8 -4 15 1 M66 52 q8 -5 15 -1" stroke="#26221d" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    <path d="M44 58 q4 3 9 0 M67 58 q4 3 9 0" stroke="#2f2a26" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    ${nose(60, "#dc8b5f")}
    <path d="M46 78 q14 12 28 0" stroke="#b06a45" stroke-width="3" fill="none" stroke-linecap="round"/>
  `),
};

// 品牌 Logo：圆桌 + 灯泡（智识的操作系统）
const LOGO_SVG = `
<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" class="logo-mark">
  <circle cx="24" cy="24" r="20.5" fill="#f5ecd7" stroke="#cbab6c" stroke-width="2.5"/>
  <ellipse cx="24" cy="30" rx="12.5" ry="5.5" fill="#c69a55"/>
  <ellipse cx="24" cy="28.5" rx="12.5" ry="5.5" fill="#e0b56b"/>
  <path d="M24 10 a6.6 6.6 0 0 1 3.8 11.9 c-.6 .5 -.9 1.3 -.9 2.1 h-5.8 c0 -.8 -.3 -1.6 -.9 -2.1 A6.6 6.6 0 0 1 24 10Z" fill="#ffd45e"/>
  <path d="M24 10 a6.6 6.6 0 0 1 3.8 11.9 c-.6 .5 -.9 1.3 -.9 2.1 h-5.8 c0 -.8 -.3 -1.6 -.9 -2.1 A6.6 6.6 0 0 1 24 10Z" fill="#fff2b8" opacity=".5"/>
  <rect x="21" y="24.5" width="6" height="2.2" rx="1.1" fill="#a07f3c"/>
</svg>`;

// 雅致的扁平彩蛋（替代之前的丑 emoji）
const PROP_SVG = {
  book: `
  <svg viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg" class="prop-svg">
    <rect x="10" y="16" width="40" height="30" rx="3" fill="#b9764f"/>
    <rect x="14" y="12" width="34" height="30" rx="3" fill="#d98b57"/>
    <rect x="14" y="12" width="34" height="30" rx="3" fill="#fff" opacity=".12"/>
    <path d="M31 12 v30" stroke="#a85f3a" stroke-width="1.5" opacity=".5"/>
    <path d="M19 22 h9 M19 27 h9 M35 22 h9 M35 27 h9" stroke="#fff" stroke-width="1.6" opacity=".55" stroke-linecap="round"/>
  </svg>`,
  coffee: `
  <svg viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg" class="prop-svg">
    <path d="M17 26 h22 v10 a11 11 0 0 1 -22 0 Z" fill="#f4ead2"/>
    <path d="M39 28 h4 a5 5 0 0 1 0 10 h-4" fill="none" stroke="#f4ead2" stroke-width="3"/>
    <ellipse cx="28" cy="26" rx="11" ry="3.4" fill="#6f4a2f"/>
    <path d="M23 16 q3 -4 0 -8 M30 16 q3 -4 0 -8" stroke="#c9b78e" stroke-width="2" fill="none" stroke-linecap="round" opacity=".8"/>
  </svg>`,
};

export { AVATAR_SVG, LOGO_SVG, PROP_SVG };
