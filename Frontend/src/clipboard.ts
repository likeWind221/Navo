/** 复制文本到剪贴板。
 *  Electron 的 file:// 运行时不提供 navigator.clipboard（非安全上下文），
 *  所以先试 Clipboard API，失败后回落到 textarea + execCommand。 */
export async function copyText(text: string): Promise<void> {
  try {
    if (navigator.clipboard !== undefined) {
      await navigator.clipboard.writeText(text);
      return;
    }
  } catch {
    // 权限被拒或上下文不安全，继续走回落路径
  }

  const area = document.createElement("textarea");
  area.value = text;
  area.readOnly = true;
  area.style.position = "fixed";
  area.style.top = "0";
  area.style.opacity = "0";
  document.body.append(area);
  area.select();
  const copied = document.execCommand("copy");
  area.remove();
  if (!copied) throw new Error("Clipboard write was rejected.");
}
