#!/usr/bin/env python3
"""
generar_marca.py — Sincroniza la marca de la app instalable (PWA) con la Configuración del sistema.

Lee de la API (acción pública configPublica): nombre de la empresa, logo (Drive) y colores, y genera:
  · icons/icon-192.png, icons/icon-512.png, icons/icon-maskable-512.png, icons/apple-touch-icon.png
  · manifest.json (name, short_name, theme_color)
  · index.html (<title>, apple-mobile-web-app-title, theme-color)
  · js/config.js (NOMBRE_APP) y sw.js (VERSION con sufijo de marca, para forzar la actualización)
Solo escribe archivos si la marca cambió (se guarda una huella en marca.json).

Uso:  python tools/generar_marca.py          (desde la raíz del frontend; requiere Pillow)
Lo ejecuta automáticamente el workflow .github/workflows/marca.yml
"""
import hashlib, io, json, os, re, sys, urllib.request

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ruta = lambda *p: os.path.join(RAIZ, *p)


def leer(p):
    with open(ruta(p), encoding='utf-8') as f:
        return f.read()


def escribir(p, txt):
    with open(ruta(p), 'w', encoding='utf-8') as f:
        f.write(txt)


def http(url, datos=None, timeout=40):
    req = urllib.request.Request(url, data=datos, headers={'Content-Type': 'text/plain;charset=utf-8', 'User-Agent': 'marca-bot'})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def main():
    from PIL import Image, ImageDraw, ImageFont

    m = re.search(r"API_URL:\s*'([^']+)'", leer('js/config.js'))
    if not m or 'PEGA_AQUI' in m.group(1):
        sys.exit('No se encontró API_URL en js/config.js')
    cfg = json.loads(http(m.group(1), json.dumps({'action': 'configPublica', 'data': {}}).encode()))
    if not cfg.get('ok'):
        sys.exit('La API respondió con error: %s' % cfg.get('error'))
    c = cfg['data']
    nombre = (c.get('EMPRESA_NOMBRE') or 'Sistema Administrable').strip()
    logo_id = (c.get('LOGO_ID') or '').strip()
    primario = c.get('COLOR_PRIMARIO') or '#2563eb'
    secundario = c.get('COLOR_SECUNDARIO') or '#0f172a'

    huella = hashlib.sha1(json.dumps([nombre, logo_id, primario, secundario]).encode()).hexdigest()[:8]
    previa = {}
    if os.path.exists(ruta('marca.json')):
        try:
            previa = json.loads(leer('marca.json'))
        except Exception:
            previa = {}
    if previa.get('huella') == huella and '--forzar' not in sys.argv:
        print('Sin cambios de marca (%s).' % nombre)
        return

    # ---------- Logo ----------
    logo = None
    if logo_id:
        for url in ('https://lh3.googleusercontent.com/d/%s=s1024' % logo_id, 'https://drive.google.com/thumbnail?id=%s&sz=w1024' % logo_id):
            try:
                logo = Image.open(io.BytesIO(http(url))).convert('RGBA')
                break
            except Exception as e:
                print('No se pudo descargar el logo desde %s: %s' % (url, e))
    if logo is None:
        # Sin logo: inicial de la empresa sobre el color principal
        logo = Image.new('RGBA', (512, 512), primario)
        d = ImageDraw.Draw(logo)
        try:
            fuente = ImageFont.truetype('DejaVuSans-Bold.ttf', 300)
        except Exception:
            fuente = ImageFont.load_default()
        d.text((256, 256), nombre[:1].upper(), fill='white', font=fuente, anchor='mm')
    else:
        # Recorta el margen blanco/transparente sobrante alrededor del logo
        fondo = Image.new('RGBA', logo.size, (255, 255, 255, 255))
        mezcla = Image.alpha_composite(fondo, logo).convert('RGB')
        inv = Image.eval(mezcla, lambda v: 255 - v).convert('L').point(lambda v: 255 if v > 18 else 0)
        caja = inv.getbbox()
        if caja:
            logo = logo.crop(caja)

    def icono(tam, margen, redondeo, destino):
        lienzo = Image.new('RGBA', (tam, tam), (255, 255, 255, 0))
        base = Image.new('RGBA', (tam, tam), (255, 255, 255, 255))
        if redondeo:
            mascara = Image.new('L', (tam, tam), 0)
            ImageDraw.Draw(mascara).rounded_rectangle([0, 0, tam - 1, tam - 1], radius=int(tam * redondeo), fill=255)
            lienzo.paste(base, (0, 0), mascara)
        else:
            lienzo = base
        area = int(tam * (1 - 2 * margen))
        k = min(area / logo.width, area / logo.height)
        img = logo.resize((max(1, int(logo.width * k)), max(1, int(logo.height * k))), Image.LANCZOS)
        lienzo.alpha_composite(img, ((tam - img.width) // 2, (tam - img.height) // 2))
        if destino.endswith('apple-touch-icon.png'):
            lienzo = lienzo.convert('RGB')          # iOS no admite transparencia
        lienzo.save(ruta('icons', destino))

    os.makedirs(ruta('icons'), exist_ok=True)
    icono(512, 0.12, 0.22, 'icon-512.png')
    icono(192, 0.12, 0.22, 'icon-192.png')
    icono(512, 0.22, 0, 'icon-maskable-512.png')   # zona segura del ícono adaptable de Android
    icono(180, 0.10, 0, 'apple-touch-icon.png')

    # ---------- Manifest ----------
    corto = nombre if len(nombre) <= 12 else (nombre.split()[0][:12])
    man = json.loads(leer('manifest.json'))
    man.update({'name': nombre, 'short_name': corto, 'theme_color': secundario, 'background_color': '#ffffff',
                'description': 'Sistema de gestión de ' + nombre})
    escribir('manifest.json', json.dumps(man, ensure_ascii=False, indent=2) + '\n')

    # ---------- index.html, config.js, sw.js ----------
    esc = lambda s: s.replace('&', '&amp;').replace('<', '&lt;').replace('"', '&quot;')
    html = leer('index.html')
    html = re.sub(r'<title>.*?</title>', '<title>%s</title>' % esc(nombre), html, count=1)
    html = re.sub(r'(<meta name="apple-mobile-web-app-title" content=")[^"]*(")', r'\g<1>%s\g<2>' % esc(corto), html, count=1)
    html = re.sub(r'(<meta name="theme-color" content=")[^"]*(")', r'\g<1>%s\g<2>' % secundario, html, count=1)
    escribir('index.html', html)

    js = leer('js/config.js')
    js = re.sub(r"NOMBRE_APP:\s*'[^']*'", "NOMBRE_APP: '%s'" % nombre.replace("'", "\\'"), js, count=1)
    escribir('js/config.js', js)

    sw = leer('sw.js')
    sw = re.sub(r"const VERSION = 'sa-([\d.]+)(?:-m[0-9a-f]+)?';", r"const VERSION = 'sa-\1-m%s';" % huella, sw, count=1)
    escribir('sw.js', sw)

    escribir('marca.json', json.dumps({'huella': huella, 'nombre': nombre, 'logo': logo_id}, ensure_ascii=False, indent=2) + '\n')
    print('Marca actualizada: %s (logo %s, huella %s)' % (nombre, logo_id or 'sin logo', huella))


if __name__ == '__main__':
    main()
