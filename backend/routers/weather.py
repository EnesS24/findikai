from fastapi import APIRouter
from services.weather_service import get_spray_timing

router = APIRouter()

@router.get("/weather")
async def get_weather(lat: float = 40.8439, lon: float = 31.1565):
    """Konum bazlı hava durumu ve ilaçlama takvimi"""
    result = await get_spray_timing(lat, lon)
    return result
