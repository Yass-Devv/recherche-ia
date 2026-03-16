const API = "http://localhost:8000";

// --- Upload & Preview ---
const uploadZone = document.getElementById("uploadZone");
const imageInput = document.getElementById("imageInput");
const preview    = document.getElementById("preview");
const uploadContent = document.getElementById("uploadContent");

uploadZone.addEventListener("click", () => imageInput.click());

uploadZone.addEventListener("dragover", e => {
  e.preventDefault();
  uploadZone.classList.add("dragover");
});

uploadZone.addEventListener("dragleave", () => {
  uploadZone.classList.remove("dragover");
});

uploadZone.addEventListener("drop", e => {
  e.preventDefault();
  uploadZone.classList.remove("dragover");
  const file = e.dataTransfer.files[0];
  if (file) afficherPreview(file);
});

imageInput.addEventListener("change", () => {
  if (imageInput.files[0]) afficherPreview(imageInput.files[0]);
});

function afficherPreview(file) {
  const reader = new FileReader();
  reader.onload = e => {
    preview.src = e.target.result;
    preview.hidden = false;
    uploadContent.hidden = true;
  };
  reader.readAsDataURL(file);
}

// --- Recherche ---
async function lancerRecherche() {
  const file  = imageInput.files[0];
  const nom   = document.getElementById("nomInput").value.trim();
  const quota = parseInt(document.getElementById("quotaInput").value);

  if (!file)  return alert("Uploade une image de référence.");
  if (!nom)   return alert("Entre le nom de la personne.");
  if (!quota) return alert("Entre un nombre de photos.");

  // UI : loader
  document.getElementById("searchBtn").disabled = true;
  document.getElementById("results").hidden = true;
  document.getElementById("loader").hidden = false;

  const messages = [
    "Téléchargement des images...",
    "Analyse des visages avec ArcFace...",
    "Comparaison en cours...",
    "Finalisation des résultats..."
  ];
  let i = 0;
  const interval = setInterval(() => {
    document.getElementById("loaderText").textContent = messages[i % messages.length];
    i++;
  }, 3000);

  try {
    const formData = new FormData();
    formData.append("image", file);
    formData.append("nom", nom);
    formData.append("quota", quota);

    const resp = await fetch(`${API}/search`, {
      method: "POST",
      body: formData
    });

    const data = await resp.json();
    clearInterval(interval);
    afficherResultats(data, nom);

  } catch (err) {
    clearInterval(interval);
    alert("Erreur : " + err.message);
  } finally {
    document.getElementById("loader").hidden = true;
    document.getElementById("searchBtn").disabled = false;
  }
}

// --- Affichage résultats ---
function afficherResultats(data, nom) {
  const results = document.getElementById("results");
  const grid    = document.getElementById("grid");
  const title   = document.getElementById("resultsTitle");

  grid.innerHTML = "";

  if (!data.images || data.images.length === 0) {
    title.innerHTML = `Aucun résultat pour <span>${nom}</span>`;
    results.hidden = false;
    return;
  }

  title.innerHTML = `<span>${data.total}</span> photo(s) trouvée(s) pour <span>${nom}</span>`;

  data.images.forEach((url, idx) => {
    const item = document.createElement("div");
    item.className = "grid-item";
    item.innerHTML = `
      <img src="${API}${url}" alt="match ${idx+1}" loading="lazy">
      <div class="badge">#${idx+1}</div>
    `;
    item.addEventListener("click", () => ouvrirLightbox(`${API}${url}`));
    grid.appendChild(item);
  });

  results.hidden = false;
}

// --- Lightbox ---
function ouvrirLightbox(src) {
  const lb = document.createElement("div");
  lb.className = "lightbox";
  lb.innerHTML = `
    <span class="lightbox-close" onclick="this.parentElement.remove()">✕</span>
    <img src="${src}" alt="photo">
  `;
  lb.addEventListener("click", e => {
    if (e.target === lb) lb.remove();
  });
  document.body.appendChild(lb);
}