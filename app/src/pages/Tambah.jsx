import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import useKoleksi from '../hooks/useKoleksi.js'
import './Tambah.css'

const AWAL = { judul: '', kategori: '', sutradara: '', tahunRilis: '', rating: '8/10' }
const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'

export default function Tambah() {
  const { tambah } = useKoleksi()
  const navigate = useNavigate()
  const [form, setForm] = useState(AWAL)
  const [galat, setGalat] = useState('')
  const [galatKategori, setgalatKategori] = useState('')
  const [galatSutradara, setGalatSutradara] = useState('')

  // State untuk fitur AI
  const [catatanAI, setCatatanAI] = useState('')
  const [memuatAI, setMemuatAI] = useState(false)
  const [galatAI, setGalatAI] = useState('')
  const [hasilAI, setHasilAI] = useState(null)
  const controllerRef = useRef(null)

  const ubah = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  const mintaSaranAI = async () => {
    setGalatAI('')
    if (form.judul.trim().length < 3) {
      setGalatAI('Isi judul tontonan minimal 3 karakter sebelum meminta saran AI.')
      return
    }

    setMemuatAI(true)
    setHasilAI(null)

    const controller = new AbortController()
    controllerRef.current = controller

    try {
      const res = await fetch(`${API_URL}/ai/saran-tontonan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          judul: form.judul.trim(),
          sutradara: form.sutradara.trim(),
          catatan: catatanAI.trim(),
        }),
        signal: controller.signal,
      })

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        throw new Error(errData.detail || `Layanan AI gagal merespons (status ${res.status}).`)
      }

      const data = await res.json()
      setHasilAI(data)
    } catch (err) {
      if (err.name === 'AbortError') {
        setGalatAI('Permintaan saran AI dibatalkan oleh pengguna.')
      } else {
        setGalatAI(err.message || 'Tidak dapat terhubung ke server FastAPI.')
      }
    } finally {
      setMemuatAI(false)
      controllerRef.current = null
    }
  }

  const batalAI = () => {
    if (controllerRef.current) {
      controllerRef.current.abort()
    }
  }

  const terapkanSaranAI = () => {
    if (!hasilAI) return
    setForm((lama) => ({ ...lama, kategori: hasilAI.kategori_saran }))
    setgalatKategori('')
  }

  const simpan = (e) => {
    e.preventDefault()

    setGalat('')
    setgalatKategori('')
    setGalatSutradara('')

    let adaError = false

    if (form.judul.trim().length < 3) {
      setGalat('Judul wajib diisi, minimal 3 karakter.')
      adaError = true
    }
    if (!form.kategori || form.kategori.trim().length < 3) {
      setgalatKategori('Kategori wajib diisi, minimal 3 karakter.')
      adaError = true
    }
    if (!form.sutradara || form.sutradara.trim().length < 3) {
      setGalatSutradara('Sutradara wajib diisi, minimal 3 karakter.')
      adaError = true
    }
    if (adaError) return

    tambah({ ...form, judul: form.judul.trim() })
    navigate('/koleksi')
  }

  return (
    <form className="formulir" onSubmit={simpan} noValidate>
      <h1>Tambah Tontonan</h1>

      <div className="pembungkusKolom">
        <div id="kolom1">
          <label htmlFor="judul">Judul</label>
          <input id="judul" name="judul" value={form.judul} onChange={ubah} />
          {galat && <p role="alert">{galat}</p>}

          <label htmlFor="kategori">Kategori</label>
          <input id="kategori" name="kategori" value={form.kategori} onChange={ubah} />
          {galatKategori && <p role="alert">{galatKategori}</p>}

          <label htmlFor="sutradara">Sutradara</label>
          <input id="sutradara" name="sutradara" value={form.sutradara} onChange={ubah} />
          {galatSutradara && <p role="alert">{galatSutradara}</p>}
        </div>

        <div id="kolom2">
          <label htmlFor="tahunRilis">Tahun Rilis</label>
          <input id="tahunRilis" name="tahunRilis" value={form.tahunRilis} onChange={ubah} />

          <label htmlFor="rating">Rating</label>
          <select id="rating" name="rating" value={form.rating} onChange={ubah}>
            <option>1/10</option>
            <option>2/10</option>
            <option>3/10</option>
            <option>4/10</option>
            <option>5/10</option>
            <option>6/10</option>
            <option>7/10</option>
            <option>8/10</option>
            <option>9/10</option>
            <option>10/10</option>
          </select>

          <button type="submit">Simpan</button>
        </div>
      </div>

      <section className="panel-ai" aria-label="Asisten Saran AI">
        <h2>Asisten AI: Saran Kategori & Ringkasan</h2>
        <label htmlFor="catatanAI">Catatan / Sinopsis Singkat (opsional)</label>
        <textarea
          id="catatanAI"
          rows="2"
          placeholder="Contoh: Serial anime aksi tentang pertarungan melawan raksasa..."
          value={catatanAI}
          onChange={(e) => setCatatanAI(e.target.value)}
        />

        <div className="aksi-ai">
          <button type="button" onClick={mintaSaranAI} disabled={memuatAI}>
            {memuatAI ? 'Memproses AI...' : 'Minta Saran AI'}
          </button>
          {memuatAI && (
            <button type="button" className="tombol-batal" onClick={batalAI}>
              Batal
            </button>
          )}
        </div>

        {memuatAI && <p className="status-ai">Sedang menganalisis tontonan dengan AI (estimasi 2–10 detik)...</p>}

        {galatAI && (
          <p role="alert" className="galat-ai">
            {galatAI}
          </p>
        )}

        {hasilAI && (
          <div className="hasil-ai">
            <div className="kepala-hasil-ai">
              <span className="lencana-ai">Dibuat AI</span>
              <small>Anda dapat menyunting saran di bawah sebelum menerapkannya.</small>
            </div>

            <label htmlFor="saranKategoriEdit">Saran Kategori (dapat diedit)</label>
            <select
              id="saranKategoriEdit"
              value={hasilAI.kategori_saran}
              onChange={(e) => setHasilAI({ ...hasilAI, kategori_saran: e.target.value })}
            >
              <option value="Drama">Drama</option>
              <option value="Film">Film</option>
              <option value="Animasi">Animasi</option>
              <option value="Serial Dokumenter">Serial Dokumenter</option>
              <option value="Film Dokumenter">Film Dokumenter</option>
            </select>

            <label htmlFor="saranRingkasanEdit">Ringkasan Tontonan (dapat diedit)</label>
            <textarea
              id="saranRingkasanEdit"
              rows="3"
              value={hasilAI.ringkasan}
              onChange={(e) => setHasilAI({ ...hasilAI, ringkasan: e.target.value })}
            />

            <p className="alasan-ai">
              <strong>Alasan AI:</strong> {hasilAI.alasan}
            </p>

            <button type="button" onClick={terapkanSaranAI}>
              Terapkan Kategori ke Form
            </button>
          </div>
        )}
      </section>
    </form>
  )
}