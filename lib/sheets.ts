// lib/sheets.ts

const SHEET_ID = '2PACX-1vQ9j91TdShn9rZHuLgpgSdSL1-wqLwKEm3Be9mfwQsO20QiWSRlsMU7sPzy5QzBg_JIOlP0Gpy1F9n4'

export interface Genre {
  id: string
  name: string
  slug: string
  color: string
  icon: string
}

export interface Song {
  id: string
  title: string
  artist: string
  genreSlug: string
  duration: string
  mp3Url: string
  pdfUrl: string
  createdAt: string
}

export interface User {
  id: string
  username: string
  email: string
  passwordHash: string
  role: string
  createdAt: string
}

// Convierte CSV a array de arrays
function parseCSV(csv: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let inQuotes = false

  for (let i = 0; i < csv.length; i++) {
    const ch = csv[i]
    const next = csv[i + 1]

    if (inQuotes) {
      if (ch === '"' && next === '"') { cell += '"'; i++ }
      else if (ch === '"') { inQuotes = false }
      else { cell += ch }
    } else {
      if (ch === '"') inQuotes = true
      else if (ch === ',') { row.push(cell); cell = '' }
      else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = '' }
      else if (ch === '\r') { /* skip */ }
      else { cell += ch }
    }
  }
  if (cell.length > 0 || row.length > 0) { row.push(cell); rows.push(row) }
  return rows
}

// Obtiene el gid de una pestaña por nombre desde pubhtml
async function getGidBySheetName(sheetName: string): Promise<string | null> {
  const htmlUrl = `https://docs.google.com/spreadsheets/d/e/${SHEET_ID}/pubhtml`
  const res = await fetch(htmlUrl, { next: { revalidate: 300 } })
  const html = await res.text()

  const regex = new RegExp(`href="#gid=(\\d+)"[^>]*>${sheetName}<`, 'i')
  const match = html.match(regex)
  return match ? match[1] : null
}

async function fetchSheetCSV(sheetName: string): Promise<string[][]> {
  const gid = await getGidBySheetName(sheetName)
  const url = gid
    ? `https://docs.google.com/spreadsheets/d/e/${SHEET_ID}/pub?gid=${gid}&single=true&output=csv`
    : `https://docs.google.com/spreadsheets/d/e/${SHEET_ID}/pub?output=csv`

  const res = await fetch(url, { next: { revalidate: 60 } })
  if (!res.ok) throw new Error(`Error leyendo hoja ${sheetName}: ${res.status}`)
  const csv = await res.text()
  const rows = parseCSV(csv)
  return rows.slice(1).filter(r => r.some(c => c.trim() !== ''))
}

export async function getGenres(): Promise<Genre[]> {
  const rows = await fetchSheetCSV('Genres')
  return rows.map(r => ({
    id: r[0] || '',
    name: r[1] || '',
    slug: r[2] || '',
    color: r[3] || '',
    icon: r[4] || '',
  }))
}

export async function getSongs(): Promise<Song[]> {
  const rows = await fetchSheetCSV('Songs')
  return rows.map(r => ({
    id: r[0] || '',
    title: r[1] || '',
    artist: r[2] || '',
    genreSlug: r[3] || '',
    duration: r[4] || '',
    mp3Url: r[5] || '',
    pdfUrl: r[6] || '',
    createdAt: r[7] || '',
  }))
}

export async function getSongsByGenre(slug: string): Promise<Song[]> {
  const songs = await getSongs()
  return songs.filter(s => s.genreSlug === slug)
}

export async function getUsers(): Promise<User[]> {
  const rows = await fetchSheetCSV('Users')
  return rows.map(r => ({
    id: r[0] || '',
    username: r[1] || '',
    email: r[2] || '',
    passwordHash: r[3] || '',
    role: r[4] || 'user',
    createdAt: r[5] || '',
  }))
}

export async function findUserByUsername(username: string): Promise<User | null> {
  const users = await getUsers()
  return users.find(u => u.username === username) || null
}
