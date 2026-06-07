import re
import os
import logging
from PIL import Image, ImageChops, ImageDraw

logger = logging.getLogger("design_audit.image_diff")

def get_slug(text: str) -> str:
    """Cleans a string/URL to be usable as a safe directory/file slug."""
    text = re.sub(r"^https?://", "", text)
    text = re.sub(r"[^a-zA-Z0-9_\-]", "_", text)
    return text.strip("_")

def compare_screenshots(baseline_path: str, current_path: str, diff_path: str) -> tuple[float, str]:
    """
    Compares baseline and current screenshots. Highlights visual differences 
    and returns the percentage of different pixels along with the bounding box string.
    """
    try:
        logger.info(f"Comparing {baseline_path} vs {current_path}")
        baseline = Image.open(baseline_path).convert("RGB")
        current = Image.open(current_path).convert("RGB")
        
        # Resize current image to match baseline size if they differ
        if baseline.size != current.size:
            logger.warning(f"Image sizes do not match. Resizing current {current.size} to baseline {baseline.size}")
            current = current.resize(baseline.size, Image.Resampling.LANCZOS)
            
        diff = ImageChops.difference(baseline, current)
        diff_gray = diff.convert("L")
        
        threshold = 15
        thresholded = diff_gray.point(lambda p: 255 if p > threshold else 0)
        
        # Optimized: count non-zero pixels using PIL's native histogram (C implementation)
        # histogram() returns a list of 256 values representing count of pixels per value.
        # Index 0 is black (no difference); indexes 1 to 255 represent differences.
        hist = thresholded.histogram()
        diff_pixels = sum(hist[1:])
        
        total_pixels = baseline.size[0] * baseline.size[1]
        pixel_diff_pct = (diff_pixels / total_pixels) * 100
        
        bbox = thresholded.getbbox()
        affected_region = "None"
        
        if bbox:
            left, top, right, bottom = bbox
            affected_region = f"Region [x1={left}, y1={top}, x2={right}, y2={bottom}]"
            logger.info(f"Visual difference of {pixel_diff_pct:.2f}% detected in: {affected_region}")
            
            # Create semi-transparent overlay to highlight differences
            highlight = Image.new("RGBA", baseline.size, (0, 0, 0, 0))
            draw = ImageDraw.Draw(highlight)
            draw.rectangle(bbox, fill=(255, 0, 0, 40), outline=(255, 0, 0, 255), width=2)
            
            composite = Image.alpha_composite(baseline.convert("RGBA"), highlight)
            composite.convert("RGB").save(diff_path)
        else:
            logger.info("No visual difference detected.")
            baseline.save(diff_path)
            
        return round(pixel_diff_pct, 2), affected_region
    except Exception as e:
        logger.error(f"Error during image comparison: {str(e)}", exc_info=True)
        return 0.0, f"Comparison error: {str(e)}"
