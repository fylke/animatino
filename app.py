"""
Animatino: Turn picture sequences into animations
Minimal Flask backend for serving static files and handling uploads
"""
import os
import logging
from flask import Flask, render_template, request, jsonify, send_file
from werkzeug.utils import secure_filename

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Flask app configuration
app = Flask(__name__)
app.config['MAX_CONTENT_LENGTH'] = 500 * 1024 * 1024  # 500MB max upload
app.config['UPLOAD_FOLDER'] = os.path.join(os.path.dirname(__file__), 'uploads')
app.config['OUTPUT_FOLDER'] = os.path.join(os.path.dirname(__file__), 'outputs')

# Create upload and output directories if they don't exist
os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)
os.makedirs(app.config['OUTPUT_FOLDER'], exist_ok=True)

ALLOWED_EXTENSIONS = {'jpg', 'jpeg', 'png', 'bmp', 'tiff'}

def allowed_file(filename):
    """Check if file has an allowed extension."""
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

@app.route('/')
def index():
    """Serve the main application page."""
    return render_template('index.html')

@app.route('/api/upload', methods=['POST'])
def upload_images():
    """Handle image file uploads."""
    if 'files' not in request.files:
        logger.warning('Upload attempt with no files')
        return jsonify({'error': 'No files provided'}), 400
    
    files = request.files.getlist('files')
    
    if not files:
        return jsonify({'error': 'No files selected'}), 400
    
    uploaded_files = []
    errors = []
    
    for file in files:
        if file.filename == '':
            errors.append('Empty filename')
            continue
        
        if not allowed_file(file.filename):
            errors.append(f'{file.filename}: unsupported format')
            continue
        
        filename = secure_filename(file.filename)
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
        
        try:
            file.save(filepath)
            uploaded_files.append({
                'name': filename,
                'size': os.path.getsize(filepath)
            })
            logger.info(f'Uploaded: {filename}')
        except Exception as e:
            logger.error(f'Upload failed for {filename}: {str(e)}')
            errors.append(f'{filename}: {str(e)}')
    
    return jsonify({
        'uploaded': uploaded_files,
        'errors': errors,
        'total': len(uploaded_files)
    }), 200 if uploaded_files else 400

@app.route('/api/health', methods=['GET'])
def health_check():
    """Health check endpoint."""
    return jsonify({'status': 'ok'}), 200

@app.errorhandler(413)
def request_entity_too_large(error):
    """Handle file too large errors."""
    logger.warning('Upload exceeded size limit')
    return jsonify({'error': 'File too large (max 500MB)'}), 413

@app.errorhandler(500)
def internal_error(error):
    """Handle internal server errors."""
    logger.error(f'Internal server error: {str(error)}')
    return jsonify({'error': 'Internal server error'}), 500

if __name__ == '__main__':
    logger.info('Starting Animatino Flask server')
    app.run(debug=True, host='0.0.0.0', port=5000)
