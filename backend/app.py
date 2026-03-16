import os
import shutil
import uuid
from fastapi import FastAPI, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from icrawler.builtin import BingImageCrawler, GoogleImageCrawler
from deepface import DeepFace

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Sert les images résultats en statique
os.makedirs("resultats", exist_ok=True)
app.mount("/resultats", StaticFiles(directory="resultats"), name="resultats")

DETECTEUR = "opencv"
SEUIL = 0.55

@app.post("/search")
async def search(
    image: UploadFile = File(...),
    nom: str = Form(...),
    quota: int = Form(...)
):
    # ID unique pour cette recherche
    search_id = str(uuid.uuid4())[:8]
    dossier_temp = f"temp_{search_id}"
    dossier_final = f"resultats/{search_id}"

    os.makedirs(dossier_temp, exist_ok=True)
    os.makedirs(dossier_final, exist_ok=True)

    # Sauvegarde l'image de référence
    image_cible = f"ref_{search_id}.jpg"
    with open(image_cible, "wb") as f:
        f.write(await image.read())

    photos_validees = 0
    tentative = 0
    MAX_TENTATIVES = 5

    try:
        while photos_validees < quota and tentative < MAX_TENTATIVES:
            tentative += 1
            nb = (quota - photos_validees) * 10

            # Téléchargement
            BingImageCrawler(storage={"root_dir": dossier_temp}).crawl(
                keyword=nom, max_num=nb // 2
            )
            GoogleImageCrawler(storage={"root_dir": dossier_temp}).crawl(
                keyword=nom, max_num=nb // 2
            )

            if not os.listdir(dossier_temp):
                break

            # Analyse
            resultats = DeepFace.find(
                img_path=image_cible,
                db_path=dossier_temp,
                model_name="ArcFace",
                detector_backend=DETECTEUR,
                enforce_detection=False,
                silent=True,
                threshold=SEUIL
            )

            if len(resultats) > 0 and not resultats[0].empty:
                df = resultats[0].sort_values("distance")
                for _, row in df.iterrows():
                    if photos_validees >= quota:
                        break
                    photos_validees += 1
                    dst = f"{dossier_final}/photo_{photos_validees:03d}.jpg"
                    shutil.copy(row["identity"], dst)

            shutil.rmtree(dossier_temp)
            os.makedirs(dossier_temp, exist_ok=True)

    finally:
        shutil.rmtree(dossier_temp, ignore_errors=True)
        if os.path.exists(image_cible):
            os.remove(image_cible)

    # Retourne les URLs des images trouvées
    images = [
        f"/resultats/{search_id}/{f}"
        for f in sorted(os.listdir(dossier_final))
        if f.endswith(".jpg")
    ]

    return {"images": images, "total": len(images)}