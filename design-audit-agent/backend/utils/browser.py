import os
import logging
from typing import Any
from urllib.parse import urljoin, urlparse
from playwright.async_api import async_playwright
from utils.image_diff import get_slug
from config import CAPTURED_DIR

logger = logging.getLogger("design_audit.browser")

DISCOVERY_PAGE_LIMIT = 5

async def _discover_page_paths(page, base_url: str, minimum: int = DISCOVERY_PAGE_LIMIT) -> list[str]:
    """Find likely internal app pages from the authenticated browser session."""
    base = urlparse(base_url)
    blocked_terms = ("logout", "signout", "log-out", "delete", "remove")
    discovered: list[str] = []

    async def add_hrefs_from_current_page() -> None:
        try:
            hrefs = await page.eval_on_selector_all(
                "a[href]",
                "(links) => links.map((link) => link.getAttribute('href')).filter(Boolean)"
            )
        except Exception as e:
            logger.warning(f"Page discovery failed while reading links: {str(e)}")
            return

        for href in hrefs:
            add_candidate(href)

    def add_candidate(href: str) -> None:
        if href.startswith(("#", "mailto:", "tel:", "javascript:")):
            return
        absolute_url = urljoin(base_url.rstrip("/") + "/", href)
        parsed = urlparse(absolute_url)
        if parsed.netloc and parsed.netloc != base.netloc:
            return
        path = parsed.path or "/"
        if any(term in path.lower() for term in blocked_terms):
            return
        if path not in discovered:
            discovered.append(path)

    try:
        if page.url == "about:blank":
            await page.goto(base_url, wait_until="networkidle", timeout=15000)
            await page.wait_for_timeout(500)
    except Exception as e:
        logger.warning(f"Could not load {base_url} before page discovery: {str(e)}")

    add_candidate(page.url)
    await add_hrefs_from_current_page()

    crawl_queue = [path for path in discovered if path != "/"]
    for path in crawl_queue[:5]:
        if len(discovered) >= minimum:
            break
        try:
            await page.goto(urljoin(base_url.rstrip("/") + "/", path.lstrip("/")), wait_until="networkidle", timeout=10000)
            await page.wait_for_timeout(500)
            await add_hrefs_from_current_page()
        except Exception as e:
            logger.info(f"Skipping discovery crawl for {path}: {str(e)}")

    return discovered[:minimum]

async def capture_screenshots(
    url: str, 
    username: str, 
    password: str, 
    pages: list[str],
    site_slug: str
) -> dict[str, Any]:
    """
    Launches a headless browser, performs authentication (if credentials provided), 
    and captures screenshots of target pages.
    """
    captured_dir = os.path.join(CAPTURED_DIR, site_slug)
    os.makedirs(captured_dir, exist_ok=True)
    
    screenshots: dict[str, str | None] = {}
    auth_result: dict[str, Any] = {
        "attempted": bool(username or password),
        "credentials_injected": False,
        "username_field_found": False,
        "password_field_found": False,
        "submitted": False,
        "redirected": False,
        "start_url": None,
        "final_url": None,
        "success": not bool(username or password),
        "message": "No credentials supplied; captured pages as an anonymous session.",
    }
    navigation_result: list[dict[str, Any]] = []
    pages_to_capture = pages
    
    logger.info(f"Starting screenshot capture for site: {site_slug}")
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context(
            viewport={"width": 1440, "height": 900},
            user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36"
        )
        page = await context.new_page()
        
        # Auth step if credentials are provided
        if username or password:
            try:
                logger.info(f"Attempting login on {url} for username: {username}")
                await page.goto(url, wait_until="networkidle", timeout=15000)
                auth_result["start_url"] = page.url
                await page.wait_for_timeout(1000)
                
                # Check for login fields
                username_selectors = [
                    "input[type='email']",
                    "input[type='text'][name*='user']",
                    "input[type='text'][name*='email']",
                    "input[name*='username']",
                    "input[name*='email']",
                    "input[id*='username']",
                    "input[id*='email']",
                    "input[placeholder*='username' i]",
                    "input[placeholder*='email' i]",
                    "input[placeholder*='login' i]"
                ]
                
                username_el = None
                for selector in username_selectors:
                    try:
                        el = await page.query_selector(selector)
                        if el and await el.is_visible():
                            username_el = el
                            break
                    except Exception:
                        continue
                        
                if not username_el:
                    # Look for triggers / Login buttons to open form
                    triggers = [
                        "text=Log In", "text=Login", "text=Sign In",
                        "a[href*='login']", "button[id*='login']", "a[href*='signin']"
                    ]
                    for trigger in triggers:
                        try:
                            el = await page.query_selector(trigger)
                            if el and await el.is_visible():
                                logger.info(f"Clicking login trigger: '{trigger}'")
                                await el.click()
                                await page.wait_for_load_state("networkidle", timeout=5000)
                                break
                        except Exception:
                            continue
                    
                    # Try username search again
                    for selector in username_selectors:
                        try:
                            el = await page.query_selector(selector)
                            if el and await el.is_visible():
                                username_el = el
                                break
                        except Exception:
                            continue
                            
                if username_el and username:
                    await username_el.fill(username)
                    auth_result["username_field_found"] = True
                    
                password_selectors = [
                    "input[type='password']",
                    "input[name*='password']",
                    "input[id*='password']"
                ]
                password_el = None
                for selector in password_selectors:
                    try:
                        el = await page.query_selector(selector)
                        if el and await el.is_visible():
                            password_el = el
                            break
                    except Exception:
                        continue
                        
                if password_el and password:
                    await password_el.fill(password)
                    auth_result["password_field_found"] = True
                    
                auth_result["credentials_injected"] = bool(
                    (not username or auth_result["username_field_found"])
                    and (not password or auth_result["password_field_found"])
                )
                    
                submit_selectors = [
                    "button[type='submit']",
                    "input[type='submit']",
                    "button:has-text('Log In')",
                    "button:has-text('Login')",
                    "button:has-text('Sign In')",
                    "button[id*='login']",
                    "button[id*='submit']"
                ]
                submit_el = None
                before_submit_url = page.url
                for selector in submit_selectors:
                    try:
                        el = await page.query_selector(selector)
                        if el and await el.is_visible():
                            submit_el = el
                            break
                    except Exception:
                        continue
                        
                if submit_el:
                    before_submit_url = page.url
                    await submit_el.click()
                    auth_result["submitted"] = True
                else:
                    if password_el:
                        before_submit_url = page.url
                        await password_el.press("Enter")
                        auth_result["submitted"] = True
                        
                await page.wait_for_load_state("networkidle", timeout=8000)
                await page.wait_for_timeout(1000)
                auth_result["final_url"] = page.url
                auth_result["redirected"] = auth_result["submitted"] and page.url != before_submit_url
                auth_result["success"] = bool(auth_result["credentials_injected"] and auth_result["submitted"])
                auth_result["message"] = (
                    "Credentials were injected and the login form was submitted"
                    + (" with a redirect." if auth_result["redirected"] else ".")
                )
                logger.info("Auth submission flow completed.")
            except Exception as e:
                auth_result["final_url"] = page.url
                auth_result["message"] = f"Login process failed or was skipped: {str(e)}"
                logger.warning(f"Login process failed or skipped: {str(e)}")

        if not pages_to_capture:
            pages_to_capture = await _discover_page_paths(page, url)
            logger.info(f"Auto-discovered pages for Level 3 scan: {pages_to_capture}")
                
        # Capture target pages
        for page_path in pages_to_capture:
            path_cleaned = page_path if page_path.startswith("/") else "/" + page_path
            target_url = url.rstrip("/") + path_cleaned
            
            page_slug = get_slug(page_path) if page_path != "/" else "root"
            output_file = os.path.join(captured_dir, f"{page_slug}.png")
            
            try:
                logger.info(f"Navigating to: {target_url}")
                response = await page.goto(target_url, wait_until="load", timeout=30000)
                http_status = response.status if response else None
                if http_status and http_status >= 400:
                    message = f"HTTP {http_status} while navigating to {target_url}"
                    logger.warning(message)
                    screenshots[page_path] = None
                    navigation_result.append({
                        "path": page_path,
                        "url": page.url,
                        "http_status": http_status,
                        "screenshot_captured": False,
                        "error": message,
                    })
                    continue
                await page.wait_for_timeout(2000)
                await page.screenshot(path=output_file)
                logger.info(f"Successfully captured screenshot for: {page_path}")
                screenshots[page_path] = output_file
                navigation_result.append({
                    "path": page_path,
                    "url": page.url,
                    "http_status": http_status,
                    "screenshot_captured": True,
                    "error": None,
                })
            except Exception as e:
                logger.error(f"Failed to capture screenshot for {target_url}: {str(e)}")
                screenshots[page_path] = None
                navigation_result.append({
                    "path": page_path,
                    "url": target_url,
                    "http_status": None,
                    "screenshot_captured": False,
                    "error": str(e),
                })
                
        await browser.close()
        
    return {
        "screenshots": screenshots,
        "auth": auth_result,
        "navigation": navigation_result,
        "pages": pages_to_capture,
    }
