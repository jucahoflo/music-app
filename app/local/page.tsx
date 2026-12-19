'use client'
import { useState, useEffect } from 'react'

interface LocalFile {
  name: string
  blob: Blob
  url: string
}

const DB_NAME = 'music-local-db'
const STORE = 'files'

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE)
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function saveFiles(type: 'mp3' | 'pdf', files: File[]) {
  const db = await openDB()
  const tx = db.transaction(STORE, 'readwrite')
  tx.objectStore(STORE).put(files, type)
  await new Promise(res => (tx.oncomplete = res))
}

async function loadSavedFiles(type: 'mp3' | 'pdf'): Promise<File[]> {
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

  const toLocalFiles = (files: File[]): LocalFile[] =>
    files.map(f => ({ name: f.name, blob: f, url: URL.createObjectURL(f) }))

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

      // Cargar los guardados actuales
      const saved = await loadSavedFiles(type)

      // Combinar sin duplicar (por nombre)
      const existingNames = new Set(saved.map(f => f.name.toLowerCase()))
      const merged = [
        ...saved,
        ...newFiles.filter(f => !existingNames.has(f.name.toLowerCase()))
      ]

      // Guardar en IndexedDB
      await saveFiles(type, merged)

      // Actualizar estado UI
      if (type === 'mp3') setMp3Files(toLocalFiles(merged))
      else setPdfFiles(toLocalFiles(merged))
    }
    input.click()
  }

  const handleClear = async () => {
    if (!confirm('¿Borrar toda la biblioteca guardada?')) return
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

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center">Cargando biblioteca...</div>
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-28 p-4">
      <div className="max-w-2xl mx-auto">
        <h1 className="text-3xl font-bold text-center mb-2">📱 Biblioteca Local</h1>
        <p className="text-center text-sm text-gray-500 mb-4">
          Elegí tus carpetas de MP3 y PDF. Los nuevos se agregan sin borrar los anteriores.
        </p>

        <div className="flex flex-wrap gap-2 justify-center mb-6">
          <button onClick={() => handleFolder('mp3')} className="bg-blue-600 text-white px-5 py-3 rounded-lg font-semibold">
            🎵 Elegir MP3 ({mp3Files.length})
          </button>
          <button onClick={() => handleFolder('pdf')} className="bg-purple-600 text-white px-5 py-3 rounded-lg font-semibold">
            📄 Elegir PDF ({pdfFiles.length})
          </button>
          {(mp3Files.length > 0 || pdfFiles.length > 0) && (
            <button onClick={handleClear} className="bg-red-600 text-white px-5 py-3 rounded-lg font-semibold">
              🗑️ Borrar
            </button>
          )}
        </div>

        <div className="space-y-2">
          {mp3Files.map(f => {
            const pdf = matchPdf(f.name)
            const isCurrent = currentSong?.name === f.name
            return (
              <div key={f.name} className={`bg-white rounded-lg shadow p-4 flex justify-between items-center ${isCurrent ? 'ring-2 ring-blue-500' : ''}`}>
                <div className="min-w-0 flex-1">
                  <div className="font-medium truncate">{f.name.replace(/\.[^.]+$/, '')}</div>
                  {pdf && <div className="text-xs text-green-600">📄 Letra disponible</div>}
                </div>
                <div className="flex gap-2 ml-2">
                  <button onClick={() => playSong(f)} className="bg-blue-600 text-white px-4 py-2 rounded">
                    {isCurrent && isPlaying ? '⏸' : '▶'}
                  </button>
                  {pdf && (
                    <button onClick={() => setCurrentPdf(pdf)} className="bg-gray-600 text-white px-4 py-2 rounded">
                      📄
                    </button>
                  )}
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
            <button onClick={() => setCurrentPdf(null)} className="bg-red-600 px-4 py-1 rounded">
              ✕ Cerrar
            </button>
          </div>
          <iframe src={currentPdf.url} className="flex-1 w-full bg-white" title={currentPdf.name} />
        </div>
      )}

      {currentSong && (
        <div className="fixed bottom-0 left-0 right-0 bg-gray-900 text-white p-4 shadow-2xl">
          <div className="max-w-2xl mx-auto flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="font-bold truncate">{currentSong.name.replace(/\.[^.]+$/, '')}</div>
            </div>
            <div className="flex gap-2">
              <button onClick={togglePlay} className="bg-blue-600 px-4 py-2 rounded">{isPlaying ? '⏸' : '▶'}</button>
              <button onClick={stop} className="bg-red-600 px-4 py-2 rounded">⏹</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
