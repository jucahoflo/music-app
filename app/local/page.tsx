'use client'
import { useState, useEffect, useRef } from 'react'

interface LocalFile {
  name: string
  blob: Blob
  genre?: string
}

interface StoredFile {
  name: string
  blob: Blob
  genre?: string
}

const DB_NAME = 'music-local-db'
const STORE = 'files'
const GENRES = [
  'Balada', 'Pop', 'Rock', 'Bachata', 'Ranchera', 'Merengues',
  'Bailables', 'Salsa', 'Bolero', 'Madres', 'Padre', 'Religiosa',
  'Agropecuaria Popular', 'Villancicos', 'Vallenato'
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

async function putFile(key: string, value: StoredFile) {
  const db = await openDB()
  const tx = db.transaction(STORE, 'readwrite')
  tx.objectStore(STORE).put(value, key)
  await new Promise(res => (tx.oncomplete = res))
}

async function getAllFiles(prefix: string): Promise<StoredFile[]> {
  const db = await openDB()
  const tx = db.transaction(STORE, 'readonly')
  const store = tx.objectStore(STORE)
  return new Promise(resolve => {
    const result: StoredFile[] = []
    const req = store.openCursor()
    req.onsuccess = () => {
      const cursor = req.result
      if (cursor) {
        const key = String(cursor.key)
        if (key.startsWith(prefix)) result.push(cursor.value)
        cursor.continue()
      } else resolve(result)
    }
    req.onerror = () => resolve([])
  })
}

async function deleteFile(key: string) {
  const db = await openDB()
  const tx = db.transaction(STORE, 'readwrite')
  tx.objectStore(STORE).delete(key)
  await new Promise(res => (tx.oncomplete = res))
}

async function clearPrefix(prefix: string) {
  const db = await openDB()
  const tx = db.transaction(STORE, 'readwrite')
  const store = tx.objectStore(STORE)
  await new Promise(res => {
    const req = store.openCursor()
    req.onsuccess = () => {
      const cursor = req.result
      if (cursor) {
        if (String(cursor.key).startsWith(prefix)) cursor.delete()
        cursor.continue()
      } else res(null)
    }
    req.onerror = () => res(null)
  })
}

export default function LocalPage() {
  const [mp3Files, setMp3Files] = useState<LocalFile[]>([])
  const [pdfFiles, setPdfFiles] = useState<StoredFile[]>([])
  const [currentSong, setCurrentSong] = useState<LocalFile | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [loading, setLoading] = useState(true)
  const [selectedGenre, setSelectedGenre] = useState<string>('Todos')
  const [newGenre, setNewGenre] = useState<string>('')
  const [currentPdf, setCurrentPdf] = useState<StoredFile | null>(null)
  const [pdfUrl, setPdfUrl] = useState<string | null>(null)

  const audioRef = useRef<HTMLAudioElement | null>(null)
  const currentUrlRef = useRef<string | null>(null)

  useEffect(() => {
    (async () => {
      const [savedMp3, savedPdf] = await Promise.all([
        getAllFiles('mp3:'),
        getAllFiles('pdf:'),
      ])
      setMp3Files(savedMp3)
      setPdfFiles(savedPdf)
      setLoading(false)
    })()
  }, [])

  useEffect(() => {
    if (!currentPdf) {
      if (pdfUrl) {
        URL.revokeObjectURL(pdfUrl)
        setPdfUrl(null)
      }
      return
    }
    const url = URL.createObjectURL(currentPdf.blob)
    setPdfUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [currentPdf])

  const handleFolder = (type: 'mp3' | 'pdf') => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = type === 'mp3' ? '.mp3,audio/mpeg' : '.pdf,application/pdf'
    input.multiple = true
    input.onchange = async () => {
      if (!input.files) return
      const selected = Array.from(input.files)
      const prefix = type === 'mp3' ? 'mp3:' : 'pdf:'
      const existing = await getAllFiles(prefix)
      const existingNames = new Set(existing.map(f => f.name.toLowerCase()))

      for (const file of selected) {
        const key = prefix + file.name.toLowerCase()
        if (!existingNames.has(file.name.toLowerCase())) {
          await putFile(key, {
            name: file.name,
            blob: file,
            genre: type === 'mp3' ? (newGenre || '') : ''
          })
        }
      }

      const updated = await getAllFiles(prefix)
      if (type === 'mp3') setMp3Files(updated)
      else setPdfFiles(updated)
    }
    input.click()
  }

  const deleteSong = async (fileName: string) => {
    if (!confirm(`Borrar ${fileName.replace(/\.[^.]+$/, '')} de la lista?`)) return
    await deleteFile('mp3:' + fileName.toLowerCase())
    const updated = await getAllFiles('mp3:')
    setMp3Files(updated)
    if (currentSong?.name === fileName) stop()
  }

  const handleClear = async () => {
    if (!confirm('Borrar TODA la biblioteca guardada?')) return
    await clearPrefix('mp3:')
    await clearPrefix('pdf:')
    setMp3Files([])
    setPdfFiles([])
    stop()
  }

  const stop = () => {
    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current.currentTime = 0
      audioRef.current = null
    }
    if (currentUrlRef.current) {
      URL.revokeObjectURL(currentUrlRef.current)
      currentUrlRef.current = null
    }
    setIsPlaying(false)
    setCurrentSong(null)
  }

  const playSong = (f: LocalFile) => {
    stop()
    try {
      const url = URL.createObjectURL(f.blob)
      currentUrlRef.current = url
      const a = new Audio(url)
      audioRef.current = a
      a.onended = () => setIsPlaying(false)
      a.onerror = () => setIsPlaying(false)
      const p = a.play()
      if (p && p.then) {
        p.then(() => { setCurrentSong(f); setIsPlaying(true) }).catch(() => setIsPlaying(false))
      } else {
        setCurrentSong(f); setIsPlaying(true)
      }
    } catch {
      setIsPlaying(false)
    }
  }

  const togglePlay = () => {
    const a = audioRef.current
    if (!a) return
    if (isPlaying) { a.pause(); setIsPlaying(false) }
    else { a.play().then(() => setIsPlaying(true)).catch(console.error) }
  }

  const matchPdf = (mp3Name: string) => {
    const base = mp3Name.replace(/\.[^.]+$/, '').toLowerCase()
    return pdfFiles.find(p => p.name.replace(/\.[^.]+$/, '').toLowerCase() === base)
  }

  const openPdf = (pdf: StoredFile) => {
    const url = URL.createObjectURL(pdf.blob)
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent)
    if (isIOS) {
      // En iPhone: abrir en pestaña nueva para visor nativo completo
      window.open(url, '_blank')
      setTimeout(() => URL.revokeObjectURL(url), 60000)
    } else {
      // En PC/Android: usar modal con iframe
      setCurrentPdf(pdf)
    }
  }

  const closePdf = () => {
    setCurrentPdf(null)
  }

  const filteredSongs = selectedGenre === 'Todos'
    ? mp3Files
    : mp3Files.filter(f => f.genre === selectedGenre)

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center bg-gray-900 text-white">Cargando biblioteca...</div>
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-purple-900 to-gray-900 text-white pb-40 p-4">
      <div className="max-w-2xl mx-auto">
        <div className="flex justify-center mb-6">
          <div
            className={`relative w-56 h-56 rounded-full bg-black shadow-2xl border-4 border-gray-800 ${isPlaying ? 'spin-slow' : 'spin-paused'}`}
            style={{ animationPlayState: isPlaying ? 'running' : 'paused' }}
          >
            <div className="absolute inset-0 rounded-full" style={{ background: 'repeating-radial-gradient(circle at center, #111 0px, #111 2px, #222 2px, #222 4px)' }} />
            <div className="absolute inset-[30%] rounded-full bg-gradient-to-br from-pink-500 to-purple-700 flex items-center justify-center shadow-inner border-2 border-white/20">
              <span className="text-center text-[10px] font-bold leading-tight px-2 tracking-wider">JC FLOREZ</span>
            </div>
            <div className="absolute inset-[47%] rounded-full bg-gray-900" />
          </div>
        </div>

        {currentSong && (
          <div className="text-center mb-4">
            <div className="text-xl font-bold truncate px-4">{currentSong.name.replace(/\.[^.]+$/, '')}</div>
            {currentSong.genre && <div className="text-sm text-purple-300">{currentSong.genre}</div>}
          </div>
        )}

        <h1 className="text-3xl font-bold text-center mb-4">MUSIC JC FLOREZ</h1>

        <div className="mb-4 bg-white/10 rounded-lg p-3 backdrop-blur">
          <label className="block text-sm font-medium mb-1">Genero para los nuevos MP3:</label>
          <select value={newGenre} onChange={e => setNewGenre(e.target.value)} className="w-full px-3 py-2 border rounded-lg text-gray-900">
            <option value="">Sin genero</option>
            {GENRES.map(g => <option key={g} value={g}>{g}</option>)}
          </select>
        </div>

        <div className="flex flex-wrap gap-2 justify-center mb-4">
          <button onClick={() => handleFolder('mp3')} className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-3 rounded-lg font-semibold shadow">
            Elegir MP3 ({mp3Files.length})
          </button>
          <button onClick={() => handleFolder('pdf')} className="bg-purple-600 hover:bg-purple-700 text-white px-5 py-3 rounded-lg font-semibold shadow">
            Elegir PDF ({pdfFiles.length})
          </button>
          {(mp3Files.length > 0 || pdfFiles.length > 0) && (
            <button onClick={handleClear} className="bg-red-600 hover:bg-red-700 text-white px-5 py-3 rounded-lg font-semibold shadow">
              Borrar todo
            </button>
          )}
        </div>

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

        <div className="space-y-2">
          {filteredSongs.map(f => {
            const pdf = matchPdf(f.name)
            const isCurrent = currentSong?.name === f.name
            return (
              <div key={f.name} className={`bg-white/10 backdrop-blur rounded-lg p-4 flex justify-between items-center ${isCurrent ? 'ring-2 ring-pink-500' : ''}`}>
                <div className="min-w-0 flex-1">
                  <div className="font-medium truncate">{f.name.replace(/\.[^.]+$/, '')}</div>
                  {f.genre && <div className="text-xs text-purple-300">{f.genre}</div>}
                  {pdf && <div className="text-xs text-green-400">Letra disponible</div>}
                </div>
                <div className="flex gap-2 ml-2">
                  <button onClick={() => playSong(f)} className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded">
                    {isCurrent && isPlaying ? 'Pausa' : 'Play'}
                  </button>
                  {pdf && (
                    <button onClick={() => openPdf(pdf)} className="bg-gray-600 hover:bg-gray-700 text-white px-4 py-2 rounded">PDF</button>
                  )}
                  <button onClick={() => deleteSong(f.name)} className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded">Borrar</button>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {currentPdf && pdfUrl && (
        <div className="fixed inset-0 bg-black z-50 flex flex-col">
          <div className="bg-gray-900 text-white p-3 flex justify-between items-center">
            <span className="font-semibold truncate">{currentPdf.name}</span>
            <div className="flex gap-2">
              <a href={pdfUrl} target="_blank" rel="noopener" className="bg-blue-600 px-3 py-1 rounded text-sm">Abrir aparte</a>
              <button onClick={closePdf} className="bg-red-600 px-4 py-1 rounded">Cerrar</button>
            </div>
          </div>
          <iframe src={`${pdfUrl}#toolbar=1&navpanes=0`} className="flex-1 w-full bg-white" title={currentPdf.name} style={{ minHeight: '80vh' }} />
        </div>
      )}

      {currentSong && (
        <div className="fixed bottom-0 left-0 right-0 bg-black/80 backdrop-blur text-white p-4 shadow-2xl border-t border-purple-500/30">
          <div className="max-w-2xl mx-auto flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="font-bold truncate">{currentSong.name.replace(/\.[^.]+$/, '')}</div>
              {currentSong.genre && <div className="text-xs text-purple-300">{currentSong.genre}</div>}
            </div>
            <div className="flex gap-2">
              <button onClick={togglePlay} className="bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded-full">{isPlaying ? 'Pausa' : 'Play'}</button>
              <button onClick={stop} className="bg-red-600 hover:bg-red-700 px-4 py-2 rounded-full">Stop</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
