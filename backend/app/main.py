from contextlib import asynccontextmanager
from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.database import SessionLocal, get_db
from app.models import Item, Kategori


DATA_KATEGORI_AWAL = [
    {"nama": "Drama", "deskripsi": "Serial atau tayangan drama"},
    {"nama": "Film", "deskripsi": "Film layar lebar"},
    {"nama": "Animasi", "deskripsi": "Film atau serial animasi / anime"},
    {"nama": "Serial Dokumenter", "deskripsi": "Serial dokumenter non-fiksi"},
    {"nama": "Film Dokumenter", "deskripsi": "Film dokumenter non-fiksi"},
]

DATA_FILM_AWAL = [
    {"judul": "Home Sweet Home Season 1", "kategori": "Drama", "sutradara": "Lee Eung Book", "tahun_rilis": 2020, "rating": "7/10"},
    {"judul": "Inception", "kategori": "Film", "sutradara": "Christopher Nolan", "tahun_rilis": 2010, "rating": "8/10"},
    {"judul": "Spider-Man: Into the Spider-Verse", "kategori": "Animasi", "sutradara": "Bob Persichetti, Peter Ramsey, Rodney Rothman", "tahun_rilis": 2018, "rating": "8/10"},
    {"judul": "Formula 1: Drive to Survive", "kategori": "Serial Dokumenter", "sutradara": "Paul Martin", "tahun_rilis": 2019, "rating": "8/10"},
    {"judul": "Arcane", "kategori": "Animasi", "sutradara": "Pascal Charrue, Arnaud Delord", "tahun_rilis": 2021, "rating": "9/10"},
    {"judul": "The Last Dance", "kategori": "Serial Dokumenter", "sutradara": "Jason Hehir", "tahun_rilis": 2020, "rating": "9/10"},
    {"judul": "Mad Max: Fury Road", "kategori": "Film", "sutradara": "George Miller", "tahun_rilis": 2015, "rating": "8/10"},
    {"judul": "Moving", "kategori": "Drama", "sutradara": "Park In-je", "tahun_rilis": 2023, "rating": "8/10"},
    {"judul": "Free Solo", "kategori": "Film Dokumenter", "sutradara": "Elizabeth Chai Vasarhelyi, Jimmy Chin", "tahun_rilis": 2018, "rating": "8/10"},
    {"judul": "Attack on Titan (Shingeki no Kyojin)", "kategori": "Animasi", "sutradara": "Tetsurō Araki, Masashi Koizuka, Yuichiro Hayashi", "tahun_rilis": 2013, "rating": "9/10"},
]


def seed_initial_data():
    db = SessionLocal()
    try:
        cek_kategori = db.scalars(select(Kategori)).first()
        if not cek_kategori:
            map_kategori = {}
            for k in DATA_KATEGORI_AWAL:
                obj = Kategori(**k)
                db.add(obj)
                db.flush()
                map_kategori[k["nama"]] = obj.id

            for f in DATA_FILM_AWAL:
                db.add(
                    Item(
                        judul=f["judul"],
                        kategori_id=map_kategori[f["kategori"]],
                        sutradara=f["sutradara"],
                        tahun_rilis=f["tahun_rilis"],
                        rating=f["rating"],
                    )
                )
            db.commit()
    except Exception:
        db.rollback()
    finally:
        db.close()


@asynccontextmanager
async def lifespan(app: FastAPI):
    seed_initial_data()
    yield


app = FastAPI(title="API Katalog Film UTS - PostgreSQL", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class KategoriCreate(BaseModel):
    nama: str = Field(..., max_length=100)
    deskripsi: str | None = None


class KategoriOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    nama: str
    deskripsi: str | None = None


class ItemPayload(BaseModel):
    judul: str = Field(..., max_length=150)
    kategori_id: int
    sutradara: str = Field(..., max_length=150)
    tahunRilis: int = Field(..., ge=1888)
    rating: str = Field(..., max_length=10)


class ItemOut(BaseModel):
    id: int
    judul: str
    kategori_id: int
    kategori: str
    sutradara: str
    tahunRilis: int
    rating: str


def format_item(item: Item) -> ItemOut:
    return ItemOut(
        id=item.id,
        judul=item.judul,
        kategori_id=item.kategori_id,
        kategori=item.kategori_rel.nama if item.kategori_rel else "",
        sutradara=item.sutradara,
        tahunRilis=item.tahun_rilis,
        rating=item.rating,
    )


@app.get("/kategori", response_model=list[KategoriOut])
def get_all_kategori(db: Session = Depends(get_db)):
    return db.scalars(select(Kategori).order_by(Kategori.id)).all()


@app.post("/kategori", response_model=KategoriOut, status_code=status.HTTP_201_CREATED)
def create_kategori(payload: KategoriCreate, db: Session = Depends(get_db)):
    if db.scalars(select(Kategori).where(Kategori.nama == payload.nama)).first():
        raise HTTPException(status_code=400, detail="Nama kategori sudah ada")
    kat = Kategori(**payload.model_dump())
    db.add(kat)
    db.commit()
    db.refresh(kat)
    return kat


@app.get("/item", response_model=list[ItemOut])
def get_all_item(db: Session = Depends(get_db)):
    stmt = select(Item).options(joinedload(Item.kategori_rel)).order_by(Item.id)
    items = db.scalars(stmt).all()
    return [format_item(i) for i in items]


@app.post("/item", response_model=ItemOut, status_code=status.HTTP_201_CREATED)
def create_item(payload: ItemPayload, db: Session = Depends(get_db)):
    kat = db.get(Kategori, payload.kategori_id)
    if not kat:
        raise HTTPException(status_code=404, detail="Kategori tidak ditemukan")

    item_baru = Item(
        judul=payload.judul,
        kategori_id=payload.kategori_id,
        sutradara=payload.sutradara,
        tahun_rilis=payload.tahunRilis,
        rating=payload.rating,
    )
    db.add(item_baru)
    db.commit()
    db.refresh(item_baru)
    item_baru.kategori_rel = kat
    return format_item(item_baru)


@app.put("/item/{item_id}", response_model=ItemOut)
def update_item(item_id: int, payload: ItemPayload, db: Session = Depends(get_db)):
    item = db.scalars(
        select(Item).options(joinedload(Item.kategori_rel)).where(Item.id == item_id)
    ).first()
    if not item:
        raise HTTPException(status_code=404, detail="Film tidak ditemukan")

    kat = db.get(Kategori, payload.kategori_id)
    if not kat:
        raise HTTPException(status_code=404, detail="Kategori tidak ditemukan")

    item.judul = payload.judul
    item.kategori_id = payload.kategori_id
    item.sutradara = payload.sutradara
    item.tahun_rilis = payload.tahunRilis
    item.rating = payload.rating
    db.commit()
    db.refresh(item)
    item.kategori_rel = kat
    return format_item(item)


@app.delete("/item/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_item(item_id: int, db: Session = Depends(get_db)):
    item = db.get(Item, item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Film tidak ditemukan")

    db.delete(item)
    db.commit()
    return None
