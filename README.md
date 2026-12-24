# Altmühlfilm – Website & Hosting (statische Seite)

Reine HTML/CSS-Website ohne Build-Tool, Framework, externe Schriften, CDN, Cookies oder Tracking. JavaScript wird nicht verwendet.

## Struktur

```
.
├── index.html                      Landingpage „Rundum-Sorglos-Paket“
├── impressum.html                  Impressum (§ 5 DDG)
├── datenschutz.html                Datenschutzerklärung (Stand Dezember 2026)
├── assets/
│   ├── style.css                   Gemeinsames Stylesheet für Landingpage und Rechtstexte
│   ├── og-image.jpg                Social-Media-Vorschaubild (1200×630)
│   └── favicon.svg                 Favicon
├── robots.txt                      Crawler-Regeln + Sitemap-Verweis
├── sitemap.xml                     Sitemap für Google & Co.
├── demos/                          Fiktive Beispielseiten (noindex)
│   ├── gasthaus-zur-linde/         index.html + linde.css
│   ├── haarwerk/                   index.html + haarwerk.css
│   └── elektro-hofmann/            index.html + hofmann.css
├── .nojekyll                       GitHub Pages: Dateien unverändert ausliefern
└── README.md
```

Alle Links sind relativ, die Seite läuft daher sowohl lokal (Datei im Browser öffnen) als auch in einem Unterordner wie `https://raresbares.github.io/altmuehlfilm/`.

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

## SEO & Auffindbarkeit

- `robots.txt` erlaubt alles und verweist auf `sitemap.xml`; die Demo-Seiten unter `demos/` sind per `noindex` ausgenommen.
- `sitemap.xml` listet Startseite, Impressum und Datenschutz mit `<lastmod>` – nach größeren Inhaltsänderungen Datum aktualisieren.
- Jede Seite hat `<link rel="canonical">`, Open-Graph-/Twitter-Tags und JSON-LD (`Organization` mit Angeboten, `WebSite`, `WebPage`, `FAQPage`; Unterseiten mit `BreadcrumbList`).
- Vorschaubild für Social Media: `assets/og-image.jpg` (1200×630); Favicons: `assets/favicon.svg`, `favicon.ico`, `favicon-32.png`, `apple-touch-icon.png`.
- FAQ-Text in `index.html` und `FAQPage`-JSON-LD müssen inhaltlich gleich bleiben (Google-Vorgabe).
- Abschnitt `#laufend` („Laufende Betreuung“): Website-Sorglos-Flat 15–25 €/Monat, Security-Scan-Abo 9–19 €/Monat, Video-Abo 39–59 €/Monat – als drei weitere `Offer`-Einträge im JSON-LD hinterlegt.
