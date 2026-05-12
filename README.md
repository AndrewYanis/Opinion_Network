# IFAD Opinion Network

Static GitHub Pages site built from the PDFs in `News Source/`.

## Local preview

```bash
python3 -m http.server 4173
```

Then open [http://127.0.0.1:4173](http://127.0.0.1:4173).

## GitHub Pages

This site is plain static HTML, CSS, JavaScript, and JSON at the repository root.

To publish with GitHub Pages:

1. Push the repository to GitHub.
2. In repository settings, open `Pages`.
3. Set the source to deploy from the main branch root.
4. Save; GitHub Pages will serve `index.html`.

## Files

- `index.html`: page structure
- `styles.css`: visual design and responsive layout
- `app.js`: graph rendering, path highlighting, and detail panel logic
- `data/opinion-network.json`: curated opinion-mining dataset
