"""Checks layout, responsiveness, touch ergonomics, and UI interactions in Chromium.

Setup: python3 -m pip install -r requirements-dev.txt && python3 -m playwright install chromium
Run:   python3 tests/ui.py
       python3 tests/ui.py --screenshots   # also saves 2x PNGs to tests/screenshots/
"""

import os, sys
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INDEX = 'file://' + os.path.join(ROOT, 'web/index.html')
SHOTS = os.path.join(ROOT, 'tests', 'screenshots')
SAVE = '--screenshots' in sys.argv

START_SIZES = [
    ('desktop-1920x1080', 1920, 1080),
    ('mobile-portrait-390x844', 390, 844),
    ('mobile-landscape-844x390', 844, 390),
    ('compact-landscape-667x375', 667, 375),
]
GAME_SIZES = [
    ('desktop-1920x1080', 1920, 1080, 0),
    ('laptop-1440x780', 1440, 780, 0),
    ('laptop-1280x640', 1280, 640, 0),
    ('tablet-720x800', 720, 800, 0),
    ('mobile-portrait-390x844', 390, 844, 0),
    ('mobile-portrait-390x760', 390, 760, 0),
    ('mobile-portrait-390x664', 390, 664, 24),
    ('mobile-landscape-844x390', 844, 390, 0),
    ('compact-landscape-667x375', 667, 375, 24),
]
SHOT_SIZES = {'desktop-1920x1080', 'mobile-portrait-390x844', 'mobile-landscape-844x390'}

errors = []


def check(ok, what):
    print('ok   ' if ok else 'FAIL ', what)
    assert ok, what


def shot(page, name):
    if not SAVE:
        return
    os.makedirs(SHOTS, exist_ok=True)
    page.screenshot(path=os.path.join(SHOTS, name + '.png'), full_page=False)


def start_five_player_game(page):
    page.goto(INDEX)
    page.evaluate("localStorage.removeItem('peaksolo')")
    page.reload()
    page.wait_for_timeout(200)
    page.fill('#nm', 'DJ Test')
    page.click('#play')
    page.click('[data-bots="4"]')
    page.click('#startg')
    page.wait_for_timeout(300)
    check(page.is_visible('#board'), 'game board opens with 5 players')
    check(page.locator('.dj').count() == 5, 'all 5 DJ cards render')


def check_start_screen(page):
    page.goto(INDEX)
    page.evaluate("localStorage.removeItem('peaksolo')")
    page.reload()
    page.wait_for_timeout(200)
    meta = page.evaluate("document.querySelector('meta[name=viewport]')?.content || ''")
    check('viewport-fit=cover' in meta, 'viewport meta includes viewport-fit=cover')

    for label, w, h in START_SIZES:
        page.set_viewport_size({'width': w, 'height': h})
        page.wait_for_timeout(150)
        m = page.evaluate(
            """() => {
              const form = document.querySelector('#setup').getBoundingClientRect();
              return {
                overY: document.documentElement.scrollHeight - innerHeight,
                overX: document.documentElement.scrollWidth - innerWidth,
                formVisible: form.bottom <= innerHeight + 1,
                canvases: document.querySelectorAll('canvas').length,
              };
            }"""
        )
        check(m['overY'] <= 2 and m['overX'] <= 0, f'start {label}: no overflow ({m})')
        check(m['formVisible'], f'start {label}: form fully visible')
        if label in SHOT_SIZES:
            shot(page, f'start-{label}')


def check_game_layouts(page):
    for label, w, h, max_main_over in GAME_SIZES:
        page.set_viewport_size({'width': w, 'height': h})
        page.evaluate("document.querySelector('#quit').hidden = false")
        page.wait_for_timeout(150)
        m = page.evaluate(
            """() => {
              const main = document.querySelector('#main');
              const aside = document.querySelector('aside');
              const kit = document.querySelector('#kit');
              const g = document.querySelector('#game');
              const small = [...document.querySelectorAll('#game button')]
                .filter((b) => {
                  if (b.classList.contains('nx-inline')) return false;
                  const r = b.getBoundingClientRect();
                  return r.width > 0 && r.height > 0 && r.height < 44;
                })
                .map((b) => ({ id: b.id || b.className, h: Math.round(b.getBoundingClientRect().height) }));
              const nextLabelVisible = [...document.querySelectorAll('.nx span, .nx-inline')].some((el) => {
                const r = el.getBoundingClientRect();
                return r.width > 0 && r.height > 0 && /(House|Techno|Disco|Bolly)/.test(el.textContent);
              });
              const clipped = [...document.querySelectorAll('.dj .chips, #top, #stage, #kit, #kit .row, #spots, #gigs')]
                .filter((e) => e.scrollWidth > e.clientWidth + 1)
                .map((e) => ({ id: e.id || e.className, sw: e.scrollWidth, cw: e.clientWidth }));
              const s = getComputedStyle(g);
              const bs = getComputedStyle(document.querySelector('.spot'));
              return {
                overY: document.documentElement.scrollHeight - innerHeight,
                overX: document.documentElement.scrollWidth - innerWidth,
                mainOverY: main.scrollHeight - main.clientHeight,
                mainOverX: main.scrollWidth - main.clientWidth,
                asideOverY: aside.scrollHeight - aside.clientHeight,
                kitClip: Math.round(kit.getBoundingClientRect().bottom - innerHeight),
                small,
                clipped,
                nextLabelVisible,
                userSelect: s.userSelect,
                overscroll: s.overscrollBehavior,
                touchAction: bs.touchAction,
              };
            }"""
        )
        check(
            m['overY'] <= 0 and m['overX'] <= 0 and m['kitClip'] <= 0,
            f'game {label}: fits viewport with full kit visible ({m})',
        )
        check(
            m['mainOverY'] <= max_main_over and m['mainOverX'] <= 0 and m['asideOverY'] <= 0,
            f'game {label}: inner panes fit ({m})',
        )
        check(not m['small'], f'game {label}: all visible buttons >=44px tall ({m["small"]})')
        check(not m['clipped'], f'game {label}: zero horizontally clipped containers ({m["clipped"]})')
        check(m['nextLabelVisible'], f'game {label}: tomorrow hot genre name is visible')
        check(
            m['userSelect'] == 'none' and m['overscroll'] == 'none' and m['touchAction'] == 'manipulation',
            f'game {label}: mobile hardening CSS active ({m})',
        )
        if label in SHOT_SIZES:
            shot(page, f'game-{label}')


def check_interactions(page):
    page.set_viewport_size({'width': 390, 'height': 844})
    page.wait_for_timeout(150)

    # Vinyl disc node stays intact across turns (animation does not jump back to 0deg)
    disc_id = page.evaluate(
        "(() => { const d = document.querySelector('#stage .stage-disc'); window.__disc = d; return !!d; })()"
    )
    check(disc_id, 'stage vinyl disc renders')
    page.wait_for_timeout(1100)
    same_disc = page.evaluate("document.querySelector('#stage .stage-disc') === window.__disc")
    check(same_disc, 'stage vinyl disc DOM node persists across bot turns')

    # DJ inspect modal opens and closes via backdrop click
    page.click('.dj')
    check(page.is_visible('#dlg') and 'fans' in page.inner_text('#dlg'), 'DJ inspect dialog opens')
    shot(page, 'modal-inspect-390x844')
    box = page.locator('#dlg').bounding_box()
    page.mouse.click(max(4, box['x'] / 2), max(4, box['y'] / 2))
    page.wait_for_timeout(100)
    check(not page.evaluate("document.querySelector('#dlg').open"), 'backdrop click closes inspect dialog')

    # Mobile activity log modal opens and closes
    page.click('[data-log]')
    check(page.inner_text('#dlg h2') == 'What just happened', 'mobile log dialog opens')
    page.click('#dlg [data-x]')
    check(not page.evaluate("document.querySelector('#dlg').open"), 'log dialog closes')

    # Rules modal opens and closes
    page.click('#help')
    check(page.inner_text('#dlg h2') == 'How it works', 'rules dialog opens')
    page.click('#dlg [data-x]')

    # Tomorrow hot genre hint works on desktop/landscape
    page.set_viewport_size({'width': 844, 'height': 390})
    page.wait_for_timeout(150)
    page.click('[data-next]')
    check('Tomorrow:' in page.inner_text('#say'), 'next-night indicator shows hint on tap')


with sync_playwright() as p:
    browser = p.chromium.launch()
    ctx = browser.new_context(viewport={'width': 1280, 'height': 800}, device_scale_factor=2)
    page = ctx.new_page()
    page.on('pageerror', lambda e: errors.append(f'pageerror: {e}'))
    page.on('console', lambda m: m.type == 'error' and errors.append(f'console: {m.text}'))

    check_start_screen(page)
    start_five_player_game(page)
    check_game_layouts(page)
    check_interactions(page)
    check(not errors, f'zero console/page errors {errors}')
    browser.close()

print('All good.' + (f' Screenshots saved in {SHOTS}' if SAVE else ''))
