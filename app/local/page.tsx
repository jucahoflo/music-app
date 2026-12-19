'use client'
import { useState, useEffect } from 'react'

interface LocalFile {
  name: string
  blob: Blob
  url: string
  genre?: string
}

const DB_NAME = 'music-local-db'
const STORE = 'files'
const GENRES = [
  'Balada', 'Pop', 'Rock', 'Bachata', 'Ranchera', 'Merengues',
  'Bailables', 'Salsa', 'Bolero', 'Madres', 'Padre', 'Religiosa',
  'Agropecuaria Popular', 'Villancicos'
]

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 2)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE)
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function saveFiles(type: 'mp3' | 'pdf', files: any[]) {
  const db = await openDB()
  const tx = db.transaction(STORE, 'readwrite')
  tx.objectStore(STORE).put(files, type)
  await new Promise(res => (tx.oncomplete = res))
}

async function loadSavedFiles(type: 'mp3' | 'pdf'): Promise<any[]> {
  const db = await openDB()
  const tx = db.transaction(STORE, 'readonly')
  return new Promise(resolve => {
    const req = tx.objectStore(STORE).get(type)
    req.onsuccess = () => resolve(req.result || [])
    req.onerror = () => resolve([])
  })
}

async function clearAllFiles() {
  const db = await openDB()
  const tx = db.transaction(STORE, 'readwrite')
  tx.objectStore(STORE).clear()
  await new Promise(res => (tx.oncomplete = res))
}

export default function LocalPage() {
  const [mp3Files, setMp3Files] = useState<LocalFile[]>([])
  const [pdfFiles, setPdfFiles] = useState<LocalFile[]>([])
  const [currentSong, setCurrentSong] = useState<LocalFile | null>(null)
  const [currentPdf, setCurrentPdf] = useState<LocalFile | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [audio, setAudio] = useState<HTMLAudioElement | null>(null)
  const [loading, setLoading] = useState(true)
  const [selectedGenre, setSelectedGenre] = useState<string>('Todos')
  const [newGenre, setNewGenre] = useState<string>('')

  const toLocalFiles = (files: any[]): LocalFile[] =>
    files.map(f => ({
      name: f.name,
      blob: f,
      url: URL.createObjectURL(f),
      genre: f.genre || ''
    }))

  useEffect(() => {
    (async () => {
      const [savedMp3, savedPdf] = await Promise.all([
        loadSavedFiles('mp3'),
        loadSavedFiles('pdf'),
      ])
      setMp3Files(toLocalFiles(savedMp3))
      setPdfFiles(toLocalFiles(savedPdf))
      setLoading(false)
    })()
  }, [])

  const handleFolder = (type: 'mp3' | 'pdf') => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = type === 'mp3' ? '.mp3,audio/mpeg' : '.pdf,application/pdf'
    input.multiple = true
    input.onchange = async () => {
      if (!input.files) return
      const newFiles = Array.from(input.files)
      const saved = await loadSavedFiles(type)
      const existingNames = new Set(saved.map((f: any) => f.name.toLowerCase()))
      const filesWithGenre = newFiles.map(f => {
        const fileAny = f as any
        if (type === 'mp3') fileAny.genre = newGenre || ''
        return fileAny
      })
      const merged = [
        ...saved,
        ...filesWithGenre.filter((f: any) => !existingNames.has(f.name.toLowerCase()))
      ]
      await saveFiles(type, merged)
      if (type === 'mp3') setMp3Files(toLocalFiles(merged))
      else setPdfFiles(toLocalFiles(merged))
    }
    input.click()
  }

  // 🔥 Borrar un MP3 individual
  const deleteSong = async (fileName: string) => {
    if (!confirm(`¿Borrar "${fileName.replace(/\.[^.]+$/, '')}" de la lista?`)) return

    const saved = await loadSavedFiles('mp3')
    const filtered = saved.filter((f: any) => f.name !== fileName)
    await saveFiles('mp3', filtered)
    setMp3Files(toLocalFiles(filtered))

    if (currentSong?.name === fileName) stop()
  }

  // 🔥 Borrar un PDF individual
  const deletePdf = async (fileName: string) => {
    if (!confirm(`¿Borrar el PDF "${fileName}"?`)) return

    const saved = await loadSavedFiles('pdf')
    const filtered = saved.filter((f: any) => f.name !== fileName)
    await saveFiles('pdf', filtered)
    setPdfFiles(toLocalFiles(filtered))

    if (currentPdf?.name === fileName) setCurrentPdf(null)
  }

  const handleClear = async () => {
    if (!confirm('¿Borrar TODA la biblioteca guardada?')) return
    await clearAllFiles()
    setMp3Files([])
    setPdfFiles([])
    stop()
  }

  const playSong = (f: LocalFile) => {
    if (audio) { audio.pause(); audio.currentTime = 0 }
    const a = new Audio(f.url)
    a.play()
    setAudio(a)
    setCurrentSong(f)
    setIsPlaying(true)
    a.onended = () => setIsPlaying(false)
  }

  const togglePlay = () => {
    if (!audio) return
    if (isPlaying) { audio.pause(); setIsPlaying(false) }
    else { audio.play(); setIsPlaying(true) }
  }

  const stop = () => {
    if (audio) { audio.pause(); audio.currentTime = 0; setAudio(null) }
    setIsPlaying(false)
    setCurrentSong(null)
  }

  const matchPdf = (mp3Name: string) => {
    const base = mp3Name.replace(/\.[^.]+$/, '').toLowerCase()
    return pdfFiles.find(p => p.name.replace(/\.[^.]+$/, '').toLowerCase() === base)
  }

  const filteredSongs = selectedGenre === 'Todos'
    ? mp3Files
    : mp3Files.filter(f => f.genre === selectedGenre)

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center bg-gray-900 text-white">Cargando biblioteca...</div>
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-purple-900 to-gray-900 text-white pb-40 p-4">
      <style jsx>{`
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        .spin-slow { animation: spin 8s linear infinite; }
        .spin-paused { animation-play-state: paused; }
      `}</style>

      <div className="max-w-2xl mx-auto">
        {/* Disco de vinilo */}
        <div className="flex justify-center mb-6">
          <div className={`relative w-56 h-56 rounded-full bg-black shadow-2xl border-4 border-gray-800 ${isPlaying ? 'spin-slow' : 'spin-paused'}`} style={{ animationPlayState: isPlaying ? 'running' : 'paused' }}>
            <div className="absolute inset-0 rounded-full" style={{
              background: 'repeating-radial-gradient(circle at center, #111 0px, #111 2px, #222 2px, #222 4px)'
            }} />
            <div className="absolute inset-[38%] rounded-full bg-gradient-to-br from-pink-500 to-purple-700 flex items-center justify-center shadow-inner">
              <span className="text-2xl">🎵</span>
            </div>
            <div className="absolute inset-[48%] rounded-full bg-gray-900" />
          </div>
        </div>

        {currentSong && (
          <div className="text-center mb-4">
            <div className="text-xl font-bold truncate px-4">{currentSong.name.replace(/\.[^.]+$/, '')}</div>
            {currentSong.genre && <div className="text-sm text-purple-300">🎼 {currentSong.genre}</div>}
          </div>
        )}

        <h1 className="text-3xl font-bold text-center mb-4">📱 Biblioteca Local</h1>

        {/* Género nuevo */}
        <div className="mb-4 bg-white/10 rounded-lg p-3 backdrop-blur">
          <label className="block text-sm font-medium mb-1">Género para los nuevos MP3:</label>
          <select value={newGenre} onChange={e => setNewGenre(e.target.value)} className="w-full px-3 py-2 border rounded-lg text-gray-900">
            <option value="">Sin género</option>
            {GENRES.map(g => <option key={g} value={g}>{g}</option>)}
          </select>
        </div>

        {/* Botones elegir */}
        <div className="flex flex-wrap gap-2 justify-center mb-4">
          <button onClick={() => handleFolder('mp3')} className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-3 rounded-lg font-semibold shadow">
            🎵 Elegir MP3 ({mp3Files.length})
          </button>
          <button onClick={() => handleFolder('pdf')} className="bg-purple-600 hover:bg-purple-700 text-white px-5 py-3 rounded-lg font-semibold shadow">
            📄 Elegir PDF ({pdfFiles.length})
          </button>
          {(mp3Files.length > 0 || pdfFiles.length > 0) && (
            <button onClick={handleClear} className="bg-red-600 hover:bg-red-700 text-white px-5 py-3 rounded-lg font-semibold shadow">
              🗑️ Borrar todo
            </button>
          )}
        </div>

        {/* Filtros de género */}
        <div className="flex flex-wrap gap-2 mb-4 justify-center">
          <button onClick={() => setSelectedGenre('Todos')} className={`px-3 py-1 rounded-full text-sm ${selectedGenre === 'Todos' ? 'bg-blue-600 text-white' : 'bg-white/20 text-white'}`}>
            Todos
          </button>
          {GENRES.map(g => {
            const count = mp3Files.filter(f => f.genre === g).length
            if (count === 0) return null
            return (
              <button key={g} onClick={() => setSelectedGenre(g)} className={`px-3 py-1 rounded-full text-sm ${selectedGenre === g ? 'bg-blue-600 text-white' : 'bg-white/20 text-white'}`}>
                {g} ({count})
              </button>
            )
          })}
        </div>

        {/* Lista */}
        <div className="space-y-2">
          {filteredSongs.map(f => {
            const pdf = matchPdf(f.name)
            const isCurrent = currentSong?.name === f.name
            return (
              <div key={f.name} className={`bg-white/10 backdrop-blur rounded-lg p-4 flex justify-between items-center ${isCurrent ? 'ring-2 ring-pink-500' : ''}`}>
                <div className="min-w-0 flex-1">
                  <div className="font-medium truncate">{f.name.replace(/\.[^.]+$/, '')}</div>
                  {f.genre && <div className="text-xs text-purple-300">🎼 {f.genre}</div>}
                  {pdf && <div className="text-xs text-green-400">📄 Letra disponible</div>}
                </div>
                <div className="flex gap-2 ml-2">
                  <button onClick={() => playSong(f)} className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded">
                    {isCurrent && isPlaying ? '⏸' : '▶'}
                  </button>
                  {pdf && (
                    <button onClick={() => setCurrentPdf(pdf)} className="bg-gray-600 hover:bg-gray-700 text-white px-4 py-2 rounded">📄</button>
                  )}
                  <button onClick={() => deleteSong(f.name)} className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded">🗑️</button>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {currentPdf && (
        <div className="fixed inset-0 bg-black z-50 flex flex-col">
          <div className="bg-gray-900 text-white p-3 flex justify-between items-center">
            <span className="font-semibold truncate">{currentPdf.name}</span>
            <button onClick={() => setCurrentPdf(null)} className="bg-red-600 px-4 py-1 rounded">✕ Cerrar</button>
          </div>
          <iframe src={currentPdf.url} className="flex-1 w-full bg-white" title={currentPdf.name} />
        </div>
      )}

      {currentSong && (
        <div className="fixed bottom-0 left-0 right-0 bg-black/80 backdrop-blur text-white p-4 shadow-2xl border-t border-purple-500/30">
          <div className="max-w-2xl mx-auto flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="font-bold truncate">{currentSong.name.replace(/\.[^.]+$/, '')}</div>
              {currentSong.genre && <div className="text-xs text-purple-300">🎼 {currentSong.genre}</div>}
            </div>
            <div className="flex gap-2">
              <button onClick={togglePlay} className="bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded-full">{isPlaying ? '⏸' : '▶'}</button>
              <button onClick={stop} className="bg-red-600 hover:bg-red-700 px-4 py-2 rounded-full">⏹</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
