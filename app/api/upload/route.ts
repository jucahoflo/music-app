import { NextResponse } from 'next/server'
import { callAppsScript } from '@/lib/apps-script'

export const maxDuration = 60 // para que Vercel no corte si el archivo es grande

export async function POST(request: Request) {
  try {
    const fd = await request.formData()
    const file = fd.get('file') as File
    const type = (fd.get('type') as string) || 'audio'

    if (!file) return NextResponse.json({ error: 'Falta archivo' }, { status: 400 })

    const buffer = Buffer.from(await file.arrayBuffer())
    const base64 = buffer.toString('base64')
    const mimeType = type === 'pdf' ? 'application/pdf' : 'audio/mpeg'

    const result = await callAppsScript({
      action: 'uploadFile',
      filename: file.name,
      mimeType,
      base64,
    })

    return NextResponse.json({ success: true, url: result.url })
  } catch (e: any) {
    console.error('upload error', e)
    return NextResponse.json({ error: e.message || 'Error subiendo archivo' }, { status: 500 })
  }
}
