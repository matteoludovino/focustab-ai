/** The few pages a browser opens on the server (after checkout, after the portal), in Portuguese. */
export function page(title: string, message: string, body = ""): string {
  const escape = (text: string) =>
    text.replace(
      /[&<>"]/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!
    )
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)} · FocusTab AI</title>
<style>
  body { font: 16px/1.5 system-ui, sans-serif; background: #f6f6f8; color: #1d1d24; margin: 0;
    display: grid; place-items: center; min-height: 100vh; padding: 16px; box-sizing: border-box }
  main { background: #fff; border-radius: 16px; padding: 32px; max-width: 420px; text-align: center;
    box-shadow: 0 1px 3px #0001 }
  h1 { font-size: 20px; margin: 0 0 8px } p { margin: 0 0 16px; color: #555 }
  button { font: inherit; background: #6366f1; color: #fff; border: 0; border-radius: 8px;
    padding: 10px 18px; cursor: pointer }
</style>
</head>
<body><main><h1>${escape(title)}</h1><p>${escape(message)}</p>${body}</main></body>
</html>`
}
