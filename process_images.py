try:
    from PIL import Image
    print("PIL successfully imported!")
    # Create a small dummy image to verify functionality
    img = Image.new('RGB', (100, 100), color = 'red')
    print("Pillow is working correctly.")
except ImportError as e:
    print(f"Error: Could not find PIL. Please run 'pip install Pillow'. Details: {e}")
import sys
print(f"Python version: {sys.version}")
print(f"Executable: {sys.executable}")
print(f"Path: {sys.path}")
