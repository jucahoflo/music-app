import { NextResponse } from 'next/server'
import { getGenres, getSongsByGenre } from '@/lib/sheets'

export async function GET(
  _req: Request,
  { params }: { params: { slug: string } }
) {
  try {
    const [genres, songs] = await Promise.all([
      getGenres(),
      getSongsByGenre(params.slug),
    ])
    const genre = genres.find(g => g.slug === params.slug)
    if (!genre) return NextResponse.json({ songs: [] })
    return NextResponse.json({ ...genre, songs })
  } catch (e) {
    console.error('Error cargando género:', e)
    return NextResponse.json({ error: 'Error cargando género' }, { status: 500 })
  }
}
