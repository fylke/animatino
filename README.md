# Animatino - Animation Creator from Pictures

A tool that transforms a series of pictures into animated videos and GIFs. Features automatic image alignment and client-side processing for zero server costs.

## Features

- 🖼️ **Multiple Image Formats**: Support for JPG, PNG, BMP, TIFF
- 🎬 **Multiple Output Formats**: MP4, GIF, WebM
- 🔗 **Automatic Alignment**: Feature-based image registration using OpenCV.js
- 🌐 **Client-Side Processing**: All heavy lifting happens in your browser (no server computation costs)
- ⚙️ **Configurable**: Frame rate (default 5 FPS), loop behavior, resolution
- 📱 **Responsive Design**: Works on desktop and mobile browsers
- 🐳 **Containerized**: Easy deployment with Docker

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    Browser (Client)                     │
│                                                         │
│  ┌──────────────┐    ┌──────────────┐  ┌────────────┐  │
│  │   Upload     │    │  Alignment   │  │  Animation │  │
│  │   Images     │───▶│  (OpenCV.js) │─▶│ (ffmpeg.js)│  │
│  └──────────────┘    └──────────────┘  └────────────┘  │
│          │                   │                 │         │
│          └───────────────────┴─────────────────┘         │
│                        │                                 │
└────────────────────────┼─────────────────────────────────┘
                         │
                         ▼
                   ┌──────────────┐
                   │   Download   │
                   │   Animation  │
                   └──────────────┘

┌─────────────────────────────────────┐
│      Flask Backend (Minimal)        │
│                                     │
│  - Serve static files               │
│  - Handle image uploads             │
│  - Basic logging                    │
└─────────────────────────────────────┘
```

## Installation

### With Docker (Recommended)

```bash
docker-compose up
```

Access the app at `http://localhost:5000`

### Local Development

```bash
# Install dependencies
pip install -r requirements.txt

# Run Flask server
python app.py
```

Access at `http://localhost:5000`

## Usage

1. **Upload Images**: Drag and drop or click to select images
2. **Configure Settings**:
   - Choose output format (MP4, GIF, WebM)
   - Set frame rate (default: 5 FPS)
   - Choose loop behavior (loop infinitely or play once)
   - Optionally save aligned images for inspection
3. **Preview**: Optional preview before generating final file
4. **Generate**: Click to create animation (happens in your browser)
5. **Download**: Animation downloads when complete

## Configuration

### Web UI Settings

| Setting | Default | Range |
|---------|---------|-------|
| Frame Rate | 5 FPS | 1-60 FPS |
| Output Format | GIF | MP4, GIF, WebM |
| Loop | Enabled | On/Off |
| Save Aligned | Disabled | On/Off |

### Environment Variables

```bash
# Flask configuration
FLASK_ENV=production
FLASK_HOST=0.0.0.0
FLASK_PORT=5000

# Upload limits
MAX_UPLOAD_SIZE=500MB  # Maximum file upload size
```

## Development

### Project Structure

```
animatino/
├── app.py                      # Flask backend
├── templates/
│   └── index.html              # Main UI
├── static/
│   ├── css/style.css           # Styling
│   ├── js/app.js               # Main application logic
│   └── js/alignment.js         # OpenCV.js alignment module
├── tests/
│   └── test_alignment.py       # Unit tests
├── Dockerfile                  # Docker image definition
├── docker-compose.yml          # Docker Compose config
├── requirements.txt            # Python dependencies
└── README.md
```

### Running Tests

```bash
python -m pytest tests/
```

Or for specific tests:

```bash
python -m unittest tests.test_alignment.TestImageAlignment
```

## Technical Details

### Image Alignment

The alignment system uses ORB (Oriented FAST and Rotated BRIEF) feature detection:

1. Detect keypoints and descriptors in reference and target images
2. Match features using Hamming distance metric
3. Find homography transformation using RANSAC
4. Warp target image to match reference perspective

**Features**:
- Robust to rotation, scale, and perspective changes
- Handles alignment failures gracefully with user prompts
- Processes images sorted by capture date (EXIF) or filename

### Animation Generation

Client-side processing using:
- **ffmpeg.js**: WebAssembly-based video encoding
- **gif.js**: JavaScript GIF encoder
- Maintains quality while keeping file sizes reasonable

## Browser Compatibility

| Browser | Support |
|---------|---------|
| Chrome/Chromium | ✅ Full |
| Firefox | ✅ Full |
| Safari | ✅ Full |
| Edge | ✅ Full |

**Requirements**:
- Modern browser with WebAssembly support
- JavaScript enabled
- 2GB+ available memory for large image sets

## Performance

- **Upload**: Limited by browser file API (~500MB per session)
- **Alignment**: ~1-3 seconds per image (depends on resolution and features)
- **Animation**: ~2-10 seconds (depends on format, resolution, frame count)
- **Memory**: ~100-200MB for typical photo sequences

## Troubleshooting

### "Alignment Failed" for an Image

This usually means insufficient matching features between images. Options:
- **Skip Image**: Remove from animation
- **Use Unaligned**: Keep the image without alignment

### Poor Video Quality

Increase the FPS setting (try 10-15 FPS instead of 5) or use MP4 format instead of GIF.

### Browser Crashes with Large Image Sets

Try processing fewer images at once, or use lower resolution images.

## Privacy

✅ **All processing happens in your browser**  
✅ **No images stored on server**  
✅ **No tracking or analytics**  
✅ **Can be run completely offline**

## License

See LICENSE file

## Contributing

Contributions welcome! Areas of interest:
- Performance optimizations for alignment
- Additional video formats
- Mobile UI improvements
- WebAssembly optimization

## Roadmap

- [ ] EXIF date extraction for better image ordering
- [ ] Batch processing of multiple sequences
- [ ] GPU-accelerated alignment (WebGL)
- [ ] Motion interpolation for slow-motion effects
- [ ] Desktop app (Electron)
- [ ] CLI tool

---

Made with ❤️ for animation creators
