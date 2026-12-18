<div align="center">

# Plotter

**A lightweight diagramming canvas for drawing on a second device and saving directly to your host.**

[![Latest release](https://img.shields.io/github/v/release/akashdeepmaity4/Plotter)](https://github.com/akashdeepmaity4/Plotter/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

</div>

Plotter runs a local web app on a Windows host. Open it in the desktop window or connect a tablet or another device on the same local network to draw with touch; exported files are written to the host computer.

## Features

- Freehand drawing, selection, and movable/resizable objects
- Rectangles, ellipses, lines, arrow connectors, and text
- Adjustable stroke color, opacity, and thickness; shape fill and eraser tools
- Undo and redo, plus canvas themes
- Image and SVG import
- Export to editable JSON or to SVG, PNG, and WebP
- Optional grid and canvas theme in exports

## Requirements

The Python dependencies are listed in [requirements.txt](requirements.txt). Fabric.js and iro.js are included as local browser assets; no separate Node.js setup is required.

## Quick start

Open a terminal in the project directory and run:

```powershell
python -m pip install -r requirements.txt
python launcher.py
```

The launcher starts the local server and opens the Plotter desktop window. To draw from the host in a regular browser, open [http://127.0.0.1:5000](http://127.0.0.1:5000).

## Use a tablet or another device

1. Start Plotter on the host using the quick-start steps above.
2. On Windows, run `ipconfig` in a terminal and find the host's IPv4 address for the active network adapter.
3. On the second device, open `http://<host-ip-address>:5000` in a browser (for example, `http://192.168.1.25:5000`).
4. Draw on the canvas. Use **Save to Host** to export the drawing to the host computer.

Both devices must be on the same local network. If Windows Firewall prompts you, allow access only on networks you trust.

> **Network exposure:** The app listens on all host network interfaces so a second device can connect. Anyone able to reach the host on port 5000 may be able to access the app. Use it only on a trusted local network; do not expose the port to the public internet.

## Working with the canvas

- Use **Select** to select, move, or resize objects.
- Choose **Draw**, **Rectangle**, **Ellipse**, **Line**, **Arrow**, or **Text** to add content.
- Use the color and thickness controls to style marks. **Fill** applies the selected color to supported shapes.
- Use the eraser to erase strokes or, with object erasing enabled, remove objects.
- Choose a canvas theme, import an image or SVG, and use **Undo** or **Redo** as needed.
- Select **Save to Host**, choose one or more formats, and choose whether the grid and theme should appear in the export.

## Exported files

By default, exports are saved in the `noteimg/` directory next to the project launcher. When using the packaged executable, they are saved next to the executable. Each save uses a `note_<timestamp>` filename stem.

| Format | Contents |
| --- | --- |
| JSON | Editable canvas scene data |
| SVG | Vector drawing |
| PNG | Raster image |
| WebP | Raster image |

The selected formats are independent: choose one or more in the save dialog.

## Download

Download the latest packaged Windows release from [GitHub Releases](https://github.com/akashdeepmaity4/Plotter/releases/latest). Run the executable on the host, then connect a second device using the steps above if needed.

## Project layout

| Path | Purpose |
| --- | --- |
| `launcher.py` | Starts the local server and desktop webview |
| `app/backend.py` | Flask routes and host-side export handling |
| `templates/` | Web app HTML |
| `static/` | Application JavaScript, styles, and bundled browser libraries |
| `utilities/exporter.py` | Writes selected export formats |
| `noteimg/` | Default export destination; created when the app starts |

## License

Plotter is distributed under the [MIT License](LICENSE).
