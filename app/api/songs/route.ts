import { NextResponse } from 'next/server'
import { getSongs } from '@/lib/sheets'
import { callAppsScript } from '@/lib/apps-script'

export async function GET() {
  try {
    return NextResponse.json(await getSongs())
  } catch (e) {
    console.error('Error GET songs:', e)
    return NextResponse.json({ error: 'Error cargando canciones' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { title, artist, genreSlug, duration, mp3Url, pdfUrl } = body

    if (!title || !artist || !genreSlug || !mp3Url || !pdfUrl) {
      return NextResponse.json({ error: 'Faltan datos' }, { status: 400 })
    }

    const result = await callAppsScript({
      action: 'addSong',
      title,
      artist,
      genreSlug,
      duration,
      mp3Url,
      pdfUrl,
    })

    return NextResponse.json({ success: true, song: result })
  } catch (e: any) {
    console.error('songs POST error', e)
    return NextResponse.json({ error: e.message || 'Error guardando canción' }, { status: 500 })
  }
}
