const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbyipd56LBg4e-glMGL37hT7O8hbvpN-q8jLvTqsMQdHFzSg79AYRfr_3Yp10cb5vuaP7g/exec'

export async function callAppsScript(payload: Record<string, any>) {
  let url = APPS_SCRIPT_URL
  const body = JSON.stringify(payload)

  // Seguimos redirecciones manualmente (Google redirige /exec con un 302)
  for (let i = 0; i < 5; i++) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body,
      redirect: 'manual',
    })

    if ([301, 302, 303, 307, 308].includes(res.status)) {
      const loc = res.headers.get('location')
      if (!loc) throw new Error('Redirección sin location')
      url = loc.startsWith('http') ? loc : new URL(loc, url).toString()
      continue
    }

    const text = await res.text()
    console.log('Apps Script raw response:', text.slice(0, 200))

    try {
      const json = JSON.parse(text)
      if (json.ok === false) throw new Error(json.error || 'Error Apps Script')
      return json
    } catch {
      console.error('Respuesta no JSON:', text.slice(0, 300))
      throw new Error(`Apps Script no devolvió JSON: ${text.slice(0, 100)}`)
    }
  }
  throw new Error('Demasiadas redirecciones')
}
