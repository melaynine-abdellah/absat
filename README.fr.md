<p align="center">
  <img src="docs/assets/banner.svg" alt="Absat : une plateforme de production média en français et en arabe, avec modèles, studios vidéo et photo, transcription, doublage et IA" width="100%">
</p>

<p align="center"><a href="README.md">English</a> · <b>Français</b></p>

<p align="center">
  <a href="#tour"><b>Visite vidéo</b></a> ·
  <a href="#glance"><b>En bref</b></a> ·
  <a href="#architecture"><b>Architecture</b></a> ·
  <a href="#roles"><b>Rôles</b></a> ·
  <a href="#studios"><b>Studios</b></a> ·
  <a href="#design"><b>Design</b></a> ·
  <a href="#notes"><b>Notes techniques</b></a> ·
  <a href="#run"><b>Lancer</b></a>
</p>

Absat est l'outil de production de l'équipe média d'une rédaction. Les designers créent des modèles, les monteurs
en tirent des visuels et des vidéos, et les outils d'IA font le reste : transcription, traduction vers l'arabe,
doublage avec une voix clonée, traduction en direct depuis le micro, clips verticaux tirés d'une longue vidéo et
assistant de rédaction. Chaque écran existe en français et en arabe (de droite à gauche), en thème clair et sombre.
Un studio vidéo et un studio photo, compilés de Rust vers WebAssembly, tournent dans le navigateur.

<p align="center">
  <img src="docs/assets/previews/landing.gif" alt="La page d'accueil : dessins isométriques, la chaîne de production, la comparaison et la FAQ" width="100%">
</p>

<a id="tour"></a>

## <img src="docs/assets/icons/play.svg" width="26" align="top"> Visite vidéo

<table>
  <tr>
    <td align="center" width="33%"><img src="docs/assets/previews/workspace.gif" width="100%"><br><b>Espace de travail</b><br><sub>Le travail du jour, les derniers projets et l'accès rapide à chaque outil</sub><br><a href="media/videos/workspace.mp4">▶ Vidéo complète · 5 s</a></td>
    <td align="center" width="33%"><img src="docs/assets/previews/studios.gif" width="100%"><br><b>Studios</b><br><sub>Le studio vidéo lit une séquence, puis le studio photo avec une image ouverte</sub><br><a href="media/videos/studios.mp4">▶ Vidéo complète · 9 s</a></td>
    <td align="center" width="33%"><img src="docs/assets/previews/transcription.gif" width="100%"><br><b>Transcription</b><br><sub>Envoyer un enregistrement, obtenir le texte et ses minutages</sub><br><a href="media/videos/transcription.mp4">▶ Vidéo complète · 3 s</a></td>
  </tr>
</table>

<p align="center"><a href="media/videos/tour.mp4"><b>▶ La visite complète · 39 s</b></a> · <a href="media/videos/landing.mp4"><b>▶ Page d'accueil · 21 s</b></a></p>

<sub>Enregistrée par script sur une copie locale avec des comptes de test. Voir <a href="#recording">comment</a>.</sub>

<a id="glance"></a>

## <img src="docs/assets/icons/grid.svg" width="26" align="top"> En bref

<img src="docs/assets/glance.svg" alt="14 applications Django, 88 routes, 3 rôles, 16 pages, français et arabe, 2 studios en WebAssembly, 6 outils de parole et d'IA, 1 couleur d'accent" width="100%">

<a id="architecture"></a>

## <img src="docs/assets/icons/network.svg" width="26" align="top"> Architecture

<img src="docs/assets/architecture.svg" alt="L'application Next.js et les studios parlent à une API Django REST de 14 applications, qui appelle les moteurs de parole et d'IA et range les données dans MySQL et le stockage média ; APScheduler lance les tâches de fond" width="100%">

<details>
<summary><b>Les outils en texte</b></summary>

| Outil | Ce qu'il fait | Construit avec |
| --- | --- | --- |
| Transcription | La parole en texte, avec minutages, depuis un fichier | faster-whisper |
| Traduction | Du texte vers l'arabe, le français ou l'anglais | deep-translator |
| Doublage | Transcrire, traduire, puis dire le résultat dans une autre langue | faster-whisper, deep-translator, edge-tts |
| Clonage de voix | Doubler avec la voix de l'orateur | XTTS v2 ou ElevenLabs |
| Traduction en direct | `POST /api/live-translate/chunk/` reçoit quelques secondes de micro et renvoie `{original, translated, language_detected}` | faster-whisper, deep-translator |
| Shorts | Une longue vidéo (fichier ou lien YouTube) devient des clips verticaux : la transcription part vers un LLM qui choisit les temps forts, puis chacun est coupé et recadré sur les visages | faster-whisper, OpenRouter, OpenCV, yt-dlp, ffmpeg |
| Assistant de rédaction | Brouillons, réécritures et titres | OpenRouter, ou Ollama sur un point d'accès gratuit |
| Médias libres | Chercher photos et vidéos depuis la médiathèque | API Pexels |

**Tâches de fond** (APScheduler, `ENABLE_SCHEDULER`) : statistiques quotidiennes, rapport hebdomadaire par e-mail,
détection d'anomalies pour le tableau de bord admin, et suppression des médias plus vieux que `MEDIA_RETENTION_DAYS`.

</details>

<a id="roles"></a>

## <img src="docs/assets/icons/users.svg" width="26" align="top"> Rôles

Chaque compte a un rôle. L'API le vérifie sur chaque route ; la page admin **Rôles** affiche le même tableau,
servi par `GET /api/admin/roles/`.

| Droit | Admin | Monteur | Designer |
| --- | :---: | :---: | :---: |
| Gérer les utilisateurs | ● | | |
| Créer et modifier des modèles | ● | | ● |
| Approuver ou refuser les modèles soumis | ● | | |
| Envoyer et gérer des médias | ● | ● | ● |
| Créer et modifier des projets | ● | ● | ● |
| Lancer une transcription | ● | ● | |
| Lancer une traduction | ● | ● | |
| Monter et exporter des vidéos | ● | ● | |
| Utiliser l'assistant de rédaction | ● | ● | ● |
| Voir le tableau de bord admin et les statistiques | ● | | |

<a id="studios"></a>

## <img src="docs/assets/icons/film.svg" width="26" align="top"> Studios

<img src="docs/assets/studios.svg" alt="Le studio s'ouvre dans une iframe, annonce qu'il est prêt, reçoit le document, travaille sur la machine de l'utilisateur, enregistre via la médiathèque et lie le fichier à un projet ou un modèle" width="100%">

Le studio vidéo (`/video-editor`) et le studio photo (`/editor`) sont
[FilmCraft](https://github.com/storytold/filmcraft) et [PhotoCraft](https://github.com/storytold/photocraft)
(MIT / Apache-2.0), compilés en WebAssembly et présentés uniquement sous les noms d'Absat, « Absat Video » et
« Absat Photo ».

<details>
<summary><b>Construction et intégration</b></summary>

- **Construction :** `./crafts/build.sh` clone les commits figés à côté du dépôt, applique les patchs de
  [`crafts/`](crafts/), construit avec `trunk` et copie le résultat dans `frontend/public/crafts/<app>/` (environ
  50 Mo chacun, donc non versionnés). Il faut Rust avec `wasm32-unknown-unknown`, `wasm-bindgen-cli 0.2.129`,
  `trunk` et `wasm-opt`.
- **Patchs :** uniquement le nom et le logo d'Absat (les noms et logos d'origine sont des marques hors licence),
  le thème Noir, `?theme=` et `?lang=`, un pont hôte pour le studio photo, et les correctifs navigateur ci-dessous.
- **Pont :** `components/studio/CraftStudio.tsx` charge un studio avec `?host=parent` et dialogue avec lui par
  `postMessage` : le studio annonce qu'il est prêt, Absat envoie le fichier à ouvrir, et chaque enregistrement
  revient sous forme de fichier `.fcproj` ou `.pcraft` qui passe par les API médias et projets. Le studio vidéo
  signale aussi les modifications non enregistrées : le quitter demande confirmation.
- **Licences :** `build.sh` place `LICENSE-MIT`, `LICENSE-APACHE` et `NOTICE` à côté de chaque build, comme la
  licence le demande.

Le détail est dans [`crafts/README.md`](crafts/README.md).

</details>

<a id="design"></a>

## <img src="docs/assets/icons/palette.svg" width="26" align="top"> Design

<img src="docs/assets/noir.svg" alt="La palette Noir : quatre verts presque noirs, un gris pâle pour le texte et un seul accent orange ; angles droits, aperçus gris jusqu'au survol, clair ou sombre selon l'appareil, arabe en miroir" width="100%">

- **Angles droits partout**, par une seule règle à la fin de `globals.css` ; seuls les indicateurs de chargement et
  la lueur de fond restent ronds. Dans les studios, une modification d'une ligne dans le moteur de dessin d'egui
  fait de même (voir plus bas).
- **La page d'accueil** n'utilise que la matière d'Absat : dessins isométriques au trait, vrais écrans de
  l'application et animations GSAP au défilement (feuilles empilées, mur d'écrans incliné derrière le formulaire
  de contact, FAQ numérotée, comparaison en forme d'offres). Les animations s'arrêtent si le système demande moins
  de mouvement.
- **Les traductions** sont dans `frontend/lib/i18n.tsx` : environ mille clés, chacune en français et en arabe. En
  arabe toute la mise en page passe en miroir, grâce au CSS logique (`ps`, `pe`, `start`, `end`) au lieu de
  gauche et droite.

<a id="notes"></a>

## <img src="docs/assets/icons/wrench.svg" width="26" align="top"> Notes techniques

<img src="docs/assets/problems.svg" alt="Quatre problèmes résolus : le studio photo plantait dans le navigateur sur std::time::Instant, un build tournait en boucle dans wasm-opt, des crates étaient compilées deux fois, et egui dessinait des coins arrondis à des centaines d'endroits" width="100%">

<details>
<summary><b>Les quatre problèmes en texte</b></summary>

| Problème | Cause | Correctif |
| --- | --- | --- |
| Le studio photo plantait à l'ouverture | À chaque image il lisait `std::time::Instant::now()` pour minuter ses préférences et l'autosauvegarde, ce qui panique dans le navigateur | En wasm il appelle `tick_without_clock` : les préférences sont toujours enregistrées, et le travail minuté attend une horloge |
| Un build de studio prenait environ une heure | `wasm-opt -Oz --converge` réoptimisait sans fin un module de 50 Mo | `-O2` sans `--converge`, pour un fichier à peine plus gros |
| Certaines crates étaient compilées deux fois | Pointer les bibliothèques craft vers une copie patchée ramenait tout leur workspace une seconde fois | `[patch]` sur chaque crate de ce workspace, pas seulement celle qui change |
| Coins arrondis dans les studios | egui dessine un rayon à des centaines d'endroits, et les deux studios figent des commits d'egui différents | Patcher epaint une fois pour que chaque rectangle soit droit, et pointer les deux studios vers ces copies locales |

</details>

<a id="run"></a>

## <img src="docs/assets/icons/terminal.svg" width="26" align="top"> Lancer

Il faut Python 3.11+, Node 20+, MySQL 8 et ffmpeg.

```bash
# API
cd backend
python -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env          # puis remplir SECRET_KEY, les DB_* et les clés d'API utilisées
python manage.py migrate
python manage.py createsuperuser
python manage.py seed_templates   # facultatif : modèles de départ
python manage.py runserver        # http://localhost:8000
```

```bash
# Application web
cd frontend
npm install
cp .env.local.example .env.local  # NEXT_PUBLIC_API_URL=http://localhost:8000
npm run dev                       # http://localhost:3000
```

```bash
# Studios (facultatif ; sans eux les deux pages studio restent vides)
./crafts/build.sh
```

<details>
<summary><b>Variables d'environnement</b></summary>

| Variable | Sert à |
| --- | --- |
| `SECRET_KEY`, `DEBUG`, `ALLOWED_HOSTS` | Django |
| `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT` | MySQL |
| `EMAIL_*`, `DEFAULT_FROM_EMAIL`, `FRONTEND_URL` | Réinitialisation du mot de passe et rapport hebdomadaire |
| `OPENROUTER_API_KEY`, `OPENROUTER_MODEL` | Assistant de rédaction et shorts |
| `OLLAMA_FREE_API_*` | L'assistant sur un point d'accès Ollama gratuit à la place |
| `PEXELS_API_KEY` | Photos et vidéos libres |
| `EDITOR_MEDIA_BASE_URL` | D'où les studios chargent les médias |
| `ENABLE_SCHEDULER`, `MEDIA_RETENTION_DAYS` | Tâches de fond |
| `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_CONTACT_EMAIL` | Application web : l'API, et l'adresse du formulaire de contact |

</details>

<a id="repo"></a>

## <img src="docs/assets/icons/folder.svg" width="26" align="top"> Dépôt

<table>
  <tr>
    <td width="60" align="center"><img src="docs/assets/icons/layers.svg" width="30"></td>
    <td><a href="frontend/"><b>frontend/</b></a><br>L'application Next.js 15 : la page d'accueil (<code>components/marketing/</code>), les pages connectées sous <code>app/</code>, le pont des studios et les traductions dans <code>lib/i18n.tsx</code>.</td>
  </tr>
  <tr>
    <td align="center"><img src="docs/assets/icons/grid.svg" width="30"></td>
    <td><a href="backend/"><b>backend/</b></a><br>L'API Django REST : réglages dans <code>config/</code>, les 14 applications dans <code>apps/</code>, et les commandes d'amorçage et de nettoyage dans le <code>management/commands/</code> de chaque application.</td>
  </tr>
  <tr>
    <td align="center"><img src="docs/assets/icons/film.svg" width="30"></td>
    <td><a href="crafts/"><b>crafts/</b></a><br>Les studios : commits d'origine figés, patchs Absat, patch d'egui pour les angles droits, images de marque et <code>build.sh</code>.</td>
  </tr>
  <tr>
    <td align="center"><img src="docs/assets/icons/camera.svg" width="30"></td>
    <td><a href="media/"><b>media/</b></a><br>Les scripts qui enregistrent la visite et dessinent les images de cette page, et les vidéos.</td>
  </tr>
</table>

<a id="recording"></a>

## <img src="docs/assets/icons/camera.svg" width="26" align="top"> Enregistrer les vidéos

La visite est enregistrée avec Playwright dans Chromium en 1440 × 900, sur une copie locale de l'application avec
des données de test. Un script fait défiler la page d'accueil, se connecte, puis ouvre l'espace de travail, les
deux studios et la transcription ; [`cut.sh`](media/cut.sh) coupe ensuite les clips et les GIF avec ffmpeg.

```bash
cd media
npm install && npx playwright install chromium
ABSAT_EMAIL=<un compte de test> ABSAT_PASSWORD_FILE=<fichier avec une ligne PASSWORD=> node rec-tour.mjs http://localhost:3000
./cut.sh vid/<enregistrement>.webm
```

Les images de cette page sont dessinées par [`make-visuals.py`](media/make-visuals.py) et vérifiées avec
`node render.mjs ../docs/assets/<fichier>.svg`.

## <img src="docs/assets/icons/lock.svg" width="26" align="top"> Secrets

> [!IMPORTANT]
> Aucun mot de passe, jeton ou clé n'est stocké dans ce dépôt. Ils vont dans `backend/.env` et
> `frontend/.env.local`, ignorés par git ; les fichiers `.example` ne montrent que les noms. Le script
> d'enregistrement lit le mot de passe de test dans le fichier indiqué et ne l'affiche jamais.
