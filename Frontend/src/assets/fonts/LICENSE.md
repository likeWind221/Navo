# OPPO Sans 字体许可说明

`src/assets/fonts/` 下的三个 woff2 文件是 **OPPO Sans 3.0 中文版**（Regular / Medium / Bold），
`src/styles/fonts.css` 里的三条 `@font-face` 直接引用它们，字重分别是 400 / 500 / 700。

- 权利方：OPPO 广东移动通信有限公司（OPPO Sans）
- 获取渠道：OPPO 官方网站公开的 webfont 资产
  `https://www.oppo.com/content/dam/statics/fonts/cn/OPPOSans3.0cn-{Regular,Medium,Bold}.woff2`
- 授权范围：官方声明个人与企业均可免费使用，**包含商业用途**。
- 使用限制（官方条款）：不得改编或二次开发字体、不得单独售卖字体、不得向他人提供其他下载渠道。
  Navo 只在产品内自托管并原样引用这三个字体文件，不做字形修改、不做子集切割、不对外分发。
- 更换方式：替换同名文件即可，`src/styles/fonts.css` 中的 `@font-face` 无需改动。

字体加载失败时，`--font-sans` 会回退到 system-ui / PingFang SC / Microsoft YaHei 等系统字体，
排版不会塌陷。
