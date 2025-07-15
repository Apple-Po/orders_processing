#!/usr/bin/env python3
"""
Order Processing Backend Server
Simple Flask server for handling order processing operations
"""

import os
import sys
from flask import Flask, jsonify, request
from flask_cors import CORS
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# Create Flask app
app = Flask(__name__)
CORS(app)  # Enable CORS for frontend communication

# Configuration
app.config['DEBUG'] = os.getenv('PYTHON_ENV', 'development') == 'development'

@app.route('/api/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return jsonify({
        'status': 'healthy',
        'service': 'order-processing-backend',
        'version': '1.0.0'
    })

@app.route('/api/process', methods=['POST'])
def process_orders():
    """Process orders endpoint"""
    try:
        data = request.get_json()
        # TODO: Implement order processing logic
        return jsonify({
            'status': 'success',
            'message': 'Orders processed successfully',
            'data': data
        })
    except Exception as e:
        return jsonify({
            'status': 'error',
            'message': str(e)
        }), 500

@app.route('/api/carriers', methods=['GET'])
def get_carriers():
    """Get carrier information"""
    # TODO: Load from storage/data/carriers/
    return jsonify({
        'carriers': ['DHL', 'China Post', 'SF Express', 'YUN'],
        'status': 'success'
    })

@app.route('/api/products', methods=['GET'])
def get_products():
    """Get product information"""
    # TODO: Load from storage/data/products/
    return jsonify({
        'products': [],
        'status': 'success'
    })

if __name__ == '__main__':
    port = int(os.getenv('BACKEND_PORT', 5000))
    app.run(
        host='0.0.0.0',
        port=port,
        debug=app.config['DEBUG']
    ) 