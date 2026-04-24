from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import os

from database import engine, Base

Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="FındıkAI API",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Router'ları buraya ekleyeceğiz
from routers import predict, weather, map_router

app.include_router(predict.router, prefix="/api", tags=["Analiz"])
app.include_router(weather.router, prefix="/api", tags=["Hava"])
app.include_router(map_router.router, prefix="/api", tags=["Harita"])

@app.get("/")
def root():
    return {"mesaj": "FındıkAI API çalışıyor", "durum": "aktif"}

@app.get("/health")
def health():
    return {"status": "healthy"}
