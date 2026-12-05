#!/usr/bin/env just --justfile

set shell := ["bash", "-c"]

# Default target
default: help

# Display help
help:
    @just --list

# Install dependencies
install:
    pip install -r requirements.txt

# Install dev dependencies
install-dev: install
    pip install pytest

# Run app locally with Flask (development)
dev: install
    python app.py

# Build Docker image
build:
    docker build -t animatino:latest -f Containerfile .

# Run app with Docker Compose
docker-up: 
    docker-compose up

# Stop Docker containers
docker-down:
    docker-compose down

# Run tests
test: install-dev
    python -m pytest tests/ -v

# Run tests with coverage
test-coverage: install-dev
    python -m pytest tests/ -v --cov=. --cov-report=term-missing

# Run linting (optional)
lint: install-dev
    python -m pytest --collect-only tests/ >/dev/null && echo "✓ Tests structure valid"

# Clean up generated files
clean:
    rm -rf __pycache__ .pytest_cache .coverage *.pyc
    find . -type d -name __pycache__ -exec rm -rf {} + 2>/dev/null || true
    docker-compose down 2>/dev/null || true

# Full clean (includes Docker images)
clean-all: clean
    docker rmi animatino:latest 2>/dev/null || true
    docker system prune -f

# Check all (lint + test)
check: test

# Local development with hot reload (requires pytest-watch)
watch: install-dev
    @echo "Starting tests in watch mode (requires pytest-watch)"
    @pip install pytest-watch >/dev/null
    ptw tests/

# Show project info
info:
    @echo "🎬 Animatino - Animation Creator"
    @echo ""
    @echo "Available commands:"
    @echo "  just dev              - Run app locally (Flask development server)"
    @echo "  just docker-up        - Run app in Docker"
    @echo "  just test             - Run unit tests"
    @echo "  just test-coverage    - Run tests with coverage report"
    @echo "  just build            - Build Docker image"
    @echo "  just clean            - Clean build artifacts"
    @echo "  just clean-all        - Full clean including Docker"
    @echo ""
    @echo "App will be available at: http://localhost:5000"
