# Altmühlfilm – Website & Hosting (statische Seite)

Statische Website aus HTML, CSS und eigenem JavaScript. Ohne Build-Tool, Framework, CDN, Cookies oder Tracking; Schriften und 3D-Renderer liegen im Repository.

## Struktur

```
.
├── index.html                Startseite mit Kamerafahrt, Leistungen, Ablauf, Preis, Beispielen
├── leistungen.html           Vier Bereiche und Preisvergleich mit Filter
├── website-hosting.html      Website-Paket, Gastro-Paket (#gastro), Nischen-Website (#nischen)
├── web-pentesting.html       Sicherheitscheck
├── werbevideo.html           Werbevideos mit Drei-Stile-Auswahl
├── betreuung.html            Sorglos-Flat, Security-Scan-Abo, Video-Abo
├── ablauf.html               Schritte bis zur fertigen Seite
├── beispiele.html            Saba Oldtimers, Demo-Seiten, Videos
├── fragen.html               Alle FAQ, einzige Seite mit FAQPage-JSON-LD
├── kontakt.html              Über uns und Anfrage-Baukasten (öffnet eine E-Mail, übernimmt ?video=<stil>)
├── impressum.html, datenschutz.html
├── 404.html                  Fehlerseite (absolute Pfade, noindex)
├── assets/
│   ├── style.css             Gemeinsames Stylesheet, Variablen am Anfang
│   ├── site.js               Menü, Scroll-Effekte, Preisfilter, Anfrage-Baukasten, alte Sprungmarken
│   ├── engine.js             3D-Renderer (WebGL2) mit Geometrie-Baukasten
│   ├── models.js             Modelle: Kamera, Website, Schloss, Klappe, Uhrwerk
│   ├── stage.js              Verbindet Modelle mit dem Scrollen (Kamerafahrt: SHOTS)
│   ├── fonts/                Young Serif und Hanken Grotesk (OFL, siehe OFL.txt)
│   ├── img/                  Standbilder der Modelle, Vorschauen der Demo-Seiten
│   └── og-image.jpg, favicon.svg
├── demos/                    Fiktive Beispielseiten (noindex)
├── videos/                   Konzeptvideos mit Vorschaubildern (u. a. animiert-brezel.mp4)
├── robots.txt, sitemap.xml, CNAME, .nojekyll
└── README.md
```

Alle Links sind relativ, nur `404.html` nutzt absolute Pfade. Die Seite läuft daher sowohl lokal (Datei im Browser öffnen) als auch in einem Unterordner wie `https://raresbares.github.io/altmuehlfilm/`.

## Veröffentlichen über GitHub Pages

1. Repository `altmuehlfilm` unter dem Konto `raresbares` anlegen.
2. Den Inhalt dieses Ordners in das Wurzelverzeichnis des Repositorys legen und pushen:
   ```sh
   git init
   git add .
   git commit -m "Website Altmühlfilm"
   git branch -M main
   git remote add origin git@github.com:raresbares/altmuehlfilm.git
   git push -u origin main
   ```
3. Im Repository unter **Settings → Pages** als Quelle „Deploy from a branch“, Branch `main`, Ordner `/ (root)` wählen.
4. Nach ein bis zwei Minuten ist die Seite unter `https://raresbares.github.io/altmuehlfilm/` erreichbar.

Für eine eigene Domain später eine Datei `CNAME` mit dem Domainnamen hinzufügen und den DNS-Eintrag beim Domain-Anbieter setzen.

## Pflege

- Farben und Abstände der Hauptseite stehen als CSS-Variablen oben in `assets/style.css`.
- Jede Demo-Seite hat ihr eigenes Stylesheet und ist unabhängig von der Hauptseite.
- Kontakt läuft ausschließlich über `mailto:`-Links (`marketing@altmuehlfilm.de`). Die Demo-Seiten verwenden die nicht zustellbare Adresse `demo@altmuehlfilm.example`.
- Ändert sich das Hosting, muss Abschnitt 3 in `datenschutz.html` angepasst werden.

## 3D und Animationen

- Die Modelle entstehen beim Laden aus Code in `assets/models.js`, es gibt keine Modelldateien. Jedes Teil hat eine Endlage und eine Lage im zerlegten Zustand.
- Das Scrollen steuert Kamera und Zerlegung. Die sieben Einstellungen der Startseite stehen in `assets/stage.js` im Array `SHOTS` (`a` = Bildausschnitt Desktop, `m` = Handy).
- Auf dem Handy werden weniger Segmente gebaut. Die Auflösung ist gedeckelt und sinkt bei langsamen Geräten. Außerhalb des Bildes wird nicht gerendert.
- Ohne WebGL2 erscheint das Standbild aus `assets/img/`. Bei „Bewegung reduzieren“ entfallen Pinning und Einblendungen. Ohne JavaScript bleiben alle Texte lesbar.
- Wird ein Modell geändert, muss das passende Standbild in `assets/img/` neu erstellt werden.

## Mehrfach gepflegte Stellen

- Kopfzeile, Menü und Fußzeile stehen in jeder HTML-Datei. Änderungen dort in allen Seiten nachziehen.
- Preise stehen auf der Startseite, auf der jeweiligen Leistungsseite, in `leistungen.html`, `fragen.html` und im JSON-LD.
- Das Weihnachts-Special gilt bei Anfrage bis 6. Januar 2027. Danach alle Stellen anpassen: `grep -rn "6. Januar 2027\|Weihnachts-Special\|2027-01-06" *.html`
- Videostile: Die drei Optionen (Animiert, Realistisch, Echtes Material) stehen auf `werbevideo.html`; dasselbe Video steht auf `beispiele.html` und in der Galerie auf `index.html`. Ein neues Video an allen drei Stellen, im JSON-LD (`VideoObject`), in `sitemap.xml` und im Kontakt-Helfer in `site.js` nachtragen.
- Alte Sprungmarken der früheren Einzelseite (`#angebot`, `#preis`, `#zusatz`, `#sicherheit`, `#laufend`, `#beispiele`, `#fragen`, `#kontakt`) gibt es weiter auf der Startseite. `#leistungen` und `#erklaert` leitet `site.js` weiter.

## SEO & Auffindbarkeit

- `robots.txt` erlaubt alles und verweist auf `sitemap.xml`; die Demo-Seiten unter `demos/` sind per `noindex` ausgenommen.
- `sitemap.xml` listet alle Seiten außer `404.html` mit `<lastmod>` – nach größeren Inhaltsänderungen Datum aktualisieren.
- Jede Seite hat `<link rel="canonical">`, Open-Graph-/Twitter-Tags und JSON-LD (Startseite: `Organization`, `WebSite`, `OfferCatalog`; Leistungsseiten: `Service` mit `Offer`; Unterseiten: `BreadcrumbList`).
- Vorschaubild für Social Media: `assets/og-image.jpg` (1200×630); Favicons: `assets/favicon.svg`, `favicon.ico`, `favicon-32.png`, `apple-touch-icon.png`.
- In `fragen.html` müssen sichtbarer FAQ-Text und `FAQPage`-JSON-LD Zeichen für Zeichen gleich bleiben. Andere Seiten zeigen einzelne Fragen mit demselben Text, aber ohne eigenes `FAQPage`.
- Laufende Dienste: Website-Sorglos-Flat 15–25 €/Monat, Security-Scan-Abo 9–19 €/Monat, Video-Abo 39–59 €/Monat; beschrieben in `betreuung.html`, dort auch als `Offer` im JSON-LD.
