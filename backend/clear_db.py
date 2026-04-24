from database import SessionLocal, Report
db = SessionLocal()
db.query(Report).delete()
db.commit()
print("Veritabani temizlendi")
