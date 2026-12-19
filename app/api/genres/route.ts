import { NextResponse } from 'next/server'
import { getGenres, getSongs } from '@/lib/sheets'

export async function GET() {
  try {
    const [genres, songs] = await Promise.all([getGenres(), getSongs()])
    const withCount = genres.map(g => ({
      ...g,
      songCount: songs.filter(s => s.genreSlug === g.slug).length,
    }))
    return NextResponse.json(withCount)
  } catch (e) {
    console.error('Error cargando géneros:', e)
    return NextResponse.json({ error: 'Error cargando géneros' }, { status: 500 })
  }
}
