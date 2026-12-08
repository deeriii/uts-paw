import { useEffect, useState } from 'react'
import { KoleksiContext } from './koleksiContext.js'

const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'

export function KoleksiProvider({ children }) {
  const [items, setItems] = useState([])
  const [kategoriList, setKategoriList] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    async function muat() {
      try {
        const [resItem, resKat] = await Promise.all([
          fetch(`${API_URL}/item`),
          fetch(`${API_URL}/kategori`),
        ])
        if (!resItem.ok) throw new Error(`Gagal memuat film (status ${resItem.status})`)
        if (!resKat.ok) throw new Error(`Gagal memuat kategori (status ${resKat.status})`)

        setItems(await resItem.json())
        setKategoriList(await resKat.json())
      } catch (err) {
        setError(err.message)
      } finally {
        setLoading(false)
      }
    }
    muat()
  }, [])

  const tambah = async (item) => {
    try {
      let kategoriId = item.kategori_id

      // Jika form mengirim nama kategori berupa teks, cari ID-nya atau buat kategori baru
      if (!kategoriId) {
        const namaKat = (item.kategori || 'Umum').trim()
        const cocok = kategoriList.find(
          (k) => k.nama.toLowerCase() === namaKat.toLowerCase()
        )
        if (cocok) {
          kategoriId = cocok.id
        } else {
          const resKat = await fetch(`${API_URL}/kategori`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ nama: namaKat }),
          })
          if (!resKat.ok) throw new Error('Gagal membuat kategori baru')
          const katBaru = await resKat.json()
          setKategoriList((lama) => [...lama, katBaru])
          kategoriId = katBaru.id
        }
      }

      const res = await fetch(`${API_URL}/item`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          judul: item.judul,
          kategori_id: Number(kategoriId),
          sutradara: item.sutradara,
          tahunRilis: Number(item.tahunRilis),
          rating: item.rating,
        }),
      })
      if (!res.ok) throw new Error('Gagal menambah film ke database')

      const itemBaru = await res.json()
      setItems((lama) => [...lama, itemBaru])
    } catch (err) {
      setError(err.message)
      alert(err.message)
    }
  }

  const edit = async (id, item) => {
    try {
      let kategoriId = item.kategori_id
      if (!kategoriId && item.kategori) {
        const cocok = kategoriList.find(
          (k) => k.nama.toLowerCase() === item.kategori.trim().toLowerCase()
        )
        kategoriId = cocok ? cocok.id : kategoriList[0]?.id
      }

      const res = await fetch(`${API_URL}/item/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          judul: item.judul,
          kategori_id: Number(kategoriId),
          sutradara: item.sutradara,
          tahunRilis: Number(item.tahunRilis),
          rating: item.rating,
        }),
      })
      if (!res.ok) throw new Error('Gagal memperbarui data film')

      const itemTerbaru = await res.json()
      setItems((lama) => lama.map((x) => (x.id === id ? itemTerbaru : x)))
    } catch (err) {
      setError(err.message)
      alert(err.message)
    }
  }

  const hapus = async (id) => {
    try {
      const res = await fetch(`${API_URL}/item/${id}`, {
        method: 'DELETE',
      })
      if (!res.ok) throw new Error('Gagal menghapus film')

      setItems((lama) => lama.filter((item) => item.id !== id))
    } catch (err) {
      setError(err.message)
      alert(err.message)
    }
  }

  return (
    <KoleksiContext.Provider value={{ items, kategoriList, loading, error, tambah, edit, hapus }}>
      {children}
    </KoleksiContext.Provider>
  )
}