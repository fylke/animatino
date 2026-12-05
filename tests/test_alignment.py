"""
Unit tests for alignment module
Tests the core alignment functions and project structure
"""

import unittest
import os
import sys


class TestAlignmentJS(unittest.TestCase):
    """Test that alignment.js module exists and is properly structured"""

    def test_alignment_js_exists(self):
        """Test that alignment.js exists"""
        self.assertTrue(os.path.exists('static/js/alignment.js'), "alignment.js should exist")

    def test_alignment_js_has_image_aligner_class(self):
        """Test that ImageAligner class is defined"""
        with open('static/js/alignment.js', 'r') as f:
            content = f.read()
            self.assertIn('class ImageAligner', content, "ImageAligner class should be defined")

    def test_alignment_js_has_align_image_method(self):
        """Test that alignImage method exists"""
        with open('static/js/alignment.js', 'r') as f:
            content = f.read()
            self.assertIn('async alignImage', content, "alignImage method should be defined")

    def test_alignment_js_has_align_multiple_method(self):
        """Test that alignMultiple method exists"""
        with open('static/js/alignment.js', 'r') as f:
            content = f.read()
            self.assertIn('async alignMultiple', content, "alignMultiple method should be defined")

    def test_alignment_js_uses_opencv(self):
        """Test that alignment.js uses OpenCV.js"""
        with open('static/js/alignment.js', 'r') as f:
            content = f.read()
            self.assertIn('cv.ORB', content, "Should use cv.ORB for feature detection")
            self.assertIn('cv.findHomography', content, "Should use cv.findHomography")
            self.assertIn('cv.warpPerspective', content, "Should use cv.warpPerspective")

    def test_app_js_uses_aligner(self):
        """Test that app.js instantiates the ImageAligner"""
        with open('static/js/app.js', 'r') as f:
            content = f.read()
            self.assertIn('this.aligner = new ImageAligner()', content, 
                         "app.js should create ImageAligner instance")

    def test_app_js_calls_align_multiple(self):
        """Test that app.js calls alignMultiple"""
        with open('static/js/app.js', 'r') as f:
            content = f.read()
            self.assertIn('this.aligner.alignMultiple', content,
                         "app.js should call alignMultiple")


class TestEncoderJS(unittest.TestCase):
    """Test that encoder.js module exists and is properly structured"""

    def test_encoder_js_exists(self):
        """Test that encoder.js exists"""
        self.assertTrue(os.path.exists('static/js/encoder.js'), "encoder.js should exist")

    def test_encoder_js_has_animation_encoder_class(self):
        """Test that AnimationEncoder class is defined"""
        with open('static/js/encoder.js', 'r') as f:
            content = f.read()
            self.assertIn('class AnimationEncoder', content, "AnimationEncoder class should be defined")

    def test_encoder_js_has_create_mp4_method(self):
        """Test that createMP4 method exists"""
        with open('static/js/encoder.js', 'r') as f:
            content = f.read()
            self.assertIn('async createMP4', content, "createMP4 method should be defined")

    def test_encoder_js_has_create_gif_method(self):
        """Test that createGIF method exists"""
        with open('static/js/encoder.js', 'r') as f:
            content = f.read()
            self.assertIn('async createGIF', content, "createGIF method should be defined")

    def test_encoder_js_has_create_webm_method(self):
        """Test that createWebM method exists"""
        with open('static/js/encoder.js', 'r') as f:
            content = f.read()
            self.assertIn('async createWebM', content, "createWebM method should be defined")

    def test_encoder_js_has_generate_animation_method(self):
        """Test that generateAnimation method exists"""
        with open('static/js/encoder.js', 'r') as f:
            content = f.read()
            self.assertIn('async generateAnimation', content, "generateAnimation method should be defined")

    def test_encoder_js_uses_ffmpeg(self):
        """Test that encoder.js uses FFmpeg.js"""
        with open('static/js/encoder.js', 'r') as f:
            content = f.read()
            self.assertIn('FFmpeg', content, "Should use FFmpeg library")
            self.assertIn('fetchFile', content, "Should use fetchFile")

    def test_app_js_uses_encoder(self):
        """Test that app.js instantiates the AnimationEncoder"""
        with open('static/js/app.js', 'r') as f:
            content = f.read()
            self.assertIn('this.encoder = new AnimationEncoder()', content, 
                         "app.js should create AnimationEncoder instance")

    def test_app_js_calls_generate_animation(self):
        """Test that app.js calls generateAnimation"""
        with open('static/js/app.js', 'r') as f:
            content = f.read()
            self.assertIn('this.encoder.generateAnimation', content,
                         "app.js should call generateAnimation")


class TestAppStructure(unittest.TestCase):
    """Test overall application structure"""

    def test_flask_app_exists(self):
        """Test that Flask app file exists"""
        self.assertTrue(os.path.exists('app.py'), "app.py should exist")

    def test_flask_app_has_upload_route(self):
        """Test that Flask app has upload route"""
        with open('app.py', 'r') as f:
            content = f.read()
            self.assertIn('@app.route(\'/api/upload\'', content, "/api/upload route should exist")

    def test_docker_files_exist(self):
        """Test that Docker files are present"""
        self.assertTrue(os.path.exists('Dockerfile'), "Dockerfile should exist")
        self.assertTrue(os.path.exists('docker-compose.yml'), "docker-compose.yml should exist")

    def test_requirements_txt_exists(self):
        """Test that requirements.txt exists"""
        self.assertTrue(os.path.exists('requirements.txt'), "requirements.txt should exist")

    def test_html_template_exists(self):
        """Test that HTML template exists"""
        self.assertTrue(os.path.exists('templates/index.html'), "index.html template should exist")

    def test_css_stylesheet_exists(self):
        """Test that CSS stylesheet exists"""
        self.assertTrue(os.path.exists('static/css/style.css'), "style.css should exist")

    def test_html_loads_alignment_js(self):
        """Test that HTML includes alignment.js script"""
        with open('templates/index.html', 'r') as f:
            content = f.read()
            self.assertIn('alignment.js', content, "HTML should load alignment.js")

    def test_html_loads_encoder_js(self):
        """Test that HTML includes encoder.js script"""
        with open('templates/index.html', 'r') as f:
            content = f.read()
            self.assertIn('encoder.js', content, "HTML should load encoder.js")

    def test_html_loads_app_js(self):
        """Test that HTML includes app.js script"""
        with open('templates/index.html', 'r') as f:
            content = f.read()
            self.assertIn('app.js', content, "HTML should load app.js")

    def test_html_loads_opencv(self):
        """Test that HTML loads OpenCV.js"""
        with open('templates/index.html', 'r') as f:
            content = f.read()
            self.assertIn('opencv.js', content, "HTML should load OpenCV.js")

    def test_html_loads_ffmpeg(self):
        """Test that HTML loads ffmpeg.js"""
        with open('templates/index.html', 'r') as f:
            content = f.read()
            self.assertIn('ffmpeg', content, "HTML should load ffmpeg.js")


if __name__ == '__main__':
    unittest.main()


    """Test that alignment.js module exists and is properly structured"""

    def test_alignment_js_exists(self):
        """Test that alignment.js exists"""
        self.assertTrue(os.path.exists('static/js/alignment.js'), "alignment.js should exist")

    def test_alignment_js_has_image_aligner_class(self):
        """Test that ImageAligner class is defined"""
        with open('static/js/alignment.js', 'r') as f:
            content = f.read()
            self.assertIn('class ImageAligner', content, "ImageAligner class should be defined")

    def test_alignment_js_has_align_image_method(self):
        """Test that alignImage method exists"""
        with open('static/js/alignment.js', 'r') as f:
            content = f.read()
            self.assertIn('async alignImage', content, "alignImage method should be defined")

    def test_alignment_js_has_align_multiple_method(self):
        """Test that alignMultiple method exists"""
        with open('static/js/alignment.js', 'r') as f:
            content = f.read()
            self.assertIn('async alignMultiple', content, "alignMultiple method should be defined")

    def test_alignment_js_uses_opencv(self):
        """Test that alignment.js uses OpenCV.js"""
        with open('static/js/alignment.js', 'r') as f:
            content = f.read()
            self.assertIn('cv.ORB', content, "Should use cv.ORB for feature detection")
            self.assertIn('cv.findHomography', content, "Should use cv.findHomography")
            self.assertIn('cv.warpPerspective', content, "Should use cv.warpPerspective")

    def test_app_js_uses_aligner(self):
        """Test that app.js instantiates the ImageAligner"""
        with open('static/js/app.js', 'r') as f:
            content = f.read()
            self.assertIn('this.aligner = new ImageAligner()', content, 
                         "app.js should create ImageAligner instance")

    def test_app_js_calls_align_multiple(self):
        """Test that app.js calls alignMultiple"""
        with open('static/js/app.js', 'r') as f:
            content = f.read()
            self.assertIn('this.aligner.alignMultiple', content,
                         "app.js should call alignMultiple")


class TestAppStructure(unittest.TestCase):
    """Test overall application structure"""

    def test_flask_app_exists(self):
        """Test that Flask app file exists"""
        self.assertTrue(os.path.exists('app.py'), "app.py should exist")

    def test_flask_app_has_upload_route(self):
        """Test that Flask app has upload route"""
        with open('app.py', 'r') as f:
            content = f.read()
            self.assertIn('@app.route(\'/api/upload\'', content, "/api/upload route should exist")

    def test_docker_files_exist(self):
        """Test that Docker files are present"""
        self.assertTrue(os.path.exists('Dockerfile'), "Dockerfile should exist")
        self.assertTrue(os.path.exists('docker-compose.yml'), "docker-compose.yml should exist")

    def test_requirements_txt_exists(self):
        """Test that requirements.txt exists"""
        self.assertTrue(os.path.exists('requirements.txt'), "requirements.txt should exist")

    def test_html_template_exists(self):
        """Test that HTML template exists"""
        self.assertTrue(os.path.exists('templates/index.html'), "index.html template should exist")

    def test_css_stylesheet_exists(self):
        """Test that CSS stylesheet exists"""
        self.assertTrue(os.path.exists('static/css/style.css'), "style.css should exist")

    def test_html_loads_alignment_js(self):
        """Test that HTML includes alignment.js script"""
        with open('templates/index.html', 'r') as f:
            content = f.read()
            self.assertIn('alignment.js', content, "HTML should load alignment.js")

    def test_html_loads_app_js(self):
        """Test that HTML includes app.js script"""
        with open('templates/index.html', 'r') as f:
            content = f.read()
            self.assertIn('app.js', content, "HTML should load app.js")

    def test_html_loads_opencv(self):
        """Test that HTML loads OpenCV.js"""
        with open('templates/index.html', 'r') as f:
            content = f.read()
            self.assertIn('opencv.js', content, "HTML should load OpenCV.js")

    def test_html_loads_ffmpeg(self):
        """Test that HTML loads ffmpeg.js"""
        with open('templates/index.html', 'r') as f:
            content = f.read()
            self.assertIn('ffmpeg', content, "HTML should load ffmpeg.js")


if __name__ == '__main__':
    unittest.main()
